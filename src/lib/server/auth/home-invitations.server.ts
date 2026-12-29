import * as v from 'valibot';
import { profileArtwork, type HomeAsked, type HomeInvited, type HomeInvitation } from '#lib/auth/home-profile.js';
import { getSql } from '../db';
import { requireFeature } from '../features';
import { notify } from '../notifications';
import { AppError } from '../security/errors';
import { forgetGates } from './gate.server.js';
import { lockHomeMembership, ownerStays, protectProfilePin, requirePin, savePin } from './home-profiles.server';
import { recordAccountEvent } from './invites.server';
import type { SessionUser } from './index';
import { mailReady } from '../mail/index.server';
import { requireProof, secondStepsHeld, secondStepsOf, type Asker } from './security.server';

type Sql = ReturnType<typeof getSql>;
const uuid = v.pipe(v.string(), v.uuid());
/** How long someone has to answer, and how long after a no they are left alone by whoever asked. */
const openDays = 7, most = 10;
const gone = 'This invitation is no longer there.';
const askOf = (id: string) => `home-invitation:${id}`;
const answerOf = (ownerId: string, memberId: string) => `home-invitation-answer:${ownerId}:${memberId}`;
const homeAt = (id?: string) => `/settings/account?view=profile${id ? `&home=${id}` : ''}`;
const nameOf = (user: SessionUser) => user.settings.profile?.displayName || user.username;
const named = (db: Sql, alias: string) => db`coalesce(nullif(${db(alias)}.settings#>>'{profile,displayName}',''),${db(alias)}.username)`;

/** An account a home can open at all. The rest can change until they answer, so only they hear about that. */
const canBeIn = (db: Sql) => db`NOT m.owner AND NOT m.disabled AND coalesce(m.membership_expires_at>now(),true) AND m.password_hash IS NOT NULL
  AND m.access_defaults->>'libraryOnly' IS DISTINCT FROM 'true'`;

/** What stands in the way of a yes, in words for whoever was asked, and what they can do about it. Never said to whoever asked. */
async function inTheWay(db: Sql, memberId: string, steps: () => Promise<unknown[]>): Promise<string | undefined> {
  const [{ able, owner }] = await db<{ able: boolean; owner: boolean }[]>`SELECT ${canBeIn(db)} AS able,m.owner FROM users m WHERE m.id=${memberId}`;
  if (owner) return ownerStays;
  if (!able) return 'Your account can’t be in someone else’s home.';
  const [now] = await db<{ home: string | null; managed: boolean }[]>`SELECT CASE WHEN h.member_id=${memberId} THEN ${named(db, 'o')} END AS home,
      EXISTS(SELECT 1 FROM home_profiles p JOIN users u ON u.id=p.member_id WHERE p.owner_id=${memberId} AND u.password_hash IS NULL) AS managed
    FROM home_profiles h JOIN users o ON o.id=h.owner_id WHERE h.member_id=${memberId} OR h.owner_id=${memberId} LIMIT 1`;
  if (now?.home) return `You are in ${now.home}’s home, and nobody can be in two. Leave that one first.`;
  if (now) return `You look after a home yourself, and nobody can be in two. ${now.managed ? 'Give yours to someone in it, or give everyone in it their own account and take them out.' : 'Give yours to someone in it, or take everyone out of it.'}`;
  if ((await steps()).length) return 'Your account asks for a second step, and opening it from a home would be a way around that. Turn it off in Security first if you want to join.';
}

/** Asks a friend. Only friends, so that nobody can find out here who has an account. Nothing about them changes until they say yes. */
export async function inviteHome(owner: SessionUser, friend: unknown) {
  const memberId = v.parse(uuid, friend);
  await requireFeature(owner.id, 'social');
  await getSql().begin(async (tx) => {
    await lockHomeMembership(tx);
    await requireFeature(owner.id, 'homeProfiles', tx);
    const [member] = await tx<{ able: boolean; here: boolean }[]>`SELECT ${canBeIn(tx)} AS able,EXISTS(SELECT 1 FROM home_profiles WHERE owner_id=${owner.id} AND member_id=m.id) AS here
      FROM users m JOIN friendships f ON f.user_a=least(m.id,${owner.id}::uuid) AND f.user_b=greatest(m.id,${owner.id}::uuid) AND f.state='accepted' WHERE m.id=${memberId}`;
    if (!member) throw new AppError(404, 'Choose one of your friends.');
    if (member.here) throw new AppError(409, 'They are in your home already.');
    if (!member.able) throw new AppError(409, 'This friend can’t be in someone else’s home.');
    const [elsewhere] = await tx`SELECT 1 FROM home_profiles WHERE member_id=${owner.id}`;
    if (elsewhere) throw new AppError(409, 'Leave the home you’re in before asking someone into your own.');
    await tx`DELETE FROM home_invitations WHERE owner_id=${owner.id} AND expires_at<=now()`;
    const now = await tx<{ member_id: string; declined: boolean }[]>`SELECT member_id,declined_at IS NOT NULL AS declined FROM home_invitations WHERE owner_id=${owner.id}`;
    const before = now.find((one) => one.member_id === memberId);
    if (before) throw new AppError(409, before.declined ? 'They said no a short while ago. Ask again in a few days.' : 'You asked them already.');
    if (now.filter(({ declined }) => !declined).length >= most) throw new AppError(409, `You have asked ${most} people. Wait for an answer, or take one back.`);
    const [{ id }] = await tx<{ id: string }[]>`INSERT INTO home_invitations(owner_id,member_id,expires_at) VALUES(${owner.id},${memberId},now()+make_interval(days=>${openDays})) RETURNING id`;
    await tx`DELETE FROM notifications WHERE source_key=${answerOf(owner.id, memberId)}`;
    await notify({ userId: memberId, kind: 'home-invitation', level: 'persistent', sourceKey: askOf(id), title: `${nameOf(owner)} wants you in their home`,
      body: 'You keep your own account. The invitation ends in a week.', data: { subjectId: id, destination: homeAt(id) } }, tx);
    await recordAccountEvent(tx, 'home.invited', owner.id, memberId);
  });
}

/** Who was asked and has not answered. A no is told once and not kept in sight. */
export async function askedHome(ownerId: string): Promise<HomeAsked[]> {
  const db = getSql(), rows = await db<{ id: string; name: string; avatar: string | null; until: Date }[]>`SELECT i.id,${named(db, 'm')} AS name,m.settings#>>'{profile,avatar}' AS avatar,i.expires_at AS until
    FROM home_invitations i JOIN users m ON m.id=i.member_id WHERE i.owner_id=${ownerId} AND i.declined_at IS NULL AND i.expires_at>now() ORDER BY i.created_at,i.id`;
  return rows.map(({ avatar, until, ...one }) => ({ ...one, artwork: profileArtwork(avatar), until: new Date(until).toISOString() }));
}

/** The homes someone was asked into. */
export async function invitedHome(memberId: string): Promise<HomeInvited[]> {
  const db = getSql(), rows = await db<{ id: string; home: string; avatar: string | null; until: Date }[]>`SELECT i.id,${named(db, 'o')} AS home,o.settings#>>'{profile,avatar}' AS avatar,i.expires_at AS until
    FROM home_invitations i JOIN users o ON o.id=i.owner_id AND NOT o.disabled WHERE i.member_id=${memberId} AND i.declined_at IS NULL AND i.expires_at>now() ORDER BY i.created_at,i.id`;
  return rows.map(({ avatar, until, ...one }) => ({ ...one, artwork: profileArtwork(avatar), until: new Date(until).toISOString() }));
}

/** For whoever was asked, before they answer: who lives there, and whether they can say yes as things are now. */
export async function lookAtInvitation(member: SessionUser, id: unknown): Promise<HomeInvitation> {
  const db = getSql(), invitation = v.parse(uuid, id);
  const one = (await invitedHome(member.id)).find((one) => one.id === invitation);
  if (!one) throw new AppError(404, gone);
  const [people, [{ pin, admin }], why] = await Promise.all([
    db<{ name: string; avatar: string | null }[]>`SELECT coalesce(nullif(m.settings->>'homeNickname',''),${named(db, 'm')}) AS name,m.settings#>>'{profile,avatar}' AS avatar
      FROM home_invitations i JOIN home_profiles p ON p.owner_id=i.owner_id JOIN users m ON m.id=p.member_id AND NOT m.disabled WHERE i.id=${invitation} ORDER BY p.created_at,p.id`,
    db<{ pin: boolean; admin: boolean }[]>`SELECT EXISTS(SELECT 1 FROM profile_pins WHERE user_id=u.id) AS pin,u.role='admin' AS admin FROM users u WHERE u.id=${member.id}`, inTheWay(db, member.id, () => secondStepsOf(member.id)),
  ]);
  return { ...one, people: people.map(({ name, avatar }) => ({ name, artwork: profileArtwork(avatar) })), locked: pin, mustLock: admin || undefined, why };
}

/** The other says yes, and only that puts them in. From then on the home's picker opens their account, so they say who they are first. */
export async function acceptInvitation(asker: Asker, id: unknown, raw: unknown) {
  const invitation = v.parse(uuid, id), member = asker.user;
  const { pin } = v.parse(v.object({ pin: v.optional(v.pipe(v.string(), v.regex(/^(\d{4})?$/)), '') }), raw ?? {});
  await requireProof(asker);
  const hash = pin ? await protectProfilePin(pin) : null, mail = await mailReady();
  await getSql().begin(async (tx) => {
    await lockHomeMembership(tx);
    await requireProof(asker, tx);
    const [now] = await tx<{ owner_id: string }[]>`SELECT i.owner_id FROM home_invitations i JOIN users o ON o.id=i.owner_id AND NOT o.disabled AND coalesce(o.membership_expires_at>now(),true)
      WHERE i.id=${invitation} AND i.member_id=${member.id} AND i.declined_at IS NULL AND i.expires_at>now() FOR UPDATE OF i`;
    if (!now) throw new AppError(404, gone);
    await requireFeature(now.owner_id, 'homeProfiles', tx).catch((cause: unknown) => { throw cause instanceof AppError ? new AppError(409, 'This home is closed at the moment.') : cause; });
    const [{ role }] = await tx<{ role: string }[]>`SELECT role FROM users WHERE id=${member.id} FOR SHARE`;
    const why = await inTheWay(tx, member.id, () => secondStepsHeld(tx, member.id, mail));
    if (why) throw new AppError(409, why);
    const [elsewhere] = await tx`SELECT 1 FROM home_profiles WHERE member_id=${now.owner_id}`;
    if (elsewhere) throw new AppError(409, 'This home is closed at the moment.');
    await tx`INSERT INTO home_profiles(owner_id,member_id) VALUES(${now.owner_id},${member.id})`;
    if (hash) await savePin(tx, member.id, hash);
    else if (role === 'admin') await requirePin(tx, member.id);
    await dropInvitations(tx, member.id);
    await notify({ userId: now.owner_id, kind: 'home-invitation', sourceKey: answerOf(now.owner_id, member.id), title: `${nameOf(member)} is in your home now`, body: 'They look after their own account.', data: { destination: homeAt() } }, tx);
    await recordAccountEvent(tx, 'home.joined', member.id, now.owner_id);
  });
  forgetGates();
}

/** Whoever asked takes it back, or the other says no. Neither needs proof, because nothing changes. */
export async function endInvitation(user: SessionUser, id: unknown) {
  const invitation = v.parse(uuid, id);
  await getSql().begin(async (tx) => {
    const [row] = await tx<{ owner_id: string; member_id: string }[]>`SELECT owner_id,member_id FROM home_invitations
      WHERE id=${invitation} AND (owner_id=${user.id} OR member_id=${user.id}) AND declined_at IS NULL FOR UPDATE`;
    if (!row) return;
    const no = row.member_id === user.id;
    if (no) await tx`UPDATE home_invitations SET declined_at=now(),expires_at=now()+make_interval(days=>${openDays}) WHERE id=${invitation}`;
    else await tx`DELETE FROM home_invitations WHERE id=${invitation}`;
    await tx`DELETE FROM notifications WHERE source_key=${askOf(invitation)}`;
    if (no) await notify({ userId: row.owner_id, kind: 'home-invitation', sourceKey: answerOf(row.owner_id, row.member_id), title: `${nameOf(user)} would rather not join your home`, body: 'Nothing changed.', data: { destination: homeAt() } }, tx);
    await recordAccountEvent(tx, no ? 'home.invitation-declined' : 'home.invitation-withdrawn', user.id, no ? row.owner_id : row.member_id);
  });
}

/** Someone who is in a home now was asked for nothing any more, and asks nobody into a home of their own. */
export async function dropInvitations(tx: Sql, memberId: string) {
  const rows = await tx<{ id: string }[]>`DELETE FROM home_invitations WHERE member_id=${memberId} OR owner_id=${memberId} RETURNING id`;
  if (rows.length) await tx`DELETE FROM notifications WHERE source_key=any(${rows.map(({ id }) => askOf(id))}::text[])`;
}

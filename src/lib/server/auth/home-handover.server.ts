import * as v from 'valibot';
import type { HandoverPreview } from '#lib/auth/home-profile.js';
import { getConfig, invalidateFeatureSubject } from '../config';
import { getSql } from '../db';
import { classifyFailure, logDiagnostic } from '../diagnostics';
import { getFeatureConfig, lockFeaturePolicyInTransaction, requireFeature, userFeatureGrant } from '../features';
import { notify } from '../notifications';
import { AppError } from '../security/errors';
import { closeWithdrawnHome, publicUser, type SessionUser } from './index';
import { forgetGates } from './gate.server.js';
import { listHomeLibraries, lockHomeMembership, syncManagedHomeProfile } from './home-profiles.server';
import { dropInvitations } from './home-invitations.server';
import { recordAccountEvent } from './invites.server';
import { requireProof, secondStepsOf, type Asker } from './security.server';

type Sql = ReturnType<typeof getSql>;
const uuid = v.pipe(v.string(), v.uuid());
const offerDays = 7;
const noOffer = 'This offer is no longer there.';
const noticeOf = (profileId: string) => `home-handover:${profileId}`;
const answerOf = (profileId: string) => `home-handover-answer:${profileId}`;
/** The page about you, where your home is, or one home in it. */
const homeAt = (profileId?: string) => `/settings/account?view=profile${profileId ? `&home=${profileId}` : ''}`;
const nameOf = (user: SessionUser) => user.settings.profile?.displayName || user.username;

type Offer = { id: string; owner_id: string; member_id: string; handover_until: Date | null };

async function accountOf(db: Sql, id: string) {
  const [row] = await db`SELECT * FROM users WHERE id=${id} AND NOT disabled AND coalesce(membership_expires_at>now(),true) AND password_hash IS NOT NULL`;
  if (!row) throw new AppError(409, 'That account can’t be used right now.');
  return publicUser(row);
}

/** Whether an account may have a home of its own at all. Whether they turned it on themselves is no reason to refuse. */
async function requireMayOwn(user: SessionUser) {
  if (user.access?.libraryOnly || !userFeatureGrant(await getConfig(), user, 'homeProfiles'))
    throw new AppError(403, `${nameOf(user)} can’t have a home yet. An admin has to allow home profiles for them first.`);
}

/** Why someone can't stay as a profile, if they can't: a picker must not be a way around their second step, or into an admin without a PIN. */
async function leavesFor(db: Sql, user: SessionUser): Promise<HandoverPreview['leaves']> {
  if (user.owner) return 'server';
  if (user.access?.libraryOnly || (await secondStepsOf(user.id)).length) return 'step';
  if (user.role === 'admin' && !(await db`SELECT 1 FROM profile_pins WHERE user_id=${user.id}`).length) return 'pin';
}

/**
 * A profile's libraries are named through its owner's own Jellyfin connection. This finds the same library through the new
 * owner's connection to the same server. One the new owner can't share themselves drops out.
 */
async function carrier(ownerId: string, memberId: string, wanted: string[][]) {
  const all = new Set(wanted.flat());
  if (!all.size) return (libraries: string[]) => libraries;
  const links = await getSql()<{ was: string; now: string }[]>`SELECT old.id AS was,mine.id AS now FROM provider_connections old
    JOIN provider_connections mine ON mine.instance_id=old.instance_id AND mine.user_id=${memberId} AND mine.status='connected'
    WHERE old.user_id=${ownerId}`;
  // Throws while Jellyfin is silent, so nobody loses a library because of a moment without it.
  const shared = links.length ? new Set((await listHomeLibraries(memberId)).map(({ id }) => id)) : new Set<string>();
  return (libraries: string[]) => libraries.flatMap((library) => {
    const [connection, folder] = library.split(':'), link = links.find(({ was }) => was === connection), id = link && `${link.now}:${folder}`;
    return id && shared.has(id) ? [id] : [];
  });
}

const managedOf = (db: Sql, ownerId: string) => db<{ id: string; name: string; libraries: string[] }[]>`
  SELECT p.id,coalesce(nullif(m.settings#>>'{profile,displayName}',''),m.username) AS name,p.libraries
  FROM home_profiles p JOIN users m ON m.id=p.member_id AND m.password_hash IS NULL WHERE p.owner_id=${ownerId} ORDER BY p.created_at,p.id`;

/** For the owner before they offer, and for the other before they say yes. */
export async function previewHandover(viewer: SessionUser, id: unknown): Promise<HandoverPreview> {
  const db = getSql(), profileId = v.parse(uuid, id);
  const [row] = await db<Offer[]>`SELECT p.id,p.owner_id,p.member_id,p.handover_until FROM home_profiles p JOIN users m ON m.id=p.member_id AND m.password_hash IS NOT NULL
    WHERE p.id=${profileId} AND (p.owner_id=${viewer.id} OR p.member_id=${viewer.id} AND p.handover_until>now())`;
  if (!row) throw new AppError(404, noOffer);
  await requireFeature(row.owner_id, 'homeProfiles');
  const [from, to] = await Promise.all([accountOf(db, row.owner_id), accountOf(db, row.member_id)]);
  await requireMayOwn(to);
  const [profiles, leaves, [counts]] = await Promise.all([managedOf(db, from.id), leavesFor(db, from), db<{ linked: number; locked: boolean }[]>`
    SELECT count(*)::int AS linked,EXISTS(SELECT 1 FROM profile_pins WHERE user_id=${from.id}) AS locked
    FROM home_profiles p JOIN users m ON m.id=p.member_id AND m.password_hash IS NOT NULL WHERE p.owner_id=${from.id} AND p.member_id<>${to.id}`]);
  const carry = await carrier(from.id, to.id, profiles.map(({ libraries }) => libraries));
  return {
    from: nameOf(from), to: nameOf(to), until: row.handover_until && new Date(row.handover_until) > new Date() ? new Date(row.handover_until).toISOString() : null,
    profiles: profiles.map(({ name, libraries }) => ({ name, libraries: libraries.length, kept: carry(libraries).length })),
    linked: counts.linked, stays: !leaves, leaves, locked: counts.locked,
  };
}

/** Offers the home to someone with an account who is in it already. Nothing changes until they say yes. */
export async function offerHandover(asker: Asker, id: unknown) {
  const profileId = v.parse(uuid, id), owner = asker.user;
  await requireProof(asker);
  await getSql().begin(async (tx) => {
    await lockHomeMembership(tx);
    await requireFeature(owner.id, 'homeProfiles', tx);
    const [row] = await tx<Offer[]>`SELECT p.id,p.member_id FROM home_profiles p JOIN users m ON m.id=p.member_id AND m.password_hash IS NOT NULL
      WHERE p.id=${profileId} AND p.owner_id=${owner.id} FOR UPDATE OF p`;
    if (!row) throw new AppError(404, 'Choose someone in your home with an account of their own.');
    await requireMayOwn(await accountOf(tx, row.member_id));
    const [other] = await tx`SELECT 1 FROM home_profiles WHERE owner_id=${owner.id} AND id<>${profileId} AND handover_until>now()`;
    if (other) throw new AppError(409, 'You offered your home to someone else. Take that back first.');
    await tx`UPDATE home_profiles SET handover_until=NULL WHERE owner_id=${owner.id} AND handover_until IS NOT NULL`;
    await tx`UPDATE home_profiles SET handover_until=now()+make_interval(days=>${offerDays}) WHERE id=${profileId}`;
    await tx`DELETE FROM notifications WHERE source_key=${noticeOf(profileId)} OR source_key=${answerOf(profileId)}`;
    await notify({ userId: row.member_id, kind: 'home-handover', level: 'persistent', sourceKey: noticeOf(profileId),
      title: `${nameOf(owner)} wants to give you their home`, body: 'You would look after everyone in it. The offer ends in a week.', data: { subjectId: profileId, destination: homeAt(profileId) } }, tx);
    await recordAccountEvent(tx, 'home.handover-offered', owner.id, row.member_id);
  });
}

/** The owner takes it back, or the other says no. Neither needs proof, because everything stays as it is. */
export async function endHandover(user: SessionUser, id: unknown) {
  const profileId = v.parse(uuid, id);
  await getSql().begin(async (tx) => {
    const [row] = await tx<Offer[]>`UPDATE home_profiles SET handover_until=NULL WHERE id=${profileId} AND (owner_id=${user.id} OR member_id=${user.id})
      AND handover_until IS NOT NULL RETURNING id,owner_id,member_id`;
    if (!row) return;
    await tx`DELETE FROM notifications WHERE source_key=${noticeOf(profileId)}`;
    if (row.member_id === user.id) await notify({ userId: row.owner_id, kind: 'home-handover', sourceKey: answerOf(profileId),
      title: `${nameOf(user)} would rather not take over your home`, body: 'It stays yours.', data: { destination: homeAt() } }, tx);
    await recordAccountEvent(tx, row.member_id === user.id ? 'home.handover-declined' : 'home.handover-withdrawn', user.id, row.member_id === user.id ? row.owner_id : row.member_id);
  });
}

/**
 * The other says yes: everyone in the home moves to them in one step, because nobody can be in two homes. Whoever had it stays
 * as a linked profile. Devices the home was shared on have to sign in again, as they were let in on the old owner's account.
 */
export async function acceptHandover(asker: Asker, id: unknown) {
  const profileId = v.parse(uuid, id), member = asker.user, db = getSql();
  await requireProof(asker);
  const [offer] = await db<Offer[]>`SELECT id,owner_id,member_id FROM home_profiles WHERE id=${profileId} AND member_id=${member.id} AND handover_until>now()`;
  if (!offer) throw new AppError(404, noOffer);
  const ownerId = offer.owner_id, seen = await managedOf(db, ownerId);
  // Jellyfin is asked before anything is locked.
  const carry = await carrier(ownerId, member.id, seen.map(({ libraries }) => libraries)), known = new Set(seen.flatMap(({ libraries }) => libraries));
  const moved = await db.begin(async (tx) => {
    await lockHomeMembership(tx);
    for (const user of [ownerId, member.id].sort()) await lockFeaturePolicyInTransaction(tx, user);
    await requireProof(asker, tx);
    const [current] = await tx`SELECT id FROM home_profiles WHERE id=${profileId} AND owner_id=${ownerId} AND member_id=${member.id} AND handover_until>now() FOR UPDATE`;
    if (!current) throw new AppError(404, noOffer);
    if (!(await getFeatureConfig(ownerId, tx)).features.homeProfiles) throw new AppError(409, 'This home is closed at the moment.');
    const [from, to] = [await accountOf(tx, ownerId), await accountOf(tx, member.id)], stays = !await leavesFor(tx, from);
    await requireMayOwn(to);
    const managed = await managedOf(tx, ownerId);
    if (managed.some(({ libraries }) => libraries.some((library) => !known.has(library)))) throw new AppError(409, 'This home just changed. Look at it again.');
    // What is still open ends while the home is still the old owner's.
    await closeWithdrawnHome(tx, ownerId);
    await tx`UPDATE users SET settings=settings || jsonb_build_object('features',coalesce(settings->'features','{}'::jsonb) || '{"homeProfiles":true}'::jsonb) WHERE id=${member.id}`;
    await requireFeature(member.id, 'homeProfiles', tx);
    await tx`DELETE FROM home_profiles WHERE id=${profileId}`;
    // A link that was handed out by the old owner no longer opens anything.
    await tx`UPDATE home_profiles SET owner_id=${member.id},claim_hash=NULL,claim_expires_at=NULL,handover_until=NULL WHERE owner_id=${ownerId}`;
    for (const { id, libraries } of managed) await tx`UPDATE home_profiles SET libraries=(${{ libraries: carry(libraries) }}::jsonb->'libraries') WHERE id=${id}`;
    // Whoever the old owner asked was asked into a home that is not theirs any more.
    await dropInvitations(tx, ownerId);
    if (stays) await tx`INSERT INTO home_profiles(owner_id,member_id) VALUES(${member.id},${ownerId})`;
    await tx`DELETE FROM notifications WHERE source_key=${noticeOf(profileId)}`;
    await notify({ userId: ownerId, kind: 'home-handover', sourceKey: answerOf(profileId), title: `${nameOf(to)} looks after the home now`,
      body: stays ? 'You are still in it.' : 'You are no longer in it. Your own account stays as it was.', data: { destination: homeAt() } }, tx);
    await recordAccountEvent(tx, 'home.handover', member.id, ownerId);
    return { managed, stays, to };
  });
  invalidateFeatureSubject(ownerId); invalidateFeatureSubject(member.id); forgetGates();
  // Coast already keeps everyone within what the new owner can do. Jellyfin hears it after, and can be told again from each page.
  const late: string[] = [];
  for (const { id, name } of moved.managed) {
    const [made] = await db`SELECT 1 FROM home_profiles h JOIN onboarding_provisioning p ON p.user_id=h.member_id AND p.state='complete' JOIN users u ON u.id=h.member_id AND NOT u.disabled WHERE h.id=${id}`;
    if (!made) continue;
    try { await syncManagedHomeProfile(moved.to, id); }
    catch (cause) { late.push(name); void logDiagnostic('warn', 'application.failed', { operation: 'settings', failure: classifyFailure(cause) }); }
  }
  return { stays: moved.stays, late };
}

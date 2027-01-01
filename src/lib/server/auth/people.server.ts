// Who is on the server and what they get: the owner and what admins get to, groups that stay in force for everyone in them,
// something else for one person (with an end, if it has one), and what people ask for. Everything a person ends up with is still
// written where Coast already keeps it (the account's access, its feature permissions and its Jellyfin policy), by the functions
// that already write it. So nothing that reads access changes, and a page load asks the database nothing new.
import * as v from 'valibot';
import { adminAreas, adminLevels, levelOf, mayChange, mayMakeAdmin, type AdminArea, type AdminAreas } from '#lib/auth/admin-areas.js';
import { emptyInviteDefaults, inviteDefaultsSchema, inviteDraftSchema, uuid, type CoastAccess, type InviteDefaults } from '#lib/auth/invites.js';
import { baseSheet, coastOnly, differences, featureRights, filled, following, laid, managedRights, openOf, rightOf, sameValue, type Base, type GroupFeature, type RightValue, type Sheet } from '#lib/auth/rights.js';
import { jellyfinItemKey } from '#lib/providers/jellyfin/paging.js';
import { changeConfig } from '#lib/application/configuration.server.js';
import { everyoneGets, everyoneSettings, type FeaturePermissions } from '#lib/features.js';
import { classifyFailure, logDiagnostic } from '../diagnostics';
import { getConfig, invalidateFeatureSubject, type CoastConfig } from '../config';
import { getSql } from '../db';
import { notify, notifyMany } from '../notifications';
import { featureChoicesSchema, getFeatureConfig, userFeatureGrant } from '../features';
import { AppError } from '../security/errors';
import { changeMemberAccess } from './account-management.server';
import { applyFeatureWithdrawal, hashToken, requireArea, requireUser, updateMemberFeatures, type SessionUser } from './index';
import { librariesOf, saveInvitePreset } from './invites.server';
import { requireProof } from './security.server';

type Sql = ReturnType<typeof getSql>;
type Target = {
  id: string; username: string; role: 'admin' | 'user'; owner: boolean; groupId: string | null;
  /** Coast made and looks after their Jellyfin account, on this server. */
  managed: boolean; authority: string | null; serverId: string | null;
  access: CoastAccess; active: InviteDefaults | null; permissions: FeaturePermissions;
  /** They got to share before there were permissions for it. */
  shares: boolean;
  /** What is on its way to Jellyfin, or what Jellyfin didn't take. Until it does, `active` is what they had. */
  waits: { defaults: InviteDefaults; failed: boolean } | null;
};
type GroupRow = { id: string; name: string; defaults: InviteDefaults; features: FeaturePermissions; serverId: string | null; open?: string[] | null };
/** `back` is what someone without a group had before, wrapped so that "nothing said" can be told from "nothing kept". */
type Exception = { userId: string; right: string; value: RightValue; back: { was: RightValue } | null; until: Date | null };
export type Change = { right: string; from: RightValue; to: RightValue };

async function targets(db: Sql, where: { ids?: string[]; group?: string; all?: true }): Promise<Target[]> {
  return db<Target[]>`select u.id, u.username, u.role, u.owner, u.group_id as "groupId", coalesce(p.state = 'complete', false) as managed,
      coalesce(p.authority_instance_id, p.connection_id) as authority, coalesce(p.authority_instance_id, c.instance_id) as "serverId",
      u.access_defaults as access, p.active_defaults as active, coalesce(u.settings->'featurePermissions', '{}'::jsonb) as permissions,
      (u.settings->'allowPlaybackSharing') is not distinct from 'true'::jsonb as shares, w.waits
    from users u left join onboarding_provisioning p on p.user_id = u.id left join provider_connections c on c.id = p.connection_id
    left join lateral (select jsonb_build_object('defaults', t.payload->'defaults', 'failed', t.state = 'failed') as waits from outbox_actions t
      where p.lifecycle = 'apply-pending' and t.user_id = case when p.authority_instance_id is null then c.user_id else p.user_id end and t.kind = 'jellyfin.member-policy'
        and t.compaction_key = 'member-policy:' || p.user_id::text and t.payload->>'version' = p.xmin::text and t.payload ? 'defaults' order by t.created_at desc limit 1) w on true
    where ${where.all ? db`not exists(select 1 from home_profiles h where h.member_id = u.id and u.password_hash is null)` : where.group ? db`u.group_id = ${where.group}::uuid` : db`u.id = any(${where.ids ?? []}::uuid[])`} order by u.id`;
}
async function groupRows(db: Sql, id?: string): Promise<GroupRow[]> {
  return db<GroupRow[]>`select g.id, g.name, g.defaults, g.features, g.open_rights as open, coalesce((g.defaults->>'serverId')::uuid, c.instance_id, i.id) as "serverId"
    from invite_presets g left join provider_connections c on c.id = (g.defaults->>'connectionId')::uuid
    left join provider_instances i on i.id = (g.defaults->>'connectionId')::uuid
    where ${id ?? null}::uuid is null or g.id = ${id ?? null}::uuid order by lower(g.name), g.id limit 100`;
}
const exceptionsOf = (db: Sql, ids: string[]) => db<Exception[]>`select user_id as "userId", "right", value, back, until from access_exceptions
  where user_id = any(${ids}::uuid[]) order by created_at, id`;

/** What someone has right now. */
function sheetNow(target: Target): Sheet {
  if (!target.managed || !target.active) return { defaults: { ...emptyInviteDefaults, access: target.access }, features: target.permissions };
  // An account that came out of a home may have no libraries yet, or all of them within an age, which no invite can give.
  const known = v.safeParse(inviteDefaultsSchema, target.active);
  const defaults = { ...(known.success ? known.output : { ...emptyInviteDefaults, ...target.active }), access: target.access };
  return { defaults, features: target.permissions };
}
/** The same once Jellyfin has what is on its way to it. What someone is to have starts from there, or a second change would bring back what the first one took away. */
const going = (target: Target): Sheet => sheetNow(target.waits ? { ...target, active: target.waits.defaults } : target);
/** What a group gives one person. A right the group says nothing about is the server's choice again, whatever they had: only then does
 * nothing stay behind when an exception ends or the group stops saying something. Permissions that are no right of a group stay theirs. */
function groupSheet(target: Target, group: GroupRow): Sheet {
  const own = Object.fromEntries(Object.entries(target.permissions).filter(([key]) => rightOf(key)?.kind !== 'feature'));
  const defaults = v.parse(inviteDefaultsSchema, group.defaults), features = { ...own, ...group.features };
  // Jellyfin's side only for an account Coast looks after on the group's own server.
  return target.managed && defaults.account !== 'coast' && (!group.serverId || group.serverId === target.serverId) ? { defaults, features } : coastOnly({ defaults, features });
}
/** What someone should have: their group, or without one what they had before anything was laid over it, and then what is theirs alone. */
function wanted(target: Target, group: GroupRow | undefined, exceptions: Exception[], without: string[] = []): Sheet {
  const base = group ? groupSheet(target, group) : laid(going(target), exceptions.flatMap(({ right, back }) => (back ? [{ right, value: back.was }] : [])));
  return laid(base, exceptions.filter(({ right }) => !without.includes(right)));
}
/** A group that is only about Coast says nothing about the Jellyfin account of whoever is in it. */
const changesFor = (target: Target, next: Sheet): Change[] => differences(going(target), next, target.managed && next.defaults.account !== 'coast');

/** What Everyone says about what Jellyfin keeps. What of Coast everyone gets is a setting of the server, as it always was. */
async function baseNow(db: Sql): Promise<Base> {
  const [row] = await db<{ value: { rights?: Base } }[]>`select value from system_settings where key = 'everyone'`;
  return row?.value.rights ?? {};
}
/** Everyone as it is on one server: of the libraries it names, the ones that are there. */
function onServer(asked = new Map<string, Promise<string[]>>()) {
  return async (base: Sheet, authority: string | null | undefined): Promise<Sheet> => {
    const { folders, jellyfin } = base.defaults;
    if (jellyfin.EnableAllFolders || !authority) return base;
    if (!asked.has(authority)) asked.set(authority, librariesOf(authority));
    const there = new Set((await asked.get(authority)!).map(jellyfinItemKey));
    return { ...base, defaults: { ...base.defaults, folders: folders.filter((id) => there.has(jellyfinItemKey(id))) } };
  };
}
/** What Coast would not take, said about whoever it is for. */
function fits(whose: string, { defaults }: Sheet) {
  const known = v.safeParse(inviteDraftSchema, structuredClone(defaults));
  if (!known.success) throw new AppError(409, `${whose} can’t have this. ${known.issues[0].message}`);
  return known.output as InviteDefaults;
}

const unchanged = (one: unknown, other: unknown) => JSON.stringify(one ?? null) === JSON.stringify(other ?? null);
/** Writes what someone should have, through the functions that write access already. Only what differs is written. */
async function apply(actor: SessionUser, target: Target, next: Sheet) {
  if (target.role !== 'user') throw new AppError(409, 'Groups and exceptions are for members. An admin gets everything.');
  const jellyfin = target.managed && next.defaults.account !== 'coast';
  const defaults = jellyfin ? { ...next.defaults, serverId: undefined, connectionId: target.authority ?? undefined } : coastOnly(next).defaults;
  const request = { users: [target.id], defaults };
  const preview = await changeMemberAccess(actor, request) as { versions: Record<string, string>; changes: { before: unknown; after: unknown; sharing: { before: boolean; after: boolean }; jellyfin: null | Record<string, unknown> }[] };
  const [change] = preview.changes;
  const same = unchanged(change.before, change.after) && change.sharing.before === change.sharing.after && (!change.jellyfin
    || unchanged(change.jellyfin.before, change.jellyfin.after) && unchanged(change.jellyfin.foldersBefore, change.jellyfin.foldersAfter)
      && unchanged(change.jellyfin.preferencesBefore, change.jellyfin.preferencesAfter));
  const waits = jellyfin && target.waits;
  if (waits ? waits.failed || changesFor(target, next).length : !same) await changeMemberAccess(actor, { ...request, confirm: preview.versions });
  // A permission that is no longer said is taken away again, which leaves it to the server.
  const permissions = Object.fromEntries([...new Set([...Object.keys(next.features), ...Object.keys(target.permissions)])].flatMap((key) => {
    const now = target.permissions[key as keyof FeaturePermissions], then = next.features[key as keyof FeaturePermissions];
    return now === then ? [] : [[key, then ?? null]];
  }));
  if (Object.keys(permissions).length) await updateMemberFeatures(actor, target.id, { permissions });
}
/** Applies to everyone given, and says who could not be reached and why instead of stopping at the first. */
async function applyAll(actor: SessionUser, people: { target: Target; next: Sheet }[]) {
  const missed: { id: string; username: string; message: string }[] = [];
  for (const { target, next } of people) {
    try { await apply(actor, target, next); }
    catch (cause) {
      if (!(cause instanceof AppError)) throw cause;
      missed.push({ id: target.id, username: target.username, message: cause.message });
    }
  }
  return missed;
}
const audit = (db: Sql, event: string, actor: string | null, subject: string | null, details?: Record<string, unknown>) =>
  db`insert into account_audit(event, actor_id, subject_id, details) values(${event}, ${actor}, ${subject}, ${details ?? null}::jsonb)`;
/** A value as the text of its JSON, which is how a bare true or a number reaches a jsonb column. */
const json = (value: unknown) => JSON.stringify(value);
const fingerprint = (what: unknown) => hashToken(JSON.stringify(what));

/** A server whose first admin came after the update has no owner yet. The admin who has been there longest becomes it, as the update
 * itself would have chosen. Asked only where an owner is needed, never on a page load of a member. */
export async function ensureOwner(db: Sql = getSql()) {
  await db`update users set owner = true where id = (select id from users where role = 'admin' and not disabled and membership_expires_at is null
    order by (password_hash is not null) desc, created_at, id limit 1) and not exists (select 1 from users where owner)`;
}
/** Everyone, the groups, what was asked for, and what whoever asks may do. For the People page. */
export async function people(actor: SessionUser | null) {
  const admin = await requireArea(actor, 'people', 'view');
  const db = getSql(), config = await getConfig();
  const [everyone, groups, asks, base] = await Promise.all([
    db<{ id: string; username: string; name: string | null; avatar: string | null; role: 'admin' | 'user'; owner: boolean; groupId: string | null; disabled: boolean;
      expiresAt: Date | null; seenAt: Date | null; managed: boolean; homeOf: string | null; exceptions: number; createdAt: Date }[]>`
      select u.id, u.username, u.settings#>>'{profile,displayName}' as name, u.settings#>>'{profile,avatar}' as avatar, u.role, u.owner, u.group_id as "groupId",
        u.disabled, u.membership_expires_at as "expiresAt", seen.active_at as "seenAt", coalesce(p.state = 'complete', false) as managed,
        (select h.owner_id from home_profiles h where h.member_id = u.id and u.password_hash is null limit 1) as "homeOf",
        (select count(*)::int from access_exceptions e where e.user_id = u.id) as exceptions, u.created_at as "createdAt"
      from users u left join user_presence seen on seen.user_id = u.id left join onboarding_provisioning p on p.user_id = u.id
      order by u.created_at, u.id limit 500`,
    groupRows(db),
    db<{ id: string; userId: string; right: string; value: RightValue; why: string; createdAt: Date }[]>`select id, user_id as "userId", "right", value, why, created_at as "createdAt"
      from access_asks where settled_at is null
        and not exists(select 1 from home_profiles h join users m on m.id = h.member_id where m.id = access_asks.user_id and m.password_hash is null and h.claim_expires_at > now() is not true)
      order by created_at, id limit 100`,
    baseNow(db),
  ]);
  if (!everyone.some(({ owner }) => owner)) {
    await ensureOwner(db);
    const [now] = await db<{ id: string }[]>`select id from users where owner`, chosen = everyone.find(({ id }) => id === now?.id);
    if (chosen) chosen.owner = true;
  }
  return {
    you: { id: admin.id, owner: !!admin.owner || everyone.some(({ id, owner }) => owner && id === admin.id) },
    areas: config.adminAreas, adminFeatures: config.adminFeatures, makes: config.adminsMakeAdmins, gets: everyoneGets(config),
    may: { change: levelOf(admin, config.adminAreas, 'people') === 'change', makeAdmins: mayMakeAdmin(admin, config.adminAreas, config.adminsMakeAdmins) },
    everyone: everyone.map((one) => ({ ...one, mayChange: one.id !== admin.id && mayChange(admin, config.adminAreas, one) })),
    groups: groups.map((group) => ({ ...group, open: openOf(group, group.open, baseSheet(base)) })), base, asks,
  };
}

/** One person: what they have, what their group says, what is theirs alone, and the account behind it. */
export async function person(actor: SessionUser | null, id: string) {
  await requireArea(actor, 'people', 'view');
  const db = getSql(), [target] = await targets(db, { ids: [v.parse(uuid, id)] });
  if (!target) throw new AppError(404, 'Account not found.');
  const [[group], exceptions, [account]] = await Promise.all([target.groupId ? groupRows(db, target.groupId) : Promise.resolve([]), exceptionsOf(db, [target.id]),
    db<{ email: string | null; password: boolean; twice: boolean; stream: number | null; shared: number | null }[]>`select u.email, u.password_hash is not null and coalesce(s.has_password, true) as password,
      s.app_secret is not null or coalesce(s.email_step, false) as twice, (u.settings->>'personalBitrateMbps')::float8 as stream, (u.settings->>'sharedBitrateMbps')::float8 as shared
      from users u left join account_security s on s.user_id = u.id where u.id = ${target.id}`]);
  return { id: target.id, account, managed: target.managed, groupId: target.groupId, now: sheetNow(target), group: group ? groupSheet(target, group) : null,
    exceptions: exceptions.map(({ right, value, until }) => ({ right, value, until })) };
}

const sheetSchema = v.strictObject({ defaults: inviteDraftSchema, features: v.optional(featureChoicesSchema, {}) });
const groupName = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(80));
/** Makes or changes a group. Without `confirm` it only says what would change, person by person; with it, everyone in the group gets it. */
export async function saveGroup(actor: SessionUser | null, raw: unknown) {
  const admin = await requireArea(actor, 'people');
  const input = v.parse(v.strictObject({ id: v.optional(uuid), name: groupName, sheet: sheetSchema, /** What it leaves to Everyone. */ open: v.optional(v.array(v.string())), serverId: v.optional(uuid), confirm: v.optional(v.string()) }), raw);
  const db = getSql(), inside = input.id ? await targets(db, { group: input.id }) : [];
  const [before] = input.id ? await groupRows(db, input.id) : [];
  if (input.id && !before) throw new AppError(404, 'Group not found.');
  const exceptions = await exceptionsOf(db, inside.map(({ id }) => id));
  const said: Sheet = { defaults: input.sheet.defaults as InviteDefaults, features: input.sheet.features }, base = baseSheet(await baseNow(db)), open = openOf(said, input.open, base);
  const whole = open.includes('libraries') ? await onServer()(base, said.defaults.connectionId ?? before?.defaults.connectionId ?? input.serverId ?? said.defaults.serverId) : base;
  const defaults = fits(input.name, filled(said, open, whole));
  const draft: GroupRow = { id: input.id ?? '', name: input.name, defaults, features: input.sheet.features, serverId: input.serverId ?? before?.serverId ?? null };
  const next = inside.map((target) => ({ target, next: wanted(target, draft, exceptions.filter(({ userId }) => userId === target.id)) }));
  const effects = next.map(({ target, next }) => ({ id: target.id, username: target.username, changes: changesFor(target, next) })).filter(({ changes }) => changes.length);
  const version = await fingerprint({ input: { ...input, confirm: undefined }, effects, defaults });
  if (!input.confirm) return { version, effects };
  if (input.confirm !== version) throw new AppError(409, 'The group or the people in it changed. Look at the changes again.');
  const { id } = await saveInvitePreset(admin, { id: input.id, name: input.name, defaults, serverId: input.serverId }).catch((cause: unknown) => {
    // Two groups never share a name, and the database is what knows.
    if ((cause as { errno?: string }).errno === '23505') throw new AppError(409, 'A group already has that name.', 'coast_group_name_taken');
    throw cause;
  });
  await db`update invite_presets set features = ${input.sheet.features}::jsonb, open_rights = ${open}::jsonb where id = ${id}`;
  const [saved] = await groupRows(db, id);
  // With what was saved, which knows its Jellyfin server now.
  const missed = await applyAll(admin, inside.map((target) => ({ target, next: wanted(target, saved, exceptions.filter(({ userId }) => userId === target.id)) })));
  return { id, missed };
}
/** Deletes a group. The people in it keep what they have, without a group. */
export async function deleteGroup(actor: SessionUser | null, id: string) {
  const admin = await requireArea(actor, 'people');
  await getSql().begin(async (db) => {
    // What is theirs alone has to know what to go back to once the group is gone.
    const inside = await targets(db as unknown as Sql, { group: v.parse(uuid, id) }), [group] = await groupRows(db as unknown as Sql, id);
    if (!group) throw new AppError(404, 'Group not found.');
    for (const target of inside) await keepBacks(db as unknown as Sql, target, group);
    const [gone] = await db`delete from invite_presets where id = ${id} returning name`;
    await audit(db as unknown as Sql, 'group.deleted', admin.id, null, { name: gone.name });
  });
  return { ok: true };
}
/** Before someone is without a group: what each of their exceptions goes back to is what the group said. */
async function keepBacks(db: Sql, target: Target, group: GroupRow) {
  const base = groupSheet(target, group);
  for (const { right } of await exceptionsOf(db, [target.id])) {
    const known = rightOf(right);
    if (known) await db`update access_exceptions set back = ${json({ was: known.read(base) })}::jsonb where user_id = ${target.id} and "right" = ${right}`;
  }
}

/** Puts someone in a group, or in none. Without `confirm` it only says what would change for them. */
export async function moveToGroup(actor: SessionUser | null, userId: string, raw: unknown) {
  const admin = await requireArea(actor, 'people');
  const input = v.parse(v.strictObject({ groupId: v.nullable(uuid), confirm: v.optional(v.string()) }), raw);
  const db = getSql(), [target] = await targets(db, { ids: [v.parse(uuid, userId)] });
  if (!target) throw new AppError(404, 'Account not found.');
  if (target.role !== 'user') throw new AppError(409, 'Groups are for members. An admin gets everything.');
  const [group] = input.groupId ? await groupRows(db, input.groupId) : [];
  if (input.groupId && !group) throw new AppError(404, 'Group not found.');
  const [previous] = target.groupId ? await groupRows(db, target.groupId) : [];
  const exceptions = await exceptionsOf(db, [target.id]);
  // Leaving for no group changes nothing by itself: they keep what they have.
  const next = group ? wanted(target, group, exceptions) : going(target), changes = changesFor(target, next);
  const version = await fingerprint({ userId, groupId: input.groupId, changes });
  if (!input.confirm) return { version, changes };
  if (input.confirm !== version) throw new AppError(409, 'This account or the group changed. Look at the changes again.');
  await db.begin(async (tx) => {
    if (!group && previous) await keepBacks(tx as unknown as Sql, target, previous);
    if (group) await tx`update access_exceptions set back = null where user_id = ${target.id}`;
    await tx`update users set group_id = ${input.groupId} where id = ${target.id}`;
    await audit(tx as unknown as Sql, 'account.group', admin.id, target.id, { from: previous?.name ?? null, to: group?.name ?? null });
  });
  const missed = group ? await applyAll(admin, [{ target, next }]) : [];
  return { ok: true, missed };
}

const rightValue = v.union([v.boolean(), v.null(), v.number(), v.array(v.string()), v.pipe(v.string(), v.maxLength(4000)),
  v.strictObject({ windows: v.array(v.strictObject({ DayOfWeek: v.string(), StartHour: v.number(), EndHour: v.number() })), zone: v.optional(v.string()) })]);
const until = v.optional(v.nullable(v.pipe(v.string(), v.isoTimestamp())));
async function member(db: Sql, userId: string) {
  const [target] = await targets(db, { ids: [v.parse(uuid, userId)] });
  if (!target) throw new AppError(404, 'Account not found.');
  if (target.role !== 'user') throw new AppError(409, 'Exceptions are for members. An admin gets everything.');
  const [group] = target.groupId ? await groupRows(db, target.groupId) : [];
  return { target, group, exceptions: await exceptionsOf(db, [target.id]) };
}
/** Something else for one person, for good or until a moment. Saying what their group says already takes the exception away. */
export async function setException(actor: SessionUser | null, userId: string, raw: unknown) {
  const admin = await requireArea(actor, 'people');
  const input = v.parse(v.strictObject({ right: v.string(), value: rightValue, until }), raw);
  const right = rightOf(input.right);
  if (!right) throw new AppError(400, 'Coast does not know this right.');
  if (input.until && Date.parse(input.until) <= Date.now()) throw new AppError(400, 'Choose an end that is still to come.');
  const db = getSql(), { target, group, exceptions } = await member(db, userId);
  if (right.managed && !target.managed) throw new AppError(409, 'This needs a Jellyfin account Coast made for them.');
  if (right.kind === 'feature' && input.value === null) throw new AppError(400, 'Choose on or off.');
  const mine = exceptions.find((one) => one.right === right.id);
  const base = wanted(target, group, exceptions, [right.id]), usual = right.read(base);
  const lifts = sameValue(usual, input.value as RightValue);
  // Over the others once more, in order: what this one says along is theirs where they have that as their own.
  const next = lifts ? base : laid(base, [...exceptions.filter((one) => one.right !== right.id), { right: right.id, value: input.value as RightValue }]);
  await db.begin(async (tx) => {
    if (lifts) await tx`delete from access_exceptions where user_id = ${target.id} and "right" = ${right.id}`;
    else await tx`insert into access_exceptions(user_id, "right", value, back, until, created_by)
      values(${target.id}, ${right.id}, ${json(input.value)}::jsonb, ${group ? null : json(mine?.back ?? { was: usual })}::jsonb, ${input.until ?? null}, ${admin.id})
      on conflict (user_id, "right") do update set value = excluded.value, until = excluded.until, created_by = excluded.created_by`;
    await audit(tx as unknown as Sql, lifts ? 'account.exception-lifted' : 'account.exception', admin.id, target.id, { right: right.id, value: input.value, until: input.until ?? null });
  });
  // What can't be written is not kept either: an exception that stayed without being in force would stand in the way of every later one.
  const back = async () => {
    if (mine) await db`insert into access_exceptions(user_id, "right", value, back, until, created_by) values(${target.id}, ${right.id}, ${json(mine.value)}::jsonb, ${mine.back ? json(mine.back) : null}::jsonb, ${mine.until}, ${admin.id})
      on conflict (user_id, "right") do update set value = excluded.value, until = excluded.until`;
    else await db`delete from access_exceptions where user_id = ${target.id} and "right" = ${right.id}`;
  };
  let missed: Awaited<ReturnType<typeof applyAll>>;
  try { missed = await applyAll(admin, [{ target, next }]); } catch (cause) { await back(); throw cause; }
  if (missed.length) { await back(); throw new AppError(409, missed[0].message); }
  return { ok: true, lifted: lifts, missed };
}
/** Back to what the group says, or to what they had before. */
export async function dropException(actor: SessionUser | null, userId: string, rightId: string) {
  const admin = await requireArea(actor, 'people');
  const db = getSql(), { target, group, exceptions } = await member(db, userId);
  if (!exceptions.some(({ right }) => right === rightId)) return { ok: true, missed: [] };
  // Written back first. An exception whose access could not be taken back stays, so that its end still comes.
  const missed = await applyAll(admin, [{ target, next: wanted(target, group, exceptions, [rightId]) }]);
  if (missed.length) throw new AppError(409, missed[0].message);
  await db.begin(async (tx) => {
    await tx`delete from access_exceptions where user_id = ${target.id} and "right" = ${rightId}`;
    await audit(tx as unknown as Sql, 'account.exception-lifted', admin.id, target.id, { right: rightId });
  });
  return { ok: true, missed };
}
/** Before a member becomes an admin: what was theirs alone is written back, so that nothing meant to end stays for good once they are a
 * member again. Their group's own say stays as it is. */
export async function liftExceptions(actor: SessionUser | null, userId: string) {
  const db = getSql(), [target] = await targets(db, { ids: [v.parse(uuid, userId)] });
  if (!target || target.role !== 'user') return;
  const exceptions = await exceptionsOf(db, [target.id]);
  if (!exceptions.length) return;
  const admin = await requireArea(actor, 'people'), [group] = target.groupId ? await groupRows(db, target.groupId) : [];
  const missed = await applyAll(admin, [{ target, next: wanted(target, group, exceptions, exceptions.map(({ right }) => right)) }]);
  if (missed.length) throw new AppError(409, missed[0].message);
}

/** For what Coast does by itself: it does that on the owner's behalf. */
async function theOwner(db: Sql): Promise<SessionUser | undefined> {
  const read = () => db<{ id: string; username: string; email: string | null; settings: SessionUser['settings'] }[]>`select id, username, email, settings from users where owner limit 1`;
  let [row] = await read();
  if (!row) { await ensureOwner(db); [row] = await read(); }
  return row && { ...row, role: 'admin', owner: true };
}
/** Someone who joined by invite is all set up. Their Jellyfin account was made as the invite said, and the group may have changed since that was sent, so they get what it says now. */
export async function catchUp(userId: string) {
  const db = getSql(), [target] = await targets(db, { ids: [userId] });
  if (!target?.groupId || !target.managed || target.role !== 'user') return;
  const [[group], exceptions] = await Promise.all([groupRows(db, target.groupId), exceptionsOf(db, [target.id])]), next = wanted(target, group, exceptions);
  if (!changesFor(target, next).length) return;
  const owner = await theOwner(db);
  if (owner) await apply(owner, target, next);
}

/** Ends what has run out, on the owner's behalf. One that cannot be written back yet stays, and is tried again. */
export async function endExceptions() {
  const db = getSql();
  const due = await db<{ userId: string; right: string }[]>`select user_id as "userId", "right" from access_exceptions where until <= now() order by user_id limit 200`;
  if (!due.length) return 0;
  const owner = await theOwner(db);
  if (!owner) return 0;
  let ended = 0;
  for (const userId of new Set(due.map((one) => one.userId))) {
    const rights = due.filter((one) => one.userId === userId).map(({ right }) => right);
    try {
      const { target, group, exceptions } = await member(db, userId);
      await apply(owner, target, wanted(target, group, exceptions, rights));
      await db.begin(async (tx) => {
        await tx`delete from access_exceptions where user_id = ${userId} and "right" = any(${rights}::text[]) and until <= now()`;
        await audit(tx as unknown as Sql, 'account.exception-ended', null, userId, { rights });
      });
      ended += rights.length;
    } catch (cause) {
      void logDiagnostic('warn', 'job.failed', { stage: 'access-exceptions', failure: classifyFailure(cause) });
    }
  }
  return ended;
}

/** Asking an admin for something. One open ask a right; asking again replaces it. */
export async function askAccess(actor: SessionUser | null, raw: unknown) {
  const user = requireUser(actor);
  const input = v.parse(v.strictObject({ right: v.string(), value: rightValue, why: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(300)), '') }), raw);
  // What only stands among the settings of Jellyfin is not for asking.
  if (!rightOf(input.right) || rightOf(input.right)?.kind === 'setting') throw new AppError(400, 'Coast does not know this right.');
  if (user.role !== 'user') throw new AppError(409, 'An admin gets everything already.');
  if (input.right === 'bitrate' && input.value !== null && !(typeof input.value === 'number' && input.value >= 1 && input.value <= 1000)) throw new AppError(400, 'Choose from 1 to 1000 Mbps, or no limit.');
  const db = getSql();
  const [asked] = await db<{ id: string }[]>`insert into access_asks(user_id, "right", value, why) values(${user.id}, ${input.right}, ${json(input.value)}::jsonb, ${input.why})
    on conflict (user_id, "right") where settled_at is null do update set value = excluded.value, why = excluded.why, created_at = now() returning id`;
  if (input.right === 'bitrate') await tellOfBitrate(user, input.value as number | null, input.why);
  // An automation may answer it. It never holds up the asking.
  void import('../automations/engine.server').then(({ fire }) => fire('access', { person: user.id, ask: asked.id, right: input.right, what: input.why }, `${asked.id}:${Date.now()}`)).catch(() => {});
  return { ok: true };
}
/** What someone asked for and what became of it, newest first. */
export async function ownAsks(actor: SessionUser | null) {
  const user = requireUser(actor);
  return getSql()<{ id: string; right: string; value: RightValue; why: string; createdAt: Date; settledAt: Date | null; granted: boolean | null }[]>`
    select id, "right", value, why, created_at as "createdAt", settled_at as "settledAt", granted from access_asks where user_id = ${user.id} order by created_at desc, id limit 30`;
}
/** What someone plays in at most, when that is a limit they can ask to have lifted: the one Coast keeps in the Jellyfin account it made for them.
 * One set for their streams in Coast alone holds whatever is said to this, so then there is nothing to ask here. */
export async function ownBitrate(actor: SessionUser | null): Promise<{ limit: number; until: Date | null; asked: number | null | undefined } | null> {
  const user = requireUser(actor), db = getSql();
  if (user.role !== 'user') return null;
  const [target] = await targets(db, { ids: [user.id] }), limit = target?.managed ? (rightOf('bitrate')!.read(sheetNow(target)) as number | null) : null;
  if (limit === null) return null;
  const [mine] = await db<{ stream: number | null }[]>`select (settings->>'personalBitrateMbps')::float8 as stream from users where id = ${user.id}`;
  if (mine?.stream != null && mine.stream <= limit) return null;
  const [[own], [ask]] = await Promise.all([
    db<{ until: Date | null }[]>`select until from access_exceptions where user_id = ${user.id} and "right" = 'bitrate'`,
    db<{ value: number | null }[]>`select value from access_asks where user_id = ${user.id} and "right" = 'bitrate' and settled_at is null`,
  ]);
  return { limit, until: own?.until ?? null, asked: ask ? ask.value : undefined };
}
const bitrateNote = (userId: string) => `access-request:${userId}:bitrate`;
/** `Up to 40 Mbps`. */
const upTo = (value: RightValue) => (value === null ? 'Without a limit' : `Up to ${value} Mbps`);
async function lookAfterPeople(db: Sql) {
  const { adminAreas } = await getConfig(), admins = await db<{ id: string; owner: boolean }[]>`select id, owner from users where role = 'admin' and not disabled and coalesce(membership_expires_at > now(), true)`;
  return admins.filter((one) => levelOf({ role: 'admin', owner: one.owner }, adminAreas, 'people') === 'change').map(({ id }) => id);
}
async function tellOfBitrate(user: SessionUser, value: number | null, why: string) {
  const name = user.settings.profile?.displayName || user.username;
  await notifyMany((await lookAfterPeople(getSql())).map((userId) => ({ userId, kind: 'access-request', level: 'persistent' as const, sourceKey: bitrateNote(user.id),
    title: `${name} asks for a higher quality`, body: [upTo(value), why && `“${why}”`].filter(Boolean).join('. '), data: { destination: '/backstage/people' } })));
}
const accessNote = (userId: string) => `access-request:${userId}`;
const nameIn = (db: Sql, alias: string) => db`coalesce(nullif(${db(alias)}.settings#>>'{profile,displayName}', ''), ${db(alias)}.username)`;
/** An owner of a home who looks after everyone's access needs to ask nobody. */
export async function givesAccess(user: SessionUser) { return user.role === 'admin' && (!!user.owner || levelOf(user, (await getConfig()).adminAreas, 'people') === 'change'); }
/** Takes back what was asked, or already said, for a profile that was going to have an account of its own. */
export async function forgetAccess(memberId: string) {
  const db = getSql();
  await db`delete from access_asks where user_id = ${memberId} and "right" = 'libraries'`;
  await db`delete from notifications where source_key = ${accessNote(memberId)}`;
}
/** Every admin who looks after people hears it, and one answer is enough. */
async function tellAdmins(memberId: string) {
  const db = getSql(), [about] = await db<{ name: string; owner: string }[]>`select ${nameIn(db, 'm')} as name, ${nameIn(db, 'o')} as owner
    from home_profiles h join users m on m.id = h.member_id join users o on o.id = h.owner_id where h.member_id = ${memberId}`;
  if (!about) return;
  await notifyMany((await lookAfterPeople(db)).map((userId) => ({ userId, kind: 'access-request', level: 'persistent' as const, sourceKey: accessNote(memberId),
    title: `${about.owner} asks for library access`, body: `For ${about.name}, who gets their own account.`, data: { destination: '/backstage/people' } })));
}
/**
 * The owner of a home asks that a profile which gets an account of its own has its libraries there too. An admin can say yes before there
 * is one: `claimAccess` gives it then. An owner who gives access themselves has said yes with this. What was asked or said for this link stays.
 */
export async function askForMember(actor: SessionUser, memberId: string, libraries: string[]) {
  const db = getSql(), gives = await givesAccess(actor), name = actor.settings.profile?.displayName || actor.username;
  const [asked] = await db`insert into access_asks(user_id, "right", value, why, settled_at, settled_by, granted)
    select ${memberId}::uuid, 'libraries', ${json(libraries)}::jsonb, ${`${name} asks for them`}::text, ${gives ? db`now()` : null}::timestamptz, ${gives ? actor.id : null}::uuid, ${gives ? true : null}::boolean
    where not exists (select 1 from access_asks where user_id = ${memberId} and "right" = 'libraries' and coalesce(granted, true)) returning id`;
  if (!asked || gives) return;
  await tellAdmins(memberId);
  void import('../automations/engine.server').then(({ fire }) => fire('access', { person: memberId, ask: asked.id, right: 'libraries', what: `${name} asks for them` }, `${asked.id}:${Date.now()}`)).catch(() => {});
}
/** Libraries for someone whose account came out of a home, within the limits they had there. */
async function giveLibraries(admin: string | null, memberId: string, value: RightValue) {
  await (await import('./home-profiles.server')).openLibraries(memberId, value === 'all' ? 'all' : value as string[]);
  await audit(getSql(), 'account.exception', admin, memberId, { right: 'libraries', value, until: null });
}
/** They have their account. What an admin said yes to before that is theirs now. Whatever stands in the way, the account is there, and an admin is asked again. */
export async function claimAccess(memberId: string) {
  const db = getSql(), [yes] = await db<{ id: string; value: RightValue; by: string | null }[]>`select id, value, settled_by as by from access_asks
    where user_id = ${memberId} and "right" = 'libraries' and granted order by settled_at desc limit 1`;
  if (!yes) return;
  try {
    await giveLibraries(yes.by, memberId, yes.value);
  } catch (cause) {
    void logDiagnostic('warn', 'application.failed', { operation: 'settings', failure: classifyFailure(cause) });
    await db`update access_asks set settled_at = null, settled_by = null, granted = null where id = ${yes.id}`;
    await tellAdmins(memberId);
  }
}
/** Yes, with what and until when, or no. A yes is an exception for that person. */
export async function settleAsk(actor: SessionUser | null, id: string, raw: unknown) {
  const admin = await requireArea(actor, 'people');
  const input = v.parse(v.strictObject({ grant: v.boolean(), value: v.optional(rightValue), until }), raw);
  const db = getSql();
  const [ask] = await db<{ userId: string; right: string; value: RightValue }[]>`select user_id as "userId", "right", value from access_asks where id = ${v.parse(uuid, id)} and settled_at is null`;
  if (!ask) throw new AppError(404, 'This was answered already.');
  const value = input.value ?? ask.value;
  // Someone who came out of a home, or is about to. Without an account yet they get it with that. Locked, so that a claim at the same
  // moment comes before or after this as a whole.
  const home = ask.right !== 'libraries' ? undefined : await db.begin(async (tx) => {
    const [one] = await tx<{ owner: string; name: string; waits: boolean }[]>`select h.owner_id as owner, ${nameIn(db, 'm')} as name, m.password_hash is null as waits from users m join home_profiles h on h.member_id = m.id
      where m.id = ${ask.userId} and (m.password_hash is null or exists(select 1 from account_audit where subject_id = m.id and event = 'account.promoted')) for update of m`;
    if (one && input.grant && input.until) throw new AppError(409, 'This is given without an end. You can set one on their own page.');
    if (one?.waits) await tx`update access_asks set settled_at = now(), settled_by = ${admin.id}, granted = ${input.grant}, value = ${json(value)}::jsonb where id = ${id} and settled_at is null`;
    return one;
  });
  if (!home?.waits) {
    if (input.grant && home) await giveLibraries(admin.id, ask.userId, value);
    else if (input.grant) {
      const { missed } = await setException(admin, ask.userId, { right: ask.right, value, until: input.until });
      if (missed.length) throw new AppError(409, missed[0].message);
    }
    await db`update access_asks set settled_at = now(), settled_by = ${admin.id}, granted = ${input.grant} where id = ${id} and settled_at is null`;
  }
  if (ask.right === 'bitrate') {
    await db`delete from notifications where source_key = ${bitrateNote(ask.userId)}`;
    await notify({ userId: ask.userId, kind: 'access-answer', sourceKey: `access-answer:${id}`, title: input.grant ? 'You can play in a higher quality' : 'Your quality stays as it is for now',
      body: !input.grant ? 'You can ask again whenever you like.' : `${upTo(value)}${input.until ? ', for a while. Then it goes back by itself.' : '.'}`, data: { destination: '/settings/playback' } });
  }
  if (ask.right === 'libraries') {
    await db`delete from notifications where source_key = ${accessNote(ask.userId)}`;
    // Whoever looks after the home asked, so they hear it.
    if (home && home.owner !== admin.id) await notify({ userId: home.owner, kind: 'access-answer', sourceKey: `access-answer:${id}`, title: input.grant ? `${home.name} gets library access` : `No library access for ${home.name} for now`,
      body: !input.grant ? 'Everything else in Coast is theirs to use.' : home.waits ? 'It starts with their own account.' : 'It shows up as soon as Jellyfin has opened it.', data: { destination: '/settings/account?view=profile' } });
  }
  return { ok: true };
}

const everyonePatch = v.partial(v.strictObject(Object.fromEntries(featureRights.map(({ id }) => [id, v.boolean()])) as Record<GroupFeature, v.BooleanSchema<undefined>>));
const rightValues = v.record(v.picklist(managedRights.map(({ id }) => id)), rightValue);
/** Changes Everyone, the group everyone is in: what of Coast everyone gets, and what Jellyfin holds them to. It counts wherever a group
 * leaves something open, and for whoever no group speaks for. Without `confirm` it only says who it changes. Whoever has something
 * else than everyone had keeps it, as something of their own. */
export async function saveEveryone(actor: SessionUser | null, raw: unknown) {
  const admin = await requireArea(actor, 'people', 'change');
  const input = v.parse(v.strictObject({ features: v.optional(everyonePatch, {}), rights: v.optional(rightValues), confirm: v.optional(v.string()) }), raw);
  const db = getSql(), config = await getConfig(), rights = (input.rights ?? await baseNow(db)) as Base, before = baseSheet(await baseNow(db)), after = baseSheet(rights);
  fits('Everyone', after);
  const gets = everyoneGets(config), features = Object.fromEntries(Object.entries(input.features).filter(([id, on]) => gets[id as GroupFeature] !== on)) as Partial<Record<GroupFeature, boolean>>;
  const patch = everyoneSettings(features), then: CoastConfig = { ...config, ...patch, features: { ...config.features, ...patch.features } };
  const changed = managedRights.filter((right) => !sameValue(right.read(before), right.read(after))), at = onServer();

  // The groups that leave open what changes, with it filled in.
  const groups = new Map((await groupRows(db)).map((group) => [group.id, group])), touched = new Map<string, { group: GroupRow; open: string[] }>();
  if (changed.length) for (const group of groups.values()) {
    const open = openOf(group, group.open, before);
    if (group.defaults.account === 'coast' || !changed.some(({ id }) => open.includes(id))) continue;
    const next = { ...group, defaults: fits(group.name, filled(group, open, open.includes('libraries') ? await at(after, group.defaults.connectionId) : after)) };
    touched.set(group.id, { group: next, open });
  }

  const everyone = await targets(db, { all: true }), exceptions = Map.groupBy(await exceptionsOf(db, everyone.map(({ id }) => id)), ({ userId }) => userId);
  const people: { target: Target; next: Sheet; changes: Change[] }[] = [];
  /** What someone goes back to once something of their own ends, as Everyone is on their server. */
  const backs: { user: string; right: string; was: RightValue; kept?: RightValue }[] = [];
  for (const target of everyone) {
    const granted = (config: CoastConfig, key: GroupFeature) => userFeatureGrant(config, { role: target.role, owner: target.owner, access: target.access, settings: { featurePermissions: target.permissions, allowPlaybackSharing: target.shares } }, key);
    const changes: Change[] = (Object.keys(features) as GroupFeature[]).map((right) => ({ right, from: granted(config, right), to: granted(then, right) })).filter(({ from, to }) => from !== to);
    let next = going(target), kept: { right: string; value: RightValue }[] = [];
    if (target.role === 'user' && target.managed && changed.length) {
      const own = exceptions.get(target.id) ?? [], group = target.groupId ? groups.get(target.groupId) : undefined;
      if (group && groupSheet(target, group).defaults.account !== 'coast') { const now = touched.get(group.id); if (now) next = wanted(target, now.group, own); }
      else ({ sheet: next, kept } = following(next, await at(before, target.authority), await at(after, target.authority), own.map(({ right }) => right)));
      const inJellyfin = changesFor(target, next);
      if (inJellyfin.length) fits(target.username, next);
      changes.push(...inJellyfin);
      if (group) kept = [];
    }
    for (const right of changed) {
      const mine = exceptions.get(target.id)?.find((one) => one.right === right.id)?.back, own = kept.find((one) => one.right === right.id);
      if (!mine && !own) continue;
      const was = right.read(await at(before, target.authority)), to = right.read(await at(after, target.authority));
      // It moves along where it was as everyone was.
      if (own) backs.push({ user: target.id, right: right.id, was: to, kept: own.value }); else if (sameValue(mine!.was, was)) backs.push({ user: target.id, right: right.id, was: to });
    }
    people.push({ target, next, changes });
  }
  const effects = people.filter(({ changes }) => changes.length).map(({ target, changes }) => ({ id: target.id, username: target.username, changes }));
  const version = await fingerprint({ features, rights, effects, groups: [...touched.values()].map(({ group }) => group.defaults) });
  if (!input.confirm) return { version, effects };
  if (input.confirm !== version) throw new AppError(409, 'Something changed meanwhile. Look at the changes again.');

  const saved = await changeConfig(admin, async (previous, db) => {
    // The owner may have closed People, or the account, since the request was let in.
    const [still] = await db<{ role: 'admin' | 'user'; owner: boolean }[]>`select role, owner from users where id = ${admin.id} and not disabled for update`;
    if (still?.role !== 'admin' || levelOf(still, previous.adminAreas, 'people') !== 'change') throw new AppError(403, 'Only the owner changes this part of Coast.', 'coast_owner_required');
    if (input.rights) await db`insert into system_settings(key, value) values('everyone', ${{ rights }}::jsonb) on conflict (key) do update set value = excluded.value`;
    for (const { group, open } of touched.values()) await db`update invite_presets set defaults = ${group.defaults}::jsonb, open_rights = ${open}::jsonb, updated_at = now() where id = ${group.id}`;
    for (const { user, right, was, kept } of backs) {
      if (kept === undefined) await db`update access_exceptions set back = ${json({ was })}::jsonb where user_id = ${user} and "right" = ${right} and back is not null`;
      else await db`insert into access_exceptions(user_id, "right", value, back, created_by) values(${user}, ${right}, ${json(kept)}::jsonb, ${json({ was })}::jsonb, ${admin.id}) on conflict (user_id, "right") do nothing`;
    }
    await audit(db, 'server.features', admin.id, null, { features, ...(changed.length && { rights: Object.fromEntries(changed.map((right) => [right.id, right.read(after)])) }) });
    return patch;
  });
  const missed = await applyAll(admin, people.filter(({ target, next }) => target.role === 'user' && changesFor(target, next).length));
  return { gets: everyoneGets(saved), missed };
}

const areasPatch = v.strictObject({
  areas: v.optional(v.partial(v.strictObject(Object.fromEntries(adminAreas.map((area) => [area, v.picklist(adminLevels)])) as Record<AdminArea, v.PicklistSchema<typeof adminLevels, undefined>>))),
  features: v.optional(v.partial(v.strictObject(Object.fromEntries(featureRights.map(({id}) =>
    [id, v.nullable(v.boolean())])) as Record<GroupFeature, v.NullableSchema<v.BooleanSchema<undefined>, undefined>>))),
  makes: v.optional(v.boolean()),
});
/** What admins get to, and whether they may make admins. Only the owner says. */
export async function saveAdminAreas(actor: SessionUser | null, raw: unknown) {
  const admin = requireUser(actor);
  if (!admin.owner) throw new AppError(403, 'Only the owner says what admins get to.', 'coast_owner_required');
  const input = v.parse(areasPatch, raw);
  const next = await changeConfig(admin, async (previous, db) => {
    // A handover can have completed since the request was authenticated.
    const [still] = await db`select id from users where id=${admin.id} and owner and role='admin' and not disabled for update`;
    if (!still) throw new AppError(403, 'Only the owner says what admins get to.', 'coast_owner_required');
    const adminFeatures = { ...previous.adminFeatures };
    for (const key of Object.keys(input.features ?? {}) as GroupFeature[]) {
      const value = input.features![key];
      if (value == null) delete adminFeatures[key];
      else adminFeatures[key] = value;
    }
    await audit(db, 'admins.areas', admin.id, null, input as Record<string, unknown>);
    return {
      ...(input.areas && { adminAreas: { ...previous.adminAreas, ...input.areas } as AdminAreas }),
      ...(input.features && { adminFeatures }),
      ...(input.makes !== undefined && { adminsMakeAdmins: input.makes }),
    };
  });
  return { areas: next.adminAreas, adminFeatures: next.adminFeatures, makes: next.adminsMakeAdmins };
}

/** Hands the server to another admin. There is always exactly one owner, so whoever it was is an admin from then on. */
export async function handOver(actor: SessionUser | null, raw: unknown, sessionId?: string) {
  const owner = requireUser(actor);
  if (!owner.owner) throw new AppError(403, 'Only the owner hands the server over.', 'coast_owner_required');
  const input = v.parse(v.strictObject({ to: uuid, password: v.optional(v.pipe(v.string(), v.maxLength(128))) }), raw);
  if (input.to === owner.id) throw new AppError(400, 'Choose another admin.');
  await getSql().begin(async (db) => {
    await db`select pg_advisory_xact_lock_shared(hashtextextended('coast:configuration',0))`;
    await db`select pg_advisory_xact_lock(73001602)`;
    const [mine] = await db<{ hash: string | null; owner: boolean }[]>`select password_hash as hash, owner from users where id = ${owner.id} for update`;
    if (!mine?.owner) throw new AppError(403, 'Only the owner hands the server over.', 'coast_owner_required');
    // Someone without a password says who they are under Security first, and so may everyone.
    if (input.password === undefined && sessionId) await requireProof({ user: owner, sessionId }, db);
    else if (input.password === undefined || !mine.hash || !await Bun.password.verify(input.password, mine.hash)) throw new AppError(403, 'That is not your password.', 'password_incorrect');
    const [next] = await db<{ ready: boolean }[]>`select role = 'admin' and not disabled and password_hash is not null and membership_expires_at is null as ready
      from users where id = ${input.to} for update`;
    if (!next) throw new AppError(404, 'Account not found.');
    if (!next.ready) throw new AppError(409, 'Make them an admin first. The owner is an admin with a password of their own.');
    const [home] = await db`select 1 from home_profiles where member_id = ${input.to}`;
    if (home) throw new AppError(409, 'They are in someone else’s home. They leave that one first, because whoever owns the server can’t be in one.');
    const previous = await getFeatureConfig(owner.id, db);
    const incoming = await getFeatureConfig(input.to, db);
    await db`update users set owner = false where id = ${owner.id}`;
    await db`update users set owner = true where id = ${input.to}`;
    await applyFeatureWithdrawal(db, owner.id, owner.id, previous.features);
    await applyFeatureWithdrawal(db, owner.id, input.to, incoming.features);
    await audit(db as unknown as Sql, 'account.owner', owner.id, input.to);
  });
  invalidateFeatureSubject(owner.id);
  invalidateFeatureSubject(input.to);
  return { ok: true };
}

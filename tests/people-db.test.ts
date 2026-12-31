import { afterAll, beforeAll, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { getSql } from '../src/lib/server/db';
import { createUser, deleteUser, updateMemberFeatures, updateUser, type SessionUser } from '../src/lib/server/auth';
import { askAccess, endExceptions, handOver, moveToGroup, ownBitrate, people, person, saveAdminAreas, saveGroup, setException, settleAsk, dropException } from '../src/lib/server/auth/people.server';
import { accountDetails, manageAccount } from '../src/lib/server/auth/account-management.server';
import { inviteOverview, memberInviteGrant, memberInviteOverview, requestMemberInvite } from '../src/lib/server/auth/invites.server';
import { changeManagedHomeSuspension, homeProfilePicker, revokeManagedHomeSessions, saveHomeProfile } from '../src/lib/server/auth/home-profiles.server';
import { initialManagedAccess } from '../src/lib/auth/home-profile';
import { handleHomeProfiles } from '../src/lib/server/api/home-profiles.server';
import { actions } from '../src/routes/(classic)/home-profiles/+page.server';
import { replaceRequestConfig, getConfig } from '../src/lib/server/config';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const sql = process.env.COAST_DB_TEST === '1' ? getSql() : (undefined as never as ReturnType<typeof getSql>);
const tag = `p${Date.now().toString(36)}`;
const who: Record<string, SessionUser> = {};
let before: unknown;

async function make(name: string, role: 'admin' | 'user', owner = false) {
  const hash = await Bun.password.hash('Right-pass1', { algorithm: 'argon2id', memoryCost: 19456, timeCost: 2 });
  const [row] = await sql`insert into users(username, password_hash, role, owner) values(${`${tag}-${name}`}, ${hash}, ${role}, ${owner}) returning id, username`;
  who[name] = { id: row.id, username: row.username, email: null, role, settings: {}, ...(owner && { owner: true }) };
}
const fresh = async (name: string) => { const [row] = await sql`select role, owner, disabled, access_defaults as access, settings->'featurePermissions' as permissions, group_id as "groupId" from users where id=${who[name].id}`; return row; };
const refused = (work: Promise<unknown>) => work.then(() => undefined, (cause: { status?: number; code?: string; message?: string }) => cause);
const sheet = (access: Record<string, boolean>, features: Record<string, boolean>) => ({ defaults: { access }, features });
/** The config is kept for a request; a test has no request, so it is read again after each change. */
const reread = async () => replaceRequestConfig(await getConfig(sql as never));

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  [{ value: before }] = [...await sql`select value from system_settings where key='coast'`, { value: null }];
  await sql`update users set owner=false where owner`;
  await make('owner', 'admin', true); await make('admin', 'admin'); await make('ann', 'user'); await make('ben', 'user'); await make('cy', 'user');
});
afterAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  await sql`delete from users where id in (select h.member_id from home_profiles h join users u on u.id=h.owner_id where u.username like ${`${tag}-%`})`;
  await sql`delete from users where username like ${`${tag}-%`}`;
  await sql`delete from invite_presets where name like ${`${tag}%`}`;
  if (before) await sql`update system_settings set value=${before as never}::jsonb where key='coast'`; else await sql`delete from system_settings where key='coast'`;
});

run('the update makes the admin who has been there longest the owner, and only one', async () => {
  await sql`update users set owner=false where owner`;
  const pick = readFileSync('drizzle/0123_owner_and_groups.sql', 'utf8').split('--> statement-breakpoint').at(-1)!;
  await sql.unsafe(pick);
  await sql.unsafe(pick);
  const owners = await sql`select id from users where owner`;
  expect(owners).toHaveLength(1);
  const [{ id }] = await sql`select id from users where role='admin' and not disabled and membership_expires_at is null order by (password_hash is not null) desc, created_at, id limit 1`;
  expect(owners[0].id).toBe(id);
  await sql`update users set owner=false where owner`;
  await sql`update users set owner=true where id=${who.owner.id}`;
  expect((await refused(sql`update users set owner=true where id=${who.admin.id}`))).toBeDefined();
});

run('only the owner changes an admin or makes one, and nobody takes the owner away', async () => {
  expect((await refused(updateUser(who.admin, who.owner.id, { role: 'user' })))?.status).toBe(409);
  expect((await refused(deleteUser(who.admin, who.owner.id)))?.status).toBe(409);
  // Signing someone out everywhere is a change to them too.
  expect((await refused(manageAccount(who.admin, who.owner.id, { action: 'revoke-sessions' })))?.status).toBe(409);
  expect((await refused(updateUser(who.owner, who.owner.id, { role: 'user' })))?.status).toBe(400);
  expect((await refused(updateUser(who.admin, who.ann.id, { role: 'admin' })))?.code).toBe('coast_owner_required');
  expect((await refused(createUser(who.admin, { username: `${tag}-x`, password: 'Right-pass1', role: 'admin' })))?.code).toBe('coast_owner_required');
  // A member is still theirs to change.
  await updateUser(who.admin, who.ann.id, { disabled: true });
  await updateUser(who.admin, who.ann.id, { disabled: false });
  // Once the owner lets admins make admins, they can; changing an admin stays the owner's.
  await saveAdminAreas(who.owner, { makes: true }); await reread();
  await updateUser(who.admin, who.cy.id, { role: 'admin' });
  expect((await refused(updateUser(who.admin, who.cy.id, { role: 'user' })))?.code).toBe('coast_owner_required');
  await updateUser(who.owner, who.cy.id, { role: 'user' });
  expect((await refused(saveAdminAreas(who.admin, { makes: true })))?.status).toBe(403);
  await saveAdminAreas(who.owner, { makes: false }); await reread();
  expect((await fresh('owner')).owner).toBe(true);
});

run('what admins get to is the owner’s to say', async () => {
  await saveAdminAreas(who.owner, { areas: { people: 'view' } }); await reread();
  expect((await people(who.admin)).may.change).toBe(false);
  expect((await refused(setException(who.admin, who.ann.id, { right: 'music', value: true })))?.code).toBe('coast_owner_required');
  await saveAdminAreas(who.owner, { areas: { people: 'hidden' } }); await reread();
  expect((await refused(people(who.admin)))?.status).toBe(403);
  expect((await people(who.owner)).you.owner).toBe(true);
  await saveAdminAreas(who.owner, { areas: { people: 'change' } }); await reread();
  expect((await getConfig(sql as never)).adminAreas).toEqual({ people: 'change', requests: 'change', automations: 'change', services: 'change', server: 'change', titles: 'change' });
});

let group = '';
run('joining a group gives what it says, and changing the group reaches everyone in it', async () => {
  const made = await saveGroup(who.owner, { name: `${tag} friends`, sheet: sheet({ requests: false }, { music: true }) }) as { version: string };
  ({ id: group } = await saveGroup(who.owner, { name: `${tag} friends`, sheet: sheet({ requests: false }, { music: true }), confirm: made.version }) as { id: string });
  const untouched = await fresh('cy');
  for (const name of ['ann', 'ben']) {
    const look = await moveToGroup(who.owner, who[name].id, { groupId: group }) as { version: string; changes: { right: string }[] };
    expect(look.changes.map(({ right }) => right).sort()).toEqual(['music', 'requests']);
    // Looking changes nothing.
    expect((await fresh(name)).groupId).toBeNull();
    expect(await moveToGroup(who.owner, who[name].id, { groupId: group, confirm: look.version })).toMatchObject({ ok: true, missed: [] });
    expect(await fresh(name)).toMatchObject({ groupId: group, access: { requests: false }, permissions: { music: true } });
  }
  const next = sheet({ requests: false, parties: false }, { music: false, newInterface: true });
  const look = await saveGroup(who.owner, { id: group, name: `${tag} friends`, sheet: next }) as { version: string; effects: { username: string; changes: { right: string }[] }[] };
  expect(look.effects.map(({ username }) => username).sort()).toEqual([who.ann.username, who.ben.username]);
  expect(look.effects[0].changes.map(({ right }) => right).sort()).toEqual(['music', 'newInterface', 'parties']);
  expect(await saveGroup(who.owner, { id: group, name: `${tag} friends`, sheet: next, confirm: look.version })).toMatchObject({ missed: [] });
  for (const name of ['ann', 'ben'])
    expect(await fresh(name)).toMatchObject({ access: { requests: false, parties: false }, permissions: { music: false, newInterface: true } });
  // Whoever is in no group has what they had.
  expect(await fresh('cy')).toEqual(untouched);
  // A stale look is refused.
  expect((await refused(saveGroup(who.owner, { id: group, name: `${tag} friends`, sheet: sheet({}, {}), confirm: look.version })))?.status).toBe(409);
});

run('something else for one person stays theirs through a group change and ends by itself', async () => {
  const soon = new Date(Date.now() + 3600_000).toISOString();
  expect(await setException(who.owner, who.ann.id, { right: 'requests', value: true, until: soon })).toMatchObject({ lifted: false, missed: [] });
  expect(await fresh('ann')).toMatchObject({ permissions: { requests: true } });
  expect((await fresh('ann')).access.requests).toBeUndefined();
  expect((await fresh('ben')).access.requests).toBe(false);
  expect((await person(who.owner, who.ann.id)).exceptions).toMatchObject([{ right: 'requests', value: true }]);
  // The group changes around it.
  const next = sheet({ requests: false, parties: false }, { music: true, newInterface: true });
  const look = await saveGroup(who.owner, { id: group, name: `${tag} friends`, sheet: next }) as { version: string };
  await saveGroup(who.owner, { id: group, name: `${tag} friends`, sheet: next, confirm: look.version });
  expect(await fresh('ann')).toMatchObject({ permissions: { requests: true, music: true } });
  // Nothing ends before its time.
  expect(await endExceptions()).toBe(0);
  await sql`update access_exceptions set until = now() - interval '1 minute' where user_id=${who.ann.id}`;
  expect(await endExceptions()).toBe(1);
  expect((await fresh('ann')).access.requests).toBe(false);
  expect(await sql`select 1 from access_exceptions where user_id=${who.ann.id}`).toHaveLength(0);
  // Nothing of it stays behind, also not where it can't be seen.
  expect((await fresh('ann')).permissions.requests).toBeUndefined();
  // The same for something the group says nothing about, ended by itself or taken away by hand.
  for (const end of ['itself', 'hand']) {
    await setException(who.owner, who.ann.id, { right: 'book', value: true, until: soon });
    expect((await fresh('ann')).permissions.book).toBe(true);
    if (end === 'hand') await dropException(who.owner, who.ann.id, 'book');
    else { await sql`update access_exceptions set until = now() - interval '1 minute' where user_id=${who.ann.id}`; expect(await endExceptions()).toBe(1); }
    expect((await fresh('ann')).permissions.book).toBeUndefined();
  }
  // What the group stops saying goes back to the server's choice for everyone in it.
  const less = sheet({ requests: false, parties: false }, { newInterface: true });
  const again = await saveGroup(who.owner, { id: group, name: `${tag} friends`, sheet: less }) as { version: string; effects: { username: string; changes: { right: string; to: unknown }[] }[] };
  // And the look beforehand names it for each of them, although the group only leaves it to the server.
  expect(again.effects.filter(({ changes }) => changes.some(({ right, to }) => right === 'music' && to === null))).toHaveLength(2);
  // A name another group has is said plainly.
  const other = { name: `${tag} others`, sheet: less }, twice = await saveGroup(who.owner, other) as { version: string };
  await saveGroup(who.owner, { ...other, confirm: twice.version });
  expect(saveGroup(who.owner, { ...other, confirm: twice.version })).rejects.toMatchObject({ status: 409, code: 'coast_group_name_taken' });
  await saveGroup(who.owner, { id: group, name: `${tag} friends`, sheet: less, confirm: again.version });
  for (const name of ['ann', 'ben']) expect((await fresh(name)).permissions.music).toBeUndefined();
  const more = await saveGroup(who.owner, { id: group, name: `${tag} friends`, sheet: next }) as { version: string };
  await saveGroup(who.owner, { id: group, name: `${tag} friends`, sheet: next, confirm: more.version });
  // Saying what the group says is no exception.
  expect(await setException(who.owner, who.ben.id, { right: 'music', value: true })).toMatchObject({ lifted: true });
});

run('what can’t be written is not kept, and an admin leaves their group', async () => {
  // Hours need a Jellyfin account Coast made, which nobody here has. A feature that can't be left to the server is refused the same way.
  expect((await refused(setException(who.owner, who.ben.id, { right: 'hours', value: { windows: [{ DayOfWeek: 'Everyday', StartHour: 8, EndHour: 20 }], zone: 'Europe/London' } })))?.status).toBe(409);
  expect(await sql`select 1 from access_exceptions where user_id=${who.ben.id}`).toHaveLength(0);
  await setException(who.owner, who.ben.id, { right: 'book', value: true });
  await updateUser(who.owner, who.ben.id, { role: 'admin' });
  expect((await fresh('ben')).groupId).toBeNull();
  expect(await sql`select 1 from access_exceptions where user_id=${who.ben.id}`).toHaveLength(0);
  await updateUser(who.owner, who.ben.id, { role: 'user' });
});

run('what was theirs for a while does not stay for good through being an admin', async () => {
  const start = await fresh('cy');
  await setException(who.owner, who.cy.id, { right: 'book', value: !(start.permissions?.book ?? false), until: new Date(Date.now() + 3_600_000).toISOString() });
  await updateUser(who.owner, who.cy.id, { role: 'admin' });
  await updateUser(who.owner, who.cy.id, { role: 'user' });
  const end = await fresh('cy');
  expect(end.permissions ?? {}).toEqual(start.permissions ?? {});
  expect(await sql`select 1 from access_exceptions where user_id=${who.cy.id}`).toHaveLength(0);
});

run('without a group an exception goes back to what they had', async () => {
  const start = await fresh('cy');
  await setException(who.owner, who.cy.id, { right: 'parties', value: false });
  expect((await fresh('cy')).permissions).toMatchObject({ parties: false });
  await dropException(who.owner, who.cy.id, 'parties');
  const end = await fresh('cy');
  expect(end.access).toEqual(start.access);
  expect(end.permissions ?? {}).toEqual(start.permissions ?? {});
});

run('asking for something, and a yes that is an exception', async () => {
  await askAccess(who.ben, { right: 'requests', value: true, why: 'Film night' });
  await askAccess(who.ben, { right: 'requests', value: true, why: 'Film night, Friday' });
  const { asks } = await people(who.owner);
  const mine = asks.filter(({ userId }) => userId === who.ben.id);
  expect(mine).toMatchObject([{ right: 'requests', why: 'Film night, Friday' }]);
  expect((await refused(askAccess(who.admin, { right: 'requests', value: true })))?.status).toBe(409);
  await settleAsk(who.owner, mine[0].id, { grant: true, until: new Date(Date.now() + 3600_000).toISOString() });
  expect((await fresh('ben')).permissions).toMatchObject({ requests: true });
  expect((await people(who.owner)).asks.filter(({ userId }) => userId === who.ben.id)).toHaveLength(0);
  expect((await refused(settleAsk(who.owner, mine[0].id, { grant: false })))?.status).toBe(404);
});

run('someone with a limit asks for a higher quality, whoever looks after people hears it, and so do they', async () => {
  const notes = async (name: string) => (await sql`select kind, title, body from notifications where user_id=${who[name].id} and kind in ('access-request', 'access-answer') order by created_at`).map(({ kind, title, body }: Record<string, string>) => [kind, title, body]);
  expect(await ownBitrate(who.cy)).toBeNull();
  await expect(ownBitrate(null)).rejects.toThrow();
  const [server] = await sql`insert into provider_instances(provider, name, base_url) values('jellyfin', ${`${tag}-quality`}, 'https://fixture.invalid') returning id`;
  try {
    await sql`insert into onboarding_provisioning(user_id, authority_instance_id, account_generation, folders, state, remote_id, active_defaults)
      values(${who.cy.id}, ${server.id}, gen_random_uuid(), '[]'::jsonb, 'complete', 'remote', '{"account":"managed","folders":[],"jellyfin":{"RemoteClientBitrateLimit":8000000},"access":{},"preferences":{},"membershipDays":null}'::jsonb)`;
    expect(await ownBitrate(who.cy)).toEqual({ limit: 8, until: null, asked: undefined });
    // One for their streams in Coast that is as tight would hold anyway.
    await updateUser(who.owner, who.cy.id, { personalBitrateMbps: 6 });
    expect(await ownBitrate(who.cy)).toBeNull();
    await updateUser(who.owner, who.cy.id, { personalBitrateMbps: null });
    for (const value of [0, 1001, true]) expect((await refused(askAccess(who.cy, { right: 'bitrate', value })))?.status).toBe(400);
    await askAccess(who.cy, { right: 'bitrate', value: 20 });
    await askAccess(who.cy, { right: 'bitrate', value: 40, why: 'New TV' });
    expect((await ownBitrate(who.cy))?.asked).toBe(40);
    expect(await notes('owner')).toEqual([['access-request', `${tag}-cy asks for a higher quality`, 'Up to 40 Mbps. “New TV”']]);
    expect(await notes('admin')).toHaveLength(1);
    expect(await notes('ann')).toEqual([]);
    const [ask] = (await people(who.owner)).asks.filter(({ userId }) => userId === who.cy.id);
    await settleAsk(who.admin, ask.id, { grant: false });
    expect([await notes('owner'), await notes('admin')]).toEqual([[], []]);
    expect(await notes('cy')).toEqual([['access-answer', 'Your quality stays as it is for now', 'You can ask again whenever you like.']]);
    expect(await ownBitrate(who.cy)).toEqual({ limit: 8, until: null, asked: undefined });
  } finally {
    await sql`delete from onboarding_provisioning where user_id=${who.cy.id}`;
    await sql`delete from provider_instances where id=${server.id}`;
  }
});

/** An admin on a request carries what the owner lets admins get to. */
const looks = (level: 'view' | 'hidden'): SessionUser => ({ ...who.admin, areas: { people: level, requests: level, automations: level, services: level, server: level, titles: level } });
const letAdmins = async (level: 'view' | 'hidden' | 'change') => { await saveAdminAreas(who.owner, { areas: { people: level } }); await reread(); };

run('a password, an email and the speed of someone else', async () => {
  const account = async (name: string) => (await person(who.owner, who[name].id)).account;
  const before = (await sql`select password_hash as hash from users where id=${who.ann.id}`)[0].hash;
  expect(await account('ann')).toEqual({ email: null, password: true, twice: false, stream: null, shared: null });
  await sql`insert into sessions(user_id, token_hash, expires_at) values(${who.ann.id}, ${`${tag}-session`}, now() + interval '1 day')`;
  await updateUser(who.admin, who.ann.id, { email: 'ann@example.com', personalBitrateMbps: 12.5, sharedBitrateMbps: 30 });
  expect(await account('ann')).toEqual({ email: 'ann@example.com', password: true, twice: false, stream: 12.5, shared: 30 });
  expect(await sql`select 1 from sessions where user_id=${who.ann.id}`).toHaveLength(1);
  // Nothing leaves it to the server again, and the rest stays.
  await updateUser(who.admin, who.ann.id, { personalBitrateMbps: null });
  expect(await account('ann')).toEqual({ email: 'ann@example.com', password: true, twice: false, stream: null, shared: 30 });
  expect((await sql`select settings ? 'personalBitrateMbps' as kept from users where id=${who.ann.id}`)[0].kept).toBe(false);
  await updateUser(who.admin, who.ann.id, { password: 'Other-pass2' });
  expect((await sql`select password_hash as hash from users where id=${who.ann.id}`)[0].hash).not.toBe(before);
  expect(await sql`select 1 from sessions where user_id=${who.ann.id}`).toHaveLength(0);
  await updateUser(who.admin, who.ann.id, { email: '', sharedBitrateMbps: null });
  // An admin is the owner's to change, also when it is about themselves. Their own email stays theirs.
  for (const patch of [{ personalBitrateMbps: 900 }, { sharedBitrateMbps: null }, { allowPlaybackSharing: true }])
    expect((await refused(updateUser(who.admin, who.admin.id, patch)))?.code).toBe('coast_owner_required');
  await updateUser(who.admin, who.admin.id, { email: 'admin@example.com' });
  await updateUser(who.owner, who.admin.id, { email: '', personalBitrateMbps: 40 });
  await updateUser(who.owner, who.owner.id, { personalBitrateMbps: 80 });
  expect((await account('owner')).stream).toBe(80);
  await letAdmins('view');
  for (const patch of [{ password: 'Other-pass3' }, { email: 'x@example.com' }, { personalBitrateMbps: 5 }])
    expect((await refused(updateUser(who.admin, who.ann.id, patch)))?.code).toBe('coast_owner_required');
  await letAdmins('change');
});

run('who may invite, and an answer to someone who asks', async () => {
  await memberInviteGrant(who.admin, who.cy.id, { presetId: group, limit: 7 });
  expect(await accountDetails(who.admin, who.cy.id)).toMatchObject({ memberPreset: group, quota: 7 });
  expect((await memberInviteOverview(who.cy, new URLSearchParams())).grant).toMatchObject({ quota: 7, remaining: 7 });
  await memberInviteGrant(who.admin, who.cy.id, { presetId: null });
  expect(await accountDetails(who.admin, who.cy.id)).toMatchObject({ memberPreset: null, quota: null });
  for (const decision of ['denied', 'approved'] as const) {
    await requestMemberInvite(who.cy, { note: 'For a neighbour' });
    const [ask] = (await inviteOverview(looks('view'))).requests.filter(({ userId }) => userId === who.cy.id);
    expect(ask).toMatchObject({ note: 'For a neighbour' });
    const answer = { requestId: ask.id, decision, ...(decision === 'approved' && { presetId: group }) };
    expect((await refused(memberInviteGrant(looks('view'), who.cy.id, answer)))?.code).toBe('coast_owner_required');
    await memberInviteGrant(who.admin, who.cy.id, answer);
    expect((await memberInviteOverview(who.cy, new URLSearchParams())).request).toBe(decision);
  }
  expect((await refused(memberInviteGrant(looks('view'), who.cy.id, { presetId: group })))?.code).toBe('coast_owner_required');
  expect((await refused(memberInviteGrant(who.owner, who.admin.id, { presetId: group })))?.status).toBe(404);
});

run('Jellyfin off and on is for a member, by an admin who may change them', async () => {
  for (const action of ['jellyfin-disable', 'jellyfin-restore']) {
    expect((await refused(manageAccount(looks('view'), who.ann.id, { action })))?.code).toBe('coast_owner_required');
    expect((await refused(manageAccount(who.admin, who.owner.id, { action })))?.status).toBe(409);
    // Without an account Coast looks after there is nothing to switch off.
    expect((await refused(manageAccount(who.admin, who.ann.id, { action })))?.status).toBe(409);
  }
  const [server] = await sql`insert into provider_instances(provider, name, base_url, settings) values('jellyfin', ${`${tag} server`}, ${`http://${tag}.invalid`}, '{}'::jsonb) returning id`;
  try {
    await sql`insert into onboarding_provisioning(user_id, authority_instance_id, account_generation, folders, state, remote_id, lifecycle)
      values(${who.ann.id}, ${server.id}, ${crypto.randomUUID()}, '[]'::jsonb, 'complete', ${'c'.repeat(32)}, 'active')`;
    await manageAccount(who.admin, who.ann.id, { action: 'jellyfin-disable' });
    expect((await accountDetails(looks('view'), who.ann.id)).remoteState).toBe('disable-pending');
    await manageAccount(who.admin, who.ann.id, { action: 'jellyfin-restore' });
    expect((await accountDetails(looks('view'), who.ann.id)).remoteState).toBe('restore-pending');
  } finally {
    await sql`delete from outbox_actions where user_id=${who.ann.id}`;
    await sql`delete from onboarding_provisioning where user_id=${who.ann.id}`;
    await sql`delete from provider_instances where id=${server.id}`;
  }
});

run('an admin looks at someone else’s home, and changes it only where they may change whose it is', async () => {
  const profiles: Record<string, string> = {};
  for (const name of ['ben', 'owner']) {
    await updateMemberFeatures(who.owner, who[name].id, { permissions: { homeProfiles: true }, preferences: { homeProfiles: true } });
    await sql`update users set access_defaults='{}'::jsonb where id=${who[name].id}`;
    profiles[name] = (await saveHomeProfile(who[name], { name: 'Kit', access: initialManagedAccess() })).id;
  }
  const at = (id: string, more = {}) => ({ sessionId: crypto.randomUUID(), ownerId: id, profileId: null, choosing: false, ownerVerified: true, ...more });
  const seen = await handleHomeProfiles(who.admin, at(who.admin.id), who.ben.id);
  // Only who has no account of their own: whoever looks after the home is not in it.
  expect(seen.profiles).toMatchObject([{ id: profiles.ben, name: 'Kit', locked: false }]);
  expect(seen).toMatchObject({ own: [], scope: { features: { homeProfiles: true } } });
  await letAdmins('view');
  expect((await handleHomeProfiles(who.admin, at(who.admin.id), who.ben.id)).profiles).toHaveLength(1);
  await letAdmins('hidden');
  expect((await refused(handleHomeProfiles(who.admin, at(who.admin.id), who.ben.id)))?.code).toBe('coast_owner_required');
  await letAdmins('change');
  expect((await refused(handleHomeProfiles(who.ann, at(who.ann.id), who.ben.id)))?.status).toBe(403);
  for (const more of [{ ownerVerified: false }, { profileId: crypto.randomUUID() }, { choosing: true }, { ownerId: crypto.randomUUID() }])
    expect((await refused(handleHomeProfiles(who.admin, at(who.admin.id, more), who.ben.id)))?.status).toBe(403);

  const change = (actor: SessionUser, name: string) => saveHomeProfile(actor, { id: profiles[name], name: 'Kit too', access: initialManagedAccess() }, who[name].id);
  await change(who.admin, 'ben');
  expect((await homeProfilePicker(who.ben.id, true)).map(({ name }) => name)).toContain('Kit too');
  // The owner's home is the owner's.
  for (const work of [() => change(who.admin, 'owner'), () => changeManagedHomeSuspension(who.admin, profiles.owner, true, who.owner.id), () => revokeManagedHomeSessions(who.admin, profiles.owner, who.owner.id)])
    expect((await refused(work()))?.code).toBe('coast_owner_required');
  expect((await refused(change(looks('view'), 'ben')))?.code).toBe('coast_owner_required');

  // The form both interfaces send, by an admin who may not change or not even look.
  const send = async (user: SessionUser, command: string) => {
    const body = new FormData(); for (const [key, value] of Object.entries({ command, adminOwner: who.ben.id, id: profiles.ben })) body.set(key, value);
    return actions.command({ locals: { home: at(user.id), user }, cookies: { get: () => 'token' }, url: new URL('http://localhost/home-profiles'), getClientAddress: () => 'local',
      request: new Request('http://localhost/home-profiles', { method: 'POST', body }) } as never) as Promise<{ status?: number; profiles?: unknown[] }>;
  };
  expect((await send(looks('view'), 'libraries')).profiles).toHaveLength(1);
  expect((await send(looks('view'), 'revokeSessions')).status).toBe(403);
  expect((await send(looks('hidden'), 'libraries')).status).toBe(403);
  expect((await send(who.admin, 'revokeSessions')).profiles).toHaveLength(1);
});

run('handing the server over wants the owner’s password and leaves exactly one owner', async () => {
  expect((await refused(handOver(who.admin, { to: who.owner.id, password: 'Right-pass1' })))?.status).toBe(403);
  expect((await refused(handOver(who.owner, { to: who.admin.id, password: 'wrong' })))?.code).toBe('password_incorrect');
  expect((await refused(handOver(who.owner, { to: who.ann.id, password: 'Right-pass1' })))?.status).toBe(409);
  await handOver(who.owner, { to: who.admin.id, password: 'Right-pass1' });
  expect([...await sql`select id from users where owner`]).toEqual([{ id: who.admin.id }]);
  expect(await fresh('owner')).toMatchObject({ role: 'admin', owner: false });
});

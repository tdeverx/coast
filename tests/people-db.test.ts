import { afterAll, beforeAll, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { getSql } from '../src/lib/server/db';
import { createUser, deleteUser, updateUser, type SessionUser } from '../src/lib/server/auth';
import { askAccess, endExceptions, handOver, moveToGroup, people, person, saveAdminAreas, saveGroup, setException, settleAsk, dropException } from '../src/lib/server/auth/people.server';
import { manageAccount } from '../src/lib/server/auth/account-management.server';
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
  expect((await getConfig(sql as never)).adminAreas).toEqual({ people: 'change', requests: 'change', automations: 'change', services: 'change', server: 'change' });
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
  const again = await saveGroup(who.owner, { id: group, name: `${tag} friends`, sheet: less }) as { version: string };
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

run('handing the server over wants the owner’s password and leaves exactly one owner', async () => {
  expect((await refused(handOver(who.admin, { to: who.owner.id, password: 'Right-pass1' })))?.status).toBe(403);
  expect((await refused(handOver(who.owner, { to: who.admin.id, password: 'wrong' })))?.code).toBe('password_incorrect');
  expect((await refused(handOver(who.owner, { to: who.ann.id, password: 'Right-pass1' })))?.status).toBe(409);
  await handOver(who.owner, { to: who.admin.id, password: 'Right-pass1' });
  expect([...await sql`select id from users where owner`]).toEqual([{ id: who.admin.id }]);
  expect(await fresh('owner')).toMatchObject({ role: 'admin', owner: false });
});

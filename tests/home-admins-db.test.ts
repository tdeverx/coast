// Admins in someone else's home: never without a PIN, and with nothing of an admin until they say who they are.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { closeDb, getSql } from '../src/lib/server/db';
import { authenticateSession, createFirstAdmin, createUser, newSession, requireAdmin, updateMemberFeatures, updateUser, type SessionUser } from '../src/lib/server/auth';
import { acceptHandover, offerHandover, previewHandover } from '../src/lib/server/auth/home-handover.server';
import { acceptInvitation, invitedHome, inviteHome, lookAtInvitation } from '../src/lib/server/auth/home-invitations.server';
import { beginHomePicker, chooseHomeProfile, homeProfilePicker, linkHomeMember, listOwnHomeProfiles, saveHomeProfile, saveOwnHomeProfile, verifyHomeMember } from '../src/lib/server/auth/home-profiles.server';
import { handOver } from '../src/lib/server/auth/people.server';
import { markProved, proveByPassword } from '../src/lib/server/auth/security.server';
import { handler } from '../src/lib/server/api/index.server';

const enabled = process.env.COAST_DB_TEST === '1', run = enabled ? test : test.skip, password = 'Home-admins-fixture!';
const visitor = { address: '127.0.0.1' } as Parameters<typeof proveByPassword>[2];
let server: SessionUser;
beforeAll(async () => { if (enabled) server = (await createFirstAdmin({ username: 'server-owner', password })).user; });
afterAll(closeDb);

const made = (username: string) => createUser(server, { username, password });
const rise = async (user: SessionUser) => { await updateUser(server, user.id, { role: 'admin' }); return (await opened((await newSession(user)).token)).user; };
const mayHome = (id: string) => updateMemberFeatures(server, id, { permissions: { homeProfiles: true }, preferences: { homeProfiles: true } });
const friends = (a: string, b: string) => getSql()`insert into friendships(user_a,user_b,requested_by,state) values(least(${a}::uuid,${b}::uuid),greatest(${a}::uuid,${b}::uuid),${a},'accepted')`;
const opened = async (token: string) => { const it = (await authenticateSession(token))!; return { user: it.user, home: it.home!, sessionId: it.sessionId!, token }; };
const at = async (user: SessionUser) => { const it = await opened((await newSession(user)).token), asker = { user, sessionId: it.sessionId }; await markProved(asker); return asker; };
/** The home's own browser, on who is watching. */
const picker = async (owner: SessionUser) => { const { token } = await newSession(owner); await beginHomePicker(owner.id, token); return opened(token); };
const choose = async (from: Awaited<ReturnType<typeof opened>>, id: string, pin: string | null, word?: string) => opened((await chooseHomeProfile(from.home, from.token, id, pin, word)).token);
async function call(who: SessionUser, address: string) {
  const url = new URL(address, 'http://coast.local/api/v1/');
  return (await handler({ request: new Request(url), url, params: { path: url.pathname.slice('/api/v1/'.length) }, locals: { user: who }, setHeaders() {}, cookies: { get() {}, set() {}, delete() {} } } as unknown as Parameters<typeof handler>[0])).status;
}
async function home(name: string) { const owner = await made(name); await mayHome(owner.id); await saveHomeProfile(owner, { name: `Kid of ${name}` }); return owner; }
/** An admin in a home, with 2468 as their PIN. */
async function inside(owner: SessionUser, name: string) {
  const admin = await rise(await made(name)), here = await opened((await newSession(owner)).token);
  const { proof } = await verifyHomeMember(owner, here.sessionId, { username: name, password }, `link-${name}`);
  await linkHomeMember(owner, here.sessionId, { proof, pin: '2468' });
  return { admin, profile: (await listOwnHomeProfiles(admin))[0]! };
}

run('an admin says yes to a home only with a PIN', async () => {
  const owner = await home('ada'), admin = await rise(await made('bram'));
  await friends(owner.id, admin.id);
  await inviteHome(owner, admin.id);
  const [{ id }] = await invitedHome(admin.id);
  expect(await lookAtInvitation(admin, id)).toMatchObject({ mustLock: true, locked: false, why: undefined });
  await expect(acceptInvitation(await at(admin), id, {})).rejects.toMatchObject({ status: expect.any(Number) });
  expect(await listOwnHomeProfiles(admin)).toEqual([]);
  await acceptInvitation(await at(admin), id, { pin: '2468' });
  expect((await listOwnHomeProfiles(admin))[0]).toMatchObject({ mustLock: true, locked: true });
});

run('signing in on the device of the home asks an admin for a PIN too, and it stays on', async () => {
  const owner = await home('cleo'), admin = await rise(await made('daan')), here = await opened((await newSession(owner)).token);
  const verify = () => verifyHomeMember(owner, here.sessionId, { username: 'daan', password }, 'link-daan');
  const member = await verify();
  expect(member.mustLock).toBe(true);
  await expect(linkHomeMember(owner, here.sessionId, { proof: member.proof })).rejects.toMatchObject({ status: expect.any(Number) });
  expect(await listOwnHomeProfiles(admin)).toEqual([]);
  await linkHomeMember(owner, here.sessionId, { proof: (await verify()).proof, pin: '2468' });
  const [profile] = await listOwnHomeProfiles(admin);
  await expect(saveOwnHomeProfile(admin, { id: profile!.id, name: 'daan', locked: false })).rejects.toMatchObject({ status: expect.any(Number) });
  expect(await getSql()`select 1 from profile_pins where user_id=${admin.id}`).toHaveLength(1);
  // Another one is fine.
  await saveOwnHomeProfile(admin, { id: profile!.id, name: 'daan', locked: true, pin: '1357' });
});

run('whoever owns the server is in nobody else’s home, now or later', async () => {
  const owner = await home('elif'), here = await opened((await newSession(owner)).token);
  await expect(verifyHomeMember(owner, here.sessionId, { username: 'server-owner', password }, 'link-server')).rejects.toMatchObject({ status: 409 });
  const { admin } = await inside(owner, 'finn');
  await expect(handOver(server, { to: admin.id, password }, (await at(server)).sessionId)).rejects.toMatchObject({ status: 409 });
  expect(await getSql()`select id from users where owner`).toEqual([{ id: server.id }]);
});

run('a PIN opens an admin as anyone else, and their password makes them an admin again until someone is chosen', async () => {
  const owner = await home('gijs'), { admin, profile } = await inside(owner, 'hana');
  await expect(choose(await picker(owner), profile.id, null)).rejects.toMatchObject({ status: 403 });
  const pinned = await choose(await picker(owner), profile.id, '2468');
  expect(pinned.user).toMatchObject({ id: admin.id, role: 'user', adminLocked: true });
  expect(() => requireAdmin(pinned.user)).toThrow(expect.objectContaining({ status: 403, code: 'admin_locked' }));
  for (const address of ['admin/people', 'admin/users', 'admin/integrations']) expect([address, await call(pinned.user, address)]).toEqual([address, 403]);
  expect(await call(admin, 'admin/people')).toBe(200);
  // A wrong password opens nothing.
  await expect(proveByPassword({ user: pinned.user, sessionId: pinned.sessionId }, 'Not-the-password!', visitor)).rejects.toMatchObject({ status: expect.any(Number) });
  expect((await opened(pinned.token)).user.adminLocked).toBe(true);
  await proveByPassword({ user: pinned.user, sessionId: pinned.sessionId }, password, visitor);
  const known = await opened(pinned.token);
  expect(known.user.role).toBe('admin'); expect(known.user.adminLocked).toBeUndefined();
  expect(requireAdmin(known.user).id).toBe(admin.id);
  // Back by way of who is watching it is closed again, also within ten minutes of the password.
  await beginHomePicker(owner.id, known.token);
  const again = await choose(await opened(known.token), profile.id, '2468');
  expect(again.user).toMatchObject({ role: 'user', adminLocked: true });
  expect(await getSql()`select proved_at from sessions where id=${again.sessionId}`).toEqual([{ proved_at: null }]);
});

run('an admin with a home of their own keeps their rights with the password, and not with the PIN', async () => {
  const owner = await rise(await home('ilse'));
  await saveHomeProfile(owner, { id: 'owner', name: 'ilse', locked: true, pin: '8642' });
  const pinned = await choose(await picker(owner), 'owner', '8642');
  expect(pinned.user).toMatchObject({ role: 'user', adminLocked: true });
  for (const address of ['admin/people', 'admin/users', 'admin/integrations']) expect([address, await call(pinned.user, address)]).toEqual([address, 403]);
  await proveByPassword({ user: pinned.user, sessionId: pinned.sessionId }, password, visitor);
  expect((await opened(pinned.token)).user.role).toBe('admin');
  const typed = await choose(await picker(owner), 'owner', null, password);
  expect(typed.user.role).toBe('admin');
  // Right after signing in, that was the password.
  const { token } = await newSession(owner); await beginHomePicker(owner.id, token, true);
  expect((await opened(token)).user.role).toBe('user');
  expect((await choose(await opened(token), 'owner', null)).user.role).toBe('admin');
});

run('someone in a home who becomes an admin is asked for a PIN, and isn’t opened from there without', async () => {
  const owner = await home('joost'), member = await made('kiki');
  const [{ id }] = await getSql()`insert into home_profiles(owner_id,member_id) values(${owner.id},${member.id}) returning id`;
  await choose(await picker(owner), id, null);
  const admin = await rise(member), notes = () => getSql()`select title from notifications where user_id=${member.id} and kind='home-invitation'`;
  expect(await notes()).toEqual([{ title: 'Set a PIN for your home' }]);
  await expect(choose(await picker(owner), id, null)).rejects.toMatchObject({ status: 409 });
  await saveOwnHomeProfile(admin, { id, name: 'kiki', locked: true, pin: '2468' });
  expect(await notes()).toEqual([]);
  expect((await choose(await picker(owner), id, '2468')).user.adminLocked).toBe(true);
});

run('an admin who gives their home away stays in it with a PIN', async () => {
  const owner = await rise(await home('lars')), heir = await made('mila');
  await mayHome(heir.id);
  const [{ id }] = await getSql()`insert into home_profiles(owner_id,member_id) values(${owner.id},${heir.id}) returning id`;
  expect(await previewHandover(owner, id)).toMatchObject({ stays: false, leaves: 'pin' });
  await saveHomeProfile(owner, { id: 'owner', name: 'lars', locked: true, pin: '8642' });
  expect(await previewHandover(owner, id)).toMatchObject({ stays: true, locked: true });
  await offerHandover(await at(owner), id); await acceptHandover(await at(heir), id);
  expect((await homeProfilePicker(heir.id, true)).map(({ name }) => name).sort()).toEqual(['Kid of lars', 'lars', 'mila']);
});

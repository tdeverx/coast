import { afterAll, beforeAll, expect, test } from 'bun:test';
import type { Cookies } from '@sveltejs/kit';
import { closeDb, getSql } from '../src/lib/server/db';
import { authenticateSession, createFirstAdmin, updateMemberFeatures, type SessionUser } from '../src/lib/server/auth';
import { homeProfilePicker, offerHomePromotion, saveHomeProfile } from '../src/lib/server/auth/home-profiles.server';
import { handleSignIn } from '../src/lib/server/auth/sign-in.server';
import { arriving } from '../src/lib/server/auth/arrival.server';
import { dressEveryone } from '../src/lib/core/profile/avatar-storage.server';
import { firstPictures, primaryProfile } from '../src/lib/auth/home-profile';
import { updateConfig } from '../src/lib/application/configuration.server';
import { getFeatureConfig } from '../src/lib/server/features';
import { createInvite, previewInvite, regenerateInvite } from '../src/lib/server/auth/invites.server';
import { moveToGroup, person, saveGroup } from '../src/lib/server/auth/people.server';
import { saveChosenAvatar, chosenAvatar } from '../src/lib/core/profile/avatar-storage.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip, password = 'A long password!', origin = 'https://coast.example';
let owner: SessionUser;

let addresses = 0;
class Browser {
  jar = new Map<string, string>();
  address = `10.1.${++addresses}.1`;
  async #event(path: string, method: string, body?: object) {
    const url = new URL(path, origin), session = await authenticateSession(this.jar.get('coast_session'));
    const cookies = { get: (name: string) => this.jar.get(name), set: (name: string, value: string) => { this.jar.set(name, value); }, delete: (name: string) => { this.jar.delete(name); } } as unknown as Cookies;
    return { cookies, url, getClientAddress: () => this.address, request: new Request(url, { method, headers: { 'content-type': 'application/json' }, ...body && { body: JSON.stringify(body) } }),
      locals: { user: session?.user ?? null, home: session && { profileId: null, choosing: false, ownerVerified: true, ownerId: session.user.id, sessionId: session.sessionId, ...session.home } } } as never;
  }
  async ask(at: string, body?: object): Promise<any> { return (await handleSignIn(await this.#event(`/api/v1/sign-in/${at}`, body ? 'POST' : 'GET', body), at.split('/'))).json(); }
  async see(path: string) { return handleSignIn(await this.#event(path, 'GET'), new URL(path, origin).pathname.split('/').slice(4)); }
  async page(at: Parameters<typeof arriving>[1], search = '') { return arriving(await this.#event(`/${at}${search}`, 'GET'), at); }
}

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  owner = (await createFirstAdmin({ username: 'arrival-owner', password })).user;
  await updateMemberFeatures(owner, owner.id, { permissions: { homeProfiles: true }, preferences: { homeProfiles: true } });
});
afterAll(closeDb);

run('whoever just signed in is not asked for their own PIN, and everyone after them is', async () => {
  await saveHomeProfile(owner, { id: primaryProfile, name: 'Sam', locked: true, pin: '4321' });
  const child = await saveHomeProfile(owner, { name: 'Pip', locked: true, pin: '1234' }), at = new Browser();
  expect(await at.ask('password', { username: 'arrival-owner', password })).toMatchObject({ choosing: true });
  expect((await at.page('login')).way).toBe('who');
  const first = await at.ask('who');
  expect(first).toMatchObject({ me: primaryProfile, choosing: true });
  expect(first.people.find((one: { id: string }) => one.id === primaryProfile).lock).toBeUndefined();
  expect(first.people.find((one: { id: string }) => one.id === child.id).lock).toBe(true);
  expect(JSON.stringify(first)).not.toContain('4321');
  await at.ask('who', { id: primaryProfile });

  // Into the other profile, with its PIN only.
  await expect(at.ask('who', { id: child.id, pin: '0000' })).rejects.toMatchObject({ status: 403 });
  expect(await at.ask('who', { id: child.id, pin: '1234' })).toMatchObject({ choosing: false, fresh: false });
  // Back again now takes the owner's own.
  const later = await at.ask('who');
  expect(later.me).toBe(child.id);
  expect(later.people.find((one: { id: string }) => one.id === primaryProfile).lock).toBe(true);
  await expect(at.ask('who', { id: primaryProfile })).rejects.toMatchObject({ status: 403 });
});

run('a second sign-in may be asked for while someone is still in', async () => {
  const at = new Browser();
  await at.ask('password', { username: 'arrival-owner', password }); await at.ask('who', { id: primaryProfile });
  await expect(at.page('login')).rejects.toMatchObject({ status: 303, location: '/for-you' });
  expect(await at.page('login', '?as=arrival-owner')).toMatchObject({ way: 'in', as: 'arrival-owner' });
});

run('a server that is set up is not set up again, by anyone', async () => {
  const at = new Browser();
  await expect(at.ask('setup/account', { username: 'second', displayName: 'Second', password, passwordConfirmation: password })).rejects.toMatchObject({ status: 409 });
  await expect(at.page('setup')).rejects.toMatchObject({ status: 303, location: '/login' });
  for (const step of ['setup/open', 'setup/tmdb', 'welcome/picture', 'welcome/open']) await expect(at.ask(step, { key: 'x' })).rejects.toMatchObject({ status: 401 });
  expect((await getSql()`select 1 from users where username = 'second'`).length).toBe(0);
});

run('an account Coast made brings nothing in, one of their own does, and Jellyfin always has a name', async () => {
  const at = new Browser(), sql = getSql();
  await updateConfig(owner, { registrationMode: 'open', registrationProvider: 'none' } as never);
  await at.ask('join', { username: 'arrival-made', displayName: 'Made', password, passwordConfirmation: password });
  const [user] = await sql<{ id: string }[]>`select id from users where username = 'arrival-made'`;
  expect(await at.ask('welcome')).toMatchObject({ brings: false });
  const [server] = await sql<{ id: string }[]>`insert into provider_instances (provider, name, base_url) values ('jellyfin', 'Arrival', 'https://arrival.invalid') returning id`;
  const [connection] = await sql<{ id: string; account_generation: string }[]>`insert into provider_connections (user_id, instance_id, external_user_id, username, credentials, status) values (${user!.id}, ${server!.id}, 'arrival-made', '', 'fixture', 'connected') returning id, account_generation`;
  await sql`update user_onboarding set connection_id = ${connection!.id}, account_generation = ${connection!.account_generation} where user_id = ${user!.id}`;
  const own = await at.ask('welcome') as { brings: boolean; jellyfin: { name?: string } };
  expect(own.brings).toBe(true); expect(own.jellyfin.name).toBeUndefined();
  await sql`insert into sync_checkpoints (connection_id, kind, cursor, completed_at) values (${connection!.id}, 'jellyfin-created', ${connection!.account_generation}, now())`;
  expect(await at.ask('welcome')).toMatchObject({ brings: false });
  await sql`delete from provider_instances where id = ${server!.id}`;
});

run('a new account wears a picture, starts with the new interface once it may, and the steps are over after that', async () => {
  const at = new Browser(), sql = getSql();
  await updateConfig(owner, { registrationMode: 'open', registrationProvider: 'none' } as never);
  expect(await at.ask('join', { username: 'arrival-new', displayName: 'New', password, passwordConfirmation: password })).toMatchObject({ to: '/onboarding' });
  const [user] = await sql<{ id: string }[]>`select id from users where username = 'arrival-new'`;
  // Asking for it is not being allowed to.
  expect((await getFeatureConfig(user!.id)).features.newInterface).toBe(false);
  await updateMemberFeatures(owner, user!.id, { permissions: { newInterface: true } });
  expect((await at.page('onboarding')).way).toBe('made');
  expect(await at.ask('welcome')).toMatchObject({ complete: false, enough: true });
  await expect(at.ask('welcome/picture', { face: 'https://elsewhere.example/x.png' })).rejects.toBeDefined();
  expect(await at.ask('welcome/open', {})).toMatchObject({ to: '/for-you', fresh: true });
  await expect(at.ask('welcome/picture', { face: null })).rejects.toMatchObject({ status: 409 });
});

const group = async (name: string, sheet: object, id?: string) => {
  const look = await saveGroup(owner, { id, name, sheet }) as { version: string };
  return (await saveGroup(owner, { id, name, sheet, confirm: look.version }) as { id: string }).id;
};
run('whoever joins by invite is in its group from the start, with what the group gives by then', async () => {
  const db = getSql(), at = new Browser();
  const id = await group('Arrival friends', { defaults: { access: { parties: false } }, features: { newInterface: true, music: true } });
  const { code } = await createInvite(owner, { presetId: id });
  // The group says something else by the time the invite is used.
  await group('Arrival friends', { defaults: { access: {} }, features: { newInterface: true, music: true, comic: true } }, id);
  await at.ask('join', { code, username: 'arrival-friend', displayName: 'Friend', password, passwordConfirmation: password });
  const [user] = await db<{ id: string }[]>`select id from users where username = 'arrival-friend'`;
  expect(await person(owner, user!.id)).toMatchObject({ groupId: id, exceptions: [], now: { defaults: { access: {} }, features: { newInterface: true, music: true, comic: true } } });
  expect((await moveToGroup(owner, user!.id, { groupId: id }) as { changes: unknown[] }).changes).toEqual([]);
  // Everything the group gives is on, and the way in ends in the new interface.
  expect((await getFeatureConfig(user!.id)).features).toMatchObject({ newInterface: true, music: true, comic: true });
  expect(await at.ask('welcome/open', {})).toMatchObject({ to: '/for-you', fresh: true });
  // And from now on what the group says reaches them.
  await group('Arrival friends', { defaults: { access: {} }, features: { newInterface: true } }, id);
  expect((await person(owner, user!.id)).now.features).toEqual({ newInterface: true });
});

run('what was said for one invite alone stays theirs, over the group', async () => {
  const db = getSql(), at = new Browser(), old = new Browser();
  const id = await group('Arrival family', { defaults: { access: {} }, features: { newInterface: true } });
  const { id: first } = await createInvite(owner, { presetId: id, defaults: { access: { requests: false } } }), { code } = await regenerateInvite(owner, first);
  await group('Arrival family', { defaults: { access: { parties: false } }, features: { newInterface: true } }, id);
  await at.ask('join', { code, username: 'arrival-own', displayName: 'Own', password, passwordConfirmation: password });
  const [user] = await db<{ id: string }[]>`select id from users where username = 'arrival-own'`;
  expect(await person(owner, user!.id)).toMatchObject({ groupId: id, exceptions: [{ right: 'requests', value: false, until: null }], now: { defaults: { access: { parties: false } }, features: { newInterface: true, requests: false } } });
  expect((await moveToGroup(owner, user!.id, { groupId: id }) as { changes: unknown[] }).changes).toEqual([]);

  // One from before the update never said what was its own, so whatever it says else than the group is.
  const before = await createInvite(owner, { presetId: id });
  await db`update registration_invites set own_rights = null where id = ${before.id}`;
  await group('Arrival family', { defaults: { access: { parties: false, requests: false } }, features: { newInterface: true } }, id);
  await old.ask('join', { code: before.code, username: 'arrival-before', displayName: 'Before', password, passwordConfirmation: password });
  const [other] = await db<{ id: string }[]>`select id from users where username = 'arrival-before'`;
  expect((await person(owner, other!.id)).now).toMatchObject({ defaults: { access: { parties: false } }, features: { newInterface: true } });
  expect((await getFeatureConfig(other!.id)).features.requests).toBe(true);
});

run('what an invite says stays theirs when the group says the same by then, and a grant to share comes along', async () => {
  const db = getSql(), join = async (code: string, username: string) => {
    await new Browser().ask('join', { code, username, displayName: 'Kept', password, passwordConfirmation: password });
    return (await db<{ id: string }[]>`select id from users where username = ${username}`)[0]!.id;
  };
  const id = await group('Arrival kept', { defaults: { access: {} }, features: {} });
  const { code } = await createInvite(owner, { presetId: id, defaults: { access: { requests: false } } });
  const shares = await createInvite(owner, { presetId: id, defaults: { sharingGrant: true } });
  await group('Arrival kept', { defaults: { access: { requests: false } }, features: {} }, id);
  const kept = await join(code, 'arrival-kept'), sharer = await join(shares.code, 'arrival-sharer');
  await group('Arrival kept', { defaults: { access: {} }, features: {} }, id);
  expect(await person(owner, kept)).toMatchObject({ exceptions: [{ right: 'requests', value: false }], now: { features: { requests: false } } });
  expect(await person(owner, sharer)).toMatchObject({ exceptions: [{ right: 'sharing', value: true }], now: { features: { sharing: true } } });
  expect((await db`select settings->'allowPlaybackSharing' as may from users where id = ${sharer}`)[0].may).toBe(true);
});

run('an invite shows the picture of who sent it to whoever holds it, and to nobody else', async () => {
  const db = getSql(), at = new Browser(), png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const [{ avatar: before }] = await db<{ avatar: string }[]>`select settings#>>'{profile,avatar}' as avatar from users where id = ${owner.id}`;
  const wear = (avatar: string) => db`update users set settings = jsonb_set(settings, '{profile,avatar}', to_jsonb(${avatar}::text)) where id = ${owner.id}`;
  const { id, code } = await createInvite(owner, {});
  // One of Coast's own is there for everyone.
  expect(await previewInvite(code, 'picture')).toMatchObject({ inviterAvatar: before, inviterProfile: null });
  try {
    const mine = await db.begin(() => saveChosenAvatar(owner.id, chosenAvatar(png), before));
    await wear(mine!);
    const { inviterAvatar } = await previewInvite(code, 'picture');
    expect(inviterAvatar).toStartWith('/api/v1/sign-in/avatar/');
    expect((await at.see(inviterAvatar!)).headers.get('content-type')).toBe('image/png');
    await expect(at.see(inviterAvatar!.split('?')[0]!)).rejects.toMatchObject({ status: 404 });
    await expect(at.see(inviterAvatar!.replace(/proof=../, 'proof=zz'))).rejects.toMatchObject({ status: 404 });
    await db`update registration_invites set revoked_at = now() where id = ${id}`;
    await expect(at.see(inviterAvatar!)).rejects.toMatchObject({ status: 404 });
  } finally { await wear(before!); }
});

run('a profile gets an account through its link, is in at once, and stays in the home', async () => {
  const kid = await saveHomeProfile(owner, { name: 'Juno' });
  await getSql()`update users set settings = jsonb_set(settings, '{featurePermissions,newInterface}', 'true') where id = (select member_id from home_profiles where id = ${kid.id})`;
  const code = await offerHomePromotion(owner, kid.id), at = new Browser();
  // Also where someone is signed in already, like on a screen everyone uses.
  await at.ask('password', { username: 'arrival-owner', password }); await at.ask('who', { id: primaryProfile });
  expect(await at.page('claim')).toMatchObject({ way: 'claim', me: null });
  expect(await at.ask('claim/look', { code })).toMatchObject({ name: 'Juno', home: 'arrival-owner' });
  await expect(at.ask('claim/look', { code: 'x'.repeat(43) })).rejects.toMatchObject({ status: 404 });
  await expect(at.ask('claim', { code, username: 'arrival-owner', password })).rejects.toMatchObject({ code: 'username_taken' });
  expect(await at.ask('claim', { code, username: 'juno', password, passwordConfirmation: password, pin: '' })).toMatchObject({ went: { to: '/for-you', choosing: false, fresh: true } });
  expect((await authenticateSession(at.jar.get('coast_session')))?.user.username).toBe('juno');
  await expect(at.ask('claim/look', { code })).rejects.toMatchObject({ status: 404 });
  expect((await homeProfilePicker(owner.id, true)).find(({ id }) => id === kid.id)).toMatchObject({ name: 'Juno', linkedAccount: { username: 'juno' }, locked: false });
});

run('nobody is without a picture, whoever was here before included, and nobody loses the one they have', async () => {
  const db = getSql(), kid = await saveHomeProfile(owner, { name: 'Rue' }), pictureOf = async (id: string) => (await db`select settings#>>'{profile,avatar}' as art from users where id = ${id}`)[0].art as string | null;
  expect(firstPictures).toContain((await homeProfilePicker(owner.id, true)).find(({ id }) => id === kid.id)!.artwork!.image);
  expect(firstPictures.some((art) => art.endsWith('.gif'))).toBe(false);
  // Taking it off changes nothing.
  const before = (await pictureOf(owner.id))!;
  await saveHomeProfile(owner, { id: primaryProfile, name: 'Sam', artwork: null });
  expect(await pictureOf(owner.id)).toBe(before);
  const old = await db`insert into users(username, settings) values('old-one', '{}'), ('old-two', '{"theme":"dark","profile":{"bio":"Hello","avatar":null}}') returning id`;
  await dressEveryone();
  for (const { id } of old) expect(firstPictures).toContain((await pictureOf(id))!);
  expect(await pictureOf(owner.id)).toBe(before);
  const [{ settings }] = await db`select settings from users where username = 'old-two'`;
  expect(settings).toMatchObject({ theme: 'dark', profile: { bio: 'Hello' } });
});

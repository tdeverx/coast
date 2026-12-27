import { afterAll, beforeAll, expect, test } from 'bun:test';
import type { Cookies } from '@sveltejs/kit';
import { closeDb, getSql } from '../src/lib/server/db';
import { authenticateSession, createFirstAdmin, updateMemberFeatures, type SessionUser } from '../src/lib/server/auth';
import { saveHomeProfile } from '../src/lib/server/auth/home-profiles.server';
import { handleSignIn } from '../src/lib/server/auth/sign-in.server';
import { arriving } from '../src/lib/server/auth/arrival.server';
import { primaryProfile } from '../src/lib/auth/home-profile';
import { updateConfig } from '../src/lib/application/configuration.server';
import { getFeatureConfig } from '../src/lib/server/features';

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

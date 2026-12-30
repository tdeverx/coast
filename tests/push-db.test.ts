import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import { eq, sql } from 'drizzle-orm';
import { closeDb, getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { authenticateSession, hashToken, type SessionUser } from '../src/lib/server/auth';
import { newSigner, textOf } from '../src/lib/server/push/crypto.server';
import { looking, pushState, subscribe, toldOf, unsubscribe } from '../src/lib/server/push/index.server';
import { pushRound, tidy } from '../src/lib/server/push/round.server';
import { managedRoute } from '../src/lib/server/auth/managed-library.server';
import { signer } from '../src/lib/server/push/send.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip, origin = process.env.ORIGIN;
const [owner, rowan, wren, home, session, second] = Array.from({ length: 6 }, () => crypto.randomUUID()) as string[];
const db = () => getDb(), someone = (id: string, role: 'admin' | 'user' = 'user') => ({ id, username: id, role, settings: {} }) as unknown as SessionUser;
let sent: { url: string; headers: Headers }[] = [], answer = () => new Response(null, { status: 201 });
const load = (async (config: { baseUrl: string }, path: string, init: RequestInit) => { sent.push({ url: config.baseUrl + path, headers: new Headers(init.headers) }); return answer(); }) as unknown as Parameters<typeof pushRound>[0];
const target = async (name = 'one') => ({ endpoint: `https://fcm.googleapis.com/fcm/send/${name}`, keys: { p256dh: (await newSigner()).publicKey, auth: textOf(new Uint8Array(16)) } });
/** Coast was closed this many minutes ago. */
const gone = (minutes = 30) => db().update(s.pushSubscriptions).set({ lookedAt: sql`now()-make_interval(mins=>${minutes})` });
const comes = async (more: Partial<typeof s.notifications.$inferInsert> = {}) => (await db().insert(s.notifications).values({ userId: rowan!, kind: 'administrator', title: 'Movie night on Friday', ...more }).returning())[0]!.id;
const set = (id: string, settings: object) => db().update(s.users).set({ settings }).where(eq(s.users.id, id));

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  process.env.ORIGIN = 'https://coast.example';
  await db().insert(s.users).values([{ id: owner!, username: 'owner', role: 'admin', owner: true, passwordHash: 'x' }, { id: rowan!, username: 'rowan', passwordHash: 'x' }, { id: wren!, username: 'wren', passwordHash: 'x' }]);
  const later = new Date(Date.now() + 86_400_000);
  await db().insert(s.sessions).values([{ id: session!, userId: rowan!, tokenHash: 'a', expiresAt: later }, { id: second!, userId: owner!, tokenHash: 'b', expiresAt: later }]);
  await db().insert(s.homeProfiles).values({ id: home!, ownerId: owner!, memberId: wren!, name: 'Wren' } as typeof s.homeProfiles.$inferInsert);
});
beforeEach(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  sent = []; answer = () => new Response(null, { status: 201 });
  for (const table of [s.pushSubscriptions, s.notifications, s.friendships]) await db().delete(table);
  await set(rowan!, {}); await db().update(s.sessions).set({ homePicker: false, homeProfileId: null, adminLocked: false });
});
afterAll(async () => { if (origin === undefined) delete process.env.ORIGIN; else process.env.ORIGIN = origin; if (process.env.COAST_DB_TEST === '1') await closeDb(); });

run('tells a browser once, of what came since nobody looked, and nothing of it leaves in the open', async () => {
  await subscribe(someone(rowan!), session, await target());
  const [kept] = await db().select().from(s.pushSubscriptions);
  expect(kept!.target).not.toContain('googleapis');
  await comes();
  // A page that asked a moment ago says it itself.
  expect(await pushRound(load)).toBe(0);
  await gone(); await db().update(s.notifications).set({ createdAt: sql`now()-interval '40 minutes'` });
  expect(await pushRound(load)).toBe(0);
  await db().update(s.notifications).set({ createdAt: sql`now()` });
  expect(await pushRound(load)).toBe(1);
  expect(sent[0]!.url).toBe('https://fcm.googleapis.com/fcm/send/one');
  expect(sent[0]!.headers.get('authorization')).toStartWith('vapid t=');
  expect(sent[0]!.headers.get('urgency')).toBe('normal');
  expect(await pushRound(load)).toBe(0);
  // The same that comes back is told again.
  await db().update(s.notifications).set({ createdAt: sql`now()` });
  expect(await pushRound(load)).toBe(1);
});

run('follows what someone chose to hear, and waits while they are Busy', async () => {
  await subscribe(someone(rowan!), session, await target()); await gone();
  await comes({ toastHiddenAt: new Date() }); await comes({ readAt: new Date() }); await comes({ dismissedAt: new Date() });
  await comes({ kind: 'action-feedback', title: 'Something failed' });
  expect(await pushRound(load)).toBe(0);
  await set(rowan!, { activityStatus: 'busy', busy: { since: new Date().toISOString(), until: null, was: 'automatic' } });
  await comes();
  expect(await pushRound(load)).toBe(0);
  await comes({ kind: 'sign-in', title: 'New sign-in', body: 'Firefox', locked: true });
  expect(await pushRound(load)).toBe(1);
  expect(sent.at(-1)!.headers.get('urgency')).toBe('high');
  expect(sent.at(-1)!.headers.get('ttl')).toBe('600');
  await set(rowan!, {});
  expect(await pushRound(load)).toBe(1);
  expect(await pushRound(load)).toBe(0);
});

run('only speaks to whoever has Coast open there', async () => {
  await subscribe(someone(owner!, 'admin'), second, await target()); await gone();
  const trouble = { userId: owner!, kind: 'external-action', title: 'Comic Vine needs an API key', sourceKey: 'admin-attention:comicvine' } as const;
  await comes(trouble);
  await db().update(s.sessions).set({ homePicker: true }).where(eq(s.sessions.id, second!));
  expect(await pushRound(load)).toBe(0);
  // Opened with a PIN an admin is a member until they show who they are.
  await db().update(s.sessions).set({ homePicker: false, adminLocked: true }).where(eq(s.sessions.id, second!));
  expect(await pushRound(load)).toBe(0);
  await db().update(s.sessions).set({ adminLocked: false, homeProfileId: home! }).where(eq(s.sessions.id, second!));
  await comes({ ...trouble, sourceKey: 'admin-attention:other' });
  expect(await pushRound(load)).toBe(0);
  await db().update(s.sessions).set({ homeProfileId: null }).where(eq(s.sessions.id, second!));
  expect(await pushRound(load)).toBe(1);
  await db().delete(s.sessions).where(eq(s.sessions.id, second!));
  expect(await db().select().from(s.pushSubscriptions)).toEqual([]);
});

run('tries again later, and lets go of a browser that no longer listens', async () => {
  await subscribe(someone(rowan!), session, await target()); await gone(); await comes();
  answer = () => new Response(null, { status: 429, headers: { 'retry-after': '600' } });
  expect(await pushRound(load)).toBe(0);
  const [waits] = await db().select().from(s.pushSubscriptions);
  expect(waits!.failures).toBe(1);
  expect(waits!.waitsUntil.getTime() - Date.now()).toBeGreaterThan(500_000);
  expect(await db().select().from(s.pushSends)).toEqual([]);
  answer = () => new Response(null, { status: 201 });
  await db().update(s.pushSubscriptions).set({ waitsUntil: new Date(0) });
  expect(await pushRound(load)).toBe(1);
  await comes(); answer = () => new Response(null, { status: 410 });
  await pushRound(load);
  expect(await db().select().from(s.pushSubscriptions)).toEqual([]);
});

run('forgets nobody while Coast itself has no internet', async () => {
  await subscribe(someone(rowan!), session, await target()); await gone(); await comes();
  await db().update(s.pushSubscriptions).set({ failures: 30 });
  answer = () => { throw new Error('no internet'); };
  expect(await pushRound(load)).toBe(0);
  expect((await db().select().from(s.pushSubscriptions))[0]!.failures).toBe(31);
  answer = () => new Response(null, { status: 500 });
  await db().update(s.pushSubscriptions).set({ waitsUntil: new Date(0) }); await pushRound(load);
  expect(await db().select().from(s.pushSubscriptions)).toEqual([]);
});

run('hearing what is new doesn’t keep a device signed in', async () => {
  const token = 'a'.repeat(43), id = crypto.randomUUID(), seen = new Date(Date.now() - 7_200_000), expiresAt = new Date(Date.now() + 86_400_000);
  await db().insert(s.sessions).values({ id, userId: rowan!, tokenHash: await hashToken(token), expiresAt, lastSeenAt: seen });
  const read = async () => (await db().select().from(s.sessions).where(eq(s.sessions.id, id)))[0]!;
  expect((await authenticateSession(token, false))?.user.id).toBe(rowan!);
  expect(await read()).toMatchObject({ lastSeenAt: seen, expiresAt });
  expect((await authenticateSession(token))?.token).toBeString();
  expect((await read()).lastSeenAt.getTime()).toBeGreaterThan(seen.getTime());
});

run('says who asks to be friends, and only answers for what is someone’s own', async () => {
  await subscribe(someone(rowan!), session, await target()); await gone();
  const [a, b] = [rowan!, owner!].sort() as [string, string], [ask] = await db().insert(s.friendships).values({ userA: a, userB: b, requestedBy: owner! }).returning();
  await set(rowan!, { features: { social: true } }); await set(owner!, { features: { social: true } });
  expect(await pushRound(load)).toBe(1);
  const mine = await comes(), theirs = await comes({ userId: owner!, title: 'For the owner' });
  const told = await toldOf(someone(rowan!), [mine, theirs, ask!.id].join(','));
  expect(told.entries.map(({ id }) => id)).toEqual([mine]);
  expect(told.asks.map(({ username }) => username)).toEqual(['owner']);
  expect(told.runs).toBe(false);
  expect((await toldOf(someone(wren!), [mine, ask!.id].join(','))).asks).toEqual([]);
  await expect(toldOf(someone(rowan!), 'nonsense')).rejects.toThrow();
});

run('a browser belongs to whoever is signed in there now', async () => {
  const later = new Date(Date.now() + 86_400_000), other = crypto.randomUUID(), at = await target();
  await db().insert(s.sessions).values({ id: other, userId: wren!, tokenHash: 'c', expiresAt: later });
  await subscribe(someone(rowan!), session, at); await subscribe(someone(rowan!), session, at);
  expect(await db().select().from(s.pushSubscriptions)).toHaveLength(1);
  await subscribe(someone(wren!), other, at);
  expect((await db().select().from(s.pushSubscriptions)).map(({ userId }) => userId)).toEqual([wren!]);
  await unsubscribe(someone(rowan!), session, { endpoint: at.endpoint });
  expect(await db().select().from(s.pushSubscriptions)).toEqual([]);
  await expect(subscribe(someone(rowan!), session, { ...at, endpoint: 'https://10.0.0.1/a' })).rejects.toThrow();
  await expect(subscribe(someone(rowan!), undefined, at)).rejects.toThrow();
});

run('is there only with an https address, and keeps one key', async () => {
  expect(await pushState()).toEqual({ key: (await signer()).publicKey });
  const [row] = await db().select().from(s.systemSettings).where(eq(s.systemSettings.key, 'push-signer'));
  expect((row!.value as { publicKey: string }).publicKey).toBe((await signer()).publicKey);
  process.env.ORIGIN = 'http://coast.home';
  expect(await pushState()).toEqual({ key: null });
  await expect(subscribe(someone(rowan!), session, await target())).rejects.toThrow('https');
  process.env.ORIGIN = 'https://coast.example';
  for (const path of ['push', 'push/off', 'push/told']) expect(managedRoute(`/api/v1/notifications/${path}`, 'POST')).toBe(true);
  expect(managedRoute('/api/v1/notifications/push/else', 'GET')).toBe(false);
  await looking(rowan!); await tidy();
});

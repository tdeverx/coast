import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import { eq, sql } from 'drizzle-orm';
import { closeDb, getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import type { Cookies } from '@sveltejs/kit';
import { authenticateSession, type SessionUser } from '../src/lib/server/auth';
import { SESSION_COOKIE } from '../src/lib/server/auth/cookies';
import { handleSignIn } from '../src/lib/server/auth/sign-in.server';
import { askScan, letScan, lookScan, refuseScan, takeScan } from '../src/lib/server/auth/scan.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const [rowan, wren, session, other] = Array.from({ length: 4 }, () => crypto.randomUUID()) as string[];
const db = () => getDb(), asker = (id: string, sessionId: string) => ({ user: { id, username: id, role: 'user', settings: {} } as unknown as SessionUser, sessionId });
const me = asker(rowan!, session!);
const agent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36';
let client = 0;
const device = () => askScan({ request: new Request('http://coast.test/api', { headers: { 'user-agent': agent } }), url: new URL('http://coast.test/api'), getClientAddress: () => `10.0.0.${++client}` });
const proved = (at: Date | null, id = session!, by = rowan!) => db().update(s.sessions).set({ provedAt: at, provedBy: by }).where(eq(s.sessions.id, id));

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  await db().insert(s.users).values([{ id: rowan!, username: 'rowan', passwordHash: 'x' }, { id: wren!, username: 'wren' }]);
  const expiresAt = new Date(Date.now() + 86_400_000);
  await db().insert(s.sessions).values([{ id: session!, userId: rowan!, tokenHash: 'a', expiresAt }, { id: other!, userId: wren!, tokenHash: 'b', expiresAt }]);
});
beforeEach(async () => { if (process.env.COAST_DB_TEST !== '1') return; await db().delete(s.signInChallenges); await proved(new Date()); });
afterAll(async () => { if (process.env.COAST_DB_TEST === '1') await closeDb(); });

run('lets a device in once, after somebody signed in saw which one it is', async () => {
  const { token, code, picture } = await device();
  expect(code).toMatch(/^[A-Z2-9]{8}$/); expect(picture).toStartWith('data:image/svg+xml,');
  const [kept] = await db().select().from(s.signInChallenges);
  expect(JSON.stringify(kept)).not.toContain(code); expect(JSON.stringify(kept)).not.toContain(token);
  expect(await takeScan({ token })).toBeUndefined();
  expect(await lookScan(me, { code: ` ${code.slice(0, 4).toLowerCase()} ${code.slice(4)}` })).toEqual({ code, name: 'Chrome on Windows', kind: 'computer', address: `10.0.0.${client}` });
  await letScan(me, { code });
  // Nobody else can use the code, and nobody can turn it to another account.
  await expect(letScan(me, { code })).rejects.toThrow('ran out'); await expect(lookScan(me, { code })).rejects.toThrow('ran out');
  const both = await Promise.allSettled([takeScan({ token }), takeScan({ token })]);
  expect(both.flatMap((one) => (one.status === 'fulfilled' && one.value ? [one.value] : []))).toEqual([rowan!]);
  await expect(takeScan({ token })).rejects.toThrow();
});

run('asks who lets it in, and only takes someone with an account of their own', async () => {
  const { token, code } = await device();
  await proved(new Date(Date.now() - 3_600_000));
  await expect(letScan(me, { code })).rejects.toThrow('Confirm it’s you');
  await proved(new Date(), other!, wren!);
  await expect(lookScan(asker(wren!, other!), { code })).rejects.toThrow('no account'); await expect(letScan(asker(wren!, other!), { code })).rejects.toThrow('no account');
  expect(await takeScan({ token })).toBeUndefined();
});

run('is over after three minutes, or as soon as someone says it isn’t theirs', async () => {
  const late = await device(), refused = await device();
  await refuseScan(me, { code: refused.code });
  await expect(takeScan({ token: refused.token })).rejects.toThrow('took too long');
  await letScan(me, { code: late.code });
  await db().update(s.signInChallenges).set({ expiresAt: sql`now()-interval '1 second'` });
  await expect(takeScan({ token: late.token })).rejects.toThrow('took too long');
  await expect(lookScan(me, { code: 'nonsense!' })).rejects.toThrow(); await expect(takeScan({ token: 'x' })).rejects.toThrow();
});

run('gets in without counting as confirmed there, and not once the device that let it in is out', async () => {
  const jar = new Map<string, string>(), cookies = { get: (name: string) => jar.get(name), set: (name: string, value: string) => { jar.set(name, value); }, delete: (name: string) => { jar.delete(name); } } as unknown as Cookies;
  const url = new URL('http://coast.test/api/v1/sign-in/scan/wait');
  const wait = async (token: string) => (await handleSignIn({ cookies, url, getClientAddress: () => '10.1.0.1', request: new Request(url, { method: 'POST', headers: { 'user-agent': agent, 'content-type': 'application/json' }, body: JSON.stringify({ token, next: '/library' }) }) } as Parameters<typeof handleSignIn>[0], ['scan', 'wait'])).json();
  await db().update(s.users).set({ role: 'admin' }).where(eq(s.users.id, rowan!));
  const { token, code } = await device();
  expect(await wait(token)).toEqual({ waits: true }); expect(jar.has(SESSION_COOKIE)).toBe(false);
  await letScan(me, { code });
  expect(await wait(token)).toMatchObject({ to: '/library' });
  const entered = (await authenticateSession(jar.get(SESSION_COOKIE)))!;
  expect(entered.user).toMatchObject({ id: rowan, role: 'user', adminLocked: true });
  const [kept] = await db().select().from(s.sessions).where(eq(s.sessions.id, entered.sessionId!));
  expect(kept).toMatchObject({ method: 'scan', provedAt: null, provedBy: null });
  // It can't let the next one in by itself.
  const next = await device();
  await expect(letScan(asker(rowan!, entered.sessionId!), { code: next.code })).rejects.toThrow('Confirm it’s you');
  await letScan(me, { code: next.code });
  await db().delete(s.sessions).where(eq(s.sessions.id, session!));
  await expect(takeScan({ token: next.token })).rejects.toThrow('took too long');
});

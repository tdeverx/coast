import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import { createHmac } from 'node:crypto';
import { networkInterfaces } from 'node:os';
import { eq, sql } from 'drizzle-orm';
import { closeDb, getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { getConfig } from '../src/lib/server/config';
import { notifyAdministrators } from '../src/lib/server/notifications';
import { addWebhook, changeWebhook, removeWebhook, tryWebhook, webhooks } from '../src/lib/server/webhooks/index.server';
import { webhookRound } from '../src/lib/server/webhooks/round.server';
import type { SessionUser } from '../src/lib/server/auth';

// Coast never sends to itself, so the other side listens on the network this machine is on.
const here = Object.values(networkInterfaces()).flat().find((one) => one?.family === 'IPv4' && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(one.address))?.address;
const run = process.env.COAST_DB_TEST === '1' && here ? test : test.skip;
const [owner, member, instance, connection, show, season] = Array.from({ length: 6 }, () => crypto.randomUUID()) as string[];
const admin = { id: owner, username: 'owner', role: 'admin', owner: true, settings: {} } as unknown as SessionUser;
type Got = { path: string; headers: Headers; text: string; body: Record<string, unknown> };
let got: Got[] = [], answer = () => new Response('secret of the network'), other: ReturnType<typeof Bun.serve>, address = '';
const all = { name: 'Home', format: 'other' as const, home: true, kinds: ['arrivals', 'requests', 'trouble'] };
const db = () => getDb(), ago = (minutes: number) => new Date(Date.now() - minutes * 60_000);
const set = async (more: object) => { const value = { ...await getConfig(), ...more }; await db().insert(s.systemSettings).values({ key: 'coast', value }).onConflictDoUpdate({ target: s.systemSettings.key, set: { value } }); };
/** As if it had been set up a while ago. */
const older = async (id: string, minutes: number) => { const from = ago(minutes).toISOString(); await db().update(s.serverWebhooks).set({ kinds: { arrivals: from, requests: from, trouble: from } }).where(eq(s.serverWebhooks.id, id)); };
const made = async () => { const { id } = await addWebhook(admin, { ...all, address }); got = []; return id; };
const said = { kind: 'trouble' as const, title: 'The backup didn’t work', lines: [], path: '/' };
let items = 0;
async function comes(title: string, { of, state = 'available' as 'available' | 'unavailable' } = {} as { of?: number; state?: 'available' | 'unavailable' }) {
  const mediaId = crypto.randomUUID(), kind = of ? 'episode' as const : 'movie' as const;
  await db().insert(s.media).values({ id: mediaId, kind, title, year: of ? null : 2021 });
  if (of) await db().insert(s.episodes).values({ mediaId, showId: show!, seasonId: season!, seasonNumber: 1, episodeNumber: of });
  const [item] = await db().insert(s.providerItems).values({ instanceId: instance!, externalId: `item-${++items}`, mediaId, kind }).returning();
  await db().insert(s.availability).values({ userId: member!, connectionId: connection!, mediaId, providerItemId: item!.id, state });
  return mediaId;
}
const settle = () => db().execute(sql`update provider_items set arrived_at=arrived_at-interval '11 minutes' where arrived_at>now()-interval '5 minutes'`);

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1' || !here) return;
  other = Bun.serve({ hostname: here, port: 0, async fetch(request) { const text = await request.text(); got.push({ path: new URL(request.url).pathname, headers: request.headers, text, body: JSON.parse(text) }); return answer(); } });
  address = `http://${here}:${other.port}/in`;
  await db().insert(s.users).values([{ id: owner!, username: 'owner', role: 'admin', owner: true }, { id: member!, username: 'rowan' }]);
  await db().insert(s.providerInstances).values({ id: instance!, provider: 'jellyfin', name: 'Home', baseUrl: 'http://media.example' });
  await db().insert(s.providerConnections).values({ id: connection!, userId: member!, instanceId: instance!, status: 'connected' });
  await db().insert(s.media).values([{ id: show!, kind: 'show', title: 'Keepers' }, { id: season!, kind: 'season', title: 'Season 1' }]);
  await db().insert(s.shows).values({ mediaId: show! });
  await db().insert(s.seasons).values({ mediaId: season!, showId: show!, seasonNumber: 1 });
  await set({ allowedProviderPorts: [80, 443, other.port] });
});
beforeEach(async () => { if (process.env.COAST_DB_TEST !== '1' || !here) return; got = []; answer = () => new Response('secret of the network'); await db().delete(s.serverWebhooks); await db().delete(s.notifications); });
afterAll(async () => { other?.stop(true); if (process.env.COAST_DB_TEST === '1') await closeDb(); });

run('only counts once a message got there, and never shows its address or key again', async () => {
  answer = () => new Response('a page of the router', { status: 500 });
  expect(addWebhook(admin, { ...all, address, secret: 'word' })).rejects.toThrow('It answered with an error (500).');
  await expect(addWebhook(admin, { ...all, address, home: false })).rejects.toThrow('https://');
  expect(await webhooks(admin)).toEqual([]);
  answer = () => new Response();
  const hook = await addWebhook(admin, { ...all, address: `${address}?token=hidden`, secret: 'word' });
  expect(JSON.stringify(hook)).not.toMatch(/hidden|word|\/in/); expect(hook).toMatchObject({ host: `${here}:${other.port}`, hasSecret: true });
  const [row] = await db().select().from(s.serverWebhooks); expect(JSON.stringify(row)).not.toMatch(/hidden|word/);
  const { headers, text } = got.at(-1)!;
  expect(headers.get('x-coast-signature')).toBe(`sha256=${createHmac('sha256', 'word').update(`${headers.get('x-coast-timestamp')}.${text}`).digest('hex')}`);
});
run('nobody but an admin of the services gets to it, and Coast never sends to itself or on to elsewhere', async () => {
  await expect(webhooks({ ...admin, role: 'member', owner: false } as unknown as SessionUser)).rejects.toThrow();
  await expect(addWebhook(admin, { ...all, address: `http://127.0.0.1:${other.port}/in` })).rejects.toThrow('Coast doesn’t send to that address.');
  await expect(addWebhook(admin, { ...all, address: 'http://169.254.169.254/latest' })).rejects.toThrow('Coast doesn’t send to that address.');
  answer = () => Response.redirect('http://127.0.0.1/', 302);
  await expect(addWebhook(admin, { ...all, address })).rejects.toThrow('another address');
  await set({ serverAllowlist: ['only.example'] });
  await expect(addWebhook(admin, { ...all, address })).rejects.toThrow('only connects to certain servers');
  await set({ serverAllowlist: [] });
});
run('a key stays with the server it was typed for', async () => {
  const { id } = await addWebhook(admin, { ...all, address, secret: 'word' });
  await expect(changeWebhook(admin, id, { address: 'http://10.9.9.9/in' })).rejects.toThrow('Enter the key');
  await changeWebhook(admin, id, { address: `${address}/two` });
  expect(got.at(-1)!.path).toBe('/in/two'); expect(got.at(-1)!.headers.get('x-coast-signature')).toBeTruthy();
});
run('new movies and episodes are one message, once they stopped coming, and never what was here', async () => {
  await comes('Old One'); await webhookRound(); await settle();
  await made();
  await comes('Harbour Lights'); await comes('One', { of: 1 }); await comes('Two', { of: 2 }); await comes('Not Yet', { state: 'unavailable' });
  expect(await webhookRound()).toBe(0);
  await db().execute(sql`update server_webhooks set kinds=jsonb_set(kinds,'{arrivals}',to_jsonb((now()-interval '12 minutes')::text))`);
  await db().execute(sql`update provider_items set arrived_at=now()-interval '1 day' where media_id in (select id from media where title='Old One')`);
  await settle();
  expect(await webhookRound()).toBe(1);
  expect(got[0]!.body).toMatchObject({ kind: 'arrivals', title: '2 new on the server', lines: ['Harbour Lights (2021)', 'Keepers, 2 episodes'] });
  expect(got[0]!.text).not.toContain('rowan');
  expect(await webhookRound()).toBe(0);
});
run('requests that wait and what needs an admin are said once, without names', async () => {
  const id = await made(), film = await comes('Far Shore');
  await db().insert(s.mediaRequests).values([{ userId: member!, mediaId: film, instanceId: instance!, createdAt: ago(3) }, { userId: owner!, mediaId: film, instanceId: instance!, createdAt: ago(3), state: 'approved' }]);
  await db().insert(s.accessAsks).values({ userId: member!, right: 'libraries', value: [], why: 'rowan asks', createdAt: ago(3) });
  await notifyAdministrators({ kind: 'external-action', level: 'persistent', sourceKey: 'job-attention:cause:x', title: 'Home · Shared library needs review', body: 'for rowan' });
  await notifyAdministrators({ kind: 'external-action', level: 'persistent', sourceKey: 'admin-attention:day:2026-12-28', title: 'Not this' });
  await older(id, 30); await db().update(s.serverWebhooks).set({ kinds: { requests: ago(30).toISOString(), trouble: ago(30).toISOString() } });
  expect(await webhookRound()).toBe(2);
  expect(got.map(({ body }) => [body.title, body.lines])).toEqual(expect.arrayContaining([['A new request', ['Far Shore (2021)']], ['2 things need an admin', ['Someone asks for more access', 'Home · Shared library needs review']]]));
  expect(got.map(({ text }) => text).join()).not.toContain('rowan');
  expect(await webhookRound()).toBe(0);
});
run('tells the admins once it gives up, and takes that back when it works', async () => {
  const id = await made();
  const notes = () => db().select().from(s.notifications).where(eq(s.notifications.sourceKey, `admin-attention:webhook:${id}`));
  await db().insert(s.serverWebhookSends).values({ webhookId: id, news: said });
  answer = () => new Response('', { status: 404 }); await webhookRound();
  expect((await webhooks(admin))[0]!.wrong).toBe('There is nothing at that address.');
  expect(await notes()).toHaveLength(1);
  answer = () => new Response(); await tryWebhook(admin, id);
  expect(await notes()).toHaveLength(0); expect((await webhooks(admin))[0]!.wrong).toBeNull();
});
run('what happens while it is paused stays unsaid', async () => {
  const id = await made();
  await older(id, 30); await changeWebhook(admin, id, { on: false });
  await notifyAdministrators({ kind: 'external-action', level: 'persistent', sourceKey: 'job-attention:cause:y', title: 'Quiet' });
  expect(await webhookRound()).toBe(0);
  await changeWebhook(admin, id, { on: true }); await webhookRound();
  expect(got).toEqual([]);
  await removeWebhook(admin, id); expect(await webhooks(admin)).toEqual([]);
});
run('waits as long as the other side asks before it tries again', async () => {
  const id = await made();
  await db().insert(s.serverWebhookSends).values({ webhookId: id, news: said });
  answer = () => new Response('', { status: 429, headers: { 'retry-after': '7200' } });
  await webhookRound(); await webhookRound();
  expect(got).toHaveLength(1);
  const [send] = await db().select().from(s.serverWebhookSends);
  expect(send!.state).toBe('waiting'); expect(send!.nextAt.getTime() - Date.now()).toBeGreaterThan(7_000_000);
});

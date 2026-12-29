import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import { closeDb, getSql } from '../src/lib/server/db';
import { defaultConfig } from '../src/lib/server/config';
import { hashToken, randomToken } from '../src/lib/server/auth';
import { pruneTransientRecords } from '../src/lib/server/storage/retention.server';
import { closeAllLines } from '../src/lib/playback/synced/lines.server';
import { claimShare, revokeShare, shareViewer } from '../src/lib/sharing/service.server';
import { guestState, meetGuest } from '../src/lib/sharing/guests.server';
import { guestHolds, linkEvents, readLink, removeFromLink, sayInLink, takeFromLink } from '../src/lib/sharing/party.server';
import { DELETE, GET } from '../src/routes/api/share/[...path]/+server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const ids = { owner: crypto.randomUUID(), other: crypto.randomUUID(), work: crypto.randomUUID(), instance: crypto.randomUUID(), connection: crypto.randomUUID(), item: crypto.randomUUID(), generation: crypto.randomUUID() };
const person = (id: string, username: string, role: 'admin' | 'user') => ({ id, username, role, email: null, settings: {} });
const owner = person(ids.owner, 'link-host', 'admin'), other = person(ids.other, 'link-other', 'user');

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql();
  await db`insert into users(id,username,role,settings) values(${ids.owner},'link-host','admin','{}'::jsonb),(${ids.other},'link-other','user','{}'::jsonb)`;
  await db`insert into media(id,kind,title) values(${ids.work},'movie','Night Ferry')`;
  await db`insert into provider_instances(id,provider,name,base_url,server_identity) values(${ids.instance},'jellyfin','Fixture','http://fixture.invalid','fixture')`;
  await db`insert into provider_connections(id,user_id,instance_id,status,account_generation,external_user_id) values(${ids.connection},${ids.owner},${ids.instance},'connected',${ids.generation},'fixture-user')`;
  await db`insert into provider_items(id,instance_id,media_id,external_id,kind) values(${ids.item},${ids.instance},${ids.work},'item','movie')`;
  await db`insert into availability(user_id,connection_id,media_id,provider_item_id,source_id) values(${ids.owner},${ids.connection},${ids.work},${ids.item},'source')`;
  await db`insert into system_settings(key,value) values('coast',${{ ...defaultConfig, allowPlaybackSharing: true, experimentalParties: true }}) on conflict(key) do update set value=excluded.value`;
});
beforeEach(async () => { if (process.env.COAST_DB_TEST === '1') await getSql()`delete from playback_shares`; });
afterAll(async () => { if (process.env.COAST_DB_TEST === '1') { closeAllLines(); await closeDb(); } });

async function link(more: { page?: string; together?: boolean; signed?: boolean } = {}) {
  const token = randomToken();
  const [row] = await getSql()`insert into playback_shares(owner_id,work_id,connection_id,account_generation,token_hash,together,page,signed,expires_at)
    values(${ids.owner},${ids.work},${ids.connection},${ids.generation},${await hashToken(token)},${more.together ?? true},${more.page ?? 'next'},${more.signed ?? true},now()+interval '1 hour') returning id`;
  return { id: row.id as string, token };
}
async function guest(token: string, name?: string, actor: typeof other | null = null) {
  const { token: held } = await claimShare({ token }, actor), viewer = await shareViewer(held);
  if (name) await meetGuest(viewer, { name, coming: true });
  return { token: held, id: viewer.viewer_id as string };
}
const host = async (id: string) => (await claimShare({ id }, owner)).token;
async function events(token: string) {
  const reader = (await linkEvents(token, new Request('http://coast.test/api/share/party/events'))).body!.getReader(), decoder = new TextDecoder();
  let text = '';
  return { async next(kind: string) {
    for (;;) {
      const end = text.indexOf('\n\n');
      if (end >= 0) {
        const lines = text.slice(0, end).split('\n'); text = text.slice(end + 2);
        if (lines[0] === `event: ${kind}`) return JSON.parse(lines.find((line) => line.startsWith('data: '))!.slice(6));
        continue;
      }
      const { value, done } = await reader.read();
      if (done) throw new Error(`The line ended before ${kind}.`);
      text += decoder.decode(value, { stream: true });
    }
  } };
}

run('a guest without an account and the host talk in the party of their link', async () => {
  const { id, token } = await link(), june = await guest(token, 'June'), at = await host(id);
  const line = await events(at);
  expect(await line.next('messages')).toEqual({ messages: [], last: 0, more: false });
  const said = await sayInLink(june.token, { text: ' Hello ' });
  expect(said).toMatchObject({ kind: 'message', userId: june.id, username: 'June', body: 'Hello', mediaId: ids.work, second: 0 });
  expect(await line.next('message')).toEqual(said);
  await sayInLink(at, { emoji: '❤️', target: said.id });
  expect((await readLink(june.token, null)).messages.map(({ userId, username, body, target }) => [userId, username, body, target])).toEqual([[june.id, 'June', 'Hello', null], ['host', 'link-host', '❤️', said.id]]);
  // Nothing in it is the id of an account.
  expect(JSON.stringify(await readLink(june.token, null))).not.toContain(ids.owner);
});
run('who sent the link stays unsaid in the chat too', async () => {
  const { id, token } = await link({ signed: false }), june = await guest(token, 'June');
  await sayInLink(await host(id), { text: 'Hi' });
  const read = await readLink(june.token, null);
  expect(read.messages[0]).toMatchObject({ userId: 'host', username: 'The host' });
  expect(JSON.stringify(read)).not.toContain('link-host');
});
run('a guest reaches only the party of their own link, and only once they are in it', async () => {
  const one = await link(), two = await link(), june = await guest(one.token, 'June'), sam = await guest(two.token, 'Sam'), looks = await guest(one.token);
  const said = await sayInLink(june.token, { text: 'Only here' });
  expect((await readLink(sam.token, null)).messages).toEqual([]);
  await expect(sayInLink(sam.token, { emoji: '❤️', target: said.id })).rejects.toMatchObject({ status: 404 });
  await expect(takeFromLink(await host(two.id), said.id)).rejects.toMatchObject({ status: 404 });
  await expect(removeFromLink(await host(two.id), june.id)).rejects.toMatchObject({ status: 404 });
  for (const token of [looks.token]) {
    await expect(readLink(token, null)).rejects.toMatchObject({ status: 403 });
    await expect(sayInLink(token, { text: 'Hi' })).rejects.toMatchObject({ status: 403 });
    await expect(linkEvents(token, new Request('http://coast.test'))).rejects.toMatchObject({ status: 403 });
  }
  await expect(readLink(undefined, null)).rejects.toMatchObject({ status: 401 });
  for (const other of [await link({ together: false }), await link({ page: 'classic' })]) await expect(sayInLink((await guest(other.token)).token, { text: 'Hi' })).rejects.toMatchObject({ status: 404 });
});
run('a guest can only write so fast and so much, and one link only so fast', async () => {
  const { id, token } = await link(), june = await guest(token, 'June');
  for (let i = 0; i < 5; i++) await sayInLink(june.token, { text: 'x' });
  await expect(sayInLink(june.token, { text: 'x' })).rejects.toMatchObject({ status: 429 });
  for (const name of ['A', 'B', 'C']) { const one = await guest(token, name); for (let i = 0; i < 5; i++) await sayInLink(one.token, { text: 'x' }); }
  const late = await guest(token, 'D');
  await expect(sayInLink(late.token, { text: 'x' })).rejects.toMatchObject({ status: 429 });
  // The host is heard over all of it.
  await sayInLink(await host(id), { text: 'Slow down' });
  const other = await link(), full = await guest(other.token, 'Full');
  await getSql()`insert into synced_messages(room_id,viewer_id,kind,body) select ${other.id}::uuid,${full.id}::uuid,'message','x' from generate_series(1,${guestHolds})`;
  await expect(sayInLink(full.token, { text: 'x' })).rejects.toMatchObject({ status: 409 });
});
run('the host takes someone out for good, and only the host', async () => {
  const { id, token } = await link(), june = await guest(token, 'June'), sam = await guest(token, 'Sam', other), at = await host(id);
  await expect(removeFromLink(june.token, sam.id)).rejects.toMatchObject({ status: 403 });
  const said = await sayInLink(june.token, { text: 'Spoiler' });
  await expect(takeFromLink(sam.token, said.id)).rejects.toMatchObject({ status: 403 });
  const [mine, theirs] = await Promise.all([events(june.token), events(sam.token)]);
  await takeFromLink(at, said.id);
  expect(await theirs.next('removed')).toEqual({ id: said.id });
  expect((await readLink(sam.token, null)).messages).toEqual([]);
  await removeFromLink(at, june.id);
  expect(await mine.next('closed')).toEqual({ reason: 'kicked' });
  for (const refused of [() => shareViewer(june.token), () => shareViewer(june.token, 'playing'), () => shareViewer(june.token, 'answer'), () => sayInLink(june.token, { text: 'x' }), () => claimShare({ token }, null, june.token)]) await expect(refused()).rejects.toMatchObject({ status: 410, code: 'removed' });
  expect((await guestState(await shareViewer(at))).party!.people.map(({ name }) => name)).toEqual(['link-host', 'Sam']);
  // An account stays out, also with another browser.
  await removeFromLink(at, sam.id);
  await expect(claimShare({ token }, other)).rejects.toMatchObject({ code: 'removed' });
  await expect(removeFromLink(at, sam.id)).rejects.toMatchObject({ status: 404 });
  const [me] = await getSql()`select id from share_viewers where share_id=${id} and host`;
  await expect(removeFromLink(at, me.id)).rejects.toMatchObject({ status: 404 });
});
run('the page is told that someone was taken out, and routes answer', async () => {
  const { id, token } = await link(), june = await guest(token, 'June'), at = await host(id);
  const call = (method: 'GET' | 'DELETE', path: string, held: string) => { const request = new Request(`http://coast.test/api/share/${path}`, { method }); return ({ GET, DELETE })[method]({ request, params: { path }, cookies: { get: () => held }, locals: { user: null }, url: new URL(request.url) } as any); };
  expect((await call('GET', 'party/messages', june.token)).status).toBe(200);
  expect((await call('DELETE', `party/people/${june.id}`, june.token)).status).toBe(403);
  expect((await call('DELETE', `party/people/${june.id}`, at)).status).toBe(200);
  const answer = await call('GET', 'state', june.token);
  expect([answer.status, (await answer.json()).code]).toEqual([410, 'removed']);
});
run('the chat ends with its link, and what was said goes', async () => {
  const { id, token } = await link(), june = await guest(token, 'June'), kept = await link(), sam = await guest(kept.token, 'Sam');
  await sayInLink(june.token, { text: 'x' }); await sayInLink(sam.token, { text: 'y' });
  const line = await events(june.token);
  await revokeShare(owner, id);
  expect(await line.next('closed')).toEqual({ reason: 'ended' });
  await expect(sayInLink(june.token, { text: 'x' })).rejects.toMatchObject({ status: 410 });
  await getSql()`update playback_shares set expires_at=now()-interval '1 minute' where id=${kept.id}`;
  await expect(readLink(sam.token, null)).rejects.toMatchObject({ status: 410 });
  await pruneTransientRecords();
  // Someone may still be finishing the film of the other one.
  expect((await getSql()`select body from synced_messages`).map(({ body }: any) => body)).toEqual(['y']);
  await getSql()`update playback_shares set expires_at=now()-interval '25 hours' where id=${kept.id}`;
  await pruneTransientRecords();
  expect(await getSql()`select body from synced_messages`).toHaveLength(0);
});

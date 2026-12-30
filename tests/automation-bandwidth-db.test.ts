// Sharing the bandwidth among everyone who watches, from the first start to the last change, and stopping a stream.
import { afterAll, beforeAll, beforeEach, expect, spyOn, test } from 'bun:test';
import { getSql } from '../src/lib/server/db';
import { encryptCredential } from '../src/lib/server/security/credentials';
import { progressPlayback, startPlayback } from '../src/lib/playback/service.server';
import * as connections from '../src/lib/providers/jellyfin/connection.server';
import { atHome, changes, partFor, spread } from '../src/lib/server/automations/bandwidth.server';
import { fire } from '../src/lib/server/automations/engine.server';
import { fresh, makeAutomation, saveAutomation } from '../src/lib/server/automations/store.server';
import { made as step, type Step } from '../src/lib/automations/steps';
import type { PlaybackSource } from '../src/lib/providers/contracts';
import type { SessionUser } from '../src/lib/server/auth';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip;
const sql = on ? getSql() : (undefined as never as ReturnType<typeof getSql>);
const tag = `b${Date.now().toString(36)}`, mega = 1_000_000, browser = { containers: ['mp4'], videoCodecs: ['h264'], audioCodecs: ['aac'], nativeHls: false, hlsJs: true };
const people: Record<string, { id: string; connection: string }> = {};
let owner: SessionUser, server: string, film: string, item: string, bitrate = 60 * mega, transcoding = true, restore = () => {};

const shares = (set: Record<string, string | boolean> = {}) => step('share', { set: { cap: '100', most: '80', least: '4', ...set } });
/** The one automation there is, from now on. */
const rule = async (steps: Step[], how: 'does' | 'ask' | 'try' = 'does') => {
  await sql`delete from automations where name like ${`${tag}%`}`; fresh();
  const { id } = await makeAutomation(owner, { name: `${tag} rule`, steps });
  await saveAutomation(owner, id, { on: true, how });
  return id as string;
};
const either = () => step('audience', { set: { when: 'either' } });
const plays = async (who: string, { wants = 60, state = 'active', ago = 0, since = 60, home = false, fixed = false, viewing }: { wants?: number; state?: string; ago?: number; since?: number; home?: boolean; fixed?: boolean; viewing?: string } = {}) => {
  const { id, connection } = people[who];
  return (await sql<{ id: string }[]>`insert into playback_sessions(user_id, media_id, connection_id, provider_item_id, source_id, delivery, stream_path, expires_at, state, played_seconds, viewing_id, updated_at, created_at, wanted_bitrate, max_bitrate, at_home, account_generation, duration_seconds, position_seconds)
    select ${id}, ${film}, ${connection}, ${item}, 'source', 'direct', '/fixture', now() + interval '1 day', ${state}, 600, ${viewing ?? null}, now() - make_interval(secs => ${ago}), now() - make_interval(mins => ${since}), ${fixed ? null : wants * mega}, ${wants * mega}, ${home}, account_generation, 7200, 600
    from provider_connections where id = ${connection} returning id`)[0].id;
};
const part = async (id: string) => { const [row] = await sql<{ gets: number | null }[]>`select shared_bitrate as gets from playback_sessions where id = ${id}`; return row.gets === null ? null : row.gets / mega; };
const start = (who: string, more: object = {}, home = false) => startPlayback(people[who].id, { mediaId: film, browser, ...more }, undefined, undefined, home);
const kept = async (id: string) => (await sql<{ wants: number | null; gets: number | null; has: number; delivery: string; state: string; ended: string | null; home: boolean }[]>`select wanted_bitrate as wants, shared_bitrate as gets, max_bitrate as has, delivery, state, ended_by as ended, at_home as home from playback_sessions where id = ${id}`)[0];

beforeAll(async () => {
  if (!on) return;
  await sql`update users set owner = false where owner`;
  const [boss] = await sql`insert into users(username, role, owner) values(${`${tag}-owner`}, 'admin', true) returning id, username`;
  owner = { id: boss.id, username: boss.username, email: null, role: 'admin', settings: {}, owner: true };
  [{ id: server }] = await sql`insert into provider_instances(provider, name, base_url) values('jellyfin', ${tag}, 'https://fixture.invalid') returning id`;
  [{ id: film }] = await sql`insert into media(kind, title) values('movie', ${tag}) returning id`;
  [{ id: item }] = await sql`insert into provider_items(instance_id, media_id, external_id, kind) values(${server}, ${film}, 'item', 'movie') returning id`;
  const credential = await encryptCredential(JSON.stringify({ accessToken: 'synthetic-bandwidth-token' }));
  for (const name of ['ann', 'ben', 'cas', 'dee']) {
    const [{ id }] = await sql`insert into users(username, password_hash) values(${`${tag}-${name}`}, 'x') returning id`;
    const [{ id: connection }] = await sql`insert into provider_connections(user_id, instance_id, status, external_user_id, credentials) values(${id}, ${server}, 'connected', ${name}, ${credential}) returning id`;
    await sql`insert into availability(user_id, connection_id, media_id, provider_item_id, source_id, duration_seconds, bitrate) values(${id}, ${connection}, ${film}, ${item}, 'source', 7200, ${bitrate})`;
    people[name] = { id, connection };
  }
  const original = connections.getJellyfin;
  const spy = spyOn(connections, 'getJellyfin').mockImplementation(async (uid, id) => {
    const context = await original(uid, id);
    context.adapter.identity = async () => ({ id: 'fixture', name: 'Fixture', version: 'fixture' });
    context.adapter.mediaSegments = async () => []; context.adapter.playbackChapters = async () => []; context.adapter.mediaCrop = async () => null;
    context.adapter.playbackInfo = async () => ({ playSessionId: crypto.randomUUID(), sources: [{ id: 'source', name: 'Original', container: 'mp4', bitrate, durationSeconds: 7200, directPlay: true, directStream: true, transcoding, transcodingUrl: '/Videos/item/master.m3u8', raw: {},
      streams: [{ type: 'Video', codec: 'h264', index: 0, width: 3840, height: 2160 }, { type: 'Audio', codec: 'aac', index: 1, isDefault: true, language: 'eng' }] } satisfies PlaybackSource] });
    return context;
  });
  restore = () => spy.mockRestore();
  fresh();
  for (const id of ['share', 'asleep']) await saveAutomation(owner, id, { on: false });
});
beforeEach(async () => { if (on) { await sql`delete from playback_sessions where media_id = ${film}`; bitrate = 60 * mega; transcoding = true; } });
afterAll(async () => {
  if (!on) return;
  restore();
  await sql`delete from automation_runs`; await sql`delete from automations`;
  await sql`delete from users where username like ${`${tag}-%`}`;
  await sql`delete from provider_instances where id = ${server}`; await sql`delete from media where id = ${film}`;
  fresh();
});

test('at home is an address of the network Coast is in, and nothing a proxy says otherwise', () => {
  const from = (address: string, headers: Record<string, string> = {}) => atHome(address, new Headers(headers));
  for (const near of ['192.168.1.20', '10.0.0.4', '172.20.0.3', '127.0.0.1', '::1', '::ffff:192.168.1.20', 'fd12::4']) expect(from(near)).toBe(true);
  for (const far of ['203.0.113.7', '172.32.0.1', '2a02:1::4', 'unknown', '']) expect(from(far)).toBe(false);
  expect(from('172.17.0.1', { 'x-forwarded-for': '203.0.113.7' })).toBe(false);
  expect(from('172.17.0.1', { 'x-forwarded-for': '192.168.1.20, 10.0.0.2' })).toBe(true);
  expect(from('172.17.0.1', { 'cf-connecting-ip': '2a02:1::4' })).toBe(false);
  expect(from('172.17.0.1', { forwarded: 'for=192.0.2.60:443;proto=https' })).toBe(false);
  expect(from('172.17.0.1', { forwarded: 'for="[fd12::4]"' })).toBe(true);
});

run('everyone gets a part, it follows who watches, and goes with the automation', async () => {
  const id = await rule([either(), shares()]), ann = await plays('ann', { since: 30 });
  await spread(sql);
  expect(await part(ann)).toBe(60);
  const ben = await plays('ben', { since: 20 }), cas = await plays('cas', { wants: 10, since: 10 });
  await spread(sql);
  expect([await part(ann), await part(ben), await part(cas)]).toEqual([45, 45, 10]);
  // A pause keeps the place for ten minutes, and what isn't heard from any more gives it up.
  await sql`update playback_sessions set state = 'paused', updated_at = now() - interval '5 minutes' where id = ${ben}`;
  await spread(sql);
  expect(await part(ann)).toBe(45);
  await sql`update playback_sessions set updated_at = now() - interval '11 minutes' where id = ${ben}`;
  await spread(sql);
  expect(await part(ann)).toBe(60);
  await saveAutomation(owner, id, { on: false });
  await spread(sql);
  expect(await part(ann)).toBeNull();
});

run('people at home, links and what can’t be lowered are left alone, and only what goes out counts', async () => {
  await rule([either(), shares({ cap: '50' })]);
  const ann = await plays('ann'), home = await plays('ben', { home: true }), whole = await plays('cas', { wants: 20, fixed: true });
  await spread(sql);
  expect([await part(ann), await part(home), await part(whole)]).toEqual([30, null, null]);
  await rule([either(), shares({ cap: '50', home: false })]);
  await spread(sql);
  expect([await part(ann), await part(home), await part(whole)]).toEqual([15, 15, null]);
});

run('it only counts for whom it is meant, and not while it only tries or asks', async () => {
  const hours = (yes: Step[]) => step('hours', { set: { from: '00:00', to: '23:59' }, ways: { yes } }), ann = await plays('ann');
  await rule([either(), hours([shares({ most: '8' })])]);
  await spread(sql);
  expect(await part(ann)).toBe(8);
  await rule([step('audience', { set: { when: 'either', whose: 'managed-profiles' } }), shares({ most: '8' })]);
  await spread(sql);
  expect(await part(ann)).toBeNull();
  for (const how of ['try', 'ask'] as const) { await rule([either(), shares({ most: '8' })], how); await spread(sql); expect(await part(ann)).toBeNull(); }
});

run('when it is full new ones wait, and who watches already goes on', async () => {
  await rule([either(), shares({ cap: '8' })]);
  const ann = await plays('ann', { since: 3 }); await plays('ben', { since: 2 });
  const asks = (who: string, more = false) => partFor({ person: people[who].id, title: film, wants: 60 * mega, home: false, on: more });
  expect(asks('cas')).rejects.toMatchObject({ status: 429 });
  await expect(start('cas')).rejects.toMatchObject({ status: 429 });
  expect(await asks('ann', true)).toBe(4 * mega);
  expect(await partFor({ person: people.cas.id, title: film, wants: 60 * mega, home: true, on: false })).toBeUndefined();
  await rule([either(), shares({ cap: '8', full: 'lower-everyone' })]);
  expect(Math.round((await asks('cas'))! / 100_000)).toBe(26);
  await rule([either(), shares({ cap: '4' })]);
  await spread(sql);
  expect(await part(ann)).toBe(4);
});

run('a new stream starts under its part, and tells apart what it wants from what it gets', async () => {
  await rule([either(), shares()]);
  const alone = await start('ann');
  expect(alone.kind).toBe('direct');
  expect(await kept(alone.id)).toMatchObject({ wants: 60 * mega, gets: 60 * mega, has: 60 * mega });
  const second = await start('ben');
  expect(second.kind).toBe('hls');
  expect(await kept(second.id)).toMatchObject({ wants: 60 * mega, gets: 50 * mega, has: 50 * mega });
  // Picking "Direct" isn't refused, and it stays what they picked. A limit of its own isn't mixed up with it either.
  const direct = await start('cas', { quality: { mode: 'direct' } });
  expect(direct).toMatchObject({ kind: 'hls', quality: { selection: { mode: 'direct' } } });
  expect(direct.quality!.bitrateLimit).toBeGreaterThan(60 * mega);
  const home = await start('dee', {}, true);
  expect(await kept(home.id)).toMatchObject({ gets: null, home: true, delivery: 'direct' });
});

run('what can’t be made smaller plays as it is, and is never told to change', async () => {
  await rule([either(), shares({ most: '20', when: 'right-away' })]);
  transcoding = false;
  const whole = await start('ann');
  expect(await kept(whole.id)).toMatchObject({ wants: null, gets: null, delivery: 'direct' });
  expect(await progressPlayback(people.ann.id, whole.id, { event: 'start', positionSeconds: 0 })).not.toHaveProperty('change');
  await spread(sql);
  expect(await progressPlayback(people.ann.id, whole.id, { event: 'progress', positionSeconds: 5 })).not.toHaveProperty('change');
});

run('a stream hears when to change, as it is set, and changing it settles it', async () => {
  const report = (id: string) => progressPlayback(people.ann.id, id, { event: 'progress', positionSeconds: 30 }) as Promise<{ change?: string }>;
  for (const [when, says] of [['right-away', 'now'], ['at-a-pause-or-skip', 'pause'], ['when-it-starts', undefined]] as const) {
    await sql`delete from playback_sessions where media_id = ${film}`;
    await rule([either(), shares({ when })]);
    const { id } = await start('ann');
    await progressPlayback(people.ann.id, id, { event: 'start', positionSeconds: 0 });
    expect((await report(id)).change).toBeUndefined();
    await plays('ben', { since: 0 });
    await spread(sql);
    expect((await report(id)).change).toBe(says as string);
    if (says !== 'now') continue;
    const next = await start('ann', { reconfigureSessionId: id, reconfigurePosition: 30 });
    expect(await kept(next.id)).toMatchObject({ wants: 60 * mega, has: 50 * mega });
    await progressPlayback(people.ann.id, next.id, { event: 'start', positionSeconds: 30 });
    expect((await report(next.id)).change).toBeUndefined();
    // Nobody shares any more, so it goes back up.
    await sql`delete from automations where name like ${`${tag}%`}`; fresh();
    await sql`update playback_sessions set max_bitrate = ${20 * mega} where id = ${next.id}`;
    await spread(sql);
    expect((await report(next.id)).change).toBe('pause');
  }
  expect(await changes({ person: people.ann.id, title: film, wants: null, gets: 4, has: 80 })).toBeUndefined();
});

run('stopping a stream ends it for good, keeps the place and tells them', async () => {
  const id = await rule([step('audience'), step('stop')]), { id: session } = await start('ann'), person = people.ann.id;
  await progressPlayback(person, session, { event: 'start', positionSeconds: 0 });
  const other = await plays('ben');
  const [went] = await fire('audience', { person, title: film, session }, session, { only: id });
  expect(went).toMatchObject({ state: 'done' }); expect(went.line).toContain('Stopped');
  expect(await kept(session)).toMatchObject({ state: 'stopped', ended: id });
  expect((await kept(other)).state).toBe('active');
  expect(await progressPlayback(person, session, { event: 'progress', positionSeconds: 12 })).toMatchObject({ ended: true });
  await expect(start('ann', { fallbackSessionId: session })).rejects.toMatchObject({ status: 409 });
  expect((await sql`select title from notifications where user_id = ${person} and source_key like 'automation:%'`)[0]?.title).toBe('Your stream was stopped');
  expect((await start('ann')).kind).toBe('direct');
});

run('the runs say who gets how much, also after someone stopped', async () => {
  const id = await rule([either(), shares()]), person = people.ann.id;
  await plays('ben', { since: 3 }); await plays('cas', { since: 2 });
  const [went] = await fire('audience', { person, title: film, stopped: true }, 'x', { only: id });
  expect(went.line).toBe(`2 watching: ${tag}-ben 50 Mbps, ${tag}-cas 50 Mbps`);
  const tries = await rule([either(), shares()], 'try');
  expect((await fire('audience', { person, title: film }, 'y', { only: tries }))[0].line).toBe(`2 watching: would have given ${tag}-ben 50 Mbps, ${tag}-cas 50 Mbps`);
});

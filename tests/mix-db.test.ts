// Someone's own mix against a real database: what gets in, what comes next, and that watching in it counts without moving where they are.
import { afterAll, beforeAll, beforeEach, expect, spyOn, test } from 'bun:test';
import { mixChoices, mixCommand, mixOf } from '../src/lib/mix/service.server';
import { progressPlayback, startPlayback } from '../src/lib/playback/service.server';
import * as connections from '../src/lib/providers/jellyfin/connection.server';
import { removeHistory } from '../src/lib/sync/history-removal.server';
import { executeJellyfinScrobble } from '../src/lib/sync/jellyfin.server';
import { importJellyfinPlayback } from '../src/lib/sync/jellyfin-playback.server';
import { recordedWatches } from '../src/lib/core/tracking/recorded-watches.server';
import { encryptCredential } from '../src/lib/server/security/credentials';
import { getDb, getSql } from '../src/lib/server/db';
import { continuationIds } from '../src/lib/server/queries/continuations';
import { mediaHistory } from '../src/lib/server/queries/media-actions';
import type { PlaybackSource } from '../src/lib/providers/contracts';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const id = () => crypto.randomUUID(), user = id(), jellyfin = id(), account = id(), trakt = id(), traktAccount = id(), film = id(), fresh = id(), show = id(), other = id(), seasons = [id(), id(), id()], parts = Array.from({ length: 7 }, id);
const browser = { containers: ['mp4'], videoCodecs: ['h264'], audioCodecs: ['aac'], nativeHls: false, hlsJs: true } as const;
const long = 1200, old = '2020-01-01T20:00:00Z';
let restore = () => {};
/** What Jellyfin was told. */
const heard: [string, number][] = [];

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql(), credential = await encryptCredential(JSON.stringify({ accessToken: 'synthetic' }));
  await db`insert into users(id, username, role) values (${user}, 'mixer', 'admin')`;
  await db`insert into provider_instances(id, provider, name, base_url) values (${jellyfin}, 'jellyfin', 'Mix fixture', 'https://mix-fixture.invalid'), (${trakt}, 'trakt', 'Mix trakt', 'https://mix-trakt.invalid')`;
  const sync = { import: { history: true, progress: true }, export: { history: true, progress: true } };
  await db`insert into provider_connections(id, user_id, instance_id, status, external_user_id, credentials, settings) values (${account}, ${user}, ${jellyfin}, 'connected', 'one', ${credential}, '{}'::jsonb), (${traktAccount}, ${user}, ${trakt}, 'connected', 'two', ${credential}, ${{ traktSync: sync }}::jsonb)`;
  await db`insert into media(id, kind, title, runtime_minutes, release_date) values (${film}, 'movie', 'Night Ferry', 20, '2018-01-01'), (${fresh}, 'movie', 'Salt Road', 20, '2018-01-01'), (${show}, 'show', 'Lanterns', 20, '2018-01-01'), (${other}, 'show', 'Harbour', 20, '2018-01-01')`;
  await db`insert into movies(media_id) values (${film}), (${fresh})`;
  await db`insert into shows(media_id) values (${show}), (${other})`;
  for (const [i, season] of seasons.entries()) {
    await db`insert into media(id, kind, title) values (${season}, 'season', 'Season')`;
    await db`insert into seasons(media_id, show_id, season_number) values (${season}, ${i < 2 ? show : other}, ${i < 2 ? i + 1 : 1})`;
  }
  // Three in the first season, two in the second, and two of the other show.
  const at = [[0, 1], [0, 2], [0, 3], [1, 1], [1, 2], [2, 1], [2, 2]] as const;
  for (const [i, part] of parts.entries()) {
    const [season, number] = at[i]!;
    await db`insert into media(id, kind, title, runtime_minutes, release_date) values (${part}, 'episode', ${`Part ${i}`}, 20, '2018-01-01')`;
    await db`insert into episodes(media_id, show_id, season_id, season_number, episode_number) values (${part}, ${season < 2 ? show : other}, ${seasons[season]!}, ${season === 1 ? 2 : 1}, ${number})`;
  }
  await db`insert into external_ids(media_id, provider, external_id, media_kind) values (${parts[0]!}, 'tvdb', 'mix-1', 'episode')`;
  for (const work of [film, fresh, ...parts]) {
    const [item] = await db`insert into provider_items(instance_id, media_id, external_id, kind) values (${jellyfin}, ${work}, ${work}, ${parts.includes(work) ? 'episode' : 'movie'}) returning id`;
    await db`insert into availability(user_id, connection_id, media_id, provider_item_id, source_id, duration_seconds, state) values (${user}, ${account}, ${work}, ${item.id}, 'source', ${long}, 'available')`;
  }
  const original = connections.getJellyfin;
  const spy = spyOn(connections, 'getJellyfin').mockImplementation(async (...given) => {
    const context = await original(...given);
    context.adapter.identity = async () => ({ id: 'synthetic', name: 'Fixture', version: 'fixture' });
    context.adapter.mediaSegments = async () => []; context.adapter.playbackChapters = async () => []; context.adapter.mediaCrop = async () => null;
    context.adapter.scrobble = async (event, { positionSeconds }) => { heard.push([event, positionSeconds]); };
    context.adapter.playbackInfo = async () => ({ playSessionId: id(), sources: [{ id: 'source', name: 'Original', container: 'mp4', bitrate: 1_000_000, durationSeconds: long, directPlay: true, directStream: true, transcoding: false, raw: {}, streams: [{ type: 'Video', codec: 'h264', index: 0 }, { type: 'Audio', codec: 'aac', index: 1 }] } as PlaybackSource] });
    return context;
  });
  restore = () => spy.mockRestore();
});
afterAll(() => restore());
/** Season one and the movie were seen, of season two only the first. */
beforeEach(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql();
  for (const table of ['mixes', 'mix_titles', 'tracking_state', 'tracking_events', 'playback_sessions', 'outbox_actions', 'removed_tracking_sources', 'rewatches']) await db`delete from ${db(table)} where user_id = ${user}`;
  await db`delete from sync_values where connection_id = ${account}`;
  for (const one of [film, parts[0]!, parts[1]!, parts[2]!, parts[3]!]) {
    await db`insert into tracking_state(user_id, media_id, watched, play_count, last_watched_at) values (${user}, ${one}, true, 1, ${old})`;
    await db`insert into tracking_events(user_id, media_id, action, source, occurred_at, created_at) values (${user}, ${one}, 'watch', 'coast', ${old}, ${old})`;
  }
  await db`insert into tracking_state(user_id, media_id, total_episodes, completed_episodes, last_watched_at) values (${user}, ${show}, 5, 4, ${old})`;
});
const act = (command: object) => mixCommand(user, command);
const held = async () => ({ state: await getSql()`select * from tracking_state where user_id = ${user} order by media_id`, edition: await getSql()`select * from edition_progress where user_id = ${user}`, next: await continuationIds(user, [show], false) });
const queued = () => getSql()`select kind, payload from outbox_actions where user_id = ${user} order by created_at`;
const seen = (work: string) => getSql()`select * from tracking_events where user_id = ${user} and media_id = ${work} and source = 'mix'`;
/** Plays what is on, for so many seconds of it, and then goes as said. */
async function play(until: number, event: 'stop' | 'ended', from = 0) {
  const mix = await mixOf(user), { item } = mix.list[0]!, session = await startPlayback(user, { mediaId: item.id, mix: true, browser });
  expect(session).toMatchObject({ mix: true, startSeconds: from });
  await progressPlayback(user, session.id, { event: 'start', positionSeconds: from });
  await getSql()`update playback_sessions set updated_at = now() - interval '2 hours' where id = ${session.id}`;
  const before = session.playedBeforeRefresh ?? 0;
  await progressPlayback(user, session.id, { event, positionSeconds: until, playedSeconds: before + until - from, durationSeconds: long });
  return item.id;
}

run('only what was seen to the end gets in, and a season waits for its last episode', async () => {
  await expect(act({ action: 'add', workId: fresh })).rejects.toMatchObject({ status: 409 });
  await expect(act({ action: 'add', workId: other })).rejects.toMatchObject({ status: 409 });
  await expect(act({ action: 'add', workId: parts[0] })).rejects.toMatchObject({ status: 409 });
  expect(await mixOf(user)).toEqual({ often: 'sometimes', tells: false, at: 0, list: [], titles: [] });
  expect((await mixChoices(user, 1)).items.map(({ id }) => id).sort()).toEqual([film, show].sort());
  expect((await mixChoices(user, 1, 'lant')).items.map(({ id }) => id)).toEqual([show]);
  const mix = await act({ action: 'add', workId: show });
  expect(mix.titles.map(({ title, waits }) => [title.id, waits])).toEqual([[show, 2]]);
  expect(mix.list.map(({ item }) => item.id).slice(0, 4)).toEqual([parts[0]!, parts[1]!, parts[2]!, parts[0]!]);
  await getSql()`insert into tracking_state(user_id, media_id, watched, last_watched_at) values (${user}, ${parts[4]!}, true, now())`;
  await act({ action: 'shuffle' });
  const whole = await mixOf(user);
  expect(whole.titles[0]!.waits).toBeUndefined();
  expect(whole.list.map(({ item }) => item.id).slice(0, 6)).toEqual([...parts.slice(0, 5), parts[0]!]);
});

run('movies come as often as asked, and shuffling leaves what is on', async () => {
  await act({ action: 'add', workId: show });
  const often = await act({ action: 'add', workId: film }), many = ({ list }: typeof often) => list.filter(({ of }) => of === film).length;
  const on = often.list[0]!.key;
  expect(many(await act({ action: 'often', often: 'often' }))).toBeGreaterThan(2);
  const never = await act({ action: 'often', often: 'never' });
  expect([many(never), never.list[0]!.key]).toEqual([0, on]);
  const gone = await act({ action: 'remove', workId: show });
  expect(gone.list).toHaveLength(0);
  expect((await act({ action: 'often', often: 'sometimes' })).list.every(({ of }) => of === film)).toBe(true);
});

run('hopping out keeps the place, and what was watched counts without moving any progress', async () => {
  await act({ action: 'add', workId: show });
  const before = await held();
  expect(await play(500, 'stop')).toBe(parts[0]!);
  expect(await seen(parts[0]!)).toHaveLength(0);
  expect(await mixOf(user)).toMatchObject({ at: 500, list: [{ item: { id: parts[0] } }, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}] });
  // Only the last of it was still to come, and it still counts as all of it.
  await play(long - 20, 'stop', 500);
  expect(await seen(parts[0]!)).toHaveLength(1);
  expect(await mixOf(user)).toMatchObject({ at: 0, list: [{ item: { id: parts[1] } }, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}] });
  await play(long, 'ended');
  expect(await held()).toEqual(before);
  expect(await queued()).toHaveLength(0);
  expect((await mediaHistory(user, parts[0]!)).items.map(({ source, rewatch }) => [source, rewatch])).toEqual([['mix', true], ['coast', false]]);
  const counted = (which?: 'told' | 'moves') => getDb().execute(recordedWatches(user, parts[0]!, which));
  expect([(await counted()).length, (await counted('told')).length, (await counted('moves')).length]).toEqual([2, 1, 1]);
});

run('one taken out of the history again leaves the rest as it was', async () => {
  await act({ action: 'add', workId: show });
  await play(long, 'ended');
  const before = await held(), [event] = await seen(parts[0]!);
  expect(await removeHistory(user, parts[0]!, { eventIds: [event.id], expectedCount: 1, before: new Date().toISOString() })).toEqual({ removed: 1, queued: 0 });
  const after = await held(), plain = (of: typeof before) => of.state.map(({ updated_at: _at, ...one }: Record<string, unknown>) => one);
  expect(plain(after)).toEqual(plain(before));
  expect(await seen(parts[0]!)).toHaveLength(0);
});

run('what was watched in a rewatch and in a mix are two things', async () => {
  await getSql()`insert into rewatches(user_id, media_id, started_at) values (${user}, ${show}, now() - interval '1 day')`;
  await act({ action: 'add', workId: show });
  const before = await held();
  await play(long, 'ended');
  expect((await held()).next).toEqual(before.next);
});

run('only when asked for it is told elsewhere, all of it at once, and what comes back from there moves nothing', async () => {
  await act({ action: 'add', workId: show });
  await act({ action: 'tell', on: true });
  const before = await held();
  await play(500, 'stop');
  expect(await queued()).toHaveLength(0);
  await play(long, 'ended', 500);
  const [event] = await seen(parts[0]!);
  expect((await queued()).map(({ kind, payload }: { kind: string; payload: Record<string, unknown> }) => [kind, payload.event ?? payload.eventId, payload.positionSeconds])).toEqual([
    ['trakt.export', event.id, undefined], ['jellyfin.scrobble', 'start', 0], ['jellyfin.scrobble', 'stop', long]]);
  await getSql()`delete from outbox_actions where user_id = ${user}`;
  await importJellyfinPlayback(user, account, parts[0]!, { kind: 'episode', userData: { played: true, playCount: 2, positionSeconds: 0, lastPlayedAt: new Date().toISOString() } as never, sources: [{ durationSeconds: long }], metadata: {} });
  const after = await held(), place = (of: typeof before) => of.state.map(({ media_id, watched, position_seconds, last_watched_at }: Record<string, unknown>) => ({ media_id, watched, position_seconds, last_watched_at }));
  expect(place(after)).toEqual(place(before));
  expect(after.next).toEqual(before.next);
  expect(await getSql()`select 1 from tracking_events where user_id = ${user} and media_id = ${parts[0]!} and source = 'jellyfin'`).toHaveLength(0);
});

run('a place in the same episode outside the mix survives Jellyfin forgetting it after the mix', async () => {
  const db = getSql(), [part] = parts as [string];
  const back = (playCount: number, positionSeconds: number, at: Date) => importJellyfinPlayback(user, account, part, { kind: 'episode', userData: { played: true, playCount, positionSeconds, lastPlayedAt: at.toISOString() } as never, sources: [{ durationSeconds: long }], metadata: {} });
  const place = async () => Number((await db`select position_seconds from tracking_state where user_id = ${user} and media_id = ${part}`)[0]!.position_seconds);
  await db`update tracking_state set position_seconds = 300, duration_seconds = ${long} where user_id = ${user} and media_id = ${part}`;
  await back(1, 300, new Date(old));
  await act({ action: 'add', workId: show });
  await act({ action: 'tell', on: true });
  await play(long, 'ended');
  await db`delete from outbox_actions where user_id = ${user}`;
  const told = new Date();
  for (const _ of [1, 2]) { await back(2, 0, told); expect(await place()).toBe(300); }
  expect(await db`select 1 from sync_values where connection_id = ${account} and media_id = ${part} and conflict`).toHaveLength(0);
  // A new place from Jellyfin itself still counts.
  await back(2, 450, new Date(told.getTime() + 2 * 3600e3));
  expect(await place()).toBe(450);
});

run('only what is on can play in it, and a file that is gone makes way', async () => {
  await act({ action: 'add', workId: show });
  await expect(startPlayback(user, { mediaId: parts[2]!, mix: true, browser })).rejects.toMatchObject({ status: 409 });
  await play(500, 'stop');
  await getSql()`update availability set state = 'missing' where media_id = ${parts[0]!}`;
  try { expect(await mixOf(user)).toMatchObject({ at: 0, list: [{ item: { id: parts[1] } }, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}] }); }
  finally { await getSql()`update availability set state = 'available' where media_id = ${parts[0]!}`; }
});

run('another quality halfway tells Jellyfin nothing, and only the end does when asked for', async () => {
  const tell = async () => { heard.length = 0; for (const { kind, payload } of await queued()) if (kind === 'jellyfin.scrobble') await executeJellyfinScrobble(user, account, payload); await getSql()`delete from outbox_actions where user_id = ${user}`; return [...heard]; };
  await act({ action: 'add', workId: show });
  const { item } = (await mixOf(user)).list[0]!, session = await startPlayback(user, { mediaId: item.id, mix: true, browser });
  await progressPlayback(user, session.id, { event: 'start', positionSeconds: 0 });
  await getSql()`update playback_sessions set updated_at = now() - interval '2 hours' where id = ${session.id}`;
  await progressPlayback(user, session.id, { event: 'pause', positionSeconds: 600, playedSeconds: 600, durationSeconds: long });
  expect(await startPlayback(user, { mediaId: item.id, reconfigureSessionId: session.id, reconfigurePosition: 600, browser })).toMatchObject({ mix: true });
  expect((await queued()).length).toBeGreaterThan(0);
  expect(await tell()).toEqual([]);
  await act({ action: 'tell', on: true });
  await getSql()`update playback_sessions set state = 'stopped' where user_id = ${user}`;
  await play(long, 'ended', 600);
  expect(await tell()).toEqual([['start', 0], ['stop', long]]);
});

run('tuned in somewhere else during the credits it goes on as the same viewing and counts once', async () => {
  await act({ action: 'add', workId: show });
  const { item } = (await mixOf(user)).list[0]!, here = await startPlayback(user, { mediaId: item.id, mix: true, browser });
  await progressPlayback(user, here.id, { event: 'start', positionSeconds: 0 });
  await getSql()`update playback_sessions set updated_at = now() - interval '2 hours' where id = ${here.id}`;
  await progressPlayback(user, here.id, { event: 'pause', positionSeconds: long - 10, playedSeconds: long - 10, durationSeconds: long });
  const there = await startPlayback(user, { mediaId: item.id, mix: true, browser });
  expect(there).toMatchObject({ mix: true, startSeconds: long - 10 });
  expect((await mixOf(user)).list[0]!.item.id).toBe(item.id);
  await progressPlayback(user, there.id, { event: 'start', positionSeconds: long - 10 });
  await progressPlayback(user, there.id, { event: 'ended', positionSeconds: long, playedSeconds: long, durationSeconds: long });
  expect(await seen(item.id)).toHaveLength(1);
  expect((await mixOf(user)).list[0]!.item.id).toBe(parts[1]!);
});

run('who only has a library from someone else keeps what that still gives them', async () => {
  const db = getSql(), remote = id().replaceAll('-', '');
  await act({ action: 'add', workId: show });
  expect((await mixOf(user)).list[0]!.item.id).toBe(parts[0]!);
  const [{ generation }] = await db`update provider_connections set external_user_id = ${remote} where id = ${account} returning account_generation::text generation`;
  await db`insert into onboarding_provisioning(user_id, authority_instance_id, account_generation, folders, remote_id, state) values (${user}, ${jellyfin}, ${generation}, '[]', ${remote}, 'complete')`;
  await db`insert into sync_checkpoints(connection_id, kind, cursor, completed_at) values (${account}, 'jellyfin-seed', ${generation}, now())`;
  await db`update availability set state = 'available', verified_at = case when media_id = ${parts[0]!} then now() - interval '2 days' else now() end where user_id = ${user}`;
  await db`update users set access_defaults = '{"libraryOnly":true}' where id = ${user}`;
  try {
    const { list } = await mixOf(user);
    expect(list[0]!.item.id).toBe(parts[1]!);
    expect(list.some(({ item }) => item.id === parts[0])).toBe(false);
    expect(await startPlayback(user, { mediaId: parts[1]!, mix: true, browser })).toMatchObject({ mix: true });
  } finally {
    await db`update users set access_defaults = '{}' where id = ${user}`;
    await db`delete from onboarding_provisioning where user_id = ${user}`;
  }
});

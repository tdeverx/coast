import { afterAll, beforeAll, expect, test } from 'bun:test';
import { closeDb, getSql } from '../src/lib/server/db';
import { skip, visit, week } from '../src/lib/welcome/service.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const me = crypto.randomUUID(), other = crypto.randomUUID();
const show = crypto.randomUUID(), episodes = Array.from({ length: 3 }, () => crypto.randomUUID()), movie = crypto.randomUUID(), short = crypto.randomUUID();
const watch = (id: string, at: string, who = me) => getSql()`insert into tracking_events(user_id, media_id, action, source, rewatch, applied, occurred_at, occurred_at_known)
  values (${who}, ${id}, 'watch', 'coast', true, true, ${at}, true)`;
/** That many days ago, at noon where the server counts, which is in the same day whatever the time is now. */
const ago = (days: number, clock = 12) => { const now = new Date(Date.now() - 4 * 3600_000); return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - days, clock)).toISOString(); };

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql();
  await db`insert into users(id, username, settings) values (${me}, 'back-me', '{}'), (${other}, 'back-other', '{}')`;
  await db`insert into media(id, kind, title, runtime_minutes) values (${show}, 'show', 'The show', null), (${movie}, 'movie', 'The movie', 100), (${short}, 'movie', 'The short', 10)`;
  await db`insert into shows(media_id) values (${show})`;
  await db`insert into movies(media_id) values (${movie}), (${short})`;
  for (const [i, id] of episodes.entries()) {
    await db`insert into media(id, kind, title, runtime_minutes) values (${id}, 'episode', ${`Part ${i + 1}`}, 30)`;
    await db`insert into episodes(media_id, show_id, season_number, episode_number) values (${id}, ${show}, 1, ${i + 1})`;
  }
});
afterAll(async () => { if (process.env.COAST_DB_TEST === '1') await closeDb(); });

run('an absence starts after six hours away and stays until it is skipped', async () => {
  const db = getSql(), gone = (days: number) => db`update visits set seen_at = now() - make_interval(hours => ${days * 24 + 1}) where user_id = ${me}`;
  expect(await visit(me)).toBeNull();
  expect(await visit(me)).toBeNull();
  await db`update visits set seen_at = now() - interval '5 hours 50 minutes' where user_id = ${me}`;
  expect(await visit(me)).toBeNull();
  await db`update visits set seen_at = now() - interval '6 hours' where user_id = ${me}`;
  const night = await visit(me);
  expect(Date.parse(night!.to) - Date.parse(night!.from)).toBeCloseTo(6 * 3600_000, -4);
  await skip(me);
  expect(await visit(me)).toBeNull();
  await gone(3);
  const away = await visit(me);
  expect(Date.parse(away!.to) - Date.parse(away!.from)).toBeCloseTo(73 * 3600_000, -4);
  expect(await visit(me)).toEqual(away);
  expect(away!.left).toBe(away!.from);
  // Away again before it was skipped: it still begins where the first one did, and says when the last one did.
  await gone(2);
  const longer = await visit(me);
  expect(longer!.from).toBe(away!.from);
  expect(Date.parse(longer!.to)).toBeGreaterThan(Date.parse(away!.to));
  expect(Date.parse(longer!.to) - Date.parse(longer!.left)).toBeCloseTo(49 * 3600_000, -4);
  await skip(me);
  expect(await visit(me)).toBeNull();
});

run('a week has seven days, each with how long and what most of it went to', async () => {
  await watch(episodes[0]!, ago(1)); await watch(episodes[1]!, ago(1, 13)); await watch(short, ago(1, 14));
  await watch(movie, ago(3));
  await watch(movie, ago(9));
  await watch(movie, ago(2), other);
  const { days, titles } = await week(me);
  expect(days).toHaveLength(7);
  expect(days.map(({ minutes }) => minutes)).toEqual([0, 0, 0, 100, 0, 70, 0]);
  expect(days[5]!.title).toBe(show);
  expect(titles[show]?.title).toBe('The show');
  expect(days[0]!.title).toBeUndefined();
});

run('what was ticked off all at once was not watched', async () => {
  const minute = ago(4);
  for (const id of episodes) await watch(id, minute);
  expect((await week(me)).days[2]!.minutes).toBe(0);
});

run('a movie that runs on past the end of a day counts once', async () => {
  const db = getSql(), night = crypto.randomUUID(), late = crypto.randomUUID(), connection = crypto.randomUUID(), viewing = crypto.randomUUID();
  await db`insert into users(id, username, settings) values (${night}, 'back-night', '{}')`;
  await db`insert into media(id, kind, title, runtime_minutes) values (${late}, 'movie', 'The late one', 120)`;
  await db`insert into movies(media_id) values (${late})`;
  const [server] = await db`insert into provider_instances(provider, name, base_url) values ('jellyfin', 'back', ${`https://${connection}.test`}) returning id`;
  await db`insert into provider_connections(id, user_id, instance_id, external_user_id) values (${connection}, ${night}, ${server!.id}, 'night')`;
  const [item] = await db`insert into provider_items(instance_id, external_id, media_id, kind) values (${server!.id}, 'late', ${late}, 'movie') returning id`;
  // Begun at three, when it still is the evening before, and over at five.
  await db`insert into playback_sessions(id, user_id, media_id, connection_id, provider_item_id, source_id, delivery, stream_path, expires_at, played_seconds, created_at)
    values (${viewing}, ${night}, ${late}, ${connection}, ${item!.id}, 'source', 'direct', '/', now(), 7200, ${ago(1, 3)})`;
  await db`insert into tracking_events(user_id, media_id, action, source, source_event_id, rewatch, applied, occurred_at, occurred_at_known)
    values (${night}, ${late}, 'watch', 'playback', ${`playback:${viewing}`}, true, true, ${ago(1, 5)}, true)`;
  expect((await week(night)).days.map(({ minutes }) => minutes)).toEqual([0, 0, 0, 0, 120, 0, 0]);
});

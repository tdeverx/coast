import { beforeAll, expect, test } from 'bun:test';
import { sql } from 'drizzle-orm';
import { getDb, getSql } from '../src/lib/server/db';
import { currentPlace, reachedPlace, wordPlaces } from '../src/lib/social/word-place.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const author = crypto.randomUUID(), reader = crypto.randomUUID(), other = crypto.randomUUID();

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql();
  await db`insert into users(id, username, password_hash) values
    (${author}, 'page-author', 'fixture'), (${reader}, 'page-reader', 'fixture'), (${other}, 'page-other', 'fixture')`;
  await db`insert into friendships(user_a, user_b, requested_by, state)
    values (least(${author}::uuid, ${reader}::uuid), greatest(${author}::uuid, ${reader}::uuid), ${author}, 'accepted')`;
});

run('the author and current friends still need both Social permissions and the shared sections', async () => {
  const db = getSql();
  const visible = async (id: string | null = reader, kind = 'comment') => {
    const [row] = await db`select social_word_visible(${author}, ${id}, ${kind}, 'screen') as allowed`;
    return row.allowed;
  };
  const share = async (settings: object) => {
    await db`update users set settings = ${settings}::jsonb where id = ${author}`;
  };
  expect(await visible()).toBe(true);
  await share({ social: { audience: 'private', sections: { activity: 'public' } } });
  expect([await visible(), await visible(reader, 'review'), await visible(author)]).toEqual([false, false, true]);
  await share({ social: { audience: 'public', sections: { progress: 'private' } } });
  expect([await visible(), await visible(reader, 'review')]).toEqual([false, true]);
  await share({ social: { audience: 'public', sections: { ratings: 'private' } } });
  expect([await visible(), await visible(reader, 'review')]).toEqual([true, false]);
  await share({ social: { categories: { screen: 'private' } } });
  expect([await visible(), await visible(reader, 'review')]).toEqual([false, false]);
  await share({ social: { audience: 'public' } });
  await db`update users set role = 'admin' where id = ${other}`;
  expect([await visible(null), await visible(other), await visible(other, 'review')]).toEqual([false, false, false]);
  await db`insert into home_profiles(owner_id, member_id) values (${other}, ${author})`;
  expect([await visible(other), await visible()]).toEqual([false, true]);
  await db`update users set password_hash = null where id = ${author}`;
  expect([await visible(), await visible(author)]).toEqual([false, false]);
  await db`update users set password_hash = 'fixture' where id = ${author}`;
  for (const id of [author, reader]) {
    await db`update users set disabled = true where id = ${id}`;
    expect(await visible()).toBe(false);
    await db`update users set disabled = false, access_defaults = '{"social":false}' where id = ${id}`;
    expect(await visible()).toBe(false);
    await db`update users set access_defaults = '{}', settings = '{"features":{"social":false}}' where id = ${id}`;
    expect(await visible()).toBe(false);
    await db`update users set settings = '{"social":{"audience":"public"}}' where id = ${id}`;
  }
  for (const state of ['pending', 'declined', 'cancelled', 'removed']) {
    await db`update friendships set state = ${state} where requested_by = ${author}`;
    expect([await visible(), await visible(reader, 'review'), await visible(reader, 'reaction')]).toEqual([false, false, false]);
  }
});

async function position(work: string, at: number | null | 'review', part: string | null = null, said = '2020-01-01') {
  const db = getDb();
  const titles = sql`select id, kind from works where id = ${work}`;
  const [{ kind }] = await db.execute<{ kind: string }>(titles);
  const read = (places: ReturnType<typeof wordPlaces>) => db.execute(sql`
    with ${places}
    select ${reachedPlace(sql`w`)} as reached, here.place_id as part, here.at, here.finished
    from (values (${work}::uuid, ${part}::uuid, ${at === 'review' ? null : at}::int, ${at === null}::boolean,
      ${at === 'review' ? 'review' : 'comment'}::text, ${kind}::text, ${said}::timestamp))
      w(work_id, place_id, at, finished, kind, medium, said_at)
    left join lateral (${currentPlace(sql`w.work_id`)}) here on true`);
  const [row] = await read(wordPlaces(reader, titles));
  const [single] = await read(wordPlaces(reader, { workId: work, kind }));
  expect(single).toEqual(row);
  return row;
}

run('an episode has its own clock, including when episodes are watched out of order or watched again', async () => {
  const db = getSql();
  const show = crypto.randomUUID(), first = crypto.randomUUID(), next = crypto.randomUUID();
  await db`insert into media(id, kind, title) values
    (${show}, 'show', 'A series'), (${first}, 'episode', 'One'), (${next}, 'episode', 'Two')`;
  await db`insert into shows(media_id) values (${show})`;
  await db`insert into episodes(media_id, show_id, season_number, episode_number) values
    (${first}, ${show}, 1, 1), (${next}, ${show}, 1, 2)`;
  await db`insert into tracking_state(user_id, media_id, position_seconds) values (${reader}, ${next}, 75.8)`;
  expect(await position(show, 75, next)).toMatchObject({ reached: true, at: 75, part: next });
  expect((await position(show, 76, next)).reached).toBe(false);
  expect((await position(show, 1, first)).reached).toBe(false);
  expect((await position(show, null, next)).reached).toBe(false);
  await db`update tracking_state set watched = true, last_watched_at = now() - interval '1 day' where media_id = ${next}`;
  expect((await position(show, null, next)).reached).toBe(true);
  expect((await position(show, null)).reached).toBe(false);
  expect((await position(show, 'review')).reached).toBe(false);
  await db`insert into rewatches(user_id, media_id, started_at) values (${reader}, ${show}, now())`;
  expect(await position(show, null, next)).toMatchObject({ reached: true, part: null, at: null });
  expect((await position(show, 1, first)).reached).toBe(false);
  await db`insert into tracking_events(user_id, media_id, action, position_seconds, occurred_at, applied) values
    (${reader}, ${first}, 'progress', 64, now() - interval '2 days', true),
    (${reader}, ${first}, 'progress', 120, now() - interval '1 day', false),
    (${reader}, ${first}, 'progress', 12, now(), true)`;
  await db`insert into tracking_state(user_id, media_id, position_seconds) values (${reader}, ${first}, 12)`;
  expect(await position(show, 64, first)).toMatchObject({ reached: true, part: first, at: 12 });
  expect((await position(show, 65, first)).reached).toBe(false);
});

run('the end of a show opens only for whoever has seen what was out when it was said', async () => {
  const db = getSql();
  const show = crypto.randomUUID(), first = crypto.randomUUID(), next = crypto.randomUUID();
  await db`insert into media(id, kind, title, release_date) values
    (${show}, 'show', 'It came back', '2021-01-01'), (${first}, 'episode', 'One', '2021-01-01'), (${next}, 'episode', 'Two', '2023-03-01')`;
  await db`insert into shows(media_id) values (${show})`;
  await db`insert into episodes(media_id, show_id, season_number, episode_number) values (${first}, ${show}, 1, 1)`;
  const reached = async (said: string) => [(await position(show, null, null, said)).reached, (await position(show, 'review', null, said)).reached];
  expect(await reached('2021-02-01')).toEqual([false, false]);
  await db`insert into tracking_state(user_id, media_id, watched, play_count, last_watched_at) values
    (${reader}, ${show}, true, 1, '2021-01-02'), (${reader}, ${first}, true, 1, '2021-01-02')`;
  expect(await reached('2023-04-01')).toEqual([true, true]);
  // A second season arrives. Its plays stay on the show, but it is no longer finished.
  await db`insert into episodes(media_id, show_id, season_number, episode_number) values (${next}, ${show}, 2, 1)`;
  await db`update tracking_state set watched = false where media_id = ${show}`;
  expect(await reached('2021-02-01')).toEqual([true, true]);
  expect(await reached('2023-03-01T20:00:00')).toEqual([false, false]);
  await db`update media set release_date = null where id = ${next}`;
  expect(await reached('2021-02-01')).toEqual([false, false]);
  await db`insert into tracking_state(user_id, media_id, watched, play_count) values (${reader}, ${next}, true, 1)`;
  expect(await reached('2023-04-01')).toEqual([true, true]);
});

run('seconds in a recording never unlock pages or a different recording', async () => {
  const db = getSql();
  const book = crypto.randomUUID(), audio = crypto.randomUUID(), source = crypto.randomUUID();
  await db`insert into works(id, category, kind) values (${book}, 'book', 'book')`;
  await db`insert into reading_works(id, provider, external_id, kind, title, source_url)
    values (${book}, 'openlibrary', 'OL1W', 'book', 'A novel', 'https://example.invalid')`;
  await db`insert into provider_instances(id, provider, name, base_url) values (${source}, 'jellyfin', 'Source', 'https://example.invalid')`;
  await db`insert into audiobooks(id, instance_id, key, title, seconds, work_id) values (${audio}, ${source}, 'test', 'A recording', 500, ${book})`;
  await db`insert into reading_progress(user_id, work_id, state, page) values (${reader}, ${book}, 'reading', 8)`;
  await db`insert into audiobook_progress(user_id, audiobook_id, seconds) values (${reader}, ${audio}, 130)`;
  expect((await position(book, 8)).reached).toBe(true);
  expect((await position(book, 9)).reached).toBe(false);
  expect((await position(book, 130, audio)).reached).toBe(true);
  expect((await position(book, 1, crypto.randomUUID())).reached).toBe(false);
  await db`update audiobook_progress set seconds = 3 where audiobook_id = ${audio}`;
  expect((await position(book, 130, audio)).reached).toBe(true);
  expect((await position(book, 131, audio)).reached).toBe(false);
  await db`update audiobook_progress set seconds = 500, finished_at = now() where audiobook_id = ${audio}`;
  await db`update audiobook_progress set seconds = 23, finished_at = null, updated_at = now() where audiobook_id = ${audio}`;
  expect(await position(book, null, audio)).toMatchObject({ reached: true, at: 23, part: audio });
  await db`insert into reading_history(user_id, work_id, state, page) values (${reader}, ${book}, 'reading', 15)`;
  expect((await position(book, 15)).reached).toBe(true);
  expect((await position(book, 16)).reached).toBe(false);
});

run('games count played minutes, and a whole album needs every track', async () => {
  const db = getSql();
  const game = crypto.randomUUID(), play = crypto.randomUUID();
  await db`insert into games(id, title) values (${game}, 'A game')`;
  await db`insert into game_playthroughs(id, user_id, game_id, status) values (${play}, ${reader}, ${game}, 'in-progress')`;
  await db`insert into game_sessions(id, playthrough_id, minutes_played, played_at, note)
    values (gen_random_uuid(), ${play}, 45, now(), 'Private note'), (gen_random_uuid(), ${play}, 15, now(), null)`;
  expect(await position(game, 60)).toMatchObject({ reached: true, at: 60 });
  expect((await position(game, 61)).reached).toBe(false);
  const album = crypto.randomUUID(), first = crypto.randomUUID(), second = crypto.randomUUID();
  await db`insert into works(id, category, kind) values
    (${album}, 'music', 'album'), (${first}, 'music', 'track'), (${second}, 'music', 'track')`;
  await db`insert into music_works(id, title, kind) values
    (${album}, 'An album', 'album'), (${first}, 'First', 'track'), (${second}, 'Second', 'track')`;
  await db`insert into media_relationships(parent_id, child_id, kind, position)
    values (${album}, ${first}, 'contains', 1), (${album}, ${second}, 'contains', 2)`;
  await db`insert into music_progress(user_id, track_id, play_count) values (${reader}, ${first}, 1)`;
  expect((await position(album, null, first)).reached).toBe(true);
  expect((await position(album, null)).reached).toBe(false);
  expect((await position(album, 'review')).reached).toBe(false);
  await db`insert into music_progress(user_id, track_id, play_count) values (${reader}, ${second}, 1)`;
  expect((await position(album, null)).reached).toBe(true);
  const last = crypto.randomUUID();
  await db`insert into works(id, category, kind) values (${last}, 'music', 'track')`;
  await db`insert into music_works(id, title, kind) values (${last}, 'Single', 'track')`;
  await db`insert into music_progress(user_id, track_id, position_seconds) values (${reader}, ${last}, 72)`;
  await db`update music_progress set position_seconds = 4 where track_id = ${last}`;
  expect(await position(last, 72)).toMatchObject({ reached: true, at: 4 });
  expect((await position(last, 73)).reached).toBe(false);
  const source = crypto.randomUUID(), release = crypto.randomUUID();
  await db`insert into provider_instances(id, provider, name, base_url)
    values (${source}, 'jellyfin', 'Recordings', 'https://example.invalid')`;
  await db`insert into work_editions(id, work_id, instance_id, external_id, metadata) values
    (${release}, ${album}, ${source}, 'selected', '{}'),
    (gen_random_uuid(), ${first}, ${source}, 'track-one', '{"albumExternalId":"selected","position":1}'),
    (gen_random_uuid(), ${last}, ${source}, 'track-three', '{"albumExternalId":"selected","position":2}')`;
  await db`update music_works set selected_edition_id = ${release} where id = ${album}`;
  expect((await position(album, null)).reached).toBe(false);
  expect((await position(album, 72, last)).reached).toBe(true);
  expect((await position(album, 1, second)).reached).toBe(false);
  await db`update music_progress set play_count = 1, position_seconds = 0 where track_id = ${last}`;
  expect((await position(album, null)).reached).toBe(true);
});

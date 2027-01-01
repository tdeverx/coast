// You and a friend from both sides, against a real database: what is shared, what stays hidden, and that nothing private shows through a number.
import { beforeAll, expect, test } from 'bun:test';
import { sql } from 'drizzle-orm';
import { rate } from '../src/lib/core/ratings/service.server';
import { alike } from '../src/lib/profile/alike.server';
import { getDb, getSql } from '../src/lib/server/db';
import { publishedScoreRevisionSql, refreshTasteCaches } from '../src/lib/social/taste-cache.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const [me, friend, out] = Array.from({ length: 3 }, () => crypto.randomUUID()) as [string, string, string];
const many = (n: number) => Array.from({ length: n }, () => crypto.randomUUID());
const westerns = many(8), dramas = many(8), newWestern = crypto.randomUUID(), newDrama = crypto.randomUUID();
const read = (who = me, name = 'alike-friend') => alike(who, name);
const shares = (social: object) => getSql()`update users set settings = jsonb_set(settings, '{social}', ${social}::jsonb) where id = ${friend}`;
const ids = (all: { item: { id: string } }[]) => all.map(({ item }) => item.id);

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql();
  for (const [id, name] of [[me, 'me'], [friend, 'friend'], [out, 'out']]) await db`insert into users(id, username, settings) values (${id!}, ${`alike-${name}`}, '{}'::jsonb)`;
  await db`insert into friendships(user_a, user_b, requested_by, state) values (least(${me}::uuid, ${friend}::uuid), greatest(${me}::uuid, ${friend}::uuid), ${me}, 'accepted')`;
  for (const [all, genre] of [[[...westerns, newWestern], 'Western'], [[...dramas, newDrama], 'Drama']] as const) for (const [i, id] of all.entries()) {
    await db`insert into media(id, kind, title, genres, release_date) values (${id}, 'movie', ${`${genre} ${i}`}, ${`{${genre}}`}::text[], '2020-01-01')`;
    await db`insert into movies(media_id) values (${id})`;
  }
  for (const id of westerns) await rate(friend, { mediaId: id, value: 5 });
  for (const id of dramas) await rate(friend, { mediaId: id, value: 1 });
  await rate(me, { mediaId: westerns[0]!, value: 5 }); await rate(me, { mediaId: westerns[1]!, value: 4.5 }); await rate(me, { mediaId: dramas[0]!, value: 5 }); await rate(me, { mediaId: dramas[1]!, value: 4 });
});

run('the same stars lead, worlds apart end it, and each theme has what both of you gave it', async () => {
  const all = await read();
  expect(all).toMatchObject({ friend: { id: friend, name: 'alike-friend' }, shared: 4 });
  expect(all.apart.map(({ apart, titles }) => [apart, ids(titles)])).toEqual([[0, [westerns[0]!]], [0.5, [westerns[1]!]], [3, [dramas[1]!]], [3.5, [dramas[0]!]]]);
  expect(all.themes.map(({ name, you, them }) => [name, you, them])).toEqual([['Western', 4.75, 5], ['Drama', 4.5, 1]]);
});

run('a review waits until the reader finished the title, and its stars do not', async () => {
  const db = getSql(), first = async () => (await read()).apart[0]!.titles[0]!;
  for (const [who, body] of [[friend, 'Theirs'], [me, 'Mine']]) await db`insert into social_words(user_id, work_id, kind, body) values (${who!}, ${westerns[0]!}, 'review', ${body!})`;
  expect(await first()).toMatchObject({ them: 5, words: { you: 'Mine' } });
  expect(JSON.stringify(await read())).not.toContain('Theirs');
  await db`insert into tracking_state(user_id, media_id, watched, play_count, last_watched_at) values (${me}, ${westerns[0]!}, true, 1, now()) on conflict(user_id, media_id) do update set watched = true, play_count = 1, last_watched_at = now()`;
  expect((await first()).words).toEqual({ you: 'Mine', them: 'Theirs' });
});

run('only a friend may compare, and only what is shared', async () => {
  await expect(read(out)).rejects.toMatchObject({ status: 404 });
  await expect(read(me, 'alike-me')).rejects.toMatchObject({ status: 404 });
  await expect(read(me, 'nobody')).rejects.toMatchObject({ status: 404 });
  for (const social of [{ sections: { ratings: 'private' } }, { sections: { insights: 'private' } }, { categories: { screen: 'private' } }, { audience: 'private' }]) {
    await shares(social);
    const all = await read().catch(({ status }) => status);
    if (all === 404) continue;
    expect(all).toMatchObject({ shared: 0, apart: [], themes: [] });
    expect(all.tonight).toBeUndefined();
  }
  await shares({});
  expect((await read()).shared).toBe(4);
});

run('something for both is new to you, goes by who would like it least, and never knows more of them than they share', async () => {
  const db = getSql();
  await refreshTasteCaches();
  const [now] = await getDb().execute<{ revision: string }>(sql`select ${publishedScoreRevisionSql} as revision from users u where u.id=${me}::uuid`);
  for (const id of [newWestern, newDrama]) await db`insert into user_taste_scores(user_id, work_id, score, confidence, revision, breakdown) values (${me}, ${id}, 80, 100, ${now!.revision}, '{}'::jsonb) on conflict(user_id, work_id) do update set score = excluded.score, revision = excluded.revision`;
  const before = (await read()).tonight!;
  expect(before).toMatchObject({ item: { id: newWestern }, fresh: true });
  expect(before.them).toBeGreaterThan(50);
  // What they told Coast in private changes their own match, and nothing here.
  await db`insert into taste_statements(user_id, trait, name, how) values (${friend}, 'genre:western', 'Western', -2)`;
  expect((await read()).tonight).toEqual(before);
  // They have seen it, so it is not for both. Hidden, that is not known and not given away either.
  await db`insert into tracking_state(user_id, media_id, watched, play_count) values (${friend}, ${newWestern}, true, 1)`;
  expect((await read()).tonight?.item.id).not.toBe(newWestern);
  await shares({ sections: { activity: 'private' } });
  expect((await read()).tonight).toMatchObject({ item: { id: newWestern }, fresh: false });
  await shares({});
});

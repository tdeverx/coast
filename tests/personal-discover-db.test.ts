import { afterAll, beforeAll, expect, test } from 'bun:test';
import { eq } from 'drizzle-orm';
import { closeDb, getDb, getSql } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { getConfig } from '../src/lib/server/config';
import { dynamicFeed } from '../src/lib/recommendations/feed.server';
import { genericFeed, genericRecommendationRows } from '../src/lib/recommendations/generic.server';
import { recommendationRows } from '../src/lib/recommendations/query.server';
import { yourRows } from '../src/lib/recommendations/your-rows.server';
import type { RowPlan } from '../src/lib/recommendations/your-rows';
import { publishedScoreRevisionSql } from '../src/lib/social/taste-cache.server';
import { sql } from 'drizzle-orm';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip;
const me = crypto.randomUUID(), other = crypto.randomUUID(), many = <T>(count: number, of: (i: number) => T) => Array.from({ length: count }, (_, i) => of(i));
const address = (query: Record<string, string>) => new URL(`http://coast/?${new URLSearchParams(query)}`);
const games = many(40, () => crypto.randomUUID()), played = games.slice(0, 30), fits = crypto.randomUUID(), steamOnly = crypto.randomUUID();
const dramas = many(30, () => crypto.randomUUID()), westerns = many(30, () => crypto.randomUUID());
const ids = (items: readonly { id: string }[]) => items.map((item) => ('workId' in item && item.workId ? String(item.workId) : item.id));
const personal = (is: boolean) => getDb().update(s.users).set({ settings: { features: { personalisation: is } } }).where(eq(s.users.id, me));

beforeAll(async () => {
  if (!on) return;
  const db = getDb(), value = { ...await getConfig(), experimentalGaming: true, experimentalMusic: true };
  await db.insert(s.systemSettings).values({ key: 'coast', value }).onConflictDoUpdate({ target: s.systemSettings.key, set: { value } });
  await db.insert(s.users).values([me, other].map((id) => ({ id, username: `discover-${id}` })));
  await db.insert(s.games).values([...games, fits, steamOnly].map((id, i) => ({ id, title: `Game ${i}`, genres: ['Puzzle'], posterPath: '/a.webp', releaseDate: '2020-01-01' })));
  await db.insert(s.gamePlaythroughs).values(played.map((gameId) => ({ userId: me, gameId, status: 'completed' as const, completedAt: new Date('2024-01-01'), createdAt: new Date('2024-01-01'), updatedAt: new Date('2024-01-01') })));
  await db.insert(s.media).values([...dramas.map((id, i) => ({ id, kind: 'movie' as const, title: `Drama ${i}`, genres: ['Drama'], releaseDate: '2020-01-01' })), ...westerns.map((id, i) => ({ id, kind: 'movie' as const, title: `Western ${i}`, genres: ['Western'], releaseDate: '2020-01-01' }))]);
});
afterAll(async () => { if (on) await closeDb(); });
/** What Coast worked out for someone, as the nightly task writes it. */
async function scored(rows: { id: string; score: number }[]) {
  const [now] = await getDb().execute<{ revision: string }>(sql`select ${publishedScoreRevisionSql} as revision from users u where u.id=${me}::uuid`);
  for (const { id, score } of rows) await getSql()`insert into user_taste_scores(user_id,work_id,score,confidence,revision,breakdown) values(${me},${id},${score},100,${now!.revision},'{}'::jsonb)
    on conflict(user_id,work_id) do update set score=excluded.score,revision=excluded.revision`;
}

run('someone who watches much still has the games they played in the plan, and is picked games for', async () => {
  const movies = many(320, () => crypto.randomUUID()), db = getDb();
  await db.insert(s.media).values(movies.map((id, i) => ({ id, kind: 'movie' as const, title: `Seen ${i}`, genres: ['Comedy'], releaseDate: '2019-01-01' })));
  await db.insert(s.trackingState).values(movies.map((mediaId) => ({ userId: me, mediaId, watched: true, lastWatchedAt: new Date('2026-06-01') })));
  const plan = await yourRows(me, 'plan', address({}), new AbortController().signal) as RowPlan;
  expect(plan.media.find(({ medium }) => medium === 'game')).toMatchObject({ much: 30 });
  expect(plan.picks).toEqual(['movie', 'game']);
  expect((await yourRows(other, 'plan', address({}), new AbortController().signal) as RowPlan).picks).toEqual([]);
  const { rows } = await dynamicFeed(me, address({ seed: 'a' }));
  expect(new Set(rows.map(({ category }) => category))).toEqual(new Set(['screen', 'game']));
});
run('what Steam says someone played is not new to them', async () => {
  const db = getDb(), [instance] = await db.insert(s.providerInstances).values({ provider: 'steam', name: 'Steam', baseUrl: 'https://steam.invalid', credentials: 'x' }).returning();
  const before = ids((await recommendationRows(me, 'recommendations', address({ category: 'game', kind: 'game', available: 'false' }))).items);
  expect(before).toContain(steamOnly); expect(before).toContain(fits);
  const [connection] = await db.insert(s.providerConnections).values({ userId: me, instanceId: instance!.id, externalUserId: '1', status: 'disconnected' }).returning({ id: s.providerConnections.id });
  const [account] = await getSql()`select sync_account_id as id from provider_connections where id=${connection!.id}`;
  await getSql()`insert into game_account_state(account_id,app_id,game_id,minutes_played) values(${account.id},'1',${steamOnly},5)`;
  const after = ids((await recommendationRows(me, 'recommendations', address({ category: 'game', kind: 'game', available: 'false' }))).items);
  expect(after).not.toContain(steamOnly); expect(after).toContain(fits);
});
run('a row that is the same for everyone leans to who looks, and leaves nothing out', async () => {
  await scored(dramas.slice(0, 15).map((id) => ({ id, score: 90 })).concat(dramas.slice(15, 25).map((id) => ({ id, score: 20 }))));
  await getDb().insert(s.trackingState).values({ userId: me, mediaId: dramas[0]!, watched: true });
  const row = async (query: Record<string, string>, who: string = me) => ids((await genericRecommendationRows(who, 'row', address({ category: 'screen', kind: 'movie', genre: 'Drama', ...query }))).items);
  const place = (all: string[], of: string[]) => of.reduce((sum, id) => sum + all.indexOf(id), 0) / of.length;
  let better = 0, worse = 0;
  for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
    const all = await row({ seed, leans: 'true' });
    expect(new Set(all)).toEqual(new Set(dramas)); expect(all.at(-1)).toBe(dramas[0]!);
    better += place(all, dramas.slice(1, 15)); worse += place(all, dramas.slice(15, 25));
    expect(await row({ seed, leans: 'true' }, other)).toEqual(await row({ seed }));
  }
  expect(better).toBeLessThan(worse);
  await personal(false);
  expect(await row({ seed: 'a', leans: 'true' })).toEqual(await row({ seed: 'a' }, other));
  await personal(true);
});
run('a genre that fits someone comes sooner, and one they turned down is not there', async () => {
  await scored([...dramas.map((id) => ({ id, score: 95 })), ...westerns.map((id) => ({ id, score: 5 }))]);
  const first = async (query: Record<string, string>) => { let drama = 0; for (const seed of many(40, (i) => `s${i}`)) { const names = (await genericFeed(me, address({ category: 'screen', seed, ...query }))).rows.flatMap((one) => (one.surface === 'genre' ? [one.genre] : [])); if (names.indexOf('Drama') < names.indexOf('Western')) drama += 1; } return drama; };
  const leaning = await first({ leans: 'true' });
  expect(leaning).toBeGreaterThan(await first({})); expect(leaning).toBeGreaterThan(28);
  await getSql()`insert into taste_statements(user_id,trait,name,how) values(${me},'genre:western','Western',-2)`;
  const genres = async (query: Record<string, string>) => (await genericFeed(me, address({ category: 'screen', seed: 'a', ...query }))).rows.flatMap((one) => (one.surface === 'genre' ? [one.genre] : []));
  expect(await genres({ leans: 'true' })).not.toContain('Western'); expect(await genres({})).toContain('Western');
});

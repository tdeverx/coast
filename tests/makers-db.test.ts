import { afterAll, beforeAll, expect, test } from 'bun:test';
import { closeDb, getDb, getSql } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { makerData } from '../src/lib/catalogue/makers.server';
import type { MakerAnswer, MakerTitles } from '../src/lib/media/makers';
import type { TonightAnswer } from '../src/lib/recommendations/your-rows';

// No TMDB is connected here, so this is what a page says when only the library is known.
const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const me = crypto.randomUUID(), other = crypto.randomUUID(), instance = crypto.randomUUID(), connection = crypto.randomUUID();
const ask = <Answer>(path: string[], query: Record<string, string>, user = me) => makerData(user, path, new URL(`http://coast/?${new URLSearchParams(query)}`), new AbortController().signal) as Promise<Answer>;
async function add(kind: 'movie' | 'show' | 'episode' | 'season', title: string, year: number, raw?: Record<string, unknown>, here = true, provider = 'tmdb') {
  const id = crypto.randomUUID(), db = getDb();
  await db.insert(s.media).values({ id, kind, title, year, releaseDate: `${year}-01-01` });
  if (raw) await getSql()`insert into metadata_snapshots(media_id,provider,raw) values(${id},${provider},${JSON.stringify(raw)}::text::jsonb)`;
  if (!here) return id;
  const [item] = await db.insert(s.providerItems).values({ instanceId: instance, mediaId: id, externalId: id, kind }).returning({ id: s.providerItems.id });
  await db.insert(s.availability).values({ userId: me, connectionId: connection, providerItemId: item!.id, mediaId: id });
  return id;
}
const by = (names: string[], score?: number) => ({ facts: { studios: names.map((name, i) => ({ id: String(i + 1), name })), networks: names.map((name, i) => ({ id: String(i + 1), name })), ...(score ? { audience: { score, votes: 200 } } : {}) } });

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getDb();
  await db.insert(s.users).values([me, other].map((id, i) => ({ id, username: `makers-${i}-${id}` })));
  await db.insert(s.providerInstances).values({ id: instance, provider: 'jellyfin', name: 'Home', baseUrl: 'http://home', credentials: 'x' });
  await db.insert(s.providerConnections).values({ id: connection, userId: me, instanceId: instance, externalUserId: 'x', status: 'connected' });
  await add('movie', 'Newest', 2024, by(['Lantern'], 6)); await add('movie', 'Best', 1999, by(['Second', 'Lantern'], 9)); await add('movie', 'Unrated', 1994, by(['Lantern']));
  await add('movie', 'Not here', 2025, by(['Lantern']), false); await add('show', 'A show of theirs', 2025, by(['Lantern']));
});
afterAll(async () => { if (process.env.COAST_DB_TEST === '1') await closeDb(); });

run('a studio has the movies you can play, also when it is not the first one named', async () => {
  const page = await ask<MakerAnswer>(['studios'], { name: 'Lantern' });
  expect(page).toMatchObject({ name: 'Lantern', kind: 'studios', here: 3, total: undefined, links: [] });
  expect(page.newest.map(({ title }) => title)).toEqual(['Newest', 'Best', 'Unrated']);
  expect(page.best.map(({ title }) => title)).toEqual(['Best', 'Newest']);
  expect(page.decades.map(({ from, items }) => [from, items.map(({ title }) => title)])).toEqual([[2020, ['Newest']], [1990, ['Best', 'Unrated']]]);
});
run('everything of it goes page by page and says when it ends', async () => {
  for (let i = 0; i < 30; i++) await add('movie', `Long ${i}`, 1980, by(['Longlist']));
  const page = (at: number, which = 'all') => ask<MakerTitles>(['studios', 'titles'], { name: 'Longlist', which, page: String(at) });
  const first = await page(1), last = await page(2);
  expect([first.items.length, first.pages, first.total, last.items.length]).toEqual([24, 2, 30, 6]);
  expect(new Set([...first.items, ...last.items].map(({ id }) => id)).size).toBe(30);
  expect((await page(9)).page).toBe(2); expect(await page(1, 'away')).toMatchObject({ items: [], total: 0 });
});
run('nobody sees what only somebody else can play', async () => {
  await expect(ask(['studios'], { name: 'Lantern' }, other)).rejects.toMatchObject({ status: 404 });
  expect((await ask<MakerTitles>(['studios', 'titles'], { name: 'Lantern' }, other)).items).toEqual([]);
});
run('a network says what it shows between two moments, and nothing of another', async () => {
  const at = '2026-03-02T20:00:00.000Z';
  for (const network of ['Oak', 'Elm']) {
    const show = await add('show', `On ${network}`, 2020, by([network])), season = await add('season', 'Season 1', 2020, undefined, false), part = await add('episode', `Part of ${network}`, 2026, { firstAiredAt: at }, false, 'trakt'), db = getDb();
    await db.insert(s.shows).values({ mediaId: show }); await db.insert(s.seasons).values({ mediaId: season, showId: show, seasonNumber: 1 });
    await db.insert(s.episodes).values({ mediaId: part, showId: show, seasonId: season, seasonNumber: 1, episodeNumber: 1 });
  }
  const { airing } = await ask<TonightAnswer>(['networks', 'airing'], { name: 'Oak', from: at, to: '2026-03-03T20:00:00.000Z' });
  expect(airing.map(({ item }) => item.title)).toEqual(['Part of Oak']);
  await expect(ask(['studios', 'airing'], { name: 'Oak', from: at, to: at })).rejects.toMatchObject({ status: 404 });
});
run('a page that is not there, or a question that makes no sense, is refused', async () => {
  await expect(ask(['labels'], { name: 'Oak' })).rejects.toMatchObject({ status: 404 });
  await expect(ask(['studios'], { name: ' ' })).rejects.toThrow(); await expect(ask(['studios', 'titles'], { name: 'Lantern', page: '0' })).rejects.toThrow();
});

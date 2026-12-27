import { afterAll, beforeAll, expect, test } from 'bun:test';
import { eq } from 'drizzle-orm';
import { closeDb, getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { getConfig } from '../src/lib/server/config';
import { titlesOf, universeData, universesFor } from '../src/lib/server/queries/universes';
import { universeRound, universesSoon } from '../src/lib/universes/round.server';
import { WatchOrder } from '../src/lib/universes/watch-order';
import { answers, asked } from './fixtures/watch-order';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const [user, stranger, instance, connection, movie, show, season, episode] = Array.from({ length: 8 }, () => crypto.randomUUID()) as string[];
const service = new WatchOrder(answers);
const turn = async (universes: boolean) => { const value = { ...await getConfig(), universes }; await getDb().insert(s.systemSettings).values({ key: 'coast', value }).onConflictDoUpdate({ target: s.systemSettings.key, set: { value } }); universesSoon(); };
beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getDb();
  await db.insert(s.users).values([{ id: user!, username: 'viewer' }, { id: stranger!, username: 'stranger' }]);
  await db.insert(s.providerInstances).values({ id: instance!, provider: 'jellyfin', name: 'Home', baseUrl: 'http://media.example' });
  await db.insert(s.providerConnections).values({ id: connection!, userId: user!, instanceId: instance!, status: 'connected' });
  await db.insert(s.media).values([{ id: movie!, kind: 'movie', title: 'First Light' }, { id: show!, kind: 'show', title: 'Keepers' }, { id: season!, kind: 'season', title: 'Season 1' }, { id: episode!, kind: 'episode', title: 'One', releaseDate: '2012-01-01' }]);
  await db.insert(s.shows).values({ mediaId: show! });
  await db.insert(s.seasons).values({ mediaId: season!, showId: show!, seasonNumber: 1 });
  await db.insert(s.episodes).values({ mediaId: episode!, showId: show!, seasonId: season!, seasonNumber: 1, episodeNumber: 1 });
  await db.insert(s.externalIds).values([{ mediaId: movie!, provider: 'tmdb', externalId: '910001', mediaKind: 'movie' }, { mediaId: show!, provider: 'tmdb', externalId: '910002', mediaKind: 'show' }]);
  const items = await db.insert(s.providerItems).values([movie!, episode!].map((mediaId, at) => ({ instanceId: instance!, externalId: `item-${at}`, mediaId, kind: at ? 'episode' as const : 'movie' as const, snapshot: {} }))).returning();
  await db.insert(s.availability).values(items.map((item) => ({ userId: user!, connectionId: connection!, mediaId: item.mediaId!, providerItemId: item.id, state: 'available' as const, source: {} })));
  await db.insert(s.trackingState).values({ userId: user!, mediaId: movie!, watched: true, lastWatchedAt: new Date('2026-01-02T20:00:00Z') });
});
afterAll(async () => { if (process.env.COAST_DB_TEST === '1') await closeDb(); });

run('nobody is asked for universes until they are turned on', async () => {
  universesSoon();
  expect(await universeRound(service)).toBe(0);
  expect(asked).toEqual([]);
  expect(await universesFor(user!)).toEqual([]);
});
run('a round keeps every universe and title once, and the next asks for nothing', async () => {
  await turn(true);
  expect(await universeRound(service)).toBe(5);
  expect(asked).toHaveLength(8);
  universesSoon();
  expect(await universeRound(service)).toBe(0);
  expect(asked).toHaveLength(8);
});
run('titles nobody has get a page and a cover, so they can be asked for', async () => {
  const known = await getDb().select().from(s.externalIds).where(eq(s.externalIds.externalId, '910003'));
  expect(known).toHaveLength(1);
  const { titles } = await universeData(user!, 'harbour'), far = titles.find(({ key }) => key === 'far-shore')!;
  expect(far.item?.poster).toContain('far-shore.jpg');
  expect(far.have).toBe(false);
});
run('what someone has and has seen is their own', async () => {
  expect(await universesFor(user!)).toEqual([{ id: 'harbour', name: 'Harbour Collection', titles: 5, have: 2, seen: 1, ids: [movie!, show!] }]);
  expect(await titlesOf(user!, 'harbour')).toEqual({ ids: [movie!, show!], total: 2 });
  expect((await titlesOf(user!, 'harbour', 1, 1)).ids).toEqual([show!]);
  expect(await universesFor(stranger!)).toEqual([]);
});
run('the page has the release order first, and seasons as themselves', async () => {
  const { orders, titles, strands } = await universeData(user!, 'harbour');
  expect(orders[0]!.id).toBe('release');
  expect(strands.find(({ id }) => id === 'far')?.hidden).toBe(true);
  const [first, one, two] = ['first-light', 'keepers#1', 'keepers#2'].map((key) => titles.find((title) => title.key === key)!);
  expect(first).toMatchObject({ out: '2011-01-01', have: true, seen: true, seenAt: '2026-01-02T20:00:00.000Z', minutes: 100 });
  expect(one).toMatchObject({ have: true, seen: false, minutes: 300 });
  expect(one!.item?.id).toBe(season!);
  expect(two).toMatchObject({ have: false, minutes: 400 });
  expect(two!.item?.id).toBe(show!);
});
run('a title that is kept out of the catalogue is not here either', async () => {
  await getDb().update(s.media).set({ catalogueExcluded: true }).where(eq(s.media.id, movie!));
  const { titles } = await universeData(user!, 'harbour');
  expect(titles.find(({ key }) => key === 'first-light')).toMatchObject({ item: null, have: false, seen: false });
  await getDb().update(s.media).set({ catalogueExcluded: false }).where(eq(s.media.id, movie!));
});
run('turned off, they are gone at once', async () => {
  await turn(false);
  expect(await universesFor(user!)).toEqual([]);
  await expect(universeData(user!, 'harbour')).rejects.toThrow('not found');
});

import { afterAll, beforeAll, expect, test } from 'bun:test';
import { eq } from 'drizzle-orm';
import { historyShelf } from '../src/lib/profile/history.server';
import { getConfig } from '../src/lib/server/config';
import { closeDb, getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { worksCards } from '../src/lib/server/queries/work-shelves.server';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip;
const me = crypto.randomUUID(), friend = crypto.randomUUID(), stranger = crypto.randomUUID(), names = { me: `me-${me}`, friend: `friend-${friend}`, stranger: `stranger-${stranger}` };
let film: string, series: string, album: string, book: string, game: string;
const work = async (category: string, kind: typeof s.works.$inferInsert['kind']) => { const id = crypto.randomUUID(); await getDb().insert(s.works).values({ id, category, kind }); return id; };
const watch = (mediaId: string, at: string, known = true, userId = me) => getDb().insert(s.trackingEvents).values({ userId, mediaId, action: 'watch', source: 'trakt', sourceEventId: `x:history:${crypto.randomUUID()}`, applied: true, occurredAt: new Date(at), occurredAtKnown: known });
const share = (settings: s.UserSettings) => getDb().update(s.users).set({ settings }).where(eq(s.users.id, me));

beforeAll(async () => {
  if (!on) return;
  const db = getDb(), value = { ...await getConfig(), experimentalMusic: true, experimentalBooks: true, experimentalGaming: true };
  await db.insert(s.systemSettings).values({ key: 'coast', value }).onConflictDoUpdate({ target: s.systemSettings.key, set: { value } });
  await db.insert(s.users).values([{ id: me, username: names.me }, { id: friend, username: names.friend }, { id: stranger, username: names.stranger }]);
  const [a, b] = [me, friend].sort();
  await db.insert(s.friendships).values({ userA: a!, userB: b!, requestedBy: me, state: 'accepted' });
  film = crypto.randomUUID(); series = crypto.randomUUID();
  await db.insert(s.media).values([{ id: film, kind: 'movie', title: 'Low Sun', year: 2020, genres: ['Drama'] }, { id: series, kind: 'show', title: 'Harbour', genres: ['drama', 'Crime'] }]);
  await db.insert(s.shows).values({ mediaId: series });
  const season = crypto.randomUUID(), parts = [1, 2, 3].map((episodeNumber) => ({ id: crypto.randomUUID(), episodeNumber }));
  await db.insert(s.media).values([{ id: season, kind: 'season', title: 'Season 2' }, ...parts.map(({ id, episodeNumber }) => ({ id, kind: 'episode' as const, title: `Part ${episodeNumber}` }))]);
  await db.insert(s.seasons).values({ mediaId: season, showId: series, seasonNumber: 2 });
  await db.insert(s.episodes).values(parts.map(({ id, episodeNumber }) => ({ mediaId: id, showId: series, seasonId: season, seasonNumber: 2, episodeNumber })));
  await watch(film, '2025-03-01T20:00:00Z'); await watch(film, '2025-05-01T20:00:00Z');
  // Three in one evening, the last after midnight in London and still the same day in New York.
  await watch(parts[0]!.id, '2025-04-02T21:00:00Z'); await watch(parts[1]!.id, '2025-04-02T22:00:00Z'); await watch(parts[2]!.id, '2025-04-02T23:30:00Z');
  await watch(parts[0]!.id, '2020-01-01T00:00:00Z', false);
  album = await work('music', 'album'); await db.insert(s.musicWorks).values({ id: album, kind: 'album', title: 'Slow Tides' });
  for (const position of [1, 2]) { const song = await work('music', 'track'); await db.insert(s.musicWorks).values({ id: song, kind: 'track', title: `Song ${position}` }); await db.insert(s.mediaRelationships).values({ parentId: album, childId: song, kind: 'contains', position }); await db.insert(s.musicListens).values({ userId: me, trackId: song, batchId: crypto.randomUUID(), occurredAt: new Date('2025-02-01T10:00:00Z') }); }
  book = await work('book', 'book'); await db.insert(s.readingWorks).values({ id: book, title: 'The Pier', kind: 'book', provider: 'openlibrary', externalId: 'OL1W', sourceUrl: 'https://openlibrary.org' });
  await db.insert(s.readingProgress).values({ userId: me, workId: book, state: 'completed', completedAt: new Date('2025-01-05T10:00:00Z') });
  game = await work('game', 'game'); await db.insert(s.games).values({ id: game, title: 'Tidal' });
  const [run] = await db.insert(s.gamePlaythroughs).values({ userId: me, gameId: game, status: 'in-progress' }).returning({ id: s.gamePlaythroughs.id });
  await db.insert(s.gameSessions).values([40, 50].map((minutesPlayed) => ({ id: crypto.randomUUID(), playthroughId: run!.id, minutesPlayed, playedAt: new Date('2025-01-02T10:00:00Z') })));
});
afterAll(async () => { if (on) await closeDb(); });
const seenBy = async (viewer: string, zone = 'UTC') => { const { works, past, ...all } = await historyShelf(viewer, names.me, zone); return { ...all, past: past.map(({ work, at, ...one }) => ({ name: works[work]!.name, day: at?.slice(0, 10), ...one })) }; };

run('everything there was, each title once a day and the last first', async () => {
  const { past, genres, mine } = await seenBy(me);
  expect(mine).toBe(true); expect(genres.map((name) => name.toLowerCase())).toEqual(['drama', 'crime']);
  expect(past).toEqual([
    { name: 'Low Sun', day: '2025-05-01', again: true },
    { name: 'Harbour', day: '2025-04-02', many: 3, season: 2, from: 1, to: 3 },
    { name: 'Low Sun', day: '2025-03-01' },
    { name: 'Slow Tides', day: '2025-02-01', many: 2 },
    { name: 'The Pier', day: '2025-01-05' },
    { name: 'Tidal', day: '2025-01-02', minutes: 90 },
    { name: 'Harbour', day: undefined, season: 2, from: 1, to: 1 },
  ]);
});
run('a day is as long as it is where someone looks', async () => {
  expect((await seenBy(me, 'Europe/London')).past.filter(({ name, day }) => name === 'Harbour' && day)).toEqual([{ name: 'Harbour', day: '2025-04-02', season: 2, from: 3, to: 3 }, { name: 'Harbour', day: '2025-04-02', many: 2, season: 2, from: 1, to: 2 }]);
  expect((await seenBy(me, 'America/New_York')).past.filter(({ name, day }) => name === 'Harbour' && day)).toHaveLength(1);
  expect((await seenBy(me, 'Nowhere/At all')).past).toHaveLength(7);
});
run('a friend sees the kinds that are shared, and nobody else sees any', async () => {
  const kinds = async () => [...new Set((await seenBy(friend)).past.map(({ name }) => name))].sort();
  expect(await kinds()).toEqual(['Harbour', 'Low Sun', 'Slow Tides', 'The Pier', 'Tidal']);
  expect((await seenBy(friend)).mine).toBe(false);
  await expect(seenBy(stranger)).rejects.toThrow();
  await share({ social: { categories: { music: 'private', game: 'private' } } } as s.UserSettings);
  expect(await kinds()).toEqual(['Harbour', 'Low Sun', 'The Pier']);
  // What someone reads is progress, and what they watch is activity.
  await share({ social: { sections: { activity: 'private' } } } as s.UserSettings);
  expect(await kinds()).toEqual(['The Pier']);
  await share({ social: { sections: { activity: 'private', progress: 'private' } } } as s.UserSettings);
  await expect(seenBy(friend)).rejects.toThrow();
  await share({ social: { audience: 'private' } } as s.UserSettings);
  await expect(seenBy(friend)).rejects.toThrow();
  // It is always there for whoever it is about.
  expect((await seenBy(me)).past).toHaveLength(7);
  await share({ features: { social: false } } as s.UserSettings);
  await expect(seenBy(friend)).rejects.toThrow(); expect((await seenBy(me)).past).toHaveLength(7);
  await share({});
});
run('the cards of a history are of every kind, and only of what is switched on', async () => {
  const ids = [film, series, album, book, game].join(',');
  expect((await worksCards(friend, ids)).items.map(({ title }) => title)).toEqual(['Low Sun', 'Harbour', 'Slow Tides', 'The Pier', 'Tidal']);
  await getDb().update(s.users).set({ settings: { features: { music: false, screen: false } } as s.UserSettings }).where(eq(s.users.id, friend));
  expect((await worksCards(friend, ids)).items.map(({ title }) => title)).toEqual(['The Pier', 'Tidal']);
  expect((await seenBy(friend)).past.map(({ name }) => name)).toEqual(['The Pier', 'Tidal']);
});

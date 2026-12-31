import { afterAll, beforeAll, expect, test } from 'bun:test';
import { closeDb, getDb } from '../src/lib/server/db';
import { getConfig } from '../src/lib/server/config';
import * as s from '../src/lib/server/db/schema';
import { whereabouts } from '../src/lib/server/queries/where.server';
import { workShelf } from '../src/lib/server/queries/work-shelves.server';
import { laterTitles, screenCards, shelfTitles } from '../src/lib/server/queries/screen-pages.server';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip;
const me = crypto.randomUUID(), other = crypto.randomUUID(), instance = crypto.randomUUID(), connection = crypto.randomUUID();
const day = (away: number) => new Date(Date.now() + away * 86400000).toISOString().slice(0, 10);
async function add(kind: 'movie' | 'show' | 'episode' | 'season', title: string, more: Partial<typeof s.media.$inferInsert> = {}, here = true) {
  const id = crypto.randomUUID(), db = getDb();
  await db.insert(s.media).values({ id, kind, title, ...more });
  if (!here) return id;
  const [item] = await db.insert(s.providerItems).values({ instanceId: instance, mediaId: id, externalId: id, kind }).returning({ id: s.providerItems.id });
  await db.insert(s.availability).values({ userId: me, connectionId: connection, providerItemId: item!.id, mediaId: id });
  return id;
}
async function show(title: string, minutes: number[], here = true, more: Partial<typeof s.media.$inferInsert> = {}, date?: string) {
  const id = await add('show', title, more, false), season = await add('season', 'Season 1', {}, false), db = getDb(), parts: string[] = [];
  await db.insert(s.shows).values({ mediaId: id }); await db.insert(s.seasons).values({ mediaId: season, showId: id, seasonNumber: 1 });
  for (const [i, runtimeMinutes] of minutes.entries()) { const part = await add('episode', `${title} ${i + 1}`, { runtimeMinutes, releaseDate: date }, here); await db.insert(s.episodes).values({ mediaId: part, showId: id, seasonId: season, seasonNumber: 1, episodeNumber: i + 1 }); parts.push(part); }
  return { id, parts };
}
beforeAll(async () => {
  if (!on) return;
  const db = getDb();
  await db.insert(s.users).values([me, other].map((id, i) => ({ id, username: `pages-${i}-${id}` })));
  await db.insert(s.providerInstances).values({ id: instance, provider: 'jellyfin', name: 'Home', baseUrl: 'http://home', credentials: 'x' });
  await db.insert(s.providerConnections).values({ id: connection, userId: me, instanceId: instance, externalUserId: 'x', status: 'connected' });
});
afterAll(async () => { if (on) await closeDb(); });

run('a shelf has what can be played, from A to Z, with what someone did with it', async () => {
  const dark = await add('movie', 'The Long Dark', { runtimeMinutes: 100, year: 2019, genres: ['Drama', 'Mystery'] }), low = await add('movie', 'Low Sun', { genres: ['drama'] }), early = await add('movie', 'Early', {}), db = getDb();
  await add('movie', 'Not here', {}, false);
  await db.insert(s.trackingState).values([{ userId: me, mediaId: low, watched: true, playCount: 1 }, { userId: me, mediaId: early, positionSeconds: 60 }, { userId: other, mediaId: dark, watched: true }]);
  await db.insert(s.ratings).values([{ userId: me, mediaId: low, value: 4.5 }, { userId: other, mediaId: dark, value: 1 }]);
  const { titles, genres } = await shelfTitles(me, 'movie');
  expect(genres.map((name) => name.toLowerCase())).toEqual(['drama', 'mystery']);
  expect(titles.map(({ id, seen, stars, minutes, genres }) => [id, seen, stars, minutes, genres])).toEqual([[early, 1, undefined, undefined, []], [dark, 0, undefined, 100, [0, 1]], [low, 2, 4.5, undefined, [0]]]);
  expect((await shelfTitles(other, 'movie')).titles).toEqual([]);
  expect((await screenCards(me, [low, dark].join(','))).items.map(({ id }) => id)).toEqual([low, dark]);
  expect(shelfTitles(me, 'episode')).rejects.toThrow(); expect(screenCards(me, 'x')).rejects.toThrow();
});
run('a show is as long as an episode of it, and seen once all of it is', async () => {
  const some = await show('Some', [20, 30]), all = await show('Whole', [50]), none = await show('None', [40]);
  await show('Away', [40], false);
  await getDb().insert(s.trackingState).values([some.parts[0]!, all.parts[0]!].map((mediaId) => ({ userId: me, mediaId, watched: true, playCount: 1 })));
  expect((await shelfTitles(me, 'show')).titles.map(({ id, minutes, seen }) => [id, minutes, seen])).toEqual([[none.id, 40, 0], [some.id, 25, 1], [all.id, 50, 2]]);
});
run('how far someone is says when they were last at it, what is left and what comes next', async () => {
  const who = crypto.randomUUID(), db = getDb(), connected = crypto.randomUUID(), at = new Date('2026-05-04T20:00:00Z');
  await db.insert(s.users).values({ id: who, username: `where-${who}` });
  await db.insert(s.providerConnections).values({ id: connected, userId: who, instanceId: instance, externalUserId: 'z', status: 'connected' });
  const film = await add('movie', 'Halfway', { runtimeMinutes: 100 }), run = await show('Running', [30, 40], true, {}, day(-30)), fresh = await show('Fresh', [30]);
  await db.insert(s.trackingState).values([{ userId: who, mediaId: film, positionSeconds: 2400, durationSeconds: 6000, lastWatchedAt: at }, { userId: who, mediaId: run.parts[0]!, watched: true, playCount: 1, lastWatchedAt: at }]);
  const movies = (await whereabouts(who, 'movie')).titles, shows = (await whereabouts(who, 'show')).titles;
  expect(movies.find(({ id }) => id === film)).toMatchObject({ left: 60 });
  expect(shows.find(({ id }) => id === run.id)?.last).toBeDefined();
  expect(shows.some(({ id }) => id === fresh.id)).toBe(false);
  expect(movies.find(({ id }) => id === film)?.at).toBe(film);
  expect(shows.find(({ id }) => id === run.id)?.at).toBe(run.parts[1]!);
  expect((await whereabouts(other, 'movie')).titles.map(({ last }) => last)).toEqual([undefined]);
  expect(whereabouts(who, 'music')).rejects.toThrow();
});
run('a shelf says what someone did with each title and which server it is on, and the Collection has what is not here', async () => {
  const db = getDb(), attic = crypto.randomUUID(), second = crypto.randomUUID(), who = crypto.randomUUID(), one = crypto.randomUUID();
  await db.insert(s.users).values({ id: who, username: `marks-${who}` });
  await db.insert(s.providerInstances).values({ id: attic, provider: 'jellyfin', name: 'Attic', baseUrl: 'http://attic', credentials: 'x' });
  await db.insert(s.providerConnections).values([{ id: one, userId: who, instanceId: instance, externalUserId: 'y', status: 'connected' }, { id: second, userId: who, instanceId: attic, externalUserId: 'y', status: 'connected' }]);
  const at = async (id: string, on: { instance: string; connection: string }[]) => { for (const { instance, connection } of on) { const [item] = await db.insert(s.providerItems).values({ instanceId: instance, mediaId: id, externalId: `${id}-${connection}`, kind: 'movie' }).returning({ id: s.providerItems.id }); await db.insert(s.availability).values({ userId: who, connectionId: connection, providerItemId: item!.id, mediaId: id }); } };
  const home = { instance, connection: one }, up = { instance: attic, connection: second };
  const both = await add('movie', 'Both', {}, false), top = await add('movie', 'Top', {}, false), away = await add('movie', 'Wanted', {}, false), left = await add('movie', 'Left', {}, false);
  await at(both, [home, up]); await at(top, [up]); await at(left, [home]);
  const [list] = await db.insert(s.lists).values({ userId: who, name: 'Mine' }).returning({ id: s.lists.id });
  await db.insert(s.listItems).values({ listId: list!.id, mediaId: top, position: 1 });
  await db.insert(s.trackingState).values([{ userId: who, mediaId: both, favourite: true, watchlist: true, paused: true, positionSeconds: 5 }, { userId: who, mediaId: left, dropped: true }, { userId: who, mediaId: away, watchlist: true }]);
  const all = await shelfTitles(who, 'movie');
  expect(all.servers?.map(({ name }) => name)).toEqual(['Attic', 'Home']);
  expect(all.titles.map(({ name, seen, rest, kept, on, here }) => [name, seen, rest, kept, on?.toSorted(), here])).toEqual([['Both', 1, 'paused', ['liked', 'later'], [0, 1], undefined], ['Left', 1, 'dropped', undefined, [1], undefined], ['Top', 0, undefined, ['listed'], [0], undefined]]);
  const kept = await shelfTitles(who, 'movie', undefined, true);
  // The Collection leaves out what was dropped. It is there all the same, marked, for whoever asks for just that.
  expect(kept.titles.map(({ name, here, out }) => [name, here, out])).toEqual([['Both', true, undefined], ['Left', true, true], ['Top', true, undefined], ['Wanted', false, undefined]]);
  // Nobody chooses between one.
  expect((await shelfTitles(me, 'movie')).servers).toBeUndefined();
});
run('what was kept says whether it is here, on its way, not out or away', async () => {
  const db = getDb(), here = await add('movie', 'Here', { runtimeMinutes: 90 }), soon = await add('movie', 'Soon', { releaseDate: day(9) }, false), someday = await add('movie', 'Someday', {}, false), away = await add('movie', 'Gone', { releaseDate: '2001-01-01' }, false), asked = await add('movie', 'Asked', { year: 2001 }, false), theirs = await add('movie', 'Theirs', { year: 2001 }, false), seen = await add('movie', 'Seen it', {}), next = await show('Next', [40], false, {}, day(20));
  await db.insert(s.trackingState).values([...[here, soon, someday, away, asked, theirs, next.id].map((mediaId) => ({ userId: me, mediaId, watchlist: true })), { userId: me, mediaId: seen, watchlist: true, watched: true }]);
  await db.insert(s.mediaRequests).values([{ userId: me, mediaId: asked, instanceId: instance, state: 'processing' }, { userId: other, mediaId: theirs, instanceId: instance, state: 'pending' }]);
  const { titles } = await laterTitles(me), of = (id: string) => titles.find((one) => one.id === id);
  expect(titles).toHaveLength(7);
  expect(of(here)).toMatchObject({ name: 'Here', here: true, soon: false, minutes: 90 });
  expect([of(soon), of(someday), of(next.id)].map((one) => [one?.here, one?.soon, one?.on])).toEqual([[false, true, day(9)], [false, true, undefined], [false, true, day(20)]]);
  expect([of(away), of(asked), of(theirs)].map((one) => [one?.soon, one?.asked])).toEqual([[false, undefined], [false, 'processing'], [false, undefined]]);
  expect((await laterTitles(other)).titles).toEqual([]);
});
run('a book, a comic and a game someone began are there too when their Collection leaves them out', async () => {
  const db = getDb(), who = crypto.randomUUID(), game = crypto.randomUUID(), works = { book: crypto.randomUUID(), comic: crypto.randomUUID() };
  const value = { ...await getConfig(), experimentalMusic: true, experimentalBooks: true, experimentalComics: true, experimentalGaming: true };
  await db.insert(s.systemSettings).values({ key: 'coast', value }).onConflictDoUpdate({ target: s.systemSettings.key, set: { value } });
  await db.insert(s.users).values({ id: who, username: `began-${who}` });
  await db.insert(s.works).values({ id: game, category: 'game', kind: 'game' }); await db.insert(s.games).values({ id: game, title: 'Given up' }); await db.insert(s.gamePlaythroughs).values({ userId: who, gameId: game, status: 'dropped' });
  for (const kind of ['book', 'comic'] as const) { await db.insert(s.works).values({ id: works[kind], category: 'reading', kind }); await db.insert(s.readingWorks).values({ id: works[kind], provider: 'openlibrary', externalId: works[kind], sourceUrl: 'https://openlibrary.org', kind, title: kind }); await db.insert(s.readingProgress).values({ userId: who, workId: works[kind], state: 'dropped' }); }
  for (const [kind, id] of Object.entries({ ...works, game })) expect((await workShelf(who, kind, undefined, { kept: true })).titles.map(({ id, rest, out }) => [id, rest, out])).toEqual([[id, 'dropped', true]]);
  expect((await workShelf(who, 'music', undefined, { kept: true })).titles).toEqual([]);
});

import { afterAll, beforeAll, expect, test } from 'bun:test';
import { closeDb, getDb, getSql } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { getConfig } from '../src/lib/server/config';
import { cardFacts, cardParents } from '../src/lib/card-facts.server';
import type { AskedBadge } from '../src/lib/card-facts';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip;
const me = crypto.randomUUID(), friend = crypto.randomUUID(), other = crypto.randomUUID(), stranger = crypto.randomUUID(), instance = crypto.randomUUID(), connection = crypto.randomUUID();
const ask = (want: AskedBadge, ids: string[], user = me) => cardFacts(user, new URL(`http://coast/?${new URLSearchParams({ want, ids: ids.join(',') })}`));
const ago = (days: number) => new Date(Date.now() - days * 86400000), day = (away: number) => ago(-away).toISOString().slice(0, 10);
async function add(kind: 'movie' | 'show' | 'episode' | 'collection', more: Partial<typeof s.media.$inferInsert> = {}, here = true, source: Record<string, unknown> = {}) {
  const id = crypto.randomUUID(), db = getDb();
  await db.insert(s.works).values({ id, category: 'screen', kind }).onConflictDoNothing();
  await db.insert(s.media).values({ id, kind, title: kind, ...more }).onConflictDoNothing();
  if (kind === 'show') await db.insert(s.shows).values({ mediaId: id });
  if (!here || kind === 'collection') return id;
  const [item] = await db.insert(s.providerItems).values({ instanceId: instance, mediaId: id, externalId: id, kind }).returning({ id: s.providerItems.id });
  await db.insert(s.availability).values({ userId: me, connectionId: connection, providerItemId: item!.id, mediaId: id, source: source as never });
  return id;
}
/** A show, and an episode for each entry: how many days ago it came out, whether it is here, and when someone saw it. */
async function show(parts: { out: number; here?: boolean; seen?: number; by?: string; season?: number }[]) {
  const id = await add('show', {}, false), episodes: string[] = [], numbers: Record<number, number> = {};
  for (const { out, here = true, seen, season = 1 } of parts) {
    const episode = await add('episode', { releaseDate: day(-out) }, here);
    await getDb().insert(s.episodes).values({ mediaId: episode, showId: id, seasonNumber: season, episodeNumber: (numbers[season] = (numbers[season] ?? 0) + 1) });
    if (seen !== undefined) await sees(me, episode, seen);
    episodes.push(episode);
  }
  return { id, episodes };
}
const sees = (userId: string, mediaId: string, days: number) => getDb().insert(s.trackingState).values({ userId, mediaId, watched: true, lastWatchedAt: ago(days), updatedAt: ago(days) });
const facts = (mediaId: string, raw: Record<string, unknown>, provider = 'tmdb') => getSql()`insert into metadata_snapshots(media_id,provider,raw) values(${mediaId},${provider},${JSON.stringify(raw)}::text::jsonb)`;
const shares = (userId: string, sections: Record<string, string>) => getSql()`update users set settings=${JSON.stringify({ social: { audience: 'friends', sections } })}::text::jsonb where id=${userId}`;

beforeAll(async () => {
  if (!on) return;
  const db = getDb(), value = { ...await getConfig(), experimentalParties: true, experimentalPlanning: true, experimentalMusic: true, experimentalGaming: true, experimentalBooks: true };
  await db.insert(s.systemSettings).values({ key: 'coast', value }).onConflictDoUpdate({ target: s.systemSettings.key, set: { value } });
  await db.insert(s.users).values([me, friend, other, stranger].map((id, i) => ({ id, username: ['me', 'June', 'Sol', 'Nobody'][i]! })));
  for (const id of [friend, other]) await db.insert(s.friendships).values({ userA: me < id ? me : id, userB: me < id ? id : me, state: 'accepted', requestedBy: me } as never);
  await db.insert(s.providerInstances).values({ id: instance, provider: 'jellyfin', name: 'Home', baseUrl: 'http://home', credentials: 'x' });
  await db.insert(s.providerConnections).values({ id: connection, userId: me, instanceId: instance, externalUserId: 'x', status: 'connected' });
});
afterAll(async () => { if (on) await closeDb(); });

run('nothing asked is nothing answered, and only what there is can be asked', async () => {
  const id = await add('movie');
  expect(await cardFacts(me, new URL('http://coast/?ids=' + id))).toEqual({});
  expect(await ask('gaps', [])).toEqual({});
  expect(ask('price' as AskedBadge, [id])).rejects.toThrow();
  expect(ask('gaps', Array.from({ length: 61 }, () => crypto.randomUUID()))).rejects.toThrow();
  for (const want of ['trophies', 'page', 'new', 'ahead', 'planned', 'notes', 'wanted', 'popular', 'finale', 'gaps', 'stopped', 'back', 'repeat', 'unheard'] as const) expect(await ask(want, [id])).toEqual({});
});
run('new counts what came out after someone had seen everything', async () => {
  const caught = await show([{ out: 30, seen: 20 }, { out: 10 }, { out: 3 }, { out: -4 }]), behind = await show([{ out: 30, seen: 5 }, { out: 25 }, { out: 3 }]), never = await show([{ out: 3 }]);
  expect(await ask('new', [caught.id, behind.id, never.id])).toEqual({ [caught.id]: { fresh: 2 } });
});
run('missing counts what is out and not here, of a show or collection with something here', async () => {
  const some = await show([{ out: 30 }, { out: 20, here: false }, { out: 0, here: false }, { out: -9, here: false }]), none = await show([{ out: 30, here: false }]);
  const set = await add('collection'), all = [await add('movie', { releaseDate: day(-90) }), await add('movie', { releaseDate: day(-50) }, false), await add('movie', { releaseDate: day(50) }, false)];
  await getDb().insert(s.mediaRelationships).values(all.map((childId, position) => ({ parentId: set, childId, kind: 'collection', position })) as never);
  expect(await ask('gaps', [some.id, none.id, set])).toEqual({ [some.id]: { gaps: 1 }, [set]: { gaps: 1 } });
});
run('the last of a season is only called so when nothing more can come', async () => {
  const running = await show([{ out: 9 }, { out: 2 }]), older = await show([{ out: 90 }, { out: 80 }, { out: 9, season: 2 }]), over = await show([{ out: 90 }, { out: 80 }]), told = await show([{ out: 9 }, { out: 2 }]);
  await facts(over.id, { facts: { status: 'Ended' } });
  await facts(told.episodes[1]!, { facts: { episodeType: 'season_finale' } }, 'trakt');
  await facts(older.episodes[1]!, { facts: { episodeType: 'standard' } }, 'trakt');
  expect(await ask('finale', [...running.episodes, ...older.episodes, ...over.episodes, ...told.episodes])).toEqual({ [over.episodes[1]!]: { finale: true }, [told.episodes[1]!]: { finale: true } });
  await getSql()`delete from metadata_snapshots where media_id=${older.episodes[1]!}`;
  expect(await ask('finale', older.episodes)).toEqual({ [older.episodes[1]!]: { finale: true } });
});
run('stopped is what was begun and then lay for a month', async () => {
  const film = await add('movie'), recent = await add('movie'), left = await show([{ out: 99, seen: 60 }, { out: 90 }]), done = await show([{ out: 99, seen: 60 }]);
  for (const [mediaId, days] of [[film, 70], [recent, 3]] as const) await getDb().insert(s.trackingState).values({ userId: me, mediaId, positionSeconds: 600, durationSeconds: 6000, lastWatchedAt: ago(days) });
  const answer = await ask('stopped', [film, recent, left.id, done.id]);
  expect(Object.keys(answer).sort()).toEqual([film, left.id].sort());
  expect(Date.now() - Date.parse(answer[film]!.stopped!)).toBeGreaterThan(69 * 86400000);
});
run('a show is away when its next episode is more than two weeks off', async () => {
  const away = await add('show', {}, false), weekly = await add('show', {}, false);
  await facts(away, { facts: { nextEpisode: { date: day(60) } } }); await facts(weekly, { facts: { nextEpisode: { date: day(5) } } });
  expect(await ask('back', [away, weekly])).toEqual({ [away]: { back: day(60) } });
});
run('no subtitles is only said when every file and language is known', async () => {
  const streams = (...languages: (string | undefined)[]) => ({ MediaStreams: [{ Type: 'Video' }, ...languages.map((Language) => ({ Type: 'Subtitle', Language }))] });
  const silent = await add('movie', {}, true, streams()), french = await add('movie', {}, true, streams('fre')), english = await add('movie', {}, true, streams('fre', 'eng')), unnamed = await add('movie', {}, true, streams(undefined)), unread = await add('movie');
  expect(await ask('subtitles', [silent, french, english, unnamed, unread])).toEqual({ [silent]: { silent: true }, [french]: { silent: true } });
  await getSql()`update users set settings=settings||'{"subtitleLanguages":["fr"]}'::jsonb where id=${me}`;
  expect(await ask('subtitles', [silent, french])).toEqual({ [silent]: { silent: true } });
});
run('friends only count for what they show, and nobody else does', async () => {
  const serial = await show([{ out: 30, seen: 20 }, { out: 29 }, { out: 28 }, { out: 27 }]), film = await add('movie');
  for (const [who, many] of [[friend, 3], [other, 2], [stranger, 4]] as const) for (const episode of serial.episodes.slice(0, many)) await sees(who, episode, 1);
  for (const userId of [friend, other, stranger]) await getDb().insert(s.trackingState).values({ userId, mediaId: film, watchlist: true });
  expect(await ask('ahead', [serial.id])).toEqual({ [serial.id]: { ahead: { name: 'Sol', by: 1 } } });
  expect(await ask('wanted', [film])).toEqual({ [film]: { wanted: 2 } });
  await shares(other, { progress: 'private', collection: 'private' });
  expect(await ask('ahead', [serial.id])).toEqual({ [serial.id]: { ahead: { name: 'June', by: 2 } } });
  expect(await ask('wanted', [film])).toEqual({ [film]: { wanted: 1 } });
  await shares(friend, { activity: 'private', collection: 'private' });
  expect(await ask('ahead', [serial.id])).toEqual({});
  expect(await ask('wanted', [film])).toEqual({});
  await shares(friend, {}); await shares(other, {});
});
run('popular takes two friends who had it on lately', async () => {
  const film = await add('movie'), one = await add('movie');
  for (const [userId, workId] of [[friend, film], [other, film], [friend, one], [stranger, one]] as const) await getDb().insert(s.socialActivity).values({ userId, workId, eventKind: 'watch', section: 'activity', source: 'coast', sourceKey: crypto.randomUUID() });
  expect(await ask('popular', [film, one])).toEqual({ [film]: { popular: true } });
});
run('a plan is your own and ahead, notes are from parties you were at', async () => {
  const film = await add('movie'), later = ago(-3), room = crypto.randomUUID(), theirs = crypto.randomUUID();
  await getDb().insert(s.mediaPlans).values([{ userId: me, workId: film, startsAt: later }, { userId: me, workId: film, startsAt: ago(1) }, { userId: friend, workId: film, startsAt: ago(-1) }]);
  expect(await ask('planned', [film])).toEqual({ [film]: { planned: later.toISOString() } });
  await getDb().insert(s.partyNights).values({ roomId: room, userId: me, mediaId: film, startedAt: ago(9) });
  await getDb().insert(s.syncedMessages).values([{ roomId: room, senderId: friend, kind: 'message', body: 'One', mediaId: film }, { roomId: room, senderId: me, kind: 'message', body: 'Two', mediaId: film }, { roomId: room, senderId: me, kind: 'reaction', body: '🔥', mediaId: film },
    { roomId: room, senderId: me, kind: 'message', body: 'Gone', hidden: true, mediaId: film }, { roomId: theirs, senderId: friend, kind: 'message', body: 'Not yours', mediaId: film }]);
  expect(await ask('notes', [film])).toEqual({ [film]: { notes: 2 } });
  expect(await ask('notes', [film], friend)).toEqual({});
});
run('books, albums and games say how far someone is', async () => {
  const db = getDb(), book = crypto.randomUUID(), album = crypto.randomUUID(), tracks = [0, 1, 2].map(() => crypto.randomUUID()), game = crypto.randomUUID();
  await db.insert(s.works).values([{ id: book, category: 'book', kind: 'book' }, { id: album, category: 'music', kind: 'album' }, ...tracks.map((id) => ({ id, category: 'music', kind: 'track' as const }))]);
  await db.insert(s.readingWorks).values({ id: book, provider: 'openlibrary', externalId: book, kind: 'book', title: 'A book', sourceUrl: 'http://book' });
  await db.insert(s.readingProgress).values({ userId: me, workId: book, state: 'reading', page: 40, totalPages: 200 });
  await db.insert(s.musicWorks).values([{ id: album, title: 'An album', kind: 'album', membershipComplete: true }, ...tracks.map((id) => ({ id, title: 'A track', kind: 'track' as const }))]);
  await db.insert(s.mediaRelationships).values(tracks.map((childId, position) => ({ parentId: album, childId, kind: 'contains', position })) as never);
  expect(await ask('page', [book])).toEqual({ [book]: { page: { at: 40, of: 200 } } });
  expect(await ask('unheard', [album])).toEqual({});
  await db.insert(s.musicListens).values(Array.from({ length: 4 }, () => ({ userId: me, trackId: tracks[0]!, batchId: crypto.randomUUID() })));
  expect(await ask('unheard', [album])).toEqual({ [album]: { unheard: 2 } });
  expect(await ask('repeat', [album])).toEqual({});
  await db.insert(s.musicListens).values({ userId: me, trackId: tracks[0]!, batchId: crypto.randomUUID() });
  expect(await ask('repeat', [album])).toEqual({ [album]: { repeat: true } });
  expect((await cardParents(tracks[0]!)).ids).toEqual([album]);
  await db.insert(s.games).values({ id: game, title: 'A game' });
  const all = await db.insert(s.gameAchievements).values([1, 2, 3].map((n) => ({ gameId: game, provider: 'steam', appId: '1', externalId: String(n), name: String(n) }))).returning({ id: s.gameAchievements.id });
  expect(await ask('trophies', [game])).toEqual({});
  await db.insert(s.gameAchievementStates).values({ userId: me, achievementId: all[0]!.id, unlocked: true });
  expect(await ask('nearly', [game])).toEqual({ [game]: { trophies: { got: 1, of: 3 } } });
});

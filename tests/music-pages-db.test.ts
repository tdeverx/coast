import { afterAll, beforeAll, expect, test } from 'bun:test';
import { closeDb, getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { getConfig } from '../src/lib/server/config';
import type { AlbumAnswer, ArtistAnswer } from '../src/lib/music/pages';
import { musicPage, songLines, musicRows } from '../src/lib/music/pages.server';
import { workShelf, worksCards } from '../src/lib/server/queries/work-shelves.server';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip;
const me = crypto.randomUUID(), other = crypto.randomUUID(), instance = crypto.randomUUID(), connection = crypto.randomUUID();
const ago = (days: number) => new Date(Date.now() - days * 86400000);
async function here(id: string, kind: 'album' | 'track' | 'book' | 'comic', who = me) {
  const [item] = await getDb().insert(s.providerItems).values({ instanceId: instance, mediaId: id, externalId: id, kind }).returning({ id: s.providerItems.id });
  await getDb().insert(s.availability).values({ userId: who, connectionId: connection, providerItemId: item!.id, mediaId: id });
}
async function music(kind: 'artist' | 'album' | 'track', title: string, more: Partial<typeof s.musicWorks.$inferInsert> = {}, by: string[] = []) {
  const id = crypto.randomUUID(), db = getDb();
  await db.insert(s.works).values({ id, category: 'music', kind }); await db.insert(s.musicWorks).values({ id, kind, title, ...more });
  if (by.length) await db.insert(s.musicCredits).values(by.map((artistId) => ({ workId: id, artistId, role: kind === 'album' ? 'album-artist' : 'artist' })));
  return id;
}
/** An album with its songs, on discs of two. */
async function record(title: string, by: string[], names: string[], more: Partial<typeof s.musicWorks.$inferInsert> = {}, has = true) {
  const id = await music('album', title, more, by), songs: string[] = [];
  for (const [i, name] of names.entries()) {
    const song = await music('track', name, { durationSeconds: 100 + i }, by), disc = Math.floor(i / 2) + 1;
    await getDb().insert(s.mediaRelationships).values({ parentId: id, childId: song, kind: 'contains', position: disc * 10000 + (i % 2) + 1 });
    if (has) await here(song, 'track');
    songs.push(song);
  }
  if (has) await here(id, 'album');
  return { id, songs };
}
const heard = (trackId: string, days: number, userId = me) => getDb().insert(s.musicListens).values({ userId, trackId, batchId: crypto.randomUUID(), occurredAt: ago(days) });
let quay: string, gulls: string, slow: Awaited<ReturnType<typeof record>>, first: typeof slow, dusk: typeof slow, gone: typeof slow;
beforeAll(async () => {
  if (!on) return;
  const db = getDb(), config = await getConfig(), value = { ...config, experimentalMusic: true, experimentalBooks: true };
  await db.insert(s.systemSettings).values({ key: 'coast', value }).onConflictDoUpdate({ target: s.systemSettings.key, set: { value } });
  await db.insert(s.users).values([me, other].map((id, i) => ({ id, username: `music-${i}-${id}` })));
  await db.insert(s.providerInstances).values({ id: instance, provider: 'jellyfin', name: 'Home', baseUrl: 'http://home', credentials: 'x' });
  await db.insert(s.providerConnections).values({ id: connection, userId: me, instanceId: instance, externalUserId: 'x', status: 'connected' });
  quay = await music('artist', 'The Quay', { overview: 'From the harbour.' }); gulls = await music('artist', 'Gulls');
  slow = await record('Slow Tides', [quay], ['Undertow', 'Rope', 'Lanterns'], { year: 2019, genres: ['Folk', 'Indie'] });
  first = await record('First Light', [quay], ['Dawn', 'Noon'], { year: 2014, genres: ['Folk'] });
  dusk = await record('Dusk', [gulls], ['Salt', 'Wind'], { year: 2020, genres: ['folk'] });
  await record('Feather', [gulls], ['Feather'], { year: 2021, genres: ['Techno'] });
  gone = await record('Gone', [gulls], ['Away', 'Far'], { year: 2022, genres: ['Folk', 'Indie'] }, false);
  await db.insert(s.musicProgress).values([{ userId: me, trackId: slow.songs[1]!, playCount: 5 }, { userId: me, trackId: slow.songs[0]!, playCount: 2 }, { userId: other, trackId: slow.songs[2]!, playCount: 99 }]);
  await heard(slow.songs[1]!, 1); await heard(slow.songs[0]!, 2); await heard(dusk.songs[0]!, 1); await heard(first.songs[0]!, 1000); await heard(gone.songs[0]!, 1, other);
});
afterAll(async () => { if (on) await closeDb(); });

run('an album has its songs in order, by disc, with what each was played', async () => {
  const album = await musicPage(me, slow.id) as AlbumAnswer;
  expect(album).toMatchObject({ kind: 'album', name: 'Slow Tides', by: [{ id: quay, name: 'The Quay' }], year: 2019, plays: 7 });
  expect(album.songs.map(({ name, disc, number, plays, here, seconds }) => [name, disc, number, plays, here, seconds])).toEqual([['Undertow', 1, 1, 2, true, 100], ['Rope', 1, 2, 5, true, 101], ['Lanterns', 2, 1, 0, true, 102]]);
  expect(new Date(album.last!).getDate()).toBe(ago(1).getDate());
  expect(album.more.map(({ title }) => title)).toEqual(['First Light']);
  // Only what is here, only by others, and a genre is one however it is written.
  expect(album.after.map(({ title }) => title)).toEqual(['Dusk']);
  const theirs = await musicPage(other, slow.id) as AlbumAnswer;
  expect([theirs.plays, theirs.last, theirs.songs.some(({ here }) => here), theirs.after]).toEqual([99, undefined, false, []]);
});
run('a song leads to its album, and one without any has a page of its own', async () => {
  expect(await musicPage(me, slow.songs[2]!)).toEqual({ kind: 'track', album: slow.id });
  const loose = await music('track', 'Loose', { durationSeconds: 60 }, [gulls]);
  expect(await musicPage(me, loose)).toMatchObject({ kind: 'album', name: 'Loose', songs: [{ name: 'Loose', number: 1, here: false }] });
  expect(musicPage(me, crypto.randomUUID())).rejects.toThrow();
});
run('an artist has what you play most, every record newest first and who is alike', async () => {
  const artist = await musicPage(me, quay) as ArtistAnswer;
  expect(artist).toMatchObject({ kind: 'artist', name: 'The Quay', story: 'From the harbour.', since: ago(1000).getFullYear(), plays: 7, here: true });
  expect(artist.songs.map(({ name, plays, album }) => [name, plays, album?.title])).toEqual([['Rope', 5, 'Slow Tides'], ['Undertow', 2, 'Slow Tides']]);
  expect(artist.records.map(({ item, year, songs }) => [item.title, year, songs])).toEqual([['Slow Tides', 2019, 3], ['First Light', 2014, 2]]);
  expect(artist.alike.map(({ title }) => title)).toEqual(['Gulls']);
});
run('the rows know this week, who you play and what has one song', async () => {
  const { repeat, artists, singles } = await musicRows(me);
  expect([repeat, artists, singles].map((row) => row.map(({ title }) => title))).toEqual([['Slow Tides'], ['The Quay', 'Gulls'], ['Feather']]);
});
run('a shelf of albums or books has what is here, and how far someone is', async () => {
  const albums = await workShelf(me, 'music');
  expect(albums.titles.map(({ name }) => name)).toEqual(['Dusk', 'Feather', 'First Light', 'Slow Tides']);
  expect(albums.genres).toEqual(['Folk', 'Electronic', 'Indie', 'Techno']);
  const tagged = (genre: string) => albums.titles.filter(t => t.genres.includes(albums.genres.indexOf(genre)));
  expect(tagged('Electronic')).toEqual(tagged('Techno'));
  expect((await worksCards(me, [slow.id, crypto.randomUUID(), dusk.id].join(','))).items.map(({ title }) => title)).toEqual(['Slow Tides', 'Dusk']);
  const db = getDb(), books = ['The Pier', 'Anchor', 'Away'].map((title) => ({ id: crypto.randomUUID(), title }));
  for (const [i, { id, title }] of books.entries()) {
    await db.insert(s.works).values({ id, category: 'book', kind: 'book' });
    await db.insert(s.readingWorks).values({ id, title, kind: 'book', provider: 'openlibrary', externalId: `OL${i + 1}W`, sourceUrl: 'https://openlibrary.org', publishedYear: 1990 + i });
    if (i < 2) await here(id, 'book');
  }
  await db.insert(s.readingProgress).values({ userId: me, workId: books[0]!.id, state: 'reading', page: 4 });
  expect((await workShelf(me, 'book')).titles.map(({ name, seen, year }) => [name, seen, year])).toEqual([['Anchor', 0, 1991], ['The Pier', 1, 1990]]);
  expect(workShelf(me, 'comic')).rejects.toThrow(); expect(workShelf(me, 'movie')).rejects.toThrow();
});

run('artists and songs are shelves like the albums, and the Collection has what is not here too', async () => {
  const names = ({ titles }: Awaited<ReturnType<typeof workShelf>>) => titles.map(({ name }) => name);
  const artists = await workShelf(me, 'music', undefined, { part: 'artist' }), songs = await workShelf(me, 'music', undefined, { part: 'track' });
  expect(names(artists)).toEqual(['Gulls', 'The Quay']);
  expect(names(songs)).toEqual(['Dawn', 'Feather', 'Lanterns', 'Noon', 'Rope', 'Salt', 'Undertow', 'Wind']);
  expect(songs.titles.filter(({ seen }) => seen === 2).map(({ name }) => name)).toEqual(['Dawn', 'Rope', 'Salt', 'Undertow']);
  expect((await workShelf(me, 'music')).titles.filter(({ seen }) => seen === 2).map(({ name }) => name)).toEqual(['Dusk', 'First Light', 'Slow Tides']);
  expect((await workShelf(other, 'music', undefined, { part: 'artist' })).titles).toEqual([]);
  expect((await worksCards(me, [quay, slow.songs[0]!].join(','))).items.map(({ kind, title }) => [kind, title])).toEqual([['artist', 'The Quay'], ['track', 'Undertow']]);
  await getDb().insert(s.trackingState).values([{ userId: me, mediaId: gone.id, favourite: true }, { userId: me, mediaId: slow.id, watchlist: true }]);
  const kept = await workShelf(me, 'music', undefined, { kept: true });
  expect(kept.titles.find(({ name }) => name === 'Gone')).toMatchObject({ here: false, kept: ['liked'] });
  expect(kept.titles.find(({ name }) => name === 'Slow Tides')).toMatchObject({ here: true, kept: ['later'] });
  expect(names(await workShelf(me, 'music'))).not.toContain('Gone');
  expect(workShelf(me, 'music', undefined, { part: 'video' })).rejects.toThrow();
});

run('a song that cannot be played here is not asked about for its words', async () => {
  expect(await songLines(me, gone.songs[0]!)).toEqual({ lines: [] });
  expect(await songLines(other, slow.songs[0]!)).toEqual({ lines: [] });
});

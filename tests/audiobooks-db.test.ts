import { afterAll, beforeAll, expect, spyOn, test } from 'bun:test';
import { eq, sql } from 'drizzle-orm';
import * as v from 'valibot';
import type { SoundFile } from '../src/lib/audiobooks/model';
import { audiobook, audiobookOf, keepPlace, streamAudiobook } from '../src/lib/audiobooks/query.server';
import { chooseBook } from '../src/lib/audiobooks/link.server';
import * as jellyfin from '../src/lib/providers/jellyfin/connection.server';
import * as readingProviders from '../src/lib/providers/reading.server';
import { closeDb, getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { getConfig } from '../src/lib/server/config';
import { encryptCredential } from '../src/lib/server/security/credentials';
import * as transport from '../src/lib/server/security/provider-fetch';
import { readingProgressIds } from '../src/lib/server/queries/progress';
import { progressExperimentData } from '../src/lib/server/queries/progress-experiment';
import { permittedWorkSources } from '../src/lib/server/queries/media';
import { libraryTypeSummaries } from '../src/lib/server/queries/library-types';
import { readingCatalogue } from '../src/lib/reading/query.server';
import { progressOptionsSchema } from '../src/lib/progress';
import { workShelf, worksCards } from '../src/lib/server/queries/work-shelves.server';
import { importAudiobooks } from '../src/lib/sync/jellyfin-audiobooks.server';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip;
const me = crypto.randomUUID(), other = crypto.randomUUID(), instance = crypto.randomUUID(), mine = crypto.randomUUID(), theirs = crypto.randomUUID(), ebook = crypto.randomUUID();
const sound = (n: number, folder: string, more: Partial<SoundFile> = {}): SoundFile => ({ id: String(n).padStart(32, '0'), title: `Chapter ${n}`, path: `/books/${folder}/${n}.mp3`, album: folder, authors: ['Ada Moss'], number: n, seconds: 100, container: 'mp3', cover: true, chapters: [], ...more });
let files = [sound(2, 'Low Tide'), sound(1, 'Low Tide'), sound(3, 'Nobody Knows', { authors: [] })], may = true, asked = 0;
const adapter = {
  audiobookPage: async () => ({ items: files, total: files.length, nextOffset: null }),
  downloadPolicy: async () => ({ IsDisabled: false, EnableMediaPlayback: may }),
  audiobookFile: async () => { asked++; },
};
const context = async (id: string) => {
  const [connection] = await getDb().select().from(s.providerConnections).where(eq(s.providerConnections.id, id)), [server] = await getDb().select().from(s.providerInstances).where(eq(s.providerInstances.id, instance));
  return { adapter, connection, instance: server } as unknown as Awaited<ReturnType<typeof jellyfin.getJellyfin>>;
};
const sync = async (id = mine) => importAudiobooks(await context(id), { access: true, fence: async () => {} });
beforeAll(async () => {
  if (!on) return;
  const db = getDb(), value = { ...await getConfig(), experimentalBooks: true, experimentalComics: true }, credentials = await encryptCredential(JSON.stringify({ accessToken: 'made-up' }));
  await db.insert(s.systemSettings).values({ key: 'coast', value }).onConflictDoUpdate({ target: s.systemSettings.key, set: { value } });
  await db.insert(s.users).values([{ id: me, username: `hears-${me}` }, { id: other, username: `hears-${other}` }]);
  await db.insert(s.providerInstances).values({ id: instance, provider: 'jellyfin', name: 'Home', baseUrl: 'http://home', credentials: 'x' });
  await db.insert(s.providerConnections).values([{ id: mine, userId: me, instanceId: instance, externalUserId: 'x', status: 'connected', credentials }, { id: theirs, userId: other, instanceId: instance, externalUserId: 'y', status: 'connected', credentials }]);
  await db.insert(s.works).values({ id: ebook, category: 'book', kind: 'book' });
  await db.insert(s.readingWorks).values({ id: ebook, kind: 'book', title: 'Low Tide', authors: ['Ada Moss'], provider: 'openlibrary', externalId: 'OL1W', sourceUrl: 'https://example.com' });
  spyOn(jellyfin, 'getJellyfin').mockImplementation((_user, id) => context(id));
  spyOn(readingProviders, 'searchReading').mockResolvedValue({ items: [], total: 0, page: 1, nextPage: null });
});
afterAll(async () => { if (on) await closeDb(); });
const idOf = async (title: string) => (await getDb().select().from(s.audiobooks).where(eq(s.audiobooks.title, title)))[0]!.id;

run('A folder comes in as one book, joined with the same book to read', async () => {
  expect(await sync()).toBe(2);
  const { audiobook: found } = await audiobookOf(me, ebook);
  expect(found).toMatchObject({ title: 'Low Tide', seconds: 200, at: 0, finished: false, workId: ebook, chapters: [{ at: 0, title: 'Chapter 1' }, { at: 100, title: 'Chapter 2' }] });
  // The library has both: the one on the card of its book, the other by itself.
  const { titles } = await workShelf(me, 'book'), unknown = await idOf('Nobody Knows');
  expect(titles.map(({ id }) => id).sort()).toEqual([ebook, unknown].sort());
  const { items } = await worksCards(me, [ebook, unknown].join(','));
  expect(items.map((item) => ['href' in item && item.href, 'listens' in item && item.listens, item.available])).toEqual([[`/media/${ebook}`, true, false], [`/audiobooks/${unknown}`, true, true]]);
});
run('Nothing new writes nothing but that it is still there', async () => {
  const marks = async () => (await getDb().execute<{ mark: string }>(sql`select xmin::text || ':' || ctid::text as mark from audiobooks where instance_id=${instance} union all
    select f.xmin::text || ':' || f.ctid::text from audiobook_files f join audiobooks b on b.id=f.audiobook_id where b.instance_id=${instance} order by mark`)).map(({ mark }) => mark);
  const before = await marks();
  expect(await sync()).toBe(2);
  expect(await marks()).toEqual(before);
});
run('Someone else hears nothing of it until Jellyfin lets them', async () => {
  const id = await idOf('Low Tide');
  expect(audiobook(other, id)).rejects.toThrow('not in your library');
  expect((await audiobookOf(other, ebook)).audiobook).toBeUndefined();
  expect(streamAudiobook(other, id, 0, new Request('http://coast'))).rejects.toThrow('not in your library');
  expect(keepPlace(other, id, { seconds: 5 })).rejects.toThrow('not in your library');
});
run('There is one place in all of it, and hearing it is reading it', async () => {
  const id = await idOf('Low Tide'), state = async () => (await getDb().select().from(s.readingProgress).where(eq(s.readingProgress.workId, ebook)))[0]?.state;
  await keepPlace(me, id, { seconds: 130 });
  expect([(await audiobook(me, id)).at, await state()]).toEqual([130, 'reading']);
  // It goes on from For You like a book that was opened, also where only what is in the library is shown.
  const going = (scope: 'all' | 'available', who = me) => readingProgressIds(who, v.parse(progressOptionsSchema, { category: 'reading', kind: 'book', view: 'watching', scope }));
  expect([await going('all'), await going('available'), await going('all', other)]).toEqual([[ebook], [ebook], []]);
  const books = { category: 'reading', kind: 'book', view: 'continue', scope: 'available' };
  const heard = { total: 1, items: [{ id: ebook, listens: true, available: false }] };
  expect(await permittedWorkSources(me, [ebook])).toEqual(new Set([ebook]));
  expect(await permittedWorkSources(other, [ebook])).toEqual(new Set());
  expect(await progressExperimentData(me, books, { preview: true, segments: 'overview' })).toMatchObject(heard);
  expect(await progressExperimentData(me, { view: 'continue', scope: 'available' })).toMatchObject(heard);
  expect(await progressExperimentData(me, { ...books, scope: 'all' })).toMatchObject(heard);
  await getDb().update(s.providerInstances).set({ enabled: false }).where(eq(s.providerInstances.id, instance));
  try {
    expect(await progressExperimentData(me, books)).toMatchObject({ total: 0, items: [] });
    expect(await permittedWorkSources(me, [ebook], 'reading')).toEqual(new Set());
  } finally {
    await getDb().update(s.providerInstances).set({ enabled: true }).where(eq(s.providerInstances.id, instance));
  }
  await sync();
  expect((await audiobook(me, id)).at).toBe(130);
  expect(await keepPlace(me, id, { seconds: 9999 })).toEqual({ at: 200, finished: true });
  expect(await state()).toBe('completed');
  expect(await progressExperimentData(me, { ...books, view: 'finished' })).toMatchObject(heard);
  await keepPlace(me, id, { seconds: 10 });
  expect([(await audiobook(me, id)).finished, await state()]).toEqual([false, 'completed']);
  expect(keepPlace(me, id, { seconds: -1 })).rejects.toThrow();
});
run('One that is no book Coast knows goes on among the rest, for whoever hears it', async () => {
  const id = await idOf('Nobody Knows'), low = await idOf('Low Tide'), heard = true, view = 'continue';
  const titles = async (raw: object, more: object = { heard }) => { const { items, total } = await progressExperimentData(me, { view, ...raw }, more); expect(total).toBe(items.length); return items.map(({ title }) => title); };
  expect(await titles({})).toEqual([]);
  expect((await progressExperimentData(me, { view }, { heard, segments: 'overview' })).availableViews).not.toContain('continue');
  await keepPlace(me, id, { seconds: 20 });
  // Alone it already fills the part, with a card that leads to its own page.
  expect(await progressExperimentData(me, { view }, { heard, segments: 'overview', preview: true })).toMatchObject({ availableViews: ['continue'], total: 1, items: [{ id, href: `/audiobooks/${id}`, listens: true, available: true }] });
  await getDb().update(s.readingProgress).set({ state: 'reading', completedAt: null }).where(eq(s.readingProgress.workId, ebook));
  await keepPlace(me, low, { seconds: 30 });
  const reading = { category: 'reading', kind: 'book' };
  for (const raw of [{}, { scope: 'available' }, reading, { ...reading, scope: 'available' }]) expect(await titles(raw)).toEqual(['Low Tide', 'Nobody Knows']);
  await keepPlace(me, id, { seconds: 40 });
  expect([await titles({}), await titles({ order: 'title' }), await titles({ category: 'reading', kind: 'comic' }), await titles({ kind: 'movie' }), await titles({ view: 'next' })]).toEqual([['Nobody Knows', 'Low Tide'], ['Low Tide', 'Nobody Knows'], [], [], []]);
  // Old Coast has no page for it, so it isn't told. Someone else never sees it, even where they look at this progress.
  expect(await titles({}, {})).toEqual(['Low Tide']);
  expect((await progressExperimentData(other, { view }, { heard })).items).toEqual([]);
  expect((await progressExperimentData(me, { view }, { heard, viewerId: other })).items.map((item) => item.id)).not.toContain(id);
  await keepPlace(me, id, { seconds: 9999 });
  expect(await titles({})).toEqual(['Low Tide']);
});
run('What there is only to hear counts among the books', async () => {
  const book = async (who: string) => (await libraryTypeSummaries(who)).find(({ type }) => type === 'book');
  expect((await workShelf(me, 'book')).titles).toHaveLength(2);
  expect(await book(me)).toMatchObject({ total: 2, covers: [{ title: 'Nobody Knows' }] });
  expect((await readingCatalogue(me, { kind: 'book', available: true, personal: false })).items.map(({ id }) => id)).toEqual([ebook]);
  expect(await book(other)).toMatchObject({ total: 0, covers: [] });
});
run('The sound comes in pieces, and only while Jellyfin allows it', async () => {
  const id = await idOf('Low Tide'), sent: [string, string | null][] = [];
  const fetched = spyOn(transport, 'secureProviderFetch').mockImplementation(async (_config, path, init) => { sent.push([String(path), new Headers(init?.headers).get('range')]); return new Response('ab', { status: 206, headers: { 'content-type': 'audio/mpeg', 'content-range': 'bytes 0-1/9', 'x-secret': 'no' } }); });
  try {
    asked = 0;
    const answer = await streamAudiobook(me, id, 1, new Request('http://coast', { headers: { range: 'bytes=0-1' } }));
    expect([answer.status, answer.headers.get('content-type'), answer.headers.get('content-range'), answer.headers.get('x-secret'), await answer.text()]).toEqual([206, 'audio/mpeg', 'bytes 0-1/9', null, 'ab']);
    expect(sent).toEqual([[`/Audio/${String(2).padStart(32, '0')}/stream?static=true`, 'bytes=0-1']]);
    await streamAudiobook(me, id, 1, new Request('http://coast'));
    expect(asked).toBe(1);
    may = false;
    expect(streamAudiobook(me, id, 0, new Request('http://coast'))).rejects.toThrow('does not let this account');
    expect(streamAudiobook(me, id, 7, new Request('http://coast'))).rejects.toThrow('gone');
  } finally { fetched.mockRestore(); may = true; }
});
run('Which book it is can be said by hand, and stays that way', async () => {
  const id = await idOf('Nobody Knows'), db = getDb();
  await db.insert(s.workIdentifiers).values({ workId: ebook, provider: 'openlibrary', externalId: 'OL1W', kind: 'book' });
  expect(await chooseBook(id, { externalId: 'OL1W' })).toEqual({ workId: ebook });
  await sync();
  expect((await audiobook(me, id)).workId).toBe(ebook);
  await chooseBook(id, { externalId: null });
  await sync();
  expect((await audiobook(me, id)).workId).toBeUndefined();
});
run('What is gone from the library is gone here, for this account only, and its place is kept', async () => {
  await sync(theirs);
  const id = await idOf('Low Tide');
  files = files.filter(({ album }) => album !== 'Low Tide');
  await sync();
  expect(audiobook(me, id)).rejects.toThrow('not in your library');
  expect((await audiobook(other, id)).title).toBe('Low Tide');
  expect(await getDb().select().from(s.audiobookProgress).where(eq(s.audiobookProgress.audiobookId, id))).toHaveLength(1);
});

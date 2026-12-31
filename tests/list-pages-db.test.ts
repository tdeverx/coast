import { afterAll, beforeAll, expect, test } from 'bun:test';
import { and, eq } from 'drizzle-orm';
import { addListItem, arrangeList, createList, updateList } from '../src/lib/core/lists/service.server';
import { closeDb, getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { listCards, listRows, wholeList } from '../src/lib/server/queries/list-pages.server';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip;
const me = crypto.randomUUID(), other = crypto.randomUUID(), instance = crypto.randomUUID(), connection = crypto.randomUUID();
async function add(title: string, more: Partial<typeof s.media.$inferInsert> = {}, here = true) {
  const id = crypto.randomUUID(), db = getDb();
  await db.insert(s.media).values({ id, kind: 'movie', title, ...more });
  if (!here) return id;
  const [item] = await db.insert(s.providerItems).values({ instanceId: instance, mediaId: id, externalId: id, kind: 'movie' }).returning({ id: s.providerItems.id });
  await db.insert(s.availability).values({ userId: me, connectionId: connection, providerItemId: item!.id, mediaId: id });
  return id;
}
let dark = '', low = '', away = '';
beforeAll(async () => {
  if (!on) return;
  const db = getDb();
  await db.insert(s.users).values([me, other].map((id, i) => ({ id, username: `lists-${i}-${id}` })));
  await db.insert(s.providerInstances).values({ id: instance, provider: 'jellyfin', name: 'Home', baseUrl: 'http://home', credentials: 'x' });
  await db.insert(s.providerConnections).values({ id: connection, userId: me, instanceId: instance, externalUserId: 'x', status: 'connected' });
  dark = await add('The Long Dark', { runtimeMinutes: 100, year: 2019, genres: ['Drama'] }); low = await add('Low Sun', { genres: ['drama', 'Comedy'] }); away = await add('Away', {}, false);
  await db.insert(s.trackingState).values([{ userId: me, mediaId: low, watched: true, playCount: 1 }, { userId: other, mediaId: dark, watched: true }]);
  await db.insert(s.ratings).values({ userId: me, mediaId: low, value: 4.5 });
});
afterAll(async () => { if (on) await closeDb(); });

run('a list begins with several titles, and says what it knows of each', async () => {
  const { id } = await createList(me, { name: 'Magic', mediaIds: [low, dark, low, away] }), { list, titles, genres } = await wholeList(me, id);
  expect(list).toMatchObject({ name: 'Magic', layout: 'letters', playlist: false, many: 3, seen: 1 });
  expect(genres.map((name) => name.toLowerCase())).toEqual(['drama', 'comedy']);
  expect(titles.map(({ work, seen, stars, minutes, here, genres }) => [work, seen, stars, minutes, here, genres])).toEqual([[low, 2, 4.5, undefined, true, [0, 1]], [dark, 0, undefined, 100, true, [0]], [away, 0, undefined, undefined, false, []]]);
  const { items } = await listCards(me, titles.map(({ id }) => id).reverse().join(','));
  expect(items.map(({ entryId }) => entryId)).toEqual(titles.map(({ id }) => id).reverse());
  expect((await listCards(other, titles[0]!.id)).items).toEqual([]);
  expect(wholeList(other, id)).rejects.toThrow(); expect(listCards(me, 'x')).rejects.toThrow();
});
run('a playlist keeps a title twice and shows places', async () => {
  const { id } = await createList(me, { name: 'Twice', playlist: true, mediaIds: [dark, low, dark] }), { list, titles } = await wholeList(me, id);
  expect([list.layout, titles.map(({ work }) => work)]).toEqual(['ranked', [dark, low, dark]]);
  expect((await listCards(me, titles.map(({ id }) => id).join(','))).items.map((item) => 'sequence' in item && !!item.sequence)).toEqual([true, true, true]);
});
run('a list that once stood in chapters shows its places, and what was kept of them stays', async () => {
  const db = getDb(), { id } = await createList(me, { name: 'Rain', mediaIds: [low, dark] }), one = crypto.randomUUID(), two = crypto.randomUUID(), chapters = [{ id: one, name: 'For one' }, { id: two, name: 'With tea' }];
  await addListItem(me, id, away);
  await db.update(s.lists).set({ layout: 'chapters', chapters }).where(eq(s.lists.id, id));
  await db.update(s.listItems).set({ chapter: one }).where(and(eq(s.listItems.listId, id), eq(s.listItems.mediaId, low))); await db.update(s.listItems).set({ chapter: two }).where(and(eq(s.listItems.listId, id), eq(s.listItems.mediaId, dark)));
  const { list, titles } = await wholeList(me, id);
  expect(list.layout).toBe('ranked'); expect((await listRows(me)).lists.find((it) => it.id === id)!.layout).toBe('ranked');
  expect(titles.map(({ work }) => work)).toEqual([low, dark, away]);
  await arrangeList(me, id, { entries: titles.map(({ id }) => ({ id })).reverse() });
  expect((await wholeList(me, id)).titles.map(({ work }) => work)).toEqual([away, dark, low]);
  expect((await db.select().from(s.listItems).where(eq(s.listItems.listId, id)).orderBy(s.listItems.position)).map(({ chapter }) => chapter)).toEqual([null, two, one]);
  expect((await db.select().from(s.lists).where(eq(s.lists.id, id)))[0]).toMatchObject({ layout: 'chapters', chapters });
  await updateList(me, id, { name: 'Rain', layout: 'ranked' }); expect((await db.select().from(s.lists).where(eq(s.lists.id, id)))[0]).toMatchObject({ layout: 'ranked', chapters });
  expect(arrangeList(me, id, { entries: [{ id: titles[0]!.id }] })).rejects.toThrow('every list item'); expect(arrangeList(other, id, { entries: [] })).rejects.toThrow();
});
run('what is switched off is not in it, and stays when the rest is put in order', async () => {
  const db = getDb(), book = crypto.randomUUID();
  await db.insert(s.works).values({ id: book, category: 'book', kind: 'book' }); await db.insert(s.readingWorks).values({ id: book, provider: 'openlibrary', externalId: book, kind: 'book', title: 'Slow Tide', sourceUrl: 'http://books/x' });
  const { id } = await createList(me, { name: 'Mixed', mediaIds: [low, dark] });
  await db.insert(s.listItems).values({ listId: id, mediaId: book, position: 1 });
  const { titles } = await wholeList(me, id); expect(titles.map(({ work }) => work)).toEqual([low, dark]);
  await arrangeList(me, id, { entries: titles.map(({ id }) => ({ id })).reverse() });
  expect((await db.select().from(s.listItems).where(eq(s.listItems.listId, id)).orderBy(s.listItems.position)).map(({ mediaId }) => mediaId)).toEqual([dark, low, book]);
  await db.delete(s.lists).where(eq(s.lists.id, id));
});
run('all lists come with their start, the one changed last first, empty ones too', async () => {
  const { id } = await createList(me, { name: 'Empty' });
  const { lists } = await listRows(me);
  expect(lists.map(({ name, many, seen, ids }) => [name, many, seen, ids.length])).toEqual([['Empty', 0, 0, 0], ['Rain', 3, 1, 3], ['Twice', 3, 1, 3], ['Magic', 3, 1, 3]]);
  await updateList(me, id, { name: 'Empty', layout: 'ranked' });
  expect((await wholeList(me, id)).list.layout).toBe('ranked');
  expect((await listRows(other)).lists).toEqual([]);
});

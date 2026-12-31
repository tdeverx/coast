import { expect, test } from 'bun:test';
import { answer, lotsOf, plain, type Shelved } from '../src/next/library/sentence';
import { factsOf } from '../src/next/lists/words';
import { trailed } from '../src/next/search/found';
import { compileRunes, moduleUrl } from './fixtures/ui-script';

const title = (name: string, more: Partial<Shelved> = {}): Shelved => ({ id: name, name, added: '2025-12-01T00:00:00Z', seen: 0, genres: [], ...more });
test('in your order goes ten at a time, and what a sentence leaves keeps its place', () => {
  const all = Array.from({ length: 23 }, (_, i) => title(String.fromCharCode(119 - i), { place: i + 1, kind: i % 2 ? 'show' : 'movie' })).reverse();
  expect(lotsOf(all, 'place', 'movie').map(({ mark, places }) => [mark, places![0], places!.length])).toEqual([['1', 1, 10], ['11', 11, 10], ['21', 21, 3]]);
  expect(lotsOf(answer(all, { genres: [] }, { ...plain, part: 'show' }, 'movie'), 'place', 'movie')[0]!.places).toEqual([2, 4, 6, 8, 10]);
  expect(lotsOf(all, 'title', 'movie')[0]!.places).toBeUndefined();
});
test('a list says how much there is', () => {
  expect([factsOf(1, 0), factsOf(4, 1), factsOf(4, 4), factsOf(0, 0)]).toEqual([['1 title', 'none seen yet'], ['4 titles', '3 not seen yet'], ['4 titles', 'all seen'], ['0 titles']]);
});
test('each list is a page of its own, so there is a way back from one to all of them', () => {
  const at = (href: string) => ({ href, name: href, top: 0 });
  expect(trailed([], at('/lists?view=all'), '/lists?view=a', []).map(({ href }) => href)).toEqual(['/lists?view=all']);
  expect(trailed([at('/lists?view=all')], at('/lists?view=a'), '/lists?view=all', ['/lists?view=all'])).toEqual([]);
  // Someone's history is a page of its own, so its way back is their profile.
  expect(trailed([], at('/profile/june'), '/profile/june?view=history', []).map(({ href }) => href)).toEqual(['/profile/june']);
  expect(trailed([], at('/library?kind=movie'), '/library?kind=show', [])).toEqual([]);
});

type Making = { id?: string; name: string; layout: string; entries: { id: string; work: string }[]; begin(entries?: object[]): void; edit(id: string): Promise<void>; put(one: object): void; take(id: string): void; move(entry: object, to: number): void; says(story: string): void; flip(work: string, title: object): void; make(): Promise<string | undefined>; beside(is: boolean): void; on: boolean };
/** The list as the app has it, with a server that writes down what it was asked. */
async function made(titles: { id: string; work: string; name: string }[] = []) {
  const asked: [string, unknown][] = [], shared = globalThis as unknown as Record<string, unknown>;
  shared.__asks = async (path: string, body: unknown) => { if (body) asked.push([path, body]); return path.endsWith('/items') ? { entryId: `real-${(body as { mediaId: string }).mediaId}` } : path === 'lists' ? { id: 'new' } : { list: { name: 'Rain', layout: 'ranked', playlist: false }, titles }; };
  const source = (await Bun.file('src/next/lists/making.svelte.ts').text())
    .replace(/^import .*client\.js';$/m, 'const api = (path, body) => globalThis.__asks(path, body), change = api;')
    .replace(/^import .*cards\.svelte';$/m, 'class Cards { stop() {} want() {} at() {} }').replace(/^import .*told';$/m, 'const told = { say() {}, failed(_, cause) { throw cause; } };');
  const { making } = await import(moduleUrl(compileRunes(source))) as { making: Making };
  return { asked, making };
}
const one = (work: string) => ({ id: `t-${work}`, work, name: work });
test('a new list is only here until it is made, and then goes over whole', async () => {
  const { asked, making } = await made([one('b'), one('a')]);
  making.begin([one('a'), one('a')]); making.flip('b', { name: 'b' }); making.name = ' Rain ';
  expect(making.entries.map(({ work }) => work)).toEqual(['a', 'b']);
  making.move(making.entries[1]!, 0); making.layout = 'ranked';
  expect(making.entries.map(({ work }) => work)).toEqual(['b', 'a']); expect(asked).toEqual([]);
  expect(await making.make()).toBe('new');
  expect(asked).toEqual([['lists', { name: 'Rain', playlist: false, layout: 'ranked', mediaIds: ['b', 'a'] }]]);
  expect(making.on).toBe(false);
});
test('what is changed in a list that is there is kept one after the other, with the id the server gave', async () => {
  const { asked, making } = await made([one('a'), one('b')]);
  await making.edit('l'); making.put(one('c')); making.move(making.entries[2]!, 0); making.take('t-b'); await Bun.sleep(5);
  expect(asked).toEqual([['lists/l/items', { mediaId: 'c' }], ['lists/l/arrange', { entries: [{ id: 'real-c' }, { id: 't-a' }, { id: 't-b' }] }], ['lists/l/items', { entryId: 't-b' }]]);
  making.beside(true); making.beside(false); expect(making.on).toBe(false);
});
test('what a list is about goes along with its name, and can go again', async () => {
  const { asked, making } = await made([one('a')]);
  making.begin([one('a')]); making.name = 'Rain'; making.says('  For a wet evening '); await making.make();
  expect(asked).toEqual([['lists', { name: 'Rain', description: 'For a wet evening', playlist: false, layout: 'letters', mediaIds: ['a'] }]]);
  await making.edit('l'); making.says('Only at night'); making.says(' '); await Bun.sleep(5);
  expect(asked.slice(1)).toEqual([['lists/l', { name: 'Rain', description: 'Only at night' }], ['lists/l', { name: 'Rain', description: null }]]);
});
test('put away while changes still wait, they go out with the id the server gave', async () => {
  const { asked, making } = await made([one('a')]);
  await making.edit('l'); making.put(one('c')); await Bun.sleep(5);
  making.move(making.entries[1]!, 0); making.take('t-c'); making.beside(false); await Bun.sleep(5);
  expect(making.on).toBe(false);
  expect(asked.slice(1)).toEqual([['lists/l/arrange', { entries: [{ id: 'real-c' }, { id: 't-a' }] }], ['lists/l/items', { entryId: 'real-c' }]]);
});
test('put away, a new list waits as long as there is something in it', async () => {
  const { making } = await made();
  making.begin([one('a')]); making.beside(true); making.beside(false); expect(making.on).toBe(true);
  making.take('t-a'); making.beside(true); making.beside(false); expect(making.on).toBe(false);
});

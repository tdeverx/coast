import { expect, test } from 'bun:test';
import { compileRunes, moduleUrl } from './fixtures/ui-script';

type Answer = { items: { id: string }[]; page: number; pages: number; total: number };
type Pages = { items: { id: string }[]; known: boolean; left: boolean; busy: boolean; first(): Promise<void>; more(): void };
/** The list as the app has it, with these answers instead of a server. */
async function listOf(answers: Record<number, Answer>) {
  const asked: number[] = [], source = (await Bun.file('src/next/library/pages.svelte.ts').text())
    .replace(/^import .*client\.js';$/m, 'class ApiError extends Error {} const api = (path) => globalThis.__pages(path);');
  (globalThis as unknown as { __pages: (path: string) => Promise<Answer> }).__pages = async (path) => { asked.push(Number(path)); return answers[Number(path)]!; };
  const { Pages } = await import(moduleUrl(compileRunes(source))) as { Pages: new (list: { id: string; name: string; path: (page: number) => string }) => Pages };
  return { asked, pages: new Pages({ id: 'a', name: 'A', path: String }) };
}
const of = (page: number, pages: number, ...ids: string[]): Answer => ({ items: ids.map((id) => ({ id })), page, pages, total: 100 });

test('an answer with nothing in it is not the end while there is more', async () => {
  const { asked, pages } = await listOf({ 1: of(5, 12), 6: of(10, 12), 11: of(11, 12, 'x') });
  await pages.first();
  expect(asked).toEqual([1, 6, 11]); expect(pages.items.map(({ id }) => id)).toEqual(['x']); expect([pages.known, pages.left, pages.busy]).toEqual([true, true, false]);
});
test('a list that stays empty is read once to its end, and says so', async () => {
  const { asked, pages } = await listOf({ 1: of(5, 8), 6: of(8, 8) });
  await pages.first();
  expect(asked).toEqual([1, 6]); expect([pages.items.length, pages.known, pages.left]).toEqual([0, true, false]);
});
test('what moved up a page is there once, and the rest is still asked for', async () => {
  const { asked, pages } = await listOf({ 1: of(1, 3, 'a', 'b'), 2: of(2, 3, 'b'), 3: of(3, 3, 'c') });
  await pages.first(); pages.more(); await Bun.sleep(5);
  expect(asked).toEqual([1, 2, 3]); expect(pages.items.map(({ id }) => id)).toEqual(['a', 'b', 'c']); expect(pages.left).toBe(false);
});

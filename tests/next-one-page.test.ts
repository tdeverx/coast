import { expect, test } from 'bun:test';
import { asking, there, type Spec } from '../src/next/page/sheet';
import { cardAt, empty, keep, kept } from '../src/next/page/kept';
import { shownOf } from '../src/next/titles';

const row = (key: string, some = true): Spec => ({ key, name: key, as: 'cards', cards: some ? [{} as never] : [] });
const list = (key: string): Spec => ({ key, as: 'places' }), visit = (had: boolean): Spec => ({ key: 'rows', as: 'visit', visit: () => undefined as never, had });
const from = (rows: Spec[], near: string[] = [], filled: Record<string, boolean> = {}, open: string[] = []) => asking(rows, (key) => near.includes(key), (key) => filled[key], (key) => open.includes(key));

test('a row asks once the one above it is near', () => {
  const rows = [row('a'), row('b'), row('c')];
  expect(from(rows)).toEqual(['a']);
  expect(from(rows, ['a'])).toEqual(['a', 'b']);
  expect(from(rows, ['a', 'b'])).toEqual(['a', 'b', 'c']);
});
test('a row with nothing in it is passed over, but not before it has its answer', () => {
  const rows = [row('a', false), row('b'), row('c')];
  expect(there(rows[0]!)).toBe(false);
  expect(from(rows, [], {}, ['a'])).toEqual(['a']);
  expect(from(rows)).toEqual(['a', 'b']);
});
test('a row that asks for itself holds the next one back until it says whether it has something', () => {
  const rows = [list('a'), row('b')];
  expect(from(rows)).toEqual(['a']);
  expect(from(rows, [], { a: false })).toEqual(['a', 'b']);
  expect(from(rows, [], { a: true })).toEqual(['a']);
});
test('what stands under one picture across the page is let in with it', () => {
  const across = (item?: never): Spec => ({ key: 'a', as: 'across', item });
  expect(from([across({} as never), row('b'), row('c')])).toEqual(['a', 'b']);
  expect(from([across(), row('b')], [], {}, ['a'])).toEqual(['a']);
});
test('whoever comes back has all that was above the rows at once', () => {
  expect(from([list('a'), list('b'), visit(true)])).toEqual(['a', 'b', 'rows']);
  expect(from([list('a'), list('b'), visit(false)])).toEqual(['a']);
});
test('a page begins with what the card said, and nobody finds what someone else saw', () => {
  empty();
  shownOf({ id: 'm1', kind: 'movie', title: 'Far Shore', available: true, progress: 0, duration: 0, genres: [] } as never);
  expect(cardAt('/media/m1')?.name).toBe('Far Shore');
  keep('media/m1', { a: 1 });
  expect(kept<{ a: number }>('media/m1')).toEqual({ a: 1 });
  empty();
  expect(cardAt('/media/m1')).toBeUndefined();
  expect(kept('media/m1')).toBeUndefined();
});

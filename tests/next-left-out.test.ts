import { expect, test } from 'bun:test';
import type { MediaView } from '#lib/ui/types.js';
import { homes, sampleOf, samples } from '../src/next/card/samples';
import { featuredOf } from '../src/next/for-you/cards';
import { capped, most } from '../src/next/settings/backstage/waits';

const notes = (many: number) => Array.from({ length: many }, (_, at) => ({ id: `n${at}`, title: `Note ${at}` })), none = () => {};

test('Backstage in the sidebar shows the first few that wait, and the rest behind one row', () => {
  expect(capped(notes(most), most, false, none)).toHaveLength(most);
  const cut = capped(notes(5), 9, false, none);
  expect(cut.map(({ id }) => id)).toEqual(['n0', 'n1', 'n2', 'more']);
  expect(cut.at(-1)?.line).toBe('6 more waiting');
  // Opened, there can still be some that only stand on their own page.
  expect(capped(notes(5), 9, true, none).at(-1)?.line).toBe('4 more waiting');
  expect(capped(notes(5), 5, true, none)).toHaveLength(5);
});

test('a collection across the page is another one each day, and never a shelf with half the library on it', () => {
  const items = ['few', 'one', 'two', 'three', 'huge'].map((id) => ({ id }) as MediaView), counts = { few: 2, one: 3, two: 8, three: 20, huge: 400 };
  expect(featuredOf({ items, counts }, 0).map(({ id }) => id)).toEqual(['one', 'two', 'three']);
  expect(featuredOf({ items, counts }, 4).map(({ id }) => id)).toEqual(['two', 'three', 'one']);
  expect(featuredOf({ items: items.slice(0, 1), counts }, 7)).toEqual([]);
});

test('every kind of card has an example for everything it can be shown with', () => {
  for (const kind of Object.keys(homes) as (keyof typeof homes)[]) for (const { id } of samples) expect(sampleOf(kind, id, [], new Date('2026-01-02T12:00:00Z'))).toBeDefined();
});

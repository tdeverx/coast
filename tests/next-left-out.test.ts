import { expect, test } from 'bun:test';
import type { MediaView } from '#lib/ui/types.js';
import { homes, sampleOf, samples } from '../src/next/card/samples';
import { seasonOf } from '../src/next/for-you/within';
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

const part = (seasonNumber: number, episodeNumber: number, watched = false) => ({ id: `${seasonNumber}-${episodeNumber}`, seasonNumber, episodeNumber, watched }) as MediaView;
const at = (all: MediaView[]) => { const now = seasonOf(all); return now && [now.season, now.list[now.at]!.id, now.list.length]; };

test('a show under its feature opens in the season someone goes on with', () => {
  expect(at([])).toBeUndefined();
  expect(at([part(0, 1), part(1, 1), part(1, 2), part(2, 1)])).toEqual([1, '1-1', 2]);
  expect(at([part(1, 1, true), part(1, 2), part(2, 1)])).toEqual([1, '1-2', 2]);
  expect(at([part(1, 1, true), part(1, 2, true), part(2, 1), part(2, 2)])).toEqual([2, '2-1', 2]);
  // All of it seen starts over, and specials only stand there when there is nothing else.
  expect(at([part(1, 1, true), part(2, 1, true)])).toEqual([1, '1-1', 1]);
  expect(at([part(0, 1), part(0, 2)])).toEqual([0, '0-1', 2]);
});

test('every kind of card has an example for everything it can be shown with', () => {
  for (const kind of Object.keys(homes) as (keyof typeof homes)[]) for (const { id } of samples) expect(sampleOf(kind, id, [], new Date('2026-01-02T12:00:00Z'))).toBeDefined();
});

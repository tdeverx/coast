import { expect, test } from 'bun:test';
import { inOrder, type Issue } from '../src/lib/reading/pages';
import type { MediaCardPresentation } from '../src/lib/ui/types';
import { placeIn, reachedIn, readingHero, runLine } from '../src/next/reading/words';

const card = (title: string, more: Partial<MediaCardPresentation> = {}): MediaCardPresentation => ({ id: title, kind: 'comic', title, href: `/media/${title}`, workId: title, available: true, ...more }) as MediaCardPresentation;
const issue = (n: number, more: Partial<MediaCardPresentation> = {}): Issue => ({ id: String(n), number: String(n), card: card(`Tidewatch #${n}`, more), year: 2020 });
const read = { watched: true, trackingProgress: { unit: 'pages' as const, value: 28, total: 28 } }, half = { trackingProgress: { unit: 'pages' as const, value: 14, total: 28 } };

test('A series is in the order of its numbers, and what has none comes last', () => {
  const all = [['10'], ['9'], [null, 'Annual'], ['1.5'], ['2'], ['1']].map(([number, name], i) => ({ id: String(i), number: number ?? null, name: name ?? '' }));
  expect(inOrder(all).map(({ number }) => number)).toEqual(['1', '1.5', '2', '9', '10', null]);
  expect(inOrder([{ id: 'b', name: 'B', year: 2001 }, { id: 'a', name: 'A', year: 1999 }]).map(({ id }) => id)).toEqual(['a', 'b']);
});
test('Where someone is in a series', () => {
  const all = [issue(1, read), issue(2, half), issue(3), issue(4, { available: false })];
  expect(reachedIn(all)).toBe(1.5);
  expect(all.map((_, i) => placeIn(all, i))).toEqual(['Read', 'Page 14 of 28', '2020', 'Not in your library']);
  expect(reachedIn([issue(1, read)])).toBe(1);
  const fresh = [issue(1), issue(2)];
  expect(placeIn(fresh, 0)).toBe('Start here');
  expect(placeIn([issue(1, read), issue(2)], 1)).toBe('Read this next');
});
test('An issue without a name of its own goes by its series', () => {
  const series = { name: 'Tidewatch', all: 14, read: 5 };
  expect(readingHero('comic', { id: '6', number: '6', card: card('Tidewatch #6') }, series)).toMatchObject({ name: 'Tidewatch', path: ['Issue 6'], facts: ['5 of 14 read'] });
  expect(readingHero('comic', { id: '6', number: '6', card: card('The Lamp') }, series)).toMatchObject({ name: 'The Lamp', path: ['Tidewatch', 'Issue 6'] });
  expect(readingHero('book', { id: 'a', card: card('Moby-Dick', { kind: 'book' }), by: ['Herman Melville'], pages: 1 })).toMatchObject({ name: 'Moby-Dick', path: 'Herman Melville', facts: ['1 page'] });
});
test('The bar has a part for every issue', () => {
  const line = runLine({ id: 'x', name: 'Tidewatch', kind: 'comic', issues: [issue(1, read), issue(2, half), issue(3)], onlook: () => {} });
  expect(line.playing).toMatchObject({ at: 1.5, length: 3, title: 'Tidewatch' });
  expect(line.playing.what?.(2)).toMatchObject({ name: 'Issue 3', at: '3 of 3', rest: 'The last one' });
  expect(line).toMatchObject({ playing: { one: 'issue' }, pages: [{ id: 'back', disabled: true }] });
});

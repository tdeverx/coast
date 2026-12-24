import { expect, test } from 'bun:test';
import type { Yours } from '../card/yours.svelte';
import { firstOf, isIn, partsOf, viewsOf, type View } from './views';

const where = (now: Yours) => ([...new Set([...viewsOf(false), ...viewsOf(true)])] as View[]).filter((view) => isIn(view, now));

test('finished and dropped are only on a profile, favourites only on your own row', () => {
  expect(viewsOf(false)).toEqual(['continue', 'next', 'paused', 'later', 'favourites']);
  expect(viewsOf(true)).toEqual(['continue', 'next', 'paused', 'later', 'finished', 'dropped']);
});
test('what you are in the middle of is in one part', () => {
  expect(where({ left: 24 })).toEqual(['continue']);
  expect(where({ queued: true })).toEqual(['next']);
  expect(where({ left: 24, queued: true })).toEqual(['continue']);
  expect(where({ left: 24, paused: true })).toEqual(['paused']);
  expect(where({ left: 24, paused: true, hidden: true })).toEqual(['dropped']);
});
test('later, favourites and finished go beside it', () => {
  expect(where({ left: 24, saved: true, liked: true })).toEqual(['continue', 'later', 'favourites']);
  expect(where({ watched: true })).toEqual(['finished']);
  expect(where({ watched: true, hidden: true })).toEqual(['dropped']);
  expect(where({})).toEqual([]);
});
test('a part with nothing in it keeps its place, and the open one never shuts', () => {
  const parts = partsOf(viewsOf(false), [{ queued: true }], 'later');
  expect(parts.map(({ value }) => value)).toEqual(viewsOf(false));
  expect(parts.filter(({ disabled }) => !disabled).map(({ value }) => value)).toEqual(['next', 'later']);
  expect(firstOf(viewsOf(false), [{ queued: true }])).toBe('next');
  expect(firstOf(viewsOf(false), [{}])).toBeUndefined();
});

import { expect, test } from 'bun:test';
import { beside, nearest, onward } from './rests';

const cards = [0, 200, 400, 560];

test('a row that is let go of goes to the nearest card', () => {
  expect(nearest(cards, 90)).toBe(0);
  expect(nearest(cards, 110)).toBe(200);
  expect(nearest(cards, 999)).toBe(560);
  expect(nearest([], 30)).toBe(30);
});

test('the smallest step gets to the next card, a larger one as far as it says', () => {
  expect(onward(cards, 0, 40)).toBe(200);
  expect(onward(cards, 400, 360)).toBe(200);
  expect(onward(cards, 0, 390)).toBe(400);
});

test('at an end a step stays there', () => {
  expect(onward(cards, 560, 600)).toBe(560);
  expect(onward(cards, 0, -40)).toBe(0);
  // There and back again is where it began.
  expect(onward(cards, 200, 200)).toBe(200);
});

test('a row that stops at each card lets a swipe get no further than the one beside it', () => {
  expect(beside(cards, 210)).toEqual([0, 400]);
  expect(beside(cards, 0)).toEqual([0, 200]);
  expect(beside(cards, 560)).toEqual([400, 560]);
  expect(beside([], 30)).toEqual([30, 30]);
});

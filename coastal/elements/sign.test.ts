import { expect, test } from 'bun:test';
import { hands, part, pieces } from './sign-of';

test('a little is never nothing, and nearly all is never all', () => {
  expect(part(0)).toBe(0); expect(part(1)).toBe(1);
  expect(part(0.001)).toBeGreaterThan(0.03); expect(part(0.999)).toBeLessThan(1);
});
test('the pieces of a ring and what is open between them are the whole ring', () => {
  for (const of of [1, 2, 8]) { const { long, open } = pieces(of); expect(of * (long + open)).toBeCloseTo(1); expect(long).toBeGreaterThan(open); }
});
test('a clock shows the hour', () => {
  expect(hands(22.5)).toEqual({ short: 315, long: 180 });
  expect(hands(12).short).toBe(0);
});

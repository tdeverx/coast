import { expect, test } from 'bun:test';
import { firstOf, missed, misses } from './missing';

test('a picture that failed is passed over for a while, and asked for again after it', () => {
  const all = ['a://one', 'a://two', 'a://three'];
  expect(firstOf(all, 0, 1000)).toBe(0);
  missed('a://one', 1000);
  expect(misses('a://one', 2000)).toBe(true);
  expect(firstOf(all, 0, 2000)).toBe(1);
  missed('a://two', 2000); missed('a://three', 2000);
  expect(firstOf(all, 0, 3000)).toBe(3);
  expect(firstOf(all, 0, 1000 + 11 * 60_000)).toBe(0);
});

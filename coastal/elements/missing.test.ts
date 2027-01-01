import { expect, test } from 'bun:test';
import { again, firstOf, missed, misses } from './missing';

test('a picture that failed is passed over for a while, and asked for again after it', () => {
  const all = ['a://one', 'a://two', 'a://three'];
  expect(firstOf(all, 0, 1000)).toBe(0);
  missed('a://one', 1000);
  expect(misses('a://one', 2000)).toBe(true);
  expect(misses('a://one', 1000 + 11_000)).toBe(false);
  expect(firstOf(all, 0, 2000)).toBe(1);
  missed('a://two', 2000); missed('a://three', 2000);
  expect(firstOf(all, 0, 3000)).toBe(3);
  expect(firstOf(all, 0, 1000 + 11 * 60_000)).toBe(0);
});

test('a first failure is asked again soon, in every place at once, and a second one only after a while', () => {
  const src = 'a://starting', all = [src];
  expect(again(all, 0)).toBeUndefined();
  missed(src, 0); missed(src, 40); // the face of a row and the picture behind it
  expect(again(all, 4000)).toBe(6000);
  expect(misses(src, 9999)).toBe(true);
  expect(misses(src, 10_000)).toBe(false);
  missed(src, 10_100); missed(src, 10_150);
  expect(again(all, 10_200)).toBeUndefined();
  expect(misses(src, 10_100 + 9 * 60_000)).toBe(true);
  expect(misses(src, 10_100 + 11 * 60_000)).toBe(false);
  // Long after, it is a first time again.
  missed(src, 60 * 60_000);
  expect(misses(src, 60 * 60_000 + 11_000)).toBe(false);
});

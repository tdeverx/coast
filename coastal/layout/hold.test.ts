import { expect, test } from 'bun:test';
import { held, stack, togo } from './hold';

const high = (highs: Record<string, number>) => (id: string) => highs[id]!;
const was = stack(['a', 'b', 'c'], high({ a: 60, b: 110, c: 60 }));

test('the newest stands at the foot and the others on top of it', () => {
  expect([...was.under]).toEqual([['c', 0], ['b', 60], ['a', 170]]);
  expect([...was.over]).toEqual([['c', 60], ['b', 170], ['a', 230]]);
  expect(was.sum).toBe(230);
});

test('something new waits below the one that is held', () => {
  const now = stack(['a', 'b', 'c', 'd'], high({ a: 60, b: 110, c: 60, d: 80 }));
  expect(held(0, was.over, now.over, 'b')).toBe(80);
  expect(held(30, was.under, now.under, 'b')).toBe(110);
});

test('one that gets higher is held by its top or by its foot', () => {
  const now = stack(['a', 'b', 'c'], high({ a: 60, b: 130, c: 60 }));
  expect(held(40, was.over, now.over, 'b')).toBe(60);
  expect(held(40, was.under, now.under, 'b')).toBe(40);
});

test('nothing above it counts, it never goes past the newest, and one that is gone holds nothing', () => {
  expect(held(40, was.over, stack(['a', 'b', 'c'], high({ a: 200, b: 110, c: 60 })).over, 'b')).toBe(40);
  expect(held(20, was.over, stack(['a', 'b'], high({ a: 60, b: 110 })).over, 'b')).toBe(0);
  expect(held(20, was.over, was.over, undefined)).toBe(20);
  expect(held(20, was.over, stack(['a'], high({ a: 60 })).over, 'b')).toBe(20);
});

test('one on its way in has the rest of its height to go, and one that is there or unknown has none', () => {
  expect(togo(was, 'b', 30)).toBe(80);
  expect(togo(was, 'b', 112)).toBe(0);
  expect(togo(was, 'd', 0)).toBe(0);
});

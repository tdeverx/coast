import { expect, test } from 'bun:test';
import { LIVES, rise, riser, shareOf } from './rise';

const half = () => 0.5;
const after = (seconds: number, step: number, high = 900) => {
  const one = riser(half);
  for (let i = 0; i < Math.round(seconds / step); i++) rise(one, step, high);
  return one;
};

test('it only ever goes up, fast at first', () => {
  const one = riser(half);
  let last = 0, first = 0;
  for (let i = 0; i < 180; i++) { rise(one, 1 / 60, 900); expect(one.y).toBeLessThan(last); if (i === 0) first = -one.y; last = one.y; }
  expect(-one.y / 180).toBeLessThan(first / 2);
});
test('a slow computer sees it go the same way', () => {
  expect(after(2, 1 / 20).y).toBeCloseTo(after(2, 1 / 120).y, 3);
  expect(after(2, 1 / 20).x).toBeCloseTo(after(2, 1 / 120).x, 3);
});
test('it goes as far on every screen, for its height', () => {
  expect(after(2, 1 / 60, 450).y * 2).toBeCloseTo(after(2, 1 / 60, 900).y, 3);
});
test('it ends, and is out of sight by then', () => {
  const one = riser(half);
  let there = true;
  for (let t = 0; there && t < 10; t += 1 / 60) there = rise(one, 1 / 60, 900);
  expect(one.age).toBeGreaterThanOrEqual(LIVES);
  expect(shareOf(one).sharp).toBe(0);
});

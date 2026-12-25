import { expect, test } from 'bun:test';
import { around, guesses, lay, under } from './lazy';

const keys = (count: number) => Array.from({ length: count }, (_, i) => `${i}`);
const even = lay(keys(1000), () => 60, 16);

test('each one stands after the ones before it and their gaps', () => {
  expect(lay(['a', 'b', 'c'], (i) => [10, 20, 30][i]!, 4).at).toEqual([0, 14, 38, 72]);
});

test('finds what stands at a height', () => {
  expect(under(even, -50)).toBe(0);
  expect(under(even, 0)).toBe(0);
  expect(under(even, 75.9)).toBe(0);
  expect(under(even, 76)).toBe(1);
  expect(under(even, 1e9)).toBe(999);
  expect(under(lay([], () => 0, 16), 10)).toBe(0);
});

test('makes what is on and near the screen, however long the list', () => {
  const { first, last } = around(even, 38_000, 38_900, 450);
  expect(first).toBe(494);
  expect(last - first).toBeLessThan(26);
  expect(around(lay([], () => 0, 16), 0, 900, 450)).toEqual({ first: 0, last: 0 });
});

test('keeps what was made until it is far away', () => {
  const was = around(even, 38_000, 38_900, 450), on = around(even, 38_100, 39_000, 450, was);
  expect(on.first).toBe(was.first);
  expect(around(even, 38_000, 38_900, 450, on)).toEqual(on);
  const far = around(even, 60_000, 60_900, 450, on);
  expect(far).toEqual(around(even, 60_000, 60_900, 450));
});

test('never makes more than the screen and twice the reach at either side', () => {
  let made = around(even, 0, 900, 450);
  for (let top = 0; top < 70_000; top += 37) { made = around(even, top, top + 900, 450, made); expect(made.last - made.first).toBeLessThan(38); }
});

test('guesses a height from others of its kind, then from all', () => {
  const heights = guesses();
  expect(heights.guess('day', 50)).toBe(50);
  heights.learn('moment', 60); heights.learn('moment', 80);
  expect(heights.guess('moment', 50)).toBe(70);
  expect(heights.guess('day', 50)).toBe(70);
  heights.learn('day', 20);
  expect(heights.guess('day', 50)).toBe(20);
});

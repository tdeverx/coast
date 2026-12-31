import { expect, test } from 'bun:test';
import { acrossOf, boxed, heightAt, ridgeOf } from './draw';

const points = (d: string) => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)] as const);

test('a box goes round once and stays inside its sides', () => {
  const all = points(boxed(10, 20, 200, 100, 20)), turns = all.map(([x, y], i) => { const [nx, ny] = all[(i + 1) % all.length]!, [px, py] = all[(i + 2) % all.length]!; return (nx - x) * (py - ny) - (ny - y) * (px - nx); });
  expect(all.every(([x, y]) => x >= 10 && x <= 210 && y >= 20 && y <= 120)).toBe(true);
  // It only ever turns one way, so nothing in it crosses.
  expect(turns.every((turn) => turn > -1)).toBe(true);
});
test('a corner touches the circle it is named after in the middle', () => {
  const middle = points(boxed(0, 0, 400, 400, 20)).find(([x, y]) => x < 20 && Math.abs(x - y) < 0.2)!;
  expect(Math.hypot(20 - middle[0], 20 - middle[1])).toBeCloseTo(20, 0);
});
test('a box that is open goes on straight at its foot', () => expect(points(boxed(0, 0, 100, 60, 20, true)).slice(-2)).toEqual([[100, 60], [0, 60]]));
test('the mountain is as high at each top as it says, and climbs from one to the next', () => {
  const all = ridgeOf([30, 42, 58], 62);
  expect([30, 42, 58].map((hour) => Number(heightAt(all, hour / 62).toFixed(2)))).toEqual([0.62, 0.81, 1]);
  expect(heightAt(all, 10 / 62)).toBeLessThan(0.3);
  expect(heightAt(ridgeOf([12], 14), 12 / 14)).toBeCloseTo(1, 2);
});
test('things stand in as many columns as suit their shape', () => { expect(acrossOf(4, 1000, 500, 2)).toBe(2); expect(acrossOf(1, 1000, 500, 1)).toBe(1); });

import { expect, test } from 'bun:test';
import { LEAN, spotsOf } from './leaning';

const turned = (x: number, y: number) => { const a = -LEAN * 2 * Math.PI; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)] as const; };
test('the wall reaches past every corner, still and slid', () => {
  for (const [width, height] of [[462, 260], [320, 180], [640, 360]] as const) for (const open of [0, 0.5, 1]) {
    const spots = spotsOf(width, height, 8, 6, open), left = Math.min(...spots.map(({ x }) => x)), right = Math.max(...spots.map(({ x, width: w }) => x + w));
    for (const [cx, cy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const [x, y] = turned((cx * width) / 2, (cy * height) / 2);
      expect(x).toBeGreaterThan(left - 8); expect(x).toBeLessThan(right + 8);
      const near = spots.filter((one) => x >= one.x - 8 && x <= one.x + one.width + 8);
      expect(Math.min(...near.map((one) => one.y))).toBeLessThanOrEqual(y); expect(Math.max(...near.map((one) => one.y + one.height))).toBeGreaterThanOrEqual(y);
    }
  }
});
test('all six are on it, and without any there is no wall', () => {
  expect(new Set(spotsOf(462, 260, 8, 6).map(({ of }) => of)).size).toBe(6);
  expect(spotsOf(462, 260, 8, 0)).toEqual([]);
});

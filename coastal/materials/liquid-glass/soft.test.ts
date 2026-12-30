import { expect, test } from 'bun:test';
import { blurOf, gridOf, spread } from './vendor/capture/soft';

test('a blur is read with what is round it, in steps, and one nobody sees is none', () => {
  expect(blurOf('none', 1)).toBe(0); expect(blurOf('blur(0.6px)', 1)).toBe(0); expect(blurOf('saturate(0.5) blur(18px) brightness(0.8)', 1)).toBeCloseTo(18, -0.3);
  expect(blurOf('blur(4px)', 2)).toBeCloseTo(8, 5); expect(blurOf('none', 1, 4)).toBe(4); expect(blurOf('blur(3px)', 1, 4)).toBeCloseTo(5.66, 1);
});
test('a blurred picture has room to run out into on every side, by as much as its grid says', () => {
  const grid = gridOf({ x: 10, y: 20, width: 180, height: 90 }, 18);
  expect(grid).toEqual({ columns: 10, rows: 5, width: 16, height: 11, rect: { x: -44, y: -34, width: 288, height: 198 } });
});
test('the blur keeps the colour, spreads evenly to all sides, and loses nothing', () => {
  const size = 11, pixels = new Uint8ClampedArray(size * size * 4), at = (x: number, y: number) => [...pixels.slice((y * size + x) * 4, (y * size + x) * 4 + 4)];
  for (let y = 4; y < 7; y += 1) for (let x = 4; x < 7; x += 1) pixels.set([200, 100, 50, 255], (y * size + x) * 4);
  spread(pixels, size, size);
  expect(at(5, 5).slice(0, 3)).toEqual([200, 100, 50]); expect(at(3, 5)[3]).toBeGreaterThan(0); expect(at(3, 5)).toEqual(at(7, 5)); expect(at(5, 3)).toEqual(at(3, 5)); expect(at(0, 0)[3]).toBe(0);
  let much = 0; for (let i = 3; i < pixels.length; i += 4) much += pixels[i]!;
  expect(Math.abs(much / (9 * 255) - 1)).toBeLessThan(0.03);
});

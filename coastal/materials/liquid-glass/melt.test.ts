import { expect, test } from 'bun:test';
import { anyMelts, gapBetween } from './vendor/core/melt';

const at = (x: number, merge = 24, y = 0) => ({ rect: { x, y, width: 44, height: 44 }, merge });
test('two change each other only once they are close, and with a longer thread from further away', () => {
  expect(anyMelts([at(0), at(44 + 8)])).toBe(false);
  expect(anyMelts([at(0), at(44 + 7)])).toBe(true);
  expect(anyMelts([at(0, 48), at(44 + 8, 48)])).toBe(true);
  // The one that lets go first decides.
  expect(anyMelts([at(0, 48), at(44 + 8, 24)])).toBe(false);
});
test('one by itself has nothing to flow into, and neither has what overlaps when nothing flows', () => {
  expect(anyMelts([])).toBe(false); expect(anyMelts([at(0)])).toBe(false);
  expect(anyMelts([at(0, 0), at(10, 0)])).toBe(false);
  expect(anyMelts([at(0), at(200), at(204, 24, 20)])).toBe(true);
});
test('how far apart two stand counts in the direction that keeps them apart', () => {
  expect(gapBetween(at(0).rect, at(60, 24, 100).rect)).toBe(56);
  expect(gapBetween(at(0).rect, at(10).rect)).toBeLessThan(0);
});

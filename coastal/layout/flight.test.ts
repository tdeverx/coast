import { expect, test } from 'bun:test';
import { landed } from './flight.svelte';

test('near the small player both have the picture, and further away only the large one', () => {
  expect(landed(0)).toBe(1);
  expect(landed(0.06)).toBeCloseTo(0.5);
  for (const far of [0.25, 0.6, 1, 1.05]) expect(landed(far)).toBeLessThan(0.001);
});
test('it is held all the way, so it never goes on by itself', () => {
  for (let out = 0.01; out <= 1.1; out += 0.01) { expect(landed(out)).toBeGreaterThan(0); expect(landed(out)).toBeLessThan(1); }
});

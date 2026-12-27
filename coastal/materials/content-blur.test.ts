import { expect, test } from 'bun:test';
import { curve } from '../tokens/materials';
import { most, parts, sigmas } from './content-blur';
import { progressiveRamp } from './liquid-glass/vendor/render/progressive';

test('what is in a box blurs along the one curve, all of it there at every place', () => {
  for (let step = 0; step <= 200; step += 1) {
    const found = parts(step / 200), wanted = (most * progressiveRamp(step / 200, curve)) ** 2;
    expect(found.reduce((sum, one) => sum + one, 0)).toBeCloseTo(1, 6);
    expect(Math.min(...found)).toBeGreaterThanOrEqual(-1e-9);
    expect(found.reduce((sum, one, i) => sum + one * [0, ...sigmas][i]! ** 2, 0)).toBeCloseTo(wanted, 4);
  }
  expect(parts(0)[0]).toBe(1);
  expect(parts(1).at(-1)).toBeCloseTo(1, 6);
});

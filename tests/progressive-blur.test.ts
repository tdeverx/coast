import { expect, test } from 'bun:test';
import { progressiveTintBands } from '../src/lib/ui/materials/progressive-blur';

test('four tint layers fade across overlapping ranges with 25-point differences in opacity', () => {
  const bands = progressiveTintBands(4, 0.9);
  expect(bands.map(({ start, end }) => [start, end])).toEqual([[0, 36.25], [16.25, 60.5], [39, 81.75], [63.25, 100]]);
  expect(bands.map(band => Math.round(band.opacity * 100))).toEqual([15, 40, 65, 90]);
  expect(1 - bands.reduce((transparency, band) => transparency * (1 - band.opacity), 1)).toBeCloseTo(0.98215, 5);
});

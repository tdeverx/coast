import { expect, test } from 'bun:test';
import { blackFadeGradient, scrimStops } from '../src/lib/ui/materials/black-fade';
import { progressiveBlurBands, progressiveTintSteps, progressiveTintStops } from '../src/lib/ui/materials/progressive-blur';

test('the scrim concentrates stops at the clear edge and retains the requested peak', () => {
  const stops = scrimStops();
  expect(stops[0]).toEqual({ position: 0, opacity: 0 });
  expect(stops.at(-1)).toEqual({ position: 100, opacity: 1 });
  expect(stops[6]).toEqual({ position: 25, opacity: 0.125 });
  expect(stops.every(({ position, opacity }, index) => !index ||
    position > stops[index - 1].position && opacity > stops[index - 1].opacity)).toBe(true);
  expect(blackFadeGradient('top', 'var(--canvas)', 0.9).endsWith('var(--canvas) 90.000%, transparent) 100.000%)')).toBe(true);
});

test('the tint preview controls stop count independently of the two blur layers', () => {
  expect(progressiveTintStops(4).split(', ')).toHaveLength(4);
  expect(progressiveTintStops(NaN).split(', ')).toHaveLength(progressiveTintSteps.default);
  const bands = progressiveBlurBands(2);
  expect(bands.map(({ start, end }) => [start, end])).toEqual([[0, 60.5], [39, 100]]);
  expect(bands[0].strength).toBeCloseTo(0.22);
  expect(bands[1].strength).toBe(1);
});

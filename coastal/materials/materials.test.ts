import { expect, test } from 'bun:test';
import { blur, curve } from '../tokens/materials';
import { progressiveRamp } from './liquid-glass/vendor/render/progressive';
import { drawn, fade } from './materials';

test('the darkening follows the curve of the blur', () => {
  expect(blur.progressiveCurve).toBe(curve);
  const stops = [...fade('right', 'var(--to)').matchAll(/([\d.]+)%, transparent\) ([\d.]+)%/g)];
  // The glass reads no more than this out of a mask.
  expect(stops.length).toBe(16);
  for (const [, amount, at] of stops) expect(Number(amount) / 100).toBeCloseTo(progressiveRamp(Number(at) / 100, blur.progressiveCurve!), 3);
});

test('every blur follows the one curve, whatever it is for and however far it goes on past the screen', () => {
  for (const words of [false, true]) for (const over of [0, 48]) {
    const { optics } = drawn('blur', 'right', undefined, undefined, 1, { words, over });
    expect(optics).toMatchObject({ progressiveCurve: curve, progressiveOver: over });
  }
});

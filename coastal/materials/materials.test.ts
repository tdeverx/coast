import { expect, test } from 'bun:test';
import { blur, curve } from '../tokens/materials';
import { progressiveRamp } from './liquid-glass/vendor/render/progressive';
import { blurs, drawn, fade, runsOutBlurred, seen } from './materials';
import { theme, untouched } from './theme';
import { adaptMaterial } from './liquid-glass/vendor/core/adapt';
import { resolveMaterial, tuneMaterial } from './liquid-glass/vendor/core/material';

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

test('no blur ever tints, darkens or blurs by itself for what is behind it', () => {
  for (const words of [false, true]) for (const share of [0, 0.5, 1]) for (const sliver of [undefined, [64, 1]] as const) for (const falloff of [undefined, 'left'] as const) {
    const { material, adaptive, optics, tint } = drawn('blur', 'bottom', falloff, undefined, share, { words, sliver });
    expect(adaptive).toBe(false);
    expect(tint).toBeUndefined();
    const plain = resolveMaterial({ kind: material!, appearance: 'dark', width: 400, height: 90, tint: null });
    // Without `adaptive` it is never told what is behind it. This is all it is then, and also over the brightest and busiest page.
    const still = tuneMaterial(adaptMaterial(plain, null, 'dark'), optics);
    expect(still).toMatchObject({ dim: 0, frost: 0, tint: null, shadow: null });
  }
});

test('what scrolls away runs out in a blur only while there is one', () => {
  // The kit starts without any blur, and an app that wants one says so.
  expect(blurs.none).toBe(true);
  blurs.away = true;
  try {
    expect(runsOutBlurred()).toBe(false);
    blurs.none = false;
    expect(runsOutBlurred()).toBe(true);
    blurs.none = true;
    expect(runsOutBlurred()).toBe(false);
    blurs.none = false; blurs.progressive = false;
    expect(runsOutBlurred()).toBe(false);
  } finally { blurs.away = false; blurs.none = true; blurs.progressive = true; }
});

test('the glass above a plain body is told all of what the page draws', () => {
  theme.secondary = { ...untouched, kind: 'plain', blur: 40, border: 100, gradient: 200, shadow: 50 };
  const { plain: made } = drawn('glass'), { optics, unshown } = seen(made!, [0, 0, 0, 0.5], () => 0.4), whole = tuneMaterial(resolveMaterial({ kind: 'clear', appearance: 'dark', width: 400, height: 400, tint: null }), optics);
  expect(unshown!()).toBe(0.4);
  expect(whole).toMatchObject({ frost: 40, pull: 0, tint: [0, 0, 0, 0.5], tintFlat: true });
  for (const [there, here] of [[whole.shine, made!.light.shine], [whole.sheen, made!.light.sheen], [whole.hairline, made!.light.outline], [whole.shadow!.color[3], made!.light.shadow]]) expect(there).toBeCloseTo(here!, 5);
  theme.secondary = untouched;
});

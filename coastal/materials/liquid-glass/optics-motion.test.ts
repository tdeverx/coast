import { expect, test } from 'bun:test';
import { clear, glass } from '../../tokens/materials';
import { mixOptics } from './optics-motion';

test('starts and ends on the look itself', () => {
  expect(mixOptics(glass, clear, 0)).toBe(glass);
  expect(mixOptics(glass, clear, 1)).toBe(clear);
});
test('nothing jumps on the way, also what one look leaves out', () => {
  let before = mixOptics(glass, clear, 0.0001);
  for (let step = 1; step <= 100; step += 1) {
    const now = mixOptics(glass, clear, Math.min(0.9999, step / 100));
    for (const [key, value] of Object.entries(now)) {
      const last: unknown = before[key as keyof typeof before];
      if (typeof value !== 'number' || typeof last !== 'number') continue;
      expect(Number.isFinite(value), key).toBe(true);
      const span = Math.abs(((mixOptics(glass, clear, 0.9999) as Record<string, unknown>)[key] as number) - ((mixOptics(glass, clear, 0.0001) as Record<string, unknown>)[key] as number));
      expect(Math.abs(value - last), key).toBeLessThanOrEqual(span * 0.02 + 1e-9);
    }
    before = now;
  }
});
test('patterns fade out before another fades in', () => {
  const a = { textureStyle: 1, frostTexture: 1 }, b = { textureStyle: 4, frostTexture: 1 };
  expect(mixOptics(a, b, 0.4)).toMatchObject({ textureStyle: 1 });
  expect(mixOptics(a, b, 0.5).frostTexture).toBe(0);
  expect(mixOptics(a, b, 0.6)).toMatchObject({ textureStyle: 4 });
});
test('a colour laid on it comes and goes by its strength alone', () => {
  const laid = { ...clear, cover: [0.2, 0.4, 0.6, 0.5] as const };
  expect(mixOptics(clear, laid, 0.5).cover).toEqual([0.2, 0.4, 0.6, 0.25]);
  expect(mixOptics(laid, clear, 0.5).cover).toEqual([0.2, 0.4, 0.6, 0.25]);
});

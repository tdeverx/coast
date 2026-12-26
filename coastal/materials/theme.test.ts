import { afterEach, expect, test } from 'bun:test';
import { plain } from '../tokens/materials';
import { drawn } from './materials';
import { apart, leastInk, over, READS, type Colour } from './readable';
import { leastOpacity, theme, untouched } from './theme';

afterEach(() => { theme.primary = untouched; theme.secondary = untouched; theme.tint = 'light'; });

test('put back, both materials are the glass they were', () => {
  for (const name of ['glass', 'clear'] as const) {
    const first = drawn(name);
    expect(first.plain).toBeUndefined();
    expect(first.tint).toBeUndefined();
    theme.primary = theme.secondary = { ...untouched, kind: 'blur', opacity: 90 };
    expect(drawn(name).plain).toBeDefined();
    theme.primary = theme.secondary = { ...untouched };
    expect(drawn(name)).toEqual(first);
    expect(drawn(name).optics).toBe(first.optics);
  }
});
test('each of the two is changed by itself', () => {
  theme.secondary = { kind: 'blur', tinted: false, blur: 12, opacity: 80 };
  expect(drawn('glass').plain).toMatchObject({ blur: 12, opacity: 80 });
  expect(drawn('clear').plain).toBeUndefined();
  theme.primary = { kind: 'opacity', tinted: false, blur: 12, opacity: 70 };
  expect(drawn('clear').plain).toMatchObject({ blur: 0, opacity: 70 });
});
test('a progressive blur is neither of them', () => {
  const before = drawn('blur');
  theme.primary = theme.secondary = { ...untouched, kind: 'opacity' };
  expect(drawn('blur')).toEqual(before);
});
test('a lighter tint needs more of a body under it', () => {
  expect(leastOpacity({ tinted: false })).toBe(plain.opacity.least);
  expect(leastOpacity({ tinted: true })).toBe(plain.opacity.tinted);
  theme.tint = 'dark';
  expect(leastOpacity({ tinted: true })).toBe(plain.opacity.least);
});
test('words can be read on white through the thinnest body', () => {
  const ink: Colour = [0.95, 0.95, 0.97, 1], canvas: Colour = [0, 0, 0, 1], white: Colour = [1, 1, 1, 1];
  for (const opacity of [plain.opacity.least, plain.opacity.start, plain.opacity.most]) {
    const share = leastInk(ink, canvas, opacity), ground = over([0, 0, 0, opacity / 100], white);
    expect(share).toBeLessThan(100);
    expect(apart(over([ink[0], ink[1], ink[2], share / 100], ground), ground)).toBeGreaterThanOrEqual(READS);
  }
  expect(leastInk(ink, canvas, plain.opacity.most)).toBeLessThan(leastInk(ink, canvas, plain.opacity.least));
});

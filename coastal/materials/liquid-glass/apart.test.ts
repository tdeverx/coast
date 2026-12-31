import { expect, test } from 'bun:test';
import type { SurfaceFrame } from './vendor/protocol';
import { isBeside } from './vendor/render/renderer';

const at = (id: number, x: number, more: Partial<SurfaceFrame> = {}) => ({ id, rank: id, screen: { x, y: 0, width: 170, height: 256 }, ...more }) as SurfaceFrame;
const beside = (a: SurfaceFrame, b: SurfaceFrame) => isBeside(a, b, new Map([a, b].map((one) => [one.id, one])));
test('the glass on one card is not behind the glass on the next', () => {
  expect(beside(at(1, 0, { apart: 1 }), at(2, 187, { apart: 2 }))).toBe(true);
});
test('on the same card, or where two cards lie on each other, it still is', () => {
  expect(beside(at(1, 0, { apart: 1 }), at(2, 187, { apart: 1 }))).toBe(false);
  expect(beside(at(1, 0, { apart: 1 }), at(2, 100, { apart: 2 }))).toBe(false);
});
test('what is no card, like the search over them, still sees them', () => {
  expect(beside(at(1, 0, { apart: 1 }), at(2, 187))).toBe(false);
});

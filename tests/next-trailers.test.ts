import { expect, test } from 'bun:test';
import { partOf } from '../src/next/card/film';

test('what the companion measured reaches the kit in px or in shares', () => {
  expect(partOf({ Width: 1920, Height: 800, X: 0, Y: 140 })).toEqual({ x: 0, y: 140, width: 1920, height: 800 });
  expect(partOf({ left: 0, top: 0.125, right: 0, bottom: 0.125 })).toEqual({ x: 0, y: 0.125, width: 1, height: 0.75, of: { width: 1, height: 1 } });
  expect(partOf(null)).toBeUndefined();
});

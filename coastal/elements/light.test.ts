import { expect, test } from 'bun:test';
import { darkFor } from './light';

test('only a light picture gets a dark behind its words', () => {
  expect(darkFor(0)).toBe(0);
  expect(darkFor(0.42)).toBe(0);
  expect(darkFor(0.6)).toBeCloseTo(0.5);
  expect(darkFor(1)).toBe(1);
});

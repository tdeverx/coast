import { expect, test } from 'bun:test';
import { layered } from './turning.svelte';

test('at the start the next one is out of sight and the one before is whole', () => {
  for (const way of [1, -1] as const) expect(layered(0, way)).toMatchObject({ edge: way, dims: 1, old: 1, next: 0, shade: 0 });
});

test('at the end the next one is in its place, its picture too', () => {
  for (const way of [1, -1] as const) { const { edge, held, next, old } = layered(1, way); expect([edge + 0, held + 0, next, old]).toEqual([0, 0, 1, 0]); }
});

test('a spring that goes past the end leaves no gap', () => {
  expect(layered(1.08, 1)).toEqual(layered(1, 1));
  expect(layered(-0.05, -1)).toEqual(layered(0, -1));
});

test('the next picture goes the same way as its edge, and slower', () => {
  const { edge, held } = layered(0.5, 1);
  expect(edge + held).toBeGreaterThan(0);
  expect(edge + held).toBeLessThan(edge);
});

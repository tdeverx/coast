import { expect, test } from 'bun:test';
import { flies, through } from './flight.svelte';

test('it flies between the two, and at either end each has its own', () => {
  expect([0, 0.01, 0.5, 0.99, 1, 1.003].map(flies)).toEqual([false, true, true, true, false, false]);
});
test('the frame shows the large picture where that is, also while the frame is lifted', () => {
  const large = { left: 100, top: 40, width: 800, height: 450 }, frame = { left: 640, top: 20, width: 330, height: 180 };
  for (const scale of [1, 1.1]) {
    const seen = through(large, frame, scale);
    expect(frame.left + seen.left * scale).toBeCloseTo(large.left);
    expect(frame.top + seen.top * scale).toBeCloseTo(large.top);
    expect(seen.width * scale).toBeCloseTo(large.width);
    expect(seen.height * scale).toBeCloseTo(large.height);
  }
});

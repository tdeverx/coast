import { expect, test } from 'bun:test';
import { armOf, ringAt, ringsOf } from './vinyl';

test('a song twice as long is a ring twice as wide, and they fill the record', () => {
  const [one, two] = ringsOf([100, 200]);
  expect((two!.out - two!.in) / (one!.out - one!.in)).toBeCloseTo(2);
  expect(one!.out).toBe(95);
  expect(two!.in).toBeCloseTo(36);
});
test('finds the song under a pointer, and nothing on the label or past the edge', () => {
  const rings = ringsOf([100, 200]);
  expect(ringAt(rings, 90)).toBe(0);
  expect(ringAt(rings, 40)).toBe(1);
  expect(ringAt(rings, 10)).toBeUndefined();
  expect(ringAt(rings, 99)).toBeUndefined();
});
test('the end of the arm lies as far from the middle as it was asked to', () => {
  for (const far of [90, 60, 40]) {
    const turn = (armOf(far) * Math.PI) / 180, x = 190 - Math.sin(turn) * 112, y = 12 + Math.cos(turn) * 112;
    expect(Math.hypot(x - 100, y - 100)).toBeCloseTo(far);
  }
});

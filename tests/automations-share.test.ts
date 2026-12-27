import { expect, test } from 'bun:test';
import { share, type Sharing } from '../src/lib/automations/share';

const set: Sharing = { cap: 100, most: 80, least: 4, split: 'evenly', full: 'new-ones-wait' };
const some = (...wants: number[]) => wants.map((wants, i) => ({ id: `${i}`, wants }));
const given = (...from: Parameters<typeof share>) => [...share(...from).values()].map((one) => Math.round(one * 10) / 10);

test('alone someone gets up to the most, and never more than the film needs', () => {
  expect(given(some(120), set)).toEqual([80]);
  expect(given(some(12), set)).toEqual([12]);
});
test('what one does not need goes to the others', () => {
  expect(given(some(100, 100), set)).toEqual([50, 50]);
  expect(given(some(100, 10, 100), set)).toEqual([45, 10, 45]);
});
test('never more than there is for everyone, and nobody inside under the least', () => {
  for (let many = 1; many <= 40; many++) {
    const all = given(some(...Array.from({ length: many }, (_, i) => 5 + ((i * 37) % 90))), set);
    expect(all.reduce((sum, one) => sum + one, 0)).toBeLessThanOrEqual(100 + many * 0.05);
    for (const one of all) expect(one === 0 || one >= 4).toBe(true);
  }
});
test('when it is full the last ones wait, or everyone gets less', () => {
  expect(given(some(50, 50, 50), { ...set, cap: 8 })).toEqual([4, 4, 0]);
  expect(given(some(50, 50, 50, 50), { ...set, cap: 8, full: 'lower-everyone' })).toEqual([2, 2, 2, 2]);
});
test('standing gives a smaller part of what is left over', () => {
  const [good, low] = given([{ id: 'a', wants: 200, standing: 'good' }, { id: 'b', wants: 200, standing: 'low' }], { ...set, split: 'by-standing', most: 200 });
  expect(good).toBeGreaterThan(low! * 3);
  expect(good! + low!).toBeCloseTo(100, 0);
});

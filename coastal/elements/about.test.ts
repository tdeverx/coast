import { describe, expect, test } from 'bun:test';
import { acrossOf, isBig, isBroad, spansOf } from './about';

const singles = (many: number) => Array.from({ length: many }, () => false);

describe('squares', () => {
  test('every row is full, whatever is in it', () => {
    for (let many = 1; many <= 12; many++) for (const broad of [singles(many), [true, ...singles(many)], [...singles(many), true, false]]) for (const across of [3, acrossOf(broad, true), acrossOf(broad, false)]) {
      const spans = spansOf(broad, across);
      expect(spans).toHaveLength(broad.length);
      let at = 0;
      for (const span of spans) { at += span; expect(at).toBeLessThanOrEqual(across); if (at === across) at = 0; }
      expect(at).toBe(0);
    }
  });
  test('beside a picture they stand three high, without one two', () => {
    expect([1, 3, 6, 9].map((many) => acrossOf(singles(many), true))).toEqual([1, 1, 2, 3]);
    expect([2, 6, 10].map((many) => acrossOf(singles(many), false))).toEqual([1, 3, 5]);
  });
  test('one more beside each other where fewer would leave a long one', () => {
    expect(acrossOf(singles(7), true)).toBe(4);
    expect(spansOf(singles(7), 4)).toEqual([1, 1, 1, 1, 2, 1, 1]);
    // The last one is not alone, and two in a row share it.
    expect(spansOf(singles(7), 3)).toEqual([1, 1, 1, 1, 2, 2, 1]);
    expect(spansOf(singles(6), 4)).toEqual([1, 1, 1, 1, 2, 2]);
  });
  test('a control has the room of two, and so has what is long', () => {
    expect(isBroad({ value: '4K' })).toBe(false);
    expect(isBroad({ value: 'Paperback, printed again for its thirtieth year' })).toBe(true);
    expect(acrossOf([true], true)).toBe(2);
  });
  test('only short words are as large as a title', () => {
    expect(['4K', '20 July 2001', 'Japanese'].map(isBig)).toEqual([true, true, true]);
    expect(['Documentary', 'One, Two and quite a few more'].map(isBig)).toEqual([false, false]);
  });
});

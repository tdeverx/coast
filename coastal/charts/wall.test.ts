import { expect, test } from 'bun:test';
import { fits, type WallItem } from './wall';

const items: WallItem[] = [{ id: 'a', wide: 380, tall: true }, { id: 'b', wide: 270 }, { id: 'c', wide: 150 }, { id: 'd', wide: 420 }, { id: 'e', wide: 310, tall: true }, { id: 'f', wide: 540 }];
for (const width of [358, 640, 1000, 1500]) test(`every line fills a wall of ${width}, and nothing lies on anything else`, () => {
  const { places, lines } = fits(items, width, 16), all = [...places.values()];
  expect(places.size).toBe(items.length);
  for (let line = 0; line < lines; line += 1) {
    const row = all.filter((one) => one.line <= line && line < one.line + one.lines).sort((a, b) => a.x - b.x);
    expect(row[0].x).toBe(0);
    expect(row.at(-1)!.x + row.at(-1)!.wide).toBeCloseTo(width, 3);
    row.slice(1).forEach((one, i) => expect(one.x - row[i].x - row[i].wide).toBeCloseTo(16, 3));
  }
});
test('nothing on it takes no room', () => expect(fits([], 500, 16).lines).toBe(0));
test('on a narrow wall a small one before one that fills a line gets a line of its own', () => {
  const { places } = fits([{ id: 'small', wide: 172 }, { id: 'big', wide: 360, tall: true }], 360, 16);
  expect(places.get('small')).toEqual({ x: 0, wide: 360, line: 0, lines: 1 });
  expect(places.get('big')).toEqual({ x: 0, wide: 360, line: 1, lines: 2 });
});

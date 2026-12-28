import { expect, test } from 'bun:test';
import { placeOf, stretchOf } from './run-out';

const all = { top: 0, right: 300, bottom: 800, left: 0 }, row = (top: number, high = 60) => ({ top, bottom: top + high, left: 20, right: 280 });

test('A stretch stands in from the edge it runs out at', () => {
  expect(stretchOf('top', all, 48, 108)).toEqual({ ...all, top: 48, bottom: 156 });
  expect(stretchOf('bottom', all, 48, 108)).toEqual({ ...all, bottom: 752, top: 644 });
  expect(stretchOf('left', all, 0, 100)).toEqual({ ...all, left: 0, right: 100 });
  expect(stretchOf('right', all, 0, 100)).toEqual({ ...all, right: 300, left: 200 });
});

test('Only what stands in the stretch, or past it, runs out', () => {
  const top = stretchOf('top', all, 48, 108), bottom = stretchOf('bottom', all, 48, 108);
  expect(placeOf('top', top, row(156))).toBeUndefined();
  expect(placeOf('top', top, row(155))).toBeDefined();
  expect(placeOf('top', top, row(-100))).toBeDefined();
  expect(placeOf('bottom', bottom, row(584))).toBeUndefined();
  expect(placeOf('bottom', bottom, row(585))).toBeDefined();
});

test('The curve stays where it is on the page, wherever a part stands and however large it is drawn', () => {
  const top = stretchOf('top', all, 48, 108), at = (y: number, scale = 1) => placeOf('top', top, row(y), scale)![1] * scale + y;
  expect(at(100)).toBeCloseTo(at(20), 6);
  // Half as large, a px in the part is half a px on the page.
  const [, down] = placeOf('top', top, row(100), 0.5)!, [, whole] = placeOf('top', top, row(100))!;
  expect((down - whole)).toBeCloseTo(48 - 100, 6);
});

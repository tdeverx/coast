import { expect, test } from 'bun:test';
import { reaches, seenAt } from './reaches';

const piece = (box: { x: number; y: number; width: number; height: number }, wide = box.width, high = box.height) =>
  ({ offsetWidth: wide, offsetHeight: high, getBoundingClientRect: () => box }) as unknown as HTMLElement;

test('a piece is where its box is, until its glass says otherwise', () => {
  const node = piece({ x: 100, y: 50, width: 379, height: 44 });
  expect(seenAt(node)).toEqual({ x: 100, y: 50, width: 379, height: 44 });
  reaches(node, { x: -8, y: -1, width: 395, height: 46 }, { width: 379, height: 44 });
  expect(seenAt(node)).toEqual({ x: 92, y: 49, width: 395, height: 46 });
});

test('in something lifted it is as much larger as that is', () => {
  const node = piece({ x: 0, y: 0, width: 200, height: 80 }, 100, 40);
  reaches(node, { x: -5, y: 0, width: 110, height: 40 }, { width: 100, height: 40 });
  expect(seenAt(node)).toEqual({ x: -10, y: 0, width: 220, height: 80 });
});

test('what the glass said of another size no longer counts', () => {
  const node = piece({ x: 0, y: 0, width: 300, height: 44 });
  reaches(node, { x: -8, y: -1, width: 395, height: 46 }, { width: 379, height: 44 });
  expect(seenAt(node)).toEqual({ x: 0, y: 0, width: 300, height: 44 });
});

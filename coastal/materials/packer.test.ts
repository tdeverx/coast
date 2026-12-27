import { expect, test } from 'bun:test';
import { Packer } from './liquid-glass/vendor/render/renderer';

/** What a picture of For You takes, at two px a point: a tall edge, the hero's blur, and the small glass around them. */
const hero: [number, number][] = [[312, 1700], [1824, 1224], [216, 500], [216, 344], [328, 168], [280, 88], [274, 88], [758, 88], [88, 144], [88, 88], [88, 88], [88, 88]];

test('nothing the packer places overlaps or sticks out', () => {
  const pieces = [...hero, ...Array.from({ length: 60 }, (_, n): [number, number] => [20 + (n * 37) % 300, 20 + (n * 53) % 210])];
  const packer = new Packer(2432, 4096), placed: [number, number, number, number][] = [];
  for (const [w, h] of pieces) {
    const spot = packer.place(w, h);
    expect(spot).not.toBeNull();
    const [x, y] = spot!;
    expect(x + w <= 2432 && y + h <= 4096 && x >= 0 && y >= 0).toBe(true);
    for (const [a, b, c, d] of placed) expect(x >= c || x + w <= a || y >= d || y + h <= b).toBe(true);
    placed.push([x, y, x + w, y + h]);
  }
  expect(packer.used).toBe(Math.max(...placed.map(([, , , bottom]) => bottom)));
});

test('the room under a low piece is used before a new row is', () => {
  const packer = new Packer(2432, 4096);
  for (const [w, h] of hero) packer.place(w, h);
  expect(packer.used).toBe(1700);
});

test('what does not fit is not placed, and a reset starts over', () => {
  const packer = new Packer(100, 100);
  expect(packer.place(101, 10)).toBeNull();
  expect(packer.place(100, 60)).toEqual([0, 0]);
  expect(packer.place(100, 60)).toBeNull();
  packer.reset();
  expect(packer.place(100, 60)).toEqual([0, 0]);
});

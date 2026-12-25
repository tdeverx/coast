import { expect, test } from 'bun:test';
import { fits, within, zoomed } from './roam';

const room = { x: 16, y: 116, width: 1000, height: 600 };
test('what fits stands in the middle, no bigger than life', () => expect(fits({ x: -180, y: 0, width: 360, height: 200 }, room)).toEqual({ x: 516, y: 316, zoom: 1 }));
test('what does not fit is drawn smaller, until all of it is in the room', () => {
  const { x, y, zoom } = fits({ x: -1000, y: 0, width: 2000, height: 400 }, room);
  expect([x - 1000 * zoom, x + 1000 * zoom, y, zoom]).toEqual([16, 1016, 316, 0.5]);
});
test('zooming keeps the point under the hand where it is', () => {
  const from = { x: 500, y: 100, zoom: 0.5 }, at = { x: 700, y: 300 }, to = zoomed(from, 1, at);
  expect([(at.x - to.x) / to.zoom, (at.y - to.y) / to.zoom]).toEqual([(at.x - from.x) / from.zoom, (at.y - from.y) / from.zoom]);
});
test('it never gets so small or so big that it is lost', () => expect([within(0), within(1), within(9)]).toEqual([0.2, 1, 2]));

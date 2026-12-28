import { expect, test } from 'bun:test';
import { around, turnOf, unturned, upright } from './vendor/core/turn';
import { DisplayList } from './vendor/render/display-list';
import type { Item, Rect, Turn } from './vendor/protocol';

const matrix = (turn: number, scale = 1) => `matrix(${[Math.cos(turn), Math.sin(turn), -Math.sin(turn), Math.cos(turn)].map((one) => one * scale).join(', ')}, 12, -4)`;
const near = (a: Rect, b: Rect) => { for (const side of ['x', 'y', 'width', 'height'] as const) expect(a[side]).toBeCloseTo(b[side], 6); };

test('how far CSS turns something, and nothing for what also leans, flips or has depth', () => {
  expect(turnOf(matrix(0.19, 1.4), 'none')).toBeCloseTo(0.19, 6);
  expect(turnOf(matrix(-0.1), '45deg')).toBeCloseTo(Math.PI / 4 - 0.1, 6);
  expect(turnOf('none', '180deg')).toBeCloseTo(Math.PI, 6);
  expect(turnOf('matrix3d(0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)', 'none')).toBeCloseTo(Math.PI / 2, 6);
  for (const straight of ['none', 'matrix(1, 0, 0, 1, 5, 5)', 'matrix(-1, 0, 0, 1, 0, 0)', 'matrix(1, 0, 0.4, 1, 0, 0)', 'matrix(1, 0.2, -0.2, 2, 0, 0)', 'matrix3d(0.9, 0, 0.4, 0, 0, 1, 0, 0, -0.4, 0, 0.9, 0, 0, 0, 0, 1)']) expect(turnOf(straight, 'none')).toBe(0);
  expect(turnOf('none', 'x 30deg')).toBe(0);
});

test('a turned poster is found again from the upright box round it, whatever the turn', () => {
  const poster = { x: 40, y: 30, width: 173, height: 260 };
  for (const angle of [0.188, -0.05, 0.7, Math.PI / 4, 1.2, Math.PI / 2, 2.5, Math.PI]) {
    const turn: Turn = { angle, x: 126.5, y: 160 };
    near(upright(around(poster, turn), turn, () => 260), poster);
    // Also what stands somewhere in it, like a line of words.
    const line = { x: 52, y: 200, width: 90, height: 18 };
    near(upright(around(line, turn), turn, () => 18), line);
  }
  expect(unturned(...([10, 0] as const), { angle: Math.PI / 2, x: 0, y: 0 }).map((one) => Math.round(one) + 0)).toEqual([0, -10]);
});

test('glass beside a turned poster is drawn again where that reaches, and a turn alone counts', () => {
  const list = new DisplayList(), atlas = { generation: 0, release() {}, put() {} } as never;
  const item = (angle: number): Item => ({ kind: 'box', key: 1, owner: 0, order: 0, scroller: 0, clip: 0, opacity: 1, rect: { x: 0, y: 0, width: 100, height: 200 }, radii: [0, 0, 0, 0], fill: [1, 0, 0, 1], border: [0, 0, 0, 0], borderColor: [0, 0, 0, 0], shadows: [], ...(angle ? { turn: { angle, x: 50, y: 100 } } : {}) });
  const say = (one: Item) => list.apply({ reset: false, scrollers: [], clips: [], upsert: [one], remove: [], bitmaps: [], releaseBitmaps: [], backdrop: [0, 0, 0, 0] }, atlas);
  const beside = () => list.pageStamp([125, 90, 145, 110], new Float32Array(4));
  say(item(0));
  const before = beside();
  say(item(Math.PI / 2));
  expect(beside()).toBeGreaterThan(before);
});

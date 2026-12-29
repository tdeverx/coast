import { expect, test } from 'bun:test';
import { outOf } from './out';

const free = { left: 20, top: 100, right: 1420, bottom: 880 }, large = { width: 640, height: 360 };
const card = (left: number, top: number) => ({ left, top, width: 160, height: 240 });

test('grows from the middle of its card where there is room', () => expect(outOf(card(600, 400), large, free)).toEqual({ left: 360, top: 340 }));
test('goes sideways only as far as the screen makes it', () => {
  expect(outOf(card(40, 400), large, free).left).toBe(20);
  expect(outOf(card(1240, 400), large, free).left).toBe(780);
});
test('moves down on the screen, but never below the tops of its row', () => {
  expect(outOf(card(600, 120), large, free).top).toBe(100);
  expect(outOf(card(600, 60), large, free).top).toBe(60);
});
test('moves up on the screen, but never above the feet of its row', () => {
  expect(outOf(card(600, 620), large, free).top).toBe(520);
  expect(outOf(card(600, 700), large, free).top).toBe(580);
});
test('lower than its row, it stays inside it', () => {
  const low = { width: 400, height: 200 };
  expect(outOf(card(600, 20), low, free).top).toBe(60);
  expect(outOf(card(600, 800), low, free).top).toBe(800);
});

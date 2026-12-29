import { expect, test } from 'bun:test';
import { createHandling } from '../renderers/awards/live/handling.js';

const thrown = (material: string, fps = 60, seconds = 6, idle = 0) => {
  const hand = createHandling();
  hand.rest.pitch = 0.08;
  hand.use(material); hand.place(0);
  hand.grab(0.5, 0.4);
  for (let i = 0; i <= 8; i++) hand.drag(0.14, 0.01, i * 12);
  hand.release(8 * 12);
  const first = hand.state.yawSpeed, path: number[] = [];
  let bend = 0;
  for (let i = 0; i < seconds * fps; i++) { hand.step(1 / fps, { idle, swaying: 0 }); path.push(hand.state.yaw); bend = Math.max(bend, Math.abs(hand.state.curl)); }
  return { hand, first, path, bend, end: hand.state.yaw };
};

test('it goes on with the speed of the hand', () => {
  const { first } = thrown('metal');
  expect(first).toBeGreaterThan(10);
  expect(first).toBeLessThan(13);
});
test('a hand that stopped first does not throw', () => {
  const hand = createHandling();
  hand.grab(0, 0);
  for (let i = 0; i < 6; i++) hand.drag(0.2, 0, i * 12);
  hand.release(400);
  expect(hand.state.yawSpeed).toBe(0);
});
test('metal goes on the longest, and all of them slow down', () => {
  const metal = thrown('metal'), board = thrown('board'), paper = thrown('paper');
  expect(metal.end).toBeGreaterThan(board.end * 1.5);
  expect(metal.end).toBeGreaterThan(paper.end * 1.5);
  for (const { hand, first } of [metal, board, paper]) expect(Math.abs(hand.state.yawSpeed)).toBeLessThan(first / 4);
});
test('a card and a ticket come to rest on one of their sides', () => {
  for (const material of ['board', 'paper']) expect(Math.abs(Math.sin(thrown(material, 60, 12).end))).toBeLessThan(0.02);
});
test('only sheets bend, and paper far more than a card', () => {
  expect(thrown('metal').bend).toBe(0);
  expect(thrown('paper').bend).toBeGreaterThan(thrown('board').bend * 3);
  expect(thrown('paper').bend).toBeLessThan(0.6);
});
test('it feels the same at 30, 60 and 120 frames a second', () => {
  for (const material of ['metal', 'board', 'paper']) {
    const ends = [30, 60, 120].map((fps) => thrown(material, fps).end);
    expect(Math.max(...ends) - Math.min(...ends)).toBeLessThan(0.1);
  }
});
test('it falls asleep, unless it turns by itself', () => {
  for (const material of ['metal', 'board', 'paper']) {
    expect(thrown(material, 60, 40).hand.step(1 / 60, { idle: 0, swaying: 0 })).toBe(false);
  }
  const coin = thrown('metal', 60, 40, 0.2).hand;
  expect(coin.step(1 / 60, { idle: 0.2, swaying: 0 })).toBe(true);
  expect(coin.state.yawSpeed).toBeCloseTo(0.2, 1);
});
test('landing ends at the side it was sent to', () => {
  for (const material of ['metal', 'board', 'paper']) {
    const hand = createHandling();
    hand.use(material); hand.place(-Math.PI / 2); hand.land(Math.PI * 4);
    for (let i = 0; i < 60 * 8; i++) hand.step(1 / 60, { idle: 0, swaying: 0 });
    expect(Math.abs(hand.state.yaw - Math.PI * 4)).toBeLessThan(0.03);
  }
});

import { expect, test } from 'bun:test';
import { createPressMachine } from './vendor/motion/press';

const run = (nudges: [number, number, boolean?][], size: [number, number] = [72, 44]) => {
  const machine = createPressMachine();
  machine.size(...size);
  for (const nudge of nudges) machine.nudge(...nudge);
  const middles: number[] = [], widths: number[] = [];
  let frame = machine.advance(1 / 120), count = 0;
  while (frame.moving && count++ < 600) {
    middles.push(frame.body.x + frame.body.width / 2 - size[0] / 2);
    widths.push(frame.body.width);
    frame = machine.advance(1 / 120);
  }
  return { middles, widths, last: frame.body, count };
};

test('a nudge goes along, comes back past its place and ends exactly in it', () => {
  const { middles, last, count } = run([[300, 0]]);
  expect(Math.max(...middles)).toBeGreaterThan(2);
  expect(Math.min(...middles)).toBeLessThan(-0.5);
  expect(last).toEqual({ x: 0, y: 0, width: 72, height: 44 });
  expect(count).toBeLessThan(300);
});

test('pulled it stretches along its way, hit it is squashed first', () => {
  expect(run([[-300, 0]]).widths[4]).toBeGreaterThan(72);
  expect(run([[300, 0, true]]).widths[4]).toBeLessThan(72);
});

test('however many arrive at once, it goes no further than a press', () => {
  const { middles } = run([[5000, 0, true], [5000, 0, true], [5000, 0, true]]);
  expect(Math.max(...middles)).toBeLessThan(16);
});

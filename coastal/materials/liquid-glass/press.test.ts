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

test('with little room it gives no more than that, lifted, pressed or pulled', () => {
  const machine = createPressMachine();
  machine.size(250, 60);
  machine.room(4);
  const settle = () => { for (let i = 0; i < 400; i++) machine.advance(1 / 120); return machine.advance(1 / 120).body; };
  machine.hover(true);
  expect(settle().x).toBeGreaterThanOrEqual(-4.01);
  machine.press({ x: 125, y: 30 });
  expect(settle().x).toBeCloseTo(-4, 1);
  machine.move({ x: 900, y: 30 });
  const { x, width } = settle();
  expect(x + width).toBeLessThan(258);
});

test('however many arrive at once, it goes no further than a press', () => {
  const { middles } = run([[5000, 0, true], [5000, 0, true], [5000, 0, true]]);
  expect(Math.max(...middles)).toBeLessThan(16);
});

test('glass that goes along bounces as what it goes along with, not as something of its own size', () => {
  const places = (size: { width: number; height: number }) => {
    const machine = createPressMachine();
    machine.size(size.width, size.height);
    machine.nudge(-400, 0, false, { width: 360, height: 60 });
    return Array.from({ length: 80 }, () => { const { body } = machine.advance(1 / 120); return [body.x + body.width / 2 - size.width / 2, body.height / size.height]; });
  };
  const pill = places({ width: 360, height: 60 }), circle = places({ width: 60, height: 60 });
  circle.forEach(([place, tall], i) => { expect(place).toBeCloseTo(pill[i][0], 3); expect(tall).toBeCloseTo(pill[i][1], 3); });
});

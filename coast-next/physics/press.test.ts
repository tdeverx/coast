import { expect, test } from 'bun:test';
import { createPressMachine as kit } from '../../coastal/materials/liquid-glass/vendor/motion/press';
import { createModelMachine } from './model';
import { createSameMachine } from './press';

type Machine = ReturnType<typeof kit>;
const hand = (machine: Machine, w: number, h: number) => {
  machine.size(w, h);
  const run = (steps: number) => Array.from({ length: steps }, () => { const { body } = machine.advance(1 / 120); return [body.x + body.width / 2 - w / 2, body.y + body.height / 2 - h / 2, body.width - w, body.height - h]; });
  machine.hover(true); const all = run(40);
  machine.press({ x: w, y: h / 2 }); all.push(...run(40));
  machine.move({ x: w + 100, y: h / 2 }); all.push(...run(40));
  machine.release(); all.push(...run(60));
  machine.nudge(400, 0, true); all.push(...run(90));
  machine.hover(false); all.push(...run(90));
  return all;
};
const close = (a: number[][], b: number[][]) => a.forEach((step, i) => step.forEach((value, j) => expect(value).toBeCloseTo(b[i][j], 4)));

test('the round button moves exactly as it does today', () => close(hand(createSameMachine(), 44, 44), hand(kit(), 44, 44)));
test('and everything else moves exactly as the round button', () => {
  const button = hand(kit(), 44, 44);
  for (const [w, h] of [[28, 28], [126, 44], [360, 60], [450, 200], [360, 202]]) close(hand(createSameMachine(), w, h), button);
});

test('small glass moves exactly as today, whichever rule large glass gets', () => {
  for (const power of [0, 1 / 3]) for (const [w, h] of [[28, 28], [44, 44], [110, 44]]) close(hand(createModelMachine(power), w, h), hand(kit(), w, h));
});
/** [px wider when pressed, how much further than its rest it falls back as a share of that, and when it does]. */
const lift = (machine: Machine, w: number, h: number) => {
  machine.size(w, h); machine.press();
  const wide = () => machine.advance(1 / 240).body.width - w;
  for (let i = 0; i < 960; i += 1) wide();
  const up = wide(); machine.release();
  const back = Array.from({ length: 480 }, wide), low = Math.min(...back);
  return [up, -low / up, back.indexOf(low) / 240];
};
test('large glass goes as far and swings on as small glass does', () => {
  const small = lift(kit(), 110, 44);
  for (const [w, h] of [[360, 60], [344, 194], [900, 400]]) lift(createModelMachine(0), w, h).forEach((value, i) => expect(value).toBeCloseTo(small[i], 1));
});
test('eight times as long goes twice as far, takes 1.41 times as long and swings on just as much', () => {
  const [up, over, late] = lift(kit(), 110, 44), large = lift(createModelMachine(1 / 3), 960, 400);
  expect(large[0]).toBeCloseTo(2 * up, 1); expect(large[1]).toBeCloseTo(over, 2); expect(large[2] / late).toBeCloseTo(Math.SQRT2, 1);
});
test('and nothing jumps where the kit changes its rule', () => {
  for (const power of [0, 1 / 3]) expect(Math.abs(lift(createModelMachine(power), 121, 44)[0] - lift(createModelMachine(power), 119, 44)[0])).toBeLessThan(0.1);
});

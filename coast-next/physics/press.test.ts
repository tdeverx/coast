import { expect, test } from 'bun:test';
import { createPressMachine as kit } from '../../coastal/materials/liquid-glass/vendor/motion/press';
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

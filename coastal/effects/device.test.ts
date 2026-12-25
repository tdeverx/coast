import { expect, test } from 'bun:test';
import { struggleMeter } from './device';

const run = (meter: ReturnType<typeof struggleMeter>, from: number, frames: number, gap: number) => {
  let said = 0, at = from;
  for (let i = 0; i < frames; i++) { at += gap; if (meter.frame(at)) said++; }
  return { said, at };
};

test('a device that keeps up is never told off, nor one that stumbles once', () => {
  const meter = struggleMeter();
  let { said, at } = run(meter, 0, 2000, 1000 / 60);
  expect(said).toBe(0);
  ({ said, at } = run(meter, at, 1, 900));
  ({ said } = run(meter, at, 2000, 1000 / 60));
  expect(said).toBe(0);
});

test('three slow stretches in a row are one step, and a good one between them starts the count again', () => {
  const meter = struggleMeter();
  let { said, at } = run(meter, 0, 81, 50);
  expect(said).toBe(0);
  ({ said, at } = run(meter, at, 240, 1000 / 60));
  ({ said, at } = run(meter, at, 60, 50));
  expect(said).toBe(0);
  ({ said } = run(meter, at, 80, 50));
  expect(said).toBe(1);
});

test('time nobody was looking is not slow', () => {
  const meter = struggleMeter();
  let at = 0, said = 0;
  for (let i = 0; i < 400; i++) { at += 6000; if (meter.frame(at)) said++; }
  expect(said).toBe(0);
});

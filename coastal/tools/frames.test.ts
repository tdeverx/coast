import { expect, test } from 'bun:test';
import { frameCounter } from './frames';

const run = (counter: ReturnType<typeof frameCounter>, from: number, frames: number, gap: number) => {
  for (let i = 0; i < frames; i += 1) counter.frame(from + i * gap);
  return from + (frames - 1) * gap;
};

test('a steady screen reads as its own rate', () => {
  const at60 = frameCounter(), at120 = frameCounter();
  run(at60, 0, 200, 1000 / 60);
  run(at120, 0, 400, 1000 / 120);
  expect(at60.read()).toEqual({ fps: 60, longest: 17 });
  expect(at120.read()).toEqual({ fps: 120, longest: 8 });
});

test('one long pause stays readable after the rate is back, then goes', () => {
  const counter = frameCounter();
  let at = run(counter, 0, 60, 1000 / 60);
  at = run(counter, at + 1200, 180, 1000 / 60);
  expect(counter.read()).toEqual({ fps: 60, longest: 1200 });
  run(counter, at + 1000 / 60, 600, 1000 / 60);
  expect(counter.read().longest).toBe(17);
});

test('time spent on another tab is not a slow frame', () => {
  const counter = frameCounter();
  const at = run(counter, 0, 60, 1000 / 60);
  counter.restart();
  run(counter, at + 5000, 60, 1000 / 60);
  expect(counter.read()).toEqual({ fps: 60, longest: 17 });
});

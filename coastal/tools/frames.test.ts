import { expect, test } from 'bun:test';
import { frameCounter, pauseRecord, told } from './frames';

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

test('a pause is written down with what ran in it and what the page saw', () => {
  const record = pauseRecord(2);
  record.frame(0);
  record.ran(0, 5, 'tick');
  record.frame(16);
  record.ran(16, 900, 'draw');
  record.ran(16, 40, 'tick');
  record.saw('scrolled');
  record.saw('scrolled');
  record.frame(1216);
  record.frame(1232);
  record.frame(65232);
  record.frame(65532);
  expect(record.read().map(told)).toEqual(['64.0 s at 0:01, script 0 ms', '1.2 s at 0:00, script 940 ms in draw, scrolled']);
});

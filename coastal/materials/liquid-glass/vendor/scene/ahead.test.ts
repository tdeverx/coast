import { expect, test } from "bun:test";
import { ahead, createAhead } from "./ahead";

test("a page that moves steadily is drawn one picture ahead, and one at rest where it is", () => {
  ahead.on = true;
  const guess = createAhead();
  let now = 0, top = 0, last: [number, number] = [0, 0];
  for (let i = 0; i < 10; i += 1) { now += 1000 / 60; top += 20; last = guess.read(now, 0, top); }
  expect(last).toEqual([0, 20]);
  for (let i = 0; i < 4; i += 1) { now += 1000 / 60; last = guess.read(now, 0, top); }
  expect(last).toEqual([0, 0]);
  now += 1000; top += 300;
  expect(guess.read(now, 0, top)).toEqual([0, 0]);
  ahead.on = false;
});

test("off, nothing is guessed", () => {
  const guess = createAhead();
  let now = 0, top = 0, last: [number, number] = [0, 0];
  for (let i = 0; i < 10; i += 1) { now += 1000 / 60; top += 20; last = guess.read(now, 0, top); }
  expect(last).toEqual([0, 0]);
});

import { expect, test } from 'bun:test';
import { fittedIn } from './fitted';

const bar = (height: number) => ({ x: 0, y: 0, width: 300, height }), button = { x: 248, y: 8, width: 44, height: 44 };

test('while it fits nothing happens', () => {
  expect(fittedIn(button, bar(60), 8)).toBeUndefined();
  expect(fittedIn(button, bar(80), 8)).toBeUndefined();
});

test('in a bar that gets lower it keeps the same gap on every side', () => {
  for (const height of [58, 50, 44]) {
    const { scale, x, y } = fittedIn(button, bar(height), 8)!, size = 44 * scale, middle = { x: 270 + x, y: 30 + y };
    expect(middle.y - size / 2).toBeCloseTo(8);
    expect(height - middle.y - size / 2).toBeCloseTo(8);
    expect(300 - middle.x - size / 2).toBeCloseTo(8);
  }
});

test('at the start of the bar it stays at the start', () => {
  const { scale, x } = fittedIn({ ...button, x: 8, width: 100 }, bar(44), 8)!;
  expect(58 + x - 50 * scale).toBeCloseTo(8);
});

test('what stands further down is left alone', () => expect(fittedIn({ ...button, y: 200 }, bar(44), 8)).toBeUndefined());

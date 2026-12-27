import { expect, test } from 'bun:test';
import { fitted, stepsOf } from './panels';

const page = (panels: [number, number, number, number][]) => ({ art: '', wide: 1000, high: 1500, panels });
test('goes over every panel in order, and a page without any is one step', () => {
  const steps = stepsOf([page([]), page([[0, 0, 500, 700], [500, 0, 500, 700]])]);
  expect(steps.map(({ page }) => page)).toEqual([0, 1, 1]);
  expect(steps[2]!.place.x).toBe(steps[1]!.left + 500);
});
test('all of a panel is in sight, in the middle', () => {
  const { scale, x, y } = fitted({ x: 1200, y: 100, wide: 400, high: 200 }, { wide: 800, high: 800 });
  expect(scale).toBe(2);
  expect(x + (1200 + 200) * scale).toBe(400);
  expect(y + (100 + 100) * scale).toBe(400);
});

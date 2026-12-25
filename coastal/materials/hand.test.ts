import { expect, test } from 'bun:test';
import { handSpeed } from './hand';
import { stretched } from './liquid-glass/vendor/motion/physics';

test('a finger that lets go hands on its last speed, and none once it rested', () => {
  const hand = handSpeed();
  [0, 0.1, 0.2, 0.3].forEach((to, i) => hand.at(to, 1000 + i * 20));
  expect(hand.speed(1060)).toBeCloseTo(5, 5);
  expect(hand.speed(1200)).toBe(0);
  hand.letGo();
  expect(hand.letGo()).toBeUndefined();
});

test('what stands in glass stretches along, and no further than under a hand', () => {
  expect(stretched(360, 360, 360, 60)).toBe(1);
  expect(stretched(362, 360, 360, 60)).toBeCloseTo(362 / 360, 5);
  const most = 1 - stretched(84, 360, 360, 60);
  expect(most).toBeGreaterThan(0.02);
  expect(most * 360).toBeLessThan(16);
});

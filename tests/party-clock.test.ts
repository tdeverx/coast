import { expect, test } from 'bun:test';
import { partyClock } from '../src/lib/playback/synced/clock';
import { followRate } from '../src/lib/playback/synced/model';

test('one slow answer does not move the party', () => {
  const clock = partyClock();
  // Coast is 5 seconds ahead. Each answer says what time it is when it leaves.
  clock.heard(6_020, 1_000, 1_040);
  expect(clock.offset).toBe(5_000);
  clock.heard(11_000, 3_000, 9_000);
  expect(clock.offset).toBe(5_000);
  clock.heard(16_010, 11_000, 11_020);
  expect(clock.offset).toBe(5_000);
});
test('the quickest answer counts for a minute, and until there is a better one', () => {
  const clock = partyClock();
  expect(clock.offset).toBe(0);
  clock.heard(3_000, 1_000, 3_000);
  expect(clock.offset).toBe(1_000);
  clock.heard(5_020, 5_000, 5_040);
  expect(clock.offset).toBe(0);
  clock.heard(70_300, 70_000, 70_400);
  expect(clock.offset).toBe(100);
});
test('a clock that was set is followed at once, and an answer without a time is not', () => {
  const clock = partyClock();
  clock.heard(1_010, 1_000, 1_020);
  clock.heard(3_610_200, 10_000, 10_400);
  expect(clock.offset).toBe(3_600_000);
  clock.heard(NaN, 11_000, 11_001);
  expect(clock.offset).toBe(3_600_000);
});
test('a player keeps the speed it catches up with until it is there', () => {
  expect(followRate(0.2)).toBe(1);
  expect(followRate(0.2, false, 1.03)).toBe(1.03);
  expect(followRate(0.05, false, 1.03)).toBe(1);
  expect(followRate(-0.2, false, 0.97)).toBe(0.97);
  // Past it, it does not turn round for a little.
  expect(followRate(-0.2, false, 1.03)).toBe(1);
});

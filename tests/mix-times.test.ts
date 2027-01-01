// When everything in someone's own mix is on, as the guide, its card and the player say it.
import { expect, test } from 'bun:test';
import { timesOf, type On } from '../src/next/mix/times';

const on = (key: string, minutes: number) => ({ key, of: key, minutes, item: { id: key } }) as unknown as On;

test('each begins where the one before ends, and the first began as long ago as they are in it', () => {
  const now = Date.UTC(2027, 0, 1, 20), times = timesOf([on('a', 24), on('b', 100), on('c', 30)], 600, now);
  expect(times.map(({ on, from, to }) => [on.key, (from - now) / 60_000, (to - now) / 60_000])).toEqual([['a', -10, 14], ['b', 14, 114], ['c', 114, 144]]);
});
test('while nothing plays all of it moves along with the clock', () => {
  const list = [on('a', 24), on('b', 24)], one = timesOf(list, 60, 0), later = timesOf(list, 60, 5000);
  expect(later.map(({ from }, i) => from - one[i]!.from)).toEqual([5000, 5000]);
  expect(timesOf([], 0, 0)).toEqual([]);
});

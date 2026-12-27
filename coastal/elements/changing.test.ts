import { expect, test } from 'bun:test';
import { slots } from './changing';

const reels = (from: string, to: string) => slots(from, to)?.map(({ reel }) => reel.map((one) => one || '_').join('')).join(' ');
test('every digit goes past those between, down for less and up for more', () => {
  expect(reels('38 min', '37 min')).toBe('3 87   m i n');
  expect(reels('37 min', '41 min')).toBe('34 78901   m i n');
  expect(reels('S2 E4', 'S2 E6')).toBe('S 2   E 456');
});
test('a number that gets longer or shorter has a place that comes or goes', () => {
  expect(reels('9%', '11%')).toBe('_1 901 %');
  expect(reels('11%', '9%')).toBe('1_ 109 %');
  expect(slots('9%', '11%')!.map(({ from, to }) => [from, to])).toEqual([[undefined, 0], [0, 1], [1, 2]]);
  expect(reels('4.5', '5')).toBe('45 ._ 5_');
  expect(reels('0.9', '1.1')).toBe('01 . 901');
});
test('a place never turns more than twice, and ends where it should', () => {
  const [, , last] = slots('Page 12', 'Page 318')!.slice(-3);
  expect(last!.reel.length).toBeLessThanOrEqual(20);
  expect([last!.reel[0], last!.reel.at(-1)]).toEqual(['2', '8']);
});
test('the time turns one way, also past a full hour', () => {
  expect(reels('22:45', '23:00')).toBe('2 23 : 4567890 567890');
});
test('it always starts and ends with what is said', () => {
  const all = ['0', '7', '10', '99', '100', '1005', '3.5', '12.25', '0.0'];
  for (const from of all) for (const to of all) if (from !== to) expect([0, -1].map((at) => slots(from, to)!.map(({ reel }) => reel.at(at)).join(''))).toEqual([from, to]);
});
test('when more than a number changed nothing is counted', () => {
  for (const [from, to] of [['9 min', 'Watched'], ['59 min', '2 hr'], ['Friday', 'Today'], ['8 of 8', '8 of 8']] as const) expect(slots(from, to)).toBeUndefined();
});

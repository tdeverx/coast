import { expect, test } from 'bun:test';
import { counting, ends, falls, shared } from './words';

test('what two texts begin and end with alike stays, wherever it goes', () => {
  expect(ends('38 min', '37 min')).toEqual([[0, 0], [2, 2], [3, 3], [4, 4], [5, 5]]);
  expect(ends('10 min', '9 min')).toEqual([[2, 1], [3, 2], [4, 3], [5, 4]]);
  expect(ends('aa', 'aaa')).toEqual([[0, 0], [1, 1]]);
});
test('letters both have are found in order, and a space alone is none', () => {
  expect(shared('Downloading', 'Downloaded').map(([at]) => 'Downloading'[at]).join('')).toBe('Downloadd'.slice(0, 8));
  expect(shared('a b', 'c d')).toEqual([]);
});
test('less goes down, more goes up, by the number that changed', () => {
  expect(falls('S2 E5', 'S2 E4')).toBe(true);
  expect(falls('S2 E4', 'S2 E5')).toBe(false);
  expect(falls('9 min', 'Watched')).toBe(false);
});
test('it only counts when nothing but a number changed', () => {
  const says = counting('64%', '100%')!;
  expect([says(0), says(0.5), says(1), says(1.02)]).toEqual(['64%', '82%', '100%', '100%']);
  expect(counting('3.5', '4.5')!(0.5)).toBe('4.0');
  expect(counting('9 min', 'Watched')).toBeUndefined();
  expect(counting('9 min', '2 hr')).toBeUndefined();
});

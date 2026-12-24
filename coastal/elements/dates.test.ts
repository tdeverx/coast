import { expect, test } from 'bun:test';
import { partsOf, read, say, stepped, wrong } from './dates';

test('dates are read as people write them, and there has to be such a day', () => {
  expect(read('date', '24 december 2026')).toBe('2026-12-24');
  expect(read('date', '3 sept 2026')).toBe('2026-09-03');
  expect(read('date', '2028-02-29')).toBe('2028-02-29');
  for (const no of ['29 February 2027', '31 April 2026', '1 Smarch 2026', '1 ma']) expect(read('date', no)).toBeUndefined();
  expect(read('month', 'May 2026')).toBe('2026-05');
  expect(read('time', '8:05')).toBe('08:05');
  expect(read('time', '24:00')).toBeUndefined();
  expect(read('time', '  ')).toBe('');
  expect(say('date', '2026-12-04')).toBe('4 December 2026');
});
test('what is wrong is said in the same words', () => {
  expect(wrong('date', '2026-01-01', { min: '2026-02-01' })).toBe('1 February 2026 or later');
  expect(wrong('time', '20:10', { step: 900 })).toBe('Not one of the steps');
  expect(wrong('time', '20:15', { step: 900 })).toBe('');
  expect(wrong('month', undefined)).toBe('Write it as Month YYYY');
});
test('one part at a time', () => {
  expect(partsOf('date', '4 December 2026').map(({ name }) => name)).toEqual(['day', 'month', 'year']);
  expect(stepped('date', '2026-12-31', 'day', 1)).toBe('2027-01-01');
  expect(stepped('date', '2026-01-31', 'month', 1)).toBe('2026-02-28');
  expect(stepped('month', '2026-01', 'month', -1)).toBe('2025-12');
  expect(stepped('time', '23:45', 'minute', 1, { step: 900 })).toBe('23:00');
  expect(stepped('date', '2026-12-24', 'day', 1, { max: '2026-12-24' })).toBeUndefined();
});

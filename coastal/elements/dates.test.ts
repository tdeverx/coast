import { afterEach, beforeEach, expect, test } from 'bun:test';
import { partsOf, read, say, stepped, wrong } from './dates';
import { writeAs } from './written';

beforeEach(() => writeAs('en-GB'));
afterEach(() => writeAs());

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
test('an American browser has the month first and a clock of twelve hours, and either way is read', () => {
  writeAs('en-US');
  expect([say('date', '2026-12-04'), say('month', '2026-12'), say('time', '20:30'), say('time', '00:05'), say('time', '20:30:15')]).toEqual(['December 4, 2026', 'December 2026', '8:30 PM', '12:05 AM', '20:30:15']);
  expect(wrong('time', undefined)).toBe('Write it as H:mm AM');
  for (const browser of ['en-US', 'en-GB']) {
    writeAs(browser);
    expect([read('date', 'December 4, 2026'), read('date', '4 December 2026'), read('time', '8:30 pm'), read('time', '12:05 a.m.'), read('time', '20:30'), read('time', '13:00 PM')]).toEqual(['2026-12-04', '2026-12-04', '20:30', '00:05', '20:30', undefined]);
  }
  expect(partsOf('date', 'December 4, 2026').map(({ name }) => name)).toEqual(['month', 'day', 'year']);
  expect(partsOf('time', '8:30 PM')).toEqual([{ name: 'hour', start: 0, end: 1 }, { name: 'minute', start: 2, end: 4 }, { name: 'half', start: 5, end: 7 }]);
  expect(stepped('time', '20:30', 'half', 1)).toBe('08:30');
});

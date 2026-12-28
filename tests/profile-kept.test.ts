import { expect, test } from 'bun:test';
import { longestRun } from '../src/lib/profile/kept';

test('the longest run stays the longest, over months and leap days, and the newest of two', () => {
  expect(longestRun([])).toBeUndefined();
  expect(longestRun(['2024-02-29', '2024-02-28', '2024-03-01', '2024-03-01', '2024-03-05'])).toEqual({ many: 3, first: '2024-02-28', last: '2024-03-01' });
  expect(longestRun(['2024-01-01', '2024-01-02', '2024-06-01', '2024-06-02'])).toEqual({ many: 2, first: '2024-06-01', last: '2024-06-02' });
});
test('weeks are seven days apart, over the end of a year', () => {
  expect(longestRun(['2024-12-23', '2024-12-30', '2025-01-06', '2025-01-20'], 7)).toEqual({ many: 3, first: '2024-12-23', last: '2025-01-06' });
});

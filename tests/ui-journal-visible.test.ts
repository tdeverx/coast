import { expect, test } from 'bun:test';
import type { JournalEntry } from '../src/lib/profile/journal';
import { journalDay, visibleJournalEntries } from '../src/lib/ui/shelves/journal-visible';

const items = [
  { eventId: 'recent', watchedAt: '2026-10-03T12:00:00Z' },
  { eventId: 'unknown', watchedAt: '2026-10-03T11:00:00Z', dateKnown: false },
  { eventId: 'rewatch', watchedAt: '2026-10-03T10:00:00Z' },
  { eventId: 'older', watchedAt: '2026-10-02T10:00:00Z' },
] as JournalEntry[];
const days = [...new Set(items.map(journalDay))];

test('unlimited journal history uses the original ordered items without filtering', () => {
  expect(visibleJournalEntries(items, days, Infinity)).toBe(items);
});

test('finite journal day limits preserve unknown dates, rewatches and fractional boundary behavior', () => {
  const cases: [number, string[]][] = [
    [-1, []], [0, []], [1, ['recent', 'rewatch']],
    [1.5, ['recent', 'unknown', 'rewatch']], [2, ['recent', 'unknown', 'rewatch']],
    [12, ['recent', 'unknown', 'rewatch', 'older']], [NaN, []], [-Infinity, []],
  ];
  for (const [limit, expected] of cases)
    expect(visibleJournalEntries(items, days, limit).map(item => item.eventId)).toEqual(expected);
  expect(visibleJournalEntries([], [], 2)).toEqual([]);
});

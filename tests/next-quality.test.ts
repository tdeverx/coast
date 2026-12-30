import { expect, test } from 'bun:test';
import { moreThan, standsOf } from '../src/next/settings/yours/quality';

test('what more quality there is to ask for, and what became of it', () => {
  const more = moreThan(8).map(({ value }) => value);
  expect(more).toContain('none');
  expect(more.filter((value) => value !== 'none' && Number(value) <= 8)).toEqual([]);
  expect(more.length).toBeGreaterThan(1);
  expect([standsOf({ until: null }), standsOf({ until: null, asked: 40 }), standsOf({ until: null, asked: null }), standsOf({ until: new Date(2026, 11, 31, 20).toISOString() }, new Date(2026, 11, 30, 12))]).toEqual(['Ask for more', 'You asked for 40 Mbps', 'You asked for no limit', 'Until tomorrow']);
});

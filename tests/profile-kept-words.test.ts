import { expect, test } from 'bun:test';
import { keepsOf } from '../src/next/profile/kept';
import type { Kept } from '../src/lib/profile/kept';

const now = new Date(2026, 11, 27), art = { id: '1', backdrop: '/a.jpg' } as Kept['art'];
test('each says when it was, and a year only when it was another one', () => {
  const all = keepsOf([{ kind: 'nights', many: 12, last: '2026-11-30', art }, { kind: 'fridays', many: 6, last: '2025-01-03', art }, { kind: 'directors', many: 9, last: '2026-12-20', art }], now);
  expect(all.map(({ many, name, line }) => [many, name, line])).toEqual([[12, 'Nights in a row', 'In November'], [6, 'Fridays with a movie', 'In January 2025'], [9, 'New directors this year', undefined]]);
});
test('a friend is named when known, and nothing without a picture stands there', () => {
  const [known, not] = keepsOf([{ kind: 'weeks', many: 5, last: '2026-10-01', art, friend: { username: 'june', avatar: null } }, { kind: 'weeks', many: 5, last: '2026-10-01', art }], now);
  expect([known!.name, known!.faces, not!.name, not!.faces]).toEqual(['Weeks with june', [{ name: 'june', art: undefined }], 'Weeks with a friend', undefined]);
  expect(keepsOf([{ kind: 'nights', many: 5, last: '2026-10-01', art: { id: '1' } as Kept['art'] }], now)).toEqual([]);
});

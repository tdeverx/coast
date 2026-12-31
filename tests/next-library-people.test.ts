import { describe, expect, test } from 'bun:test';
import { groupsOf, peoplePath } from '../src/next/library/people';

const now = new Date(2026, 11, 31), marks = (keys: string[], order: 'most' | 'title' | 'last') => groupsOf(keys.map((key, i) => ({ key, many: i + 2 })), order, now).map(({ mark, says, from, many }) => [mark, says, from, many]);
describe('people in the library', () => {
  test('each group says what it is and where it begins', () => {
    expect(marks(['14', '2', '1'], 'most')).toEqual([['14', 'Titles', 0, 2], ['2', 'Titles', 2, 3], ['1', 'Title', 5, 4]]);
    expect(marks(['A', '#'], 'title')).toEqual([['A', undefined, 0, 2], ['#', undefined, 2, 3]]);
    expect(marks(['2026-12', '2025-12', ''], 'last')).toEqual([['Dec', undefined, 0, 2], ['Dec', '2025', 2, 3], ['–', 'Not seen yet', 5, 4]]);
    expect(new Set(groupsOf([{ key: '2026-12', many: 1 }, { key: '2025-12', many: 1 }], 'last', now).map(({ key }) => key)).size).toBe(2);
  });
  test('one title has an address of its own', () => { expect([peoplePath(), peoplePath('a b')]).toEqual(['/library?kind=people', '/library?kind=people&in=a+b']); });
});

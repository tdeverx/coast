import { expect, test } from 'bun:test';
import { dice, order, type Show } from '../src/lib/mix/order';

const show = (id: string, many: number): Show => ({ id, parts: Array.from({ length: many }, () => ({ minutes: 20 })) }), shows = [show('a', 3), show('b', 5), show('c', 4)];
const ask = (seed: number, more: Partial<Parameters<typeof order>[0]> = {}) => order({ shows, movies: ['m', 'n'], often: 'sometimes', at: {}, many: 60, roll: dice(seed), ...more });

test('at least half of the others stand between two of the same show, and each has its turn every round', () => {
  const five = ['a', 'b', 'c', 'd', 'e'].map((id) => show(id, 9));
  for (let seed = 0; seed < 200; seed++) {
    const only = ['d', 'a', ...ask(seed, { shows: five, before: ['d', 'a'] }).filter(({ part }) => part !== undefined).map(({ id }) => id)];
    only.forEach((id, i) => expect(only.slice(Math.max(0, i - 2), i)).not.toContain(id));
    for (let i = 1; i + 5 <= only.length; i += 5) expect(new Set(only.slice(i, i + 5)).size).toBe(5);
  }
});
test('two shows take turns', () => { const list = ask(3, { shows: shows.slice(0, 2), movies: [], before: ['a'], many: 6 }).map(({ id }) => id); expect(list).toEqual(['b', 'a', 'b', 'a', 'b', 'a']); });
test('each show goes on in its own order from where it is, and begins again after its end', () => {
  const list = ask(4, { at: { a: 2 } });
  expect(list.filter(({ id }) => id === 'a').slice(0, 5).map(({ part }) => part)).toEqual([2, 0, 1, 2, 0]);
  expect(list.filter(({ id }) => id === 'b').slice(0, 6).map(({ part }) => part)).toEqual([0, 1, 2, 3, 4, 0]);
});
test('movies come as often as asked, or never', () => {
  const films = (often: 'never' | 'sometimes' | 'often') => ask(1, { often }).filter(({ part }) => part === undefined).length;
  expect([films('never'), films('sometimes'), films('often')]).toEqual([0, 10, 20]);
});
test('one show, only movies, and nothing at all', () => {
  expect(ask(1, { shows: [shows[0]!], movies: [], many: 4 }).map(({ part }) => part)).toEqual([0, 1, 2, 0]);
  expect(ask(1, { shows: [], many: 4 }).map(({ id }) => id)).toHaveLength(4);
  expect(ask(1, { shows: [], movies: [] })).toEqual([]);
});

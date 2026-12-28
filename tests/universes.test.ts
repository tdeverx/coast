import { expect, test } from 'bun:test';
import { minutesOf } from '../src/lib/universes/order';
import { WatchOrder, posterPath, sectionName } from '../src/lib/universes/watch-order';
import { answers } from './fixtures/watch-order';

test('a universe is put together from one answer per order', async () => {
  const service = new WatchOrder(answers), [about] = await service.list(), universe = await service.universe(about!);
  expect(universe.orders.map(({ id }) => id)).toEqual(['release', 'chronological', 'phases']);
  expect(universe.entries.map(({ key }) => key)).toEqual(['first-light', 'keepers#1', 'keepers#2', 'far-shore', 'last-light']);
  expect(universe.orders[2]!.steps.map(({ part }) => part)).toEqual(['Phase 1', 'Phase 1', 'Phase 2', 'Phase 2', 'The far shore']);
  expect(universe.routes[0]).toMatchObject({ target: 'last-light', keys: ['far-shore', 'keepers#2'] });
});
test('an answer that is not what was agreed is turned down', async () => {
  const broken = new WatchOrder(async () => ({ franchises: [{ id: '../x', name: 'X', orders: [] }] }));
  await expect(broken.list()).rejects.toThrow();
});
test('only a picture on TMDB’s own server becomes a cover', () => {
  expect(posterPath('https://image.tmdb.org/t/p/w500/abc.jpg')).toBe('/abc.jpg');
  expect(posterPath('https://image.tmdb.org.example/t/p/w500/abc.jpg')).toBeUndefined();
  expect(posterPath(null)).toBeUndefined();
});
test('names of parts read like names', () => {
  expect(sectionName('phase-1', [])).toBe('Phase 1');
  expect(sectionName('The Infinity Saga', [])).toBe('The Infinity Saga');
});
test('how long it takes', () => {
  expect(minutesOf({ kind: 'movie', season: null, runtime: 95, episodes: null })).toBe(95);
  expect(minutesOf({ kind: 'series', season: 2, runtime: 50, episodes: 8 })).toBe(400);
  expect(minutesOf({ kind: 'series', season: 1 })).toBe(360);
  expect(minutesOf({ kind: 'movie', season: null })).toBe(120);
});

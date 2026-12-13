import { expect, test } from 'bun:test';
import { catalogueWorkers } from '../src/lib/server/utils/catalogue-workers.server';
import { catalogueSlices } from '../src/lib/sync/trakt-history';

test('catalogue parallelism respects CPU quotas, affinity, fractional allocations and the pool ceiling', () => {
  expect(catalogueWorkers(32, '50000 100000')).toBe(1);
  expect(catalogueWorkers(32, '190000 100000')).toBe(1);
  expect(catalogueWorkers(32, '200000 100000')).toBe(2);
  expect(catalogueWorkers(32, '400000 100000')).toBe(2);
  expect(catalogueWorkers(32, '800000 100000')).toBe(4);
  expect(catalogueWorkers(1, '800000 100000')).toBe(1);
  expect(catalogueWorkers(32, 'max 100000')).toBe(4);
  expect(catalogueWorkers(2, '-1 100000')).toBe(2);
  expect(catalogueWorkers(4)).toBe(2);
});

const row = (trakt:number, tmdb:number|null = trakt) => ({
  record: { movie: { title:'Fixture', ids:{trakt,tmdb} } },
});
test('unrelated catalogue batches preserve ordinals and stop before a shared alias', () => {
  const rows = Array.from({length:121}, (_,i) => row(i+1));
  expect(catalogueSlices(rows,0,4,250).map(slice => slice.length)).toEqual([40,40,40,1]);
  rows[89] = row(90, 1);
  const first = catalogueSlices(rows,0,4,250);
  expect(first.flat()).toEqual(rows.slice(0,80));
  expect(catalogueSlices(rows,80,4,250).flat()).toEqual(rows.slice(80));
});
test('an oversized title or a missing parent ID forces a serial boundary', () => {
  const rows = [row(1),row(1),row(1),row(2),row(3,null)];
  expect(catalogueSlices(rows,0,4,2)).toEqual([rows.slice(0,2)]);
  expect(catalogueSlices(rows,2,4,2)).toEqual([rows.slice(2,4)]);
  expect(catalogueSlices(rows,4,4,2)).toEqual([rows.slice(4)]);
});

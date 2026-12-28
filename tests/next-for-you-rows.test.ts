import { expect, test } from 'bun:test';
import type { DynamicRow } from '../src/lib/recommendations/model';
import type { Airing, RowPlan, RowSeed } from '../src/lib/recommendations/your-rows';
import type { MediaView } from '../src/lib/ui/types';
import { channelsOf, clock, daysOf, endings, shares, untilOf, watchedIn, dateOf } from '../src/next/for-you/cards';
import { heard, keyOf, onward, spread } from '../src/next/for-you/spread';

const item = (id: string, more: Partial<MediaView> = {}) => ({ id, title: id, kind: 'movie', genres: [], poster: `/${id}.webp`, backdrop: `/${id}-wide.webp`, progress: 0, duration: 0, ...more }) as unknown as MediaView;
const seeds: RowSeed[] = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ item: item(id), liked: true }));
const plan: RowPlan = { seeds, genres: ['Drama', 'Comedy'], popular: true, stars: [5, 4], years: true, albums: true, collections: true, releases: true, before: 2, networks: ['One', 'Two', 'Three'], studios: ['Four', 'Five', 'Six'], nights: true, loved: true, worlds: true };
const names = (of: RowPlan | undefined, day = 0, hour = 20) => spread(of, day, hour).map((one) => one.row);

test('without a plan the page has the rows it always had', () => expect(names(undefined)).toEqual(['new', 'across', 'friends', 'worth']));
test('no row comes twice, on any day', () => { for (let day = 0; day < 40; day++) { const keys = spread(plan, day, 20).map(keyOf); expect(new Set(keys).size).toBe(keys.length); } });
test('a row that cannot be filled is not planned', () => {
  const none: RowPlan = { seeds: [], genres: [], popular: false, stars: [], years: false, albums: false, collections: false, releases: false, before: 0, networks: [], studios: [], nights: false, loved: false, worlds: false };
  expect(names(none)).toEqual(['in-time', 'new', 'across', 'friends', 'worth', 'tonight']);
});
test('because you liked one is never about the one another row is like', () => { for (let day = 0; day < 40; day++) { const rows = spread(plan, day, 20), of = (row: string) => rows.flatMap((one) => (one.row === row && 'seed' in one ? [one.seed.item.id] : [])); expect(of('because')).toHaveLength(1); expect(of('like')).toHaveLength(1); expect(of('because')).not.toEqual(of('like')); } });
test('the row about the evening is only there in the evening', () => { expect(names(plan, 0, 9)).not.toContain('in-time'); expect(names(plan, 0, 17)).toContain('in-time'); expect(names(plan, 0, 23)).not.toContain('in-time'); });
test('no row is held back, whatever the day', () => {
  for (let day = 0; day < 12; day++) { const seen = names(plan, day);
  for (const row of ['worlds', 'collections', 'years', 'networks', 'studios', 'stars', 'like', 'genre', 'meets', 'miss', 'worth']) expect(seen).toContain(row as never); }
});
const said: DynamicRow[] = [
  { key: '1', title: '', category: 'screen', surface: 'genre', genre: 'Drama', kind: 'movie', reason: 'liked' }, { key: '2', title: '', category: 'screen', surface: 'popular' },
  { key: '3', title: '', category: 'screen', surface: 'browse', variant: 'provider-rated', genre: 'drama', kind: 'show' }, { key: '4', title: '', category: 'screen', surface: 'seed', workId: 'a' }, { key: '5', title: '', category: 'screen', surface: 'seed', workId: 'unknown' },
];
test('further down only comes what the page can draw', () => expect(said.map((one) => heard(one, seeds)?.row)).toEqual(['genre', undefined, 'found', 'like', undefined]));
test('a round further down has everything once, with who made it in between, and the next has another order', () => {
  const rows = onward(plan, said, 0), keys = rows.map(keyOf);
  expect(new Set(keys).size).toBe(keys.length); expect(rows.filter(({ row }) => row === 'like')).toHaveLength(5); expect(rows[2]!.row).toBe('by');
  expect(onward(plan, said, 1).map(keyOf)).not.toEqual(keys); expect(onward(undefined, [], 0)).toEqual([]);
});
test('an evening can be over every half hour, and begins at eleven', () => {
  expect(endings(new Date(2026, 0, 1, 19, 10))).toEqual({ all: [1260, 1290, 1320, 1350, 1380, 1410], first: 1380 });
  expect(endings(new Date(2026, 0, 1, 22, 40)).first).toBe(1470); expect(clock(1470)).toBe('00:30');
});
test('parts of one show are one, and what is on at once gets its own line', () => {
  const at = (hour: number, minute = 0) => new Date(2026, 0, 1, hour, minute).toISOString(), part = (id: string, showId: string, minutes: number | null = 30) => item(id, { kind: 'episode', showId, showTitle: showId, seasonNumber: 1, episodeNumber: 1, runtimeMinutes: minutes } as Partial<MediaView>);
  const airing: Airing[] = [{ network: 'One', at: at(20), item: part('1', 'x') }, { network: 'One', at: at(20, 30), item: part('2', 'x') }, { network: 'One', at: at(20, 30), item: part('3', 'y') }, { network: 'One', at: at(21), item: part('4', 'z', null) }, { network: 'Two', at: at(19), item: part('5', 'v') }];
  const lines = channelsOf(airing);
  expect(lines.map(({ name, all }) => [name, all.map((one) => one.id)])).toEqual([['One', ['1', '4']], ['One', ['3']], ['Two', ['5']]]);
  expect(lines[0]!.all[0]).toMatchObject({ minutes: 60, line: '2 episodes', at: 1200 }); expect(lines[0]!.all[1]!.minutes).toBe(60);
});
test('a day stands before the first of it, and the past is left out', () => {
  const now = new Date(2026, 0, 10, 12), cards = daysOf([item('old', { releaseDate: '2026-01-09' }), item('b', { releaseDate: '2026-01-11' }), item('a', { releaseDate: '2026-01-10' }), item('c', { releaseDate: '2026-01-11' })], now);
  expect(cards.map(({ title, place, label }) => [title.id, place, label])).toEqual([['a', 10, 'Today'], ['b', 11, 'Tomorrow'], ['c', undefined, undefined]]);
});
test('small ones', () => {
  expect(shares(item('a', { genres: ['Drama', 'Comedy'] }), item('b', { genres: ['Drama'] }))).toBe('Drama');
  expect(watchedIn('2025-03-02T12:00:00Z', new Date(2026, 5, 1))).toBe('Watched in March 2025'); expect(watchedIn(undefined)).toBeUndefined();
});
test('how long it is until the next one comes out', () => {
  const now = new Date(2026, 11, 27, 22), out = (on: string) => untilOf(dateOf(on)!, now);
  expect([out('2026-12-27'), out('2026-12-28'), out('2027-01-08'), out('2026-12-20')]).toEqual(['Today', 'Tomorrow', 'In 12 days', 'Out now']);
});
test('a second thing to watch something before comes further down, once a round', () => {
  expect(spread(plan).filter(({ row }) => row === 'before')).toEqual([{ row: 'before', at: 0 }]);
  expect(onward(plan, said, 0).filter(({ row }) => row === 'before')).toEqual([{ row: 'before', at: 1 }]);
});

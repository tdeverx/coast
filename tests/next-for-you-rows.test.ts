import { expect, test } from 'bun:test';
import type { DynamicRow } from '../src/lib/recommendations/model';
import type { Airing, RowPlan, RowSeed } from '../src/lib/recommendations/your-rows';
import type { MediaView } from '../src/lib/ui/types';
import { channelsOf, daysOf, endings, shares, untilOf, watchedIn, dateOf } from '../src/next/for-you/cards';
import { aboutOf, heard, idOf, keyOf, listened, fixedFor, mixedOf, ofYours, onward, shared, soon, spread, yours } from '../src/next/for-you/spread';
import { knownKinds } from '../src/lib/recommendations/known-kinds';
import { clock } from '../src/next/when';
import { writeAs } from 'coastal/plain';

writeAs('en-GB');

const item = (id: string, more: Partial<MediaView> = {}) => ({ id, title: id, kind: 'movie', genres: [], poster: `/${id}.webp`, backdrop: `/${id}-wide.webp`, progress: 0, duration: 0, ...more }) as unknown as MediaView;
const seeds: RowSeed[] = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ item: item(id), liked: true }));
const media: RowPlan['media'] = [{ medium: 'screen', much: 30, seeds: [] }];
const plan: RowPlan = { media, picks: ['movie', 'show'], social: true, seeds, genres: ['Drama', 'Comedy'], popular: true, stars: [5, 4], years: true, albums: true, collections: true, releases: true, before: 2, networks: ['One', 'Two', 'Three'], studios: ['Four', 'Five', 'Six'], nights: true, loved: true, worlds: true };
const names = (of: RowPlan | undefined, day = 0, hour = 20) => spread(of, day, hour).map((one) => one.row);

test('without a plan the page has the rows it always had', () => expect(names(undefined)).toEqual(['new', 'across', 'friends', 'worth']));
test('no row comes twice, on any day', () => { for (let day = 0; day < 40; day++) { const keys = spread(plan, day, 20).map(keyOf); expect(new Set(keys).size).toBe(keys.length); } });
test('a row that cannot be filled is not planned', () => {
  const none: RowPlan = { media, picks: [], social: false, seeds: [], genres: [], popular: false, stars: [], years: false, albums: false, collections: false, releases: false, before: 0, networks: [], studios: [], nights: false, loved: false, worlds: false };
  expect(names(none)).toEqual(['in-time', 'new', 'across', 'friends', 'worth', 'tonight', 'releases', 'releases']);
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
test('what someone listened to is for the page about music alone, a row each', () => {
  expect(new Set(listened.map(keyOf)).size).toBe(3); expect(listened.flatMap(aboutOf)).toEqual(['album', 'album', 'album']);
  expect([...spread(wide, 0, 20), ...onward(wide, { yours: said, general: [] }, 0)].some((one) => one.row === 'music')).toBe(false);
});
test('further down only comes what the page can draw', () => expect(said.map((one) => heard(one, seeds)?.row)).toEqual(['genre', undefined, 'found', 'like', undefined]));
const both = { yours: said, general: [] };
test('a round further down has everything once, with who made it in between, and the next has another order', () => {
  const rows = onward(plan, both, 0), keys = rows.map(keyOf);
  expect(new Set(keys).size).toBe(keys.length); expect(rows.filter(({ row }) => row === 'like')).toHaveLength(5); expect(rows[2]!.row).toBe('by');
  expect(onward(plan, both, 1).map(keyOf)).not.toEqual(keys); expect(onward(undefined, { yours: [], general: [] }, 0)).toEqual([]);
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
test('a day stands before the first of it, and an episode has the poster of its show', () => {
  const now = new Date(2026, 0, 10, 12), cards = daysOf([{ item: item('a', {}), on: '2026-01-10', many: 1 }, { item: item('b', { kind: 'show' }), on: '2026-01-11', many: 1 }, { item: item('c', { kind: 'episode', showId: 'x', showTitle: 'X', seasonNumber: 2, episodeNumber: 1 } as Partial<MediaView>), on: '2026-01-11', many: 3 }], now);
  expect(cards.map(({ title, place, label }) => [title.id, place, label])).toEqual([['a', 10, 'Today'], ['b', 11, 'Tomorrow'], ['c', undefined, undefined]]);
  expect(cards.map(({ title, whole }) => [title.line, whole])).toEqual([['Comes out', false], ['A new show', false], ['3 episodes', true]]);
});
test('what comes out has a row for movies and one for shows, whoever follows it', () => {
  for (const of of [plan, { ...plan, releases: false }]) expect(spread(of).filter(({ row }) => row === 'releases').map(aboutOf)).toEqual([['movie'], ['show']]);
  expect(yours(plan).some(({ row }) => row === 'releases')).toBe(false);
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
  expect(onward(plan, both, 0).filter(({ row }) => row === 'before')).toEqual([{ row: 'before', at: 1 }]);
});

const album = { id: 'x', workId: 'album', kind: 'album', title: 'Slow Harbour', href: '/music/work/album', poster: '/a.webp' } as unknown as RowPlan['media'][number]['seeds'][number]['item'];
const wide: RowPlan = { ...plan, media: [...media, { medium: 'music', much: 9, seeds: [{ item: album, liked: true }] }, { medium: 'game', much: 0, seeds: [] }] };
const general = (category: DynamicRow['category'], kind: 'movie' | 'album' | 'game', many: number): DynamicRow[] => Array.from({ length: many }, (_, i) => ({ key: `${kind}${i}`, title: '', category, surface: 'genre', genre: `${kind} ${i}`, kind, reason: 'explore' }));
test('every medium has a row near the top, and one switched off has none', () => {
  const rows = spread(wide, 0, 20).slice(0, 10);
  expect(rows.some((one) => one.row === 'because' && idOf(one.seed.item) === 'album')).toBe(true); expect(rows.some((one) => one.row === 'friendly' && one.medium === 'game')).toBe(true);
  expect(spread(plan, 0, 20).every((one) => aboutOf(one).every((kind) => kind === 'movie' || kind === 'show') || one.row === 'albums')).toBe(true);
  expect(spread({ ...wide, media: wide.media.slice(1) }, 0, 20).slice(1).flatMap(aboutOf)).toEqual(['album', 'game', 'album']);
});
test('further down rows for you, for everyone and about friends take turns, across every medium', () => {
  const rows = onward(wide, { yours: said, general: [...general('screen', 'movie', 12), ...general('music', 'album', 12), ...general('game', 'game', 12)] }, 0), first = rows.slice(0, 14);
  expect(new Set(rows.map(keyOf)).size).toBe(rows.length); expect(rows.filter((one) => 'general' in one)).toHaveLength(36);
  for (const kind of ['movie', 'album', 'game'] as const) expect(first.some((one) => aboutOf(one).includes(kind))).toBe(true);
  expect(first.some((one) => one.row === 'friendly')).toBe(true); expect(first.filter((one) => 'general' in one).length).toBeGreaterThan(2);
});
test('what someone does more of comes more often, and the rest still comes', () => {
  const all = shared([{ all: Array(20).fill('much'), share: 3 }, { all: Array(20).fill('some'), share: 1 }]);
  expect(all).toHaveLength(40); expect(all.slice(0, 8).filter((one) => one === 'much')).toHaveLength(6); expect(shared([])).toEqual([]);
});
test('without anything known about someone there are still rows', () => {
  const rows = onward({ ...wide, seeds: [], media: wide.media.map((one) => ({ ...one, much: 0, seeds: [] })), networks: [], studios: [], before: 0 }, { yours: [], general: general('music', 'album', 5) }, 0);
  expect(rows.filter((one) => one.row === 'genre')).toHaveLength(5);
});

test('a mixed row is one genre that more than one medium has, by whatever name', () => {
  const genre = (name: string, kind: 'movie' | 'show' | 'book' | 'game') => ({ row: 'genre' as const, genre: name, kind });
  const rows = mixedOf([genre('Science Fiction', 'movie'), genre('science fiction', 'book'), genre('Drama', 'movie'), genre('Drama', 'show'), genre('Adventure', 'game'), genre('Adventure', 'movie')]);
  expect(rows.map((one) => one.row === 'mixed' && [one.genre, one.parts.map(({ kind }) => kind)])).toEqual([['scifi', ['movie', 'book']], ['adventure', ['game', 'movie']]]);
});
test('mixed rows come now and then, never most of the page', () => {
  const said = { yours: [], general: [...general('screen', 'movie', 20), { key: 'a', title: '', category: 'screen', surface: 'genre', genre: 'Adventure', kind: 'movie', reason: 'explore' } as DynamicRow, { key: 'b', title: '', category: 'game', surface: 'genre', genre: 'Adventure', kind: 'game', reason: 'explore' } as DynamicRow] };
  expect(onward(wide, said, 0).filter(({ row }) => row === 'mixed')).toHaveLength(1);
});
test('what is not out yet comes by kind and by genre, yours first, and only where the server can say', () => {
  const coming = (kind: 'movie' | 'game', variant: 'upcoming' | 'provider-upcoming') => ({ key: `${kind} ${variant}`, title: '', category: kind === 'movie' ? 'screen' : 'game', surface: 'browse', kind, variant }) as DynamicRow;
  const about = (kind: 'movie' | 'game', genre: string) => ({ key: `${kind} ${genre}`, title: '', category: kind === 'movie' ? 'screen' : 'game', surface: 'genre', genre, kind, reason: 'explore' }) as DynamicRow;
  const rows = soon(wide, { yours: [about('movie', 'Science Fiction')], general: [coming('movie', 'provider-upcoming'), coming('game', 'upcoming'), about('movie', 'Drama'), about('movie', 'Science Fiction'), about('movie', 'Oddities'), about('game', 'Puzzle')] });
  expect(rows.map((one) => one.row === 'found' && [one.kind, one.variant, one.genre, !!one.general])).toEqual([['movie', 'provider-upcoming', undefined, true], ['game', 'upcoming', undefined, true], ['movie', 'provider-upcoming', 'scifi', false], ['movie', 'provider-upcoming', 'drama', true]]);
  expect(soon(undefined, { yours: [], general: [] })).toEqual([]);
});

test('what Coast picks for someone is on the page of every kind, and comes first where nothing is watched', () => {
  for (const kind of ['movie', 'show', 'album', 'book', 'comic', 'game'] as const) expect(fixedFor({ row: 'new' }, kind)).toBe(true);
  expect(['across', 'friends', 'worth'].map((row) => fixedFor({ row } as never, 'game'))).toEqual([false, false, false]);
  expect(spread({ ...wide, media: wide.media.slice(1) }, 0, 20)[0]).toEqual({ row: 'new' });
});
test('what For You has of its own is not there again further down', () => { for (const { row } of yours(plan, 0, 20)) expect(ofYours.has(row)).toBe(true); });
test('a kind is picked from once someone rated or finished enough of it', () => {
  const some = (kind: 'movie' | 'game' | 'comic' | 'track', many: number, weight: number, positive = false) => Array.from({ length: many }, () => ({ kind, weight, positive }));
  expect(knownKinds([...some('movie', 12, 5, true), ...some('game', 25, 2), ...some('comic', 13, 3)])).toEqual(['movie', 'game']);
  // Kept for later says what someone wants to try, not what they like.
  expect(knownKinds([...some('game', 60, 1), ...some('comic', 11, -5)])).toEqual([]);
  expect(knownKinds(some('track', 25, 3))).toEqual(['album']);
});

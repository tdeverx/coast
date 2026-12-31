import { expect, test } from 'bun:test';
import { lineOf } from '../src/next/history/words';
import { inOrder, letterOf, type LaterTitle, type ShelfTitle } from '#lib/screen-pages.js';
import type { Coming } from '#lib/recommendations/your-rows.js';
import type { MediaView } from '#lib/ui/types.js';
import { byDay, dayName, dayOf, firstOf, guideOf, weekName } from '../src/next/library/dates';
import { laterOf, type Far } from '../src/next/library/later';
import { outOn } from '../src/next/for-you/cards';
import { outlookOf } from '../src/next/upcoming/outlook';
import { changed, isOf, wordsOf } from '../src/next/narrow';
import { answer, libraryPath, linkedBy, lotsOf, marksOf, plain, settingsOf } from '../src/next/library/sentence';
import { writeAs } from 'coastal/plain';

writeAs('en-GB');

const item = (id: string, more: Partial<MediaView> = {}) => ({ id, kind: 'movie', title: id, ...more }) as MediaView, first = new Date(2026, 0, 10);
test('a day begins in the morning, so whoever is still up is on the evening before', () => {
  expect([12, 3].map((hour) => firstOf(new Date(2026, 0, 10, hour)))).toEqual([first, new Date(2026, 0, 9)]);
  expect(dayOf({ at: new Date(2026, 0, 11, 2).toISOString() }, first)).toEqual({ day: 0, hour: 1560 });
  expect(dayOf({ on: '2026-01-11' }, first)).toEqual({ day: 1, hour: undefined });
});
test('each evening of the week has a line, what starts after midnight is still the evening before, and what has no hour waits at its start', () => {
  const at = (day: number, hour: number, minute = 0) => new Date(2026, 0, day, hour, minute).toISOString(), part = (id: string, showId = id) => item(id, { kind: 'episode', showId, showTitle: showId, seasonNumber: 2, episodeNumber: Number(id.slice(1)), runtimeMinutes: 60 } as Partial<MediaView>);
  const coming: Coming[] = [{ at: at(10, 21), item: part('a3') }, { at: at(11, 2), item: part('b1') }, { at: at(11, 8), item: part('c4') }, { on: '2026-01-11', item: part('d5') }, { at: at(12, 21), item: part('e2') }, { at: at(12, 21, 30), item: part('f2') },
    ...[1, 2, 3, 4].map((n) => ({ on: '2026-01-13', item: part(`g${n}`, 'g') })), { on: '2026-01-09', item: part('h1') }, { on: '2026-01-17', item: part('i1') }];
  const { channels, start, cards } = guideOf(byDay(coming, first), 0, first);
  expect(start).toBe(1200);
  expect(channels.map(({ name, all }) => [name, all.map(({ id, at, minutes }) => [id, at, minutes])])).toEqual([
    ['Tonight', [['a3', 1260, 60], ['b1', 1560, 60]]], ['Tomorrow', [['d5', 1200, 60], ['c4', 1260, 60]]], ['Monday', [['e2', 1260, 60]]], ['Monday', [['f2', 1290, 60]]], ['Tuesday', [['g1', 1200, 120]]]]);
  expect(cards.map(({ line }) => line)).toEqual(['Tonight 21:00, season 2, episode 3', 'Tonight 02:00, season 2 starts', 'Tomorrow, season 2, episode 5', 'Tomorrow 08:00, season 2, episode 4', 'Monday 21:00, season 2, episode 2', 'Monday 21:30, season 2, episode 2', 'Tuesday, 4 episodes']);
  expect(guideOf(new Map(), 0, first).channels).toEqual([]);
});
test('a movie says that it comes out, and further away a day has its date', () => {
  const days = byDay([{ on: '2026-01-19', item: item('Low Sun', { runtimeMinutes: 100 }) }, { on: '2026-01-19', item: { id: 'x', kind: 'album', title: 'Slow Tide', href: '/music/x' } as Coming['item'] }], first), { channels, cards } = guideOf(days, 1, first);
  expect(channels).toEqual([{ name: 'Monday 19'.split(' ').every((word) => dayName(first, 9).includes(word)) ? dayName(first, 9) : '', all: [expect.objectContaining({ id: 'Low Sun', at: 1200, minutes: 100, line: 'Comes out' }), expect.objectContaining({ id: 'x', at: 1300, line: 'New album' })] }]);
  expect(cards.map(({ line }) => line?.endsWith(', comes out') || line?.endsWith(', new album'))).toEqual([true, true]);
});
test('weeks are called by when they are, and a month by the week it begins in', () => {
  expect([0, 1, 2, 3].map((week) => weekName(first, week))).toEqual(['Your week', 'Next week', '24 to 30 January', '31 January to 6 February']);
});

const title = (name: string, more: Partial<ShelfTitle> = {}): ShelfTitle => ({ id: name, name, added: '2025-12-01T00:00:00Z', seen: 0, genres: [], ...more }), now = new Date(2026, 0, 10);
test('from A to Z leaves out the article, and what begins with a digit comes last', () => {
  const all = inOrder(['The Long Dark', 'A Quiet Orbit', '1917', 'Émile', 'Lantern', 'Theo'].map((name) => title(name)));
  expect(all.map(letterOf)).toEqual(['#', 'E', 'L', 'L', 'Q', 'T']);
  expect(lotsOf(all, 'title', 'movie').map(({ mark, ids }) => [mark, ids])).toEqual([['E', ['Émile']], ['L', ['Lantern', 'The Long Dark']], ['Q', ['A Quiet Orbit']], ['T', ['Theo']], ['#', ['1917']]]);
});
test('each order has marks of its own', () => {
  const all = [title('a', { year: 2021, minutes: 88, stars: 4.5, added: '2026-01-02T00:00:00Z' }), title('b', { year: 1994, minutes: 121 }), title('c', { minutes: undefined, stars: 1 })], of = (order: Parameters<typeof lotsOf>[1], kind: 'movie' | 'show' = 'movie') => lotsOf(all, order, kind, now).map(({ mark, says, ids }) => [mark, says, ids.join('')]);
  expect(of('year')).toEqual([['20s', undefined, 'a'], ['90s', undefined, 'b'], ['–', 'No year', 'c']]);
  expect(of('long')).toEqual([['1½', 'Hours', 'a'], ['2', 'Hours', 'b'], ['–', 'Nobody says', 'c']]);
  expect(of('long', 'show')).toEqual([['90', 'Minutes', 'a'], ['120', 'Minutes', 'b'], ['–', 'Nobody says', 'c']]);
  expect(of('stars')).toEqual([['4', 'Stars', 'a'], ['1', 'Star', 'c'], ['–', 'No stars yet', 'b']]);
  expect(of('added')).toEqual([['Jan', undefined, 'a'], ['Dec', '2025', 'bc']]);
});
test('what is set leaves what fits it', () => {
  const all = [title('a', { genres: [0], minutes: 80, seen: 2, stars: 5 }), title('b', { genres: [1], minutes: 140 }), title('c', { genres: [0, 1], minutes: 100, seen: 1 })], of = (more: Partial<typeof plain>) => answer(all, { genres: ['Drama', 'Comedy'], servers: [{ id: 'one', name: 'Home' }, { id: 'two', name: 'Attic' }] }, { ...plain, ...more }, 'movie').map(({ id }) => id).join('');
  expect([of({}), of({ genre: 'Drama' }), of({ seen: 'not' }), of({ seen: 'loved' }), of({ long: 'short' }), of({ long: 'evening' }), of({ genre: 'Comedy', long: 'two' }), of({ genre: 'Western' })]).toEqual(['abc', 'ac', 'bc', 'a', 'a', 'b', 'c', '']);
});
test('every shelf can be chosen by what someone did with it, where it is and whether it is here', () => {
  const all = [title('a', { seen: 1 }), title('b', { seen: 1, rest: 'paused', kept: ['liked', 'listed'], on: [0] }), title('c', { seen: 1, rest: 'dropped', here: false, stars: 2, on: [0, 1] }), title('d', { seen: 2, kept: ['later'], on: [1] })];
  const of = (more: Partial<typeof plain>) => answer(all, { genres: [], servers: [{ id: 'one', name: 'Home' }, { id: 'two', name: 'Attic' }] }, { ...plain, ...more }, 'book').map(({ id }) => id).join('');
  expect((['any', 'not', 'going', 'paused', 'seen', 'dropped'] as const).map((seen) => of({ seen }))).toEqual(['abcd', 'abc', 'a', 'b', 'd', 'c']);
  expect((['liked', 'later', 'rated', 'listed'] as const).map((yours) => of({ yours }))).toEqual(['b', 'd', 'c', 'b']);
  expect([of({ on: 'one' }), of({ on: 'two' }), of({ on: 'gone' }), of({ which: 'kept' }), of({ which: 'away' })]).toEqual(['bc', 'cd', '', 'abcd', 'c']);
});
test('each kind has its own words, and only what it can be set to', () => {
  const of = (kind: Parameters<typeof settingsOf>[0]['kind'], offers: Parameters<typeof settingsOf>[1] = {}) => settingsOf({ said: plain, begins: plain, say: () => {}, kind }, offers), keys = (all: ReturnType<typeof of>) => all.map(({ key }) => key);
  expect(keys(of('movie', { more: true, genres: ['Drama'], servers: [{ id: 'one', name: 'Home' }, { id: 'two', name: 'Attic' }] }))).toEqual(['which', 'genre', 'seen', 'yours', 'long', 'on', 'order']);
  expect(keys(of('book', { servers: [{ id: 'one', name: 'Home' }] }))).toEqual(['seen', 'yours', 'order']);
  const choices = (all: ReturnType<typeof of>, key: string) => all.find((one) => one.key === key)!.choices.map(({ value }) => value);
  expect(choices(of('music'), 'seen')).toEqual(['any', 'not', 'seen', 'loved']);
  expect(choices(of('music', { ageless: true }), 'order')).toEqual(['title', 'back', 'added', 'old', 'stars']);
  expect(choices(of('movie', { own: true }), 'yours')).not.toContain('listed');
  // What is set is still said where nothing of it is left.
  expect(choices(settingsOf({ said: { ...plain, genre: 'Western' }, begins: plain, say: () => {}, kind: 'movie' }), 'genre')).toEqual(['', 'Western']);
});
test('backwards every letter has its place too, and what came first can come first', () => {
  const all = inOrder([title('Lantern'), title('1917'), title('Theo', { added: '2024-03-01T12:00:00Z' }), title('Never', { added: '' })]), marks = marksOf(lotsOf(all, 'back', 'movie'), 'back');
  expect(lotsOf(all, 'back', 'movie').map(({ mark }) => mark)).toEqual(['T', 'N', 'L', '#']);
  expect(marks.map(({ says }) => says).join('')).toBe('ZYXWVUTSRQPONMLKJIHGFEDCBA#');
  expect((['old', 'added'] as const).map((order) => lotsOf(all, order, 'movie', now).map(({ mark, says, ids }) => [mark, says, ids.length]))).toEqual([[['Mar', '2024', 1], ['Dec', '2025', 2], ['–', 'No day', 1]], [['Dec', '2025', 2], ['Mar', '2024', 1], ['–', 'No day', 1]]]);
});
test('what was seen is chosen by when, and by whether it was the first time', () => {
  const all = [title('a', { added: '2026-01-05T12:00:00Z' }), title('b', { added: '2025-06-01T12:00:00Z', again: true } as Partial<ShelfTitle>), title('c', { added: '' })], of = (more: Partial<typeof plain>) => answer(all, { genres: [] }, { ...plain, ...more }, 'movie', now).map(({ id }) => id).join('');
  expect([of({}), of({ when: 'month' }), of({ when: 'year' }), of({ when: '2025' }), of({ again: 'first' }), of({ again: 'again' })]).toEqual(['abc', 'a', 'a', 'b', 'ac', 'b']);
});
test('a card of the history says what of it that was, and when', () => {
  const at = '2026-01-05T12:00:00Z';
  expect([lineOf({ work: 0, at, season: 2, from: 3, to: 3 }, 'show', now), lineOf({ work: 0, at, many: 3, season: 2, from: 3, to: 5 }, 'show', now), lineOf({ work: 0, at, many: 2, season: 2, from: 3, to: 9 }, 'show', now), lineOf({ work: 0, at: '2024-02-01T12:00:00Z', many: 12, again: true }, 'album', now)]).toEqual(['5 January · S2 E3', '5 January · S2 E3 to 5', '5 January · 2 episodes', '1 February 2024 · 12 songs · again']);
  expect([lineOf({ work: 0, at, minutes: 90, done: true }, 'game', now), lineOf({ work: 0, at }, 'movie', now), lineOf({ work: 0 }, 'book', now)]).toEqual(['5 January · Finished, 1 hr 30 min', '5 January', undefined]);
});
test('what was kept and can not be watched yet is still to come, what comes in now first, or nobody asked for it', () => {
  const kept = (id: string, more: Partial<LaterTitle> = {}): LaterTitle => ({ id, name: id, kind: 'movie', here: false, soon: false, ...more });
  const all = [kept('here', { here: true, asked: 'processing' }), kept('someday', { soon: true }), kept('soon', { soon: true, on: '2026-02-03' }), kept('same', { soon: true, on: '2026-02-03' }), kept('asked', { asked: 'processing' }), kept('slow', { asked: 'processing' }), kept('early', { soon: true, on: '2026-02-01', asked: 'approved' }), kept('away'), kept('show', { kind: 'show' })];
  const parts = laterOf(all, now), dated = [{ id: 'soon', mark: { place: 3, label: 'February' } }, { id: 'same', mark: undefined }];
  expect(parts.coming).toEqual([{ id: 'early', mark: { place: 1, label: 'February' } }, ...dated, { id: 'asked', line: 'Processing' }, { id: 'slow', line: 'Processing' }, { id: 'someday', line: 'No date yet' }]);
  expect(parts.away).toEqual([{ id: 'away', series: false }, { id: 'show', series: true }]);
  // The sidebar knows how far each is, and hears of an answer sooner.
  const far: Record<string, Far> = { here: { state: 'processing', moves: { done: 0.9 } }, slow: { state: 'processing', moves: { done: 0.18 } }, early: { state: 'approved', moves: { done: 0.62, ends: new Date(now.getTime() + 20 * 60_000).toISOString() } }, asked: { state: 'available' }, away: { state: 'pending' } };
  const known = laterOf(all, now, ({ id }) => far[id]);
  expect(known.coming).toEqual([{ id: 'early', done: 0.62, line: 'About 20 minutes' }, { id: 'slow', done: 0.18, line: 'Downloading' }, ...dated, { id: 'asked', line: 'Almost here' }, { id: 'away', line: 'Waits for a yes' }, { id: 'someday', line: 'No date yet' }]);
  expect(known.away).toEqual([{ id: 'show', series: true }]);
});
test('what comes out of what someone follows stands among what they kept, by its day, and nothing is there twice', () => {
  const kept = (id: string, more: Partial<LaterTitle> = {}): LaterTitle => ({ id, name: id, kind: 'movie', here: false, soon: true, ...more });
  const view = (id: string, releaseDate: string, more: object = {}) => ({ id, title: id, kind: 'movie', releaseDate, ...more }) as unknown as MediaView, part = (id: string, showId: string, on: string, episodeNumber: number) => view(id, on, { kind: 'episode', showId, seasonNumber: 2, episodeNumber });
  const from = new Date(2026, 1, 1, 22), all = [kept('film', { on: '2026-02-05' }), kept('late', { on: '2026-03-01' }), kept('show', { kind: 'show', on: '2026-02-02' }), kept('now', { soon: false, asked: 'processing' }), kept('loads', { on: '2026-02-05' }), kept('someday')];
  const follows = outOn([view('film', '2026-02-05'), part('s1', 'show', '2026-02-02', 1), part('s2', 'show', '2026-02-09', 2), part('other', 'followed', '2026-02-02', 4), view('now', '2026-02-01'), view('loads', '2026-02-05')], from);
  const { coming } = laterOf(all, from, ({ id }) => (id === 'loads' ? { state: 'processing', moves: { done: 0.5 } } : undefined), follows);
  expect(coming.map(({ id, mark, line }) => [id, mark && `${mark.label} ${mark.place}`, line])).toEqual([
    ['loads', undefined, 'Downloading'], ['now', 'Today 1', 'Comes out'], ['s1', 'Tomorrow 2', 'Season 2 starts'], ['other', undefined, 'Season 2, episode 4'], ['film', 'Thursday 5', 'Comes out'], ['s2', 'February 9', 'Season 2, episode 2'], ['late', 'March 1', undefined], ['someday', undefined, 'No date yet'],
  ]);
});
test('how far someone is sorts and filters the library, once that is known', () => {
  const all = [title('a', { seen: 1 }), title('b', { seen: 1 }), title('c', { seen: 0 }), title('d', { seen: 1, rest: 'paused' })].map((one) => ({ ...one, ...({ a: { last: '2026-01-05T12:00:00Z', left: 100, next: 'a2' }, b: { last: '2026-01-07T12:00:00Z', left: 12, next: 'b7' }, d: { next: 'd1' } } as Record<string, object>)[one.id] }));
  expect(answer(all, { genres: [] }, { ...plain, seen: 'next' }, 'show').map(({ id }) => id)).toEqual(['a', 'b']);
  expect((['last', 'left'] as const).map((order) => lotsOf(all, order, 'movie', now).map(({ mark, says, ids }) => [mark, says, ids.join('')]))).toEqual([[['Jan', undefined, 'ba'], ['–', 'No day', 'cd']], [['10', 'Minutes', 'b'], ['1½', 'Hours', 'a'], ['–', 'Nobody says', 'cd']]]);
  const choices = (kind: 'movie' | 'book', where: boolean, key: string) => settingsOf({ said: plain, begins: plain, say: () => {}, kind }, { where }).find((one) => one.key === key)!.choices.map(({ value }) => value as string);
  expect([choices('movie', true, 'seen').includes('next'), choices('movie', false, 'seen').includes('next'), choices('book', true, 'seen').includes('next')]).toEqual([true, false, false]);
  expect([choices('movie', true, 'order').slice(-2), choices('book', true, 'order').at(-1), choices('movie', false, 'order').at(-1)]).toEqual([['last', 'left'], 'last', 'stars']);
});
test('an address can say what the library shows, and only what the library knows', () => {
  const of = (query: string) => linkedBy(new URLSearchParams(query));
  expect(of('kind=screen&which=kept&seen=next&order=last')).toEqual({ which: 'kept', seen: 'next', order: 'last' });
  expect([of('kind=movie'), of('seen=nonsense&order=drop')]).toEqual([undefined, undefined]);
  expect(libraryPath('show', { seen: 'paused' })).toBe('/library?kind=show&seen=paused');
});
test('the title says what is set, and an order is no reason to', () => {
  const of = (more: Partial<typeof plain>, begins = plain) => settingsOf({ said: { ...plain, ...more }, begins, say: () => {}, kind: 'movie' }, { genres: ['Sci-Fi'] });
  expect([wordsOf(of({})), wordsOf(of({ order: 'year' })), wordsOf(of({ genre: 'Sci-Fi', seen: 'not', long: 'short' }))]).toEqual(['', '', 'Sci-Fi, not seen, under 90 minutes']);
  expect([changed(of({})), changed(of({ order: 'year' })), changed(of({ order: 'title' }, { ...plain, order: 'place' }))].map((all) => all.map(({ key }) => key))).toEqual([[], ['order'], ['order']]);
});
test('a movie and a show are told apart by whatever they are called', () => {
  expect([['episode', 'show'], ['series', 'show'], ['film', 'movie'], ['movie', 'show'], ['album', 'movie'], ['album', '']].map(([kind, of]) => isOf(kind!, of!))).toEqual([true, true, true, false, false, true]);
});
test('along the side every letter is in its place, also one with nothing under it', () => {
  const lots = lotsOf([title('Lantern'), title('1917')], 'title', 'movie'), marks = marksOf(lots, 'title');
  expect(marks.map(({ says }) => says).join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ#');
  expect(marks.filter(({ none }) => !none)).toEqual([{ id: 'L', says: 'L' }, { id: '#', says: '#' }]);
  expect(marksOf(lotsOf([title('Солярис')], 'title', 'movie'), 'title')).toHaveLength(1);
  expect(marksOf(lotsOf([title('a', { stars: 4 })], 'stars', 'movie'), 'stars')).toMatchObject([{ says: '4' }]);
});
test('after the hours every part of a show stands on its day, and what has no hour is never left out', () => {
  const at = (day: number, hour: number) => new Date(2026, 0, day, hour).toISOString(), part = (id: string, showId: string) => item(id, { kind: 'episode', showId, showTitle: showId, seasonNumber: 2, episodeNumber: Number(id.slice(1)) } as Partial<MediaView>), ends = 2 * 1440;
  const coming: Coming[] = [{ at: at(11, 21), network: 'AMC', item: part('c5', 'c') }, { at: at(12, 21), network: 'HBO', item: part('a3', 'a') }, { at: at(13, 21), network: 'HBO', item: part('a4', 'a') }, { at: at(14, 21), network: 'HBO', item: part('b1', 'b') }, { on: '2026-01-10', network: 'AMC', item: part('d2', 'd') }, { on: '2026-01-11', item: part('e2', 'e') }, { on: '2026-01-25', item: item('Low Sun') }];
  const lines = outlookOf(coming, first, 0, ends, () => 'art');
  expect(Object.fromEntries(lines.map(({ name, network, later }) => [`${name} ${network}`, later.map(({ id, line }) => [id, line])]))).toEqual({
    'AMC true': [['later d2', 'Today, season 2, episode 2']], 'Other networks false': [['later e2', 'Tomorrow, season 2, episode 2']],
    'HBO true': [['later a3', 'Monday, season 2, episode 3'], ['later a4', 'Tuesday, season 2, episode 4'], ['later b1', 'Wednesday, season 2 starts']], 'Events false': [['later Low Sun', '25 January, comes out']] });
  const late = outlookOf([{ network: 'HBO', at: at(13, 2), item: part('a3', 'a') }, ...coming.slice(4, 5)], first, 1, 1440, () => 'art');
  expect(late.flatMap(({ later }) => later.map(({ line }) => line))).toEqual(['Tuesday, season 2, episode 3']);
});
test('what someone began shows where they ask for it, also when their Collection leaves it out', () => {
  const all = [title('a', { seen: 1, out: true }), title('b', { seen: 1 }), title('c', { kept: ['later'], out: true })], of = (more: Partial<typeof plain>) => answer(all, { genres: [] }, { ...plain, which: 'kept', ...more }, 'movie').map(({ id }) => id).join('');
  expect([of({}), of({ seen: 'going' }), of({ yours: 'later' }), of({ seen: 'not' })]).toEqual(['b', 'ab', 'c', 'b']);
});

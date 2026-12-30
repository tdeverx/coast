import { afterEach, expect, test } from 'bun:test';
import { writeAs } from 'coastal/plain';
import type { MediaView } from '../src/lib/ui/types';
import { came, endOf, leftIn, naps } from '../src/next/player/naps';
import { leftOf, setEnds, showEnds } from '../src/next/title/ends';
import { because, episodeNote, noteOf } from '../src/next/title/pages';
import { allOf, counted } from '../src/next/title/seasons';
import { ends, endsAlone, steady } from '../src/next/when';

writeAs('en-GB');
afterEach(() => writeAs('en-GB'));
const now = new Date(2026, 11, 29, 22, 0);
const view = (id: string, more: Partial<MediaView> = {}): MediaView => ({ id, title: `Name of ${id}`, kind: 'episode', available: true, watched: false, watchlist: false, favourite: false, collected: false, dropped: false, rating: null, progress: 0, duration: 0, playCount: 0, ...more });
const episode = (season: number, number: number, more: Partial<MediaView> = {}) => view(`s${season}e${number}`, { seasonNumber: season, episodeNumber: number, runtimeMinutes: 60, ...more });

test('when it is over makes sense tonight, tomorrow and days away', () => {
  expect([100, 4 * 60, 16 * 60, 40 * 60, 9 * 24 * 60].map((minutes) => ends(minutes, now))).toEqual(['at 23:40', 'at 02:00', 'tomorrow at 14:00', 'on Thursday at 14:00', 'on 7 January 2027']);
  expect([100, 16 * 60, 40 * 60].map((minutes) => endsAlone(minutes, now))).toEqual(['23:40', 'Tomorrow at 14:00', 'Thursday at 14:00']);
});
test('when a film is over does not go back and forth while it plays, and moves on while it waits', () => { expect([steady(undefined, 5), steady(1000, 9000), steady(1000, 40_000)]).toEqual([5, 1000, 40_000]); });
test('beside Play it says when that is over, only where it plays', () => {
  const movie = view('m', { kind: 'movie', runtimeMinutes: 100 }), of = (item: MediaView, plays = true) => noteOf({ item, next: null, seasons: [] }, now, plays);
  expect(of(movie)).toBe('Over at 23:40');
  expect(because('You love anime', of(movie))).toBe('You love anime, over at 23:40');
  expect(because('Updating your match…', of(movie))).toBe('Updating your match… Over at 23:40');
  expect(because('Updating your match…', 'You have seen it')).toBe('Updating your match… You have seen it');
  expect(of(movie, false)).toBeUndefined();
  expect(of({ ...movie, duration: 6000, progress: 3000 })).toBe('50 min left, over at 22:50');
  expect(of({ ...movie, watched: true })).toBe('You have seen it');
  expect(of({ ...movie, available: false })).toBe('Not in your library');
  expect(noteOf({ item: view('s', { kind: 'show' }), next: episode(1, 2), seasons: [] }, now, true)).toBe('Episode 2, over at 23:00');
  expect(episodeNote(episode(1, 2), now, true)).toBe('Not seen yet, over at 23:00');
});
test('a season and a whole show count what is left of them, without specials and what is still to come', () => {
  const list = [episode(0, 1), episode(1, 1, { watched: true }), episode(1, 2, { duration: 3600, progress: 1800 }), episode(1, 3), episode(2, 1), episode(2, 2, { releaseDate: '2027-02-01' })], all = counted(allOf(list, [], undefined, now));
  expect(showEnds(all, list[2], undefined, now)).toEqual([
    { id: 's1e2', name: 'Season 1, episode 2', minutes: 30, line: undefined },
    { id: 'season', name: 'Season 1', minutes: 90, line: '2 episodes' },
    { id: 'show', name: 'The whole show', minutes: 150, line: '3 episodes' },
  ]);
  // The last season is the rest of the show, so it is said once.
  expect(showEnds(all, list[4], (id) => (id.startsWith('s1') ? { watched: true } : undefined), now).map(({ id }) => id)).toEqual(['s2e1', 'show']);
});
test('a collection goes by the lengths that are known, and by what is here', () => {
  const movies = [view('a', { kind: 'movie', runtimeMinutes: 120 }), view('b', { kind: 'movie' }), view('c', { kind: 'movie', runtimeMinutes: 100 }), view('d', { kind: 'movie', runtimeMinutes: 900, available: false })];
  expect(setEnds(movies, movies[0], undefined, now).map(({ minutes, line }) => [minutes, line])).toEqual([[120, undefined], [330, '3 titles']]);
  expect(leftOf([movies[1]!], undefined, now)).toBeUndefined();
  expect(leftOf([movies[3]!], undefined, now)?.minutes).toBe(900);
  // All of it seen, it is all of it again.
  expect(leftOf(movies.map((one) => ({ ...one, watched: true })), undefined, now)).toEqual({ minutes: 330, many: 3 });
});
test('the sleep timer waits for the end of whatever plays', () => {
  const chapters = [{ at: 0, title: 'One' }, { at: 100, title: 'Two' }];
  expect(naps.map(({ label }) => label)).toEqual(['15 min', '30 min', '45 min', '1 hr']);
  expect([endOf({ kind: 'film' }), endOf({ kind: 'film' }, true), endOf({ kind: 'song' }), endOf({ kind: 'song', one: 'chapter', chapters }), endOf({ kind: 'song', one: 'chapter' }), endOf({ kind: 'book' })]).toEqual(['End of movie', 'End of episode', 'End of song', 'End of chapter', undefined, undefined]);
  expect([leftIn({ at: 40, length: 300 }), leftIn({ at: 40, length: 300, one: 'chapter', chapters }), leftIn({ at: 140, length: 300, one: 'chapter', chapters })]).toEqual([260, 60, 160]);
});
test('only coming to a chapter by itself counts, and it is held where that begins', () => {
  const chapters = [{ at: 0, title: 'One' }, { at: 100, title: 'Two' }];
  expect(came(99.8, 100.1, chapters)).toBe(100);
  expect(came(98, 99, chapters)).toBeUndefined();
  expect(came(40, 100, chapters)).toBeUndefined();
  expect(came(110, 100, chapters)).toBeUndefined();
});

import { describe, expect, test } from 'bun:test';
import { episodeNote, firstSeason, noteOf, placeOf, seasonName, standsOn, type Detail } from '../src/next/title/pages';

type View = Detail['item'];
const view = (more: Partial<View>): View => ({ id: 'a', title: 'A', kind: 'movie', available: true, watched: false, watchlist: false, favourite: false, collected: false, dropped: false, rating: null, progress: 0, duration: 0, playCount: 0, ...more }) as View;
const detail = (more: Partial<Detail>): Detail => ({ item: view({}), episodes: [], members: [], parents: [], next: null, seasons: [], ...more });
const now = new Date('2026-12-25T12:00:00Z');

describe('the page of a film or a series', () => {
  test('a season and an episode stand on the page of their series', () => {
    expect(standsOn(detail({ item: view({ id: 'e', kind: 'episode', showId: 's', seasonNumber: 2, episodeNumber: 3 }) }))).toEqual({ id: 's', season: 2, episode: 'e' });
    expect(standsOn(detail({ item: view({ id: 'n', kind: 'season', seasonNumber: 4 }), parents: [view({ id: 's', kind: 'show' })] }))).toEqual({ id: 's', season: 4, episode: undefined });
    expect(standsOn(detail({}))).toEqual({ id: 'a' });
  });
  test('it begins at the season you are in, and never at the specials when there is another', () => {
    const seasons = [0, 1, 2].map((seasonNumber) => ({ mediaId: `s${seasonNumber}`, seasonNumber }));
    expect(firstSeason({ seasons, next: view({ seasonNumber: 2 }) })?.mediaId).toBe('s2');
    expect(firstSeason({ seasons, next: null })?.mediaId).toBe('s1');
    expect(firstSeason({ seasons, next: view({ seasonNumber: 2 }) }, 0)?.mediaId).toBe('s0');
    expect(seasonName(0)).toBe('Specials');
  });
  test('where an episode is leaves the season out when there is only one', () => {
    expect(placeOf({ seasonNumber: 2, episodeNumber: 5 }, true)).toBe('Season 2, episode 5');
    expect(placeOf({ seasonNumber: 1, episodeNumber: 5 }, false)).toBe('Episode 5');
  });
  test('the line beside the buttons says what matters first', () => {
    expect(noteOf(detail({ item: view({ available: false }) }), now)).toBe('Not in your library');
    expect(noteOf(detail({ item: view({ available: false, releaseDate: '2027-03-01' }) }), now)).toBe('Comes 1 March 2027');
    expect(noteOf(detail({ item: view({ watched: true }) }), now)).toBe('You have seen it');
    expect(noteOf(detail({ item: view({ kind: 'show', watched: true }) }), now)).toBe('You are all caught up');
    const seasons = [1, 2].map((seasonNumber) => ({ mediaId: `s${seasonNumber}`, seasonNumber }));
    expect(noteOf(detail({ item: view({ kind: 'show' }), seasons, next: view({ id: 'e', kind: 'episode', seasonNumber: 2, episodeNumber: 3 }) }), now)).toBe('Season 2, episode 3');
  });
  test('an episode says for itself whether it is out, seen or missing', () => {
    expect(episodeNote(view({ kind: 'episode', watched: true }), now)).toBe('You have seen it');
    expect(episodeNote(view({ kind: 'episode', available: false }), now)).toBe('Not in your library');
    expect(episodeNote(view({ kind: 'episode', releaseDate: '2027-01-08' }), now)).toBe('Still to come');
    expect(episodeNote(view({ kind: 'episode' }), now)).toBe('Not seen yet');
  });
});

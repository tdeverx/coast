import { describe, expect, test } from 'bun:test';
import { episodeNote, noteOf, placeOf, seasonName, standsOn, type Detail } from '../src/next/title/pages';
import { episodeHero, sealedHero } from '../src/next/titles';
import { writeAs } from 'coastal/plain';

writeAs('en-GB');

type View = Detail['item'];
const view = (more: Partial<View>): View => ({ id: 'a', title: 'A', kind: 'movie', available: true, watched: false, watchlist: false, favourite: false, collected: false, dropped: false, rating: null, progress: 0, duration: 0, playCount: 0, ...more }) as View;
const detail = (more: Partial<Detail>): Detail => ({ item: view({}), episodes: [], members: [], parents: [], next: null, seasons: [], ...more });
const now = new Date('2026-12-25T12:00:00Z');

describe('the page of a film or a series', () => {
  test('a season stands on the page of its show, and an episode has its own', () => {
    expect(standsOn(detail({ item: view({ id: 'e', kind: 'episode', showId: 's', seasonNumber: 2, episodeNumber: 3 }) }))).toEqual({ id: 'e' });
    expect(standsOn(detail({ item: view({ id: 'n', kind: 'season', seasonNumber: 4 }), parents: [view({ id: 's', kind: 'show' })] }))).toEqual({ id: 's', season: 'n' });
    expect(standsOn(detail({}))).toEqual({ id: 'a' });
  });
  test('season 0 is the specials', () => { expect(seasonName(0)).toBe('Specials'); expect(seasonName(3)).toBe('Season 3'); });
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
  test('an episode beside the open one that nobody has begun says where it is and nothing of what happens', () => {
    const hero = sealedHero(episodeHero(view({ kind: 'episode', title: 'The Harbour Burns', overview: 'It burns.', showTitle: 'Harbour Light', seasonNumber: 2, episodeNumber: 3 })), 'Episode 3');
    expect(JSON.stringify(hero)).not.toContain('urns');
    expect(hero).toMatchObject({ id: 'a', name: 'Episode 3', sealed: true, path: ['Harbour Light', 'Season 2', 'Episode 3'] });
  });
  test('over the name of an episode stand its show, its season and its place, each with its own way', () => {
    const one = view({ kind: 'episode', title: 'The Harbour', showId: 's', showTitle: 'Harbour Light', seasonNumber: 2, episodeNumber: 3 });
    expect(episodeHero(one, {}, true, { season: 'n' }).path).toEqual([{ label: 'Harbour Light', href: '/media/s' }, { label: 'Season 2', href: '/media/n' }, { label: 'Episode 3', href: '/media/s?at=a' }]);
    // Until its season is known, and for whoever may not go anywhere, it is only a word.
    expect(episodeHero(one, {}, true).path).toEqual([{ label: 'Harbour Light', href: '/media/s' }, 'Season 2', { label: 'Episode 3', href: '/media/s?at=a' }]);
    expect(episodeHero(one).path).toEqual(['Harbour Light', 'Season 2', 'Episode 3']);
    expect(episodeHero({ ...one, showTitle: undefined, seasonNumber: 0 }).path).toEqual(['Specials', 'Episode 3']);
  });
});

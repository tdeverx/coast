import { describe, expect, test } from 'bun:test';
import { trailerNames } from '../src/lib/playback/trailer-names';
import { tmdbInsights } from '../src/lib/providers/tmdb/details.server';
import type { MediaInsights } from '../src/lib/media/details';
import { detailsOf, makersOf, peopleOf, reviewsOf, scoresOf } from '../src/next/title/about';
import type { Detail } from '../src/next/title/pages';
import { writeAs } from 'coastal/plain';

writeAs('en-GB');

const insights = (more: Partial<MediaInsights>): MediaInsights => ({ source: 'TMDB', url: 'https://www.themoviedb.org/movie/1', facts: [], crew: [], reviews: [], page: 1, pages: 1, ...more });
const actor = (id: number) => ({ id, name: `Actor ${id}`, character: `Part ${id}`, portrait: `/${id}.jpg` });

describe('who made it and who is in it', () => {
  test('makers come first, once each, with all they did', () => {
    const people = peopleOf({ cast: [actor(1), actor(2)], credits: [{ id: '9', name: 'W', role: 'Writer' }, { id: '8', name: 'D', role: 'Director' }, { id: '8', name: 'D', role: 'Screenplay' }, { id: '7', name: 'P', role: 'Producer' }] });
    expect(people.map(({ name, as }) => `${name}: ${as}`)).toEqual(['D: Director, Writer', 'W: Writer', 'Actor 1: Part 1', 'Actor 2: Part 2']);
  });
  test('someone who made it and is in it stands there once, with the face the cast knows', () => {
    expect(peopleOf({ cast: [actor(1)], credits: [{ id: '1', name: 'Actor 1', role: 'Creator' }] })).toEqual([{ id: 1, name: 'Actor 1', as: 'Creator', art: '/1.jpg' }]);
  });
  test('faces of makers come later and change nothing about the order', () => {
    const credits = [{ id: '8', name: 'D', role: 'Director' }], crew = [{ id: 5, name: 'X', character: 'Director' }, { id: 8, name: 'D', character: 'Director', portrait: '/d.jpg' }];
    expect(peopleOf({ credits }, crew)).toEqual([{ id: 8, name: 'D', as: 'Director', art: '/d.jpg' }]);
    expect(peopleOf({}, crew).map(({ id }) => id)).toEqual([5, 8]);
  });
  test('no more than fit in a row', () => {
    const credits = Array.from({ length: 9 }, (_, i) => ({ id: String(100 + i), name: `W${i}`, role: 'Writer' }));
    expect(peopleOf({ cast: Array.from({ length: 40 }, (_, i) => actor(i + 1)), credits })).toHaveLength(24);
  });
  test('TMDB keeps the creators of a show apart, and they still count', async () => {
    const answer = await tmdbInsights(async (path) => (path.includes('/reviews') ? { total_pages: 0, results: [] } : { created_by: [{ id: 3, name: 'C', profile_path: '/c.jpg' }], credits: { crew: [{ id: 3, name: 'C', job: 'Writer' }, { id: 4, name: 'E', job: 'Editor' }] } }), 'tv/1', 'en-US');
    expect(answer.crew.map(({ id, character }) => [id, character])).toEqual([[3, 'Creator · Writer'], [4, 'Editor']]);
  });
});

describe('what others say', () => {
  test('each score is on the scale of its own site, and one without votes is left out', () => {
    expect(scoresOf(insights({ rating: 7.84 }), insights({ source: 'Trakt', rating: 8.1, url: 'https://trakt.tv/1' })).map(({ from, value }) => `${from} ${value}`)).toEqual(['TMDB 7.8', 'Trakt 81%']);
    expect(scoresOf(null, insights({ source: 'Trakt' }))).toEqual([]);
  });
  test('a long review is cut at a word, and one that gives something away is not shown', () => {
    const review = { id: '1', author: 'a', spoiler: true, url: 'https://x' };
    const [tmdb, trakt] = reviewsOf(insights({ reviews: [{ ...review, text: `**Good**\n${'word '.repeat(100)}`, rating: 9 }] }), insights({ source: 'Trakt', reviews: [{ ...review, text: 'The butler did it' }] }));
    expect(tmdb.says.startsWith('Good word')).toBe(true);
    expect(tmdb.says.endsWith('word…')).toBe(true);
    expect(tmdb.value).toBe('4.5');
    expect(trakt.says).not.toContain('butler');
  });
});

test('the facts say what there is and leave the rest out', () => {
  const item = { kind: 'movie', releaseDate: '2025-03-14' } as Detail['item'], now = new Date('2026-12-27T12:00:00Z');
  const facts = detailsOf({ item, availability: [{ width: 1920 }, { width: 3840 }] }, insights({ facts: [{ label: 'Production', value: 'One, Two, Three' }, { label: 'Budget', value: '$1' }] }), now);
  expect(facts.map(({ label, value }) => `${label}: ${value}`)).toEqual(['Released: 14 March 2025', 'Studio: One', 'Studio: Two', 'Your copy: 4K']);
  expect(detailsOf({ item: { kind: 'show' } as Detail['item'] }, null, now)).toEqual([]);
  const show = detailsOf({ item: { kind: 'show', certification: 'TV-14' } as Detail['item'] }, insights({ facts: [{ label: 'Status', value: 'Returning Series' }, { label: 'Seasons', value: '4' }, { label: 'Episodes', value: '39' }] }), now);
  expect(show.map(({ label, value }) => `${label}: ${value}`)).toEqual(['Status: Still going', 'Seasons: 4', 'Episodes: 39', 'Age rating: TV-14']);
});

test('who made it leads to their page, a creator for a show and a director for a movie', () => {
  const people = [{ id: 1, name: 'A', as: 'Creator, Writer' }, { id: 2, name: 'B', as: 'Director' }];
  expect(makersOf(people, 'show')).toEqual([{ label: 'Creator', value: 'A', id: 1 }]);
  expect(makersOf(people, 'movie')).toEqual([{ label: 'Director', value: 'B', id: 2 }]);
});

test('a trailer is called by what its file says about it', () => {
  expect(trailerNames(['Saltglass (2025)-trailer'])).toEqual(['Trailer']);
  expect(trailerNames(['Saltglass-trailer', 'Saltglass (2025) - Teaser', 'Saltglass (2025) [1080p]-trailer2'])).toEqual(['Trailer', 'Teaser', 'Trailer 2']);
  expect(trailerNames(['Official Trailer', 'Behind.the.Scenes.mp4', 'trailer', 'Saltglass (2025)-trailer', ''])).toEqual(['Official Trailer', 'Behind the Scenes', 'Trailer 1', 'Trailer 2', 'Trailer 3']);
});

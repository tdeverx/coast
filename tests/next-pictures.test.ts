import { expect, test } from 'bun:test';
import { iconOf, picturesOf } from '../src/next/pictures';

const episode = {
  poster: '/own/still', backdrop: null, kind: 'episode',
  artworkSources: { episode: { primary: '/episode/still' }, season: { primary: '/season/poster' }, show: { primary: '/show/poster', backdrop: '/show/backdrop', thumb: '/show/thumb' } },
} as never;

test('a wide picture is looked for at every level before an upright one stands in', () => {
  expect(picturesOf(episode, true)).toEqual(['/episode/still', '/show/backdrop', '/show/thumb', '/own/still', '/season/poster', '/show/poster']);
});
test('an upright picture goes from the server\'s choice to the season and the series, and a level with nothing is passed over', () => {
  expect(picturesOf(episode, false)).toEqual(['/own/still', '/season/poster', '/show/poster', '/episode/still', '/show/backdrop', '/show/thumb']);
});
test('a title with nothing above it has its own two, and one without any has none', () => {
  expect(picturesOf({ poster: '/p', backdrop: '/b' }, false)).toEqual(['/p', '/b']);
  expect(picturesOf({ poster: '/p', backdrop: '/b' }, true)).toEqual(['/b', '/p']);
  expect(picturesOf({ poster: null, backdrop: null }, true)).toEqual([]);
});
test('each kind has a sign for where its picture is missing', () => {
  expect(iconOf('book')).toBe('book'); expect(iconOf('game')).toBe('gamepad'); expect(iconOf('collection')).toBe('collection'); expect(iconOf('unknown')).toBe('film');
});

test('a card asks the catalogue for a picture its own size, and only what fills the screen for the largest', () => {
  const film = { backdrop: 'https://image.tmdb.org/t/p/original/a.jpg', poster: 'https://image.tmdb.org/t/p/w780/p.jpg' };
  expect(picturesOf(film, true)).toEqual(['https://image.tmdb.org/t/p/w1280/a.jpg', 'https://image.tmdb.org/t/p/w780/p.jpg']);
  expect(picturesOf(film, true, true)).toEqual(['https://image.tmdb.org/t/p/original/a.jpg', 'https://image.tmdb.org/t/p/w780/p.jpg']);
  expect(picturesOf({ backdrop: '/api/v1/artwork/tmdb/original/a.jpg' }, true)).toEqual(['/api/v1/artwork/tmdb/w1280/a.jpg']);
  expect(picturesOf({ backdrop: '/api/v1/artwork/tmdb/original/a.jpg' }, true, true)).toEqual(['/api/v1/artwork/tmdb/original/a.jpg']);
  expect(picturesOf({ backdrop: '/api/v1/artwork/fallback/original/backdrop' }, true)).toEqual(['/api/v1/artwork/fallback/original/backdrop']);
});

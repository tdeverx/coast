import { expect, test } from 'bun:test';
import { cardOf, iconOf, isMissing, isWide, picturedAs, picturesOf, softerOf, thumbsOf } from '../src/next/pictures';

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
  expect(picturesOf(film, true, 'whole')).toEqual(['https://image.tmdb.org/t/p/original/a.jpg', 'https://image.tmdb.org/t/p/w780/p.jpg']);
  expect(picturesOf({ backdrop: '/api/v1/artwork/tmdb/original/a.jpg' }, true)).toEqual(['/api/v1/artwork/tmdb/w1280/a.jpg?size=card']);
  expect(picturesOf({ backdrop: '/api/v1/artwork/tmdb/original/a.jpg' }, true, 'large')).toEqual(['/api/v1/artwork/tmdb/w1280/a.jpg']);
  expect(picturesOf({ backdrop: '/api/v1/artwork/tmdb/original/a.jpg' }, true, 'whole')).toEqual(['/api/v1/artwork/tmdb/original/a.jpg']);
});

test('every picture Coast keeps copies of has smaller ones under one address, and nothing else has', () => {
  const card = '/api/v1/artwork/tmdb/w1280/a.jpg?size=card', tiny = '/api/v1/artwork/tmdb/w1280/a.jpg?size=tiny';
  // The large one, the whole one and the card share what is there while they load.
  expect(softerOf('/api/v1/artwork/tmdb/original/a.jpg')).toEqual([card, tiny]);
  expect(softerOf('/api/v1/artwork/tmdb/w1280/a.jpg')).toEqual([card, tiny]);
  expect(softerOf(card)).toEqual([tiny]);
  expect(softerOf(tiny)).toEqual([]);
  const own = '/api/v1/artwork/05ef39fa-13b9-4c07-a1a6-fd355f852d46/item/backdrop?tag=abc&index=0';
  expect(softerOf(own)).toEqual([`${own}&size=card`, `${own}&size=tiny`]);
  for (const other of ['https://image.tmdb.org/t/p/original/a.jpg', '/api/v1/artwork/tmdb/w780/a.png?variant=logo-crop-v1', '/api/v1/profile/avatar/a', '/api/v1/artwork/05ef39fa-13b9-4c07-a1a6-fd355f852d46/item/logo?tag=a', '/drawn.webp'])
    expect(softerOf(other)).toEqual([]);
});

test('only what has a wide picture somewhere counts as wide', () => {
  expect(isWide(episode)).toBe(true);
  expect(isWide({ poster: '/own/poster', backdrop: null })).toBe(false);
  expect(isWide({ poster: '/own/poster', backdrop: '/own/backdrop' })).toBe(true);
});

test('every picture of a title that is missing is marked, in every size, and one nobody knows about is not', () => {
  const film = { poster: '/api/v1/artwork/tmdb/original/p.jpg', backdrop: '/b' }, card = '/api/v1/artwork/tmdb/w1280/p.jpg?size=card';
  expect(picturesOf({ ...film, available: false }, false)).toEqual([`${card}#grey`, '/b#grey']);
  expect(picturesOf({ ...film, available: true, canOpen: false }, true, 'whole')).toEqual(['/b#grey', '/api/v1/artwork/tmdb/original/p.jpg#grey']);
  expect(picturesOf({ ...film, available: true, canOpen: true }, false)).toEqual([card, '/b']);
  expect(picturesOf(film, false)).toEqual([card, '/b']);
  // Another size of it stays what it was.
  expect(cardOf('/api/v1/artwork/tmdb/original/p.jpg#grey')).toBe(`${card}#grey`);
});
test('a game someone has is there, and a borrowed picture stands as whoever borrows it does', () => {
  expect(isMissing({ kind: 'game', available: false, collected: true })).toBe(false);
  expect(isMissing({ kind: 'game', available: false })).toBe(true);
  expect(isMissing({ kind: 'album', available: false, collected: true })).toBe(true);
  expect(picturedAs(['/a', '/b#grey'], { available: false })).toEqual(['/a#grey', '/b#grey']);
  expect(picturedAs('/a#grey', { available: true })).toEqual(['/a']);
  expect(picturedAs(undefined, { available: false })).toEqual([]);
});

test('a card that lies down shows the thumbnail, and only an episode a picture of its own', () => {
  // A movie or a show: its thumbnail, and what is behind its page only where there is none.
  expect(thumbsOf({ kind: 'movie', poster: '/p', backdrop: '/b', artwork: { thumb: '/t' } })).toEqual(['/t', '/b', '/p']);
  expect(thumbsOf({ kind: 'movie', poster: '/p', backdrop: '/b' })).toEqual(['/b', '/p']);
  // A show that says how far someone is brings that episode along. It is still the show.
  expect(thumbsOf({ kind: 'show', backdrop: '/b', artwork: { thumb: '/t' }, artworkSources: { episode: { thumb: '/still' }, season: { thumb: '/season' } } })[0]).toBe('/t');
  // A season has its own, or that of its show.
  expect(thumbsOf({ kind: 'season', backdrop: '/show/b', artworkSources: { season: { primary: '/s' }, show: { backdrop: '/show/b', thumb: '/show/t' } } })[0]).toBe('/show/t');
});
test('an episode shows its own picture before anything of its show, and then the thumbnail of that', () => {
  const show = { primary: '/show/p', backdrop: '/show/b', thumb: '/show/t' };
  // The server fills in what an episode lacks from its show, so its backdrop may not be its own.
  expect(thumbsOf({ kind: 'episode', backdrop: '/show/b', artworkSources: { episode: { primary: '/still', thumb: '/still' }, show } }).slice(0, 2)).toEqual(['/still', '/show/t']);
  expect(thumbsOf({ kind: 'episode', backdrop: '/show/b', artworkSources: { episode: {}, show } }).slice(0, 2)).toEqual(['/show/t', '/show/b']);
  // The row of a show leaves out what each episode shares with it, and only says the outcome.
  expect(thumbsOf({ kind: 'episode', backdrop: '/show/b', artwork: { thumb: '/show/t', backdrop: '/show/b' }, artworkSources: { episode: {} } })[0]).toBe('/show/t');
});
test('a game and an album keep the wide picture they have: their thumbnail is a tiny one', () => {
  expect(thumbsOf({ kind: 'game', backdrop: '/b', artwork: { thumb: '/capsule' } })[0]).toBe('/b');
});

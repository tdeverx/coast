import { expect, test } from 'bun:test';
import { playbackArtwork, playbackBackground } from '../src/lib/media/artwork';

// The upright poster stretched over a whole screen is what looked soft before a film began.
test('what fills the screen before a film is its wide picture, never the poster it also has', () => {
  const film = { kind: 'movie', poster: '/poster', backdrop: '/wide' };
  expect(playbackBackground(film as never)).toBe('/wide');
  expect(playbackArtwork(film as never)).toBe('/poster');
});
test('an episode has the wide picture of its show, and a title without one has its poster', () => {
  expect(playbackBackground({ kind: 'episode', backdrop: '/still', artworkSources: { show: { backdrop: '/show', primary: '/poster' } } } as never)).toBe('/show');
  expect(playbackBackground({ kind: 'movie', poster: '/poster' } as never)).toBe('/poster');
});

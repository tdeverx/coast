import { expect, test } from 'bun:test';
import type { Own } from '../src/next/for-you/spread';
import { genreWords, plain } from '../src/next/for-you/words';

const of = (own: Own, doings?: string[]) => { const words = genreWords(own, doings)!; return [plain(words), words.name]; };

test('only the genre in the title of a row is a name, and the words round it stay plain', () => {
  expect(of({ row: 'genre', genre: 'Fantasy', kind: 'movie', here: true })).toEqual(['Fantasy movies to play now', 'Fantasy']);
  expect(of({ row: 'genre', genre: 'anime', kind: 'book', here: true })).toEqual(['Anime books to read now', 'Anime']);
  expect(of({ row: 'genre', genre: 'Drama', kind: 'show' })).toEqual(['Drama shows', 'Drama']);
  expect(of({ row: 'found', kind: 'movie', variant: 'provider-upcoming', genre: 'comedy' })).toEqual(['Comedy movies coming soon', 'Comedy']);
  expect(of({ row: 'found', kind: 'movie', variant: 'provider-rated', genre: 'comedy' })).toEqual(['Top rated comedy movies', 'comedy']);
  expect(of({ row: 'found', kind: 'show', variant: 'provider-popular', genre: 'comedy' })).toEqual(['Popular comedy shows', 'comedy']);
  expect(of({ row: 'found', kind: 'game', variant: 'provider-genre', genre: 'comedy' })).toEqual(['Discover comedy games', 'comedy']);
  expect(of({ row: 'mixed', genre: 'comedy', parts: [] }, ['watch', 'read', 'play'])).toEqual(['Comedy to watch, read and play', 'Comedy']);
});
test('a genre by itself is its name, and a row about none has no name', () => {
  expect(of({ row: 'genre', genre: 'Fantasy' })).toEqual(['Fantasy', 'Fantasy']);
  expect(genreWords({ row: 'found', kind: 'movie', variant: 'provider-popular' })).toBeUndefined();
});

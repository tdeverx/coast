import { expect, test } from 'bun:test';
import type { MediaView } from '#lib/ui/types.js';
import { hereFirst, setPictures } from '../src/next/pictures';

const film = (id: string, more: Partial<MediaView> = {}) => ({ id, title: id, kind: 'movie', poster: `/${id}`, backdrop: `/${id}-wide`, available: true, canOpen: true, ...more }) as MediaView;
const away = { available: false, canOpen: false };

test('a collection across the page has the picture of the first of its titles that is there', () => {
  const bare = film('set', { kind: 'collection', poster: null, backdrop: null });
  expect(setPictures(bare, [film('a', away), film('b'), film('c')])).toEqual(['/b-wide', '/c-wide', '/a-wide#grey']);
});
test('its own picture still goes first, and what is missing only stands in when nothing is there', () => {
  expect(setPictures(film('set', { kind: 'collection' }), [film('a', away), film('b')])).toEqual(['/set-wide', '/b-wide', '/a-wide#grey']);
  expect(setPictures(film('set', { kind: 'collection', ...away }), [film('a', away), film('b', away)])).toEqual(['/set-wide#grey', '/a-wide#grey', '/b-wide#grey']);
});
test('what is there comes before what is not, and otherwise nothing moves', () => {
  const all = [film('a', away), film('b'), film('c', { canOpen: false }), film('d')];
  expect(hereFirst(all).map(({ id }) => id)).toEqual(['b', 'd', 'a', 'c']);
  expect(all.map(({ id }) => id)).toEqual(['a', 'b', 'c', 'd']);
});

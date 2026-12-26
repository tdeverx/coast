import { expect, test } from 'bun:test';
import { keepsArtwork } from '../src/lib/media/kept-artwork';

const id = '05ef39fa-13b9-4c07-a1a6-fd355f852d46';
const asks = (path: string, query = '', more = {}) => ({ method: 'GET', secure: true, signedIn: true, path, search: new URLSearchParams(query), ...more });
const picture = { status: 200, type: 'image/jpeg' };

test('only artwork whose address names one version is kept', () => {
  expect(keepsArtwork(asks('/api/v1/artwork/tmdb/w342/abc.jpg'), picture)).toBe(true);
  expect(keepsArtwork(asks(`/api/v1/artwork/${id}/item/primary`, 'tag=abc&index=0'), picture)).toBe(true);
  // Without a version the same address could come to mean another picture.
  expect(keepsArtwork(asks(`/api/v1/artwork/${id}/item/primary`), picture)).toBe(false);
  expect(keepsArtwork(asks(`/api/v1/artwork/${id}/item/primary`, 'tag='), picture)).toBe(false);
  expect(keepsArtwork(asks(`/api/v1/artwork/fallback/${id}/poster`), picture)).toBe(false);
  expect(keepsArtwork(asks('/api/v1/artwork/game-logo', 'src=https://example.com/a.png'), picture)).toBe(false);
  for (const path of [`/api/v1/profile/avatar/${id}`, '/api/v1/library', '/', `/api/v1/artwork/${id}/item/primary/more`, '/api/v1/artwork/tmdb/w342/a/b.jpg'])
    expect(keepsArtwork(asks(path, 'tag=abc'), picture)).toBe(false);
});

test('nothing is kept that the browser could not be told to forget, or that is not a picture that arrived', () => {
  const path = '/api/v1/artwork/tmdb/w342/abc.jpg';
  expect(keepsArtwork(asks(path, '', { secure: false }), picture)).toBe(false);
  expect(keepsArtwork(asks(path, '', { signedIn: false }), picture)).toBe(false);
  expect(keepsArtwork(asks(path, '', { method: 'HEAD' }), picture)).toBe(false);
  expect(keepsArtwork(asks(path), { status: 404, type: 'text/plain' })).toBe(false);
  expect(keepsArtwork(asks(path), { status: 302, type: null })).toBe(false);
  expect(keepsArtwork(asks(path), { status: 200, type: 'text/html' })).toBe(false);
});

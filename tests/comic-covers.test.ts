import { expect, test } from 'bun:test';
import { artworkSource } from '../src/lib/media/artwork-copies.server';
import { sizedArtwork } from '../src/lib/media/artwork-sizes';
import { keepable } from '../src/lib/media/kept-artwork';
import { comicCoverSource, comicCoverUrl } from '../src/lib/reading/cover';
import { readingCard } from '../src/lib/reading/presentation';
import { isPublicReadPath } from '../src/lib/social/public.server';
import { cardOf, picturesOf } from '../src/next/pictures';
import { cardFrom } from '../src/next/reading/words';

const path = 'scale_large/6/67663/8759344-01.jpg', there = `https://comicvine.gamespot.com/a/uploads/${path}`, here = `/api/v1/artwork/comic-vine/${path}`;

test('a cover from Comic Vine is shown through Coast, where glass can read it, on cards and on its own page', () => {
  const comic = { id: 'a', kind: 'comic' as const, title: 'Saltglass', authors: [], coverUrl: there };
  expect(readingCard(comic).poster).toBe(here);
  expect(picturesOf(readingCard({ ...comic, available: true }), false)).toEqual([`${here}?size=card`]);
  expect(cardFrom({ item: { ...comic, available: true }, progress: null } as never).poster).toBe(here);
  expect(cardOf(here)).toBe(`${here}?size=card`);
  expect(sizedArtwork(here, 'tiny')).toBe(`${here}?size=tiny`);
});

test('every other address stays as it is', () => {
  for (const other of [null, undefined, here, 'https://covers.openlibrary.org/b/id/42-L.jpg?default=false', 'https://comicvine.gamespot.com.example.test/a/uploads/a/b.jpg', 'https://comicvine.gamespot.com/a/uploads/a/b.gif', `${there}?a=b`])
    expect(comicCoverUrl(other)).toBe(other);
});

test('only an uploaded picture of Comic Vine can be asked for', () => {
  expect(comicCoverSource(path)).toBe(there);
  for (const other of ['', 'a.jpg', '../api/issues/a.jpg', 'a/../../b.jpg', 'a//b.jpg', '/a/b.jpg', 'a/b.svg', 'a/b.jpg?x=.jpg', 'a/b%2f.jpg', 'a\\b/c.jpg', 'https://example.test/a.jpg']) expect(comicCoverSource(other)).toBeUndefined();
});

test('it is kept, picked and open to guests like a cover from TMDB', () => {
  expect(keepable(here, new URLSearchParams())).toBe(true);
  expect(artworkSource(`${here}?size=card`)?.key).toBe(artworkSource(here)!.key);
  expect(artworkSource('/api/v1/artwork/comic-vine/a/b.svg')).toBeUndefined();
  expect(isPublicReadPath(here, 'public-profiles')).toBe(true);
  expect(isPublicReadPath('/api/v1/artwork/comic-vine/a/../b.jpg', 'public-read-only')).toBe(false);
  expect(isPublicReadPath(here, 'private')).toBe(false);
});

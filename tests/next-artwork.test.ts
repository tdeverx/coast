import { expect, test } from 'bun:test';
import { galleryAsset, uniqueGallery } from '../src/lib/media/gallery';
import type { MediaView } from '../src/lib/ui/types';
import { changedIn, dressed, optionsOf, picksOf, placeFor, placesOf, slotsOf } from '../src/next/artwork/choose';
import { picturesOf, thumbsOf } from '../src/next/pictures';

const at = (name: string) => `https://image.tmdb.org/t/p/original/${name}.jpg`, one = (name: string, type: Parameters<typeof galleryAsset>[1]) => galleryAsset(at(name), type, name, 'TMDB');
const items = uniqueGallery([one('poster', 'primary'), one('wide', 'backdrop'), one('still', 'screenshot'), one('name', 'logo'), one('thumb', 'thumb')]);
const names = (all: { label: string }[]) => all.map(({ label }) => label);

test('each of them has its own pictures, and wide ones stand in for a thumbnail nobody drew', () => {
  expect(names(optionsOf(items, 'primary', 'movie'))).toEqual(['poster']);
  expect(names(optionsOf(items, 'backdrop', 'movie'))).toEqual(['wide', 'still']);
  expect(names(optionsOf(items, 'logo', 'movie'))).toEqual(['name']);
  expect(names(optionsOf(items, 'thumb', 'movie'))).toEqual(['thumb']);
  expect(names(optionsOf(items.filter(({ artworkType }) => artworkType !== 'thumb'), 'thumb', 'movie'))).toEqual(['wide', 'still']);
});
test('an episode has one picture, and is never shown as a poster', () => {
  expect(slotsOf('episode')).toEqual(['backdrop']);
  expect(names(optionsOf(items, 'backdrop', 'episode'))).toEqual(['wide', 'still', 'thumb']);
  expect(placesOf('episode').map(({ value }) => value)).toEqual(['lying', 'large', 'page']);
});
test('what is picked shows, and it stays where it is when it shows there too', () => {
  expect(placeFor('primary', 'movie', 'page')).toBe('upright');
  expect(placeFor('thumb', 'movie', 'large')).toBe('lying');
  expect(placeFor('logo', 'movie', 'page')).toBe('page');
  expect(placeFor('backdrop', 'movie', 'lying')).toBe('large');
  expect(placeFor('backdrop', 'episode', 'lying')).toBe('lying');
});
test('the cards draw a title with what was picked, and the rest as it was', () => {
  for (const kind of ['movie', 'show', 'season'] as const) {
    const own = { primary: at('old'), backdrop: at('oldwide'), thumb: at('oldthumb') };
    const item = { id: kind, kind, title: 'Saltglass', poster: own.primary, backdrop: own.backdrop, artwork: own, artworkSources: kind === 'movie' ? undefined : { [kind]: own } } as unknown as MediaView;
    const now = dressed(item, { primary: items[0], thumb: items.find(({ artworkType }) => artworkType === 'thumb') });
    expect(picturesOf(now, false)[0]).toContain('poster');
    expect(thumbsOf(now)[0]).toContain('/thumb');
    expect(picturesOf(now, true)[0]).toContain('oldwide');
    expect(dressed(item, {})).toBe(item);
  }
});
test('only what changed is sent, and automatic again is said as such', () => {
  const saved = { primary: 'a', logo: 'b' }, now = { primary: undefined, logo: 'b', thumb: 'c' };
  expect(changedIn(now, saved)).toEqual(['primary', 'thumb']);
  expect(picksOf(now, saved)).toEqual({ primary: null, thumb: 'c' });
});

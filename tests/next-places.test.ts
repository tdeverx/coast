import { describe, expect, test } from 'bun:test';
import { libraryOptionsSchema } from '#lib/server/queries/library.js';
import { libraryTypeOf, libraryTypeQuery, libraryTypes } from '#lib/library-types.js';
import { labelPath } from '#lib/topics.js';
import { homeOf, inClassic, nameAt, pages, placeAt, placesFor, thingAt, types, type Has } from '../src/next/places';
import { keptFor } from '../src/next/library/lists';
import { movedTo } from '../src/next/moved';
import * as v from 'valibot';

const all: Has = { features: { social: true }, planning: true, experimentalMusic: true, experimentalGaming: true, experimentalBooks: true, experimentalComics: true };
const none: Has = { features: {}, planning: false, experimentalMusic: false, experimentalGaming: false, experimentalBooks: false, experimentalComics: false };
const at = (href: string, among = placesFor(all)) => placeAt(new URL(href, 'http://coast'), among)?.id;
const names = (has: Has) => placesFor(has).map(({ name }) => name);

describe('the places in the menu', () => {
  test('old genre names and exact manual labels keep their destinations when changing views', () => {
    const before = new URL('/genres/Sci-Fi%20%26%20Fantasy', 'https://example.invalid/');
    expect(nameAt(before.pathname, before.searchParams)).toBe('Science fiction');
    expect(thingAt(before)?.ways.map(one => one.href)).toEqual(['/genres/Science%20fiction','/genres/Science%20fiction?view=library']);
    const manual = new URL(labelPath('War & Politics'), before);
    expect(nameAt(manual.pathname, manual.searchParams)).toBe('War & Politics');
    expect(thingAt(manual)?.ways[1]?.href).toBe('/genres/War%20%26%20Politics?exact=1&view=library');
    expect(nameAt('/studios/Sci-Fi')).toBe('Sci-Fi');
  });
  test('the shared places, then one for each type', () => {
    expect(names(all)).toEqual(['For You', 'Friends', 'Genres', 'Upcoming', 'Movies and shows', 'People', 'Movies', 'Shows', 'Music', 'Books', 'Comics', 'Games']);
  });
  test('the ways to see Home honour Social independently of planning', () => {
    const way = (has: Has) => thingAt(new URL('/for-you?view=friends', 'http://coast'), placesFor(has));
    expect(way(all)?.ways.map(one => one.value)).toEqual(['for-you', 'friends', 'upcoming']);
    expect(way({ ...all, planning: false })?.way).toBe('friends');
    expect(way({ ...all, features: { social: false } })).toBeUndefined();
  });
  test('what is switched off is not there', () => {
    expect(names(none)).toEqual(['For You', 'Genres', 'Movies and shows', 'People', 'Movies', 'Shows']);
    expect(names({ ...all, features: { screen: false, planning: false, book: false } as Has['features'] })).toEqual(['For You', 'Genres', 'Music', 'Comics', 'Games']);
    expect(names({ ...none, features: { screen: false } as Has['features'] })).not.toContain('Genres');
  });
  test('a profile that only gets what its home allows has For You and its library, and Discover only then', () => {
    const limited = { ...none, limited: true, features: { social: true }, planning: true };
    expect(names(limited)).toEqual(['For You', 'Movies and shows', 'People', 'Movies', 'Shows']);
    const thing = (has: Has, discovers: boolean) => thingAt(new URL('/library?kind=movie', 'http://coast'), placesFor(has), discovers)?.ways.map(({ value }) => value);
    expect([thing(limited, true), thing(limited, false)]).toEqual([['discover', 'library'], ['library']]);
    // Theirs is of movies and shows only, whatever else its home lets it have.
    const way = (kind: string) => thingAt(new URL(`/library?kind=${kind}`, 'http://coast'), undefined, 'screen')?.ways.map(({ value }) => value);
    expect(['movie', 'show', 'music', 'book'].map(way)).toEqual([['discover', 'library'], ['discover', 'library'], ['library'], ['library']]);
  });
  test('each address leads back to its own place', () => {
    for (const { id, href } of [...pages, ...types]) expect(at(href)).toBe(id);
  });
  test('an address of the classic library is the type it is about', () => {
    expect(at('/library')).toBe('movie');
    expect(at('/library?view=listen&kind=track')).toBe('music');
    expect(at('/library?view=play&tracking=all')).toBe('game');
    expect(at('/library?view=read&kind=comic')).toBe('comic');
    expect(at('/library', placesFor({ ...all, features: { screen: false } as Has['features'] }))).toBe('music');
  });
  test('a list someone made, a plan and a title are not in the menu', () => {
    for (const href of ['/lists?view=0b1f', '/lists?view=favourites', '/lists', '/genres/Drama', '/planning', '/media/1', '/backstage', '/library/x']) expect(at(href)).toBeUndefined();
    expect([at('/genres'), at('/library?kind=screen'), at('/library?kind=screen', placesFor({ ...all, features: { screen: false } as Has['features'] }))]).toEqual(['genres', 'screen', 'music']);
  });
  test('a page that is gone leads to its new place', () => {
    const to = (href: string, own?: string) => movedTo(new URL(href, 'http://coast'), own), kept = '/library?kind=screen&which=kept';
    expect(to('/planning?view=calendar')).toBe('/planning?view=releases');
    expect([to('/planning?view=releases'), to('/planning')]).toEqual([undefined, undefined]);
    expect(['', '?view=watching', '?view=up-next', '?view=paused&kind=show', '?view=nonsense&kind=book', '?username=robin'].map((query) => to(`/progress${query}`))).toEqual([
      `${kept}&seen=going&order=last`, `${kept}&seen=going&order=last`, `${kept}&seen=next&order=last`, '/library?kind=show&which=kept&seen=paused&order=last', '/library?kind=book&which=kept&seen=going&order=last', '/profile/robin',
    ]);
    expect(['', '?view=watchlist&kind=movie', '?view=favourites', '?view=watchlist&kind=album', '?view=collection'].map((query) => to(`/lists${query}`))).toEqual([
      `${kept}&yours=later&order=added`, '/library?kind=movie&which=kept&yours=later&order=added', `${kept}&yours=liked&order=added`, '/library?kind=album&which=kept&yours=later', kept,
    ]);
    expect([to('/media/0b1f/cast'), to('/media/0b1f')]).toEqual(['/library?kind=people&in=0b1f', undefined]);
    // Lists are on a profile, and on For You for someone without one. One list keeps its page.
    expect([to('/lists?view=all', 'robin'), to('/lists?view=all'), to('/lists?view=0b1f', 'robin')]).toEqual(['/profile/robin?section=lists', '/for-you', undefined]);
  });
  test('a title lives with its type', () => {
    expect(['movie', 'episode', 'artist', 'comic', 'game'].map((kind) => homeOf(kind)?.name)).toEqual(['Movies', 'Shows', 'Music', 'Comics', 'Games']);
    expect(homeOf('game', placesFor(none))).toBeUndefined();
    expect(homeOf(undefined)).toBeUndefined();
  });
});

describe('what stands on them', () => {
  test('a type is asked for by what the library takes', () => {
    for (const type of ['movie', 'show'] as const) {
      const query = Object.fromEntries(libraryTypeQuery(type, { page: 2, sort: 'title', segment: 'continue' }));
      expect(v.safeParse(libraryOptionsSchema, { ...query, page: Number(query.page), tracking: query.selection }).success).toBe(true);
    }
    for (const type of libraryTypes) expect(libraryTypeOf(libraryTypeQuery(type))).toBe(type);
  });
  test('what was kept for later has a row for each type someone has', () => {
    expect(keptFor(placesFor(none)).map(({ name }) => name)).toEqual(['Movies for later', 'Shows for later']);
    expect(keptFor(placesFor(all))).toHaveLength(6);
  });
  test('only an address the classic interface has a page for leads there', () => {
    const there = (href: string) => inClassic(new URL(href, 'http://coast'));
    for (const href of ['/library?username=robin', '/planning', '/planning?view=plans', '/settings/account', '/synced/one', '/music/one/two']) expect(there(href)).toBe(true);
    // Not a page anywhere, or switched off on this server and so in neither.
    for (const href of ['/nonsense', '/friends', '/libraryfoo', '/planning?view=releases', '/planning?view=calendar']) expect(there(href)).toBe(false);
  });
});

import { describe, expect, test } from 'bun:test';
import { libraryOptionsSchema } from '#lib/server/queries/library.js';
import { libraryTypeOf, libraryTypeQuery, libraryTypes } from '#lib/library-types.js';
import { homeOf, pages, placeAt, placesFor, types, type Has } from '../src/next/places';
import { laterOf, soonOf, upcomingOf } from '../src/next/library/lists';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import * as v from 'valibot';

const all: Has = { features: {}, planning: true, experimentalMusic: true, experimentalGaming: true, experimentalBooks: true, experimentalComics: true };
const none: Has = { ...all, planning: false, experimentalMusic: false, experimentalGaming: false, experimentalBooks: false, experimentalComics: false };
const at = (href: string, among = placesFor(all)) => placeAt(new URL(href, 'http://coast'), among)?.id;
const names = (has: Has) => placesFor(has).map(({ name }) => name);

describe('the places in the menu', () => {
  test('four for everything, then one for each type', () => {
    expect(names(all)).toEqual(['For You', 'Discover', 'Later', 'Upcoming', 'Movies', 'Shows', 'Music', 'Books', 'Comics', 'Games']);
  });
  test('what is switched off is not there', () => {
    expect(names(none)).toEqual(['For You', 'Discover', 'Later', 'Movies', 'Shows']);
    expect(names({ ...all, features: { screen: false, planning: false, book: false } as Has['features'] })).toEqual(['For You', 'Discover', 'Later', 'Music', 'Comics', 'Games']);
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
    for (const href of ['/lists?view=0b1f', '/lists?view=favourites', '/planning', '/media/1', '/backstage', '/library/x']) expect(at(href)).toBeUndefined();
    expect(at('/lists?view=watchlist')).toBe('later');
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
  test('Later and Upcoming have only the types someone has', () => {
    expect(laterOf(placesFor(none)).map(({ name }) => name)).toEqual(['Movies', 'Shows']);
    expect(upcomingOf(placesFor(none)).map(({ name }) => name)).toEqual(['Movies and shows']);
    expect(upcomingOf(placesFor(all))).toHaveLength(4);
  });
  test('Upcoming says when, in words', () => {
    const item = { id: 'a', kind: 'album', title: 'Slow Tide', href: '/music/work/a', captionSubtitle: 'Releases 2027-01-09' } as ShelfItem;
    expect(soonOf(item, new Date('2026-12-27')).line).toBe('9 January 2027');
    expect(soonOf({ ...item, captionSubtitle: 'June Alder' } as ShelfItem).line).toBe('June Alder');
  });
});

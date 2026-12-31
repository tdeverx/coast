// What stands on the page of a type and what was kept for later: which lists, and where each is asked for. No looks in here.
import type { LibraryType } from '#lib/library-types.js';
import { libraryTypeQuery } from '#lib/library-types.js';
import { types, type Place } from '../places';

export type Sort = 'added' | 'title';
/** One list of the server, page by page. */
export type List = { id: string; name: string; path: (page: number) => string };

export const allOf = (type: LibraryType, name: string, sort: Sort): List => ({ id: `${type} ${sort}`, name, path: (page) => `library?${libraryTypeQuery(type, { page, sort })}` });

const kept: Record<LibraryType, string> = { movie: 'movie', show: 'show', music: 'album', book: 'book', comic: 'comic', game: 'game' };
/** What was kept for later, a row for every type someone has. */
export const keptFor = (places: readonly Place[]): List[] => types.filter(({ id }) => places.some((place) => place.id === id))
  .map(({ type, name }) => ({ id: `later ${type}`, name: `${name} for later`, path: (page) => `lists/content?${new URLSearchParams({ view: 'watchlist', kind: kept[type], page: String(page) })}` }));

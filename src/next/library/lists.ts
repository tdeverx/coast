// What stands on the page of a type and on Later: which lists, and where each is asked for. No looks in here.
import type { LibraryType } from '#lib/library-types.js';
import { libraryTypeQuery } from '#lib/library-types.js';
import { types, type Place } from '../places';

export type Sort = 'added' | 'title';
/** One list of the server, page by page. */
export type List = { id: string; name: string; path: (page: number) => string };

export const allOf = (type: LibraryType, name: string, sort: Sort): List => ({ id: `${type} ${sort}`, name, path: (page) => `library?${libraryTypeQuery(type, { page, sort })}` });

const kept: Record<LibraryType, string> = { movie: 'movie', show: 'show', music: 'album', book: 'book', comic: 'comic', game: 'game' };
/** What was kept for later besides movies and shows, by type, so what stands together has one shape. */
export const laterOf = (places: readonly Place[]): List[] => types.filter(({ id, type }) => type !== 'movie' && type !== 'show' && places.some((place) => place.id === id))
  .map(({ type, name }) => ({ id: `later ${type}`, name, path: (page) => `lists/content?${new URLSearchParams({ view: 'watchlist', kind: kept[type], page: String(page) })}` }));
/** The same for every type someone has, movies and shows too, as rows of a page that has more than them. */
export const keptFor = (places: readonly Place[]): List[] => types.filter(({ id }) => places.some((place) => place.id === id))
  .map(({ type, name }) => ({ id: `later ${type}`, name: `${name} for later`, path: (page) => `lists/content?${new URLSearchParams({ view: 'watchlist', kind: kept[type], page: String(page) })}` }));

// What stands on the page of a type and on Later: which lists, and where each is asked for. No looks in here.
import type { LibraryType } from '#lib/library-types.js';
import { libraryTypeQuery } from '#lib/library-types.js';
import { types, type Place } from '../places';

export type Sort = 'added' | 'title';
export const sorts: { value: Sort; label: string }[] = [{ value: 'added', label: 'Newest' }, { value: 'title', label: 'A to Z' }];
/** One list of the server, page by page. */
export type List = { id: string; name: string; path: (page: number) => string };

export const allOf = (type: LibraryType, name: string, sort: Sort): List => ({ id: `${type} ${sort}`, name, path: (page) => `library?${libraryTypeQuery(type, { page, sort })}` });
/** What someone is in the middle of. An album is over before anyone needs to find it again. */
export const halfwayOf = (type: LibraryType): List | undefined => (type === 'music' ? undefined : { id: `${type} halfway`, name: 'Halfway', path: (page) => `library?${libraryTypeQuery(type, { page, segment: 'continue' })}` });

const kept: Record<LibraryType, string> = { movie: 'movie', show: 'show', music: 'album', book: 'book', comic: 'comic', game: 'game' };
/** What was kept for later besides movies and shows, by type, so what stands together has one shape. */
export const laterOf = (places: readonly Place[]): List[] => types.filter(({ id, type }) => type !== 'movie' && type !== 'show' && places.some((place) => place.id === id))
  .map(({ type, name }) => ({ id: `later ${type}`, name, path: (page) => `lists/content?${new URLSearchParams({ view: 'watchlist', kind: kept[type], page: String(page) })}` }));

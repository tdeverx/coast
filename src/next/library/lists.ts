// What stands on the page of a type, on Later and on Upcoming: which lists, and where each is asked for. No looks in here.
import type { LibraryType } from '#lib/library-types.js';
import { libraryTypeQuery } from '#lib/library-types.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import { types, type Place } from '../places';
import { shownOf, type Shown } from '../titles';
import { day } from '../title/pages';

export type Sort = 'added' | 'title';
export const sorts: { value: Sort; label: string }[] = [{ value: 'added', label: 'Newest' }, { value: 'title', label: 'A to Z' }];
/** One list of the server, page by page. */
export type List = { id: string; name: string; path: (page: number) => string };

export const allOf = (type: LibraryType, name: string, sort: Sort): List => ({ id: `${type} ${sort}`, name, path: (page) => `library?${libraryTypeQuery(type, { page, sort })}` });
/** What someone is in the middle of. An album is over before anyone needs to find it again. */
export const halfwayOf = (type: LibraryType): List | undefined => (type === 'music' ? undefined : { id: `${type} halfway`, name: 'Halfway', path: (page) => `library?${libraryTypeQuery(type, { page, segment: 'continue' })}` });

const kept: Record<LibraryType, string> = { movie: 'movie', show: 'show', music: 'album', book: 'book', comic: 'comic', game: 'game' };
/** What was kept for later, by type, so what stands together has one shape. */
export const laterOf = (places: readonly Place[]): List[] => types.filter(({ id }) => places.some((place) => place.id === id))
  .map(({ type, name }) => ({ id: `later ${type}`, name, path: (page) => `lists/content?${new URLSearchParams({ view: 'watchlist', kind: kept[type], page: String(page) })}` }));
/** What comes out soon, of what someone follows. The server knows it for a few types together. */
export const upcomingOf = (places: readonly Place[]): List[] => ([['screen', 'Movies and shows', ['movie', 'show']], ['music', 'Music', ['music']], ['reading', 'Books and comics', ['book', 'comic']], ['game', 'Games', ['game']]] as const)
  .filter(([, , of]) => of.some((type) => places.some((place) => place.type === type)))
  .map(([category, name]) => ({ id: `upcoming ${category}`, name, path: (page) => `planning?${new URLSearchParams({ view: 'releases', category, page: String(page) })}` }));

/** On Upcoming the line under a name says when, in words. */
export function soonOf(item: ShelfItem, now = new Date()): Shown {
  const shown = shownOf(item), on = /^Releases (\d{4}-\d{2}-\d{2})/.exec(item.captionSubtitle ?? '')?.[1];
  return on ? { ...shown, line: day(new Date(`${on}T12:00:00`), now) } : shown;
}

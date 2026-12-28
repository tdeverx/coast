import type { IconName } from 'coastal';
import type { MediumFeatures } from '#lib/experimental.js';
import { libraryTypeEnabled, libraryTypeOf, libraryTypes, type LibraryType } from '#lib/library-types.js';

/** A place the menu leads to. Each keeps the address it has in the classic interface. */
export type Place = {
  id: string; href: string; name: string; icon: IconName;
  /** What else the search finds it by. */
  also?: string;
  /** Always an icon on top of the menu, whatever else is in it. */
  core?: boolean;
  /** One of the types the library is split by. */
  type?: LibraryType;
};
/** They are about all types together. */
export const pages: readonly Place[] = [
  { id: 'for-you', href: '/for-you', name: 'For You', icon: 'home', core: true },
  { id: 'later', href: '/lists', name: 'Later', icon: 'bookmark', core: true, also: 'watchlist kept' },
  { id: 'lists', href: '/lists?view=all', name: 'Lists', icon: 'list', also: 'playlist playlists ranked' },
  { id: 'genres', href: '/genres', name: 'Genres', icon: 'layers', also: 'genre mood' },
  { id: 'upcoming', href: '/planning?view=releases', name: 'Upcoming', icon: 'clock', also: 'releases soon' },
  { id: 'calendar', href: '/planning?view=calendar', name: 'Calendar', icon: 'calendar', core: true, also: 'releases month' },
];
const called: Record<LibraryType, Pick<Place, 'name' | 'icon' | 'also'>> = {
  movie: { name: 'Movies', icon: 'film', also: 'library films' }, show: { name: 'Shows', icon: 'tv', also: 'library series tv' }, music: { name: 'Music', icon: 'music', also: 'library albums' },
  book: { name: 'Books', icon: 'book', also: 'library' }, comic: { name: 'Comics', icon: 'comic', also: 'library' }, game: { name: 'Games', icon: 'gamepad', also: 'library' },
};
export const types: readonly (Place & { type: LibraryType })[] = libraryTypes.map((type) => ({ id: type, type, href: `/library?kind=${type}`, ...called[type] }));
const all = [...pages, ...types];

/** What of it someone has: a type that is switched off is not there, neither are genres without movies and shows, and neither is what is coming when nobody plans. */
export type Has = MediumFeatures & { features: { planning?: boolean }; planning?: boolean };
export const placesFor = (has: Has): Place[] => [
  ...pages.filter(({ id }) => (id !== 'upcoming' && id !== 'calendar') || (has.planning && has.features.planning !== false)).filter(({ id }) => id !== 'genres' || libraryTypeEnabled(has, 'movie')),
  ...types.filter(({ type }) => libraryTypeEnabled(has, type)),
];

type Address = { pathname: string; searchParams: Pick<URLSearchParams, 'get'> };
/** The place this address is. The library without a type is the first there is, which `placesFor` knows. */
export function placeAt({ pathname, searchParams }: Address, among: readonly Place[] = all): Place | undefined {
  if (pathname === '/library') { const type = libraryTypeOf(searchParams); return (type && among.find((place) => place.type === type)) ?? among.find((place) => place.type); }
  // What they kept, all their lists and each of those have one address. A list on its own is not in the menu.
  if (pathname === '/lists') { const view = searchParams.get('view') ?? 'watchlist', id = { watchlist: 'later', all: 'lists' }[view]; return among.find((place) => place.id === id); }
  // What comes, as weeks or as a calendar, and what someone planned are views of one address. The last is not in the menu.
  if (pathname === '/planning') { const id = { releases: 'upcoming', calendar: 'calendar' }[searchParams.get('view') ?? '']; return among.find((place) => place.id === id); }
  return among.find(({ href }) => href.split('?')[0] === pathname);
}

const kinds: Record<string, LibraryType> = { movie: 'movie', collection: 'movie', show: 'show', season: 'show', episode: 'show', book: 'book', comic: 'comic', album: 'music', artist: 'music', track: 'music', game: 'game' };
/** Where a title lives, by what it is. */
export const homeOf = (kind: string | undefined, among: readonly Place[] = all) => (kind ? among.find(({ type }) => type && type === kinds[kind]) : undefined);
/** The same by its address alone, for what says it there. */
export const kindAt = (pathname: string) => (pathname.startsWith('/music/') ? 'album' : pathname.startsWith('/games/') ? 'game' : undefined);

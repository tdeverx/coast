import type { IconName } from 'coastal';
import { labelPath, topicAt } from '#lib/topics.js';
import type { MediumFeatures } from '#lib/experimental.js';
import type { HomeParts } from '#lib/features.js';
import { libraryTypeEnabled, libraryTypeOf, libraryTypes, type LibraryType } from '#lib/library-types.js';

/** A place the search leads to. Each keeps the address it has in the classic interface. */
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
  { id: 'for-you', href: '/for-you', name: 'For You', icon: 'sparkle', core: true, also: 'home' },
  { id: 'friends', href: '/for-you?view=friends', name: 'Friends', icon: 'friends', also: 'home together comments reviews social people' },
  { id: 'later', href: '/lists', name: 'Later', icon: 'bookmark', core: true, also: 'watchlist kept' },
  { id: 'lists', href: '/lists?view=all', name: 'Lists', icon: 'list', also: 'playlist playlists ranked' },
  { id: 'genres', href: '/genres', name: 'Genres', icon: 'layers', also: 'genre theme mood' },
  { id: 'upcoming', href: '/planning?view=releases', name: 'Upcoming', icon: 'calendar', also: 'releases soon guide home calendar month' },
];
const called: Record<LibraryType, Pick<Place, 'name' | 'icon' | 'also'>> = {
  movie: { name: 'Movies', icon: 'film', also: 'library films' }, show: { name: 'Shows', icon: 'tv', also: 'library series tv' }, music: { name: 'Music', icon: 'music', also: 'library albums artists songs tracks' },
  book: { name: 'Books', icon: 'book', also: 'library' }, comic: { name: 'Comics', icon: 'comic', also: 'library' }, game: { name: 'Games', icon: 'gamepad', also: 'library' },
};
export const types: readonly (Place & { type: LibraryType })[] = libraryTypes.map((type) => ({ id: type, type, href: `/library?kind=${type}`, ...called[type] }));
const all = [...pages, ...types];

/** What of it someone has: a type that is switched off is not there, neither are genres without a library, and neither is what is coming when nobody plans. */
export type Has = MediumFeatures & { features: { planning?: boolean; social?: boolean }; planning?: boolean; /** A profile that only gets what its home allows has For You, its library, and what `parts` says. */ limited?: boolean; parts?: HomeParts | null };
export const placesFor = (has: Has): Place[] => [
  ...pages.filter(({ id }) => {
    if (has.limited) return id === 'for-you' || (id === 'later' || id === 'lists') && !!has.parts?.[id];
    if (id === 'friends') return !!has.features.social;
    if (id === 'upcoming') return has.planning && has.features.planning !== false;
    return id !== 'genres' || libraryTypes.some(type => libraryTypeEnabled(has, type));
  }),
  ...types.filter(({ type }) => libraryTypeEnabled(has, type)),
];

type Address = { pathname: string; searchParams: Pick<URLSearchParams, 'get'> };
/** The place this address is. The library without a type is the first there is, which `placesFor` knows. */
export function placeAt({ pathname, searchParams }: Address, among: readonly Place[] = all): Place | undefined {
  if (pathname === '/for-you' && searchParams.get('view') === 'friends') return among.find(({ id }) => id === 'friends');
  if (pathname === '/library' || pathname === '/discover') { const type = libraryTypeOf(searchParams); return (type && among.find((place) => place.type === type)) ?? among.find((place) => place.type); }
  // What they kept, all their lists and each of those have one address. A list on its own is not in the menu.
  if (pathname === '/lists') { const view = searchParams.get('view') ?? 'watchlist', id = { watchlist: 'later', all: 'lists' }[view]; return among.find((place) => place.id === id); }
  // What comes and what someone planned are views of one address. The last is not in the menu.
  if (pathname === '/planning') return searchParams.get('view') === 'releases' ? among.find(({ id }) => id === 'upcoming') : undefined;
  return among.find(({ href }) => href.split('?')[0] === pathname);
}

const kinds: Record<string, LibraryType> = { movie: 'movie', collection: 'movie', show: 'show', season: 'show', episode: 'show', book: 'book', comic: 'comic', album: 'music', artist: 'music', track: 'music', game: 'game' };
/** Where a title lives, by what it is. */
export const homeOf = (kind: string | undefined, among: readonly Place[] = all) => (kind ? among.find(({ type }) => type && type === kinds[kind]) : undefined);
/** The same by its address alone, for what says it there. */
export const kindAt = (pathname: string) => (pathname.startsWith('/music/') ? 'album' : pathname.startsWith('/games/') ? 'game' : undefined);

/** Where a page that is gone has its new place. Links to it are still about: in letters, in bookmarks and in what someone sent. */
export function movedTo({ pathname, searchParams }: Address): string | undefined {
  if (pathname === '/planning' && searchParams.get('view') === 'calendar') return '/planning?view=releases';
  return undefined;
}

/** One of the ways to see the same thing, at the top left. */
export type Way = { value: string; label: string; icon: IconName; href: string };
const one = /^\/(genres|studios|networks|people)\/([^/]+)$/;
/**
 * What an address is about, however it is seen: home, a type, or one genre, studio, network or person. Nothing for a page that is one of a kind.
 * Home has For You, Friends and Upcoming. The other places have Discover and Library.
 */
export function thingAt({ pathname, searchParams }: Address, among: readonly Place[] = all, /** Whether whoever looks has Discover, or only that of movies and shows. */ discovers: boolean | 'screen' = true): { key: string; ways: Way[]; way: string; home?: boolean } | undefined {
  const place = placeAt({ pathname, searchParams }, among);
  const home = ['for-you', 'friends', 'upcoming'];
  if (place && home.includes(place.id)) {
    const ways = home.flatMap(id => {
      const one = among.find(item => item.id === id);
      return one ? [{ value: one.id, label: one.name, icon: one.icon, href: one.href }] : [];
    });
    return { key: 'home', home: true, way: place.id, ways };
  }
  const ways = (rows: string, grid: string, rowed = !!discovers): Way[] => [...(rowed ? [{ value: 'discover', label: 'Discover', icon: 'discover' as const, href: rows }] : []), { value: 'library', label: 'Library', icon: 'grid', href: grid }];
  if ((pathname === '/library' || pathname === '/discover') && place?.type && !searchParams.get('username') && !searchParams.get('of')) return { key: `type ${place.type}`, way: pathname.slice(1), ways: ways(`/discover?kind=${place.type}`, place.href, discovers === true || discovers === 'screen' && ['movie', 'show'].includes(place.type)) };
  if (one.test(pathname)) {
    const href = pathname.startsWith('/genres/') ? labelPath(nameAt(pathname, searchParams)!) : pathname;
    return { key: href, way: searchParams.get('view') === 'library' ? 'library' : 'discover', ways: ways(href, href + (href.includes('?') ? '&' : '?') + 'view=library') };
  }
  return undefined;
}
/** What one genre, studio, network or person is called by its address, where the address says it. */
export function nameAt(pathname: string, params?: Address['searchParams']) {
  const [, of, name] = one.exec(pathname) ?? [];
  if (!name || of === 'people') return;
  const label = decodeURIComponent(name);
  return of === 'genres' ? topicAt(label, params) : label;
}

const classic = /^\/(?:discover|for-you|games|library|lists|media\/[^/]+|music|people\/[^/]+|personalise|planning|profile\/[^/]+|progress|search|settings|synced\/[^/]+)(?:\/|$)/;
/** Whether the classic interface has a page for an address that has none here, so nobody is sent there for nothing. What comes out soon is there only where the server has it, and then it is here too. */
export const inClassic = ({ pathname, searchParams }: Address) => classic.test(pathname) && !(pathname === '/planning' && ['releases', 'calendar'].includes(searchParams.get('view') ?? ''));

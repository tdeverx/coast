// Where a page that is gone has its new place. Links to it are still about: in letters, in bookmarks and in what someone sent. No looks in here.
import { profileListsPath, profilePath } from '#lib/profile/url.js';
import { peoplePath } from './library/people';
import { libraryPath } from './library/sentence';
import { hrefOf, typeOf, type View } from './progress/views';

/** Every name a part of the progress ever had in an address. */
const parts: Record<string, View> = { watching: 'continue', continue: 'continue', 'up-next': 'next', next: 'next', paused: 'paused', later: 'later', watchlist: 'later', favourites: 'favourites', finished: 'finished', dropped: 'dropped' };
const music = new Set(['music', 'album', 'artist', 'track']);

/** `own`: whoever looks. Their lists are on their profile. */
export function movedTo({ pathname, searchParams }: { pathname: string; searchParams: Pick<URLSearchParams, 'get'> }, own?: string): string | undefined {
  const view = searchParams.get('view') ?? '', kind = searchParams.get('kind') ?? '', type = typeOf(kind), whose = searchParams.get('username');
  const cast = /^\/media\/([^/]+)\/cast$/.exec(pathname)?.[1];
  if (cast) return peoplePath(decodeURIComponent(cast));
  if (pathname === '/planning') return view === 'calendar' ? '/planning?view=releases' : undefined;
  if (pathname === '/progress') return whose ? profilePath(whose) : hrefOf(type, parts[view] ?? 'continue');
  if (pathname !== '/lists') return undefined;
  if (view === 'all') return own ? profileListsPath(own) : '/for-you';
  const part = ({ '': 'later', watchlist: 'later', favourites: 'favourites' } as const)[view];
  if (part) return music.has(kind) ? libraryPath(kind, { which: 'kept', yours: part === 'later' ? 'later' : 'liked' }) : hrefOf(type, part);
  return view === 'collection' ? libraryPath(music.has(kind) || type !== 'all' ? kind : 'screen', { which: 'kept' }) : undefined;
}

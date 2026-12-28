// Every page there is, and what each becomes. No looks in here.
import type { IconName } from '../../coastal';

/** `rows` and `grid` are the two ways to explore. `bar` has the media bar at its foot, and `other` is not for exploring. */
export type Shape = 'rows' | 'grid' | 'both' | 'bar' | 'other';
export type PageId = 'for-you' | 'discover' | 'later' | 'guide' | 'lists' | 'genres' | 'library' | 'genre' | 'studio' | 'person' | 'title' | Opened;
/** One of its kind, by its id. */
export type Opened = 'album' | 'artist' | 'book' | 'comic' | 'game' | 'prizes' | 'collection' | 'automation';
/** `menu`: where it is in the menu, so nothing leads back from it. `beside` is reached from the foot of the page it belongs to. */
export type Page = { name: string; icon: IconName; menu?: 'core' | 'line' | 'beside' };
export const pages: Record<PageId, Page> = {
  'for-you': { name: 'For You', icon: 'home', menu: 'core' }, discover: { name: 'Discover', icon: 'discover', menu: 'core' }, later: { name: 'Later', icon: 'bookmark', menu: 'core' }, guide: { name: 'Guide', icon: 'calendar', menu: 'beside' },
  lists: { name: 'Lists', icon: 'list', menu: 'line' }, genres: { name: 'Genres', icon: 'layers', menu: 'line' },
  album: { name: 'Album', icon: 'music' }, artist: { name: 'Artist', icon: 'user' }, book: { name: 'Book', icon: 'book' }, comic: { name: 'Comic', icon: 'comic' }, game: { name: 'Game', icon: 'gamepad' }, prizes: { name: 'Achievements', icon: 'trophy' }, collection: { name: 'Collection', icon: 'layers' }, automation: { name: 'Automation', icon: 'layers' },
  library: { name: 'Library', icon: 'library' }, genre: { name: 'Fantasy', icon: 'layers' }, studio: { name: 'Studio', icon: 'film' }, person: { name: 'Person', icon: 'user' },
  title: { name: 'Pages', icon: 'menu' },
};

export type Line = { name: string; icon: IconName; /** What stands at its foot, when anything does. */ foot?: string; to?: PageId; /** Which one, for a page there are many of. */ id?: string; /** It opens in the sidebar. */ side?: boolean };
/** All of Coast, by what it is. Without `to` it can't be opened here. */
export const map: { name: string; shape: Shape; all: Line[] }[] = [
  { name: 'Rows', shape: 'rows', all: [
    { name: 'For You', icon: 'home', foot: 'One feed, picked for you', to: 'for-you' }, { name: 'Discover', icon: 'discover', foot: 'The same feed, new to you', to: 'discover' }, { name: 'Later', icon: 'bookmark', foot: 'The same feed, what you saved', to: 'later' }, { name: 'Guide', icon: 'calendar', foot: 'Beside the feed', to: 'guide' },
    { name: 'Lists', icon: 'list', foot: 'New list', to: 'lists' }, { name: 'Genres', icon: 'layers', to: 'genres' }, { name: 'Your profile', icon: 'user', foot: 'Waits for your yes' },
  ] },
  { name: 'Each as rows, and as the grid', shape: 'both', all: [
    { name: 'Movies', icon: 'film', foot: 'Rows of it, or the library', to: 'for-you', id: 'movie' }, { name: 'Shows', icon: 'tv', foot: 'Rows of it, or the library', to: 'for-you', id: 'show' }, { name: 'Music', icon: 'music', foot: 'Rows of it, or the library', to: 'for-you', id: 'album' }, { name: 'Books', icon: 'book', foot: 'Rows of it, or the library', to: 'for-you', id: 'book' }, { name: 'Comics', icon: 'comic', foot: 'Rows of it, or the library', to: 'for-you', id: 'comic' }, { name: 'Games', icon: 'gamepad', foot: 'Rows of it, or the library', to: 'for-you', id: 'game' },
    { name: 'A genre', icon: 'layers', foot: 'Rows of it, or the library', to: 'genre' }, { name: 'Network or studio', icon: 'globe', foot: 'Rows of it, or the library', to: 'studio' }, { name: 'Person', icon: 'user', foot: 'Rows of it, or the library', to: 'person' },
  ] },
  { name: 'The one grid', shape: 'grid', all: [
    { name: 'Library', icon: 'library', foot: 'A sentence that says what is in it', to: 'library' }, { name: 'Your progress', icon: 'play', foot: 'The library, set to in progress', to: 'library', id: 'all/continue' }, { name: 'A list', icon: 'list', foot: 'The library, set to that list', to: 'library', id: 'all/list%3AFor%20rainy%20days' }, { name: 'Full cast', icon: 'friends', foot: 'The library, set to people', to: 'library', id: 'person/cast%3Aavengers-age-of-ultron' },
  ] },
  { name: 'Not for exploring, keeps the media bar', shape: 'bar', all: [{ name: 'Movie or show', icon: 'film', foot: 'Media bar', to: 'title' }, { name: 'Collection', icon: 'layers', foot: 'Media bar, one part for each', to: 'collection' }, { name: 'Book', icon: 'book', foot: 'Media bar along its series', to: 'book' }, { name: 'Comic', icon: 'comic', foot: 'Media bar along its issues', to: 'comic' }, { name: 'World', icon: 'orbit', foot: 'Media bar' }] },
  { name: 'Not for exploring', shape: 'other', all: [{ name: 'Album', icon: 'music', foot: 'What plays has its own player', to: 'album' }, { name: 'Artist', icon: 'user', to: 'artist' }, { name: 'Game', icon: 'gamepad', to: 'game' }, { name: 'Achievements', icon: 'trophy', to: 'prizes' }, { name: 'An automation’s canvas', icon: 'layers', foot: 'Settings or canvas', to: 'automation' }, { name: 'Backstage', icon: 'server', foot: 'In the sidebar', side: true }, { name: 'Settings, activity, requests', icon: 'settings', foot: 'In the sidebar' }] },
];

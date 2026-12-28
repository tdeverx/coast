// Every page there is, and what each becomes. No looks in here.
import type { IconName } from '../../coastal';

/** `rows` and `grid` are the two ways to explore. `bar` has the media bar at its foot, and `other` is not for exploring. */
export type Shape = 'rows' | 'grid' | 'both' | 'bar' | 'other';
export type PageId = 'for-you' | 'discover' | 'suggestions' | 'guide' | 'library' | 'genre' | 'studio' | 'person' | 'title' | Opened;
/** One of its kind, by its id. */
export type Opened = 'album' | 'artist' | 'book' | 'comic' | 'game' | 'prizes' | 'collection' | 'automation';
/** `menu`: it is in the menu, so nothing leads back from it. `own`: under a name of its own, `beside`: at the foot of that one, `types`: once for every type. */
export type Page = { name: string; icon: IconName; menu?: 'own' | 'beside' | 'types' };
export const pages: Record<PageId, Page> = {
  'for-you': { name: 'Home', icon: 'home', menu: 'own' }, guide: { name: 'Guide', icon: 'home', menu: 'beside' }, discover: { name: 'Discover', icon: 'discover', menu: 'types' }, suggestions: { name: 'Suggestions', icon: 'library', menu: 'types' },
  album: { name: 'Album', icon: 'music' }, artist: { name: 'Artist', icon: 'user' }, book: { name: 'Book', icon: 'book' }, comic: { name: 'Comic', icon: 'comic' }, game: { name: 'Game', icon: 'gamepad' }, prizes: { name: 'Achievements', icon: 'trophy' }, collection: { name: 'Collection', icon: 'layers' }, automation: { name: 'Automation', icon: 'layers' },
  library: { name: 'Library', icon: 'library' }, genre: { name: 'Fantasy', icon: 'layers' }, studio: { name: 'Studio', icon: 'film' }, person: { name: 'Person', icon: 'user' },
  title: { name: 'Pages', icon: 'menu' },
};

export type Line = { name: string; icon: IconName; /** What stands at its foot, when anything does. */ foot?: string; to?: PageId; /** Which one, for a page there are many of. */ id?: string; /** It opens in the sidebar. */ side?: boolean };
/** All of Coast, by what it is. Without `to` it can't be opened here. */
export const map: { name: string; shape: Shape; all: Line[] }[] = [
  { name: 'Home, only yours', shape: 'rows', all: [{ name: 'For You', icon: 'home', foot: 'Only what you saved and follow', to: 'for-you' }, { name: 'Guide', icon: 'calendar', to: 'guide' }, { name: 'Your profile', icon: 'user', foot: 'Waits for your yes' }] },
  { name: 'Discover, only rows', shape: 'rows', all: [{ name: 'Movies', icon: 'film', to: 'discover', id: 'movie' }, { name: 'Shows', icon: 'tv', to: 'discover', id: 'show' }, { name: 'Music', icon: 'music', to: 'discover', id: 'album' }, { name: 'Books', icon: 'book', to: 'discover', id: 'book' }, { name: 'Comics', icon: 'comic', to: 'discover', id: 'comic' }, { name: 'Games', icon: 'gamepad', to: 'discover', id: 'game' }] },
  { name: 'Library, as rows and as the grid', shape: 'both', all: [
    { name: 'Movies', icon: 'film', foot: 'Suggestions or Library', to: 'suggestions', id: 'movie' }, { name: 'Shows', icon: 'tv', foot: 'Suggestions or Library', to: 'suggestions', id: 'show' }, { name: 'Music', icon: 'music', foot: 'Suggestions or Library', to: 'suggestions', id: 'album' }, { name: 'Books', icon: 'book', foot: 'Suggestions or Library', to: 'suggestions', id: 'book' }, { name: 'Comics', icon: 'comic', foot: 'Suggestions or Library', to: 'suggestions', id: 'comic' }, { name: 'Games', icon: 'gamepad', foot: 'Suggestions or Library', to: 'suggestions', id: 'game' },
    { name: 'A genre', icon: 'layers', foot: 'Suggestions or Library', to: 'genre' }, { name: 'Network or studio', icon: 'globe', foot: 'Suggestions or Library', to: 'studio' }, { name: 'Person', icon: 'user', foot: 'Suggestions or Library', to: 'person' },
  ] },
  { name: 'The one grid', shape: 'grid', all: [
    { name: 'Library', icon: 'library', foot: 'One menu to sort and filter', to: 'library' }, { name: 'Your progress', icon: 'play', foot: 'The library, set to in progress', to: 'library', id: 'all/continue' }, { name: 'A list', icon: 'list', foot: 'The library, set to that list', to: 'library', id: 'all/list%3AFor%20rainy%20days' }, { name: 'Full cast', icon: 'friends', foot: 'The library, set to people', to: 'library', id: 'person/cast%3Aavengers-age-of-ultron' },
  ] },
  { name: 'Not for exploring, keeps the media bar', shape: 'bar', all: [{ name: 'Movie or show', icon: 'film', foot: 'Media bar', to: 'title' }, { name: 'Collection', icon: 'layers', foot: 'Media bar, one part for each', to: 'collection' }, { name: 'Book', icon: 'book', foot: 'Media bar along its series', to: 'book' }, { name: 'Comic', icon: 'comic', foot: 'Media bar along its issues', to: 'comic' }, { name: 'World', icon: 'orbit', foot: 'Media bar' }] },
  { name: 'Not for exploring', shape: 'other', all: [{ name: 'Album', icon: 'music', foot: 'What plays has its own player', to: 'album' }, { name: 'Artist', icon: 'user', to: 'artist' }, { name: 'Game', icon: 'gamepad', to: 'game' }, { name: 'Achievements', icon: 'trophy', to: 'prizes' }, { name: 'An automation’s canvas', icon: 'layers', foot: 'Settings or canvas', to: 'automation' }, { name: 'Backstage', icon: 'server', foot: 'In the sidebar', side: true }, { name: 'Settings, activity, requests', icon: 'settings', foot: 'In the sidebar' }] },
];

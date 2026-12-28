// Every page there is, and what each becomes. No looks in here.
import type { IconName } from '../../coastal';

/** `rows` and `grid` are the two ways to explore. `other` is not for exploring. */
export type Shape = 'rows' | 'grid' | 'both' | 'other';
export type PageId = 'for-you' | 'discover' | 'guide' | 'library' | 'genre' | 'studio' | 'person' | 'title' | 'friends' | 'profile' | Opened;
/** One of its kind, by its id. */
export type Opened = 'album' | 'artist' | 'book' | 'comic' | 'game' | 'prizes' | 'collection' | 'automation';
/** `menu`: a place to begin at, so back from it goes home. `own`: under a name of its own, `beside`: the other way to see that one, `types`: once for every type. */
export type Page = { name: string; icon: IconName; menu?: 'own' | 'beside' | 'types' };
export const pages: Record<PageId, Page> = {
  'for-you': { name: 'Home', icon: 'home', menu: 'own' }, guide: { name: 'Upcoming', icon: 'home', menu: 'beside' }, discover: { name: 'Discover', icon: 'library', menu: 'types' },
  album: { name: 'Album', icon: 'music' }, artist: { name: 'Artist', icon: 'user' }, book: { name: 'Book', icon: 'book' }, comic: { name: 'Comic', icon: 'comic' }, game: { name: 'Game', icon: 'gamepad' }, prizes: { name: 'Achievements', icon: 'trophy' }, collection: { name: 'Collection', icon: 'layers' }, automation: { name: 'Automation', icon: 'layers' },
  library: { name: 'Library', icon: 'library' }, genre: { name: 'Fantasy', icon: 'layers' }, studio: { name: 'Studio', icon: 'film' }, person: { name: 'Person', icon: 'user' },
  title: { name: 'Pages', icon: 'menu' }, friends: { name: 'Friends', icon: 'friends', menu: 'beside' }, profile: { name: 'Profile', icon: 'user' },
};

export type Line = { name: string; icon: IconName; /** What stands at its foot, when anything does. */ foot?: string; to?: PageId; /** Which one, for a page there are many of. */ id?: string; /** It opens in the sidebar. */ side?: boolean };
/** All of Coast, by what it is. Without `to` it can't be opened here. */
export const map: { name: string; shape: Shape; all: Line[] }[] = [
  { name: 'One page, every kind', shape: 'rows', all: [
    { name: 'Show', icon: 'tv', foot: 'Episodes first', to: 'title', id: 'loki' }, { name: 'Movie', icon: 'film', foot: 'Not seen, halfway or seen', to: 'title', id: 'avengers-age-of-ultron' }, { name: 'Collection', icon: 'layers', foot: 'In order', to: 'collection' }, { name: 'Book', icon: 'book', foot: 'Its series, then its chapters', to: 'book' }, { name: 'Comic', icon: 'comic', foot: 'Its issues', to: 'comic' },
    { name: 'Album', icon: 'music', foot: 'Its songs', to: 'album' }, { name: 'Artist', icon: 'user', foot: 'What you play most', to: 'artist' }, { name: 'Game', icon: 'gamepad', foot: 'Your time, then achievements', to: 'game' }, { name: 'Achievements', icon: 'trophy', foot: 'The game as a picture', to: 'prizes' },
  ] },
  { name: 'Home, only yours', shape: 'rows', all: [{ name: 'For You', icon: 'home', foot: 'Only what you saved and follow', to: 'for-you' }, { name: 'Upcoming', icon: 'calendar', foot: 'The guide, with events on top', to: 'guide' }] },
  { name: 'Library, as Discover and as the grid', shape: 'both', all: [
    { name: 'Movies', icon: 'film', foot: 'Discover or Library', to: 'discover', id: 'movie' }, { name: 'Shows', icon: 'tv', foot: 'Discover or Library', to: 'discover', id: 'show' }, { name: 'Music', icon: 'music', foot: 'Discover or Library', to: 'discover', id: 'album' }, { name: 'Books', icon: 'book', foot: 'Discover or Library', to: 'discover', id: 'book' }, { name: 'Comics', icon: 'comic', foot: 'Discover or Library', to: 'discover', id: 'comic' }, { name: 'Games', icon: 'gamepad', foot: 'Discover or Library', to: 'discover', id: 'game' },
    { name: 'A genre', icon: 'layers', foot: 'Discover or Library', to: 'genre' }, { name: 'A network', icon: 'globe', foot: 'Discover or Library', to: 'studio', id: 'HBO' }, { name: 'A studio', icon: 'film', foot: 'Discover or Library', to: 'studio', id: 'Pixar' }, { name: 'Person', icon: 'user', foot: 'Discover or Library', to: 'person' },
  ] },
  { name: 'The one grid', shape: 'grid', all: [
    { name: 'Library', icon: 'library', foot: 'One menu to sort and filter', to: 'library' }, { name: 'Your progress', icon: 'play', foot: 'The library, set to in progress', to: 'library', id: 'all/continue' }, { name: 'A list', icon: 'list', foot: 'The library, set to that list', to: 'library', id: 'all/list%3AFor%20rainy%20days' }, { name: 'Full cast', icon: 'friends', foot: 'The library, set to people', to: 'library', id: 'person/cast%3Aavengers-age-of-ultron' },
  ] },
  { name: 'Not for exploring', shape: 'other', all: [{ name: 'World', icon: 'orbit', foot: 'Keeps its timeline' }, { name: 'An automation’s canvas', icon: 'layers', foot: 'Settings or canvas', to: 'automation' }, { name: 'Backstage', icon: 'server', foot: 'In the sidebar', side: true }, { name: 'Settings, activity, requests', icon: 'settings', foot: 'In the sidebar' }] },
];

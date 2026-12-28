// Every page there is, and what each becomes. No looks in here.
import type { IconName } from '../../coastal';

/** `rows` and `grid` are the two ways to explore. `bar` has the media bar at its foot, and `other` is not for exploring. */
export type Shape = 'rows' | 'grid' | 'both' | 'bar' | 'other';
export type PageId = 'for-you' | 'discover' | 'later' | 'guide' | 'lists' | 'genres' | 'movies' | 'shows' | 'progress' | 'genre' | 'studio' | 'person' | 'list' | 'cast' | 'title' | 'music' | 'books' | 'comics' | 'games' | Opened;
/** One of its kind, by its id. */
export type Opened = 'album' | 'artist' | 'book' | 'comic' | 'game' | 'prizes' | 'collection';
/** `menu`: where it is in the menu, so nothing leads back from it. `beside` is reached from the foot of the page it belongs to. */
export type Page = { name: string; icon: IconName; menu?: 'core' | 'line' | 'library' | 'beside' };
export const pages: Record<PageId, Page> = {
  'for-you': { name: 'For You', icon: 'home', menu: 'core' }, discover: { name: 'Discover', icon: 'sparkle', menu: 'core' }, later: { name: 'Later', icon: 'bookmark', menu: 'core' }, guide: { name: 'Guide', icon: 'calendar', menu: 'beside' },
  lists: { name: 'Lists', icon: 'list', menu: 'line' }, genres: { name: 'Genres', icon: 'layers', menu: 'line' },
  movies: { name: 'Movies', icon: 'film', menu: 'library' }, shows: { name: 'Shows', icon: 'tv', menu: 'library' },
  music: { name: 'Music', icon: 'music', menu: 'library' }, books: { name: 'Books', icon: 'book', menu: 'library' }, comics: { name: 'Comics', icon: 'comic', menu: 'library' }, games: { name: 'Games', icon: 'gamepad', menu: 'library' },
  album: { name: 'Album', icon: 'music' }, artist: { name: 'Artist', icon: 'user' }, book: { name: 'Book', icon: 'book' }, comic: { name: 'Comic', icon: 'comic' }, game: { name: 'Game', icon: 'gamepad' }, prizes: { name: 'Achievements', icon: 'trophy' }, collection: { name: 'Collection', icon: 'layers' },
  progress: { name: 'Progress', icon: 'play' }, genre: { name: 'Fantasy', icon: 'layers' }, studio: { name: 'Studio', icon: 'film' }, person: { name: 'Person', icon: 'user' },
  list: { name: 'For rainy days', icon: 'list' }, cast: { name: 'Cast and crew', icon: 'friends' }, title: { name: 'Pages', icon: 'menu' },
};

export type Line = { name: string; icon: IconName; /** What stands at its foot, when anything does. */ foot?: string; to?: PageId };
/** All of Coast, by what it is. Without `to` it can't be opened here. */
export const map: { name: string; shape: Shape; all: Line[] }[] = [
  { name: 'Rows', shape: 'rows', all: [
    { name: 'For You', icon: 'home', foot: 'One feed, picked for you', to: 'for-you' }, { name: 'Discover', icon: 'sparkle', foot: 'The same feed, new to you', to: 'discover' }, { name: 'Later', icon: 'bookmark', foot: 'The same feed, what you saved', to: 'later' }, { name: 'Guide', icon: 'calendar', foot: 'Beside the feed', to: 'guide' },
    { name: 'Lists', icon: 'list', foot: 'New list', to: 'lists' }, { name: 'Genres', icon: 'layers', to: 'genres' }, { name: 'Your profile', icon: 'user', foot: 'Waits for your yes' },
  ] },
  { name: 'Grid', shape: 'grid', all: [
    { name: 'Movies', icon: 'film', foot: 'Order, shuffle', to: 'movies' }, { name: 'Shows', icon: 'tv', foot: 'Order, shuffle', to: 'shows' }, { name: 'See all progress', icon: 'play', foot: 'Continue to Favourites', to: 'progress' },
    { name: 'A list', icon: 'list', foot: 'Shuffle', to: 'list' }, { name: 'Full cast', icon: 'friends', foot: 'Cast or crew', to: 'cast' }, 
  ] },
  { name: 'Rows, and all of it as a grid', shape: 'both', all: [
    { name: 'A genre', icon: 'layers', foot: 'Rows or all', to: 'genre' }, { name: 'Network or studio', icon: 'globe', foot: 'Rows or all', to: 'studio' }, { name: 'Person', icon: 'user', foot: 'Rows or all', to: 'person' },
    { name: 'Music', icon: 'music', foot: 'Rows or all', to: 'music' }, { name: 'Books', icon: 'book', foot: 'Rows or all', to: 'books' }, { name: 'Comics', icon: 'comic', foot: 'Rows or all', to: 'comics' }, { name: 'Games', icon: 'gamepad', foot: 'Rows or all', to: 'games' },
  ] },
  { name: 'Not for exploring, keeps the media bar', shape: 'bar', all: [{ name: 'Movie or show', icon: 'film', foot: 'Media bar', to: 'title' }, { name: 'Collection', icon: 'layers', foot: 'Media bar, one part for each', to: 'collection' }, { name: 'Book', icon: 'book', foot: 'Media bar along its series', to: 'book' }, { name: 'Comic', icon: 'comic', foot: 'Media bar along its issues', to: 'comic' }, { name: 'World', icon: 'orbit', foot: 'Media bar' }] },
  { name: 'Not for exploring', shape: 'other', all: [{ name: 'Album', icon: 'music', foot: 'What plays has its own player', to: 'album' }, { name: 'Artist', icon: 'user', to: 'artist' }, { name: 'Game', icon: 'gamepad', to: 'game' }, { name: 'Achievements', icon: 'trophy', to: 'prizes' }, { name: 'Backstage', icon: 'server', foot: 'Waits for your pick' }, { name: 'Settings, activity, requests', icon: 'settings', foot: 'In the sidebar' }] },
];

// Every page there is, and what each becomes. No looks in here.
import type { IconName } from '../../coastal';

/** `rows` and `grid` are the two ways to explore. `bar` has the media bar at its foot, and `other` is not for exploring. */
export type Shape = 'rows' | 'grid' | 'both' | 'bar' | 'other';
export type PageId = 'for-you' | 'later' | 'guide' | 'lists' | 'genres' | 'movies' | 'shows' | 'progress' | 'genre' | 'studio' | 'person' | 'list' | 'cast' | 'title';
/** `menu`: where it is in the menu, so nothing leads back from it. `beside` is reached from the foot of the page it belongs to. */
export type Page = { name: string; icon: IconName; menu?: 'core' | 'line' | 'library' | 'beside' };
export const pages: Record<PageId, Page> = {
  'for-you': { name: 'For You', icon: 'home', menu: 'core' }, later: { name: 'Later', icon: 'bookmark', menu: 'core' }, guide: { name: 'Guide', icon: 'calendar', menu: 'beside' },
  lists: { name: 'Lists', icon: 'list', menu: 'line' }, genres: { name: 'Genres', icon: 'layers', menu: 'line' },
  movies: { name: 'Movies', icon: 'film', menu: 'library' }, shows: { name: 'Shows', icon: 'tv', menu: 'library' },
  progress: { name: 'Progress', icon: 'play' }, genre: { name: 'Fantasy', icon: 'layers' }, studio: { name: 'Studio', icon: 'film' }, person: { name: 'Person', icon: 'user' },
  list: { name: 'For rainy days', icon: 'list' }, cast: { name: 'Cast and crew', icon: 'friends' }, title: { name: 'Pages', icon: 'menu' },
};

export type Line = { name: string; icon: IconName; /** What stands at its foot, when anything does. */ foot?: string; to?: PageId };
/** All of Coast, by what it is. Without `to` it can't be opened here. */
export const map: { name: string; shape: Shape; all: Line[] }[] = [
  { name: 'Rows', shape: 'rows', all: [
    { name: 'For You', icon: 'home', foot: 'For You or guide', to: 'for-you' }, { name: 'Later', icon: 'bookmark', to: 'later' }, { name: 'Guide', icon: 'calendar', foot: 'For You or guide', to: 'guide' },
    { name: 'Lists', icon: 'list', foot: 'New list', to: 'lists' }, { name: 'Genres', icon: 'layers', to: 'genres' }, { name: 'Your profile', icon: 'user', foot: 'Not built yet' },
  ] },
  { name: 'Grid', shape: 'grid', all: [
    { name: 'Movies', icon: 'film', foot: 'Order, shuffle', to: 'movies' }, { name: 'Shows', icon: 'tv', foot: 'Order, shuffle', to: 'shows' }, { name: 'See all progress', icon: 'play', foot: 'Continue to Favourites', to: 'progress' },
    { name: 'A list', icon: 'list', foot: 'Shuffle', to: 'list' }, { name: 'Full cast', icon: 'friends', foot: 'Cast or crew', to: 'cast' }, { name: 'Achievements', icon: 'trophy', foot: 'Being built' },
  ] },
  { name: 'Rows, and all of it as a grid', shape: 'both', all: [
    { name: 'A genre', icon: 'layers', foot: 'Rows or all', to: 'genre' }, { name: 'Network or studio', icon: 'globe', foot: 'Rows or all', to: 'studio' }, { name: 'Person', icon: 'user', foot: 'Rows or all', to: 'person' },
    { name: 'Music, books, comics, games', icon: 'headphones', foot: 'Rows or all' },
  ] },
  { name: 'Not for exploring, keeps the media bar', shape: 'bar', all: [{ name: 'Movie, show, collection', icon: 'film', foot: 'Media bar', to: 'title' }, { name: 'World', icon: 'orbit', foot: 'Media bar' }, { name: 'Album, book, comic, game', icon: 'book', foot: 'Media bar' }] },
  { name: 'Not for exploring', shape: 'other', all: [{ name: 'Backstage', icon: 'server', foot: 'Its areas' }, { name: 'Settings, activity, requests', icon: 'settings', foot: 'In the sidebar' }] },
];

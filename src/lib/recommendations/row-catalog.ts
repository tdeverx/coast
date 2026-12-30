import {isBucket, topicName} from '#lib/topics.js';
import type { BrowseVariant, DynamicKind, DynamicMedium } from './model';

export const kindsByMedium: Record<DynamicMedium, readonly DynamicKind[]> = {
  screen: ['movie', 'show'], game: ['game'], music: ['album'], reading: ['book', 'comic'],
};

type Source = { movie?: number; show?: number; game?: string; book?: string; trakt?: string };
type Genre = Source & {label: string};

// Closed vocabulary for shared provider reads. Keep the provider taxonomies
// separate where they group genres differently (e.g. TMDB TV science fiction).
const sources = {
  action: {movie:28,show:10759,trakt:'action'},
  adventure: {movie:12,show:10759,game:'Adventure',trakt:'adventure'},
  animation: {movie:16,show:16,trakt:'animation'},
  comedy: {movie:35,show:35,trakt:'comedy'},
  crime: {movie:80,show:80,trakt:'crime'},
  documentary: {movie:99,show:99,trakt:'documentary'},
  drama: {movie:18,show:18,trakt:'drama'},
  fantasy: {movie:14,show:10765,book:'fantasy',trakt:'fantasy'},
  history: {movie:36,book:'history',trakt:'history'},
  horror: {movie:27,book:'horror',trakt:'horror'},
  mystery: {movie:9648,show:9648,book:'mystery',trakt:'mystery'},
  romance: {movie:10749,book:'romance',trakt:'romance'},
  scifi: {movie:878,show:10765,book:'science fiction',trakt:'science-fiction'},
  thriller: {movie:53,trakt:'thriller'},
  western: {movie:37,show:37,trakt:'western'},
  fighting: {game:'Fighting'},
  platform: {game:'Platform'},
  puzzle: {game:'Puzzle'},
  racing: {game:'Racing'},
  rpg: {game:'Role-playing (RPG)'},
  shooter: {game:'Shooter'},
  simulation: {game:'Simulator'},
  strategy: {game:'Strategy'},
  fiction: {book:'fiction'},
} satisfies Record<string, Source>;

export type ProviderGenre = keyof typeof sources;
export const providerGenres = Object.fromEntries(Object.entries(sources).map(([key, requests]) =>
  [key, {...requests, label:topicName(key)}])) as Record<ProviderGenre, Genre>;
export function getProviderGenre(key: string | null | undefined): Genre | undefined {
  return key && Object.hasOwn(providerGenres,key) ? providerGenres[key as ProviderGenre] : undefined;
}

export function providerGenreKey(name: string, kind: DynamicKind) {
  if (kind === 'album' || kind === 'comic' || isBucket(name)) return;
  const text = topicName(name);
  return (Object.keys(providerGenres) as ProviderGenre[]).find(key => {
    const entry: Genre = providerGenres[key];
    return entry[kind] && entry.label === text;
  });
}

export type BrowseSources = { screen: boolean; tmdb: boolean; trakt: boolean; game: boolean; comics: boolean; seerr: boolean };
export function supportsProviderRow(sources: BrowseSources, kind: DynamicKind, variant: BrowseVariant, genre?: string) {
  if (genre) {
    const entry = getProviderGenre(genre);
    if (kind === 'album' || kind === 'comic' || !entry?.[kind]) return false;
  }
  if (variant === 'provider-genre') {
    if (!genre) return false;
    return kind === 'game' ? sources.game : kind === 'book' || sources.screen;
  }
  if (kind === 'game') return sources.game && (variant === 'provider-rated' || variant === 'provider-upcoming');
  if (kind === 'comic') return sources.comics && variant === 'provider-upcoming';
  if (kind !== 'movie' && kind !== 'show') return false;
  return variant === 'provider-rated' ? sources.tmdb : (variant === 'provider-popular' || variant === 'provider-upcoming') && sources.screen;
}

export const starterGenres: Partial<Record<DynamicKind, readonly ProviderGenre[]>> = {
  movie: ['scifi','thriller','comedy'], show: ['drama','crime','comedy'],
  game: ['rpg','strategy','puzzle'], book: ['fiction','mystery','scifi'],
};

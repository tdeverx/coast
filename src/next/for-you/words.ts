// The title of a row about a genre, in parts: only the genre leads somewhere, so only the genre is cut out of the artwork. No looks in here.
import { getProviderGenre } from '#lib/recommendations/row-catalog.js';
import type { Kind, Own } from './spread';

export const kinds: Record<Kind, string> = { movie: 'movies', show: 'shows', album: 'albums', book: 'books', comic: 'comics', game: 'games' };
export const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const now = (kind: Kind) => (kind === 'book' || kind === 'comic' ? 'to read now' : 'to play now');
/** What Coast calls a genre, whatever the row calls it. */
export const topicOf = (own: Own) => ('genre' in own && own.genre ? getProviderGenre(own.genre)?.label ?? own.genre : '');

/** The plain words before the name, the name as it stands there, and the plain words after it. */
export type Words = { before?: string; name: string; after?: string };
export const plain = ({ before, name, after }: Words) => [before, name, after].filter(Boolean).join(' ');

/** What is out there, by what the catalogue calls it. Without a genre there is no name in it. */
export function foundOf(kind: Kind, variant: string, topic = ''): Words {
  const of = kinds[kind], first = { name: upper(topic), after: of }, inside = { name: topic.toLowerCase(), after: of };
  return variant.endsWith('upcoming') ? { ...first, after: `${of} coming soon` } : variant.endsWith('rated') ? { before: 'Top rated', ...inside } : variant.endsWith('popular') ? { before: 'Popular', ...inside } : variant === 'library' ? { ...first, after: `${of} ${now(kind)}` } : { before: 'Discover', ...inside };
}
/** `doings`: everything there is to do in a row with more than one medium. */
export function genreWords(own: Own, doings: string[] = []): Words | undefined {
  const topic = topicOf(own);
  if (!topic) return undefined;
  if (own.row === 'found') return foundOf(own.kind, own.variant, topic);
  if (own.row === 'mixed') return { name: topic, after: doings.length ? `to ${doings.join(', ').replace(/, ([^,]*)$/, ' and $1')}` : undefined };
  if (own.row !== 'genre') return undefined;
  return { name: upper(topic), after: [own.kind && kinds[own.kind], own.here && now(own.kind ?? 'movie')].filter(Boolean).join(' ') || undefined };
}

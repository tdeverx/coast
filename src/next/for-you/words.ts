// The title of a row about a genre, in parts: only the genre leads somewhere, so only the genre is cut out of the artwork. No looks in here.
import { getProviderGenre } from '#lib/recommendations/row-catalog.js';
import { bothOf, pageTopic, type Topic } from '#lib/topics.js';
import type { Kind, Own } from './spread';

export const kinds: Record<Kind, string> = { movie: 'movies', show: 'shows', album: 'albums', book: 'books', comic: 'comics', game: 'games' };
export const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const now = (kind: Kind) => (kind === 'book' || kind === 'comic' ? 'to read now' : 'to play now');
/** What Coast calls a genre, whatever the row calls it. */
export const topicOf = (own: Own) => ('genre' in own && own.genre ? ('also' in own && own.also && bothOf(own.also, own.genre)?.name) || (getProviderGenre(own.genre)?.label ?? own.genre) : '');

/** The plain words before the name, the name as it stands there, and the plain words after it. */
export type Words = { before?: string; name: string; after?: string };
export const plain = ({ before, name, after }: Words) => [before, name, after].filter(Boolean).join(' ');

/** What is out there, by what the catalogue calls it. Without a genre there is no name in it. */
export function foundOf(kind: Kind, variant: string, topic = ''): Words {
  const of = kinds[kind], first = { name: upper(topic), after: of }, inside = { name: topic.toLowerCase(), after: of };
  return variant.endsWith('upcoming') ? { ...first, after: `${of} coming soon` } : variant.endsWith('rated') ? { before: 'Top rated', ...inside } : variant.endsWith('popular') ? { before: 'Popular', ...inside } : variant === 'library' ? { ...first, after: `${of} ${now(kind)}` } : { before: 'Discover', ...inside };
}
/** by hand: how a topic is called before another one, where that is not its name or one of a thing it has many of in its name */
const before: Record<string, string> = { Romance: 'Romantic', History: 'Historical', Animation: 'Animated', Politics: 'Political', Sports: 'Sports', 'Cozy games': 'Cozy', 'Growing up': 'Coming-of-age' };
/** Vampires make a vampire comedy. Nothing for what can't stand before another name, like witches and magic. */
function front({ name, trait, words }: Pick<Topic, 'name' | 'trait' | 'words'>): string | undefined {
  if (Object.hasOwn(before, name)) return before[name];
  const many = name.toLowerCase(), one = words.find((word) => [`${word}s`, `${word}es`, word.replace(/y$/, 'ies'), word.replace(/fe?$/, 'ves')].includes(many) && word !== many);
  return one ? upper(one) : trait.startsWith('tag:') && /^the | and |s$| together$/i.test(name) ? undefined : name;
}
/** What is about two things, on the page of one of them: `Queer horror`, `Vampire comedy`. Only the other one leads somewhere, as the page is where someone is. */
export function bothWords(page: string, other: string): Words {
  const called = bothOf(page, other);
  if (called) return { name: called.name };
  const of = (name: string) => pageTopic(name) ?? { name, trait: `genre:${name.toLowerCase()}` as const, words: [] }, inside = (one: Pick<Topic, 'name' | 'proper'>) => (one.proper ? one.name : one.name.toLowerCase());
  const here: Topic = of(page), there: Topic = of(other);
  // A theme says what kind of a genre it is. Of two genres the one of the page is what all of it is.
  const theme = here.trait.startsWith('tag:') ? here : there, genre = theme === here ? there : here, first = front(theme);
  const words = first ? [first, inside(genre)] : [`${genre.name} with`, inside(theme)];
  if (first) return theme === there ? { name: words[0]!, after: words[1] } : { before: words[0], name: words[1]! };
  return theme === there ? { before: words[0], name: words[1]! } : { name: genre.name, after: `with ${words[1]}` };
}
/** `doings`: everything there is to do in a row with more than one medium. */
export function genreWords(own: Own, doings: string[] = []): Words | undefined {
  const topic = topicOf(own);
  if (!topic) return undefined;
  if (own.row === 'found') return foundOf(own.kind, own.variant, topic);
  if (own.row === 'mixed') return { name: topic, after: doings.length ? `to ${doings.join(', ').replace(/, ([^,]*)$/, ' and $1')}` : undefined };
  if (own.row !== 'genre') return undefined;
  if (own.also) { const words = bothWords(own.also, own.genre); return { ...words, after: [words.after, own.kind && kinds[own.kind]].filter(Boolean).join(' ') || undefined }; }
  return { name: upper(topic), after: [own.kind && kinds[own.kind], own.here && now(own.kind ?? 'movie')].filter(Boolean).join(' ') || undefined };
}

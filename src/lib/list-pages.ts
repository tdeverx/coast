// What the pages for lists know of each list and of what is in it. A card is asked for once it is about to be seen.
import type { ShelfTitle } from './screen-pages.js';

/** `letters`: from A to Z. `ranked`: each at its place. `chapters`: in parts someone named. */
export type ListLayout = 'letters' | 'ranked' | 'chapters';
export const listLayouts = ['letters', 'ranked', 'chapters'] as const satisfies ListLayout[];
export type Chapter = { id: string; name: string };
/** One of a list. Its `id` is that of its place there, since a playlist can have a title twice. `added`: to the list. */
export type ListEntry = ShelfTitle & { work: string; kind: string; /** It can be played. Only known of what is watched. */ here?: boolean; chapter?: string };
export type ListHead = { id: string; name: string; description?: string; /** It plays in its order, and may have a title twice. */ playlist: boolean; layout: ListLayout; many: number; seen: number };
/** From its first place to its last. */
export type ListAnswer = { list: ListHead & { chapters: Chapter[] }; titles: ListEntry[]; genres: string[] };
/** Every list with the start of it, the one changed last first. */
export type ListsAnswer = { lists: (ListHead & { ids: string[] })[] };
/** All of a list as it should stand: each entry once, in order, and in which chapter. */
export type Arrangement = { chapters: Chapter[]; entries: { id: string; chapter?: string | null }[] };

/** The parts of a list in their order. What stands in none comes last, without a name. Places go along with it, so what plays next is what stands next. */
export function chaptersOf<Entry extends { chapter?: string }>(chapters: readonly Chapter[], entries: readonly Entry[]): { chapter?: Chapter; entries: Entry[] }[] {
  const by = new Map<string | undefined, Entry[]>(chapters.map(({ id }) => [id, []])), rest: Entry[] = [];
  for (const entry of entries) (by.get(entry.chapter) ?? rest).push(entry);
  return [...chapters.map((chapter) => ({ chapter, entries: by.get(chapter.id)! })), ...(rest.length ? [{ entries: rest }] : [])];
}

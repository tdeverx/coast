// What the pages for lists know of each list and of what is in it. A card is asked for once it is about to be seen.
import type { ShelfTitle } from './screen-pages.js';

/** `letters`: from A to Z. `ranked`: each at its place. */
export type ListLayout = 'letters' | 'ranked';
export const listLayouts = ['letters', 'ranked'] as const satisfies ListLayout[];
/** One of a list. Its `id` is that of its place there, since a playlist can have a title twice. `added`: to the list. */
export type ListEntry = ShelfTitle & { work: string; kind: string; /** It can be played. Only known of what is watched. */ here?: boolean };
export type ListHead = { id: string; name: string; description?: string; /** It plays in its order, and may have a title twice. */ playlist: boolean; layout: ListLayout; many: number; seen: number };
/** From its first place to its last. */
export type ListAnswer = { list: ListHead; titles: ListEntry[]; genres: string[] };
/** Every list with the start of it, the one changed last first. */
export type ListsAnswer = { lists: (ListHead & { ids: string[] })[] };
/** All of a list as it should stand: each entry once, in order. */
export type Arrangement = { entries: { id: string }[] };

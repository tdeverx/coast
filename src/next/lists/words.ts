// What is said about a list or a genre in a few words. No looks in here.
import type { ListEntry } from '#lib/list-pages.js';
import { long } from '../card/badges';
import { many } from '../when';

export const titles = (count: number) => many(count, 'title');
/** How many, and how many of them are still ahead. */
export const factsOf = (count: number, seen: number) => [titles(count), ...(count ? [seen >= count ? 'all seen' : seen ? `${count - seen} not seen yet` : 'none seen yet'] : [])];
const timed = new Set(['movie', 'episode', 'track']);
/** How long a chapter takes. A show has no end anyone knows, so with one in it there is only how many. */
export function takes(all: Pick<ListEntry, 'kind' | 'minutes'>[]) {
  const sure = all.length && all.every(({ kind, minutes }) => minutes && timed.has(kind));
  return sure ? long(all.reduce((sum, { minutes }) => sum + minutes!, 0)) : titles(all.length);
}

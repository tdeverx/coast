// What is said about a list or a genre in a few words. No looks in here.
import { many } from '../when';

export const titles = (count: number) => many(count, 'title');
/** How many, and how many of them are still ahead. */
export const factsOf = (count: number, seen: number) => [titles(count), ...(count ? [seen >= count ? 'all seen' : seen ? `${count - seen} not seen yet` : 'none seen yet'] : [])];

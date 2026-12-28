import type { MediaView } from '#lib/ui/types.js';

/** Nights in a row, Fridays in a row with a movie, weeks in a row with one friend, and directors who are new to someone this year. */
export type KeptKind = 'nights' | 'fridays' | 'weeks' | 'directors';
/**
 * `many`: the most there ever was in a row, so it never falls. Of directors, how many this year.
 * `last`: the day it reached that, as YYYY-MM-DD where that person lives.
 * `art`: something watched during it. `friend`: who it was with, as far as whoever looks may know.
 */
export type Kept = { kind: KeptKind; many: number; last: string; art: Pick<MediaView, 'id' | 'poster' | 'backdrop' | 'artwork' | 'artworkSources' | 'available' | 'canOpen'>; friend?: { username: string; avatar: string | null } };
export type KeptAnswer = { kept: Kept[] };

const DAY = 86400000;
export type Run = { many: number; first: string; last: string };
/** The longest run of days that are `apart` days from each other, and the newest of two that are as long. Days as YYYY-MM-DD, in any order. */
export function longestRun(days: Iterable<string>, apart = 1): Run | undefined {
  let best: Run | undefined, now: Run | undefined;
  for (const day of [...new Set(days)].sort()) {
    now = now && Date.parse(day) - Date.parse(now.last) === apart * DAY ? { ...now, many: now.many + 1, last: day } : { many: 1, first: day, last: day };
    if (!best || now.many >= best.many) best = now;
  }
  return best;
}

// Everything someone watched, heard, read or played, as the library's grid has it: what there is once, and each time it was that day.
import type { ShelfTitle } from './screen-pages.js';

export type PastKind = 'movie' | 'show' | 'album' | 'track' | 'book' | 'comic' | 'game';
export type PastWork = Pick<ShelfTitle, 'id' | 'name' | 'year' | 'genres'> & { kind: PastKind };
/** All of one title on one day, however many episodes or songs that was. */
export type Past = {
  /** Its place in `works`. */
  work: number;
  /** The last time that day. Not there when nobody knows which day it was. */
  at?: string;
  /** Episodes or songs, where that is more than one. */
  many?: number;
  /** Not for the first time. */
  again?: boolean;
  /** Which episodes: all of one season, and the first and the last of them. */
  season?: number; from?: number; to?: number;
  /** How long a game was played that day. */
  minutes?: number;
  /** A game was finished that day, not only played. */
  done?: boolean;
};
/** `past`: the last first, and what has no day at the end. */
export type PastAnswer = { name: string; mine: boolean; works: PastWork[]; past: Past[]; genres: string[] };

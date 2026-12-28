// What the page of a game knows: the game, your time in it, everything there is to get, and what is like it.
import type { MediaCardPresentation } from '#lib/ui/types.js';
/** One thing to get. What a game keeps secret has no name of its own until you have it. */
export type Prize = { id: string; name: string; line?: string; done: boolean; at?: string; icon?: string };
export type GameAnswer = {
  id: string; name: string; card: MediaCardPresentation; story?: string; year?: number; by: string[]; genres: string[]; facts: { label: string; value: string }[];
  /** How long it takes most people, in minutes. */
  takes?: number;
  /** All you played of it, in minutes, on how many days Coast knows of, and the longest of those. */
  minutes: number; days: number; longest?: number; last?: string; finished: boolean;
  /** What opens it on a computer that has it. */
  opens?: { name: string; href: string };
  /** What you have first, the newest of it before the rest. */
  prizes: Prize[];
  alike: MediaCardPresentation[];
};

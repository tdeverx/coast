// What the page of a game knows: the game, your time in it, everything there is to get, and what is like it.
import type { MediaCardPresentation } from '#lib/ui/types.js';
import type { GameCatalogueFacts } from './model';
/** One thing to get. What a game keeps secret has no name of its own until you have it. */
export type Prize = { id: string; name: string; line?: string; done: boolean; at?: string; icon?: string };
export type GameAnswer = {
  id: string; name: string; card: MediaCardPresentation; story?: string; year?: number; by: string[]; genres: string[]; facts: { label: string; value: string }[];
  /** How long it takes most people, in minutes. */
  takes?: number;
  /** The same in three ways: only the story, with some of the rest, and all there is in it. */
  lengths: Lengths;
  /** All you played of it, in minutes, on how many days Coast knows of, and the longest of those. */
  minutes: number; days: number; longest?: number; last?: string; finished: boolean;
  /** What opens it on a computer that has it. */
  opens?: { name: string; href: string };
  /** What you have first, the newest of it before the rest. */
  prizes: Prize[];
  /** Who plays or voices someone in it. `person`: which one they are on TMDB, when that is known. */
  cast: { id: string; name: string; line?: string; art?: string; person?: number }[];
  /** The game itself and its editions and ports that Coast knows, with your time in each. */
  versions: GameVersion[];
  alike: MediaCardPresentation[];
};
type Lengths = { story?: number; extras?: number; all?: number };
const inMinutes = (seconds?: number) => (seconds && seconds > 0 ? Math.round(seconds / 60) : undefined);
/** What the catalogue counts in seconds. */
export const lengthsOf = (beat: GameCatalogueFacts['timeToBeat']): Lengths => ({ story: inMinutes(beat?.hastily), extras: inMinutes(beat?.normally), all: inMinutes(beat?.completely) });
export type GameVersion = { id: string; name: string; platforms: string[]; /** You have it. */ here: boolean; minutes: number };
/** What a catalogue has of it, and which one that is. `id` is Coast's own, for one it knows. */
export type KnownVersions = { source?: string; items: { id?: string; externalId: string; label: string; platforms: string[] }[] };

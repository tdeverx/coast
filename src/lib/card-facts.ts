// What Coast looks up for the badges of cards, on top of what a title already says about itself. Shared by the browser and the server.
import type { CardBadgeId } from './card-places';

/** The badges that need it. Nothing is looked up for one that nobody placed. */
export const askedBadges = ['trophies', 'nearly', 'page', 'new', 'ahead', 'planned', 'notes', 'wanted', 'popular', 'subtitles', 'finale', 'gaps', 'stopped', 'back', 'repeat', 'unheard'] as const satisfies readonly CardBadgeId[];
export type AskedBadge = typeof askedBadges[number];
/** How many titles one question may be about. */
export const maxCardFacts = 60;

/** Only what there is to say. What is left out is nothing, or not known. Days and moments are as JSON has them. */
export type CardFacts = {
  /** Achievements someone has of a game, out of how many. */
  trophies?: { got: number; of: number };
  /** The page someone is at in a book. */
  page?: { at: number; of: number };
  /** Episodes that came out since someone had seen everything. */
  fresh?: number;
  /** The friend who is next ahead in a show, and by how many episodes. */
  ahead?: { name: string; by: number };
  /** When someone planned to watch it. */
  planned?: string;
  /** Messages in it, from parties someone was at. */
  notes?: number;
  /** How many friends keep it for later. */
  wanted?: number;
  /** Several friends had it on lately. */
  popular?: true;
  /** None of its files has subtitles in a language someone reads. */
  silent?: true;
  /** The last episode of its season. */
  finale?: true;
  /** Episodes of a show, or movies of a collection, that are out and not in the library. */
  gaps?: number;
  /** When someone last had it on, once that is a while ago. */
  stopped?: string;
  /** The day a show goes on. */
  back?: string;
  /** Played over and over lately. */
  repeat?: true;
  /** Tracks of an album someone never played. */
  unheard?: number;
};
export type CardFactsAnswer = Record<string, CardFacts>;

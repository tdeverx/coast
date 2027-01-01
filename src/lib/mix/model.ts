// Someone's own mix, as the server and the app both know it.
import type { MediaView } from '#lib/ui/types.js';
import type { Often } from './order';
/** How many it can hold, and how many come back at once of what could go in. by hand */
export const most = { titles: 200, page: 60 };
/** One that is on or comes on: the movie, or the show and which episode of it. */
export type Slot = { key: string; of: string; part?: string };
export type MixTitle = { title: MediaView; /** The first season that isn't in it yet, as it isn't seen to the end. */ waits?: number };
export type Mix = {
  often: Often;
  /** Whether what was watched in it also goes to Trakt and Jellyfin. */
  tells: boolean;
  /** Where they are in the first one, in seconds. */
  at: number;
  /** What is on, and after it what comes next. Empty while nothing in it can play. */
  list: { key: string; /** The movie or the show it is of. */ of: string; minutes: number; item: MediaView }[];
  titles: MixTitle[];
};
export type MixChoices = { items: MediaView[]; more: boolean };

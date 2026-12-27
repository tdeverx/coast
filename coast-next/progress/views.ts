// What the progress row can show, and what belongs in each part of it. The same as in Coast today. No looks in here.
import type { Yours } from '../card/yours.svelte';

export type View = 'continue' | 'next' | 'paused' | 'later' | 'favourites' | 'finished' | 'dropped';
export type Type = 'all' | 'film' | 'series';
/** What someone wants to see of a part. Each part keeps its own. */
export type Filter = { type: Type; here: boolean };
export const everything: Filter = { type: 'all', here: false };

const labels: Record<View, string> = { continue: 'Continue', next: 'Next', paused: 'Paused', later: 'Later', favourites: 'Favourites', finished: 'Finished', dropped: 'Dropped' };
/** What is behind you is only on a profile. Favourites have a row of their own there. */
const mine: View[] = ['continue', 'next', 'paused', 'later', 'favourites'], profile: View[] = ['continue', 'next', 'paused', 'later', 'finished', 'dropped'];
export const viewsOf = (onProfile: boolean) => (onProfile ? profile : mine);

/** A still of where you are, or the poster of what it is. */
export const lies = (view: View) => view === 'continue' || view === 'paused' || view === 'later';
/** Here a series is about one episode of it. */
export const atEpisode = (view: View) => view === 'continue' || view === 'paused' || view === 'next';

/** Dropped goes before everything you are in the middle of, and paused before the rest of that. */
const belongs: Record<View, (now: Yours) => boolean> = {
  continue: (now) => !now.hidden && !now.paused && !!(now.left || now.behind),
  next: (now) => !now.hidden && !now.paused && !!now.queued && !(now.left || now.behind),
  paused: (now) => !now.hidden && !!now.paused,
  later: (now) => !!now.saved,
  favourites: (now) => !!now.liked,
  finished: (now) => !now.hidden && !!now.watched,
  dropped: (now) => !!now.hidden,
};
export const isIn = (view: View, now: Yours) => belongs[view](now);

/** The parts as they stand side by side. One with nothing in it keeps its place and cannot be chosen. The one that is open can always stay so. */
export const partsOf = (views: View[], all: Yours[], open: View) => views.map((view) => ({ value: view, label: labels[view], disabled: view !== open && !all.some((now) => isIn(view, now)) }));
/** The first with something in it. */
export const firstOf = (views: View[], all: Yours[]) => views.find((view) => all.some((now) => isIn(view, now)));

// What the progress row can show, and what belongs in each part of it. Coast's server says what is in each. No looks in here.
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

/** What Coast's server calls each part. */
export const asked = (view: View) => (view === 'later' ? 'watchlist' : view);
export const viewOf = (name: string): View => (name === 'watchlist' ? 'later' : (name as View));
/** The parts as they stand side by side. One with nothing in it keeps its place and cannot be chosen. The one that is open can always stay so. */
export const partsOf = (views: View[], filled: View[] | undefined, open: View) => views.map((view) => ({ value: view, label: labels[view], disabled: view !== open && !!filled && !filled.includes(view) }));

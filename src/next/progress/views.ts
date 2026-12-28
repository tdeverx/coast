// What the progress row can show, and what belongs in each part of it. Coast's server says what is in each. No looks in here.
export type View = 'continue' | 'next' | 'paused' | 'later' | 'favourites' | 'finished' | 'dropped';
export type Type = 'all' | 'film' | 'series' | 'book' | 'comic' | 'game';
/** What someone wants to see of it. */
export type Filter = { type: Type; here: boolean };

const labels: Record<View, string> = { continue: 'Continue', next: 'Next', paused: 'Paused', later: 'Later', favourites: 'Favourites', finished: 'Finished', dropped: 'Dropped' };
/** What is behind you is only on a profile. Favourites have a row of their own there. */
const mine: View[] = ['continue', 'next', 'paused', 'later', 'favourites'], profile: View[] = ['continue', 'next', 'paused', 'later', 'finished', 'dropped'];
/** Nothing comes next of what has no episodes. */
export const viewsOf = (onProfile: boolean, type: Type = 'all') => (onProfile ? profile : mine).filter((view) => view !== 'next' || kindOf[type].category === 'screen');

/** A still of where you are, or the poster of what it is. A book has no still. */
export const lies = (view: View, type: Type = 'all') => kindOf[type].category !== 'reading' && (view === 'continue' || view === 'paused' || view === 'later');
/** Here a series is about one episode of it. */
export const atEpisode = (view: View) => view === 'continue' || view === 'paused' || view === 'next';

/** What Coast's server calls each type, and what it goes with there. */
export const kindOf: Record<Type, { kind: string; category: 'screen' | 'reading' | 'game' }> = { all: { kind: 'all', category: 'screen' }, film: { kind: 'movie', category: 'screen' }, series: { kind: 'show', category: 'screen' }, book: { kind: 'book', category: 'reading' }, comic: { kind: 'comic', category: 'reading' }, game: { kind: 'game', category: 'game' } };
/** What Coast's server calls each part. */
export const asked = (view: View) => (view === 'later' ? 'watchlist' : view);
export const viewOf = (name: string): View => (name === 'watchlist' ? 'later' : (name as View));
/** The parts as they stand side by side. One with nothing in it keeps its place and cannot be chosen. The one that is open can always stay so. */
export const partsOf = (views: View[], filled: View[] | undefined, open: View) => views.map((view) => ({ value: view, label: labels[view], disabled: view !== open && !!filled && !filled.includes(view) }));

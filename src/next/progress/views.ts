// What the progress row can show, and what belongs in each part of it. Coast's server says what is in each. No looks in here.
import type { Choice } from '../narrow';
export type View = 'continue' | 'next' | 'paused' | 'later' | 'favourites' | 'finished' | 'dropped';
export type Type = 'all' | 'film' | 'series';
/** What someone wants to see of it. */
export type Filter = { type: Type; here: boolean };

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
const kinds: Record<Type, string> = { all: 'all', film: 'movie', series: 'show' };
export const typeOf = (kind: string) => (Object.keys(kinds) as Type[]).find((type) => kinds[type] === kind) ?? 'all';
/** How Coast's server is asked for one part. */
export const pathOf = (view: View, { type, here }: Filter, more: Record<string, string>) =>
  `progress/experiment?${new URLSearchParams({ category: 'screen', view: asked(view), kind: kinds[type], scope: here ? 'available' : 'all', ...more })}`;
/** One part as someone looks at it, in one line, and the part back from that. */
export const keyOf = (view: View, { type, here }: Filter) => `${view} ${type} ${here ? 'here' : 'any'}`;
export const partOf = (key: string) => key.split(' ')[0] as View;
/** The part a link to the page names, also as the classic interface calls it. */
export function named(name: string | null): View | undefined {
  const view = name === 'watching' ? 'continue' : name === 'up-next' ? 'next' : viewOf(name ?? '');
  return mine.includes(view) ? view : undefined;
}

export type Order = 'last' | 'left' | 'title';
/** What was kept or liked was not watched, so there the latest is what came last. */
export const ordersOf = (view: View): Choice<Order>[] => [
  { value: 'last', label: view === 'later' || view === 'favourites' ? 'Latest first' : 'Last watched' }, { value: 'left', label: 'Least left' }, { value: 'title', label: 'A to Z' },
];
/** The parts as they stand side by side. One with nothing in it keeps its place and cannot be chosen. The one that is open can always stay so. */
export const partsOf = (views: View[], filled: View[] | undefined, open: View) => views.map((view) => ({ value: view, label: labels[view], disabled: view !== open && !!filled && !filled.includes(view) }));

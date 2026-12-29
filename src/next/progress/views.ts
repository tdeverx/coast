// What the progress row can show, and what belongs in each part of it. Coast's server says what is in each. No looks in here.
import type { Choice } from '../narrow';
export type View = 'continue' | 'next' | 'paused' | 'later' | 'favourites' | 'finished' | 'dropped';
export type Type = 'all' | 'film' | 'series' | 'book' | 'comic' | 'game';
/** What someone wants to see of it. */
export type Filter = { type: Type; here: boolean };

const labels: Record<View, string> = { continue: 'Continue', next: 'Next', paused: 'Paused', later: 'Later', favourites: 'Favourites', finished: 'Finished', dropped: 'Dropped' };
/** What is behind you is only on a profile. Favourites have a row of their own there. */
const mine: View[] = ['continue', 'next', 'paused', 'later', 'favourites'], profile: View[] = ['continue', 'next', 'paused', 'later', 'finished', 'dropped'];
/** Nothing comes next of what has no episodes. `keeps`: whether whoever looks can keep a title at all. */
export const viewsOf = (onProfile: boolean, type: Type = 'all', keeps = true) => (onProfile ? profile : mine).filter((view) => (keeps || (view !== 'later' && view !== 'favourites')) && (view !== 'next' || kindOf[type].category === 'screen'));

/** A still of where you are, or the poster of what it is. A book has no still. */
export const lies = (view: View, type: Type = 'all') => kindOf[type].category !== 'reading' && (view === 'continue' || view === 'paused' || view === 'later');
/** Here a series is about one episode of it. */
export const atEpisode = (view: View) => view === 'continue' || view === 'paused' || view === 'next';

/** What Coast's server calls each type, and what it goes with there. */
export const kindOf: Record<Type, { kind: string; category: 'screen' | 'reading' | 'game' }> = { all: { kind: 'all', category: 'screen' }, film: { kind: 'movie', category: 'screen' }, series: { kind: 'show', category: 'screen' }, book: { kind: 'book', category: 'reading' }, comic: { kind: 'comic', category: 'reading' }, game: { kind: 'game', category: 'game' } };
/** What Coast's server calls each part. */
export const asked = (view: View) => (view === 'later' ? 'watchlist' : view);
export const viewOf = (name: string): View => (name === 'watchlist' ? 'later' : (name as View));
export const typeOf = (kind: string | null) => (Object.keys(kindOf) as Type[]).find((type) => kindOf[type].kind === kind) ?? 'all';
/** What is watched has one page for all of it, with the filters of For You. Each other type has its own. */
export const alone = (type: Type) => kindOf[type].category !== 'screen';
export const hrefOf = (type: Type) => (alone(type) ? `/progress?kind=${kindOf[type].kind}` : '/progress');
/** How Coast's server is asked for one part. */
export const pathOf = (view: View, { type, here }: Filter, more: Record<string, string>, username?: string) => {
  const kind = username && type === 'all' ? { kind: 'all' } : kindOf[type];
  return `progress/experiment?${new URLSearchParams({ ...kind, view: asked(view), scope: here ? 'available' : 'all', heard: 'true', ...more, ...username && { username } })}`;
};
/** One part as someone looks at it, in one line, and the part back from that. */
export const keyOf = (view: View, { type, here }: Filter) => `${view} ${type} ${here ? 'here' : 'any'}`;
export const partOf = (key: string) => key.split(' ')[0] as View;
/** The part a link to the page names, also as the classic interface calls it. */
export function named(name: string | null): View | undefined {
  const view = name === 'watching' ? 'continue' : name === 'up-next' ? 'next' : viewOf(name ?? '');
  return mine.includes(view) ? view : undefined;
}

export type Order = 'last' | 'left' | 'title';
/** What was kept or liked was not watched, and nor is a book, so there the latest is what came last. How much is left is only known of what is watched. */
export const ordersOf = (view: View, type: Type = 'all'): Choice<Order>[] => [
  { value: 'last', label: alone(type) || view === 'later' || view === 'favourites' ? 'Latest first' : 'Last watched' }, ...(alone(type) ? [] : [{ value: 'left' as const, label: 'Least left' }]), { value: 'title', label: 'A to Z' },
];
/** The parts as they stand side by side. One with nothing in it keeps its place and cannot be chosen. The one that is open can always stay so. */
export const partsOf = (views: View[], filled: View[] | undefined, open: View) => views.map((view) => ({ value: view, label: labels[view], disabled: view !== open && !!filled && !filled.includes(view) }));

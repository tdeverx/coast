// What For You has: only what is yours. What you are in the middle of, your library's places, what you follow and wait for, and what you kept for later. The lists you made are on your profile.
// Finding something new is what Discover is for. No looks in here.
import { untrack } from 'svelte';
import type { MediaView } from '#lib/ui/types.js';
import { keptFor } from '../library/lists';
import { features, picks } from '../page/features.svelte';
import type { Fill, Spec } from '../page/sheet';
import { useBar } from '../search/bar.svelte';
import { yours } from './spread';
import { visitOf, visited } from './visit.svelte';

/** What the server says before the page is there. `featured`: someone chose what stands on top. `screen`: movies and shows are on. */
export type Begins = { heroes: MediaView[]; featured: boolean; screen: boolean };
export const forYou = (data: () => Begins): Fill => (hands) => {
  const bar = useBar(), picked = picks(() => data().heroes, () => data().featured), some = features(hands, picked);
  // The rows and what is in them outlive the page, so whoever opens a title and comes back finds them where they were.
  const had = untrack(() => visited(hands.me, 'yours')), visit = untrack(() => (hands.can.all ? visitOf(hands.me, hands.personal, 'yours', { rows: (plan) => yours(plan) }) : undefined));
  /** Whether the progress row has anything in it. Not known at first. */
  let going = $state<boolean>();
  /** Nothing at all to show: an account that has not started, on a server with nothing on it yet. */
  const bare = $derived(!picked().length && (going === false || !data().screen) && (!visit || visit.planned && !visit.items.length) && !Object.values(bar.counts).some((one) => one?.total));
  const rows = $derived.by((): Spec[] => (bare ? [] : [
    ...(data().screen ? [{ key: 'progress', as: 'progress' as const, filter: { type: 'all' as const, here: false }, onfilled: (filled: boolean) => { going = filled; } }] : []),
    { key: 'places', as: 'places' }, ...(visit ? [{ key: 'yours', as: 'visit' as const, visit: () => visit, had }] : []),
    ...(hands.can.all ? keptFor(bar.places) : []).map((list) => ({ key: list.id, as: 'list' as const, list })),
  ]));
  return {
    get top() { return bare ? [{ id: 'empty', name: 'Nothing here yet', story: `${hands.can.all ? 'Play, save or rate' : hands.can.keep ? 'Play or save' : 'Play'} something and this page starts to fill.`, sky: 'clear' as const }] : some.top; },
    acts: (id) => (bare ? { main: [{ icon: 'search', label: 'Find something', onclick: () => void bar.show() }] } : some.acts(id)),
    get covered() { return some.covered; }, onturn: some.onturn, get rows() { return rows; },
  };
};

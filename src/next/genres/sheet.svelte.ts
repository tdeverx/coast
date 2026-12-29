// What the page of a genre has: some of it at the top, taking turns, and rows of it, what is in the library and what is not, for each of the types that have genres. No looks in here.
import { untrack } from 'svelte';
import type { MediaView } from '#lib/ui/types.js';
import type { Kind, Own } from '../for-you/spread';
import { visitOf } from '../for-you/visit.svelte';
import { TURNS, features } from '../page/features.svelte';
import type { Fill } from '../page/sheet';
import { useBar } from '../search/bar.svelte';

export const genre = (name: string): Fill => (hands) => {
  const bar = useBar();
  /** What is in the library first, then what there is to find, for movies and for shows in turn, and then the other types. */
  const own = (): Own[] => {
    const has = (type: string) => bar.places.some((place) => place.type === type), screen = (['movie', 'show'] as const).filter(has), others = (['book', 'comic', 'game'] as const).filter(has);
    const of = (kind: Kind): Own[] => [{ row: 'genre', genre: name, kind, here: true }, { row: 'genre', genre: name, kind }, { row: 'found', kind, variant: 'provider-popular', genre: name }, { row: 'found', kind, variant: 'provider-rated', genre: name }, { row: 'found', kind, variant: 'provider-upcoming', genre: name }];
    const lists = screen.map(of);
    return [...Array.from({ length: 5 }, (_, i) => lists.flatMap((list) => list[i] ?? [])).flat(), ...others.map((kind): Own => ({ row: 'genre', genre: name, kind }))];
  };
  const visit = untrack(() => visitOf(hands.me, hands.personal, `genre ${name.toLowerCase()}`, { rows: own }));
  /** Out of the first rows, so nothing more is asked for: movies and shows in turn, those with a picture to stand on. They are picked once, so the top stays as it is while more rows come. */
  let picked = $state.raw<MediaView[]>([]);
  $effect(() => {
    if (picked.length) return;
    const lists = visit.items.slice(0, 2).map(({ line }) => (line?.all?.cards ?? []).flatMap(({ title }) => (title.item?.backdrop ? [title.item] : [])));
    if (visit.items.slice(0, 2).some(({ line }) => line && line.filled === undefined)) return;
    const all = Array.from({ length: TURNS }, (_, i) => lists.flatMap((list) => list[i] ?? [])).flat().slice(0, TURNS);
    // Another empty list would count as a change, and this would never come to rest.
    if (all.length) picked = all;
  });
  const some = features(hands, () => picked), waits = $derived(!picked.length && !visit.over && (!visit.planned || visit.items.slice(0, 2).some(({ line }) => line?.filled === undefined)));
  return {
    name, get waits() { return waits ? { stage: 'loading' as const, what: 'genre', again: () => {} } : undefined; },
    get top() { return some.top; }, get covered() { return some.covered; }, acts: some.acts, onturn: some.onturn,
    rows: [{ key: 'rows', as: 'visit', visit: () => visit, had: true }],
  };
};

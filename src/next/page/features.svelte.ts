// Titles that take turns at the top: each plays right there, with its trailer behind it, and opens with one press more. For You, Discover and a genre begin like this. No looks in here.
import { untrack } from 'svelte';
import { goto } from '$app/navigation';
import type { Featured } from 'coastal';
import { api } from '#lib/ui/client.js';
import type { MediaView } from '#lib/ui/types.js';
import type { Film } from '../card/film';
import { growing } from '../card/growing.svelte';
import { changed } from '../card/menu/changed.svelte';
import { trailerOf } from '../card/trailers';
import { told } from '../notes/told';
import { plays } from '../plays.svelte';
import { heroOf, shownOf } from '../titles';
import type { Act, Acts, Hands, Sheet } from './sheet';

/** by hand: how many take turns */
export const TURNS = 5;
/** A show goes on where someone is in it, which only the server knows. */
async function begin(item: MediaView) {
  if (item.kind !== 'show') return void plays.media(item.id);
  try { const { next } = await api<{ next: MediaView | null }>(`media/${item.id}/playable`, undefined, 'GET'); if (next) void plays.media(next.id, { continuationId: item.id }); }
  catch (cause) { told.failed(item.title, cause); }
}
/** `undefined`: there is nothing to play, so what is not in the library can be asked for instead. */
export const playOf = (item: MediaView, may: boolean, label?: string): Act | undefined => (may && item.available ? { icon: 'play', label: label ?? (shownOf(item).facts.left ? 'Resume' : 'Play'), onclick: () => void begin(item) } : undefined);

export function features(hands: Hands, all: () => MediaView[]): Required<Pick<Sheet, 'top' | 'acts' | 'onturn' | 'covered'>> {
  let up = $state(0);
  /** Where each trailer is, once it was asked for. `null`: it has none. */
  let trailers = $state.raw<Record<string, Film | null>>({});
  $effect(() => {
    const one = all()[up], id = one?.id;
    if (!id || !one.available || !hands.can.play || !hands.can.trailers || untrack(() => id in trailers)) return;
    void trailerOf(id).then((film) => { trailers = { ...trailers, [id]: film ?? null }; }, () => { trailers = { ...trailers, [id]: null }; });
  });
  const filmOf = ({ id, available }: MediaView): Featured['trailer'] => (!hands.can.play || !hands.can.trailers || !available || trailers[id] === null ? undefined : trailers[id] ?? { wait: true });
  const top = $derived(all().map((item) => heroOf(item, { trailer: filmOf(item) }, hands.can.all)));
  return {
    get top() { return top; }, get covered() { return growing.busy; }, onturn: (at) => { up = at; },
    acts: (id): Acts => {
      const item = all().find((one) => one.id === id);
      if (!item) return {};
      const title = shownOf(item), play = playOf(item, hands.can.play);
      return { title, facts: { ...title.facts, ...changed.of(id) }, main: play && [play], more: [{ icon: 'info', label: 'Learn more', onclick: () => void goto(title.href) }] };
    },
  };
}
/** A few from the library are picked once for a visit: looking at the page again does not shuffle them. Those someone chose are always as they are now. */
export function picks(heroes: () => MediaView[], featured: () => boolean) {
  let picked = $state.raw(untrack(heroes)), chosen = untrack(featured);
  $effect(() => { const now = heroes(), is = featured(); untrack(() => { if (is || chosen || !picked.length) picked = now; chosen = is; }); });
  return () => picked;
}

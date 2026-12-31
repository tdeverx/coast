// What the page of a genre or a theme has: what there is of it stands behind its name, like on the page of a studio or of someone, and rows of it, what is in the library and what is not, for each of the types that have genres. No looks in here.
import { untrack } from 'svelte';
import type { TopicHere } from '#lib/recommendations/model.js';
import { providerGenreKey } from '#lib/recommendations/row-catalog.js';
import { isBucket, pageTopic, topicOf } from '#lib/topics.js';
import type { Kind, Own } from '../for-you/spread';
import { visitOf } from '../for-you/visit.svelte';
import { Asked } from '../makers/asked.svelte';
import { next, walled } from '../makers/sheet.svelte';
import { topicKind, topicLines } from '../page/facts';
import type { Fill } from '../page/sheet';
import { useBar } from '../search/bar.svelte';
import type { Shown } from '../titles';
import { many } from '../when';

/** by hand: the first rows are what stands behind its name and what plays from the top */
const FIRST = 2;
export const genre = (name: string): Fill => (hands) => {
  const bar = useBar(), topic = isBucket(name) ? undefined : pageTopic(name), kind = topicKind(name), what = { trait: topic?.trait ?? `genre:${name.toLowerCase()}` as const, name };
  /** What is in the library first, then what there is to find, for movies and for shows in turn, and then the other types. */
  const own = (): Own[] => {
    const screen = (['movie', 'show'] as const).filter(kind => bar.libraryKinds.includes(kind));
    const others = bar.libraryKinds.flatMap(type => type === 'movie' || type === 'show' ? [] : [type === 'music' ? 'album' as const : type]);
    const of = (kind: Kind): Own[] => {
      const key = providerGenreKey(name, kind);
      return [
        { row: 'genre', genre: name, kind, here: true, general: true },
        { row: 'genre', genre: name, kind, general: true },
        ...(key ? (['provider-genre', 'provider-rated', 'provider-upcoming'] as const).map((variant): Own => ({
          row: 'found', kind, variant, genre: key, general: true,
        })) : []),
      ];
    };
    const lists = screen.map(of);
    return [...Array.from({ length: 5 }, (_, i) => lists.flatMap(list => list[i] ?? [])).flat(),
      ...others.map((kind): Own => ({ row: 'genre', genre: name, kind, general: true }))];
  };
  const visit = untrack(() => visitOf(hands.me, hands.personal, `genre ${bar.libraryKinds.join(',')} ${name.toLowerCase()}`, { rows: own, plain: true, minimum: 1 }));
  /** How much of it is in the library. The page does not wait for it. */
  const asked = new Asked<TopicHere>(`topics/here?${new URLSearchParams({ name })}`);
  $effect(() => { if (!hands.can.all) return; void hands.revision; untrack(() => void asked.load()); return asked.stop; });
  const here = $derived(asked.answer?.here ?? []), total = $derived(here.reduce((sum, one) => sum + one.total, 0));
  /** Out of the first rows, so nothing more is asked for, a movie and a show in turn. They are picked once, so the top stays as it is while more rows come. */
  let picked = $state.raw<Shown[]>([]);
  const first = $derived(visit.items.slice(0, FIRST)), filling = $derived(first.some(({ line }) => line && line.filled === undefined));
  $effect(() => {
    if (picked.length || filling) return;
    const lists = first.map(({ line }) => (line?.all?.cards ?? []).map(({ title }) => title));
    const all = Array.from({ length: Math.max(0, ...lists.map(({ length }) => length)) }, (_, i) => lists.flatMap((list) => list[i] ?? [])).flat();
    // Another empty list would count as a change, and this would never come to rest.
    if (all.length) picked = all;
  });
  const main = $derived(next(picked.flatMap(({ item }) => item ?? []), hands)), waits = $derived(!picked.length && !visit.over && (!visit.planned || filling));
  /** Every row was asked and there was nothing in any of them. */
  const none = $derived(visit.over && !visit.items.length);
  return {
    name, get waits() { return waits ? { stage: 'loading' as const, what: 'genre', again: () => {} } : none ? { stage: 'gone' as const, what: 'genre', again: () => {} } : undefined; },
    get top() { return [{ id: `genre ${name}`, name, wall: walled(picked.flatMap(({ talls }) => talls.slice(0, 1))), facts: [kind, ...here.map((one) => many(one.total, one.kind))], note: total ? `${total.toLocaleString()} in your library` : undefined }]; },
    acts: () => ({ main: main && [main], person: what }),
    get rows() {
      return [
        { key: 'rows', as: 'visit' as const, visit: () => visit, had: true },
        { key: 'about', as: 'about' as const, id: name, about: what, details: [
          ...here.map((one) => ({ label: 'In your library', value: many(one.total, one.kind) })), ...(asked.answer?.since ? [{ label: 'The oldest', value: String(asked.answer.since) }] : []),
          ...topicLines((topic ? topicOf.get(topic.trait)?.parents : undefined) ?? [], hands.can.all).map((line) => ({ ...line, label: 'Part of' })),
        ] },
      ];
    },
  };
};

// What the page of a genre or a theme has: what there is of it stands behind its name, like on the page of a studio or of someone, and rows of it, what is in the library and what is not, for each of the types that have genres. No looks in here.
import { untrack } from 'svelte';
import type { TopicHere, TopicRow } from '#lib/recommendations/model.js';
import { providerGenreKey } from '#lib/recommendations/row-catalog.js';
import { isBucket, labelPath, pageTopic, topicOf } from '#lib/topics.js';
import { api } from '#lib/ui/client.js';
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
  /** What is in the library first and then all there is, for movies and for shows in turn. What it is made of comes next, then what there is to find, and then the other types. */
  const lists = (): { first: Own[]; found: Own[]; others: Own[] } => {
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
    const turns = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => lists.flatMap(list => list[from + i] ?? [])).flat();
    return { first: turns(0, 2), found: turns(2, 5), others: others.map((kind): Own => ({ row: 'genre', genre: name, kind, general: true })) };
  };
  /** The narrower ones in it, and what is about something else too. Without an answer the page goes on with the rows it always has. */
  const made = async (): Promise<Own[]> => {
    const { found, others } = lists(), query = new URLSearchParams({ name });
    const rows = await api<{ rows: TopicRow[] }>(`topics/rows?${query}`, undefined, 'GET').then(({ rows }) => rows, () => []);
    const of = (screen: boolean) => rows.filter(({ kind }) => !kind === screen).map((one): Own => ({ row: 'genre', ...one, general: true, fresh: true }));
    return [...of(true), ...found, ...others, ...of(false)];
  };
  const visit = untrack(() => visitOf(hands.me, hands.personal, `genre ${bar.libraryKinds.join(',')} ${name.toLowerCase()}`, { rows: () => lists().first, then: made, plain: true, minimum: 1 }));
  /** How much of it is in the library. The page does not wait for it. */
  const asked = new Asked<TopicHere>(`topics/here?${new URLSearchParams({ name })}`);
  $effect(() => { if (!hands.can.all) return; void hands.revision; untrack(() => void asked.load()); return asked.stop; });
  /** The way to the page it is part of: the one search finds it in, or else the ones right above it. */
  const within = (topic?.searchAs ? [topic.searchAs] : (topic && topicOf.get(topic.trait)?.parents) ?? []).map((one) => ({ label: `Part of ${one}`, href: hands.can.all ? labelPath(one) : undefined }));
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
    get top() { return [{ id: `genre ${name}`, name, wall: walled(picked.flatMap(({ talls }) => talls.slice(0, 1))), facts: [kind, ...within, ...here.map((one) => many(one.total, one.kind))], note: total ? `${total.toLocaleString()} in your library` : undefined }]; },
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

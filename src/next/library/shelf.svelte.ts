// All movies, all shows, a genre or a list of one visit: what is known of each, what the sentence says and how far someone was. It outlives the page, so going back finds it as it was.
import { api, ApiError } from '#lib/ui/client.js';
import type { ListAnswer } from '#lib/list-pages.js';
import { byName, type ShelfAnswer } from '#lib/screen-pages.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { MediaView } from '#lib/ui/types.js';
import type { Kind } from '../for-you/spread';
import { Cards } from './cards.svelte';
import { answer, lotsOf, plain, shelvesOf, type Lot, type Said, type Shelved } from './sentence';

/** by hand: how many of a group come at once */
const PART = 60;
/** Everything there is of something, from A to Z. */
export type Known = Omit<ShelfAnswer, 'titles'> & { titles: Shelved[] };
export type Source<Item extends ShelfItem, All extends Known> = {
  read: (signal: AbortSignal) => Promise<All>;
  /** Whether short and long are those of a movie or of an episode. */
  kind: Kind;
  cards?: Cards<Item>;
  /** What stands over the sentence is chosen too. */
  shelves?: boolean;
  /** What the sentence says at first, and again once that is something else. */
  said?: (all: All) => Partial<Said>;
};
export class Shelf<Item extends ShelfItem = MediaView, All extends Known = Known> {
  readonly cards: Cards<Item>;
  readonly kind: Kind;
  all = $state.raw<All>();
  failed = $state(false);
  /** Not there any more, or not for whoever looks. */
  gone = $state(false);
  said = $state.raw<Said>(plain);
  shelves = $state.raw<ReturnType<typeof shelvesOf>>();
  found = $derived.by(() => (this.all ? answer(this.all.titles, this.all.genres, this.said, this.kind) : []));
  lots = $derived.by(() => lotsOf(this.found, this.said.order, this.kind));
  /** How many of each group are there. */
  shown = $state.raw<Record<string, number>>({});
  #heights = new Map<string, Map<string, number>>();
  #gone = new AbortController();
  #said = '';
  constructor(readonly source: Source<Item, All>) { this.kind = source.kind; this.cards = source.cards ?? new Cards<Item>(); }
  #ids = $derived(this.lots.flatMap(({ ids }) => ids));
  #starts = $derived.by(() => { let at = 0; return new Map(this.lots.map(({ key, ids }) => { const from = at; at += ids.length; return [key, from] as const; })); });
  near = (lot: Lot) => lot.ids.slice(0, this.shown[lot.key] ?? PART);
  /** It came near, so its cards are asked for, and those of the groups after it when it is a small one. */
  comes(lot: Lot) { const ids = this.near(lot), from = (this.#starts.get(lot.key) ?? 0) + ids.length; this.cards.want(ids, this.#ids.slice(from, from + PART)); }
  /** The next of a group, once those before are there. */
  further = (lot: Lot) => { const ids = this.near(lot); return ids.length < lot.ids.length && this.cards.has(ids) ? () => { this.shown = { ...this.shown, [lot.key]: ids.length + PART }; } : undefined; };
  /** What it says in one line, for what changes with it. */
  get as() { return Object.values(this.said).join(' '); }
  get heights() { const had = this.#heights.get(this.as) ?? new Map<string, number>(); this.#heights.set(this.as, had); return had; }
  say(more: Partial<Said>) { this.shown = {}; this.said = { ...this.said, ...more }; }
  async load() {
    this.failed = this.gone = false;
    try {
      const all = await this.source.read(this.#gone.signal), said = this.source.said?.(all), says = JSON.stringify(said ?? '');
      this.all = all;
      if (said && says !== this.#said) { this.#said = says; this.say(said); }
      if (!this.source.shelves) return;
      // After a change the rows stay the ones that were there, as long as they hold.
      const next = shelvesOf(all.titles), there = new Set(all.titles.map(({ id }) => id)), had = this.shelves;
      this.shelves = had ? { ...next, old: had.old.filter((id) => next.old.length && there.has(id)), leads: had.leads.filter((id) => there.has(id)) } : next;
      this.cards.want([...this.shelves.leads, ...this.shelves.newest, ...this.shelves.best, ...this.shelves.old]);
    } catch (cause) { if (!this.#gone.signal.aborted) { this.failed = true; this.gone = cause instanceof ApiError && [403, 404].includes(cause.status); } }
  }
  stop() { this.#gone.abort(); this.cards.stop(); }
}

/** by hand: how many someone can come back to */
const KEPT = 6;
const last = new Map<string, { shelf: unknown; who: string }>();
/** The one of the last time, or a new one. */
export function kept<One extends { failed: boolean; stop: () => void }>(id: string, who: string, make: () => One): One {
  const had = last.get(id) as { shelf: One; who: string } | undefined, holds = had?.who === who && !had.shelf.failed;
  if (!holds) had?.shelf.stop();
  const shelf = holds ? had.shelf : make();
  last.delete(id); last.set(id, { shelf, who });
  if (last.size > KEPT) { const [oldest] = last; (oldest![1].shelf as One).stop(); last.delete(oldest![0]); }
  return shelf;
}
const readOf = (kind: Kind) => (signal: AbortSignal) => api<ShelfAnswer>(`library/shelf?kind=${kind}`, undefined, 'GET', { signal });
export const shelfOf = (kind: Kind, who: string) => kept(kind, who, () => new Shelf({ kind, read: readOf(kind), shelves: true }));

/** Movies and shows together, each genre once however either of them writes it, the one with most titles first. */
export function together(all: { kind: Kind; answer: ShelfAnswer }[]): Known {
  const many = new Map<string, { name: string; many: number }>();
  const said = all.flatMap(({ kind, answer }) => answer.titles.map((one) => ({ ...one, kind, named: one.genres.map((at) => answer.genres[at]!) })));
  for (const { named } of said) for (const name of named) { const had = many.get(name.toLowerCase()); if (had) had.many += 1; else many.set(name.toLowerCase(), { name, many: 1 }); }
  const genres = [...many].sort(([, a], [, b]) => b.many - a.many || a.name.localeCompare(b.name)), at = new Map(genres.map(([key], i) => [key, i]));
  return { genres: genres.map(([, { name }]) => name), titles: said.map(({ named, ...one }) => ({ ...one, genres: named.map((name) => at.get(name.toLowerCase())!) })).sort(byName) };
}
const readBoth = async (signal: AbortSignal) => together(await Promise.all((['movie', 'show'] as const).map(async (kind) => ({ kind, answer: await readOf(kind)(signal) }))));
/** Every genre there is. */
export const genresOf = (who: string) => kept('genres', who, () => new Shelf({ kind: 'movie', read: readBoth }));
/** One genre by its name, whatever case that is in. */
export const genreOf = (name: string, who: string) => kept(`genre ${name.toLowerCase()}`, who, () => new Shelf({ kind: 'movie', read: async (signal) => {
  const { genres, titles } = await readBoth(signal), at = genres.findIndex((one) => one.toLowerCase() === name.toLowerCase());
  return { genres, titles: titles.filter((one) => one.genres.includes(at)) };
} }));

/** A list someone made. Its cards are asked for by their places in it, since a title can be there twice. */
export type Listed = Known & Pick<ListAnswer, 'list'>;
export const listOf = (id: string, who: string) => kept(`list ${id}`, who, () => new Shelf<ShelfItem, Listed>({
  kind: 'movie', cards: new Cards<ShelfItem>('lists/cards', ({ entryId }) => entryId), said: ({ list }) => ({ order: list.layout === 'letters' ? 'title' : 'place' }),
  read: async (signal) => { const { titles, ...all } = await api<ListAnswer>(`lists/${id}/whole`, undefined, 'GET', { signal }); return { ...all, titles: titles.map((one, i) => ({ ...one, here: !!one.here, place: i + 1 })).sort(byName) }; },
}));

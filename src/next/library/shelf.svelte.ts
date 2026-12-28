// All movies or all shows of one visit: what is known of each, what the sentence says and how far someone was. It outlives the page, so going back finds it as it was.
import { api } from '#lib/ui/client.js';
import type { ShelfAnswer } from '#lib/screen-pages.js';
import type { Kind } from '../for-you/spread';
import { Cards } from './cards.svelte';
import { answer, lotsOf, plain, shelvesOf, type Lot, type Said } from './sentence';

/** by hand: how many of a group come at once */
const PART = 60;
export class Shelf {
  readonly cards = new Cards();
  all = $state.raw<ShelfAnswer>();
  failed = $state(false);
  said = $state.raw<Said>(plain);
  shelves = $state.raw<ReturnType<typeof shelvesOf>>();
  found = $derived.by(() => (this.all ? answer(this.all.titles, this.all.genres, this.said, this.kind) : []));
  lots = $derived.by(() => lotsOf(this.found, this.said.order, this.kind));
  /** How many of each group are there. */
  shown = $state.raw<Record<string, number>>({});
  #heights = new Map<string, Map<string, number>>();
  #gone = new AbortController();
  constructor(readonly kind: Kind) {}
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
    this.failed = false;
    try {
      const all = await api<ShelfAnswer>(`library/shelf?kind=${this.kind}`, undefined, 'GET', { signal: this.#gone.signal });
      this.all = all;
      // After a change the rows stay the ones that were there, as long as they hold.
      const next = shelvesOf(all.titles), there = new Set(all.titles.map(({ id }) => id)), had = this.shelves;
      this.shelves = had ? { ...next, old: had.old.filter((id) => next.old.length && there.has(id)), leads: had.leads.filter((id) => there.has(id)) } : next;
      this.cards.want([...this.shelves.leads, ...this.shelves.newest, ...this.shelves.best, ...this.shelves.old]);
    } catch { if (!this.#gone.signal.aborted) this.failed = true; }
  }
  stop() { this.#gone.abort(); this.cards.stop(); }
}

const last = new Map<Kind, { shelf: Shelf; who: string }>();
export function shelfOf(kind: Kind, who: string): Shelf {
  const had = last.get(kind);
  if (had?.who === who && !had.shelf.failed) return had.shelf;
  had?.shelf.stop();
  const shelf = new Shelf(kind);
  last.set(kind, { shelf, who });
  return shelf;
}

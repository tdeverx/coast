// What is picked for a club: to begin with, to begin now, or to suggest. It is looked for in the sidebar's own search, and what someone kept for later stands there already.
import { kinds, most } from '#lib/clubs/model.js';
import type { SearchAnswer } from '#lib/search-answer.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import { api } from '#lib/ui/client.js';
import type { Finder } from '../search/finder';
import { shownOf } from '../titles';

/** The title as a whole, whoever's copy of it this is. */
export const workOf = (item: ShelfItem) => shownOf(item).thing?.workId ?? item.id;
const fits = ({ kind }: ShelfItem) => (kinds as readonly string[]).includes(kind);

export class Adding {
  name = $state('');
  who = $state.raw<string[]>([]);
  titles = $state.raw<ShelfItem[]>([]);
  why = $state('');
  finding = $state(false);
  found = $state.raw<ShelfItem[]>();
  failed = $state(false);
  /** What they kept for later. */
  kept = $state.raw<ShelfItem[]>();
  lost = $state(false);
  constructor(readonly as: 'new' | 'suggest' | 'begin', /** Which club it is for. */ readonly of?: string) {}

  look = async (query: string, signal: AbortSignal) => {
    try {
      const { items } = await api<SearchAnswer>(`search?${new URLSearchParams({ q: query, scope: 'library' })}`, undefined, 'GET', { signal });
      if (!signal.aborted) { this.found = items.filter(fits); this.failed = false; }
    } catch { if (!signal.aborted) this.failed = true; }
  };
  keeps = async (signal?: AbortSignal) => {
    try {
      const { items } = await api<{ items: ShelfItem[] }>('lists/content?view=watchlist', undefined, 'GET', { signal });
      if (!signal?.aborted) { this.kept = items.filter(fits); this.lost = false; }
    } catch { if (!signal?.aborted) this.lost = true; }
  };
  has = (title: ShelfItem) => this.titles.some((one) => workOf(one) === workOf(title));
  flips = (title: ShelfItem) => { this.titles = this.has(title) ? this.titles.filter((one) => workOf(one) !== workOf(title)) : this.titles.length < most.tracks ? [...this.titles, title] : this.titles; };
  brings = (id: string) => { this.who = this.who.includes(id) ? this.who.filter((one) => one !== id) : this.who.length < most.people - 1 ? [...this.who, id] : this.who; };
}

/** The search of one of those pages. `has` and `pick`: what is in it already, and what a press does. */
export const findsFor = (adding: Adding, { has, pick }: Pick<Finder, 'has' | 'pick'>, label: string): Finder => ({
  label, about: 'What it could be', has, pick,
  get finding() { return adding.finding; }, set finding(on) { adding.finding = on; },
  get found() { return adding.found; }, get failed() { return adding.failed; },
  look: adding.look, clear: () => { adding.found = undefined; },
});

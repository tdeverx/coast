// What only the server knows about the cards in sight: which friends were there, and how well each fits your taste. Asked for all of them at once, 60 at most a time, as the classic rows do.
import { api } from '#lib/ui/client.js';
import { createCardTasteBatch } from '#lib/ui/card-taste-batch.js';
import { createSocialEnrichment, type SocialEnrichment } from '#lib/ui/social-enrichment.js';
import type { CardTasteResponse } from '#lib/social/card-taste.js';
import { taste } from '../taste/taste.svelte';

const id = /^[0-9a-f-]{36}$/;
/** by hand: how long cards that come into sight wait for the ones right after them, in milliseconds, short enough not to be seen */
const TOGETHER = 120;
/** by hand: as many cards out of sight as stay known, four requests' worth */
const KEPT = 240;

/** Whether cards may say how well they fit someone: Coast has learned something about them, or they said something themselves. */
export const fits = (data: Record<string, unknown>) => !!data.experimentalCardTasteScores && (!!data.tastePublication || taste.begun);

export class Known {
  social = $state.raw<SocialEnrichment>({});
  matches = $state.raw<Record<string, number>>({});
  /** Why, in a few words, for those that have a match. */
  whys = $state.raw<Record<string, string>>({});
  #friends = createSocialEnrichment((ids, signal) => api<SocialEnrichment>(`social/works?ids=${ids.join(',')}`, undefined, 'GET', { signal }), (value) => { this.social = value; });
  #taste?: ReturnType<typeof createCardTasteBatch>;
  #watched = new Map<string, () => void>();
  #ids = new Set<string>();
  #left = new Set<string>();
  #wait?: ReturnType<typeof setTimeout>;
  #may?: string;
  // Only the answers count: the session is looked at every minute and hands over new data that says the same, and that must not ask for every card again.
  #social = $derived.by(() => this.may().friends);
  #likes = $derived.by(() => this.may().taste);
  #scope = $derived.by(() => this.may().scope);

  /** `friends` and `taste`: whether this person has those at all. `scope` changes when what was known is no longer true. */
  constructor(private may: () => { friends: boolean; taste: boolean; scope: string }) {}

  /** The cards a row shows. Call it again when they change. Gives back what takes them out again. */
  show(ids: string[]) {
    const all = ids.filter((one) => id.test(one));
    for (const one of all) { this.#ids.add(one); this.#left.delete(one); }
    // Whoever shows cards is told when what may be known changes, and that is asked for at once.
    const may = `${this.#social} ${this.#likes} ${this.#scope} ${taste.revision} ${taste.publication}`;
    if (may === this.#may) this.#soon();
    else { this.#may = may; clearTimeout(this.#wait); this.#wait = undefined; this.#ask(); }
    return () => {
      // What went out of sight stays known for a while: scrolling back does not ask for it again.
      for (const one of all) { this.#ids.delete(one); this.#left.add(one); }
      for (const one of this.#left) { if (this.#left.size <= KEPT) break; this.#left.delete(one); }
      this.#soon();
    };
  }
  /** Rows come into sight one after the other within a moment. Their cards are asked for together. */
  #soon() { this.#wait ??= setTimeout(() => { this.#wait = undefined; this.#ask(); }, TOGETHER); }
  #ask() {
    // Without any card in sight the page is gone or empty, and nothing is kept for it.
    if (!this.#ids.size) this.#left.clear();
    const ids = [...this.#ids, ...this.#left];
    this.#friends.update({ ids, scope: this.#scope, active: this.#social });
    if (!this.#likes) { this.#stop(); return; }
    this.#taste ??= createCardTasteBatch((ids, signal) => api<CardTasteResponse>(`profile/card-taste?ids=${ids.join(',')}`, undefined, 'GET', { signal }).then((answer) => { if (!signal.aborted) this.#why(ids, answer); return answer; }));
    // What someone said about their taste since makes other matches of them.
    this.#taste.refresh(`${taste.revision} ${taste.publication}`);
    const held = new Set(ids);
    for (const [one, stop] of this.#watched) if (!held.has(one)) { stop(); this.#watched.delete(one); this.#pending.delete(one); }
    for (const one of ids) if (!this.#watched.has(one)) this.#watched.set(one, this.#taste.watch(one, (score) => { if (score !== undefined && this.matches[one] !== score) this.matches = { ...this.matches, [one]: score }; }));
  }
  #pending = new Set<string>();
  #why(ids: string[], { whys = {}, scores, pending = [] }: CardTasteResponse) {
    if (ids.some(id => this.#pending.has(id) && !pending.includes(id))) taste.settled++;
    for (const id of ids) this.#pending.delete(id);
    for (const id of pending) this.#pending.add(id);
    // A usable previous number now comes from the permission-checked
    // response itself. Never carry one over a change of viewing limits.
    const settled = ids.filter(id => !(id in scores) && id in this.matches);
    if (settled.length) {
      const rest = { ...this.matches };
      for (const id of settled) delete rest[id];
      this.matches = rest;
    }
    for (const id of pending) whys[id] = 'Updating your match…';
    if (ids.every((one) => this.whys[one] === whys[one])) return;
    const all = { ...this.whys };
    for (const one of ids) if (whys[one]) all[one] = whys[one]; else delete all[one];
    this.whys = all;
  }
  #stop() { for (const stop of this.#watched.values()) stop(); this.#watched.clear(); this.#pending.clear(); this.#taste?.dispose(); this.#taste = undefined; }
  stop = () => { clearTimeout(this.#wait); this.#wait = undefined; this.#friends.cancel(); this.#stop(); };
}

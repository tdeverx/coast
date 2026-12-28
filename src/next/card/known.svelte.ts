// What only the server knows about the cards in sight: which friends were there, and how well each fits your taste. Asked for all of them at once, 60 at most a time, as the classic rows do.
import { api } from '#lib/ui/client.js';
import { createCardTasteBatch } from '#lib/ui/card-taste-batch.js';
import { createSocialEnrichment, type SocialEnrichment } from '#lib/ui/social-enrichment.js';
import type { CardTasteResponse } from '#lib/social/card-taste.js';

const id = /^[0-9a-f-]{36}$/;

export class Known {
  social = $state.raw<SocialEnrichment>({});
  matches = $state.raw<Record<string, number>>({});
  #friends = createSocialEnrichment((ids, signal) => api<SocialEnrichment>(`social/works?ids=${ids.join(',')}`, undefined, 'GET', { signal }), (value) => { this.social = value; });
  #taste?: ReturnType<typeof createCardTasteBatch>;
  #watched = new Map<string, () => void>();
  #ids = new Set<string>();
  // Only the answers count: the session is looked at every minute and hands over new data that says the same, and that must not ask for every card again.
  #social = $derived.by(() => this.may().friends);
  #likes = $derived.by(() => this.may().taste);
  #scope = $derived.by(() => this.may().scope);

  /** `friends` and `taste`: whether this person has those at all. `scope` changes when what was known is no longer true. */
  constructor(private may: () => { friends: boolean; taste: boolean; scope: string }) {}

  /** The cards a row shows. Call it again when they change. Gives back what takes them out again. */
  show(ids: string[]) {
    const all = ids.filter((one) => id.test(one));
    for (const one of all) this.#ids.add(one);
    this.#ask();
    return () => { for (const one of all) this.#ids.delete(one); this.#ask(); };
  }
  #ask() {
    const ids = [...this.#ids];
    this.#friends.update({ ids, scope: this.#scope, active: this.#social });
    if (!this.#likes) { this.#stop(); return; }
    this.#taste ??= createCardTasteBatch((ids, signal) => api<CardTasteResponse>(`profile/card-taste?ids=${ids.join(',')}`, undefined, 'GET', { signal }));
    for (const [one, stop] of this.#watched) if (!this.#ids.has(one)) { stop(); this.#watched.delete(one); }
    for (const one of ids) if (!this.#watched.has(one)) this.#watched.set(one, this.#taste.watch(one, (score) => { if (score !== undefined && this.matches[one] !== score) this.matches = { ...this.matches, [one]: score }; }));
  }
  #stop() { for (const stop of this.#watched.values()) stop(); this.#watched.clear(); this.#taste?.dispose(); this.#taste = undefined; }
  stop = () => { this.#friends.cancel(); this.#stop(); };
}

// The movies and shows someone kept for later, for what stands on For You about them and for asking for all that is missing. Asked for once, and it outlives the page. No looks in here.
import type { LaterAnswer, LaterTitle } from '#lib/screen-pages.js';
import { api } from '#lib/ui/client.js';
import { some } from '../for-you/cards';
import { Cards } from './cards.svelte';
import { laterOf, type Far, type Kept } from './later';
import { kept } from './shelf.svelte';

/** by hand: how many are ready to be the one for tonight, and how many stand in a row */
const AHEAD = 6, MANY = 60;
export type { Kept };
export class Later {
  readonly cards = new Cards();
  titles = $state.raw<LaterTitle[]>();
  failed = $state(false);
  #order = $state.raw<string[]>([]);
  #at = $state(0);
  #gone = new AbortController();
  /** How far a request is, which only the sidebar knows. Set by the page. */
  farOf = $state.raw<(title: LaterTitle) => Far | undefined>();
  readonly parts = $derived(laterOf(this.titles ?? [], new Date(), this.farOf));
  readonly coming = $derived(this.parts.coming.slice(0, MANY));
  readonly many = $derived(this.#order.length);
  /** The next of them whose turn it is. */
  readonly #turn = $derived(Array.from({ length: Math.min(AHEAD, this.many) }, (_, i) => this.#order[(this.#at + i) % this.many]!));
  /** The one for tonight, once its card is there. One that is gone is passed over. */
  readonly pick = $derived.by(() => { const first = this.#turn.find((id) => this.cards.at(id) || !this.cards.has([id])); return first === undefined ? undefined : this.cards.at(first); });
  #ready() { this.cards.want(this.#turn); }
  another = () => { this.#at += 1; this.#ready(); };
  load = async () => {
    this.failed = false;
    try {
      const { titles } = await api<LaterAnswer>('lists/later', undefined, 'GET', { signal: this.#gone.signal });
      this.titles = titles;
      // The same order for the whole visit. What was kept meanwhile comes last.
      const here = titles.filter((one) => one.here).map(({ id }) => id), had = this.#order.filter((id) => here.includes(id));
      this.#order = [...had, ...some(here.filter((id) => !had.includes(id)), here.length)];
      this.#ready();
    } catch { if (!this.#gone.signal.aborted) this.failed = true; }
  };
  stop = () => { this.#gone.abort(); this.cards.stop(); };
}
export const keptBy = (who: string) => kept('later', who, () => new Later());

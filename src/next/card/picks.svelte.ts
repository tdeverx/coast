// Several titles picked at once, to do one thing to all of them, the way the classic shelves do it: one after the other,
// and what could not be done stays picked.
import { changeMany } from '#lib/ui/client.js';
import { relationshipCommand, type Relationship } from '#lib/ui/relationships.js';
import { told } from '../notes/told';
import type { Facts } from './badges';
import { changed } from './menu/changed.svelte';
import { MOST, type Target } from './picked';
import { many } from '../when';

/** What a card shows of it. */
const shows = (what: Relationship, on: boolean): Facts => (what === 'watchlist' ? { saved: on } : {});

class Picks {
  /** Picking is going on: a press on a card picks it, and nothing else comes up on it. */
  on = $state(false);
  busy = $state(false);
  #all = $state.raw<Target[]>([]);
  #sending: AbortController | undefined;
  get count() { return this.#all.length; }
  get ids() { return this.#all.map(({ id }) => id); }
  get full() { return this.count >= MOST; }
  /** Watching and places are only kept for what is watched. */
  get tracked() { return this.count > 0 && this.#all.every(({ tracking }) => !!tracking); }
  has = (id: string) => this.#all.some((one) => one.id === id);
  start = (target: Target) => { this.stop(); this.#all = [target]; this.on = true; };
  flip = (target: Target) => {
    if (this.busy) return;
    if (this.has(target.id)) this.#all = this.#all.filter((one) => one.id !== target.id);
    else if (!this.full) this.#all = [...this.#all, target];
  };
  stop = () => { this.#sending?.abort(); this.#sending = undefined; this.on = false; this.busy = false; this.#all = []; };

  async #each(command: (target: Target) => { path: string; body: unknown }, now: Facts) {
    if (!this.on || !this.count || this.busy) return;
    const targets = this.#all, sending = this.#sending = new AbortController();
    let count = 0;
    this.busy = true;
    try {
      await changeMany(targets.map(command), undefined, 'POST', { signal: sending.signal, onApplied: (index) => {
        count++;
        const { id, card } = targets[index]!;
        changed.set(card, now);
        if (!sending.signal.aborted) this.#all = this.#all.filter((one) => one.id !== id);
      } });
      if (sending.signal.aborted) return;
      this.stop();
      told.say({ icon: 'check', title: `${many(count, 'title')} updated` });
    } catch (cause) {
      if (sending.signal.aborted) return;
      this.busy = false;
      told.failed(count ? `${targets.length - count} of ${targets.length} titles` : 'These titles', cause);
    } finally { if (this.#sending === sending) this.#sending = undefined; }
  }
  keep = (what: Exclude<Relationship, 'queued'>, on: boolean) => this.#each(({ id }) => relationshipCommand(id, what, on), shows(what, on));
  /** All of a series or a collection counts. */
  watched = () => (this.tracked ? this.#each(({ id, tracking }) => ({ path: tracking!, body: { mediaId: id, action: 'watch', acknowledged: true } }), { watched: true, left: undefined, behind: undefined }) : undefined);
  /** Each starts from the beginning again. */
  forget = () => (this.tracked ? this.#each(({ id, tracking }) => ({ path: tracking!, body: { mediaId: id, action: 'progress', acknowledged: true, positionSeconds: 0 } }), { left: undefined }) : undefined);
}
export type { Picks };
export { MOST, targetOf, type Target } from './picked';
/** One for the whole interface: going somewhere else is done with picking. */
export const picks = new Picks();

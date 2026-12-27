// Several titles picked at once, to do one thing to all of them. One of these for a page, or for each row, as the page likes.
import { screened } from './acts';
import type { Made } from './badges';
import { mine, type Yours } from './yours.svelte';

/** No more than this at once, as the server has it. */
export const MOST = 60;

export class Picks {
  /** Picking is going on: a press on a card picks it, and nothing else comes up on it. */
  on = $state(false);
  busy = $state(false);
  #all = $state.raw<{ id: string; kind: Made }[]>([]);
  get count() { return this.#all.length; }
  get full() { return this.count >= MOST; }
  /** Watching and places are only kept for what is watched. */
  get tracked() { return this.count > 0 && this.#all.every(({ kind }) => screened(kind)); }
  has = (id: string) => this.#all.some((one) => one.id === id);
  start = (id: string, kind: Made) => { this.#all = [{ id, kind }]; this.on = true; };
  flip = (id: string, kind: Made) => {
    if (this.busy) return;
    if (this.has(id)) this.#all = this.#all.filter((one) => one.id !== id);
    else if (!this.full) this.#all = [...this.#all, { id, kind }];
  };
  stop = () => { this.on = false; this.#all = []; };
  /** Does it to each, one after the other like the server will, and is done with picking. What could not be done stays picked. */
  each = (change: Yours | ((id: string) => void)) => {
    this.busy = true;
    setTimeout(() => {
      for (const { id } of this.#all) if (typeof change === 'function') change(id); else mine.set(id, change);
      this.busy = false;
      this.stop();
    }, 900);
  };
}

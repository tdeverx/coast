// What became different about a title since its card was fetched, because of something done from its menu.
// Every card of that title reads the same one, so its badges follow at once.
import type { Facts } from '../badges';

class Changed {
  #all = $state.raw<Record<string, Partial<Facts>>>({});
  /** Only what changed. What is there but `undefined` was taken away. */
  of = (id: string): Partial<Facts> => this.#all[id] ?? {};
  set = (id: string, facts: Partial<Facts>) => { this.#all = { ...this.#all, [id]: { ...this.#all[id], ...facts } }; };
}
export const changed = new Changed();

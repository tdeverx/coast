import { getContext, setContext } from 'svelte';
import { waits } from '../tokens/hands';

/** What the glass of a row lies on: where that is, and whether it is round. */
export type Lying = { node: HTMLElement; round: boolean };
const key = Symbol('glide');

/** The glass of one row. A `Look` says when it is pointed at. When that comes straight from another one, a sheet of glass goes there with it, which `Glide` draws. */
export class Glides {
  trip = $state.raw<{ from: Lying; to: Lying }>();
  #last?: Lying;
  #left = -Infinity;
  come(to: Lying) {
    const soon = performance.now() - this.#left < waits.leaves;
    this.trip = soon && this.#last && this.#last.node !== to.node && this.#last.node.isConnected ? { from: this.#last, to } : undefined;
    this.#last = to;
  }
  leave() { this.#left = performance.now(); }
}
export function provideGlide(is: () => boolean) {
  const glides = new Glides();
  setContext(key, () => (is() ? glides : undefined));
}
/** The glass of the row it stands in, where it has one. */
export const useGlide = () => getContext<(() => Glides | undefined) | undefined>(key) ?? (() => undefined);

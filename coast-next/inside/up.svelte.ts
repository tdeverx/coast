import type { Inside, Place } from './data.svelte';
/** What is brought up as cards, and from where on the page. Every take opens the same ones. */
export type Brought = { inside: Inside; list: Place[]; at: number; /** What was pressed, so it can come along. */ from?: () => HTMLElement | undefined; /** Where it goes back to, once another one is in front. */ back?: (place: Place) => HTMLElement | undefined; name?: string; /** Each card holds all there is about it, and scrolls. */ full?: boolean; /** Another one is in front now. */ onturn?: (place: Place) => void };
class Up { now = $state.raw<Brought>(); open = (what: Brought) => { this.now = what; }; }
export const up = new Up();

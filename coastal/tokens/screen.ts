import { innerHeight, innerWidth } from 'svelte/reactivity/window';

/** For the few things only a script can decide by the size of the screen. CSS cannot hand these on, so they are written twice, and a test holds them to tokens.css. */
export const PHONE = 640, SIDE = 408, LOW = 500;

export const screen = {
  /** Where the tokens change to those of a phone. */
  get phone() { return (innerWidth.current ?? Infinity) <= PHONE; },
  /** So low that a `Hero` fills it, like a phone on its side. */
  get low() { return (innerHeight.current ?? Infinity) <= LOW; },
  /** Too narrow for a page with a side that stays open beside it, where `Page aside` leaves no room for one either. The side then goes over the page. */
  get narrow() { return (innerWidth.current ?? Infinity) <= 2 * SIDE; },
};

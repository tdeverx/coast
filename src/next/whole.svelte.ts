import type { Snippet } from 'svelte';
/** What a page has for the whole screen, as a `Stage`: the bar and the pill make way, and the page stays under it. The shell stands it there, and it goes with its page. */
export const whole = $state<{ is?: Snippet }>({ is: undefined });
export const useWhole = (is: () => Snippet | undefined) => { $effect(() => { const mine = is(); whole.is = mine; return () => { if (whole.is === mine) whole.is = undefined; }; }); };
/** Hears whether something else has the whole screen. */
type Carded = Snippet<[covered: boolean]>;
/** What a page has on cards over itself, as `Sheets`: the page is still to be seen behind them, and what goes along at the foot stays. */
export const carded = $state<{ is?: Carded }>({ is: undefined });
export const useCarded = (is: () => Carded | undefined) => { $effect(() => { const mine = is(); carded.is = mine; return () => { if (carded.is === mine) carded.is = undefined; }; }); };

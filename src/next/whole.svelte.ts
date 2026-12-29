import type { Snippet } from 'svelte';
/** What a page has for the whole screen, as a `Stage`: the bar and the pill make way, and the page stays under it. The shell stands it there, and it goes with its page. */
export const whole = $state<{ is?: Snippet }>({ is: undefined });
export const useWhole = (is: () => Snippet | undefined) => { $effect(() => { const mine = is(); whole.is = mine; return () => { if (whole.is === mine) whole.is = undefined; }; }); };

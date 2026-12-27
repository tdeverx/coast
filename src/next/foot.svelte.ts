import type { Snippet } from 'svelte';
/** Hears whether there is room for it. */
export type Foot = Snippet<[shown: boolean]>;
/** What a page has at the foot of the screen, over everything on it. The shell stands it there, and it goes with its page. */
export const foot = $state<{ is?: Foot }>({ is: undefined });
export const useFoot = (is: () => Foot | undefined) => { $effect(() => { const mine = is(); foot.is = mine; return () => { if (foot.is === mine) foot.is = undefined; }; }); };

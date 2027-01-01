import { getContext, setContext } from 'svelte';

const key = Symbol('coast-within');
/** Says to the `Page` in it that it stands on a card and not on the whole screen, and what scrolls it. */
export const provideWithin = (scroller: () => HTMLElement | undefined) => setContext(key, scroller);
/** Call it while the piece is being made. Nothing for a page that has the screen. */
export const useWithin = () => getContext<(() => HTMLElement | undefined) | undefined>(key);

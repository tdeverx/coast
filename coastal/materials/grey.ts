import { createSubscriber } from 'svelte/reactivity';

/** What an address ends in when the picture is of something that is not there. The browser never sends it, so it is the same picture, loaded once. `tokens/parts.css` looks for it too. */
const MARK = '#grey';
let on = false, tell = () => {};
const watched = createSubscriber((update) => { tell = update; return () => { tell = () => {}; }; });

/** Whether the pictures that are marked are in black and white. The app says so once, for everything. */
export const grey = {
  get on() { watched(); return on; },
  set on(next: boolean) { if (next === on) return; on = next; document.documentElement.toggleAttribute('data-greys', next); tell(); },
};
/** The same picture, marked as one of something that is not there. */
export const greyed = (src: string) => (isMarked(src) ? src : src + MARK);
/** Its address without the mark, for whoever reads or changes it. */
export const unmarked = (src: string) => (isMarked(src) ? src.slice(0, -MARK.length) : src);
export const isMarked = (src: string) => src.endsWith(MARK);
/** For what draws its pictures itself: this one is in black and white right now. */
export const isGrey = (src: string) => on && isMarked(src);

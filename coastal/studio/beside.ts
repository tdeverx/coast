import type { Snippet } from 'svelte';

/** What someone sets something up with, for the side of the app to show beside it. Hand `content` to a `page` of the `Side`, and `preview` to its `preview`. */
export type Beside = {
  /** Another one is about something else, so it comes into focus in place of the one before. */
  id: string;
  title: string;
  content: Snippet<[here: boolean, page: { id: string }]>;
  /** The thing itself, for above its options. Only where the side covers the page. */
  preview?: Snippet;
  /** Stays put at the foot of the side, like the one button that everything in it leads to. A concept. */
  foot?: Snippet;
  /** One step back in it, before the way out of it. */
  back?: () => void;
  /** Someone is done with it: they closed the side, or went back. */
  gone?: () => void;
};

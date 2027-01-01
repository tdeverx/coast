import type { Snippet } from 'svelte';

/** What someone sets something up with, for the side of the app to show beside it. Hand `content` to a `page` of the `Side`, and `preview` to its `preview`. */
export type Beside = {
  /** Another one is about something else, so it comes into focus in place of the one before. */
  id: string;
  title: string;
  content: Snippet<[here: boolean, page: { id: string }]>;
  /** The thing itself, for above its options. Only where the side covers the page. */
  preview?: Snippet;
  /** One page further in it that is open, which comes over the first. `back` leads out of it. */
  further?: { id: string; title: string; content: Snippet<[here: boolean, page: { id: string }]>; back: () => void };
  /** What someone does with all of it, like saving, at the foot of the side. It comes up while `footed`. */
  foot?: Snippet;
  footed?: boolean;
  /** Someone is done with it: they closed the side, or went back. */
  gone?: () => void;
};

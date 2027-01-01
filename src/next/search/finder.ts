import type { ShelfItem } from '#lib/ui/shelves/types.js';
/** A search in the sidebar that puts something somewhere: on at a party, or into a club. Whoever has it says what it finds and what a press does. */
export type Finder = {
  /** What its button says, and what it looks through. */
  label: string; about: string;
  /** It is open. */
  finding: boolean;
  readonly found: ShelfItem[] | undefined; readonly failed: boolean;
  /** Changes what is found, like who is asked, so the same words are looked for again. */
  readonly key?: string;
  look: (query: string, signal: AbortSignal) => Promise<void>;
  clear: () => void;
  has: (title: ShelfItem) => boolean;
  /** What is said about it. Nothing when it says so itself. */
  pick: (title: ShelfItem, name: string) => string | undefined;
  /** What is in it already says this. */
  holds?: string;
};

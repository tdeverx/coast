import { flushSync } from 'svelte';

/** What is new on the page and has yet to say how big it is. */
const waiting = new Map<Element, () => void>();

/**
 * Reads sizes that decide other sizes, for all that came at the same time in one go, before the screen shows any of it.
 * Read one by one, the browser lays out the whole page again for each, since the one before has just changed it: ninety
 * times when Activity opened. What stands in something else goes first, for the size round it goes by that.
 * `read` only reads and sets state. Gives back a way to leave it out.
 */
export function together(node: Element, read: () => void) {
  if (!waiting.size) queueMicrotask(all);
  waiting.set(node, read);
  return () => { waiting.delete(node); };
}

function all() {
  while (waiting.size) {
    const holds = new Set<Element>();
    for (const node of waiting.keys()) {
      let up = node.parentElement;
      while (up && !waiting.has(up)) up = up.parentElement;
      if (up) holds.add(up);
    }
    const now = [...waiting].filter(([node]) => !holds.has(node));
    for (const [node] of now) waiting.delete(node);
    for (const [, read] of now) read();
    flushSync();
  }
}

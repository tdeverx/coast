const told = new WeakMap<Element, (near: boolean) => void>();
let observer: IntersectionObserver | undefined;
/** Half a screen ahead, whichever way it scrolls, so what waits for this is there before it comes into sight. */
const AHEAD = '50%';

// Made on its own: made where the first one asks, it would keep that one, and all of the page it was on, for as long as Coast is open.
const watching = () => new IntersectionObserver((entries) => { for (const entry of entries) told.get(entry.target)?.(entry.isIntersecting); },
  { root: document, rootMargin: AHEAD, scrollMargin: AHEAD } as IntersectionObserverInit);

/**
 * Whether something is on the screen or about to be. For what costs something for as long as it exists, like glass on
 * a card in a long row. One observer for all of them.
 */
export function nearScreen(node: Element, tell: (near: boolean) => void) {
  observer ??= watching();
  told.set(node, tell);
  observer.observe(node);
  return () => { told.delete(node); observer!.unobserve(node); };
}

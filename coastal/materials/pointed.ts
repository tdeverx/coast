/** What scrolls right now, and what waits for it to stand still. */
const scrolling = new Map<Node, ReturnType<typeof setTimeout>>();
const waiting = new Map<object, { node: Node; act: () => void }>();
/** No scroll for this long is the end of it. Longer than between two pictures, too short to notice. */
const STILL = 100;

const moves = (node: Node) => { for (const scroller of scrolling.keys()) if (scroller.contains(node)) return true; return false; };

/** This has just been scrolled. Whoever scrolls from code says so, and the browser says the rest itself. */
export function scrolled(scroller: Node) {
  clearTimeout(scrolling.get(scroller));
  const due = performance.now() + STILL;
  scrolling.set(scroller, setTimeout(() => {
    // Late itself: the page was too busy to scroll on, so this says nothing yet.
    if (performance.now() - due > STILL / 2) return scrolled(scroller);
    scrolling.delete(scroller);
    for (const [key, { node, act }] of [...waiting]) if (!moves(node)) { waiting.delete(key); act(); }
  }, STILL));
}
let heard = false;
// On its own, so it does not keep the first one that asks: see `near.ts`.
function hear() {
  if (heard) return;
  heard = true;
  document.addEventListener('scroll', ({ target }) => scrolled(target as Node), { capture: true, passive: true });
}

/** Does this at once, or as soon as nothing round `node` scrolls any more. Gives back a way to call it off. */
export function whenStill(node: Node, act: () => void) {
  const key = {};
  if (moves(node)) waiting.set(key, { node, act }); else act();
  return () => { waiting.delete(key); };
}

/**
 * Hears whether a mouse or a pen points at something. The one way to know here: what scrolls past under a pointer that
 * lies still is not pointed at, or each row would lift, tint and shine on its way, and the glass is drawn for all of it.
 * When the scroll ends, what lies under the pointer then hears it. A finger points at nothing before it presses.
 */
export function pointed(node: Element, tell: (over: boolean) => void) {
  hear();
  let over = false, off = () => {};
  const enter = (event: Event) => {
    if ((event as PointerEvent).pointerType === 'touch') return;
    off();
    off = whenStill(node, () => { over = true; tell(true); });
  };
  const leave = () => { off(); if (over) { over = false; tell(false); } };
  node.addEventListener('pointerenter', enter);
  node.addEventListener('pointerleave', leave);
  return () => { off(); node.removeEventListener('pointerenter', enter); node.removeEventListener('pointerleave', leave); };
}

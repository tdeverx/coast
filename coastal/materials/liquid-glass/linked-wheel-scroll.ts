import type { GlassScene } from './vendor';

type Axis = 'x' | 'y';
/** Wheel events have no gesture of their own. A pause this long starts a new one. */
const GESTURE_GAP = 150;
const OVERFLOWS = /auto|scroll/;

const room = (el: Element, axis: Axis, delta: number) => axis === 'x'
  ? (delta < 0 ? el.scrollLeft : el.scrollWidth - el.clientWidth - el.scrollLeft)
  : (delta < 0 ? el.scrollTop : el.scrollHeight - el.clientHeight - el.scrollTop);

/** What the browser itself would scroll: the nearest thing with room, stopping at one that keeps its scroll to itself. */
function scrollerFor(target: Element, axis: Axis, delta: number): Element | null {
  const page = target.ownerDocument.scrollingElement;
  for (let el: Element | null = target; el && el !== page && el !== target.ownerDocument.body; el = el.parentElement) {
    const long = axis === 'x' ? el.scrollWidth > el.clientWidth : el.scrollHeight > el.clientHeight;
    if (!long) continue;
    const style = getComputedStyle(el);
    if (!OVERFLOWS.test(axis === 'x' ? style.overflowX : style.overflowY)) continue;
    if (room(el, axis, delta) > 0.5) return el;
    if ((axis === 'x' ? style.overscrollBehaviorX : style.overscrollBehaviorY) !== 'auto') return null;
  }
  return axis === 'y' && page && room(page, axis, delta) > 0.5 && getComputedStyle(page).overflowY !== 'hidden' ? page : null;
}

/**
 * A trackpad reports exact pixels, and then `wheelDelta` is three times as much. A mouse wheel reports
 * steps, which the browser turns into a smooth glide. That one is better left to it.
 */
function exact(event: WheelEvent) {
  if (event.deltaMode !== 0) return false;
  const { wheelDeltaX, wheelDeltaY } = event as WheelEvent & { wheelDeltaX?: number; wheelDeltaY?: number };
  if (wheelDeltaX === undefined || wheelDeltaY === undefined) return true;
  return Math.abs(wheelDeltaX + 3 * event.deltaX) <= 3 && Math.abs(wheelDeltaY + 3 * event.deltaY) <= 3;
}

/**
 * Moves the page and draws the glass in one go, so the glass never trails what is behind it. From the
 * material lab, where it knew one stage and its rows; here it works for the page and anything that scrolls
 * in it. Touch, the keyboard, scrollbars, zooming and mouse wheels stay the browser's.
 */
export function linkWheelScroll(host: HTMLElement, scene: () => GlassScene | undefined) {
  let last = -Infinity;
  let axis: Axis = 'y';
  let scroller: Element | null = null;
  // Where the gesture has got to. The browser may round what it is given, and slow swipes would get lost.
  let at = 0;
  const read = (el: Element) => (axis === 'x' ? el.scrollLeft : el.scrollTop);

  const onWheel = (event: WheelEvent) => {
    const glass = scene();
    if (!glass || glass.error || event.defaultPrevented || !event.cancelable || event.ctrlKey || event.metaKey) return;
    if ((visualViewport?.scale ?? 1) > 1.01 || !exact(event) || !(event.target instanceof Element)) return;
    const { deltaX, deltaY } = event;
    if (!deltaX && !deltaY) return;
    // The direction holds for the whole swipe, its glide included.
    const fresh = event.timeStamp - last >= GESTURE_GAP;
    if (fresh) axis = Math.abs(deltaX) > Math.abs(deltaY) ? 'x' : 'y';
    last = event.timeStamp;
    const delta = axis === 'x' ? deltaX : deltaY;
    if (fresh || !scroller?.isConnected) {
      scroller = delta ? scrollerFor(event.target, axis, delta) : null;
      if (scroller) at = read(scroller);
    }
    if (!scroller) return;
    // At its end the browser takes over, for the bounce. A sideways swipe never turns into the page moving.
    if (delta && room(scroller, axis, delta) <= 0.5) return;
    event.preventDefault();
    if (!delta) return;
    const before = read(scroller);
    if (Math.abs(before - at) > 1) at = before;
    at += delta;
    scroller.scrollTo(axis === 'x' ? { left: at, behavior: 'instant' } : { top: at, behavior: 'instant' });
    const now = read(scroller);
    if (Math.abs(now - at) > 1) at = now;
    if (now !== before) glass.syncScroll([scroller]);
  };
  host.addEventListener('wheel', onWheel, { passive: false });
  return () => host.removeEventListener('wheel', onWheel);
}

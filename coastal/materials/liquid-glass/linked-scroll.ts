import { springOf } from '../../tokens/motion';
import { answerClock, shifted, type Link } from '../linked.svelte';
import { beside, nearest, onward, restsOf, stopsAtEach } from '../rests';
import { createSpring, springSet, springTo, stepSpring } from './vendor';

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
 * steps, which want a glide from one to the next.
 */
export function exact(event: WheelEvent) {
  if (event.deltaMode !== 0) return false;
  const { wheelDeltaX, wheelDeltaY } = event as WheelEvent & { wheelDeltaX?: number; wheelDeltaY?: number };
  if (wheelDeltaX === undefined || wheelDeltaY === undefined) return true;
  return Math.abs(wheelDeltaX + 3 * event.deltaX) <= 3 && Math.abs(wheelDeltaY + 3 * event.deltaY) <= 3;
}

/** What browsers scroll for a line, and how much of a page they keep in sight. */
export const LINE = 40;
const PAGE = 0.875;
/** Things that do something of their own with the keys that scroll. */
const TAKES_KEYS = 'input, select, textarea, audio, video, [contenteditable]:not([contenteditable=false]), [role=slider], [role=listbox], [role=menu], [role=radiogroup], [role=tablist], [role=grid], [role=tree], [role=spinbutton], [role=combobox]';

/** How much of a scroller can be read at once: not what lies under a blur or past the screen, which its scroll padding tells. */
function sight(el: Element) {
  const style = getComputedStyle(el);
  return el.clientHeight - (parseFloat(style.scrollPaddingTop) || 0) - (parseFloat(style.scrollPaddingBottom) || 0);
}

/** How far a key scrolls, or nothing when it is not one that does. */
function keyed({ key, shiftKey, target }: KeyboardEvent): [Axis, (el: Element) => number] | undefined {
  if (key === 'ArrowDown') return ['y', () => LINE];
  if (key === 'ArrowUp') return ['y', () => -LINE];
  if (key === 'ArrowRight') return ['x', () => LINE];
  if (key === 'ArrowLeft') return ['x', () => -LINE];
  if (key === 'Home') return ['y', () => -Infinity];
  if (key === 'End') return ['y', () => Infinity];
  const back = key === 'PageUp' || (key === ' ' && shiftKey);
  // The space bar presses a button.
  if (key === 'PageDown' || back || (key === ' ' && !(target as Element).closest('button, a, summary, [role=button]'))) return ['y', (el) => (back ? -PAGE : PAGE) * sight(el)];
}

/**
 * Scrolls and draws the glass in one go, so the glass never trails what is behind it. The trackpad part is
 * from the material lab, where it knew one stage and its rows; here it works for the page and anything that
 * scrolls in it, and for a mouse wheel and the keyboard, which glide on `--motion`. Left to the browser are
 * a finger on the screen, dragging a scrollbar, zooming, and the bounce at an end.
 *
 * While something lies over the page, `held` says so, and no wheel and no key moves the page. For a finger there is `holdPage`.
 */
export function linkScroll(host: HTMLElement, link: Link, held: () => boolean = () => false) {
  let last = -Infinity;
  let axis: Axis = 'y';
  let scroller: Element | null = null;
  // Where the gesture has got to. The browser may round what it is given, and slow swipes would get lost.
  let at = 0;
  /** How far one swipe gets in a row that stops at each of its cards. */
  let most: readonly [number, number] | undefined;
  const read = (el: Element) => (axis === 'x' ? el.scrollLeft : el.scrollTop);
  const stuck = (el: Element) => held() && el === host.ownerDocument.scrollingElement;
  /** Whether it got anywhere. */
  const put = (el: Element) => {
    if (stuck(el)) return false;
    const before = read(el);
    el.scrollTo(axis === 'x' ? { left: at, behavior: 'instant' } : { top: at, behavior: 'instant' });
    const now = read(el);
    if (Math.abs(now - at) > 1) at = now;
    if (now !== before) link.moved([el]);
    return now !== before;
  };

  // A row that settles on its cards. The browser would do that after every small step, and hold a swipe back at each card.
  // So it lets go of a row while that is moved from here, and gets it back once it rests on a card.
  type Row = { el: HTMLElement; spring: ReturnType<typeof createSpring>; from: number; wanted: number; to: number; stop?: () => void; wait?: ReturnType<typeof setTimeout> };
  const rows = new Map<Element, Row>();
  /** Takes a row over, still where it was going. Nothing for what does not settle. */
  const take = (el: Element): Row | undefined => {
    let row = rows.get(el);
    if (!row) {
      if (!(el instanceof HTMLElement) || !getComputedStyle(el).scrollSnapType.startsWith('x')) return;
      row = { el, spring: createSpring(), from: 0, wanted: 0, to: 0 };
      el.style.scrollSnapType = 'none';
      rows.set(el, row);
    }
    clearTimeout(row.wait);
    return row;
  };
  const leave = (row: Row) => {
    clearTimeout(row.wait);
    row.stop?.();
    row.el.style.scrollSnapType = '';
    rows.delete(row.el);
  };
  /** On to a card, on push. Told of another one on the way, it goes there without a stop. */
  const settle = (row: Row, to: number) => {
    const { el, spring } = row;
    row.to = to;
    const go = (left: number) => { el.scrollTo({ left, behavior: 'instant' }); link.moved([el]); };
    if (link.still || !el.isConnected) { go(to); leave(row); return; }
    if (!row.stop) springSet(spring, el.scrollLeft);
    springTo(spring, to, springOf('push', 'px'));
    let was = el.scrollLeft;
    row.stop ??= link.glide((dt) => {
      // Somebody else scrolled it meanwhile, like a finger. Theirs goes first, and the browser settles it.
      if (Math.abs(el.scrollLeft - was) > 1) { row.stop = undefined; leave(row); return false; }
      const on = stepSpring(spring, dt);
      go(spring.value);
      was = el.scrollLeft;
      if (!on) { row.stop = undefined; leave(row); }
      return on;
    });
  };

  let gliding: { el: Element; to: number; stop: () => void } | undefined;
  const halt = () => { gliding?.stop(); gliding = undefined; };
  const glide = (el: Element, way: Axis, by: (el: Element) => number) => {
    const from = gliding?.el === el && axis === way ? gliding.to : undefined;
    halt();
    axis = way;
    scroller = el;
    const row = way === 'x' ? take(el) : undefined;
    if (row) {
      // A wheel that turns smoothly sends many small steps, which add up. A whole one always goes one card on from the last.
      const far = by(el);
      if (!row.stop) row.from = row.wanted = row.to = el.scrollLeft;
      else if (Math.abs(far) >= LINE) { row.from = row.to; if ((row.to - row.wanted) * far > 0) row.wanted = row.to; }
      row.wanted = Math.max(0, Math.min(el.scrollWidth - el.clientWidth, row.wanted + far));
      settle(row, onward(restsOf(el), row.from, row.wanted));
      return;
    }
    at = read(el);
    const end = way === 'x' ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight;
    let start = at, to = Math.max(0, Math.min(end, (from ?? at) + by(el))), before = shifted(el);
    if (link.still) { at = to; put(el); return; }
    const clock = answerClock();
    clock.to(1, host);
    gliding = { el, to, stop: link.glide((dt) => {
      // A list above found its height. An end stays the end.
      const by = shifted(el) - before;
      if (by) { before += by; at += by; start += by; if (to > 0) to += by; if (gliding) gliding.to = to; }
      // Somebody else scrolled it meanwhile, like a drag of its scrollbar. Theirs goes first.
      if (Math.abs(read(el) - at) > 1) { gliding = undefined; return false; }
      const on = clock.step(dt);
      at = start + (to - start) * clock.value;
      put(el);
      if (!on) gliding = undefined;
      return on;
    }) };
  };

  const onWheel = (event: WheelEvent) => {
    if (!link.drawn || event.defaultPrevented || !event.cancelable || event.ctrlKey || event.metaKey) return;
    if ((visualViewport?.scale ?? 1) > 1.01 || !(event.target instanceof Element)) return;
    // With shift a wheel goes sideways, and not every browser says so.
    const sideways = event.shiftKey && !event.deltaX;
    const deltaX = sideways ? event.deltaY : event.deltaX, deltaY = sideways ? 0 : event.deltaY;
    if (!deltaX && !deltaY) return;
    if (!exact(event)) {
      const way: Axis = Math.abs(deltaX) > Math.abs(deltaY) ? 'x' : 'y', delta = way === 'x' ? deltaX : deltaY;
      const el = gliding && axis === way && gliding.el.contains(event.target) ? gliding.el : scrollerFor(event.target, way, delta);
      if (!el) return;
      event.preventDefault();
      if (stuck(el)) return;
      glide(el, way, () => delta * (event.deltaMode === 1 ? LINE : event.deltaMode === 2 ? el.clientHeight : 1));
      return;
    }
    // The direction holds for the whole swipe, its own glide included.
    const fresh = event.timeStamp - last >= GESTURE_GAP || !!gliding;
    halt();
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
    if (!delta || stuck(scroller)) return;
    const row = axis === 'x' ? take(scroller) : undefined;
    row?.stop?.();
    const now = read(scroller);
    if (Math.abs(now - at) > 1) at = now;
    if (fresh) most = row && stopsAtEach(row.el) ? beside(restsOf(row.el), now) : undefined;
    at += delta;
    if (most && row) at = Math.max(most[0], Math.min(most[1], at));
    put(scroller);
    if (row) { row.stop = undefined; row.wait = setTimeout(() => settle(row, nearest(restsOf(row.el), row.el.scrollLeft)), GESTURE_GAP); }
  };

  const onKey = (event: KeyboardEvent) => {
    if (!link.drawn || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || !(event.target instanceof Element) || event.target.closest(TAKES_KEYS)) return;
    const [way, by] = keyed(event) ?? [];
    if (!way || !by) return;
    // With nothing focused, the keys are for the page.
    const el = gliding && axis === way && gliding.el.contains(event.target) ? gliding.el : scrollerFor(event.target, way, Math.sign(by(event.target)));
    if (!el) return;
    event.preventDefault();
    if (!stuck(el)) glide(el, way, by);
  };
  const doc = host.ownerDocument, view = doc.defaultView;
  // Space belongs first to what plays, which listens on the window. So that is asked last of all there, as the browser's own scrolling is.
  const onDown = (event: KeyboardEvent) => { if (event.key === ' ' && view) view.addEventListener('keydown', onKey, { once: true }); else onKey(event); };
  host.addEventListener('wheel', onWheel, { passive: false });
  doc.addEventListener('keydown', onDown);
  return () => {
    halt();
    for (const row of rows.values()) leave(row);
    host.removeEventListener('wheel', onWheel);
    doc.removeEventListener('keydown', onDown);
    view?.removeEventListener('keydown', onKey);
  };
}

/**
 * Keeps a finger from moving the page, for as long as something lies over it. What scrolls by itself still does.
 * Only there while it is needed: a browser waits for whoever may stop a finger, and that would slow every other scroll.
 */
export function holdPage(host: HTMLElement) {
  const page = host.ownerDocument.scrollingElement;
  let from: { x: number; y: number } | undefined;
  const down = ({ touches: [one, two] }: TouchEvent) => { from = two ? undefined : { x: one.clientX, y: one.clientY }; };
  const move = (event: TouchEvent) => {
    const [one] = event.touches;
    if (!from || !one || !event.cancelable || !(event.target instanceof Element)) return;
    const x = from.x - one.clientX, y = from.y - one.clientY;
    if (Math.abs(y) > Math.abs(x) && scrollerFor(event.target, 'y', y) === page) event.preventDefault();
  };
  host.addEventListener('touchstart', down, { passive: true });
  host.addEventListener('touchmove', move, { passive: false });
  return () => { host.removeEventListener('touchstart', down); host.removeEventListener('touchmove', move); };
}

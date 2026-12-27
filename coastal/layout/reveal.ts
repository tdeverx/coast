import type { Link } from '../materials/linked.svelte';
import { resized } from '../materials/resized';

/** What something stands in and scrolls: what opened over the page, or the page itself. */
const scroller = (from: HTMLElement) => {
  for (let at = from.parentElement; at; at = at.parentElement) if (at.scrollHeight > at.clientHeight && /auto|scroll/.test(getComputedStyle(at).overflowY)) return at;
  return document.scrollingElement as HTMLElement;
};
/** Goes there while `grows` is still getting its size, and once more when there was no room to go to yet. Someone else who scrolls takes over. */
function along(link: Link, view: HTMLElement, side: 'scrollTop' | 'scrollLeft', to: () => number, grows: HTMLElement) {
  const began = performance.now();
  let on = false, was = 0, stop = () => {};
  const go = () => {
    on = true;
    // A row would jump to a card with every step.
    if (side === 'scrollLeft') view.style.scrollSnapType = 'none';
    stop = link.glideTo(view, to, () => { on = false; was = view[side]; if (side === 'scrollLeft') view.style.scrollSnapType = ''; }, side);
  };
  go();
  // by hand: in ms, longer than anything takes to grow
  const leave = resized(() => { if (!on && performance.now() - began < 1500 && Math.abs(view[side] - was) <= 1 && to() - view[side] > 1) go(); }, grows);
  return () => { leave(); stop(); if (side === 'scrollLeft') view.style.scrollSnapType = ''; };
}
/**
 * Goes down until the foot of something that just grew is in sight, never so far that its own top is out of it. Not up: it is where something was pressed.
 * Its `scroll-margin` says how much stays free on either side. Gives back a way to stop.
 */
export function reveal(link: Link, from: HTMLElement) {
  const page = scroller(from), first = page.scrollTop;
  return along(link, page, 'scrollTop', () => {
    const { top, bottom } = from.getBoundingClientRect(), { scrollMarginTop, scrollMarginBottom } = getComputedStyle(from);
    return Math.max(first, page.scrollTop + Math.min(bottom + (parseFloat(scrollMarginBottom) || 0) - innerHeight, top - (parseFloat(scrollMarginTop) || 0)));
  }, from);
}
/** The same in a row, for one that gets wider: as far as it takes to see all of it, and to rest with a card at the start. */
export function revealIn(link: Link, row: HTMLElement, one: HTMLElement) {
  const first = row.scrollLeft;
  return along(link, row, 'scrollLeft', () => {
    const { paddingInlineStart, paddingInlineEnd } = getComputedStyle(row), start = parseFloat(paddingInlineStart) || 0, end = parseFloat(paddingInlineEnd) || 0;
    const at = ({ offsetLeft }: HTMLElement) => offsetLeft - row.offsetLeft - start, far = at(one) + start + one.offsetWidth + end - row.clientWidth;
    if (far <= first) return first;
    return Math.min(at(one), ([...row.children] as HTMLElement[]).map(at).find((place) => place >= far) ?? far);
  }, one);
}

import { resized } from './resized';
import { placeOf } from './liquid-glass/surface-context';

/** A bar that keeps the nested gap round what stands in it. */
const BAR = '.coastal-surface[data-nest]:is([data-shape="pill"], [data-shape="round"], [data-shape="circle"])';
type Box = { x: number; y: number; width: number; height: number };

/**
 * How glass that stands in a bar follows it when the bar is lower than it was laid out for, as when it splits, merges or closes.
 * It gets smaller with the bar, in its middle and as far from its nearest end as before, so it never lies on the edge of it and that never looks bent.
 * Nothing while it fits, and nothing for what stands further down in something that grows.
 */
export function fittedIn(own: Box, bar: Box, gap: number) {
  const room = Math.max(0, bar.height - 2 * gap), top = own.y - bar.y;
  // by hand: half a px is only rounding
  if (own.height <= room + 0.5 || top > gap + 0.5 || !own.height) return undefined;
  const scale = room / own.height, less = own.width * (1 - scale) / 2, left = own.x - bar.x;
  return { scale, x: left <= bar.width - left - own.width ? -less : less, y: bar.height / 2 - top - own.height / 2 };
}

/** Keeps glass within the bar it stands in, see `fittedIn`. Gives back a way to stop. */
export function fitted(node: HTMLElement) {
  const bar = node.parentElement?.closest<HTMLElement>('.coastal-surface, [data-coast-liquid-material]'), inside = bar?.matches(BAR) ? bar.querySelector<HTMLElement>(':scope > .inside') : undefined;
  if (!bar || !inside) return undefined;
  const clear = () => { node.style.removeProperty('scale'); node.style.removeProperty('translate'); };
  const stop = resized(() => {
    // What stands in a low pill can be meant to stand closer than that. It says so with `data-near`, and is not made smaller for it.
    const style = getComputedStyle(inside), near = !!node.closest('[data-near]');
    const to = fittedIn(placeOf(node), placeOf(bar), parseFloat(near ? style.getPropertyValue('--space-tight') : style.paddingTop) || 0);
    if (!to) return clear();
    node.style.scale = to.scale.toFixed(4);
    node.style.translate = `${to.x.toFixed(2)}px ${to.y.toFixed(2)}px`;
  }, bar, node);
  return () => { stop(); clear(); };
}

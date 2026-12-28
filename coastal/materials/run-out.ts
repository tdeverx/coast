import { partsOf } from './liquid-glass/plain';
import { late, opposite, type Edge } from './materials';
import { resized } from './resized';

/** One end something runs out at. `reach` is as long as that stretch, and stands as far down as it is in from the edge. */
type End = { node: HTMLElement; reach: HTMLElement; edge: Edge; much: () => number };
const ends = new Set<End>();

/** How far the picture of a stretch goes on to all sides of where it starts, in px. by hand: further than anything in a list is long. A part shows its place in it, so while something scrolls nothing but that place changes */
const FAR = 16384;
type Box = Pick<DOMRect, Edge>;
/** Where that picture stands on a box, across and down, for a stretch that starts at `stretch`. Nothing, when the box is clear of it. */
export function placeOf(edge: Edge, stretch: Box, box: Box, scale = 1): [across: number, down: number] | undefined {
  const way = edge === 'bottom' || edge === 'right' ? -1 : 1;
  if ((box[edge] - stretch[opposite[edge]]) * way >= 0) return;
  return edge === 'top' || edge === 'bottom' ? [-FAR, (stretch[edge] - box.top) / scale - FAR] : [(stretch[edge] - box.left) / scale - FAR, -FAR];
}

const drawnOnce = new Map<string, string>();
/** The curve, and all of it or nothing on past its ends. What a part draws outside its box, like a shadow, runs out along with it. */
function layerOf(edge: Edge, much: number, last: number) {
  const key = `${edge} ${much.toFixed(3)} ${last.toFixed(1)}`, known = drawnOnce.get(key);
  if (known) return known;
  // While one comes in there is a new one with every picture. by hand: as many as are ever in use, many times over
  if (drawnOnce.size > 64) drawnOnce.clear();
  const made = `${late(edge, much, `${FAR}px`, `${last.toFixed(1)}px`)} 0 0 / ${2 * FAR}px ${2 * FAR}px no-repeat border-box no-clip`;
  drawnOnce.set(key, made);
  return made;
}

/** Where that stretch is, in the box of what runs out. */
export function stretchOf(edge: Edge, { top, right, bottom, left }: Box, from: number, last: number): Box {
  const box = { top, right, bottom, left };
  if (edge === 'top') { box.top += from; box.bottom = box.top + last; }
  else if (edge === 'left') { box.left += from; box.right = box.left + last; }
  else if (edge === 'bottom') { box.bottom -= from; box.top = box.bottom - last; }
  else { box.right -= from; box.left = box.right - last; }
  return box;
}

/** What a part wears: its mask, and where that stands. */
type Worn = { mask: string; at: string };
const worn = new Map<HTMLElement, Worn>();
function wear(part: HTMLElement, next: Worn | undefined, several = false) {
  const { style } = part, had = worn.get(part), [mask, at] = part.dataset.plain === 'blur' ? ['--plain-mask', '--plain-mask-at'] : ['mask', 'mask-position'];
  if (had?.mask !== next?.mask) {
    for (const name of ['--plain-mask', '--plain-mask-at', 'mask', 'mask-composite']) style.removeProperty(name);
    if (next) style.setProperty(mask, next.mask);
    // The glass reads one of them, and only when nothing is said about more.
    if (next && several && mask === 'mask') style.maskComposite = 'intersect';
  }
  if (next && (had?.mask !== next.mask || had.at !== next.at)) style.setProperty(at, next.at);
  if (next) worn.set(part, next); else worn.delete(part);
}

/** What stands in each, for as long as nothing comes or goes in it. */
let known = new WeakMap<HTMLElement, HTMLElement[]>();
const partsIn = (node: HTMLElement) => {
  let all = known.get(node);
  if (!all) {
    const { bodies, glass, rest } = partsOf(node);
    // What has a mask of its own keeps it, and what is in it runs out.
    const open = (part: HTMLElement): HTMLElement[] => (part.style.maskImage && !worn.has(part) ? [...part.children].flatMap((child) => (child instanceof HTMLElement ? open(child) : [])) : [part]);
    known.set(node, (all = [...bodies, ...[...glass, ...rest].flatMap(open)]));
  }
  return all;
};

/** Something came or went, so what stands where is asked anew. */
const hear = (news: MutationRecord[]) => { if (news.some(({ type, attributeName }) => type === 'childList' || attributeName === 'data-plain')) known = new WeakMap(); };

/** All of them in one go, since one may stand in the other. It asks where everything is first and writes after that, and only what is new. */
function pass() {
  hear(watch?.takeRecords() ?? []);
  const found = new Map<HTMLElement, { box: DOMRect; scale: number; layers: string[]; at: string[] }>();
  for (const { node, reach, edge, much } of ends) {
    const share = much();
    if (share <= 0) continue;
    const last = reach.offsetHeight, stretch = stretchOf(edge, node.getBoundingClientRect(), reach.offsetTop, last);
    for (const part of partsIn(node)) {
      let one = found.get(part);
      if (!one) { const box = part.getBoundingClientRect(); found.set(part, (one = { box, scale: (part.offsetWidth && box.width / part.offsetWidth) || 1, layers: [], at: [] })); }
      const { box, scale, layers, at } = one, place = box.width && box.height ? placeOf(edge, stretch, box, scale) : undefined;
      if (!place) continue;
      layers.push(layerOf(edge, share, last / scale));
      at.push(place.map((far) => `${far.toFixed(2)}px`).join(' '));
    }
  }
  for (const part of [...worn.keys()]) if (!found.get(part)?.layers.length) wear(part, undefined);
  for (const [part, { layers, at }] of found) if (layers.length) wear(part, { mask: layers.join(', '), at: at.join(', ') }, layers.length > 1);
  // What was written here is no news.
  watch?.takeRecords();
}
let watch: MutationObserver | undefined, told: Event | undefined;
/** Two that stand in each other hear the same event, and once is enough. */
const once = (event: Event) => { if (event !== told) { told = event; pass(); } };
const asks = { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class', 'data-plain'] };

/**
 * Runs out what is in a node part by part, where a mask on the whole of it would keep a plain body in it from blurring what is behind it:
 * the browser does not blur through something that is masked itself. Everything clear of the ends is left alone. Gives back a way to stop.
 */
export function runOut(node: HTMLElement, reach: HTMLElement, edge: Edge, much: () => number) {
  const end: End = { node, reach, edge, much };
  watch ??= new MutationObserver((news) => { hear(news); pass(); });
  ends.add(end);
  known.delete(node);
  watch.observe(node, asks);
  const heard = ['scroll', 'load', 'transitionend'] as const;
  for (const name of heard) node.addEventListener(name, once, { capture: true, passive: true });
  const still = resized(pass, node, reach);
  pass();
  return () => {
    ends.delete(end); still();
    for (const name of heard) node.removeEventListener(name, once, { capture: true });
    // It watches several and cannot let go of one.
    watch?.disconnect();
    for (const { node } of ends) watch?.observe(node, asks);
    pass();
  };
}

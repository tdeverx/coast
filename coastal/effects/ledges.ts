import { layers } from '../tokens/layers';
import { hides, type Cover } from './marks';
import { ramp } from '../materials/materials';
import { seenAt } from '../materials/reaches';
import { makeLedge, type Ledge, type Weather } from './weather';

/** Where the page itself is, the blurs a side stands on, which the weather falls in front of, and what stands on them, which it falls behind and never lies on. */
const names = layers.map(({ name }) => name as string);
export const PAGE = names.indexOf('content');
const BLURS = names.indexOf('blur'), SHELTERED = names.indexOf('hub');

/** What an effect has to know of itself to be told where things stand. */
export type Landing = Pick<Weather, 'now' | 'width' | 'height' | 'ledges' | 'place'>;

type Found = { node: HTMLElement; layer: number; corner: number; over: HTMLElement[]; reach?: HTMLElement; ledge?: Ledge; to?: Cover['to']; shows: boolean };
const boxOf = (node: Element) => { const { x, y, width, height } = node.getBoundingClientRect(); return { x, y, width, height }; };

/** How round a box is, as a circle that touches the corner in the same place. See tokens/corners.css. */
function cornerOf(node: HTMLElement) {
  const radius = parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0;
  // by hand: how much further a continuous corner reaches, see tokens/corners.css
  return node.hasAttribute('data-corner') && CSS.supports('corner-shape: squircle') ? radius / 1.8125 : radius;
}

/**
 * Finds what the weather lands on and what it goes behind, and keeps up with where that is. Everything with a body of its own
 * on the page, and all glass in the layers over it up to its own, but for what lies in another one: a badge on a card is part of the card.
 */
export function watchLedges(frame: Element, own: Element, weather: Landing) {
  let found: Found[] = [], stale = true, asked = -Infinity;
  const front = names.indexOf(own.closest<HTMLElement>('[data-layer]')?.dataset.layer ?? 'player');
  const news = new MutationObserver((records) => { if (records.some(({ target, addedNodes, removedNodes }) => !own.contains(target) && [...addedNodes, ...removedNodes].some((node) => !(node instanceof Element && node.matches('[data-settled]'))))) stale = true; });
  news.observe(frame, { childList: true, subtree: true });

  const look = () => {
    stale = false;
    const before = new Map(found.map((one) => [one.node, one]));
    found = [];
    for (const [layer, name] of names.entries()) {
      if (layer < PAGE || layer > front || name === 'stage') continue;
      const boxes: ReturnType<typeof boxOf>[] = [];
      // Over the page only glass counts: what stands in it can be out of sight there, or larger than the glass is now.
      const which = layer === PAGE ? '[data-body]:not([data-material=line], [data-material=none])' : '[data-coast-liquid-material]:not(.coastal-plane)';
      for (const node of frame.querySelectorAll<HTMLElement>(`[data-layer="${name}"] :is(${which}, .coastal-edge)`)) {
        const strip = node.matches('.coastal-edge');
        if (strip && layer >= SHELTERED) continue;
        const box = boxOf(node);
        if (!strip) {
          if (boxes.some((other) => box.x >= other.x - 1 && box.y >= other.y - 1 && box.x + box.width <= other.x + other.width + 1 && box.y + box.height <= other.y + other.height + 1)) continue;
          if (box.width) boxes.push(box);
        }
        const over: HTMLElement[] = [];
        for (let at: HTMLElement | null = node; at && !at.dataset.layer; at = at.parentElement) over.push(at);
        found.push({
          node, layer, over, reach: node.closest('.fade.late[data-edge=top]')?.querySelector<HTMLElement>(':scope > [data-reach]') ?? undefined, corner: strip ? 0 : cornerOf(node),
          to: strip ? (node.parentElement!.dataset.at as Cover['to']) : undefined, shows: strip && layer >= BLURS,
          ledge: strip || layer === SHELTERED ? undefined : before.get(node)?.ledge ?? makeLedge(layer, weather.now),
        });
      }
    }
    weather.ledges = new Map(found.flatMap(({ node, ledge }) => (ledge ? [[node, ledge] as const] : [])));
  };

  return {
    /** Where everything is right now. Gives back what hides the weather. */
    read(): Cover[] {
      const now = performance.now();
      // by hand: ms. Looking the page over costs, and nobody sees snow arrive this much later
      if (stale && now - asked > 250) { asked = now; look(); }
      const covers: Cover[] = [];
      for (const { node, layer, over, reach, corner, ledge, to, shows } of found) {
        const strip = to !== undefined;
        const box = seenAt(node);
        // Far off the screen, where it is says enough.
        const seen = box.width > 0 && box.y < weather.height && box.y + box.height > 0 && box.x < weather.width && box.x + box.width > 0;
        const there = seen && node.checkVisibility({ visibilityProperty: true });
        let share = there ? 1 : 0;
        // What fades does so in its own style, see `linked.svelte.ts`.
        if (share) for (const { style } of over) if (style.opacity) share *= Number(style.opacity);
        // How far it is on its way out at the top of a `Fade`.
        let out = 0;
        if (share && reach) { const { y, height } = boxOf(reach); if (height) out = 1 - (box.y - y) / height; }
        share *= 1 - ramp(out);
        // What comes in on a side looks whole before it says so: its glass is drawn while what is in it still fades in. The weather is behind it from the start.
        const whole = layer >= SHELTERED && !strip;
        if ((whole ? there : share) && layer !== PAGE) covers.push({ box, corner, layer, share: whole ? 1 : share, to, shows });
        if (!ledge) continue;
        // What lies on it stays sharp, so it is gone before that is out of focus.
        // Lifted or pressed, it is drawn larger or smaller than it is.
        const wide = node.offsetWidth, high = node.offsetHeight;
        weather.place(ledge, box, wide && high ? { width: wide, height: high } : box);
        ledge.corner = corner; ledge.share = seen ? (out > 0 ? share * (1 - ramp(2 * out)) : share) : 1;
      }
      for (const { ledge } of found) if (ledge) {
        const x = ledge.box.x + ledge.box.width / 2;
        ledge.held = covers.some((cover) => !cover.shows && (cover.to ? true : cover.layer > ledge.layer) && hides(cover, x, ledge.box.y + 1) > 0.5);
        ledge.dry = ledge.share < 0.5 || ledge.held;
      }
      return covers;
    },
    /** What lies on the page itself, and what it lies on. */
    *page() { for (const { node, layer, ledge } of found) if (ledge && layer === PAGE) yield { node, ledge }; },
    stop: () => news.disconnect(),
  };
}

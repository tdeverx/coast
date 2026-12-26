import type { Plain } from '../materials';
import { layered } from '../theme';
import type { Shape, SurfaceOptions } from './vendor';

/** Glass, blur, a clear sheet, or a body that is none of those. */
export const ANY_MATERIAL = '[data-coast-liquid-material], [data-lg-group]';
/** Draws nothing. It only says that what is in it stands above what is under it, like `Plane`. */
export const CLEAR_SHEET: SurfaceOptions = { body: false, radius: 0, bleed: 0 };

/** What the page needs to draw a body that is no glass. The rules for it are in `Material.svelte`. */
export function plainStyle(node: HTMLElement, plain: Plain | undefined) {
  const put = (name: string, value: string | undefined) => {
    if (value === undefined) node.style.removeProperty(name);
    else if (node.style.getPropertyValue(name) !== value) node.style.setProperty(name, value);
  };
  // One colour, since that is what the glass can see of it: what lies over this, like a strip of blur, draws it again from there.
  put('--plain-body', plain && layered('var(--canvas)', plain.tint, plain.opacity / 100));
  put('--plain-blur', plain?.blur ? `${plain.blur.toFixed(2)}px` : undefined);
  put('--plain-here', plain && plain.here < 1 ? plain.here.toFixed(4) : undefined);
  put('--least', plain && `${plain.least}%`);
}

/**
 * How a node comes and goes when a body in it blurs what is behind it. The browser does not blur through something that is partly see-through
 * itself, so the blur would jump in at the end. Here each part of the node is let through by itself: a body by its own share, glass as a whole, and
 * the rest by a filter, which goes over whatever opacity it has. `blurred` is what the rest is out of focus by meanwhile.
 */
export function partly(node: HTMLElement) {
  const bodies: HTMLElement[] = [], glass: HTMLElement[] = [], rest: HTMLElement[] = [];
  const sort = (part: HTMLElement) => {
    if (part.matches('canvas, [data-lg-ignore]')) return;
    if (part.dataset.plain === 'blur') { bodies.push(part); if (!part.querySelector('[data-coast-liquid-material]')) { for (const child of part.children) if (child instanceof HTMLElement) rest.push(child); return; } }
    else if (!blursBehind(part)) return void (part.matches('[data-coast-liquid-material]') || part.querySelector('[data-coast-liquid-material]') ? glass : rest).push(part);
    for (const child of part.children) if (child instanceof HTMLElement) sort(child);
  };
  sort(node);
  return {
    at(share: number, blurred = 'none') {
      // Its CSS may say that it is not there until told otherwise.
      node.style.opacity = '1';
      for (const body of bodies) body.style.setProperty('--plain-part', share.toFixed(4));
      for (const one of glass) one.style.opacity = share.toFixed(4);
      const look = share < 1 ? `${blurred === 'none' ? '' : `${blurred} `}opacity(${share.toFixed(4)})` : blurred;
      for (const one of rest) { if (one.dataset.share !== undefined) one.style.transition = 'none'; one.style.filter = look; }
    },
    clear() {
      for (const body of bodies) body.style.removeProperty('--plain-part');
      for (const one of glass) one.style.removeProperty('opacity');
      for (const one of rest) for (const name of ['filter', 'transition']) one.style.removeProperty(name);
    },
  };
}

/** Whether anything in here is a body that blurs what is behind it. */
export const blursBehind = (node: Element) => node.matches('[data-plain=blur]') || !!node.querySelector('[data-plain=blur]');

type Drawn = 'body' | 'hover' | 'pill' | 'lens';
/** Draws the shapes of a bar as boxes under its words, for a bar that is no glass. They are made once: what watches the bar for new choices must not take them for one. */
export function plainShapes(node: HTMLElement) {
  const boxes = new Map<Drawn, HTMLElement>();
  for (const name of ['body', 'hover', 'pill', 'lens'] as const) {
    const box = node.ownerDocument.createElement('span');
    box.dataset.plainShape = name;
    box.setAttribute('aria-hidden', 'true');
    boxes.set(name, box);
  }
  node.prepend(...boxes.values());
  // By a rule, not on the node itself: the glass that goes takes what it set there back a moment later.
  node.dataset.plainBar = '';
  return {
    body(plain: Plain) { const box = boxes.get('body')!; box.dataset.plain = plain.blur ? 'blur' : 'opacity'; plainStyle(box, plain); },
    draw(shapes: readonly { as: Drawn; shape: Shape }[]) {
      for (const [name, box] of boxes) {
        const shape = shapes.find(({ as }) => as === name)?.shape;
        box.style.visibility = shape ? '' : 'hidden';
        if (!shape) continue;
        const { x, y, width, height } = shape.rect;
        Object.assign(box.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
        if (name === 'body') continue;
        const [r, g, b, a] = shape.tint ?? [0, 0, 0, 0];
        box.style.background = `rgb(${r * 255} ${g * 255} ${b * 255} / ${(a * shape.alpha).toFixed(4)})`;
      }
    },
    remove() { for (const box of boxes.values()) box.remove(); delete node.dataset.plainBar; node.style.removeProperty('--least'); },
  };
}

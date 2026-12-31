import { blurring } from '../blurring';
import { rootToken, scheme } from '../../tokens/root';
import { drawnLight } from '../../tokens/materials';
import type { Light, Plain } from '../materials';
import { layered } from '../theme';
import { resolveColor } from './vendor/core/color';
import { panelAmount } from './vendor/core/material';
import { resized } from '../resized';
import type { Shape, SurfaceOptions } from './vendor';

/** Glass, blur, a clear sheet, or a body that is none of those. */
export const ANY_MATERIAL = '[data-coast-liquid-material], [data-lg-group]';
/** Draws nothing. It only says that what is in it stands above what is under it, like `Plane`. */
export const CLEAR_SHEET: SurfaceOptions = { body: false, radius: 0, bleed: 0 };

/** Light along the top and the bottom that runs out round the corners, what runs in from there, the thin dark line outside its sides, and the shadow. As the glass has them, and none of them in the way of what the glass reads. */
function lit({ shine, sheen, outline, shadow }: Light) {
  const of = (colour: string, much: number) => `color-mix(in srgb, var(${colour}) ${(much * 100).toFixed(2)}%, transparent)`, both = (rest: (down: number) => string) => [1, -1].map(rest);
  // Light is light and a shadow is dark, whichever of the two the page is.
  const day = scheme.now === 'light', [bright, dim] = day ? ['--canvas', '--ink'] : ['--ink', '--canvas'];
  // Further in by `wide` where it faces up or down, and held back by `back`, so that it runs out round the corners as the light in the glass does and there is none on the other sides.
  const inwards = (way: number, wide: number, back: number, soft: number) => `${(way * (wide + back)).toFixed(2)}px ${soft}px ${-back}px`;
  const { shine: line, sheen: glow, outline: dark, shadow: cast } = drawnLight, all = [
    ...(shine ? line.steps.flatMap(({ wide, share }) => both((way) => `inset 0 ${inwards(way, wide, wide, 0)} ${of(bright!, shine * share)}`)) : []),
    ...(sheen ? both((way) => `inset 0 ${inwards(way, glow.wide / 2, glow.back, glow.soft)} ${of(bright!, sheen)}`) : []),
    ...(outline ? both((way) => `${way * 2 * dark.wide}px 0 0 ${-dark.wide}px ${of(dim!, outline * (day ? dark.day : 1))}`) : []),
    // Its light is lost on a light page, so the line goes all the way round there.
    ...(outline && day ? [`0 0 0 ${dark.wide}px ${of(dim!, outline * dark.day)}`] : []),
    ...(shadow ? [`0 ${cast.down}px ${cast.wide}px color-mix(in srgb, var(${dim}) calc(${(shadow * 100).toFixed(2)}% * var(--plain-large, 1)), transparent)`] : []),
  ];
  return all.length ? all.join(', ') : undefined;
}

/** Whether the browser does anything to what is behind it, or only lays a colour on it. */
export const behind = ({ blur, rich }: Plain) => (blur || rich !== 1 ? 'blur' as const : 'opacity' as const);
/** Its colour with what lies on it, as one, for the page and for the glass that sees it. */
export const bodyOf = ({ colour, tint, opacity }: Plain) => layered(colour, tint, opacity / 100);
/** Words and icons on a body with a colour of its own take the ink that can be read there, and so does what stands on it. */
export function inkStyle(node: HTMLElement, ink: 'light' | 'dark' | undefined) {
  if (!ink) { if (!node.dataset.inked) return; delete node.dataset.inked; for (const name of ['--inked', '--inked-high']) node.style.removeProperty(name); return; }
  // The same ink is another colour once the page goes from dark to light.
  const of = rootToken, own = of(ink === 'dark' ? '--canvas' : '--ink');
  if (node.dataset.inked === ink && node.style.getPropertyValue('--inked') === own) return;
  node.dataset.inked = ink;
  node.style.setProperty('--inked', own);
  // Someone's own colour for what is chosen stays.
  node.style.setProperty('--inked-high', of('--highlight') === of('--ink') ? own : of('--highlight'));
}

/** Something small throws less of a shadow, as with the glass. Gives back a way to stop. */
export const sizedShadow = (node: HTMLElement) => resized(() => {
  const { small } = drawnLight.shadow, much = (small + (1 - small) * panelAmount(Math.min(node.offsetWidth, node.offsetHeight))).toFixed(3);
  if (node.style.getPropertyValue('--plain-large') !== much) node.style.setProperty('--plain-large', much);
}, node);

/** What the page needs to draw a body that is no glass. The rules for it are in `Material.svelte`. */
export function plainStyle(node: HTMLElement, plain: Plain | undefined, least = plain?.least) {
  const put = (name: string, value: string | undefined) => {
    if (value === undefined) node.style.removeProperty(name);
    else if (node.style.getPropertyValue(name) !== value) node.style.setProperty(name, value);
  };
  // One colour: what comes up over a switch or a slider the glass still reads from here, and it can read no more than that.
  put('--plain-body', plain && bodyOf(plain));
  put('--plain-behind', plain && behind(plain) === 'blur' ? [plain.blur && `blur(${plain.blur.toFixed(2)}px)`, plain.rich !== 1 && `saturate(${plain.rich})`].filter(Boolean).join(' ') : undefined);
  put('--plain-here', plain && plain.here < 1 ? plain.here.toFixed(4) : undefined);
  put('--plain-light', plain && lit(plain.light));
  put('--least', least === undefined ? undefined : `${least}%`);
}

/** What a node is made of, for whoever has to let it through part by part: each body that blurs what is behind it, glass as a whole, and the rest. */
export function partsOf(node: HTMLElement) {
  const bodies: HTMLElement[] = [], glass: HTMLElement[] = [], rest: HTMLElement[] = [];
  const sort = (part: HTMLElement) => {
    // What glass is drawn on goes by the glass itself.
    if (part.matches('canvas')) return;
    if (part.dataset.plain === 'blur') { bodies.push(part); if (!part.querySelector('[data-coast-liquid-material]')) { for (const child of part.children) if (child instanceof HTMLElement) { if (blursBehind(child)) sort(child); else rest.push(child); } return; } }
    else if (!blursBehind(part)) return void (part.matches('[data-coast-liquid-material]') || part.querySelector('[data-coast-liquid-material]') ? glass : rest).push(part);
    for (const child of part.children) if (child instanceof HTMLElement) sort(child);
  };
  sort(node);
  return { bodies, glass, rest };
}

/**
 * How a node comes and goes when a body in it blurs what is behind it. The browser does not blur through something that is partly see-through
 * itself, so the blur would jump in at the end. Here each part of the node is let through by itself: a body by its own share, glass as a whole, and
 * the rest by a filter, which goes over whatever opacity it has. `blurred` is what the rest is out of focus by meanwhile.
 */
export function partly(node: HTMLElement) {
  const { bodies, glass, rest } = partsOf(node);
  return {
    at(share: number, blurred = 'none') {
      // Its CSS may say that it is not there until told otherwise.
      node.style.opacity = '1';
      for (const body of bodies) body.style.setProperty('--plain-part', share.toFixed(4));
      for (const one of glass) one.style.opacity = share.toFixed(4);
      const look = share < 1 ? `${blurred === 'none' ? '' : `${blurred} `}opacity(${share.toFixed(4)})` : blurred;
      for (const one of rest) { if (one.dataset.share !== undefined) one.style.transition = 'none'; blurring(one, look); }
    },
    clear() {
      for (const body of bodies) body.style.removeProperty('--plain-part');
      for (const one of glass) one.style.removeProperty('opacity');
      for (const one of rest) for (const name of ['filter', 'will-change', 'transition']) one.style.removeProperty(name);
    },
  };
}

/** Whether anything in here is a body that blurs what is behind it. */
export const blursBehind = (node: Element) => node.matches('[data-plain=blur]') || !!node.querySelector('[data-plain=blur]');

/** The glass over a thumb, tinted. */
export function liftedShapes(shapes: readonly Shape[], lens: string | undefined): readonly Shape[] {
  const tint = lens ? resolveColor(lens, document.documentElement) : null;
  return tint ? shapes.map((shape) => ({ ...shape, tint })) : shapes;
}

type Drawn = 'body' | 'hover' | 'pill' | 'lens';
/** Draws the shapes of a bar as boxes under its words, for a bar that is no glass. They are made once: what watches the bar for new choices must not take them for one. */
export function plainShapes(node: HTMLElement) {
  const boxes = new Map<Drawn, HTMLElement>();
  for (const name of ['body', 'hover', 'pill', 'lens'] as const) {
    const box = node.ownerDocument.createElement('span');
    box.dataset.plainShape = name;
    box.setAttribute('aria-hidden', 'true');
    boxes.set(name, box);
    // The renderer has the whole bar for this one, see `seenAs`.
    if (name === 'body') box.dataset.lgIgnore = '';
  }
  node.prepend(...boxes.values());
  // Glass that comes up over a bar that is none is a pane of its own, above the words, or it would not see them.
  const pane = node.ownerDocument.createElement('span');
  pane.dataset.plainPane = '';
  pane.setAttribute('aria-hidden', 'true');
  node.append(pane);
  // By a rule, not on the node itself: the glass that goes takes what it set there back a moment later.
  node.dataset.plainBar = '';
  return {
    pane, whole: boxes.get('body')!,
    /** What the lens is made of, when that is no glass either. */
    lens(plain: Plain | undefined) { const box = boxes.get('lens')!; if (plain) box.dataset.plain = behind(plain); else delete box.dataset.plain; plainStyle(box, plain); },
    body(plain: Plain) { const box = boxes.get('body')!; box.dataset.plain = behind(plain); plainStyle(box, plain); },
    draw(shapes: readonly { as: Drawn | undefined; shape: Shape }[]) {
      for (const [name, box] of boxes) {
        const shape = shapes.find(({ as }) => as === name)?.shape;
        box.style.visibility = shape ? '' : 'hidden';
        if (!shape) continue;
        const { x, y, width, height } = shape.rect;
        Object.assign(box.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
        if (name === 'body') continue;
        if (name === 'lens' && box.dataset.plain) { box.style.background = 'none'; box.style.setProperty('--plain-part', shape.alpha.toFixed(4)); continue; }
        const [r, g, b, a] = shape.tint ?? [0, 0, 0, 0];
        box.style.background = `rgb(${r * 255} ${g * 255} ${b * 255} / ${(a * shape.alpha).toFixed(4)})`;
      }
    },
    remove() { for (const box of boxes.values()) box.remove(); pane.remove(); delete node.dataset.plainBar; node.style.removeProperty('--least'); },
  };
}

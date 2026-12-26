import { createSubscriber } from 'svelte/reactivity';
import type { SurfaceOptions } from './liquid-glass/vendor';
import { progressiveRamp } from './liquid-glass/vendor/render/progressive';
import { blur, clear, curve, glass, onPicture, pressed } from '../tokens/materials';
import { mixOptics } from './liquid-glass/optics-motion';
import type { OpticalTuning } from './liquid-glass/vendor/core/material';
import { onItsWay } from './liquid-glass/eased-options.svelte';
import { tintOf } from './answer.svelte';
import { heldBy, layered, theme, type Finish } from './theme';
import { leastInk, parseColour } from './readable';

/** What a surface can be made of. `fill` is a plain tint, the others bend or blur what is behind them. */
export type MaterialName = 'glass' | 'clear' | 'blur' | 'fill';
export type Edge = 'top' | 'right' | 'bottom' | 'left';
export type Corner = `${'top' | 'bottom'} ${'left' | 'right'}`;

// The direction the blur builds in: the screen's right is 0, clockwise from there.
const angles: Record<Edge, number> = { right: 0, bottom: 90, left: 180, top: 270 };

export const opposite: Record<Edge, Edge> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };

/** Where something comes from that runs out there. */
export const across = (to: Edge | Corner) => to.split(' ').map((edge) => opposite[edge as Edge]).join(' ') as Edge | Corner;

const sides: Edge[] = ['left', 'top', 'right', 'bottom'];

let plain = false, away = false, tell = () => {};
const watched = createSubscriber((update) => { tell = update; return () => { tell = () => {}; }; });
/**
 * Whether a blur grows stronger towards its edge. Off is for a device that is too much for: every blur is then one strength under a fade on the same curve, and what scrolls away only fades. The app keeps what someone chose.
 */
export const blurs = {
  get progressive() { watched(); return !plain; },
  set progressive(on: boolean) { if (plain === on) { plain = !on; tell(); } },
  /** Whether what scrolls away in a side, its `Rail` and a chat runs out in a blur. Off for now, to save work: it fades on the curve of the blur. */
  get away() { watched(); return away; },
  set away(on: boolean) { if (away !== on) { away = on; tell(); } },
};

/** Glass that is not there yet: it bends nothing, has no light and throws no shadow. What it has in common with every finish stays. */
const bare = { ...blur, progressiveBlur: undefined, progressiveCurve: undefined, minimumFrost: 0, adaptiveTintWeight: 0, adaptiveBlurWeight: 0 };
delete bare.progressiveBlur; delete bare.progressiveCurve;

/** Clear glass over a whole picture. Nothing has to be read on it, so it does not go darker over a bright one. */
const sheet: OpticalTuning = { ...clear, adaptiveTintWeight: 0 };

/** Glass on its way: it bends first and catches the light after that, so its edge comes out of the glass and is no line that is there before it. How soft that light is does not change on the way, or it would jump. */
function coming(whole: OpticalTuning, share: number): OpticalTuning {
  if (share <= 0) return bare;
  const mix = mixOptics(bare, whole, share), edges = Object.entries(mix.reflectionEdges ?? {}).map(([side, [line, light, ...rest]]) => [side, [line * share, light * share, ...rest]]);
  return { ...mix, reflectionFrost: whole.reflectionFrost, reflectionEdges: Object.fromEntries(edges), outline: (mix.outline ?? 0) * share };
}

/**
 * A finish that is no glass, as the page draws it. `blur` is in px, 0 for none. `opacity` is how much of the page colour there is and `least` how much of the ink words in it get at the least, both in percent.
 * `tint` lies on that. `here` is how much of all of it there is while it comes and goes.
 */
export type Plain = { blur: number; opacity: number; tint?: string; least: number; here: number };
/** What a piece hands to `Material`. With `plain` nothing is drawn by the renderer. */
export type Made = SurfaceOptions & { plain?: Plain };

/** Two steps of an answer on top, as for something that is on and pointed at. by hand: steps, see tokens/ink.css */
const ANSWERS = 2;
const inks = new Map<string, number>();
/** Worked out once for each finish: it is asked for by every piece. */
function inkOn(opacity: number, tint: string | undefined) {
  if (typeof document === 'undefined') return 0;
  const root = document.documentElement, style = getComputedStyle(root), ink = style.getPropertyValue('--ink').trim(), canvas = style.getPropertyValue('--canvas').trim(), key = [opacity, tint, ink, canvas].join();
  let least = inks.get(key);
  if (least === undefined) {
    const answer = tintOf(ANSWERS, root), whole = parseColour(ink), page = parseColour(canvas);
    inks.set(key, (least = whole && page ? leastInk(whole, page, opacity, [tint ? parseColour(tint) : null, answer ? parseColour(answer) : null]) : 0));
  }
  return least;
}
/** `own` is what it is made of, `next` what it is on its way to while it frosts over. Over a whole picture (`lit`) nothing has to be read until it has, so until then it only answers. */
function flat(own: Finish, next: Finish, share: number, on: number, hand: number, lit: boolean): Plain {
  const body = own.opacity + (next.opacity - own.opacity) * on, much = lit ? on : 1, held = heldBy(own);
  return { blur: own.kind === 'blur' ? own.blur * much : 0, opacity: body * much, tint: lit && typeof document !== 'undefined' ? tintOf(1 + ANSWERS * hand, document.documentElement) : held, least: inkOn(body, held), here: share };
}

/** The one place a material's name turns into what the renderer draws. `tint` lies in the glass, under its light. `share` is how much of the blur or the glass there is while it comes and goes. `words`: words stand on a picture there, see `onPicture`. `over`: how many px of it are past the edge of the screen. The curve is complete at the edge, so every blur follows all of it in sight, whatever its size. `sliver`: how many px at the edge there is some of it before the rest comes, and how much of that. `fall`: how long the `falloff` is, as a part of how deep the blur is. `frosts`: how far clear glass is on its way to `glass`. `gives`: how far it is held down, see `pressed`. `lit`: clear glass leaves something bright as bright as it is. */
export function drawn(material: Exclude<MaterialName, 'fill'>, edge: Edge = 'bottom', falloff?: Edge, tint?: string, share = 1, { words = false, over = 0, sliver, fall = 1, frosts = 0, gives = 0, lit = false }: { words?: boolean; over?: number; sliver?: readonly [deep: number, much: number]; fall?: number; frosts?: number; gives?: number; lit?: boolean } = {}): Made {
  const most = words ? onPicture.blur : blur.progressiveBlur!;
  // As in the lab, every finish starts from the sharp glass and the settings do the rest.
  if (material !== 'blur') {
    // Someone may have made it of something else, see `theme`. Untouched, none of this does anything.
    const own = material === 'clear' ? theme.primary : theme.secondary, held = own.kind === 'glass' ? heldBy(own) : undefined;
    if (own.kind !== 'glass') return { material: 'clear', optics: material === 'clear' ? clear : glass, tint: material === 'glass' ? tint : undefined, plain: flat(own, theme.secondary, Math.min(1, Math.max(0, share)), Math.min(1, Math.max(0, frosts)), Math.min(1, Math.max(0, gives)), lit) };
    if (held) tint = layered(held, material === 'glass' ? tint : undefined, Math.min(1, Math.max(0, share)));
    const on = Math.min(1, Math.max(0, frosts)), hand = Math.min(1, Math.max(0, gives)), through = lit ? sheet : clear, still = material === 'glass' || on === 1 ? glass : on ? mixOptics(through, glass, on) : through;
    const whole = hand ? mixOptics(still, { ...still, ...pressed }, hand) : still;
    if (share < 1 || hand || (on && on < 1)) return onItsWay({ material: 'clear', optics: share < 1 ? coming(whole, share) : whole, tint: material === 'glass' || held ? tint : undefined }, glass);
    if (material === 'clear') return { material: 'clear', optics: whole, ...(held && { tint }) };
  }
  if (material === 'glass') return { material: 'clear', optics: glass, tint };
  return { material: 'clear', smoothing: 0, specular: false, adaptive: false, optics: { ...blur, progressiveBlur: sliver ? most : most * share, progressiveOver: over, ...(sliver && { progressiveSliver: [...sliver, share] as const }), progressiveAngle: angles[edge], ...(!blurs.progressive && { progressivePlain: true }), ...(falloff && { progressiveFalloff: sides.map((side) => (side === falloff ? fall : 0)) as [number, number, number, number] }) } };
}

// Sixteen is the most the glass can read out of a mask.
const stops = Array.from({ length: 16 }, (_, i) => ({ at: i / 15, amount: progressiveRamp(i / 15, curve) }));

/** A colour that builds towards an edge, or a corner, on the same curve as the blur. `much`: how far along that is, 0 is the colour all over. `most`: how much of it there is where it is strongest, as a token. */
export const fade = (edge: Edge | Corner, colour: string, much = 1, most?: `--${string}`) =>
  `linear-gradient(to ${edge}, ${stops.map(({ at, amount }) => `color-mix(in srgb, ${colour} ${most ? `calc(${((1 - much) * 100).toFixed(2)}% + ${(much * amount).toFixed(4)} * var(${most}))` : `${((1 - much * (1 - amount)) * 100).toFixed(2)}%`}, transparent) ${at * 100}%`).join(', ')})`;

/** All of it at first and nothing at the edge, over one stretch: `--from` says where that begins, `--last` how long it is. `much`: how much of it is taken away. One gradient, since the glass reads no more than that. */
export const late = (edge: Edge, much = 1) =>
  `linear-gradient(to ${opposite[edge]}, ${stops.map(({ at, amount }) => `color-mix(in srgb, var(--canvas) ${((1 - much * (1 - amount)) * 100).toFixed(2)}%, transparent) calc(var(--from) + ${at.toFixed(4)} * var(--last))`).join(', ')})`;

/** Whether what scrolls away runs out in a blur. Otherwise it fades, on the curve of the blur. */
export const runsOutBlurred = () => blurs.away && blurs.progressive;

/** The same curve as a number: how much of it there is at a place between 0 and 1. */
export const ramp = (at: number) => progressiveRamp(Math.min(1, Math.max(0, at)), curve);

export { onPicture };
/** The page colour, as much of it at each place as the pairs say. For what lies over a picture, see `onPicture`. */
export const letting = (way: 'to top' | 'to right', pairs: readonly (readonly [at: number, amount: number])[]) =>
  `linear-gradient(${way}, ${pairs.map(([at, amount]) => `color-mix(in srgb, var(--canvas) ${(amount * 100).toFixed(2)}%, transparent) ${(at * 100).toFixed(2)}%`).join(', ')})`;

/** A colour that is all there in the middle and runs out to both sides, on that same curve. */
export const middle = (colour: string) =>
  `linear-gradient(to right, ${[...stops.map(({ at, amount }) => ({ at: at / 2, amount })), ...stops.toReversed().map(({ at, amount }) => ({ at: 1 - at / 2, amount }))].map(({ at, amount }) => `color-mix(in srgb, ${colour} ${(amount * 100).toFixed(2)}%, transparent) ${(at * 100).toFixed(2)}%`).join(', ')})`;

/** A light up where the sun would be, that runs out all round on that same curve. */
export const glow = (colour: string) =>
  `radial-gradient(90% 105% at 24% 20%, ${stops.map(({ at, amount }) => `color-mix(in srgb, ${colour} ${((1 - amount) * 100).toFixed(2)}%, transparent) ${at * 100}%`).join(', ')})`;

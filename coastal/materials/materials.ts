import { createSubscriber } from 'svelte/reactivity';
import type { SurfaceOptions } from './liquid-glass/vendor';
import { progressiveRamp } from './liquid-glass/vendor/render/progressive';
import { blur, byDay, clear as clearAtNight, curve, drawnLight, extras, glass as glassAtNight, onPicture, pressed } from '../tokens/materials';
import { mixOptics } from './liquid-glass/optics-motion';
import type { OpticalTuning } from './liquid-glass/vendor/core/material';
import { onItsWay } from './liquid-glass/eased-options.svelte';
import { tintOf } from './answer.svelte';
import { colourOf, doing, heldBy, layered, theme, type Finish, type Theme } from './theme';
import { rootToken, scheme } from '../tokens/root';
import { inkFor, leastInk, parseColour, worstFor } from './readable';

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

let plain = false, none = true, away = false, tell = () => {};
const watched = createSubscriber((update) => { tell = update; return () => { tell = () => {}; }; });
/**
 * Whether a blur grows stronger towards its edge. Off is for a device that is too much for: every blur is then one strength under a fade on the same curve, drawn by the browser (`Soft`), and what scrolls away only fades. The app keeps what someone chose.
 */
export const blurs = {
  get progressive() { watched(); return !plain; },
  set progressive(on: boolean) { if (plain === on) { plain = !on; tell(); } },
  /** No blur at all, and how the kit starts: what a blur would soften goes dark instead, on the same curve, and the glass has nothing to do for it. What scrolls away only fades. */
  get none() { watched(); return none; },
  set none(on: boolean) { if (none !== on) { none = on; tell(); } },
  /** Whether what scrolls away in a side, its `Rail` and a chat runs out in a blur. Off for now, to save work: it fades on the curve of the blur. */
  get away() { watched(); return away; },
  set away(on: boolean) { if (away !== on) { away = on; tell(); } },
};

/** Glass that is not there yet: it bends nothing, has no light and throws no shadow. What it has in common with every finish stays. */
const bare = { ...blur, progressiveBlur: undefined, progressiveCurve: undefined, minimumFrost: 0, adaptiveTintWeight: 0, adaptiveBlurWeight: 0 };
delete bare.progressiveBlur; delete bare.progressiveCurve;

/** Clear glass over a whole picture. Nothing has to be read on it, so it does not go darker over a bright one. */
const sheet: OpticalTuning = { ...clearAtNight, adaptiveTintWeight: 0 };
/** The two finishes as the page is now, light or dark. */
const finishes = () => (scheme.now === 'light' ? byDay : { glass: glassAtNight, clear: clearAtNight });

/** Glass on its way: it bends first and catches the light after that, so its edge comes out of the glass and is no line that is there before it. How soft that light is does not change on the way, or it would jump. */
function coming(whole: OpticalTuning, share: number): OpticalTuning {
  if (share <= 0) return bare;
  const mix = mixOptics(bare, whole, share), edges = Object.entries(mix.reflectionEdges ?? {}).map(([side, [line, light, ...rest]]) => [side, [line * share, light * share, ...rest]]);
  return { ...mix, reflectionFrost: whole.reflectionFrost, reflectionEdges: Object.fromEntries(edges), outline: (mix.outline ?? 0) * share };
}

/**
 * A finish that is no glass, as the page draws it. `blur` is in px, 0 for none. `opacity` is how much of `colour` there is and `least` how much of the ink words in it get at the least, both in percent.
 * `tint` lies on that. `here` is how much of all of it there is while it comes and goes. `rich` is how much of the colours behind it there is, 1 for as they are.
 */
export type Plain = { blur: number; rich: number; colour: string; opacity: number; tint?: string; least: number; here: number; light: Light };
/** The light on it and its shadow, as the glass it stands in for has them. All from 0 to 1. */
export type Light = { shine: number; sheen: number; outline: number; shadow: number };
/** What a piece hands to `Material`. With `plain` nothing is drawn by the renderer. `ink` is which of the two can be read on its colour, when that much is sure. `least` is as in `Plain`, for one the renderer draws. */
export type Made = SurfaceOptions & { plain?: Plain; ink?: 'light' | 'dark'; least?: number };
/** The same for what comes up under a hand. `lens` is the tint of the glass itself. */
export type Lifted = Pick<Made, 'material' | 'optics' | 'plain' | 'adaptive'> & { lens?: string };

/** A finish with as much of an edge, a light in it and a shadow as someone wants. Untouched it is the finish itself. */
function dressed(still: OpticalTuning, { border, gradient, shadow }: Finish): OpticalTuning {
  if ([border, gradient, shadow].every((much) => much === extras.start)) return still;
  const of = (much: number) => much / extras.start;
  return { ...still, shine: (still.shine ?? 1) * of(border), outline: (still.outline ?? drawnLight.outline.much) * of(border), sheen: (still.sheen ?? 1) * of(gradient), shadow: (still.shadow ?? 1) * of(shadow) };
}
/** That same light, for the page to draw. */
function lightOf(still: OpticalTuning, own: Finish): Light {
  const { shine = 1, sheen = 1, outline = drawnLight.outline.much, shadow = 1 } = dressed(still, own);
  // The glass takes no more than twice of either.
  return { shine: Math.min(2, shine) * drawnLight.shine.much, sheen: Math.min(2, sheen) * drawnLight.sheen.much, outline: Math.min(1, outline), shadow: shadow * drawnLight.shadow.much };
}
/** A body the page draws, as the glass above it has to see it: nothing in it bends, and it has the same blur, colour, light and shadow. `share` is how much of it there is now. */
export const seen = ({ blur: soft, rich, light }: Plain, cover: OpticalTuning['cover'], share: () => number): SurfaceOptions => ({
  material: 'clear', body: true, adaptive: false, specular: false, unshown: share,
  optics: {
    ...bare, cover, frost: soft, saturation: rich, blurBlend: 0, lightAngle: 0, shadowBlur: drawnLight.shadow.wide, shadowY: drawnLight.shadow.down,
    shine: light.shine / drawnLight.shine.much, sheen: light.sheen / drawnLight.sheen.much, outline: light.outline, shadow: light.shadow / drawnLight.shadow.much,
  },
});

/** Two steps of an answer on top, as for something that is on and pointed at. by hand: steps, see tokens/ink.css */
const ANSWERS = 2;
type Inks = { ink?: 'light' | 'dark'; least: number };
const inks = new Map<string, Inks>();
/** Which ink words on so much of a colour have, and how much of it at the least. Worked out once for each finish: it is asked for by every piece. */
function inkOn(opacity: number, colour: string): Inks {
  if (typeof document === 'undefined') return { least: 0 };
  const root = document.documentElement, ink = rootToken('--ink'), canvas = rootToken('--canvas'), key = [opacity, colour, ink, canvas].join();
  let known = inks.get(key);
  if (!known) {
    const whole = parseColour(ink), page = parseColour(canvas), body = parseColour(colour), as = whole && page && body ? inkFor(whole, page, body, opacity) : undefined, own = as === 'dark' ? page : whole, answer = tintOf(ANSWERS, root, as === 'dark' ? canvas : undefined);
    inks.set(key, (known = { ink: as, least: own && body ? leastInk(own, body, opacity, [answer ? parseColour(answer) : null], worstFor(own)) : 0 }));
  }
  return known;
}
/** `own` is what it is made of, `next` what it is on its way to while it frosts over. Over a whole picture (`lit`) nothing has to be read until it has, so until then it only answers. */
function flat(still: OpticalTuning, own: Finish, next: Finish, share: number, on: number, hand: number, lit: boolean, rich = 1): Pick<Made, 'plain' | 'ink'> {
  const here = typeof document !== 'undefined', body = own.opacity + (next.opacity - own.opacity) * on, much = lit ? on : 1, from = here ? colourOf(own.tint) : '', to = here ? colourOf(next.tint) : '';
  const colour = on === 1 || from === to ? to : on ? `color-mix(in srgb, ${to} ${(on * 100).toFixed(1)}%, ${from})` : from, { ink, least } = inkOn(body, on === 1 ? to : from);
  return { ink: much === 1 ? ink : undefined, plain: { blur: own.blur * much, rich, colour, opacity: body * much, tint: lit && here ? tintOf(1 + ANSWERS * hand, document.documentElement) : undefined, least, here: share, light: lightOf(still, own) } };
}
/** The ink on glass that holds a tint. Without one the glass sees to that itself, but on a light page it is as light as that over anything, so its words stay dark. */
const inkIn = (own: Finish) => { const { ink } = own.amount && typeof document !== 'undefined' ? inkOn(own.amount, colourOf(own.tint)) : { ink: undefined }; return ink ? { ink, adaptive: false } : scheme.now === 'light' ? { adaptive: false } : undefined; };

/** Glass without what someone turned off. With all of it on it is the finish itself. */
const less = (still: OpticalTuning, bends: boolean, rich: boolean): OpticalTuning => (bends && rich ? still : { ...still, ...(!bends && { bend: 0, dispersion: 0 }), ...(!rich && { saturation: 1 }) });
const bodies = new Map<string, OpticalTuning>();
/** A body that is no glass, as the glass draws it: its own blur, colour, light and shadow, and what someone turned on. The same one for the same finish, or it would ease from itself into itself. */
function body(still: OpticalTuning, own: Finish, bends: boolean, rich: boolean): OpticalTuning {
  const colour = typeof document === 'undefined' ? null : parseColour(colourOf(own.tint)), key = [scheme.now, still.shadow, colour, bends, rich, ...Object.values(own)].join();
  let made = bodies.get(key);
  if (!made) bodies.set(key, (made = {
    ...less(dressed(still, own), bends, rich), cover: colour ? [colour[0], colour[1], colour[2], own.opacity / 100] : undefined, minimumFrost: own.blur, blurBlend: 0,
    blackLift: 0, contrast: 1, highlightRolloff: 0, adaptiveTintWeight: 0, adaptiveBlurWeight: 0, shadow: own.shadow / extras.start, shadowBlur: drawnLight.shadow.wide, shadowY: drawnLight.shadow.down,
  }));
  return made;
}
/** Whether words on a body that is no glass turn with what is behind them. Not by day, and not where its own colour already says which ink can be read. */
const turns = (own: Finish) => scheme.now !== 'light' && typeof document !== 'undefined' && !inkOn(own.opacity, colourOf(own.tint)).ink;
/** The ink on a finish, whichever it is, and whether it turns. */
function wordsOn(own: Finish, turn: boolean): Pick<Made, 'ink' | 'least' | 'adaptive' | 'keepsTone'> | undefined {
  if (own.kind === 'glass') return inkIn(own) ?? (turn ? undefined : { keepsTone: true });
  const { ink, least } = typeof document === 'undefined' ? { ink: undefined, least: undefined } : inkOn(own.opacity, colourOf(own.tint));
  return { ink, least, ...(!(turn && turns(own)) && { adaptive: false }) };
}

/** The one place a material's name turns into what the renderer draws. `tint` lies in the glass, under its light. `share` is how much of the blur or the glass there is while it comes and goes. `words`: words stand on a picture there, see `onPicture`. `over`: how many px of it are past the edge of the screen. The curve is complete at the edge, so every blur follows all of it in sight, whatever its size. `sliver`: how many px at the edge there is some of it before the rest comes, and how much of that. `fall`: how long the `falloff` is, as a part of how deep the blur is. `frosts`: how far clear glass is on its way to `glass`. `gives`: how far it is held down, see `pressed`. `lit`: clear glass leaves something bright as bright as it is. `grouped`: it is shared by a group, whose members can flow into each other. `of`: what the materials are made of there, see `useTheme`. */
export function drawn(material: Exclude<MaterialName, 'fill'>, edge: Edge = 'bottom', falloff?: Edge, tint?: string, share = 1, { words = false, over = 0, sliver, fall = 1, frosts = 0, gives = 0, lit = false, grouped = false, of = theme }: { words?: boolean; over?: number; sliver?: readonly [deep: number, much: number]; fall?: number; frosts?: number; gives?: number; lit?: boolean; grouped?: boolean; of?: Theme } = {}): Made {
  const most = words ? onPicture.blur : blur.progressiveBlur!;
  const { glass, clear } = finishes();
  // As in the lab, every finish starts from the sharp glass and the settings do the rest.
  if (material !== 'blur') {
    // Someone may have made it of something else, see `theme`. Untouched, none of this does anything.
    const own = material === 'clear' ? of.primary : of.secondary, held = own.kind === 'glass' ? heldBy(own) : undefined, does = doing(own, of), bends = lit ? does.cards : does.bends;
    const much = Math.min(1, Math.max(0, share)), on = Math.min(1, Math.max(0, frosts)), hand = Math.min(1, Math.max(0, gives)), base = material === 'clear' ? clear : glass;
    // The page draws what is plain for as long as nothing asks for more than it can do.
    if (own.kind !== 'glass' && !bends && (lit || (!(does.words && turns(own)) && !(grouped && does.flows)))) return { material: 'clear', optics: base, tint: material === 'glass' ? tint : undefined, ...flat(base, own, of.secondary, much, on, hand, lit, does.colours ? base.saturation : 1) };
    if (held) tint = layered(held, material === 'glass' ? tint : undefined, much);
    const made = (still: OpticalTuning, own: Finish) => (own.kind === 'glass' ? less(dressed(still, own), bends, does.colours) : body(still, own, bends, does.colours));
    // What is plain keeps its own blur and light as it frosts over, and takes the colour of the other.
    const full = own.kind === 'glass' || of.secondary.kind === 'glass' ? made(glass, of.secondary) : made(base, material === 'clear' ? { ...own, tint: of.secondary.tint, opacity: of.secondary.opacity } : own);
    // Over a whole picture there is nothing of a body until it frosts over.
    const through = lit ? less(dressed(sheet, own), bends, does.colours) : made(clear, own), still = material === 'glass' || on === 1 ? full : on ? mixOptics(through, full, on) : through;
    const whole = hand ? mixOptics(still, { ...still, ...pressed, ...(!bends && { bend: 0, dispersion: 0 }) }, hand) : still;
    const said = wordsOn(on === 1 ? of.secondary : own, does.words), deep = material === 'glass' || held ? tint : undefined;
    if (share < 1 || hand || (on && on < 1)) return onItsWay({ material: 'clear', ...said, optics: share < 1 ? coming(whole, share) : whole, tint: deep }, full);
    return { material: 'clear', optics: whole, ...((material === 'glass' || held) && { tint: deep }), ...said };
  }
  return { material: 'clear', smoothing: 0, specular: false, adaptive: false, optics: { ...blur, progressiveBlur: sliver ? most : most * share, progressiveOver: over, ...(sliver && { progressiveSliver: [...sliver, share] as const }), progressiveAngle: angles[edge], ...(falloff && { progressiveFalloff: sides.map((side) => (side === falloff ? fall : 0)) as [number, number, number, number] }) } };
}

/** Whether the page itself blurs behind anything made of these. */
export const blursOnPage = (of: Theme) => (['primary', 'secondary', 'controls'] as const).some((slot) => of[slot].kind === 'plain' && (of[slot].blur > 0 || (slot === 'secondary' && !!of.does?.colours)));

/** What comes up under a hand in a segment, a switch or a slider, see `theme.controls`. */
export function lifted(of: Theme = theme): Lifted {
  const own = of.controls, held = heldBy(own), { clear } = finishes();
  if (own.kind === 'glass') return { material: 'clear', optics: dressed(clear, own), lens: held, ...(scheme.now === 'light' && { adaptive: false }) };
  return { material: 'clear', optics: clear, plain: flat(clear, own, own, 1, 0, 0, false).plain };
}

// Sixteen is the most the glass can read out of a mask.
const stops = Array.from({ length: 16 }, (_, i) => ({ at: i / 15, amount: progressiveRamp(i / 15, curve) }));

/** A colour that builds towards an edge, or a corner, on the same curve as the blur. `much`: how far along that is, 0 is the colour all over. `most`: how much of it there is where it is strongest, as a token. */
export const fade = (edge: Edge | Corner, colour: string, much = 1, most?: `--${string}`) =>
  `linear-gradient(to ${edge}, ${stops.map(({ at, amount }) => `color-mix(in srgb, ${colour} ${most ? `calc(${((1 - much) * 100).toFixed(2)}% + ${(much * amount).toFixed(4)} * var(${most}))` : `${((1 - much * (1 - amount)) * 100).toFixed(2)}%`}, transparent) ${at * 100}%`).join(', ')})`;

/** All of it at first and nothing at the edge, over one stretch: `--from` says where that begins, `--last` how long it is. `much`: how much of it is taken away. `from` and `last` say the two for what has no such names. One gradient, since the glass reads no more than that. */
export const late = (edge: Edge, much = 1, from = 'var(--from)', last = 'var(--last)') =>
  `linear-gradient(to ${opposite[edge]}, ${stops.map(({ at, amount }) => `color-mix(in srgb, var(--canvas) ${((1 - much * (1 - amount)) * 100).toFixed(2)}%, transparent) calc(${from} + ${at.toFixed(4)} * ${last})`).join(', ')})`;

/** Whether what scrolls away runs out in a blur. Otherwise it fades, on the curve of the blur. */
export const runsOutBlurred = () => blurs.away && blurs.progressive && !blurs.none;

/** The same curve as a number: how much of it there is at a place between 0 and 1. */
export const ramp = (at: number) => progressiveRamp(Math.min(1, Math.max(0, at)), curve);

export { onPicture };
/** The page colour, as much of it at each place as the pairs say. For what lies over a picture, see `onPicture`. */
export const letting = (way: 'to top' | 'to right' | 'to bottom' | 'to left', pairs: readonly (readonly [at: number, amount: number])[]) =>
  `linear-gradient(${way}, ${pairs.map(([at, amount]) => `color-mix(in srgb, var(--canvas) ${(amount * 100).toFixed(2)}%, transparent) ${(at * 100).toFixed(2)}%`).join(', ')})`;

/** A colour that is all there in the middle and runs out to both sides, on that same curve. */
export const middle = (colour: string) =>
  `linear-gradient(to right, ${[...stops.map(({ at, amount }) => ({ at: at / 2, amount })), ...stops.toReversed().map(({ at, amount }) => ({ at: 1 - at / 2, amount }))].map(({ at, amount }) => `color-mix(in srgb, ${colour} ${(amount * 100).toFixed(2)}%, transparent) ${(at * 100).toFixed(2)}%`).join(', ')})`;

/** A light up where the sun would be, that runs out all round on that same curve. */
export const glow = (colour: string) =>
  `radial-gradient(90% 105% at 24% 20%, ${stops.map(({ at, amount }) => `color-mix(in srgb, ${colour} ${((1 - amount) * 100).toFixed(2)}%, transparent) ${at * 100}%`).join(', ')})`;

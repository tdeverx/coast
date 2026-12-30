import { getContext, setContext } from 'svelte';
import { createSubscriber } from 'svelte/reactivity';
import { rootToken } from '../tokens/root';
import { extras, plain, tinting } from '../tokens/materials';
import { tints } from '../tokens/tints';
import { over, parseColour, type Colour } from './readable';
import { cssRgba } from './liquid-glass/vendor/core/color';

/** What one of the finishes is made of. `plain` is no glass: a colour let through, with what is behind it blurred. */
export type Finish = {
  kind: 'glass' | 'plain';
  /** Its colour, whatever it is made of. */
  tint: Tint;
  /** For glass: how much of that colour there is in it, in percent. */
  amount: number;
  /** For `plain`: how far what is behind it is blurred, in px. With none the browser has nothing to blur. */
  blur: number;
  /** For `plain`: how much of that colour there is, in percent. With none only what is behind it is blurred. */
  opacity: number;
  /** The line of light round its edge, the light that runs in from there, and its shadow, in percent of what the glass has by itself. */
  border: number;
  gradient: number;
  shadow: number;
};
export type Slot = 'primary' | 'secondary' | 'controls';
/** All three together. */
export type Theme = Record<Slot, Finish>;
/** One of the colours in tokens/tints.ts. */
export type Tint = keyof typeof tints;

export const untouched: Finish = { kind: 'glass', tint: 'dark', amount: tinting.start, blur: plain.blur.start, opacity: plain.opacity.start, border: extras.start, gradient: extras.start, shadow: extras.start };

const kept: Theme = { primary: untouched, secondary: untouched, controls: untouched };
let tell = () => {};
const watched = createSubscriber((update) => { tell = update; return () => { tell = () => {}; }; });
const same = (a: Finish, b: Finish) => (Object.keys(untouched) as (keyof Finish)[]).every((part) => a[part] === b[part]);
const put = (slot: Slot, next: Finish) => { if (!same(kept[slot], next)) { kept[slot] = { ...next }; tell(); } };

/**
 * What everything in the kit is made of, at once: `primary` is what a piece calls `clear`, `secondary` what it calls `glass`, and `controls` what comes up under a hand in a segment, a switch or a slider.
 * The app keeps what someone chose, as with `blurs`. Untouched, all are the glass set in tokens/materials.ts.
 */
export const theme = {
  get primary() { watched(); return kept.primary; },
  set primary(next: Finish) { put('primary', next); },
  get secondary() { watched(); return kept.secondary; },
  set secondary(next: Finish) { put('secondary', next); },
  get controls() { watched(); return kept.controls; },
  set controls(next: Finish) { put('controls', next); },
};

const HERE = Symbol('theme');
/** What the materials are made of where a piece stands: `theme`, or what a `Themed` round it says. Call it while the piece is being made. */
export const useTheme = (): (() => Theme) => getContext<(() => Theme) | undefined>(HERE) ?? (() => theme);
export const provideTheme = (here: () => Theme) => setContext(HERE, here);

/** The two that change places from night to day. */
const turned = ({ tint, ...rest }: Finish): Finish => ({ ...rest, tint: tint === 'dark' ? 'light' : tint === 'light' ? 'dark' : tint });
/** By day: what is plain in the colours it has at night, for a piece that stands on a picture. Glass reads the picture itself and stays. */
export const asAtNight = (of: Theme): Theme => { const own = (finish: Finish) => (finish.kind === 'plain' ? turned(finish) : finish); return { primary: own(of.primary), secondary: own(of.secondary), controls: own(of.controls) }; };

/** The colour of a tint, as one the glass and a picture can read. */
export const colourOf = (tint: Tint) => { const colour = tints[tint]; return colour.startsWith('--') ? rootToken(colour) : colour; };
/** A small picture of a tint, for a list to pick one from. */
export function swatchOf(tint: Tint) {
  if (typeof document === 'undefined') return undefined;
  const picture = document.createElement('canvas'), pen = picture.getContext('2d');
  picture.width = picture.height = 1;
  if (!pen) return undefined;
  pen.fillStyle = colourOf(tint);
  pen.fillRect(0, 0, 1, 1);
  return picture.toDataURL();
}

/** The tint glass holds by itself, in colours of its own, so the glass and the page read the same. */
export const heldBy = ({ tint, amount }: Finish) => (amount && typeof document !== 'undefined' ? `color-mix(in srgb, ${colourOf(tint)} ${amount}%, transparent)` : undefined);

/** One tint over another, as one. The glass takes no more than that. `share` is how much of the lower one there is. */
export function layered(under: string | undefined, upper: string | undefined, share = 1) {
  const low = under ? parseColour(under) : null;
  if (!low) return upper;
  const lower: Colour = [low[0], low[1], low[2], low[3] * share], high = upper ? parseColour(upper) : null;
  return cssRgba([...(high ? over(high, lower) : lower)]);
}

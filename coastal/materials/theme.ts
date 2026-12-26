import { createSubscriber } from 'svelte/reactivity';
import { plain } from '../tokens/materials';
import { tints } from '../tokens/tints';
import { over, parseColour, type Colour } from './readable';
import { cssRgba } from './liquid-glass/vendor/core/color';
import { TINTED, tintOf } from './answer.svelte';

/** What one of the two finishes is made of. `plain` is no glass: the page colour let through, with what is behind it blurred. */
export type Finish = {
  kind: 'glass' | 'plain';
  /** Everything made of it holds a tint, whatever it is made of. */
  tinted: boolean;
  /** With what. */
  tint: Tint;
  /** For `plain`: how far what is behind it is blurred, in px. With none the browser has nothing to blur. */
  blur: number;
  /** For `plain`: how much of the page colour there is, in percent. */
  opacity: number;
};
export type Slot = 'primary' | 'secondary';
/** One of the colours in tokens/tints.ts. */
export type Tint = keyof typeof tints;

export const untouched: Finish = { kind: 'glass', tinted: false, tint: 'light', blur: plain.blur.start, opacity: plain.opacity.start };

const kept: Record<Slot, Finish> = { primary: untouched, secondary: untouched };
let tell = () => {};
const watched = createSubscriber((update) => { tell = update; return () => { tell = () => {}; }; });
const same = (a: Finish, b: Finish) => a.kind === b.kind && a.tinted === b.tinted && a.tint === b.tint && a.blur === b.blur && a.opacity === b.opacity;
const put = (slot: Slot, next: Finish) => { if (!same(kept[slot], next)) { kept[slot] = { ...next }; tell(); } };

/**
 * What the two finishes are made of, for everything in the kit at once: `primary` is what a piece calls `clear`, `secondary` what it calls `glass`.
 * The app keeps what someone chose, as with `blurs`. Untouched, both are the glass set in tokens/materials.ts.
 */
export const theme = {
  get primary() { watched(); return kept.primary; },
  set primary(next: Finish) { put('primary', next); },
  get secondary() { watched(); return kept.secondary; },
  set secondary(next: Finish) { put('secondary', next); },
};

/** The colour of a tint, as one the glass and a picture can read. */
const colourOf = (tint: Tint) => { const colour = tints[tint]; return colour.startsWith('--') ? getComputedStyle(document.documentElement).getPropertyValue(colour).trim() : colour; };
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

/** The tint a finish holds by itself, in colours of its own, so the glass and the page read the same. */
export const heldBy = ({ tinted, tint }: Finish) => (tinted && typeof document !== 'undefined' ? tintOf(TINTED, document.documentElement, colourOf(tint)) : undefined);

/** One tint over another, as one. The glass takes no more than that. `share` is how much of the lower one there is. */
export function layered(under: string | undefined, upper: string | undefined, share = 1) {
  const low = under ? parseColour(under) : null;
  if (!low) return upper;
  const lower: Colour = [low[0], low[1], low[2], low[3] * share], high = upper ? parseColour(upper) : null;
  return cssRgba([...(high ? over(high, lower) : lower)]);
}

import { createSubscriber } from 'svelte/reactivity';
import { plain } from '../tokens/materials';
import { over, parseColour, type Colour } from './readable';
import { cssRgba } from './liquid-glass/vendor/core/color';
import { TINTED, tintOf } from './answer.svelte';

/** What one of the two finishes is made of. `blur` and `opacity` are no glass: the page colour let through, the first with what is behind it blurred. */
export type Finish = {
  kind: 'glass' | 'blur' | 'opacity';
  /** Everything made of it holds a tint, whatever it is made of. */
  tinted: boolean;
  /** For `blur`: how far, in px. */
  blur: number;
  /** For both that are no glass: how much of the page colour there is, in percent. */
  opacity: number;
};
export type Slot = 'primary' | 'secondary';
/** What a tint is: some of the ink, more of the page colour, or the accent. */
export type Tint = 'light' | 'dark' | 'colour';

export const untouched: Finish = { kind: 'glass', tinted: false, blur: plain.blur.start, opacity: plain.opacity.start };

const kept: Record<Slot, Finish> = { primary: untouched, secondary: untouched };
let tint: Tint = 'light', tell = () => {};
const watched = createSubscriber((update) => { tell = update; return () => { tell = () => {}; }; });
const same = (a: Finish, b: Finish) => a.kind === b.kind && a.tinted === b.tinted && a.blur === b.blur && a.opacity === b.opacity;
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
  get tint() { watched(); return tint; },
  set tint(next: Tint) { if (tint !== next) { tint = next; tell(); } },
};

/** The least of the page colour a finish may have, in percent, for its slider. A light tint makes it brighter, so then there has to be more. */
export const leastOpacity = ({ tinted }: Pick<Finish, 'tinted'>) => { watched(); return tinted && tint !== 'dark' ? plain.opacity.tinted : plain.opacity.least; };

/** The tint a finish holds by itself, in colours of its own, so the glass and the page read the same. */
export function heldBy({ tinted }: Finish) {
  watched();
  if (!tinted || typeof document === 'undefined') return undefined;
  const root = document.documentElement, style = getComputedStyle(root), colour = tint === 'light' ? undefined : style.getPropertyValue(tint === 'dark' ? '--canvas' : '--accent').trim();
  return tintOf(TINTED, root, colour);
}

/** One tint over another, as one. The glass takes no more than that. `share` is how much of the lower one there is. */
export function layered(under: string | undefined, upper: string | undefined, share = 1) {
  const low = under ? parseColour(under) : null;
  if (!low) return upper;
  const lower: Colour = [low[0], low[1], low[2], low[3] * share], high = upper ? parseColour(upper) : null;
  return cssRgba([...(high ? over(high, lower) : lower)]);
}

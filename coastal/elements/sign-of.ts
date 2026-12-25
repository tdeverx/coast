import type { IconName } from './Icon.svelte';

/**
 * The ways an icon can say something by itself. `pie`: how far along. `parts`: how many of a few are done, each its own piece of the ring.
 * `clock`: a time of day. `count`: up to three, one line for each. `sound`: plays now. `fill`: any icon that fills up from its foot, like a star for a score.
 * `along`: the same from its start, for what runs from left to right, like a wave.
 */
export const signNames = ['pie', 'parts', 'clock', 'count', 'sound', 'fill', 'along'] as const;
export type SignName = (typeof signNames)[number];
export type SignOf = {
  as?: SignName;
  /** From 0 to 1. For `parts` and `count` how many, for `clock` the hour, like 22.5. */
  value?: number;
  /** For `parts`: out of how many. Above eight they run together into one ring. */
  of?: number;
  /** For `fill` and `along`: which icon. */
  icon?: IconName;
};
/** A little is never nothing, and nearly all is never all. by hand: as thin as can still be seen */
export const part = (value: number) => (value <= 0 ? 0 : value >= 1 ? 1 : Math.min(0.94, Math.max(0.06, value)));
/** How long each piece of a ring of so many is and what is left open after it, as a part of the ring. */
export const pieces = (of: number) => { const open = of > 1 ? 0.045 : 0; return { long: 1 / of - open, open }; }; // by hand: open enough to be seen on the smallest one
/** Where the hands of a clock point, in degrees. */
export const hands = (hour: number) => ({ short: (((hour % 12) + 12) % 12) * 30, long: (((hour % 1) + 1) % 1) * 360 }); // by hand: twelve hours round

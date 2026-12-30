import { resolveColor } from './liquid-glass/vendor/core/color';

/** Red, green, blue and how much of it there is, each from 0 to 1. */
export type Colour = readonly [number, number, number, number];
export const parseColour = (css: string): Colour | null => resolveColor(css, document.documentElement);

/** `top` lies on `under`. */
export function over(top: Colour, under: Colour): Colour {
  const a = top[3] + under[3] * (1 - top[3]), mix = (i: 0 | 1 | 2) => (a ? (top[i] * top[3] + under[i] * under[3] * (1 - top[3])) / a : 0);
  return [mix(0), mix(1), mix(2), a];
}

/** How bright a colour is and how far two are apart, as WCAG has it. */
// by hand: the numbers of the standard
const light = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
// by hand: the numbers of the standard
const bright = ([r, g, b]: Colour) => 0.2126 * light(r) + 0.7152 * light(g) + 0.0722 * light(b);
// by hand: the numbers of the standard
export function apart(a: Colour, b: Colour) { const [low, high] = [bright(a), bright(b)].sort((a, b) => a - b); return (high + 0.05) / (low + 0.05); }

/** What small words need to be read. by hand: the standard's number */
export const READS = 4.5;
const white: Colour = [1, 1, 1, 1];
const black: Colour = [0, 0, 0, 1];
/** What is hardest to read words of that colour on: white for light ones, black for dark ones. */
export const worstFor = (ink: Colour) => (apart(ink, black) > apart(ink, white) ? white : black);

/**
 * How much of the ink words need on a body that lets the page through, in percent, so they can be read over the brightest there is. For dark words that is the darkest, see `behind`.
 * `tints` lie on it, from the lowest up. Never less than nothing, never more than all of it.
 */
export function leastInk(ink: Colour, body: Colour, opacity: number, tints: readonly (Colour | null)[] = [], behind = white) {
  let ground = over([body[0], body[1], body[2], opacity / 100], behind);
  for (const tint of tints) if (tint) ground = over(tint, ground);
  // by hand: whole percents
  for (let share = 0; share < 100; share += 1) if (apart(over([ink[0], ink[1], ink[2], share / 100], ground), ground) >= READS) return share;
  return 100;
}

/** Which ink can be read on so much of a colour, whatever is behind it: the usual one, the other one, or neither for sure, where the usual one stays. They are called by what they are on a dark page. */
export function inkFor(ink: Colour, dark: Colour, body: Colour, opacity: number): 'light' | 'dark' | undefined {
  const on = (behind: Colour) => over([body[0], body[1], body[2], opacity / 100], behind), light = apart(ink, on(worstFor(ink))), low = apart(dark, on(worstFor(dark)));
  // Too little of it to be sure of either: the usual one, unless the colour itself is that dark or that light.
  return light >= READS && light >= low ? 'light' : low >= READS || apart(dark, body) > apart(ink, body) && apart(ink, body) < READS ? 'dark' : undefined;
}

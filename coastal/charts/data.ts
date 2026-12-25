import type { IconName } from '../elements/Icon.svelte';
import type { Face } from '../elements/note';

/** Something that is on right now, and whoever is on it. `can`: you could join it. `icon` says what it is, when it is not something to watch. */
export type On = { id: string; name: string; faces: Face[]; can?: boolean; icon?: IconName };
/** Something that takes so many minutes. */
export type Fit = { id: string; name: string; art: string; minutes: number };
/** Something that was asked for. `here` is how much of it has arrived, from 0 to 1. */
export type Asked = { id: string; name: string; art: string; here: number };
/** Something from before, and when that was, in a word or two. */
export type Past = { id: string; name: string; art: string; when: string };
/** One thing on a day. `wait` is for what has not happened yet. */
export type ChartThing = { id: string; name: string; art: string; line?: string; faces?: Face[]; wait?: boolean };
/** `at` is its number in a row of days without gaps. Every chart says that number for a day, so they can all turn to the same one. */
export type ChartDay = { at: number; date: Date; when: 'past' | 'today' | 'ahead'; things: ChartThing[] };
/** A bar is made of pictures, each as high as its share. `ahead` has not happened yet. */
export type Bar = { at: number; value: number; parts?: { art: string; value: number }[]; label?: string; ahead?: boolean };
/** One cover, on the pile it belongs to. */
export type Heaped = { id: string; pile: number; name: string; art: string };
/** `skips` is how often it is skipped, from 0 to 1. */
export type Track = { name: string; length: number; value: number; skips?: number };
/** One part of a whole, with a picture of what it mostly was. */
export type Part = { name: string; value: number; art: string };
/** Something two people both have an opinion on, each from 0 to 100. */
export type Share = { name: string; art: string; a: number; b: number };

export const weekday = (date: Date, weekday: 'long' | 'short' = 'short') => date.toLocaleDateString(undefined, { weekday });
/** Monday is 0. by hand: days in a week, counted from Monday */
export const column = (date: Date) => (date.getDay() + 6) % 7;
/** Where on a circle something is, clockwise from the top, with its middle at 50, 50. by hand: a box of 100 */
export const onCircle = (share: number, radius: number) => ({ x: 50 + Math.sin(share * 2 * Math.PI) * radius, y: 50 - Math.cos(share * 2 * Math.PI) * radius });

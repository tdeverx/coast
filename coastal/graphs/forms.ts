// What a `Graph` can be drawn as. Every one says something large about all of it, and every part of it says its own.
import type { Face } from '../elements/note';

export type Says = { /** A few words, as large as a hero. */ big: string; /** One line under them. */ line: string };
/** Someone who stands on it, and which part they are at. `far` is how far they are in that part, from 0 to 1. */
export type Stands = { who: Face; at: number; far?: number };
type Of<As extends string, Part = unknown, All = unknown> = { as: As; says: Says; parts: (Says & Part)[] } & All;

export type Form =
  /** Something short about each, like a year, as large as there is room, cut out of its picture. */
  | Of<'years', { text: string; art?: string }>
  /** One thing said as large as the page, made of many pictures. */
  | Of<'made', unknown, { text: string; arts: string[] }>
  /** A part in the corner of the whole it is of, by its area. The whole comes first. */
  | Of<'within', { much: number; label: string }, { art?: string }>
  /** Pictures side by side, each as large as its number, from 0 to 1. */
  | Of<'wall', { art?: string; much: number; label: string }>
  /** What is left, laid over the days to come, `each` on one day. */
  | Of<'nights', { art?: string }, { days: string[]; each: number }>
  /** One long calm way that scrolls sideways, with everyone where they are on it. What is after `you` stays dark. */
  | Of<'road', { art?: string }, { you: number; on: Stands[] }>
  /** A record: each part is a ring as wide as it is `long` and as bright as it is `much`. */
  | Of<'record', { long: number; much: number }, { art?: string }>
  /** Names, each as large as it is `much`. */
  | Of<'names', { name: string; much: number }, { art?: string }>
  /** One wave: as wide as each is `long`, as high as it is `much`. */
  | Of<'wave', { long: number; much: number }, { art?: string }>
  /** A picture out of `across` times `across` dots, of which so many are there. */
  | Of<'dots', unknown, { art?: string; across: number; have: number }>
  /** Bands from one picture to others, as wide as each is `much`. */
  | Of<'flows', { art?: string; much: number }, { art?: string }>
  /** A block of pages from its side, the cover in what was read. A part is some pages of it. */
  | Of<'block', { from: number; to: number }, { art?: string; at: number; of: number; label: string }>
  /** Pictures next to each other, each filled up as far as it is `far`, with everyone on them. */
  | Of<'filled', { art?: string; far: number }, { on: Stands[] }>
  /** A library card: a line for every time, from when to when, and the stars it came back with. */
  | Of<'card', { who: Face; from: string; to: string; open?: boolean; stars?: number }, { art?: string }>
  /** A page of a comic, each panel as wide as its number. */
  | Of<'panels', { art?: string; much: number }>
  /** Covers on their way from dots to print, as far as each is `far`. */
  | Of<'printed', { art?: string; far: number }>
  /** One gate behind the other, as far away as each still is. */
  | Of<'gates', { at: number; label: string }, { art?: string; from: number }>
  /** A list of who has the most, as large as the page. */
  | Of<'scores', { who: Face; much: string; you?: boolean }>
  /** A pile from its side, with everyone's bookmark sticking out. What is before `you` is bright. */
  | Of<'marks', { art?: string }, { you: number; on: Stands[] }>
  /** A mountain with a mark at each of its `tops`, and everyone as far up it as they got. */
  | Of<'ridge', { who: Face; at: number; you?: boolean }, { art?: string; tops: { at: number; label: string; name: string }[] }>;

export type As = Form['as'];
/** The sizes a drawing works with. They come from `tokens/`, so nothing in it stands closer or is rounder than anywhere else. */
export type Tokens = { tight: number; nest: number; gap: number; edge: number; section: number; radius: number; control: number; line: number };
/** What a drawing hears: its form, and how large it is, how much of that is inside the edges, and which part is pointed at. */
export type On = { w: number; h: number; box: { x: number; w: number }; phone: boolean; at?: number; tokens: Tokens };
export type Drawn<A extends As> = { form: Extract<Form, { as: A }>; on: On };

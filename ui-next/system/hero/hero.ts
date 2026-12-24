// One hero, one shape of data. Whatever it shows is written into these slots, and
// the hero never asks what kind of thing it was given.
import type { IconName } from '../../components/internal/Icon.svelte';
import type { FacePerson } from '../Face.svelte';

export type Shape = 'poster' | 'square' | 'circle' | 'wide';
/** One picture, up to four that make one, or an icon for things that have no picture. */
export type Cover = { shape: Shape; src?: string; pieces?: string[]; icon?: IconName };
/** Someone on the line. Without a place of their own they are where the line is. */
export type Rider = FacePerson & { id: string; at?: number };
export type Line = {
  /** progress: part way. done: finished. live: happening now. date: not out yet. waiting: asked for, not here. */
  state: 'none' | 'progress' | 'done' | 'live' | 'date' | 'waiting';
  /** How full, 0 to 1. */
  at?: number;
  /** The thing's own divisions: seasons, tracks, chapters, months. Relative lengths. */
  parts?: number[];
  text?: string;
  riders?: Rider[];
};
export type Action = { icon: IconName; label: string; on?: boolean };
export type Hero = {
  id: string;
  title: string; logo?: string;
  art?: string; focus?: string; cover?: Cover; tint?: string; muted?: boolean;
  /** What it belongs to, widest first. */
  path?: string[];
  /** Short and most important first. Whatever does not fit on one line is left out. */
  facts?: string[];
  story?: string;
  line: Line;
  primary?: { text: string; icon?: IconName; busy?: boolean };
  /** Most used first. Three stay out, the rest go in More. */
  actions: Action[];
  /** Views of the same thing. */
  views?: string[];
  /** Its neighbours: seasons, issues, records. */
  near?: Partial<Hero>[]; here?: number;
};
/** The fixed rules. A direction may place slots differently, never change these. */
export const rules = { titleLines: 2, storyLines: 3, actionsOut: 3 };
export const split = (h: Hero, out = rules.actionsOut) => ({ out: h.actions.slice(0, out), more: h.actions.slice(out) });
export const lineLabel = (h: Hero) => h.line.text ?? '';

export const resolve = (h: Hero, i: number): Hero => {
  const n = h.near?.[i]; if (!n || i === h.here) return h;
  return { ...h, logo: undefined, story: undefined, views: undefined, primary: h.primary, path: h.path ?? [h.title], ...n, near: h.near, here: h.here };
};

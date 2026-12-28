// What a streak hands to any of the takes, and the three that are tried. What was watched when is made up.
import type { Face } from '../../coastal';
import * as pool from '../row-styles/pool';

/** One time of it, like one night: what was watched, lying and standing. */
export type Time = { name: string; wide: string; tall: string };
export type Streak = {
  id: string;
  /** What is counted, for more than one. */
  name: string;
  /** Every time, the first one first. The last is the newest. */
  times: Time[];
  /** The longest there ever was, this one included. */
  best: number;
  /** Who it is kept up with. */
  faces?: Face[];
};
/** What a take is told: how large it is, how much of the streak is there yet, and which time is pointed at. */
export type Take = {
  streak: Streak; w: number; h: number;
  /** How many of them are there, while they come one after another. */
  grown: number;
  /** The one pointed at, and how far it has come up, from 0 to 1. */
  lit?: number; lift: number;
};
export type Size = 'small' | 'wide' | 'tall' | 'big';

const both = pool.screen.filter(({ wide, large, tall }) => (wide || large) && tall);
const times = (many: number, start: number, of = both): Time[] => Array.from({ length: many }, (_, i) => { const title = of[(start + i * 16) % of.length]!; return { name: title.name, wide: pool.wideOf(title), tall: pool.tallOf(title) }; });

export const streaks: Streak[] = [
  { id: 'nights', name: 'nights', times: times(23, 43), best: 41 },
  { id: 'fridays', name: 'Fridays', times: times(6, 8, both.filter(({ kind }) => kind === 'movie')), best: 9 },
  { id: 'weeks', name: 'weeks', times: times(11, 9), best: 14, faces: pool.some(1, 1) },
];
/** How far this one has come, from 0 to 1. */
export const share = (at: number, from: number, to: number) => Math.min(1, Math.max(0, (at - from) / (to - from)));
/** How much of one time is there while they come. */
export const there = (grown: number, i: number) => share(grown, i, i + 1);

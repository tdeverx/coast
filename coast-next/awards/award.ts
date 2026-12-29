// The six awards every look has to draw, and what a look is told. All of it is what Coast knows by itself: a name, a number and the pictures of what was watched.
import type { Face } from '../../coastal';
import mark from '../../static/coast-mark.png';
import real from 'virtual:library';
import * as pool from '../row-styles/pool';

export type Award = {
  id: 'whole' | 'nights' | 'party' | 'countries' | 'year' | 'own';
  name: string; line: string;
  /** The number it is about. */
  n: number;
  /** What the number counts, in one word, and the whole of it in two for a sign. */
  word: string; sign: [string, string];
  /** The one picture it is known by. */
  wide: string; tall: string;
  /** Everything that was watched for it, in order. */
  wides: string[]; talls: string[];
  logo?: string; faces?: Face[];
};
/** What a look is told: how much of it is there while it is earned, from 0 to 1, where the pointer is, from -1 to 1, and how far it is pointed at, from 0 to 1. */
export type Drawn = { a: Award; g: number; x: number; y: number; near: number; big: boolean };

const wides = (titles: pool.Title[]) => titles.map(pool.wideOf), talls = (titles: pool.Title[]) => titles.map(pool.tallOf);
const round = <T,>(all: T[], many: number) => Array.from({ length: many }, (_, i) => all[i % all.length]!);
/** Which titles stand for what is up to the library a build is handed, by `id`. */
const picks = (real?.pages?.awards ?? {}) as Partial<Record<'nights' | 'lands' | 'year' | 'spooky' | 'together' | 'show', string[]>>;
const nights = pool.pick(picks.nights ?? [], 7, 2);
const lands = pool.pick(picks.lands ?? [], 10, 9);
const year = pool.pick(picks.year ?? [], 12, 4);
const spooky = pool.pick(picks.spooky ?? [], 14, 20);
const together = pool.pick(picks.together ?? [], 8, 14);
const show = pool.one(picks.show?.[0] ?? '', 2), episodes = pool.seasons.flatMap(({ episodes }) => episodes.map(({ art }) => art)).slice(0, 12);

export { mark };
export const awards: Award[] = [
  { id: 'whole', name: show.name, line: 'Every episode', n: 12, word: 'episodes', sign: [show.name, 'All 12'], wide: show.large ?? pool.wideOf(show), tall: pool.tallOf(show), wides: episodes, talls: [pool.tallOf(show), ...pool.seasons.map(({ art }) => art), ...episodes].slice(0, 7), logo: show.logo ?? undefined },
  { id: 'nights', name: 'Seven nights', line: 'In a row', n: 7, word: 'nights', sign: ['Seven', 'nights'], wide: pool.wideOf(nights[0]!), tall: pool.tallOf(nights[0]!), wides: wides(nights), talls: talls(nights) },
  { id: 'party', name: 'Movie night', line: 'With Mira, Joss and Devi', n: 4, word: 'friends', sign: ['Movie', 'night'], wide: together[0]!.large ?? pool.wideOf(together[0]!), tall: pool.tallOf(together[0]!), wides: wides(together), talls: talls(together), faces: pool.some(0, 3) },
  { id: 'countries', name: 'Ten countries', line: 'Around the world', n: 10, word: 'countries', sign: ['Ten', 'countries'], wide: pool.wideOf(lands[0]!), tall: pool.tallOf(lands[0]!), wides: wides(lands), talls: talls(lands) },
  { id: 'year', name: 'One year', line: 'On Coast', n: 1, word: 'year', sign: ['One', 'year'], wide: year[0]!.large ?? pool.wideOf(year[0]!), tall: pool.tallOf(year[0]!), wides: wides(year), talls: talls(year) },
  { id: 'own', name: 'Spooky October', line: 'Made by the owner', n: 31, word: 'scares', sign: ['Spooky', 'October'], wide: pool.wideOf(spooky[0]!), tall: pool.tallOf(spooky[0]!), wides: round(wides(spooky), 31), talls: round(talls(spooky), 31) },
];
/** How far this one has come, from 0 to 1. */
export const part = (g: number, from: number, to: number) => Math.min(1, Math.max(0, (g - from) / (to - from)));
/** The same, quick at first and then settling. */
export const ease = (g: number, from: number, to: number) => 1 - (1 - part(g, from, to)) ** 3;
/** Slow at both ends. */
export const smooth = (g: number, from: number, to: number) => { const t = part(g, from, to); return t * t * (3 - 2 * t); };
/** A little past where it goes, and back. */
export const over = (g: number, from: number, to: number) => { const t = part(g, from, to) - 1; return 1 + 2.7 * t ** 3 + 1.7 * t ** 2; };
/** Always the same for the same number, so nothing jumps. */
export const chance = (i: number) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

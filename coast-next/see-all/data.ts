// What someone is in the middle of. Where they are in each and when they last watched is made up, the titles are whatever library the build was handed. No looks in here.
import type { Yours } from '../card/yours.svelte';
import { long } from '../card/badges';
import { atEpisode, type View } from '../progress/views';
import * as pool from '../row-styles/pool';
import type { Title } from '../search/brain/library';

export type Of = 'all' | 'movie' | 'show';
export type Order = 'last' | 'left' | 'name';
export type Mine = { title: Title; part: View; facts: Yours; line: string; /** Minutes to go: of the movie, or of the episode. */ left: number; /** How long ago it was, where 0 is the latest. */ ago: number };

const lying = pool.screen.filter(({ wide }) => wide), film = lying.filter(({ kind, minutes }) => kind === 'movie' && !(minutes && minutes < 60)), show = lying.filter(({ kind }) => kind === 'show');
/** One of each in turn, so every part has both. */
const mixed = show.flatMap((one, i) => (film[i] ? [one, film[i]] : [one]));
const many: Record<string, number> = { continue: 14, next: 9, paused: 8, later: 24, favourites: 18 };
const SHARES = [0.3, 0.75, 0.55, 0.12, 0.9, 0.45, 0.2, 0.65];
const at = (from: number, to: number) => Array.from({ length: to }, (_, i) => mixed[(from + i) % mixed.length]!);
const make = (part: View, from: number): Mine[] => at(from, many[part]!).map((title, i) => {
  const series = title.kind === 'show', whole = series ? 42 + (i % 3) * 6 : title.minutes ?? 114, started = part === 'continue' || part === 'paused';
  const left = started ? Math.max(4, Math.round(whole * SHARES[(i + from) % SHARES.length]!)) : whole;
  const episode = `Season ${1 + (i % 4)}, episode ${2 + ((i * 3) % 9)}`;
  return {
    title, part, left, ago: i,
    facts: { ...(started && { left }), ...(part === 'paused' && { paused: true }), ...(part === 'next' && { queued: true }), ...(part === 'later' && { saved: true }), ...(part === 'favourites' && { liked: true }) },
    line: series ? (atEpisode(part) ? episode : 'Show') : started ? 'Movie' : `Movie, ${long(whole)}`,
  };
});
let from = 0;
const parts = Object.fromEntries((['continue', 'next', 'paused', 'later', 'favourites'] as const).map((part) => { const all = make(part, from); from += many[part]!; return [part, all]; })) as Record<string, Mine[]>;

const by: Record<Order, (a: Mine, b: Mine) => number> = { last: (a, b) => a.ago - b.ago, left: (a, b) => a.left - b.left, name: (a, b) => a.title.name.localeCompare(b.title.name) };
export const inPart = (part: View, of: Of = 'all', order: Order = 'last') => (parts[part] ?? []).filter(({ title }) => of === 'all' || title.kind === of).toSorted(by[order]);

/** by hand: how people say how much time they have, in minutes */
const TIMES = [{ mark: '15', says: 'Minutes', to: 15 }, { mark: '30', says: 'Minutes', to: 30 }, { mark: '1', says: 'Hour', to: 60 }, { mark: '2', says: 'Hours', to: 120 }, { mark: '3', says: 'Hours', to: Infinity }];
/** What was started or comes next, by how long the rest of it takes. */
export const byTime = (of: Of = 'all') => {
  const all = (['continue', 'next', 'paused'] as const).flatMap((part) => inPart(part, of, 'left')).toSorted(by.left);
  return TIMES.map((time, i) => ({ ...time, all: all.filter(({ left }) => left <= time.to && left > (TIMES[i - 1]?.to ?? 0)) })).filter(({ all }) => all.length);
};

// What the pages are filled with: the library the build was handed, and dates that are made up around today. No looks in here.
import { byName } from '../../src/lib/screen-pages';
import type { Shelved } from '../../src/next/library/sentence';
import * as pool from '../row-styles/pool';
import type { Title } from '../search/brain/library';

/** The same number each time for the same place, so a page never looks different. */
const some = (seed: number, most: number) => { const x = Math.sin(seed * 12.9898) * 43758.5453; return Math.floor((x - Math.floor(x)) * most); };
export const genres = [...new Set(pool.screen.flatMap(({ genres }) => genres))].sort();
const DAY = 86_400_000;
export const shelved: Shelved[] = pool.screen.map((title, i): Shelved => ({
  id: title.id, name: title.name, kind: title.kind, genres: title.genres.map((name) => genres.indexOf(name)), seen: some(i + 5, 3) as 0 | 1 | 2, year: title.year ?? undefined, minutes: title.minutes ?? undefined,
  added: new Date(Date.UTC(2026, 11, 20) - some(i + 3, 400) * DAY).toISOString(), stars: some(i + 1, 3) ? undefined : 1 + some(i + 2, 5),
})).sort(byName);
const byId = new Map(pool.screen.map((title) => [title.id, title]));
export const titleOf = (id: string) => byId.get(id);

const now = new Date();
export const today = Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY);
export const dateOf = (day: number) => new Date(day * DAY);
const say = (day: number, how: Intl.DateTimeFormatOptions) => dateOf(day).toLocaleDateString('en-GB', { ...how, timeZone: 'UTC' });
export { say };

export type Out = { id: string; title: Title; line: string; /** Minutes since midnight. */ at: number; day: number };
const lying = pool.screen.filter(({ wide }) => wide);
/** On every day a few things come out, or none. */
export function outOn(day: number, kind = ''): Out[] {
  const many = [1, 0, 2, 1, 3, 0, 1, 2, 1, 4, 0][some(day, 11)]!;
  return Array.from({ length: many }, (_, i) => { const title = lying[some(day * 7 + i, lying.length)]!, show = title.kind === 'show'; return { id: `${day} ${i} ${title.id}`, title, day, at: 19 * 60 + some(day + i, 6) * 30, line: show ? `Season ${1 + some(day + i, 4)}, episode ${1 + some(day * 3 + i, 9)}` : 'Comes out' }; })
    .filter(({ title }) => !kind || title.kind === kind);
}
/** by hand: a day in minutes, and how many of them the guide goes on for */
export const DAY_LONG = 24 * 60;
export const GUIDE = 7;
const names = ['HBO', 'AMC', 'Prime Video', 'Disney+', 'Apple TV', 'Netflix', 'Paramount+', 'Hulu', 'Peacock', 'Syfy', 'FX', 'Starz'];
/** Everything on every channel for a week, without a gap. What comes out that day is on at its own time. */
export const channels = names.map((name, line) => ({ name, all: Array.from({ length: GUIDE }, (_, on) => {
  const day = today + on, mine = outOn(day)[line], all: (Out & { minutes: number })[] = [];
  for (let at = 0, i = 0; at < DAY_LONG; i++) {
    const seed = day * 31 + line * 101 + i;
    if (mine && at === mine.at) { all.push({ ...mine, at: at + on * DAY_LONG, minutes: 60 }); at += 60; continue; }
    const movie = some(seed, 4) === 0, title = lying.filter(({ kind }) => (kind === 'movie') === movie)[some(seed + 7, 60)] ?? lying[some(seed, lying.length)]!;
    const minutes = Math.min(movie ? 120 : [30, 60, 60][some(seed + 3, 3)]!, (mine && at < mine.at ? mine.at : DAY_LONG) - at);
    all.push({ id: `${day} ${line} ${at} ${title.id}`, title, day, at: at + on * DAY_LONG, minutes, line: movie ? 'Movie' : `Season ${1 + some(seed + 1, 4)}, episode ${1 + some(seed + 2, 9)}` });
    at += minutes;
  }
  return all;
}).flat() }));

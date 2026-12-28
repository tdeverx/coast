// What the pages are filled with: the library the build was handed, and dates that are made up around today. No looks in here.
import { byName } from '../../src/lib/screen-pages';
import type { Shelved } from '../../src/next/library/sentence';
import * as pool from '../row-styles/pool';
import type { Title } from '../search/brain/library';
import { backOf } from './media';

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

/** A time of the day. What is on after midnight goes on counting. */
export const clock = (minutes: number) => { const at = minutes % (24 * 60); return `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`; };

export type Out = { id: string; title: Title; line: string; /** Minutes since midnight. */ at: number; day: number };
const lying = pool.screen.filter(({ wide }) => wide);
/** What the guide shows: only what has background art, or a wide picture where a library was handed none. */
const backed = pool.screen.filter(backOf), airing = backed.length ? backed : lying;
export const guideArt = (title: Title) => backOf(title) ?? pool.wideOf(title);
/** by hand: an episode of a comedy or a cartoon is half as long as one of a drama */
const episode = ({ genres }: Title) => (genres.some((name) => name === 'Comedy' || name === 'Animation') ? 30 : 60);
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
/** What starts on a channel that day. */
const airingOn = (day: number) => outOn(day).map((one, i) => ({ ...one, title: airing[some(day * 7 + i, airing.length)]! }));
/** The same is never on twice at about the same time, on this channel or another. */
const laid: { id: string; at: number; line: number }[] = [];
const fresh = (of: Title[], seed: number, at: number, line: number) => { const near = (id: string, hours: number, on?: number) => laid.some((one) => one.id === id && (on === undefined || one.line === on) && Math.abs(one.at - at) < hours * 60), free = of.filter(({ id }) => !near(id, 4)), here = of.filter(({ id }) => !near(id, 1) && !near(id, 8, line)), from = free.length ? free : here.length ? here : of; return from[some(seed, from.length)]!; }; // by hand: four hours
/** Everything on every channel for a week, without a gap. What comes out that day is on at its own time. */
export const channels = names.map((name, line) => ({ name, all: Array.from({ length: GUIDE }, (_, on) => {
  const day = today + on, mine = airingOn(day)[line], all: (Out & { minutes: number })[] = [];
  if (mine) laid.push({ id: mine.title.id, at: mine.at + on * DAY_LONG, line });
  for (let at = 0, i = 0; at < DAY_LONG; i++) {
    const seed = day * 31 + line * 101 + i;
    if (mine && at === mine.at) { all.push({ ...mine, line: mine.title.kind === 'show' ? 'Season premiere' : mine.line, at: at + on * DAY_LONG, minutes: mine.title.kind === 'movie' ? 120 : 60 }); at += mine.title.kind === 'movie' ? 120 : 60; continue; }
    const room = (mine && at < mine.at ? mine.at : DAY_LONG) - at, movie = room >= 120 && some(seed, 4) === 0, on60 = room >= 60;
    const of = airing.filter((one) => (one.kind === 'movie') === movie && (movie || on60 || episode(one) === 30)), title = fresh(of.length ? of : airing, seed + 7, at + on * DAY_LONG, line);
    laid.push({ id: title.id, at: at + on * DAY_LONG, line });
    const minutes = Math.min(movie ? 120 : episode(title), room);
    all.push({ id: `${day} ${line} ${at} ${title.id}`, title, day, at: at + on * DAY_LONG, minutes, line: movie ? 'Movie' : `Season ${1 + some(seed + 1, 4)}, episode ${1 + some(seed + 2, 9)}` });
    at += minutes;
  }
  return all;
}).flat() }));

// The sentence over all movies or all shows: what can be said in it, what it leaves and how that is put in groups. No questions and no looks in here.
import { letterOf, type ShelfTitle } from '#lib/screen-pages.js';
import type { Kind } from '../for-you/spread';

/** A title of a list or a genre too, where there is more to know of it. */
export type Shelved = ShelfTitle & { kind?: string; /** What it is, where its `id` is that of its place in a list. */ work?: string; /** It can be played. Not said where all of them can. */ here?: boolean; /** Which one it is in the list, from 1. */ place?: number };
/** `place`: as someone put them. */
export type Order = 'title' | 'added' | 'year' | 'long' | 'stars' | 'place';
export type Said = { /** Empty for all of them. */ genre: string; /** Only of this kind. Empty for all of them. */ part: string; seen: 'any' | 'not' | 'loved'; long: string; order: Order };
export const plain: Said = { genre: '', part: '', seen: 'any', long: 'any', order: 'title' };
export type Choice<Value extends string = string> = { value: Value; label: string };
export const seens: Choice<Said['seen']>[] = [{ value: 'any', label: 'seen or not' }, { value: 'not', label: 'you haven’t seen' }, { value: 'loved', label: 'you loved' }];
export const orders: Choice<Order>[] = [{ value: 'title', label: 'from A to Z' }, { value: 'added', label: 'newest first' }, { value: 'year', label: 'by year' }, { value: 'long', label: 'by length' }, { value: 'stars', label: 'by your stars' }];
export const placed: Choice<Order> = { value: 'place', label: 'in your order' };
/** What the parts of a list are called, in this order. */
export const kinds: Choice[] = [{ value: 'movie', label: 'Movies' }, { value: 'show', label: 'Shows' }, { value: 'season', label: 'Seasons' }, { value: 'episode', label: 'Episodes' }, { value: 'collection', label: 'Collections' }, { value: 'album', label: 'Albums' }, { value: 'track', label: 'Songs' }, { value: 'artist', label: 'Artists' }, { value: 'book', label: 'Books' }, { value: 'comic', label: 'Comics' }, { value: 'game', label: 'Games' }];
/** by hand: what people call short and long, in minutes. A show is as long as one episode of it */
const spans: Record<Kind, (Choice & { from: number; to: number })[]> = {
  movie: [{ value: 'any', label: 'any length', from: 0, to: Infinity }, { value: 'short', label: 'under 90 minutes', from: 1, to: 90 }, { value: 'two', label: 'about two hours', from: 90, to: 130 }, { value: 'evening', label: 'a whole evening', from: 130, to: Infinity }],
  show: [{ value: 'any', label: 'any length', from: 0, to: Infinity }, { value: 'short', label: 'short episodes', from: 1, to: 31 }, { value: 'evening', label: 'long episodes', from: 31, to: Infinity }],
};
export const lengths = (kind: Kind): Choice[] => spans[kind];
/** by hand: how many stars are love */
const LOVED = 4;

export function answer(titles: Shelved[], genres: string[], said: Said, kind: Kind): Shelved[] {
  const { from, to } = spans[kind].find(({ value }) => value === said.long) ?? spans[kind][0]!, genre = said.genre ? genres.indexOf(said.genre) : -1;
  return titles.filter((one) => (!said.genre || one.genres.includes(genre)) && (!said.part || one.kind === said.part) && (said.seen === 'any' || (said.seen === 'loved' ? (one.stars ?? 0) >= LOVED : one.seen !== 2)) && (one.minutes ?? 0) >= from && (one.minutes ?? 0) < to);
}

/** `says` stands over its mark, `short` along the side. */
export type Lot = { key: string; mark: string; says?: string; short: string; ids: string[]; /** Which one each of them is, where they stand in someone's order. */ places?: number[] };
const NONE = '–';
/** by hand: as many as a top ten has */
const TEN = 10;
function markOf(one: Shelved, order: Order, kind: Kind, now: Date): Omit<Lot, 'ids'> {
  if (order === 'place') { const mark = String(Math.floor(((one.place ?? 1) - 1) / TEN) * TEN + 1); return { key: mark, mark, short: mark }; }
  if (order === 'title') { const mark = letterOf(one); return { key: mark, mark, short: mark }; }
  if (order === 'added') {
    const date = new Date(one.added), month = date.toLocaleDateString('en-GB', { month: 'short' }).slice(0, 3), year = String(date.getFullYear());
    return { key: `${year} ${date.getMonth()}`, mark: month, says: date.getFullYear() === now.getFullYear() ? undefined : year, short: month };
  }
  if (order === 'year') { if (!one.year) return { key: NONE, mark: NONE, says: 'No year', short: NONE }; const decade = Math.floor(one.year / 10) * 10, mark = decade < 1930 ? `${decade}s` : `${String(decade).slice(2)}s`; return { key: String(decade), mark, short: mark }; } // by hand: from here on two digits can mean another century
  if (order === 'stars') { const stars = Math.floor(one.stars ?? 0); return stars ? { key: String(stars), mark: String(stars), says: stars === 1 ? 'Star' : 'Stars', short: String(stars) } : { key: NONE, mark: NONE, says: one.stars ? 'Under a star' : 'No stars yet', short: NONE }; }
  if (!one.minutes) return { key: NONE, mark: NONE, says: 'Nobody says', short: NONE };
  // An episode by tens of minutes, a movie by half hours.
  if (kind === 'show') { const mark = String(Math.max(1, Math.round(one.minutes / 10)) * 10); return { key: mark, mark, says: 'Minutes', short: mark }; }
  const halves = Math.max(1, Math.round(one.minutes / 30)), hours = Math.floor(halves / 2), mark = `${hours || ''}${halves % 2 ? '½' : ''}`;
  return { key: String(halves), mark, says: halves > 2 ? 'Hours' : 'Hour', short: mark };
}
/** `titles` come from A to Z, and so do those that are alike. */
export function lotsOf(titles: Shelved[], order: Order, kind: Kind, now = new Date()): Lot[] {
  const by: Record<Order, ((a: Shelved, b: Shelved) => number) | undefined> = {
    title: undefined, added: (a, b) => b.added.localeCompare(a.added), year: (a, b) => (b.year ?? 0) - (a.year ?? 0),
    long: (a, b) => (a.minutes ?? Infinity) - (b.minutes ?? Infinity) || 0, stars: (a, b) => (b.stars ?? 0) - (a.stars ?? 0),
    place: (a, b) => (a.place ?? 0) - (b.place ?? 0),
  };
  const found = new Map<string, Lot>();
  for (const one of by[order] ? [...titles].sort(by[order]) : titles) { const mark = markOf(one, order, kind, now), had = found.get(mark.key); if (had) { had.ids.push(one.id); had.places?.push(one.place!); } else found.set(mark.key, { ...mark, ids: [one.id], ...(order === 'place' && { places: [one.place!] }) }); }
  // What begins with a digit or a sign comes last, wherever a language sorts it.
  const lots = [...found.values()], other = order === 'title' ? lots.findIndex(({ key }) => key === '#') : -1;
  return other < 0 ? lots : [...lots.slice(0, other), ...lots.slice(other + 1), lots[other]!];
}

/** by hand: how long something has to stand there to be forgotten, in days */
const YEAR = 365, MANY = 20;
const some = <Item>(all: Item[], many: number, dice: () => number) => all.map((one) => [dice(), one] as const).sort(([a], [b]) => a - b).slice(0, many).map(([, one]) => one);
/** What stands over the sentence. A row that would be too short is not there. */
export function shelvesOf(titles: ShelfTitle[], now = new Date(), dice = Math.random) {
  const newest = [...titles].sort((a, b) => b.added.localeCompare(a.added)).slice(0, MANY), rated = titles.filter(({ stars }) => stars).sort((a, b) => b.stars! - a.stars! || (b.year ?? 0) - (a.year ?? 0));
  const fresh = new Set(newest.map(({ id }) => id)), never = titles.filter(({ seen }) => !seen), ids = (all: ShelfTitle[]) => all.map(({ id }) => id);
  const old = never.filter(({ added }) => now.getTime() - Date.parse(added) > YEAR * 86400000);
  return { newest: ids(newest), best: rated.length < TEN ? [] : ids(rated.slice(0, TEN)), old: old.length < 3 ? [] : ids(some(old, MANY, dice)), leads: ids(some(never.filter(({ id }) => !fresh.has(id)).length ? never.filter(({ id }) => !fresh.has(id)) : titles, 8, dice)) }; // by hand: as many as it takes to find one with a wide picture
}

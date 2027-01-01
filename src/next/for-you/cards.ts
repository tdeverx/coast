// What stands in a row: a card and the line under it that says why it is there, a day, a ticket or a line of television. No questions and no looks in here.
import type { Airing, CollectionsAnswer, ComingUpAnswer, Night } from '#lib/recommendations/your-rows.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { MediaView } from '#lib/ui/types.js';
import type { Face, Featured, IconName } from 'coastal';
import { long } from '../card/badges';
import { picturesOf } from '../pictures';
import { nameOf, screenTopics, shownOf, type Shown } from '../titles';
import { dayInWeek, month, time } from '../when';
import { written } from 'coastal/plain';

export type One = {
  title: Shown;
  /** Its wide picture, among others that have their tall one. */
  wide?: boolean;
  /** An episode with its show's poster, among others that have theirs. */
  whole?: boolean;
  /** What stands before it: a place, a day or a decade, with a few words over it. */
  place?: number | string; label?: string;
  /** For a ticket: which evening, when, and who else was there. `faces` is also who loves it. */
  day?: string; hour?: string; faces?: Face[]; key?: string;
};
/** Something on television. `at` in minutes since midnight. */
export type Slot = { id: string; name: string; line?: string; art: string; at: number; minutes: number };
export type Channel = { name: string; icon?: IconName; art?: string; href?: string; all: Slot[] };
export type Pile = { id: string; name: string; line?: string; arts: string[]; href: string;
  /** Its name as a picture. */
  logo?: string;
  /** Others of it, for one that goes on showing something else. */
  more?: () => Promise<string[]>;
};
export type Filled = { cards: One[]; piles?: Pile[]; meet?: [MediaView, MediaView]; at?: number; channels?: Channel[]; start?: number;
  /** What all of it leads to, the day that comes, and how long what is left of it takes, in minutes. */
  next?: MediaView; on?: Date; minutes?: number;
  /** You have seen all of it. */
  ready?: boolean;
  /** What stands over the row across the page, which is what is in it. */
  over?: Featured };
/** What a row has in its title to choose from: how many stars, until when, or which network or studio. */
export type Choice = string | number;

/** What someone does with it. */
export const doingOf = ({ item, thing }: Shown) => (item ? 'watch' : thing?.kind === 'game' ? 'play' : 'read');
/** Everything there is to do in a row, always in the same order. */
export const doingsOf = (cards: One[]) => ['watch', 'read', 'play'].filter((doing) => cards.some(({ title }) => doingOf(title) === doing));

/** Any of them, in any order. */
export const some = <Item>(all: Item[], many: number) => all.map((one) => [Math.random(), one] as const).sort(([a], [b]) => a - b).slice(0, many).map(([, one]) => one);
/** Fewer than this is no row. */
export const ENOUGH = 3, MANY = 20, LINES = 3, MORE = 18;
export const known = (item: ShelfItem): item is MediaView => !('href' in item);
const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** A collection to stand across the page: another one each day, and none that is a shelf with half the library on it. The first few to try, as one can turn out to have too little. */
export function featuredOf({ items, counts }: Pick<CollectionsAnswer, 'items' | 'counts'>, day: number): MediaView[] {
  const fit = items.filter(({ id }) => (counts[id] ?? 0) >= ENOUGH && counts[id]! <= MANY);
  return Array.from({ length: Math.min(LINES, fit.length) }, (_, i) => fit[(day + i) % fit.length]!);
}
/** What it has in common with all of these, by what the catalogue says it is. */
export const shares = (item: MediaView, ...all: MediaView[]) => upper(screenTopics(item).filter(genre => all.every(other => screenTopics(other).includes(genre))).slice(0, 2).join(', ').toLowerCase());
/** What it is like and how long, or what its card says of it anyway. */
export const made = (item: ShelfItem) => { if (!known(item)) return undefined; const { runtimeMinutes, year } = item; return [screenTopics(item)[0], runtimeMinutes ? long(runtimeMinutes) : year && String(year)].filter(Boolean).join(', '); };
export const card = (item: ShelfItem, line: string | undefined, more: Omit<One, 'title'> = {}): One => ({ title: { ...shownOf(item), ...(line ? { line } : known(item) && { line: item.year ? String(item.year) : undefined }) }, ...more });

/** Two by name, more as how many. */
export const and = (names: string[]) => (names.length > 2 ? `${names[0]} and ${names.length - 1} others` : names.join(' and '));

/** A day as the calendar has it, whatever the time zone. */
export const dateOf = (text: string | null | undefined) => { const [year, month, day] = (text ?? '').slice(0, 10).split('-').map(Number); return year && month && day ? new Date(year, month - 1, day) : undefined; };
/** What stands over the number of a day: how near it is, or else its weekday or its month. `alone` when no number of the day is under it, so the month has its day with it. */
export function overDay(date: Date, now = new Date(), alone = false) {
  const away = Math.round((date.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000);
  return away === 0 ? 'Today' : away === 1 ? 'Tomorrow' : away === -1 ? 'Yesterday' : written(date, Math.abs(away) < 7 ? { weekday: 'long' } : { month: 'long', ...(alone && { day: 'numeric' }) });
}
/** Something that comes out, on its day. `line`: what of it that is. */
export type Out = { item: MediaView; date: Date; line: string };
/** What of it comes out. `many`: how many episodes that day. */
const comes = (item: MediaView, many: number) => (item.kind !== 'episode' ? (item.kind === 'show' ? 'A new show' : 'Comes out') : many > 1 ? `${many} episodes` : item.episodeNumber === 1 ? `Season ${item.seasonNumber} starts` : `Season ${item.seasonNumber}, episode ${item.episodeNumber}`);
/** What comes when, one for each title and day, the nearest first. */
export function outOn(items: ShelfItem[], now = new Date()): Out[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()), found = new Map<string, { item: MediaView; date: Date; many: number }>();
  for (const item of items) {
    const date = known(item) ? dateOf(item.releaseDate ?? item.firstAiredAt) : undefined;
    if (!date || !known(item) || date < today) continue;
    const key = `${item.showId ?? item.id} ${date.getTime()}`, had = found.get(key);
    if (had) had.many += 1; else found.set(key, { item, date, many: 1 });
  }
  return [...found.values()].sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, MANY).map(({ item, date, many }) => ({ item, date, line: comes(item, many) }));
}
/** What comes out as cards, with the day before the first of it. An episode has the poster of its show, as the others are shows. */
export function daysOf(coming: ComingUpAnswer['coming'], now = new Date()): One[] {
  let last = '';
  return coming.flatMap(({ item, on, many }) => {
    const date = dateOf(on), fresh = on !== last;
    if (!date) return [];
    last = on;
    return { title: { ...shownOf(item, true), line: comes(item, many) }, whole: item.kind === 'episode', ...(fresh && { place: date.getDate(), label: overDay(date, now) }) };
  });
}
/** How long until it comes out, in words. */
export function untilOf(date: Date, now = new Date()): string {
  const away = Math.round((date.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000);
  return away < 0 ? 'Out now' : away === 0 ? 'Today' : away === 1 ? 'Tomorrow' : `In ${away} days`;
}
export const minuteOf = (date: Date) => date.getHours() * 60 + date.getMinutes();
/** When an evening can be over, every half hour: the first leaves room for a film, eleven o'clock is a good one to begin with. by hand: how long a film is, and when it is late */
export function endings(now = new Date()): { all: number[]; first: number } {
  const from = Math.ceil((minuteOf(now) + 90) / 30) * 30, all = Array.from({ length: 6 }, (_, i) => from + i * 30);
  return { all, first: all.find((at) => at >= 1380) ?? all.at(-1)! };
}
/** A line for each network, or for each day of one of them. `most`: of all those lines, the ones with most on. Parts of one show that follow each other are one, and what is on at the same time gets a line of its own. */
export function channelsOf(airing: Airing[], lineOf: (one: Airing) => string = ({ network }) => network, most: number | 'all' = LINES): Channel[] {
  const lines: Channel[] = [], shows = new Map<string, Slot & { many: number }>();
  for (const one of airing) {
    const { at, item } = one, network = lineOf(one), art = picturesOf(item, true)[0], begins = minuteOf(new Date(at)), minutes = Math.max(15, item.runtimeMinutes ?? 60), key = `${network} ${item.showId}`, had = shows.get(key); // by hand: an hour where nobody says, and never too short to press
    if (!art) continue;
    if (had) { had.many += 1; had.minutes += minutes; had.line = `${had.many} episodes`; continue; }
    const slot = { id: item.id, name: item.showTitle ?? nameOf(item), line: `Season ${item.seasonNumber}, episode ${item.episodeNumber}`, art, at: begins, minutes, many: 1 };
    shows.set(key, slot);
    const free = lines.find(({ name, all }) => name === network && all.every((one) => one.at + one.minutes <= begins));
    if (free) free.all.push(slot); else lines.push({ name: network, all: [slot] });
  }
  // The networks with most on, so the row stays one that fits on a screen.
  return most === 'all' ? lines : lines.sort((a, b) => b.all.length - a.all.length || a.name.localeCompare(b.name)).slice(0, most);
}
/** What was watched when, as someone would say it. */
export const watchedIn = (when: string | undefined, now = new Date()) => {
  if (!when) return undefined;
  const date = new Date(when);
  return `Watched in ${month(date, now)}`;
};

/** An evening that was, as its ticket has it. */
export const nightOf = ({ id, at, item, with: people }: Night) => {
  const date = new Date(at);
  return {
    title: shownOf(item, true), key: id,
    day: `${dayInWeek(date)}, ${time(date)}`,
    hour: people.length ? `With ${and(people.map(({ username }) => username))}` : undefined,
    faces: people.map(({ username, avatar }) => ({ name: username, art: avatar ?? undefined })),
  };
};

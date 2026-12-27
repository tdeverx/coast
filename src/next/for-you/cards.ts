// What stands in a row: a card and the line under it that says why it is there, a day, a ticket or a line of television. No questions and no looks in here.
import type { Airing, Coming } from '#lib/recommendations/your-rows.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { MediaView } from '#lib/ui/types.js';
import type { Face } from 'coastal';
import { long } from '../card/badges';
import { picturesOf } from '../pictures';
import { nameOf, shownOf, type Shown } from '../titles';

export type One = {
  title: Shown;
  /** The one it is like, for a title that goes along. */
  seed?: MediaView;
  /** What stands before it: a place, a day or a decade, with a few words over it. */
  place?: number | string; label?: string;
  /** For a ticket: which evening, when, and who else was there. `faces` is also who loves it. */
  day?: string; hour?: string; faces?: Face[]; key?: string;
};
/** Something on television. `at` in minutes since midnight. */
export type Slot = { id: string; name: string; line?: string; art: string; at: number; minutes: number };
export type Channel = { name: string; all: Slot[] };
export type Pile = { id: string; name: string; line: string; arts: string[]; href: string;
  /** Others of it, for one that goes on showing something else. */
  more?: () => Promise<string[]>;
};
export type Filled = { cards: One[]; piles?: Pile[]; show?: MediaView; meet?: [MediaView, MediaView]; at?: number; channels?: Channel[]; start?: number;
  /** What all of it leads to, the day that comes, and how long what is left of it takes, in minutes. */
  next?: MediaView; on?: Date; minutes?: number;
  /** You have seen all of it. */
  ready?: boolean };
/** What a row has in its title to choose from: how many stars, until when, or which network or studio. */
export type Choice = string | number;

/** Any of them, in any order. */
export const some = <Item>(all: Item[], many: number) => all.map((one) => [Math.random(), one] as const).sort(([a], [b]) => a - b).slice(0, many).map(([, one]) => one);
/** Fewer than this is no row. */
export const ENOUGH = 3, MANY = 20, LINES = 3, MORE = 18;
export const known = (item: ShelfItem): item is MediaView => !('href' in item);
const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** What it has in common with all of these, by what the catalogue says it is. */
export const shares = (item: MediaView, ...all: MediaView[]) => upper((item.genres ?? []).filter((genre) => all.every(({ genres }) => genres?.includes(genre))).slice(0, 2).join(', ').toLowerCase());
export const made = ({ genres, runtimeMinutes, year }: MediaView) => [genres?.[0], runtimeMinutes ? long(runtimeMinutes) : year && String(year)].filter(Boolean).join(', ');
export const card = (item: MediaView, line: string | undefined, more: Omit<One, 'title'> = {}): One => ({ title: { ...shownOf(item), line: line || (item.year ? String(item.year) : undefined) }, ...more });

/** Two by name, more as how many. */
export const and = (names: string[]) => (names.length > 2 ? `${names[0]} and ${names.length - 1} others` : names.join(' and '));

/** A day as the calendar has it, whatever the time zone. */
export const dateOf = (text: string | null | undefined) => { const [year, month, day] = (text ?? '').slice(0, 10).split('-').map(Number); return year && month && day ? new Date(year, month - 1, day) : undefined; };
/** What stands over the number of a day: how near it is, or else its weekday or its month. */
export function overDay(date: Date, now = new Date()) {
  const away = Math.round((date.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000);
  return away === 0 ? 'Today' : away === 1 ? 'Tomorrow' : date.toLocaleDateString('en-GB', away < 7 ? { weekday: 'long' } : { month: 'long' });
}
/** What comes when, one card for each title and day, with the day before the first of it. */
export function daysOf(items: ShelfItem[], now = new Date()): One[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()), found = new Map<string, { item: MediaView; date: Date; many: number }>();
  for (const item of items) {
    const date = known(item) ? dateOf(item.releaseDate ?? item.firstAiredAt) : undefined;
    if (!date || !known(item) || date < today) continue;
    const key = `${item.showId ?? item.id} ${date.getTime()}`, had = found.get(key);
    if (had) had.many += 1; else found.set(key, { item, date, many: 1 });
  }
  let last = 0;
  return [...found.values()].sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, MANY).map(({ item, date, many }) => {
    const fresh = date.getTime() !== last;
    last = date.getTime();
    const line = item.kind !== 'episode' ? (item.kind === 'show' ? 'A new show' : 'Comes out') : many > 1 ? `${many} episodes` : item.episodeNumber === 1 ? `Season ${item.seasonNumber} starts` : `Season ${item.seasonNumber}, episode ${item.episodeNumber}`;
    return { title: { ...shownOf(item, true), line }, ...(fresh && { place: date.getDate(), label: overDay(date, now) }) };
  });
}
/** How long until it comes out, in words. */
export function untilOf(date: Date, now = new Date()): string {
  const away = Math.round((date.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000);
  return away < 0 ? 'Out now' : away === 0 ? 'Today' : away === 1 ? 'Tomorrow' : `In ${away} days`;
}
const pad = (much: number) => String(much).padStart(2, '0');
/** 1410 is 23:30, and what is after midnight begins again. */
export const clock = (minutes: number) => `${pad(Math.floor(minutes / 60) % 24)}:${pad(minutes % 60)}`;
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
/** by hand: when a day begins for whoever is still up, when an evening does, where what has no hour stands, and how much of one show counts on a day it has several parts */
const MORNING = 5, DUSK = 17 * 60, DINNER = 20 * 60, SEVERAL = 120;
/** From this morning on, or yesterday's for whoever is still up. */
export function weekOf(now = new Date(), days = 7): { from: Date; to: Date } {
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getHours() < MORNING ? 1 : 0), MORNING);
  return { from, to: new Date(from.getFullYear(), from.getMonth(), from.getDate() + days, MORNING) };
}
/**
 * The week that comes, a line for each evening. What starts after midnight still belongs to the evening before. What is out during the day, or
 * has no hour, waits at the start of the evening, one after the other. Parts of one show on one day are one, and what is on at the same time gets a line of its own.
 */
export function eveningsOf(coming: Coming[], now = new Date()): { channels: Channel[]; start: number; cards: One[] } {
  type Found = Slot & { item: MediaView; many: number; day: number; hour?: number };
  const { from, to } = weekOf(now), first = new Date(from.getFullYear(), from.getMonth(), from.getDate()), found = new Map<string, Found>();
  const dayOf = (date: Date) => Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() - first.getTime()) / 86400000);
  for (const { at, on, item } of coming) {
    const date = at ? new Date(at) : dateOf(on), art = picturesOf(item, true)[0];
    if (!date || !art || (at ? date < from || date >= to : dayOf(date) < 0 || dayOf(date) > 6)) continue;
    const late = !!at && date.getHours() < MORNING, day = dayOf(date) - (late ? 1 : 0), hour = at ? minuteOf(date) + (late ? 1440 : 0) : undefined, minutes = Math.max(15, item.runtimeMinutes ?? 60), key = `${day} ${item.showId}`, had = found.get(key);
    if (had) { had.many += 1; had.minutes = Math.min(Math.max(had.minutes, SEVERAL), had.minutes + minutes); had.line = `${had.many} episodes`; continue; }
    found.set(key, { id: item.id, name: item.showTitle ?? nameOf(item), line: item.episodeNumber === 1 ? `Season ${item.seasonNumber} starts` : `Season ${item.seasonNumber}, episode ${item.episodeNumber}`, art, at: hour ?? 0, minutes, item, many: 1, day, hour });
  }
  const all = [...found.values()], timed = ({ hour }: Found) => hour !== undefined && hour >= DUSK;
  const start = Math.floor(Math.min(...all.filter(timed).map(({ at }) => at), DINNER) / 30) * 30, channels: Channel[] = [], cards: One[] = [];
  for (let day = 0; day < 7; day++) {
    const name = day === 0 ? 'Tonight' : day === 1 ? 'Tomorrow' : new Date(first.getFullYear(), first.getMonth(), first.getDate() + day).toLocaleDateString('en-GB', { weekday: 'long' }), lines: Channel[] = [];
    let next = start;
    for (const slot of all.filter((one) => one.day === day).sort((a, b) => Number(timed(a)) - Number(timed(b)) || a.at - b.at)) {
      const { id, line = '', hour, item } = slot;
      if (!timed(slot)) { slot.at = next; next += slot.minutes; }
      const free = lines.find(({ all }) => all.every((one) => one.at + one.minutes <= slot.at || slot.at + slot.minutes <= one.at)), shown = { id, name: slot.name, line, art: slot.art, at: slot.at, minutes: slot.minutes };
      if (free) free.all.push(shown); else lines.push({ name, all: [shown] });
      cards.push({ title: { ...shownOf(item, true), line: `${name}${hour === undefined ? '' : ` ${clock(hour)}`}, ${line.charAt(0).toLowerCase()}${line.slice(1)}` } });
    }
    channels.push(...lines);
  }
  return { channels, start, cards };
}
/** What was watched when, as someone would say it. */
export const watchedIn = (when: string | undefined, now = new Date()) => {
  if (!when) return undefined;
  const date = new Date(when);
  return `Watched in ${date.toLocaleDateString('en-GB', date.getFullYear() === now.getFullYear() ? { month: 'long' } : { month: 'long', year: 'numeric' })}`;
};
/** In turns from each, and nothing twice. */
export function inTurns<Item extends { id: string }>(lists: Item[][], many: number): { item: Item; from: number }[] {
  const seen = new Set<string>(), all: { item: Item; from: number }[] = [];
  for (let at = 0; all.length < many && lists.some((list) => at < list.length); at++) lists.forEach((list, from) => { const item = list[at]; if (item && !seen.has(item.id) && all.length < many) { seen.add(item.id); all.push({ item, from }); } });
  return all;
}

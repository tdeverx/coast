// What you follow, by the day it is on: the weeks of Upcoming and the days of the calendar. No questions and no looks in here.
import { isOf, type Of } from '../narrow';
import type { Coming } from '#lib/recommendations/your-rows.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import { clock, dateOf, minuteOf, type Channel } from '../for-you/cards';
import { picturesOf } from '../pictures';
import { shownOf, type Shown } from '../titles';

/** by hand: when a day begins for whoever is still up, when an evening does, where what has no hour stands, and how much of one show counts on a day it has several parts */
const MORNING = 5, DUSK = 17 * 60, DINNER = 20 * 60, SEVERAL = 120;
/** One thing on a day. `hour` in minutes since its midnight, so what is on after that goes past 1440. */
export type Out = { id: string; item: ShelfItem; name: string; line: string; art: string; minutes: number; hour?: number; many: number };

/** The first day there is: today, or still yesterday for whoever is up. */
export const firstOf = (now = new Date()) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getHours() < MORNING ? 1 : 0));
export const dayAt = (first: Date, day: number) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + day);
/** When a day begins, for whoever asks what is on. */
export const morningOf = (first: Date, day: number) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + day, MORNING);
/** Which day it is on, counted from the first. What starts after midnight still belongs to the evening before. */
export function dayOf({ at, on }: Pick<Coming, 'at' | 'on'>, first: Date): { day: number; hour?: number } | undefined {
  const date = at ? new Date(at) : dateOf(on);
  if (!date) return undefined;
  const late = !!at && date.getHours() < MORNING;
  return { day: Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() - first.getTime()) / 86400000) - (late ? 1 : 0), hour: at ? minuteOf(date) + (late ? 1440 : 0) : undefined };
}

const says: Record<string, string> = { movie: 'Comes out', show: 'A new show', album: 'New album', book: 'New book', comic: 'New comic', game: 'New game' };
/** Everything by its day, in the order it is on. Parts of one show on one day are one. */
export function byDay(coming: Coming[], first: Date): Map<number, Out[]> {
  const days = new Map<number, Out[]>(), had = new Map<string, Out>();
  for (const one of coming) {
    const { item } = one, when = dayOf(one, first), view = 'href' in item ? undefined : item;
    if (!when || when.day < 0) continue;
    const key = `${when.day} ${view?.showId ?? item.id}`, before = had.get(key), minutes = Math.max(15, view?.runtimeMinutes ?? 60); // by hand: an hour where nobody says, and never too short to press
    if (before) { before.many += 1; before.minutes = Math.min(Math.max(before.minutes, SEVERAL), before.minutes + minutes); before.line = `${before.many} episodes`; if (when.hour !== undefined && (before.hour === undefined || when.hour < before.hour)) before.hour = when.hour; continue; }
    const line = view?.kind === 'episode' ? (view.episodeNumber === 1 ? `Season ${view.seasonNumber} starts` : `Season ${view.seasonNumber}, episode ${view.episodeNumber}`) : says[item.kind] ?? 'Comes out';
    const out: Out = { id: item.id, item, name: shownOf(item, true).name, line, art: picturesOf(item, true)[0] ?? '', minutes, hour: when.hour, many: 1 };
    had.set(key, out);
    days.set(when.day, [...(days.get(when.day) ?? []), out]);
  }
  for (const all of days.values()) all.sort((a, b) => (a.hour ?? 0) - (b.hour ?? 0));
  return days;
}
const small = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
/** Its card, with when it is on: `20:00, season 2, episode 3`. The day is said by where it stands, so not on its picture too. */
export const cardOn = ({ item, hour, line }: Out, day = ''): Shown => { const when = [day, hour === undefined ? '' : clock(hour)].filter(Boolean).join(' '); const shown = shownOf(item, true); return { ...shown, facts: { ...shown.facts, comes: undefined }, line: when ? `${when}, ${small(line)}` : line }; };

/** What a day is called: tonight, tomorrow, by its weekday, and further away with its date. */
export const dayName = (first: Date, day: number) => (day === 0 ? 'Tonight' : day === 1 ? 'Tomorrow' : dayAt(first, day).toLocaleDateString('en-GB', { weekday: 'long', ...(day > 6 && { day: 'numeric' }) }));
/** What a week is called: `4 to 10 January`. */
export function weekName(first: Date, week: number): string {
  if (week < 2) return week ? 'Next week' : 'Your week';
  const from = dayAt(first, week * 7), to = dayAt(first, week * 7 + 6), year = to.getFullYear() !== first.getFullYear() ? ` ${to.getFullYear()}` : '', month = (date: Date) => date.toLocaleDateString('en-GB', { month: 'long' });
  return `${from.getDate()}${from.getMonth() === to.getMonth() ? '' : ` ${month(from)}`} to ${to.getDate()} ${month(to)}${week > 8 ? year : ''}`; // by hand: nearer than this nobody asks which year
}
/** Only the movies, or only the shows of it. */
export const only = (days: Map<number, Out[]>, of: Of) => (of ? new Map([...days].map(([day, all]) => [day, all.filter(({ item }) => isOf(item.kind, of))] as const).filter(([, all]) => all.length)) : days);
export type Guided = { channels: Channel[]; start: number; cards: Shown[] };
/**
 * One week as a guide, a line for each evening. What is out during the day, or has no hour, waits at the start of the evening, one after the other.
 * What is on at the same time gets a line of its own.
 */
export function guideOf(days: Map<number, Out[]>, week: number, first: Date): Guided {
  const channels: Channel[] = [], cards: Shown[] = [], timed = ({ hour }: Out) => hour !== undefined && hour >= DUSK, seven = Array.from({ length: 7 }, (_, i) => week * 7 + i);
  const start = Math.floor(Math.min(...seven.flatMap((day) => (days.get(day) ?? []).filter(timed).map(({ hour }) => hour!)), DINNER) / 30) * 30;
  for (const day of seven) {
    const name = dayName(first, day), lines: Channel[] = [];
    let next = start;
    for (const out of [...(days.get(day) ?? [])].sort((a, b) => Number(timed(a)) - Number(timed(b)) || (a.hour ?? 0) - (b.hour ?? 0))) {
      const { id, line, art, minutes } = out, at = timed(out) ? out.hour! : next;
      if (!timed(out)) next += minutes;
      const free = lines.find(({ all }) => all.every((one) => one.at + one.minutes <= at || at + minutes <= one.at)), slot = { id, name: out.name, line, art, at, minutes };
      if (free) free.all.push(slot); else lines.push({ name, all: [slot] });
      cards.push(cardOn(out, name));
    }
    channels.push(...lines);
  }
  return { channels, start, cards };
}
/** The month that begins in this week, or the one the first week is in. */
export function monthIn(first: Date, week: number): { name: string; day: number } | undefined {
  const day = week === 0 ? 0 : Array.from({ length: 7 }, (_, i) => week * 7 + i).find((one) => dayAt(first, one).getDate() === 1);
  if (day === undefined) return undefined;
  const date = dayAt(first, day);
  return { name: date.toLocaleDateString('en-GB', { month: 'long', ...(date.getFullYear() !== first.getFullYear() && { year: 'numeric' }) }), day };
}

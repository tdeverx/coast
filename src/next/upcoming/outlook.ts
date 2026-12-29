// What comes once the hours of Upcoming are over: each show once, by the day its next part is on, and everything else that comes out. No questions and no looks in here.
import type { Airing, Coming } from '#lib/recommendations/your-rows.js';
import type { Slot } from '../for-you/cards';
import { byDay, dayAt, type Out } from '../library/dates';
import { isOf } from '../narrow';
import { written } from 'coastal/plain';

export type Next = Omit<Slot, 'at' | 'minutes'> & { day: number; out: Out };
export type Line = { name: string; network: boolean; later: Next[] };

/** What a day is called. Within a week its weekday is enough. */
export const dayWord = (first: Date, day: number, today: number) => (day === today ? 'Today' : day === today + 1 ? 'Tomorrow' : written(dayAt(first, day), day < today + 7 ? { weekday: 'long' } : { day: 'numeric', month: 'long' }));
const small = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
export const lineOn = (first: Date, day: number, today: number, line: string) => `${dayWord(first, day, today)}, ${small(line)}`;

/**
 * A line for each network, and one for what is on none. `airing` is everything on television, `coming` what someone follows, and what is in both counts once.
 * What has an hour is only in here from `ends` on, since it stands at that hour before. What has none has no other place, so that is in here from `today` on, a day counted from the first.
 * Like the hours before it this goes by the date, so what is on after midnight is on the next day.
 */
export function outlookOf(airing: Airing[], coming: Coming[], first: Date, today: number, ends: number, artOf: (out: Out) => string): Line[] {
  const from = first.getTime() + ends * 60000, networks = new Map<string, string>(), all = new Map<string, Coming>();
  for (const one of [...airing, ...coming]) {
    if (one.network) networks.set(one.item.id, one.network);
    if (!all.has(one.item.id) && (!one.at || new Date(one.at).getTime() >= from)) all.set(one.item.id, one);
  }
  const lines = new Map<string, Line>(), had = new Set<string>();
  for (const [day, outs] of [...byDay([...all.values()], first)].sort(([a], [b]) => a - b)) for (const out of outs) {
    const { item } = out, on = day + Math.floor((out.hour ?? 0) / 1440), show = ('showId' in item && item.showId) || item.id, screen = isOf(item.kind, 'show') || item.kind === 'episode';
    if (on < today || had.has(show)) continue;
    had.add(show);
    const name = screen ? networks.get(item.id) ?? 'Other networks' : 'Events', line = lines.get(name) ?? { name, network: screen && networks.has(item.id), later: [] };
    lines.set(name, line);
    line.later.push({ id: `later ${out.id}`, name: out.name, line: lineOn(first, on, today, out.line), art: artOf(out), day: on, out });
  }
  for (const { later } of lines.values()) later.sort((a, b) => a.day - b.day);
  return [...lines.values()];
}

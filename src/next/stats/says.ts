// What a number means, in the words people use for it. Nothing is asked from here, and nothing is a look.
import type { Face } from 'coastal';
import { written } from 'coastal/plain';
import type { Stats, Time } from '#lib/stats/model.js';
import { many } from '../when';

/** Whoever it is, as they stand in a drawing. Without anyone it is you. */
export type Crowd = { me: Face; people: Stats['people'] };
export const faceOf = ({ me, people }: Crowd, who?: string): Face => { const one = who === undefined ? undefined : people.find(({ id }) => id === who); return who === undefined ? me : { name: one?.name ?? '', art: one?.art }; };
export const nameOf = (crowd: Crowd, who?: string) => (who === undefined ? 'You' : faceOf(crowd, who).name);

const ends: Record<string, string> = { one: 'st', two: 'nd', few: 'rd', other: 'th' }, places = new Intl.PluralRules('en-GB', { type: 'ordinal' });
const words = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth'];
/** `Third`, `12th`. */
export const placed = (n: number) => words[n - 1] ?? `${n}${ends[places.select(n)]}`;

/** A day in as little room as there is: `3 Feb`, or `3 Feb ’24` once that was another year. */
export function dated(at: string, now = new Date()): string {
  const date = new Date(at), year = date.getFullYear();
  return `${written(date, { day: 'numeric', month: 'short' })}${year === now.getFullYear() ? '' : ` ’${String(year).slice(2)}`}`;
}
const start = (at: string | Date) => { const date = new Date(at); return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000; };
/** On how many days they were in it, the first and the last with it. */
export const daysOf = ({ from, to }: Time) => (from && to ? start(to) - start(from) + 1 : undefined);

/** `One hour in 19`, once it is less than half. */
export function partOf(mine: number, all: number, one: string): string {
  const share = mine / all;
  return share > 0.9 ? 'Almost all of it' : share > 0.55 ? 'More than half' : share > 0.45 ? 'About half' : `One ${one} in ${Math.round(all / mine)}`;
}
/** Dollars, as they are said out loud. */
export const dollars = (much: number) => `$${new Intl.NumberFormat('en-GB', { notation: 'compact', compactDisplay: 'long', maximumSignificantDigits: 3 }).format(much)}`;
/** What a movie brought in beside what it took to make. */
export function backAgain(cost: number, made: number): string {
  const times = made / cost, whole = Math.round(times);
  if (times < 0.95) return 'It never made it back';
  if (times < 1.1) return 'Just made it back';
  if (times < 1.8) return 'More than it cost';
  return times < whole - 0.05 ? `Almost ${whole} times back` : times > whole + 0.05 ? `Over ${Math.floor(times)} times back` : `${whole} times back`;
}
/** A long time in a few letters: `42h 10m`. */
export const shortly = (minutes: number) => [minutes >= 60 && `${Math.floor(minutes / 60)}h`, minutes % 60 && `${minutes % 60}m`].filter(Boolean).join(' ') || '0m';
/** The same in words. */
export const spelled = (minutes: number) => { const hours = Math.floor(minutes / 60), rest = minutes % 60; return [hours && many(hours, 'hour'), rest && many(rest, 'minute')].filter(Boolean).join(' and '); };
/** by hand: minutes */
export const asLong = (minutes: number) => (minutes >= 2880 ? `More than ${Math.floor(minutes / 1440)} days` : minutes >= 1440 ? 'More than a day' : minutes >= 480 ? 'More than a night' : 'A few evenings');

/** Where friends are beside you, said of the nearest one, and of the next two under it. `ahead`: how many parts further. */
export function beside(all: { name: string; ahead: number; done?: boolean }[], alone: string): { big: string; line: string } {
  const near = [...all].sort((one, other) => Math.abs(one.ahead) - Math.abs(other.ahead)), says = ({ name, ahead, done }: (typeof all)[number]) => (done ? `${name} is done` : ahead ? `${name} is ${Math.abs(ahead)} ${ahead > 0 ? 'ahead' : 'behind'}` : `${name} is with you`);
  const [first, ...rest] = near.map(says);
  return { big: first!, line: rest.slice(0, 2).join(', ') || alone };
}

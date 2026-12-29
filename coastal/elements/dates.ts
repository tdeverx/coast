import { monthFirst, timed, twice } from './written';

/** Dates, months and times as someone types them: `24 December 2026` or `December 24, 2026`, `December 2026`, `20:30` or `8:30 PM`. They are written the way of whoever's browser it is, and either way is read. Kept as `2026-12-24`, `2026-12` and `20:30`. */
export type DateKind = 'date' | 'month' | 'time';
export type Limits = { min?: string; max?: string; step?: number };
export type Part = 'year' | 'month' | 'day' | 'hour' | 'minute' | 'second' | 'half';

const months = 'January February March April May June July August September October November December'.split(' ');
export const shape = (kind: DateKind) => (kind === 'month' ? 'Month YYYY' : kind === 'time' ? (twice() ? 'H:mm AM' : 'HH:mm') : monthFirst() ? 'Month DD, YYYY' : 'DD Month YYYY');
export const isDate = (kind: string): kind is DateKind => kind === 'date' || kind === 'month' || kind === 'time';
const pad = (value: number, long = 2) => String(value).padStart(long, '0');
const daysIn = (year: number, month: number) => [31, year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 0;
const monthOf = (word: string) => { const at = word.toLowerCase(); return at.length < 3 ? 0 : months.findIndex((name) => name.toLowerCase().startsWith(at === 'sept' ? 'sep' : at)) + 1; };

/** How far along it is, in days, months or seconds, or nothing when there is no such date. */
function count(kind: DateKind, value: string): number | undefined {
  if (kind === 'time') {
    const parts = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(value);
    return parts ? Number(parts[1]) * 3600 + Number(parts[2]) * 60 + Number(parts[3] ?? 0) : undefined;
  }
  const parts = (kind === 'month' ? /^(\d{4})-(\d{2})$/ : /^(\d{4})-(\d{2})-(\d{2})$/).exec(value);
  if (!parts) return undefined;
  const [year, month, day = 1] = parts.slice(1).map(Number);
  if (year < 1 || day < 1 || day > daysIn(year, month)) return undefined;
  return kind === 'month' ? year * 12 + month - 1 : Date.parse(`${value}T00:00:00Z`) / 86400000;
}
/** What was typed, the way it is kept. `''` for nothing, `undefined` when it cannot be read. */
export function read(kind: DateKind, text: string): string | undefined {
  const typed = text.trim();
  if (!typed) return '';
  if (kind === 'time') {
    const parts = /^(\d{1,2})(:\d\d(?::\d\d)?)(?:\s*([ap])\.?m\.?)?$/i.exec(typed), half = parts?.[3]?.toLowerCase(), hour = Number(parts?.[1]);
    if (!parts || (half && (hour < 1 || hour > 12))) return undefined;
    const value = `${pad(half ? (hour % 12) + (half === 'p' ? 12 : 0) : hour)}${parts[2]}`;
    return count(kind, value) === undefined ? undefined : value;
  }
  const turned = kind === 'date' ? /^([a-z]+)\s+(\d{1,2}),?\s+(\d{4})$/i.exec(typed) : null;
  const words = turned ? [typed, turned[2], turned[1], turned[3]] : (kind === 'date' ? /^(\d{1,2})\.?\s+([a-z]+)\s+(\d{4})$/i : /^()([a-z]+)\s+(\d{4})$/i).exec(typed);
  const value = words ? `${words[3]}-${pad(monthOf(words[2]))}${kind === 'date' ? `-${pad(Number(words[1]))}` : ''}` : typed;
  return count(kind, value) === undefined ? undefined : value;
}
/** The way it is said. */
export function say(kind: DateKind, value: string): string {
  if (count(kind, value) === undefined) return value;
  if (kind === 'time') {
    const [hour, minute, second] = value.split(':').map(Number);
    // Seconds are only for something exact, so that stays as it is kept.
    return second === undefined ? timed(new Date(2000, 0, 1, hour, minute)).replace('\u00a0', ' ') : value;
  }
  const [year, month, day] = value.split('-'), name = months[Number(month) - 1];
  return !day ? `${name} ${year}` : monthFirst() ? `${name} ${Number(day)}, ${year}` : `${Number(day)} ${name} ${year}`;
}
/** What is wrong with it, or `''`. */
export function wrong(kind: DateKind, value: string | undefined, { min, max, step }: Limits = {}): string {
  if (value === '') return '';
  const at = value === undefined ? undefined : count(kind, value);
  if (at === undefined) return `Write it as ${shape(kind)}`;
  const low = min ? count(kind, min) : undefined, high = max ? count(kind, max) : undefined;
  if (low !== undefined && at < low) return `${say(kind, min!)} or later`;
  if (high !== undefined && at > high) return `${say(kind, max!)} or earlier`;
  const one = step ?? (kind === 'time' ? 1 : 0);
  if (one && Math.abs((at - (low ?? 0)) % one) > 1e-6) return 'Not one of the steps';
  return '';
}
/** Where each part stands in what is written. */
export function partsOf(kind: DateKind, text: string): { name: Part; start: number; end: number }[] {
  const year = /^\s*\d{4}-/.test(text), turned = /^\s*[a-z]/i.test(text);
  const names: Part[] = kind === 'time' ? (/[ap]/i.test(text) ? ['hour', 'minute', 'half'] : ['hour', 'minute', 'second']) : kind === 'month' ? (year ? ['year', 'month'] : ['month', 'year']) : year ? ['year', 'month', 'day'] : turned ? ['month', 'day', 'year'] : ['day', 'month', 'year'];
  return [...text.matchAll(/[a-z]+|\d+/gi)].flatMap((part, i) => (names[i] ? [{ name: names[i], start: part.index, end: part.index + part[0].length }] : []));
}
/** One part on or back, or nothing when that is past a limit. */
export function stepped(kind: DateKind, value: string, part: Part, by: 1 | -1, limits: Limits = {}): string | undefined {
  if (!value || count(kind, value) === undefined) return undefined;
  let next: string;
  if (kind === 'time') {
    const [hour, minute, second] = value.split(':').map(Number), unit = { hour: 3600, minute: 60 }[part as string] ?? 1;
    const far = by * Math.max(1, Math.ceil((limits.step ?? 60) / unit)), round = (now: number, wide: number) => (now + far + wide) % wide;
    if (part === 'second' && second === undefined) return undefined;
    next = [part === 'hour' ? round(hour, 24) : part === 'half' ? (hour + 12) % 24 : hour, part === 'minute' ? round(minute, 60) : minute, ...(second === undefined ? [] : [part === 'second' ? round(second, 60) : second])].map((one) => pad(one)).join(':');
  } else {
    let [year, month, day = 1] = value.split('-').map(Number);
    if (part === 'day') [year, month, day] = new Date(Date.parse(`${value}T00:00:00Z`) + by * 86400000).toISOString().slice(0, 10).split('-').map(Number);
    else {
      const all = year * 12 + month - 1 + by * (part === 'year' ? 12 : 1);
      year = Math.floor(all / 12); month = (all % 12) + 1;
    }
    if (year < 1 || year > 9999) return undefined;
    next = `${pad(year, 4)}-${pad(month)}${kind === 'date' ? `-${pad(Math.min(day, daysIn(year, month)))}` : ''}`;
  }
  return wrong(kind, next, limits) ? undefined : next;
}

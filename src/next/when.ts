// The one way Coast writes days, times and how many there are, with the words people use. In the order and on the clock of whoever's browser it is, see `written` in the kit. No looks in here.
import { timed, written } from 'coastal/plain';

type At = Date | string | number;
const midnight = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
const other = (date: Date, now: Date) => (date.getFullYear() === now.getFullYear() ? undefined : 'numeric');
/** `2026-03-02`, the day it is where someone is, for asking about it. */
export const today = (now = new Date()) => [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
/** `20:30`. */
export const time = (at: At) => timed(new Date(at));
/** The same from the minutes since midnight. What is after the next one begins again. */
export const clock = (minutes: number) => timed(new Date(2000, 0, 1, Math.floor(minutes / 60) % 24, minutes % 60));
/** `Friday`. */
export const weekday = (at: At, size: 'long' | 'short' = 'long') => written(new Date(at), { weekday: size });
/** `3 March`, with its year when that is not this one. */
export function day(at: At, now = new Date(), month: 'long' | 'short' = 'long') { const date = new Date(at); return written(date, { day: 'numeric', month, year: other(date, now) }); }
/** `Tue 3 Mar`, with its year when that is not this one. */
export function dayInWeek(at: At, now = new Date()) { const date = new Date(at); return written(date, { weekday: 'short', day: 'numeric', month: 'short', year: other(date, now) }); }
/** `3 March 2026`, whatever year it is now. */
export const fullDay = (at: At, month: 'long' | 'short' = 'long') => written(new Date(at), { day: 'numeric', month, year: 'numeric' });
/** `March`, with its year when that is not this one. */
export function month(at: At, now = new Date()) { const date = new Date(at); return written(date, { month: 'long', year: other(date, now) }); }
/** `today`, `yesterday`, `on Friday`, or `on 3 March`. */
export function lately(at: string | Date, now = new Date()): string {
  const date = new Date(at), ago = Math.round((midnight(now) - midnight(date)) / 86400000);
  return ago <= 0 ? 'today' : ago === 1 ? 'yesterday' : `on ${ago < 7 ? weekday(date) : day(date, now)}`;
}
/** by hand: hours in which a time alone can only be the next one, so past midnight it still says enough */
const SOON = 12;
/** When something ends that starts or goes on now, `minutes` long: `at 23:40`, `tomorrow at 14:10`, `on Thursday at 14:20`, or `on 12 January` past the week. */
export function ends(minutes: number, now = new Date()): string {
  const end = new Date(+now + minutes * 60_000), away = Math.round((midnight(end) - midnight(now)) / 86400000);
  if (minutes < SOON * 60 || !away) return `at ${time(end)}`;
  return away === 1 ? `tomorrow at ${time(end)}` : away < 7 ? `on ${weekday(end)} at ${time(end)}` : `on ${day(end, now)}`;
}
/** A moment that is worked out again and again goes on being the one it was, until it is really another. by hand: milliseconds, so a minute never goes back and forth */
export const steady = (before: number | undefined, now: number) => (before !== undefined && Math.abs(now - before) < 20_000 ? before : now);
/** The same alone, as what something is set to: `23:40`, `Tomorrow at 14:10`. */
export const endsAlone = (minutes: number, now = new Date()) => { const said = ends(minutes, now).replace(/^(at|on) /, ''); return said[0]!.toUpperCase() + said.slice(1); };
/** `42m`, `2h`, `9h 42m`. */
export const lasting = (minutes: number) => [minutes >= 60 && `${Math.floor(minutes / 60)}h`, (minutes % 60 || !minutes) && `${minutes % 60}m`].filter(Boolean).join(' ');
/** `1 song`, `12 songs`. */
export const many = (count: number, one: string, more = `${one}s`) => `${count.toLocaleString('en-GB')} ${count === 1 ? one : more}`;
/** `62%`, from a share. Never all of it before it is. */
export const percent = (share: number) => `${Math.floor(share * 100)}%`;

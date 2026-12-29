// The one way Coast writes days, times and how many there are, with the words people use. In the order and on the clock of whoever's browser it is, see `written` in the kit. No looks in here.
import { timed, written } from 'coastal/plain';

type At = Date | string | number;
const midnight = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
const other = (date: Date, now: Date) => (date.getFullYear() === now.getFullYear() ? undefined : 'numeric');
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
/** `1 song`, `12 songs`. */
export const many = (count: number, one: string, more = `${one}s`) => `${count.toLocaleString('en-GB')} ${count === 1 ? one : more}`;

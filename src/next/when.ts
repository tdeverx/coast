// How long ago something was, in the words people use. No looks in here.
import { day } from './title/pages';

const midnight = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
/** `today`, `yesterday`, `on Friday`, or `on 3 March`. */
export function lately(at: string | Date, now = new Date()): string {
  const date = new Date(at), ago = Math.round((midnight(now) - midnight(date)) / 86400000);
  return ago <= 0 ? 'today' : ago === 1 ? 'yesterday' : `on ${ago < 7 ? date.toLocaleDateString('en-GB', { weekday: 'long' }) : day(date, now)}`;
}
/** `1 song`, `12 songs`. */
export const many = (count: number, one: string, more = `${one}s`) => `${count.toLocaleString('en-GB')} ${count === 1 ? one : more}`;

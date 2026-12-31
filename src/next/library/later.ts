// What was kept for later and can't be watched yet: what is on its way, what is not out, and what nobody asked for. No questions and no looks in here.
import type { LaterTitle } from '#lib/screen-pages.js';
import { dateOf } from '../for-you/cards';
import { month } from '../when';

export type Mark = { place: number; label: string };
/** One card. `mark` stands before the first of a day. */
export type Kept = { id: string; mark?: Mark; line?: string };
const firsts = (all: Kept[]): Kept[] => all.map((one, i) => { const before = all[i - 1]?.mark; return before && one.mark && before.place === one.mark.place && before.label === one.mark.label ? { ...one, mark: undefined } : one; });
const asked: Record<NonNullable<LaterTitle['asked']>, string> = { pending: 'Waits for a yes', approved: 'Asked for', processing: 'Downloading', available: 'Almost here' };

export function laterOf(titles: readonly LaterTitle[], now = new Date()) {
  const soon = titles.filter((one) => one.soon), gone = titles.filter((one) => !one.here && !one.soon);
  const dated = soon.flatMap(({ id, on }) => { const date = dateOf(on); return date ? [{ id, date }] : []; }).sort((a, b) => a.date.getTime() - b.date.getTime());
  return {
    coming: gone.filter((one) => one.asked).map(({ id, asked: how }): Kept => ({ id, line: asked[how!] })),
    soon: [...firsts(dated.map(({ id, date }) => ({ id, mark: { place: date.getDate(), label: month(date, now) } }))), ...soon.filter(({ on }) => !on).map(({ id }): Kept => ({ id, line: 'No date yet' }))],
    away: gone.filter((one) => !one.asked).map(({ id, kind }) => ({ id, series: kind === 'show' })),
  };
}

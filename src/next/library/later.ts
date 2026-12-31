// What is still to come: what was kept for later and can't be watched yet, and the next of what someone follows. And what of it nobody asked for. No questions and no looks in here.
import type { RequestMoves } from '#lib/media/request-pages.js';
import type { LaterTitle } from '#lib/screen-pages.js';
import type { MediaView } from '#lib/ui/types.js';
import { dateOf, overDay, type Out } from '../for-you/cards';
import { stages, untilOf } from '../requests/words';
import { month } from '../when';

export type Mark = { place: number; label: string };
/** One card. `mark` stands before the first of a day. `done`: how much of it is in, from 0 to 1, while it downloads. `item`: what is known of it already, for something that was not kept itself. */
export type Kept = { id: string; mark?: Mark; line?: string; done?: number; item?: MediaView };
const firsts = (all: Kept[]): Kept[] => all.map((one, i) => { const before = all[i - 1]?.mark; return before && one.mark && before.place === one.mark.place && before.label === one.mark.label ? { ...one, mark: undefined } : one; });
/** How far your request for a title is, as the sidebar knows it. */
export type Far = { state: NonNullable<LaterTitle['asked']>; moves?: RequestMoves };
/** As on the page of the request. */
const asked: Record<Far['state'], string> = { pending: 'Waits for a yes', approved: stages[2], processing: stages[2], available: 'Almost here' };
/** What stands over a day: how near it is, or its month, with the year where that is another. */
const near = (date: Date, now: Date) => (date < new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7) ? overDay(date, now) : month(date, now));
const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function laterOf(titles: readonly LaterTitle[], now = new Date(), farOf: (title: LaterTitle) => Far | undefined = () => undefined, follows: readonly Out[] = []) {
  const gone = titles.filter((one) => !one.here), told = new Map(gone.map((one) => [one.id, farOf(one)])), stateOf = (one: LaterTitle) => told.get(one.id)?.state ?? one.asked;
  // Something can come in before the day it is out for everyone, and then that says more than the day.
  const moving = gone.flatMap(({ id }) => { const moves = told.get(id)?.moves; return moves ? [{ id, moves }] : []; }).sort((a, b) => b.moves.done - a.moves.done);
  const rest = gone.filter(({ id }) => !told.get(id)?.moves), soon = rest.filter((one) => one.soon), late = rest.filter((one) => !one.soon);
  // What downloads is there once. Of the rest, what comes out says more than that it was kept, so on the same day only that one stands there.
  const loads = new Set(moving.map(({ id }) => id)), out = follows.filter(({ item }) => !loads.has(item.id)), outs = new Set(out.map(({ item }) => item.id)), days = new Set(out.map(({ item, date }) => `${item.showId ?? item.id} ${date.getTime()}`));
  const dated = [...out.map(({ item, date, line }) => ({ id: item.id, date, line, item })), ...soon.flatMap(({ id, on }) => { const date = dateOf(on); return date && !days.has(`${id} ${date.getTime()}`) ? [{ id, date }] : []; })]
    .sort((a, b) => a.date.getTime() - b.date.getTime());
  return {
    /** Nearest first: what comes in now, then by the day it is out, then what nobody can say a day for. */
    coming: [
      ...moving.map(({ id, moves }): Kept => ({ id, done: moves.done, line: upper(untilOf(moves.ends, now) ?? 'downloading') })),
      ...firsts(dated.map(({ date, ...one }) => ({ ...one, mark: { place: date.getDate(), label: near(date, now) } }))),
      ...late.flatMap((one): Kept[] => { const state = stateOf(one); return state && !outs.has(one.id) ? [{ id: one.id, line: asked[state] }] : []; }),
      ...soon.filter(({ on }) => !dateOf(on)).map(({ id }): Kept => ({ id, line: 'No date yet' })),
    ],
    away: late.filter((one) => !stateOf(one)).map(({ id, kind }) => ({ id, series: kind === 'show' })),
  };
}

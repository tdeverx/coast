// What was kept for later and can't be watched yet: what is still to come, and what nobody asked for. No questions and no looks in here.
import type { RequestMoves } from '#lib/media/request-pages.js';
import type { LaterTitle } from '#lib/screen-pages.js';
import { dateOf } from '../for-you/cards';
import { percent, untilOf } from '../requests/words';
import { month } from '../when';

export type Mark = { place: number; label: string };
/** One card. `mark` stands before the first of a day. */
export type Kept = { id: string; mark?: Mark; line?: string };
const firsts = (all: Kept[]): Kept[] => all.map((one, i) => { const before = all[i - 1]?.mark; return before && one.mark && before.place === one.mark.place && before.label === one.mark.label ? { ...one, mark: undefined } : one; });
/** How far your request for a title is, as the sidebar knows it. */
export type Far = { state: NonNullable<LaterTitle['asked']>; moves?: RequestMoves };
/** As on the page of the request. */
const asked: Record<Far['state'], string> = { pending: 'Waits for a yes', approved: 'Asked for', processing: 'Coast is looking for it', available: 'Almost here' };
/** 62%, 20 minutes. Under a poster on a phone there is no room for more. */
const shortOf = ({ done, ends }: RequestMoves, now: Date) => [percent(done), untilOf(ends, now)?.replace(/^about /, '')].filter(Boolean).join(', ');

export function laterOf(titles: readonly LaterTitle[], now = new Date(), farOf: (title: LaterTitle) => Far | undefined = () => undefined) {
  const gone = titles.filter((one) => !one.here), told = new Map(gone.map((one) => [one.id, farOf(one)])), stateOf = (one: LaterTitle) => told.get(one.id)?.state ?? one.asked;
  // Something can come in before the day it is out for everyone, and then that says more than the day.
  const moving = gone.flatMap(({ id }) => { const moves = told.get(id)?.moves; return moves ? [{ id, moves }] : []; }).sort((a, b) => b.moves.done - a.moves.done);
  const rest = gone.filter(({ id }) => !told.get(id)?.moves), soon = rest.filter((one) => one.soon), out = rest.filter((one) => !one.soon);
  const dated = soon.flatMap(({ id, on }) => { const date = dateOf(on); return date ? [{ id, date }] : []; }).sort((a, b) => a.date.getTime() - b.date.getTime());
  return {
    /** Nearest first: what comes in now, then by the day it is out, then what nobody can say a day for. */
    coming: [
      ...firsts(moving.map(({ id, moves }) => ({ id, mark: { place: now.getDate(), label: 'Today' }, line: shortOf(moves, now) }))),
      ...firsts(dated.map(({ id, date }) => ({ id, mark: { place: date.getDate(), label: month(date, now) } }))),
      ...out.flatMap((one): Kept[] => { const state = stateOf(one); return state ? [{ id: one.id, line: asked[state] }] : []; }),
      ...soon.filter(({ on }) => !dateOf(on)).map(({ id }): Kept => ({ id, line: 'No date yet' })),
    ],
    away: out.filter((one) => !stateOf(one)).map(({ id, kind }) => ({ id, series: kind === 'show' })),
  };
}

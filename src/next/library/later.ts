// What was kept for later, by what someone can do with it now: watch it in the time there is, wait for it, or ask for it. No questions and no looks in here.
import { inOrder, type LaterTitle } from '#lib/screen-pages.js';
import { dateOf } from '../for-you/cards';

export type Mark = { place: string | number; label: string };
/** One card. `mark` stands before the first of those that are alike. */
export type Kept = { id: string; mark?: Mark; line?: string };
/** by hand: how much time people say they have, in minutes, with a little over */
const film = (minutes: number): Mark => (minutes < 100 ? { place: 90, label: 'Minutes' } : minutes < 130 ? { place: 2, label: 'Hours' } : { place: 3, label: 'Hours' });
const episode = (minutes: number): Mark => (minutes <= 15 ? { place: 10, label: 'Minutes' } : minutes <= 37 ? { place: 30, label: 'Minutes' } : { place: 1, label: 'Hour' });
const firsts = (all: { id: string; mark?: Mark; line?: string }[]): Kept[] => all.map((one, i) => { const before = all[i - 1]?.mark; return before && one.mark && before.place === one.mark.place && before.label === one.mark.label ? { ...one, mark: undefined } : one; });
const asked: Record<NonNullable<LaterTitle['asked']>, string> = { pending: 'Waits for a yes', approved: 'Asked for', processing: 'Downloading', available: 'Almost here' };

/** `named`: what can be watched and what is missing go from A to Z, without how long it takes in front. */
export function laterOf(titles: LaterTitle[], now = new Date(), named = false) {
  const here = titles.filter(({ here }) => here), by = (kind: LaterTitle['kind'], mark: (minutes: number) => Mark): Kept[] => named ? inOrder(here.filter((one) => one.kind === kind)).map(({ id }) => ({ id })) : firsts(here.filter((one) => one.kind === kind).sort((a, b) => (a.minutes ?? Infinity) - (b.minutes ?? Infinity) || 0).map(({ id, minutes }) => ({ id, mark: minutes ? mark(minutes) : { place: '?', label: 'Nobody says' } })));
  const soon = titles.filter((one) => one.soon), gone = titles.filter((one) => !one.here && !one.soon);
  const dated = soon.flatMap(({ id, on }) => { const date = dateOf(on); return date ? [{ id, date }] : []; }).sort((a, b) => a.date.getTime() - b.date.getTime());
  return {
    movies: by('movie', film), shows: by('show', episode),
    coming: gone.filter((one) => one.asked).map(({ id, asked: how }): Kept => ({ id, line: asked[how!] })),
    soon: [...firsts(dated.map(({ id, date }) => ({ id, mark: { place: date.getDate(), label: date.toLocaleDateString('en-GB', { month: 'long', ...(date.getFullYear() !== now.getFullYear() && { year: 'numeric' }) }) } }))), ...soon.filter(({ on }) => !on).map(({ id }): Kept => ({ id, line: 'No date yet' }))],
    away: (named ? inOrder : (all: LaterTitle[]) => all)(gone.filter((one) => !one.asked)).map(({ id }): Kept => ({ id })),
  };
}

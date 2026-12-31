// When someone is done who starts now and goes on to the end: one title, a season, a whole show or a collection. Nothing is asked from here, and nothing is a look.
import type { MediaView } from '#lib/ui/types.js';
import type { Facts } from '../card/badges';
import { factsOf, nameOf } from '../titles';
import { many } from '../when';
import { placeOf, seasonName } from './pages';
import type { One } from './seasons';

/** One of the things that can be seen to its end from here. */
export type Ending = { id: string; name: string; /** How many it is still, when it is more than one. */ line?: string; /** How long that takes, in minutes. */ minutes: number };
type Since = (id: string) => Partial<Facts> | undefined;

/**
 * What is left of these, in minutes. What still has to come out counts for nothing, and neither does what isn't here to play, unless none of it is.
 * Once all of it is seen it is all of it again. One nobody knows the length of counts as the average of the others, and without any length there is no answer.
 */
export function leftOf(all: MediaView[], since: Since = () => undefined, now = new Date()): { minutes: number; many: number } | undefined {
  const facts = (one: MediaView) => ({ ...factsOf(one, now), ...since(one.id) });
  const out = all.filter((one) => !facts(one).comes), here = out.filter(({ available }) => available), some = here.length ? here : out;
  const fresh = some.filter((one) => !facts(one).watched), rest = fresh.length ? fresh : some;
  const whole = (one: MediaView) => (one.duration || (one.runtimeMinutes ?? 0) * 60) / 60, known = rest.map(whole).filter(Boolean);
  if (!known.length) return;
  const usual = known.reduce((sum, one) => sum + one, 0) / known.length;
  const minutes = rest.reduce((sum, one) => sum + (whole(one) || usual) - (fresh.length && one.progress > 0 && one.duration > one.progress ? one.progress / 60 : 0), 0);
  return { minutes: Math.max(1, Math.round(minutes)), many: rest.length };
}
const ending = (id: string, name: string, all: MediaView[], one: string, since?: Since, now?: Date): Ending | undefined => {
  const left = leftOf(all, since, now);
  return left && { id, name, minutes: left.minutes, line: left.many > 1 ? many(left.many, one) : undefined };
};
/** The same time twice says nothing new: the smallest of the two goes, unless it is the first, which is what plays. */
const told = (all: (Ending | undefined)[]) => all.filter((one): one is Ending => !!one).filter((one, at, some) => !at || at === some.length - 1 || one.minutes !== some[at + 1]!.minutes);

/** A show: the episode that plays next, its season, and the whole show. `all` are those that count, see `counted`. */
export function showEnds(all: One[], which: MediaView | undefined, since?: Since, now?: Date): Ending[] {
  const items = all.map(({ item }) => item), number = which?.seasonNumber ?? undefined, seasons = new Set(items.map(({ seasonNumber }) => seasonNumber)).size > 1;
  return told([
    which && ending(which.id, placeOf(which, seasons), [which], 'episode', since, now),
    seasons && number !== undefined ? ending('season', seasonName(number, which?.seasonTitle), items.filter(({ seasonNumber }) => seasonNumber === number), 'episode', since, now) : undefined,
    ending('show', 'The whole show', items, 'episode', since, now),
  ]);
}
/** A collection: the title that is next, and all of it. */
export const setEnds = (all: MediaView[], which: MediaView | undefined, since?: Since, now?: Date): Ending[] => told([
  which && ending(which.id, nameOf(which), [which], 'title', since, now),
  ending('set', 'The whole collection', all, 'title', since, now),
]);

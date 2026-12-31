// The stats of a movie and of a show, in the order they take turns.
import type { Stats } from '#lib/stats/model.js';
import type { MediaView } from '#lib/ui/types.js';
import { picturesOf } from '../pictures';
import type { One } from '../title/seasons';
import { factsOf } from '../titles';
import { many } from '../when';
import { card, made, money, nights, road, share, some, wall, years } from './pictures';
import type { Crowd } from './says';

const wideOf = (item: MediaView) => picturesOf(item, true)[0], hours = (minutes: number) => (minutes < 60 ? many(minutes, 'minute') : many(Math.round(minutes / 60), 'hour'));
export const ofMovie = (item: MediaView, stats: Stats, crowd: Crowd, cost?: { cost: number; made: number }) => some([
  years(stats.years, picturesOf(item, true).slice(0, 1), 'time', true), money(cost, wideOf(item)), card(stats.times, crowd, wideOf(item), true),
]);

/** `all`: every episode that counts. `at`: where someone is, in episodes. */
export function ofShow(item: MediaView, all: One[], at: number, stats: Stats, crowd: Crowd) {
  const art = wideOf(item), many = new Set(all.map(({ item: one }) => one.seasonNumber)).size > 1;
  // One that nobody has begun yet shows and tells nothing of what is in it, here as in its row.
  const parts = all.map(({ item: one, sealed, seen }, i) => { const number = `${many ? `${one.seasonTitle ?? `Season ${one.seasonNumber}`}, episode` : 'Episode'} ${one.episodeNumber ?? i + 1}`; return { id: one.id, name: sealed ? number : `${number}: ${one.title}`, art: sealed ? art : wideOf(one) ?? art, seen, minutes: ((one.duration || (one.runtimeMinutes ?? item.runtimeMinutes ?? 0) * 60) - (seen ? 0 : one.progress)) / 60, season: one.seasonNumber, out: !factsOf(one).comes }; });
  const left = parts.slice(Math.floor(at)).filter(({ seen, out }) => !seen && out), begun = at > 0 || parts.some(({ seen }) => seen), whole = nights(left), season = left[0]?.season;
  const own = parts.filter(({ seen }) => seen).flatMap((one) => one.art ?? []);
  return some([
    begun && left.length ? whole ?? nights(left.filter((one) => one.season === season), `season ${season}`) : undefined,
    road(parts, at, stats.on, crowd), wall(parts, stats.stars), made(stats.share?.mine ?? 0, [...new Set(own)].slice(-20)), // by hand: as many pictures as there are places for
    share(stats.share, { one: 'hour', says: hours, this: 'This one', all: 'you spent on shows' }, art), years(stats.years, [...new Set(own)].slice(-8), 'episode'), card(stats.times, crowd, art),
  ]);
}

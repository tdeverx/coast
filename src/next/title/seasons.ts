// All of a show in one row and on one line: where you are in it, what is still to come, and when. Nothing is asked from here, and nothing is a look.
import { toGo } from 'coastal';
import type { MediaView } from '#lib/ui/types.js';
import type { Facts } from '../card/badges';
import { dateOf, overDay } from '../for-you/cards';
import { cardOf, picturesOf } from '../pictures';
import { factsOf } from '../titles';
import { placeOf, seasonName, type Detail } from './pages';
import { day } from '../when';

export type Before = { place: number | string; label?: string; /** The page of the show its words name. */ href?: string; art?: string };
export type One = {
  item: MediaView;
  /** Its number, for under a slice, and what it says once it is open. */
  short?: string; line?: string;
  /** Not begun yet, so its picture and its name say nothing before you ask for them. */
  sealed: boolean;
  seen: boolean;
  /** Stands before it as a large number: its season, where that begins, or for the next one to come its day. Never both, side by side they read as one number: a season still to begin has its day in the words over it. */
  season?: Before; day?: Before;
};
/** The number under it already says which season it is. */
const overNumber = (title: string | undefined, number: number) => { const says = `, season ${number}`; return title?.endsWith(says) ? title.slice(0, -says.length) : title; };
const special = ({ seasonNumber }: MediaView) => (seasonNumber ?? 0) <= 0;
/** `since`: what was changed about one after the server gave it. `leads`: whether whoever looks can go to another page from here. */
export function allOf(episodes: MediaView[], seasons: Detail['seasons'], since: (id: string) => Facts | undefined = () => undefined, now = new Date(), leads = true): One[] {
  let of: number | undefined, told = false;
  return episodes.map((item) => {
    const facts = { ...factsOf(item, now), ...since(item.id) }, number = item.seasonNumber ?? 0, begins = number !== of, date = facts.comes && dateOf(item.releaseDate ?? item.firstAiredAt), first = !!date && !told && !special(item);
    of = number; if (first) told = true;
    const season = seasons.find(({ seasonNumber }) => seasonNumber === number)?.item, art = picturesOf(season ?? item, false)[0] ?? picturesOf(item, true)[0];
    const numbered = begins && episodes.length > 1, comes = first && date ? date : undefined;
    return {
      item, short: item.episodeNumber === undefined ? undefined : String(item.episodeNumber),
      line: [item.episodeNumber === undefined ? '' : `Episode ${item.episodeNumber}`, date ? day(date, now) : ''].filter(Boolean).join(', ') || undefined,
      sealed: !facts.watched && !facts.left, seen: !!facts.watched,
      season: numbered ? (special(item) ? { place: '+', label: 'Specials', art } : { place: number, label: comes ? overDay(comes, now, true) : overNumber(item.seasonTitle, number), href: leads && !comes && item.seasonShowId ? `/media/${item.seasonShowId}` : undefined, art }) : undefined,
      day: comes && !numbered ? { place: comes.getDate(), label: overDay(comes, now), art: picturesOf(item, true)[0] } : undefined,
    };
  });
}
/** Those that count: how far you are in a show says nothing about its specials. A show that only has specials counts those. */
export const counted = (all: One[]) => { const most = all.filter(({ item }) => !special(item)); return most.length ? most : all; };
/** How far you are, in episodes: at the one you go on with, a little way into it when you began it, or at the end when you have seen all there is. */
export function reached(all: One[], next?: MediaView | null): number {
  const at = next ? all.findIndex(({ item }) => item.id === next.id) : -1;
  if (at < 0 || all[at]!.seen) return all.findLastIndex(({ seen }) => seen) + 1;
  const { progress, duration } = all[at]!.item;
  return at + (progress > 0 && duration > progress ? progress / duration : 0);
}
/** Where each season begins on the line. */
export const partsOf = (all: One[]) => all.flatMap(({ item }, at) => (at && all[at - 1]!.item.seasonNumber === item.seasonNumber ? [] : [{ at, title: seasonName(item.seasonNumber ?? 0, item.seasonTitle) }]));
/** What is at a place on the line. */
export function episodeAt(all: One[], to: number, many: boolean) {
  const at = Math.min(all.length - 1, Math.max(0, Math.floor(to))), { item, sealed } = all[at]!, rest = all.length - at - 1, art = sealed ? undefined : picturesOf(item, true)[0];
  return { id: item.id, name: sealed ? `Episode ${item.episodeNumber ?? at + 1}` : item.title, line: sealed && !many ? undefined : sealed ? seasonName(item.seasonNumber ?? 0, item.seasonTitle) : placeOf(item, many), art: art && cardOf(art), at: `${at + 1} of ${all.length}`, rest: toGo(rest) };
}

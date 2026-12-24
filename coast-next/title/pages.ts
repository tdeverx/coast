// What the page of a film or a series knows. All of it is something Coast has today. Whatever is not there leaves no gap.
import type { Facts } from '../card/badges';
import type { Featured, IconName, NoteContent } from '../../coastal';
import type { Title } from '../search/brain/library';

type Part = NonNullable<Featured['trailer']>['part'];
export type Episode = { id: string; name: string; art?: string; out?: Date; minutes?: number; story?: string; facts: Facts };
export type Season = { id: string; name: string; episodes: Episode[] };
export type TitlePageOf = {
  /** What is different for you, or now. */
  facts?: Facts;
  /** Out of a series. With only one there is nothing to choose. */
  seasons?: Season[];
  /** Who made it comes first, then who is in it. */
  people?: { name: string; as: string; art?: string }[];
  /** Where friends are with it, or what they made of it. */
  friends?: NoteContent[];
  clips?: { id: string; name: string; art?: string; src: string; /** The part of it that is film, without the bars. */ part?: Part }[];
  /** What it belongs to, in order. */
  set?: { name: string; titles: Title[] };
  /** What others gave it, by where that comes from. */
  scores?: { from: string; value: string }[];
  reviews?: { by: string; says: string; value?: number }[];
  about?: { icon: IconName; label: string; value: string }[];
};

/** Where you go on: what you are in the middle of, else the first one after the last you saw, else the first. */
export function nextOf(seasons: Season[], facts: (episode: Episode) => Facts, now = new Date()): { season: Season; at: number; episode: Episode } | undefined {
  const all = seasons.flatMap((season) => season.episodes.map((episode, at) => ({ season, at, episode })));
  const half = all.find(({ episode }) => facts(episode).left), last = all.findLastIndex(({ episode }) => facts(episode).watched), after = all[last + 1];
  if (half) return half;
  // Seen all there is, or the next one is still to come: there is nothing to go on with.
  if (last >= 0) return after && !(after.episode.out && after.episode.out > now) ? after : undefined;
  return all[0];
}

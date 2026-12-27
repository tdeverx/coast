// What the page of a film or a series makes of what Coast says about it. Nothing is asked from here, and nothing is a look.
import type { CastMember, CatalogueFacts } from '#lib/providers/contracts.js';
import type { MediaView } from '#lib/ui/types.js';
import { factsOf } from '../titles';
import { long } from '../card/badges';

/** What `media/{id}` answers for something that is watched. */
export type Detail = {
  item: MediaView; episodes: MediaView[]; members: MediaView[]; parents: MediaView[]; next: MediaView | null;
  seasons: { mediaId: string; seasonNumber: number; title?: string; item?: MediaView }[];
  cast?: CastMember[]; credits?: NonNullable<CatalogueFacts['credits']>;
  /** Which copies of it there are for you. */
  availability?: { width?: number | null }[];
};
export const screened = (kind: string) => kind === 'movie' || kind === 'show' || kind === 'season' || kind === 'episode' || kind === 'collection';
/** A season and an episode have no page of their own: they stand on the page of their series, chosen. */
export function standsOn({ item, parents }: Detail): { id: string; season?: number; episode?: string } {
  const show = item.kind === 'season' || item.kind === 'episode' ? item.showId ?? parents.find(({ kind }) => kind === 'show')?.id : undefined;
  if (!show) return { id: item.id };
  return { id: show, season: item.seasonNumber ?? undefined, episode: item.kind === 'episode' ? item.id : undefined };
}
export const seasonName = (number: number) => (number === 0 ? 'Specials' : `Season ${number}`);
/** The season to begin with: the one you are in, else the first that is not the specials. */
export const firstSeason = ({ seasons, next }: Pick<Detail, 'seasons' | 'next'>, asked?: number) =>
  seasons.find(({ seasonNumber }) => seasonNumber === (asked ?? next?.seasonNumber)) ?? seasons.find(({ seasonNumber }) => seasonNumber > 0) ?? seasons[0];
/** Where an episode is, as words. With one season the season goes unsaid. */
export const placeOf = ({ seasonNumber, episodeNumber }: Pick<MediaView, 'seasonNumber' | 'episodeNumber'>, many: boolean) =>
  [many && seasonNumber !== undefined && seasonNumber !== null ? seasonName(seasonNumber) : undefined, episodeNumber !== undefined && episodeNumber !== null ? `${many ? 'episode' : 'Episode'} ${episodeNumber}` : undefined].filter(Boolean).join(', ');
export const day = (date: Date, now = new Date()) => date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric' });

/** One line beside the buttons: where you are, or else what there is to know before you press. */
export function noteOf({ item, next, seasons }: Pick<Detail, 'item' | 'next' | 'seasons'>, now = new Date()): string | undefined {
  const facts = factsOf(item, now), left = (minutes?: number) => (minutes ? `${long(minutes)} left` : undefined);
  if (facts.comes) return `Comes ${day(facts.comes, now)}`;
  if (facts.request === 'asked') return 'You asked for it';
  if (facts.request === 'coming') return 'On its way';
  if (!item.available && !next) return 'Not in your library';
  if (next && next.id !== item.id) return [placeOf(next, seasons.filter(({ seasonNumber }) => seasonNumber > 0).length > 1), left(factsOf(next, now).left)].filter(Boolean).join(', ') || undefined;
  return left(facts.left) ?? (item.watched ? (item.kind === 'show' ? 'You are all caught up' : 'You have seen it') : undefined);
}
/** What an episode says for itself at the top. */
export function episodeNote(episode: MediaView, now = new Date()) {
  const facts = factsOf(episode, now);
  return facts.comes ? 'Still to come' : facts.left ? `${long(facts.left)} left` : episode.watched ? 'You have seen it' : !episode.available ? 'Not in your library' : 'Not seen yet';
}

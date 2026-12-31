// What the page of a film or a series makes of what Coast says about it. Nothing is asked from here, and nothing is a look.
import type { CastMember, CatalogueFacts } from '#lib/providers/contracts.js';
import type { MakerKind } from '#lib/media/makers.js';
import type { MediaView } from '#lib/ui/types.js';
import { factsOf } from '../titles';
import { long } from '../card/badges';
import { day, ends } from '../when';

/** What `media/{id}` answers for something that is watched. */
export type Detail = {
  item: MediaView; episodes: MediaView[]; members: MediaView[]; parents: MediaView[]; next: MediaView | null;
  seasons: { mediaId: string; seasonNumber: number; title?: string; item?: MediaView }[];
  /** The collections it is in, each with all of its titles in order. */
  collections?: { id: string; title: string; items: MediaView[] }[];
  cast?: CastMember[]; credits?: NonNullable<CatalogueFacts['credits']>;
  /** The network of a show or the studio of a movie, the first that is named. */
  maker?: { kind: MakerKind; name: string };
  /** Which copies of it there are for you. */
  availability?: { width?: number | null }[];
};
export const screened = (kind: string) => kind === 'movie' || kind === 'show' || kind === 'season' || kind === 'episode' || kind === 'collection';
/** The show a season or an episode is of. */
export const showOf = ({ item, parents }: Pick<Detail, 'item' | 'parents'>) => (item.kind === 'season' || item.kind === 'episode' ? item.showId ?? parents.find(({ kind }) => kind === 'show')?.id : undefined);
/** A season has no page of its own: it stands on the page of its show, whose row then begins there. */
export function standsOn(detail: Detail): { id: string; season?: number } {
  const { item } = detail, show = item.kind === 'season' ? showOf(detail) : undefined;
  return show ? { id: show, season: item.seasonNumber ?? undefined } : { id: item.id };
}
/** One that is a title of its own goes by that. */
export const seasonName = (number: number, title?: string) => title ?? (number === 0 ? 'Specials' : `Season ${number}`);
/** Where an episode is, as words. With one season the season goes unsaid. */
export const placeOf = ({ seasonNumber, seasonTitle, episodeNumber }: Pick<MediaView, 'seasonNumber' | 'seasonTitle' | 'episodeNumber'>, many: boolean) =>
  [many && seasonNumber !== undefined && seasonNumber !== null ? seasonName(seasonNumber, seasonTitle) : undefined, episodeNumber !== undefined && episodeNumber !== null ? `${many ? 'episode' : 'Episode'} ${episodeNumber}` : undefined].filter(Boolean).join(', ');

/** When it is over for whoever presses play now, after what else there is to say. Nothing without the right to play, or where it isn't here. */
function over(said: string | undefined, which: MediaView, now: Date, plays: boolean) {
  const { takes } = factsOf(which, now);
  return !plays || !takes ? said : said ? `${said}, over ${ends(takes, now)}` : `Over ${ends(takes, now)}`;
}
/** The same line with why it suits someone in front, where it says nothing but when it is over. Whatever else it says comes first. */
export function because(why: string | undefined, note?: string) {
  if (!note) return why;
  if (why?.endsWith('…')) return `${why} ${note}`;
  return why && note.startsWith('Over ') ? `${why}, o${note.slice(1)}` : note;
}
/** One line beside the buttons: where you are, or else what there is to know before you press. `plays`: someone may play it, so it says when it is over. */
export function noteOf({ item, next, seasons }: Pick<Detail, 'item' | 'next' | 'seasons'>, now = new Date(), plays = false): string | undefined {
  const facts = factsOf(item, now), left = (minutes?: number) => (minutes ? `${long(minutes)} left` : undefined);
  if (facts.comes) return `Comes ${day(facts.comes, now)}`;
  if (facts.request === 'asked') return 'You asked for it';
  if (facts.request === 'coming') return 'On its way';
  if (!item.available && !next) return 'Not in your library';
  if (next && next.id !== item.id) return over([placeOf(next, seasons.filter(({ seasonNumber }) => seasonNumber > 0).length > 1), left(factsOf(next, now).left)].filter(Boolean).join(', ') || undefined, next, now, plays);
  if (item.watched && !facts.left) return item.kind === 'show' ? 'You are all caught up' : 'You have seen it';
  return over(left(facts.left), item, now, plays);
}
/** What an episode says for itself at the top. */
export function episodeNote(episode: MediaView, now = new Date(), plays = false) {
  const facts = factsOf(episode, now);
  return facts.comes ? 'Still to come' : facts.left ? over(`${long(facts.left)} left`, episode, now, plays) : episode.watched ? 'You have seen it' : !episode.available ? 'Not in your library' : over('Not seen yet', episode, now, plays);
}

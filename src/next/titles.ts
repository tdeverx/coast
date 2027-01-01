// A title as Coast's server gives it, turned into what a card and the hero show. No looks in here.
import type { Face, Fact, Featured } from 'coastal';
import { isWide, picturesOf, thumbsOf } from './pictures';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { Thing } from './card/menu/catalogue-offers';
import { thingOf } from './card/menu/catalogue-shape';
import type { MediaCardPresentation, MediaView } from '#lib/ui/types.js';
import type { WorkSocial } from '#lib/ui/social-enrichment.js';
import { long, type Facts, type Made } from './card/badges';
import { resolveTopics } from '#lib/topics.js';
import { topicFacts } from './page/facts';
import { passed } from './page/kept';
import { seasonName } from './title/pages';
import { day, many } from './when';

export type Shown = {
  id: string; name: string; tall: string; wide: string;
  /** Every picture to try for each shape, best first, see `picturesOf`. `tall` and `wide` are the first of them. */
  talls: string[]; wides: string[];
  /** The same for a card that lies down, see `thumbsOf`. */
  thumbs: string[];
  /** Which episode, or who made it. */
  line?: string;
  kind: Made; href: string; facts: Facts;
  /** Not in the library, so there is nothing to play. */
  away: boolean;
  /** As the server gave it, for its menu. Only what Coast knows whole has one. */
  item?: MediaView;
  /** A game, a book, a comic or music, for the menu those have. */
  thing?: Thing;
};

const made: Record<string, Made> = { movie: 'film', show: 'series', season: 'season', episode: 'episode', collection: 'collection', album: 'album', track: 'track', artist: 'artist', book: 'book', comic: 'comic', game: 'game' };
export const madeOf = (kind: string): Made => made[kind] ?? 'film';
const whole = (item: ShelfItem): item is MediaView => !('href' in item);
const requests: Record<string, Facts['request']> = { Pending: 'asked', Accepted: 'coming', 'In progress': 'coming', Processing: 'coming', Available: 'ready', Declined: 'declined' };

/** What is different for you, or now. Friends and the taste match come later, for all cards in sight at once. */
export function factsOf(item: ShelfItem, now = new Date()): Facts {
  if (!whole(item)) return { request: requests[item.captionStatus?.label ?? ''] };
  const left = item.progress > 0 && item.duration > item.progress && !item.watched ? Math.max(1, Math.round((item.duration - item.progress) / 60)) : undefined;
  const behind = item.kind === 'show' && item.completedEpisodes && item.totalEpisodes ? Math.max(0, item.totalEpisodes - item.completedEpisodes) : undefined;
  const total = item.duration || (item.runtimeMinutes ?? 0) * 60, takes = item.available && (item.kind === 'movie' || item.kind === 'episode') && total ? Math.max(1, Math.round((total - (left ? item.progress : 0)) / 60)) : undefined;
  const seen = item.completedEpisodes && item.totalEpisodes ? { done: Math.min(item.completedEpisodes, item.totalEpisodes), of: item.totalEpisodes } : undefined;
  const out = item.releaseDate ?? item.firstAiredAt, comes = out ? new Date(out) : undefined;
  return {
    rating: item.rating ?? undefined, left, share: left ? item.progress / item.duration : undefined, takes, behind, seen,
    request: requests[item.captionStatus?.label ?? ''],
    comes: comes && comes > now ? comes : undefined,
    watched: item.watched, saved: item.watchlist,
  };
}

/**
 * A collection by the name people call it: the word at the end that only says what it is goes, here and nowhere in what is
 * kept, so the search still finds it by all of it. Only that one word, at the end, and never when nothing would be left.
 */
export const nameOf = (item: { kind: string; title: string }): string => {
  if (item.kind !== 'collection') return item.title;
  return item.title.replace(/\s*(?:[-–—:]\s*)?(?:\(collection\)|\[collection\]|collection)\s*$/i, '').trim() || item.title;
};

/** `episode`: it stands for one episode, so the series names it and the episode is the line under it. */
export function shownOf(item: ShelfItem, episode = false): Shown {
  const view = whole(item) ? item : undefined;
  const series = episode && view?.kind === 'episode' ? view.showTitle : undefined;
  const talls = picturesOf(item, false), wides = picturesOf(item, true);
  const at = view?.seasonNumber !== undefined && view.episodeNumber !== undefined ? `Season ${view.seasonNumber}, episode ${view.episodeNumber}` : undefined;
  const shown: Shown = {
    id: item.id, name: series ?? item.captionTitle ?? nameOf(item),
    tall: talls[0] ?? '', wide: wides[0] ?? '', talls, wides, thumbs: thumbsOf(item),
    line: series ? at ?? item.title : item.captionSubtitle ?? (view?.kind === 'episode' ? at : undefined) ?? (item.year ? String(item.year) : undefined),
    kind: madeOf(item.kind), href: whole(item) ? `/media/${item.id}` : item.href,
    facts: factsOf(item), away: view ? !view.available : false, item: view, thing: thingOf(item),
  };
  // Whoever presses it finds this at the top of its page at once.
  passed(shown);
  return shown;
}

const kinds: Record<string, string> = { movie: 'Movie', show: 'Show', collection: 'Collection' };
/** A remote result may have provider genres only. Local titles also have tag evidence. */
export const screenTopics = (item: Pick<MediaView, 'genres' | 'topics'>) => item.topics ?? resolveTopics({ genres: item.genres }).map(topic => topic.name);
/** What the hero shows of it. Only what there is. `leads`: what it is and its genres go to their own pages, for whoever may open those. */
export const heroOf = (item: MediaView, more: Pick<Featured, 'note' | 'trailer'> = {}, leads = false): Featured => ({
  id: item.id, name: nameOf(item), logo: item.logo ?? undefined, art: picturesOf(item, true, 'whole'), story: item.overview ?? undefined,
  facts: [leads && (item.kind === 'movie' || item.kind === 'show') ? { label: kinds[item.kind]!, href: `/discover?kind=${item.kind}` } : kinds[item.kind] ?? '', item.year ? String(item.year) : '', item.runtimeMinutes ? long(item.runtimeMinutes) : '', item.certification ?? '', ...topicFacts(screenTopics(item), leads)].filter(Boolean),
  ...more,
});

/** An episode: over its name its show, its season and its place in that. Its place leads to where it is in the row of its show. `to`: where the season is, once that is known. */
export function episodeHero(item: MediaView, more: Pick<Featured, 'note'> = {}, leads = false, to: { season?: string } = {}): Featured {
  const out = item.releaseDate ?? item.firstAiredAt, { seasonNumber: season, episodeNumber: number } = item;
  const path: Fact[] = [
    ...(item.showTitle ? [{ label: item.showTitle, href: item.showId ? `/media/${item.showId}` : undefined }] : []),
    ...(season === undefined || season === null ? [] : [{ label: seasonName(season).toLowerCase(), href: to.season && `/media/${to.season}` }]),
    ...(number === undefined || number === null ? [] : [{ label: `episode ${number}`, href: item.showId ? `/media/${item.showId}?at=${item.id}` : undefined }]),
  ];
  return {
    id: item.id, name: item.title, art: picturesOf(item, true, 'whole'), story: item.overview ?? undefined,
    path: path.map((one, i) => ({ ...one, label: i ? one.label : one.label.charAt(0).toUpperCase() + one.label.slice(1) })).map((one) => (leads && one.href ? one : one.label)),
    facts: [out ? day(new Date(out)) : '', item.runtimeMinutes ? long(item.runtimeMinutes) : ''].filter(Boolean), ...more,
  };
}

/** One beside it that someone has not begun: where it is and no more, like in the row of its show. `place` is what it is called until then. */
export const sealedHero = (one: Featured, place: string): Featured => ({ ...one, name: place, sealed: true, story: undefined });

/** The same of a book, a comic or a game, by its card. What has only a cover shows that. */
export function workHero(item: MediaCardPresentation, more: Partial<Featured> = {}): Featured {
  const reads = item.kind === 'book' || item.kind === 'comic', art = picturesOf(item, !reads, 'whole'), wide = !reads && isWide(item);
  const at = item.trackingProgress, left = at?.unit === 'pages' && at.value && at.total && !item.watched ? Math.max(0, at.total - at.value) : undefined;
  return {
    id: item.id, name: item.title, logo: wide ? item.logo ?? undefined : undefined, path: item.captionSubtitle, facts: item.year ? [String(item.year)] : undefined,
    ...(wide ? { art } : art[0] ? { cover: { art: art[0], as: item.kind === 'comic' ? 'comic' as const : 'book' as const } } : {}),
    note: item.watched ? (reads ? 'You read this one' : 'You finished it') : left ? `Page ${at!.value}, ${left} to go` : at?.unit === 'pages' && at.value ? `Page ${at.value}` : undefined, ...more,
  };
}

/** What the whole screen says of the one that comes next. An episode stands under the logo of its show. Without one its own name is the large one, like on its page. `left` is how long until it starts by itself, in seconds. */
export function upNextOf(next: MediaView, left?: number): Featured {
  const hero = heroOf(next, { note: left === undefined ? undefined : left < 1 ? 'Starts now' : `Starts in ${many(Math.ceil(left), 'second')}` });
  if (next.kind !== 'episode') return hero;
  const facts = [next.seasonNumber === undefined ? '' : seasonName(next.seasonNumber), next.episodeNumber === undefined ? '' : `Episode ${next.episodeNumber}`, next.runtimeMinutes ? long(next.runtimeMinutes) : ''].filter(Boolean);
  return hero.logo && next.showTitle ? { ...hero, name: next.showTitle, part: next.title, facts } : { ...hero, path: next.showTitle, facts };
}

export const facesOf = (social: WorkSocial | undefined): Face[] | undefined => social?.friends.map(({ username, avatar }) => ({ name: username, art: avatar ?? undefined }));

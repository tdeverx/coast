// What the search can find and in which order it stands. No looks and no asking in here, so all of it can be tested.
import type { ComponentProps } from 'svelte';
import type { IconName, Segmented, Turned } from 'coastal';
import { rankSearch } from '#lib/search.js';
import { searchSurface, type SearchSurface } from '#lib/search-selection.js';
import { canRequestSeason, requestSeasonStatus, type RequestDestination } from '#lib/media/requests.js';
import { statusLabels } from '#lib/social/status.js';
import type { FriendEntry } from '#lib/social/model.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { MediaView } from '#lib/ui/types.js';
import { long } from '../card/badges';
import { shownOf } from '../titles';

type Option = ComponentProps<typeof Segmented>['options'][number];
/** For what is set right here. Nothing is yet: settings come to the search later. */
export type Control =
  | { type: 'switch'; on: boolean; set: (on: boolean) => void }
  | { type: 'choice'; value: string; options: Option[]; set: (value: string) => void }
  | { type: 'slider'; value: number; set: (value: number) => void };

export type Title = {
  id: string; kind: string; medium: SearchSurface; name: string; original?: string; by?: string; year?: number;
  /** In the library, or only known. */
  here: boolean;
  /** Opens in Coast's reader. */
  reads?: string;
  /** How far in you are, 0 to 1, and the minutes that are left. */
  done?: number; left?: number;
  tall: string; wide: string;
  /** Its page in Coast, or outside when there is none. */
  href: string;
  /** Whether it is kept for later. Not known: it cannot be. */
  saved?: boolean;
  /** Which one it is on TMDB. */
  tmdb?: string;
  /** Something that can be asked for: a film or a series that is not here. */
  asks: boolean;
};
export type Person = { id: string; name: string; art?: string; on: string; status?: { label: string; tone?: 'success' | 'warning' | 'danger' } };

export type Item = {
  id: string; name: string; note?: string; icon: IconName;
  kind: 'title' | 'page' | 'collection' | 'person' | 'action' | 'setting' | 'outside';
  /** How much room it takes: a quarter of the line, half of it, one line, a row with a picture, or the big one. */
  fit?: 'tile' | 'half' | 'line' | 'row' | 'banner';
  title?: Title; person?: Person;
  /** What else it answers to. */
  also?: string;
  /** Set right here, in the bar. */
  control?: Control;
  /** Where it leads outside Coast. */
  href?: string;
  /** Where it leads in Coast. */
  to?: string;
  /** A second thing to press, at the end of the cell. */
  aside?: { name: string; icon: IconName; run: () => void };
  /** Said once, above the first of its sort. */
  above?: string;
  /** A place to search in. Picked, nothing is listed until something is typed. */
  bare?: boolean;
  /** Asks for its card, while only its name is known. */
  needs?: () => void;
  /** Its own picture, wide, for a place. */
  art?: string;
  /** What is in it by what was typed, for a place that knows more than a list. */
  find?: (text: string) => Item[];
  /** What comes after it, and what has to be asked for before that is known. */
  next?: () => Item[];
  enter?: () => void;
  run?: () => void;
  /** Done without closing the bar. */
  stay?: boolean;
};

export const iconOf: Record<SearchSurface, IconName> = { watch: 'film', listen: 'headphones', read: 'book', play: 'gamepad' };
const kindNames: Record<string, string> = { show: 'Show', movie: 'Movie', collection: 'Collection', album: 'Album', artist: 'Artist', track: 'Song', book: 'Book', comic: 'Comic', game: 'Game' };
export const about = (title: Title) => [title.by ?? kindNames[title.kind], title.year].filter(Boolean).join(', ');
export const noteOf = (title: Title) => (title.left ? `${long(title.left)} left` : about(title));

const whole = (item: ShelfItem): item is MediaView => !('href' in item);
/** An answer of the server as the search knows it. */
export function titleOf(item: ShelfItem): Title {
  const view = whole(item) ? item : undefined, { name, tall, wide, href, facts, thing } = shownOf(item);
  const part = view && !view.watched && view.progress > 0 && view.duration > view.progress ? view.progress / view.duration : undefined;
  return {
    id: item.id, kind: item.kind, medium: searchSurface(item.kind) ?? 'watch', name, original: view?.originalTitle ?? (view && name !== view.title ? view.title : undefined),
    by: view ? undefined : item.captionCredits?.map((one) => one.name).join(', ') || item.captionSubtitle, year: item.year ?? undefined,
    here: item.available === true, reads: thing?.available && (thing.kind === 'book' || thing.kind === 'comic') ? thing.workId : undefined, done: part, left: view?.kind === 'movie' ? facts.left : undefined, tall, wide, href,
    saved: view && view.kind !== 'collection' ? view.watchlist : undefined, tmdb: view?.tmdbId,
    asks: !!view?.tmdbId && !view.available && (view.kind === 'movie' || view.kind === 'show'),
  };
}

const tones = { online: 'success', away: 'warning', busy: 'danger' } as const;
export const personOf = ({ userId, username, avatar, activityStatus }: Pick<FriendEntry, 'userId' | 'username' | 'avatar' | 'activityStatus'>): Person => ({
  id: userId, name: username, art: avatar ?? undefined, on: statusLabels[activityStatus],
  status: activityStatus === 'offline' ? undefined : { label: statusLabels[activityStatus], tone: tones[activityStatus] },
});

const ask = encodeURIComponent, at: Record<string, string> = { movie: 'movie', show: 'tv', collection: 'collection' };
/** Where something can be looked up that is not here. */
const sources: Record<SearchSurface, { name: string; find: (text: string) => string }> = {
  watch: { name: 'TMDB', find: (text) => `https://www.themoviedb.org/search?query=${ask(text)}` },
  listen: { name: 'MusicBrainz', find: (text) => `https://musicbrainz.org/search?type=release_group&query=${ask(text)}` },
  read: { name: 'Open Library', find: (text) => `https://openlibrary.org/search?q=${ask(text)}` },
  play: { name: 'IGDB', find: (text) => `https://www.igdb.com/search?q=${ask(text)}` },
};
export const sourceOf = (medium: SearchSurface) => sources[medium];
/** The very page of a title there, or else a search for its name. */
export const lookOf = ({ medium, kind, tmdb, name }: Title) => (medium === 'watch' && tmdb && at[kind] ? `https://www.themoviedb.org/${at[kind]}/${ask(tmdb)}` : sources[medium].find(name));

/** What it stands under. Every type has its own part, so the pictures in one have one shape and their names line up. */
const types: Record<string, string> = { movie: 'Movies', show: 'Shows', season: 'Seasons', episode: 'Episodes', album: 'Music', artist: 'Music', track: 'Music', book: 'Books', comic: 'Comics', game: 'Games', collection: 'Collections' };
const partOf = ({ kind, title }: Item) => (title ? types[title.kind] ?? 'More' : kind === 'person' ? 'People' : 'In Coast');
/** How many of one part before the next has its turn. */
const most = (part: string) => (part === 'People' || part === 'In Coast' ? 4 : 3);
/** The best answer is the big one, when there is a picture to be big with. The rest stands by type, the one with the best answer first. */
function split(list: Item[]): Item[] {
  const best = list[0]?.kind === 'title' && list[0].title?.wide ? { ...list[0], fit: 'banner' as const } : undefined, parts = new Map<string, Item[]>();
  for (const item of best ? list.slice(1) : list) {
    const part = partOf(item), all = parts.get(part) ?? [];
    if (all.length < most(part)) parts.set(part, [...all, all.length ? item : { ...item, above: part }]);
  }
  return [...(best ? [best] : []), ...[...parts.values()].flat()];
}
const wordsOf = (item: Item) => [item.name, item.also, item.title?.original, item.title?.by].filter(Boolean).join(' ');
const ranked = (list: Item[], text: string) => rankSearch(list.map((item) => ({ item, title: item.name, originalTitle: item.title?.original, authors: item.title?.by ? [item.title.by] : [], captionSubtitle: item.also })), text).map(({ item }) => item);

/**
 * Everything it found, in order: the best answer, then what is here by type, then what is not in the library, and last a way to go on looking.
 * The server says which titles fit, also by a name they have elsewhere, so those stay. Only while they are the answer to what was typed `before` are they looked through here.
 * What is not in the library waits until all of it is in (`busy`), so nothing jumps and the keys never stand on what cannot be seen.
 */
export function arrange(text: string, { known, here, away, before = false, busy = false, onward }: { known: Item[]; here: Item[]; away: Item[]; before?: boolean; busy?: boolean; onward?: Item }): Item[] {
  const fits = (item: Item) => matches(wordsOf(item), text), still = (list: Item[]) => (before ? list.filter(fits) : list);
  const inside = ranked([...known.filter(fits).map((item): Item => (item.fit === 'half' ? { ...item, fit: 'line' } : item)), ...still(here)], text);
  const outside = busy ? [] : [...ranked(still(away), text).slice(0, 3), ...(onward ? [onward] : [])];
  if (outside[0]) outside[0] = { ...outside[0], above: 'Not in your library' };
  return [...split(inside), ...outside];
}

const spans = { tile: 1, half: 2, line: 4, row: 4, banner: 4 };
/** The lines as they stand on the screen, so up and down go where they look like they go. */
export function linesOf(list: readonly Pick<Item, 'fit' | 'above'>[]) {
  const lines: number[][] = []; let room = 0;
  list.forEach((item, i) => {
    const span = spans[item.fit ?? 'line'];
    if (span > room || item.above) { lines.push([]); room = 4; }
    lines.at(-1)!.push(i); room -= span;
  });
  return lines;
}

/** Every word has to be there, at the start of a word, or nearly, for a slip of the finger. */
export function matches(text: string, query: string) {
  const words = plain(text).split(' ');
  return plain(query).split(' ').every((term) => words.some((word) => word.startsWith(term) || term.length > 4 && near(word.slice(0, term.length + 1), term)));
}
const plain = (text: string) => text.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, '').trim();
function near(a: string, b: string) {
  if (a[0] !== b[0]) return false;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1]! + 1, row[j]! + 1, row[j - 1]! + Number(a[i - 1] !== b[j - 1])); row = next; }
  return Math.min(...row.slice(-2)) <= 1;
}

/** Where a title is asked for without anyone choosing: the first that takes it, in the usual quality before 4K, as the classic dialog starts out. */
export type Way = { instanceId: string; is4k: boolean; seasons: { number: number; open: boolean; says?: string }[] };
/** `asked`: nothing is left to ask for because someone did. `closed`: there is nowhere to ask. */
export function wayOf(places: readonly RequestDestination[]): Way | 'asked' | 'closed' {
  for (const is4k of [false, true]) for (const { id, variants } of places) {
    const variant = is4k ? variants.fourK : variants.standard;
    if (variant?.requestable) return { instanceId: id, is4k, seasons: variant.seasons.filter(({ number }) => number > 0).map((season) => ({ number: season.number, open: canRequestSeason(variant, season), says: requestSeasonStatus(season) })) };
  }
  return places.some(({ variants }) => variants.standard?.requested || variants.fourK?.requested) ? 'asked' : 'closed';
}

/** A page someone was on, how far down, and where it came in from. */
export type Step = { href: string; name: string; top: number; came?: Turned['side'] };
/** What tells one page from another. Lists have one address, and each is a page of its own. So is what someone did, which has the address of their profile. */
export const pathOf = (href: string) => { const { pathname, searchParams } = new URL(href, 'http://coast'); return pathname === '/lists' ? `${pathname} ${searchParams.get('view') ?? 'watchlist'}` : pathname.startsWith('/profile/') && searchParams.get('view') === 'history' ? `${pathname} history` : pathname; };
/** The way here after going on. Going to where you came from is going back. A page the menu leads to straight away is where every way starts, so none leads back from it. */
export function trailed(trail: readonly Step[], from: Step, to: string, core: readonly string[]): Step[] {
  if (pathOf(from.href) === pathOf(to)) return [...trail];
  if (core.some((one) => pathOf(one) === pathOf(to))) return [];
  const last = trail.at(-1);
  return last && pathOf(last.href) === pathOf(to) ? trail.slice(0, -1) : [...trail, from];
}

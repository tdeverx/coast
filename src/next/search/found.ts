// What the search can find and in which order it stands. No looks and no asking in here, so all of it can be tested.
import type { ComponentProps } from 'svelte';
import type { IconName, Segmented, Turned } from 'coastal';
import type { SearchPerson } from '#lib/search-answer.js';
import { rankSearch, searchScore, type SearchLabels } from '#lib/search.js';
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
  id: string; /** The same thing where a service calls it something else. */ work?: string; kind: string; medium: SearchSurface; name: string; original?: string; by?: string; year?: number;
  /** In the library, or only known. */
  here: boolean;
  /** They have something with it: seen, begun, kept or liked, in the library or not. */
  mine: boolean;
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
export type Person = { id: string; name: string; /** What their page goes by, where that isn't their name. */ page?: string; art?: string; on: string; status?: { label: string; tone?: 'success' | 'warning' | 'danger' } };

export type Item = {
  id: string; name: string; note?: string; icon: IconName;
  kind: 'title' | 'page' | 'collection' | 'person' | 'credit' | 'action' | 'setting' | 'outside';
  /** How much room it takes: a quarter of the line, half of it, one line, a row with a picture, or the big one. */
  fit?: 'tile' | 'half' | 'line' | 'row' | 'banner';
  title?: Title; person?: Person;
  /** What else it answers to. */
  also?: string;
  /** Whole names it answers to as well. One word of a longer one is not enough, or "friend" would find a theme for "gay friend". */
  names?: readonly string[];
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
  /** What was typed goes along into it, and this is what it is called there. */
  keeps?: string;
  /** What is known outside is looked up in it too, of this medium. */
  medium?: SearchSurface;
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
export function titleOf(item: ShelfItem, mine = false): Title {
  const view = whole(item) ? item : undefined, { name, tall, wide, href, facts, thing } = shownOf(item);
  const part = view && !view.watched && view.progress > 0 && view.duration > view.progress ? view.progress / view.duration : undefined;
  return {
    id: item.id, work: 'workId' in item ? item.workId : undefined, kind: item.kind, medium: searchSurface(item.kind) ?? 'watch', name, original: view?.originalTitle ?? (view && name !== view.title ? view.title : undefined),
    by: view ? undefined : item.captionCredits?.map((one) => one.name).join(', ') || item.captionSubtitle, year: item.year ?? undefined,
    here: item.available === true, mine, reads: thing?.available && (thing.kind === 'book' || thing.kind === 'comic') ? thing.workId : undefined, done: part, left: view?.kind === 'movie' ? facts.left : undefined, tall, wide, href,
    saved: view && view.kind !== 'collection' ? view.watchlist : undefined, tmdb: view?.tmdbId,
    asks: !!view?.tmdbId && !view.available && (view.kind === 'movie' || view.kind === 'show'),
  };
}

const tones = { online: 'success', away: 'warning', busy: 'danger' } as const;
export const personOf = ({ userId, username, page, avatar, activityStatus }: Pick<FriendEntry, 'userId' | 'username' | 'page' | 'avatar' | 'activityStatus'>): Person => ({
  id: userId, name: username, page: page ?? undefined, art: avatar ?? undefined, on: statusLabels[activityStatus],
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
export const partOf = ({ kind, title }: Item) => (title ? types[title.kind] ?? 'More' : kind === 'person' || kind === 'credit' ? 'People' : 'In Coast');
/** How many of one part before the next has its turn. */
const most = (part: string) => (part === 'People' || part === 'In Coast' ? 4 : 3);
/** A type with more than there is room for ends on a line that leads to all of it. `out`: what is not in the library. */
export type More = (part: string, many: number, out: boolean) => Item;
/** By type, the one with the best answer first. */
function byPart(list: Item[], more: More | undefined, out = false): Item[] {
  const parts = new Map<string, Item[]>();
  for (const item of list) { const part = partOf(item), all = parts.get(part); if (all) all.push(item); else parts.set(part, [item]); }
  return [...parts].flatMap(([part, all]) => { const [first, ...rest] = all.slice(0, most(part)); return [{ ...first!, above: out ? `${part} not in your library` : part }, ...rest, ...(more && all.length > most(part) ? [more(part, all.length, out)] : [])]; });
}
/** The best answer is the big one, when it is a good one and there is a picture to be big with. The rest stands by type. */
function split(list: Item[], text: string, more?: More): Item[] {
  const best = list[0]?.kind === 'title' && list[0].title?.wide && searchScore(text, labelsOf(list[0], text)) >= GOOD ? { ...list[0], fit: 'banner' as const } : undefined;
  return [...(best ? [best] : []), ...byPart(best ? list.slice(1) : list, more)];
}
const wordsOf = (item: Item) => [item.name, item.also, item.title?.original, item.title?.by].filter(Boolean).join(' ');
/** Which of its whole names was typed, or the start of it. */
const namedBy = ({ names }: Item, text: string) => { const spaced = (words: string) => plain(words.replace(/[-/]/g, ' ')), typed = spaced(text); return names?.find((name) => { const whole = spaced(name); return whole.includes(' ') ? typed.includes(' ') && whole.startsWith(typed) : matches(whole, text); }); };
/** Whether it is an answer to what was typed. */
export const answers = (item: Item, text: string) => matches(wordsOf(item), text) || !!namedBy(item, text);
const labelsOf = (item: Item, text: string): SearchLabels => ({ title: item.name, originalTitle: item.title?.original, authors: item.title?.by ? [item.title.by] : [], captionSubtitle: namedBy(item, text) ?? item.also });
/** by hand: the name itself, and a good answer, as `searchScore` counts them */
const EXACT = 1000, GOOD = 550;
/** The best answer first. Among titles their own come before what is only there, but never before the very name that was typed, and a poor answer stays a poor one. */
export function ranked(list: Item[], text: string): Item[] {
  const all = rankSearch(list.map((item) => ({ item, ...labelsOf(item, text) })), text), step = (one: (typeof all)[number]) => { const score = searchScore(text, one); return score >= EXACT ? 0 : score < GOOD ? 3 : one.item.title!.mine ? 1 : 2; };
  const titles = all.filter(({ item }) => item.title).map((one, at) => ({ one, at, step: step(one) })).sort((a, b) => a.step - b.step || a.at - b.at);
  let next = 0;
  return all.map((one) => (one.item.title ? titles[next++]!.one : one).item);
}

/** Same person from the library and TMDB. Prefer the local credit, then use
 * the remote portrait if there is none here. Names are not identifiers. */
export function castOf(text: string, people: SearchPerson[]): Item[] {
  const found = new Map<number, SearchPerson>();
  for (const one of people) {
    const had = found.get(one.id);
    const [first, other] = had && (had.here || !one.here) ? [had, one] : [one, had];
    found.set(one.id, { ...first, portrait: first.portrait ?? other?.portrait, knownFor: first.knownFor ?? other?.knownFor });
  }
  const sorted = rankSearch([...found.values()].map(person => ({ title: person.name, person })), text);
  return sorted.sort((a,b) => Number(b.person.here) - Number(a.person.here)).map(({ person: { id, name, portrait, knownFor } }) => ({
    id: `credit-${id}`, name, note: knownFor, icon: 'user', kind: 'credit', fit: 'row', to: `/people/${id}`,
    person: { id: String(id), name, art: portrait, on: knownFor ?? '' },
  }));
}

/** Profiles and credits share a heading and the same expanded list. Rank
 * their names together while retaining the library-first order of credits. */
export function peopleOf(text:string, profiles:Item[], cast:Item[]) {
  if (!cast.length) return profiles;
  if (!profiles.length) return cast;
  let credit = 0;
  return ranked([...profiles, ...cast], text).map(one => one.kind === 'credit' ? cast[credit++]! : one);
}

type Knows = { known: Item[]; here: Item[]; /** The titles are the answer to what was typed before, so they are looked through here. */ before?: boolean };
/** What is theirs and what is here, the best answer first. The server says which titles fit, also by a name they have elsewhere, so those stay. */
export function inside(text: string, { known, here, before = false }: Knows): Item[] {
  const fits = (item: Item) => answers(item, text);
  return ranked([...known.filter(fits).map((item): Item => (item.fit === 'half' ? { ...item, fit: 'line' } : item)), ...(before ? here.filter(fits) : here)], text);
}
/**
 * Everything it found, in order: the best answer, then what is theirs or here by type, then what is not in the library, and last a way to go on looking.
 * What is not in the library comes one medium after the other (`away`), each at the end once all of it is in, so nothing above it jumps.
 */
export function arrange(text: string, { away, onward, more, cast = [], ...knows }: Knows & { away: Item[][]; onward?: Item; more?: More; cast?: Item[] }): Item[] {
  const insideResults = inside(text, knows);
  const first = insideResults.findIndex(item => item.kind === 'person');
  const people = peopleOf(text, insideResults.filter(item => item.kind === 'person'), cast);
  const local = split(insideResults.filter(item => item.kind !== 'person'), text, more);
  const results = [...local, ...away.flatMap(list => byPart(ranked(list, text), more, true))];
  if (people.length) {
    // Keep every exact title in place, including a match outside the library.
    // Never split an existing group in two to insert People.
    const exact = results.findLastIndex(item => item.title && searchScore(text, labelsOf(item, text)) >= EXACT);
    let start = people.some(item => searchScore(text, labelsOf(item, text)) >= EXACT)
      ? Number(local[0]?.fit === 'banner') : first >= 0 ? Math.min(first, local.length) : local.length;
    start = Math.max(start, exact + 1);
    while (start < results.length && !results[start]?.above && start > 0) start++;
    results.splice(start, 0, ...byPart(people, more));
  }
  return [...results, ...(onward ? [onward] : [])];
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
export const pathOf = (href: string) => { const { pathname, searchParams } = new URL(href, 'http://coast'); return pathname === '/lists' ? `${pathname} ${searchParams.get('view') ?? ''}` : pathname.startsWith('/profile/') && searchParams.get('view') === 'history' ? `${pathname} history` : pathname; };
/** The way here after going on. Going to where you came from is going back. A page the menu leads to straight away is where every way starts, so none leads back from it. */
export function trailed(trail: readonly Step[], from: Step, to: string, core: readonly string[]): Step[] {
  if (pathOf(from.href) === pathOf(to)) return [...trail];
  if (core.some((one) => pathOf(one) === pathOf(to))) return [];
  const last = trail.at(-1);
  return last && pathOf(last.href) === pathOf(to) ? trail.slice(0, -1) : [...trail, from];
}

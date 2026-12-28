// The rows that go on for as long as someone scrolls, for everything or for one kind. Most are about one kind, and now and then one genre goes through all of them. No looks in here.
import type { IconName } from '../../coastal';
import type { ComponentProps } from 'svelte';
import type { Guide } from '../../coastal';
import type { PlaceId } from '../row-styles/styles';
import * as pool from '../row-styles/pool';
import { inPart } from '../see-all/data';
import { isHere } from './here';
import type { Title } from '../search/brain/library';
import { albums, books, full, games, genreOf, makersHere, nextIn, read, recordsOf, runs, seriesOf, workAlbum, workBook, workGame, workRun, going, type Album, type Book, type Game, type Kind, type Run, type Work } from './media';

export type Any = '' | 'movie' | 'show' | Kind;
/** `place` stands before it, large: which one it is, or a year. */
export type Card = ({ title: Title; line?: string } | { work: Work }) & { place?: number | string; /** A few words over that, like which day it is. */ when?: string; seen?: boolean };
/** Of a thing that has only a name, a picture and maybe a page. */
export type Deck = { id: string; name: string; line?: string; arts: (string | undefined)[]; page?: string };
/** One line of what is said or heard, as a `Cell` takes it. */
export type Line = { label: string; icon?: IconName; number?: number; plays?: 'now' | 'held'; line?: string; long?: boolean; value?: string; opens?: boolean; pressed?: boolean; onclick?: () => void };
/** A part of it that is seen on its own. `sealed`: its picture would give something away. */
export type Slice = { id: string; name: string; line: string; short: string; art: string; seen: boolean; left: number | undefined; sealed: boolean; season?: { place: number; art: string } };
export type Channel = ComponentProps<typeof Guide>['channels'][number];
/** One row of any page. What it holds says how it is drawn, and every page draws it the same. */
export type Spec = {
  key: string; name: string; as: 'cards' | 'large' | 'decks' | 'records' | 'people' | 'ranked' | 'lines' | 'slices' | 'clips' | 'mosaic' | 'progress' | 'places' | 'approved' | 'guide';
  /** What stands in front of the words that lead on, and what those open. */
  before?: string; to?: { page: string; about: string }; art?: string;
  cards?: Card[]; decks?: Deck[]; faces?: { name: string; art?: string }[];
  /** The whole of it is there. */
  href?: string;
  /** One of the lists someone made, whose name leads to it. */
  list?: boolean;
  /** Beside its name: a few words, or a button. */
  end?: string; adds?: string;
  /** What it starts at, counted from 0. */
  at?: number;
  /** The media bar goes along it. */
  along?: boolean;
  /** `lines`: what it is about, in full, and whether someone can give it stars, by its id. */
  lines?: Line[]; story?: string; rates?: string;
  slices?: Slice[]; clips?: { id: string; name: string; art: string }[];
  /** `says`: under the picture stands what the piece that is pointed at is for. */
  mosaic?: { art: string; pieces: { id: string; name: string; line: string; done: boolean }[]; says?: string };
  /** It is on television or comes out, so it has its background art, and in colour, whether the library has it or not. */
  aired?: boolean;
  /** Every channel at once, from a minute of the day on. `now` only for the day it is. */
  guide?: { channels: Channel[]; start: number; now?: number };
  /** What is at the top now, out of this row. */
  here?: string;
  /** A press brings it up there. */
  onpick?: (id: string) => void;
  /** One of the approved rows that has its own titles. */
  row?: { of: string; look: string; on: PlaceId };
};
/** What the rows are filled from: all there is, or only what someone saved. They are made the same way each time. */
export type Focus = 'all' | 'yours';
/** Some rows only make sense for what is in the library, for what is not, or for what someone saved. */
type Of = 'library' | 'discover' | 'yours';
type From = { screen: (kind: Any) => Title[]; books: Book[]; runs: Run[]; games: Game[]; albums: Album[] };
type Family = { of: (Any | 'mixed')[]; /** Without it, in all of them. */ in?: Of[]; make: (time: number, kind: Any, from: From) => Omit<Spec, 'key'> | undefined };

const at = <One>(list: One[], i: number) => list[i % list.length]!;
/** Another part of it each time, so what comes back is not the same again. */
const turned = <One>(list: One[], time: number, many = 12) => { const from = list.length > many ? (time * 7) % list.length : 0; return [...list.slice(from), ...list.slice(0, from)].slice(0, many); };
const of = (list: Title[]) => (kind: Any) => (kind === 'movie' || kind === 'show' ? list.filter((one) => one.kind === kind) : list);
const parts = (...names: ('continue' | 'next' | 'paused' | 'later' | 'favourites')[]) => names.flatMap((name) => inPart(name).map(({ title }) => title));
const mine = <One extends { id: string }>(list: One[], kind: Exclude<Kind, 'album'>) => list.filter(({ id }) => going[kind].later.some((one) => one.id === id));
const sources: Record<Of | 'all', From> = {
  all: { screen: of(pool.screen), books, runs, games, albums },
  library: { screen: of(pool.screen.filter(({ id }) => isHere('screen', id))), books: books.filter(({ id }) => isHere('book', id)), runs: runs.filter(({ id }) => isHere('comic', id)), games: games.filter(({ id }) => isHere('game', id)), albums: albums.filter(({ id }) => isHere('album', id)) },
  discover: { screen: of(pool.screen.filter(({ id }) => !isHere('screen', id))), books: books.filter(({ id }) => !isHere('book', id)), runs: runs.filter(({ id }) => !isHere('comic', id)), games: games.filter(({ id }) => !isHere('game', id)), albums: albums.filter(({ id }) => !isHere('album', id)) },
  yours: { screen: of(parts('later')), books: mine(books, 'book'), runs: mine(runs, 'comic'), games: mine(games, 'game'), albums: albums.filter((_, i) => i % 3 === 1) },
};
/** What is not in the library, for the top. */
export const freshOf = (kind: Any) => sources.discover.screen(kind).filter(({ large, wide }) => large ?? wide);
const titles = (list: Title[]): Card[] => list.map((title) => ({ title })), works = (list: Work[]): Card[] => list.map((work) => ({ work }));
const genres = ['Drama', 'Comedy', 'Fantasy', 'Adventure', 'Family', 'Mystery', 'Animation', 'Romance', 'Science Fiction', 'Crime'];
const wide = (list: Title[]) => list.find((one) => one.wide) ?? list[0];
const writers = [...new Set(books.map(({ by }) => by))].filter((by) => { const all = books.filter((one) => one.by === by); return all.length > 2 && !all.every(({ series }) => series && series === all[0]!.series); }); // someone's only series has a row of its own
const series = [...new Set(books.flatMap(({ series }) => series ?? []))].map((name) => ({ name, all: seriesOf(books.find((one) => one.series === name)!) }));
const SCREEN: Any[] = ['', 'movie', 'show'];
const both = genres.filter((genre) => books.some(({ id }) => genreOf(books, id) === genre) && games.some(({ id }) => genreOf(games, id) === genre));

/** One genre through every type there is. */
export function everyWay(name: string, time = 0, { screen, books, games, runs }: From = sources.all): Omit<Spec, 'key'> {
  const lists = [titles(turned(screen('').filter(({ genres }) => genres.some((one) => one.includes(name))), time, 6)), works(books.filter(({ id }) => genreOf(books, id) === name).slice(0, 5).map((one) => workBook(one))), works(games.filter(({ id }) => genreOf(games, id) === name).slice(0, 4).map((one) => workGame(one, String(one.year)))), works(runs.filter(({ id }) => genreOf(runs, id) === name).slice(0, 3).map((one) => workRun(one)))];
  return { name: `${name}, in every way`, as: 'cards', cards: Array.from({ length: 6 }, (_, i) => lists.flatMap((list) => list[i] ?? [])).flat() };
}
const families: Family[] = [
  { of: ['book', 'comic', 'game', 'album'], in: ['discover'], make: (time, kind, { books, runs, games, albums }) => ({ name: 'New to you', as: 'cards', cards: works(kind === 'book' ? books.map((one) => workBook(one)) : kind === 'comic' ? runs.map((one) => workRun(one)) : kind === 'game' ? games.map((one) => workGame(one, String(one.year))) : albums.map((one) => workAlbum(one))) }) },
  { of: SCREEN, in: ['library', 'discover'], make: (time, kind, { screen }) => { const like = at(sources.library.screen(kind).filter(({ wide }) => wide), time * 11 + 3), all = screen(kind).filter((one) => one.id !== like.id && one.genres.includes(like.genres[0]!)); return { name: 'Because you liked it', as: 'cards', before: 'Because you liked', to: { page: 'title', about: like.id }, art: pool.wideOf(like), cards: titles(turned(all, time)) }; } },
  { of: ['', 'book'], in: ['library', 'yours'], make: (time, kind, { books }) => ({ name: 'Next on your shelf', as: 'cards', cards: works(turned(books.filter((one) => !one.page), time).map((one) => workBook(one))) }) },
  { of: SCREEN, make: (time, kind, { screen }) => { const name = at(genres, time), all = screen(kind).filter(({ genres }) => genres.includes(name)); return { name, as: 'cards', to: { page: 'genre', about: name }, art: all.length ? pool.wideOf(wide(all)!) : undefined, cards: titles(turned(all, time)) }; } },
  { of: ['', 'album'], in: ['library'], make: (time, kind, { albums }) => ({ name: 'Played a lot lately', as: 'records', decks: turned(albums.filter(({ single }) => !single), time, 10).map(({ id, name, by, art }) => ({ id, name, line: by, arts: [art], page: 'album' })) }) },
  { of: SCREEN, make: (time, kind, { screen }) => ({ name: 'Worth a look', as: 'large', cards: titles(turned(screen(kind).filter((one) => one.large ?? one.wide), time + 2, 6)) }) },
  { of: ['mixed'], make: (time, kind, from) => (both.length ? everyWay(at(both, time), time, from) : undefined) },
  { of: ['', 'game'], make: (time, kind, { games }) => ({ name: 'Start and finish it tonight', as: 'cards', cards: works(turned(games.filter(({ hours, left }) => !hours && left <= 5), time).map((one) => workGame(one, `${one.left} hours`))) }) },
  { of: SCREEN, make: (time, kind, { screen }) => { const face = at(pool.faces, time * 2 + 1); return { name: `${face.name} loved these`, as: 'cards', faces: [face], cards: titles(turned(screen(kind), time * 5 + 9, 10)) }; } },
  { of: ['', 'movie'], in: ['library'], make: (time, kind) => ({ name: 'Collections', as: 'decks', decks: turned(pool.collections, time, 6).map(({ name, ids }, i) => { const all = pool.pick(ids, ids.length, i * 3); return { id: name, name, line: `${all.length} titles`, arts: all.slice(0, 3).map(pool.tallOf), page: 'collection' }; }) }) },
  { of: ['', 'comic'], in: ['library', 'discover'], make: (time, kind, { runs }) => ({ name: 'Start a new series', as: 'cards', cards: works(turned(runs.filter((one) => nextIn(one) === 1 || time > 0), time).map((one) => workRun(one))) }) },
  { of: ['', 'album'], in: ['library'], make: (time, kind) => ({ name: 'Who you play', as: 'people', decks: turned(makersHere.filter(({ art }) => art), time).map(({ id, name, art }) => ({ id, name, line: `${recordsOf(name).length} records`, arts: [art!], page: 'artist' })) }) },
  { of: SCREEN, make: (time, kind, { screen }) => { const decade = [2010, 1990, 2020, 2000, 1980][time % 5]!; return { name: `From the ${String(decade).slice(2)}s`, as: 'cards', cards: titles(turned(screen(kind).filter(({ year }) => year && year >= decade && year < decade + 10), time)) }; } },
  { of: ['', 'book'], in: ['library'], make: (time, kind) => { const { name, all } = series.length ? at(series, time) : { name: '', all: [] }; return { name: 'The whole series', as: 'cards', before: 'All of', to: { page: 'book', about: all[0]?.id ?? '' }, art: all[0]?.art, ...(name && { name }), cards: works(all.map((one) => workBook(one, `Book ${one.part}`))) }; } },
  { of: ['game'], in: ['library', 'yours'], make: (time, kind, { games }) => ({ name: 'Never started', as: 'cards', cards: works(turned(games.filter(({ hours }) => !hours), time + 1).map((one) => workGame(one, `${one.left} hours`))) }) },
  { of: ['album'], in: ['library'], make: (time, kind) => { const maker = at(makersHere.filter(({ name }) => recordsOf(name).length > 2), time); return { name: maker.name, as: 'cards', before: 'More from', to: { page: 'artist', about: maker.id }, art: maker.art, cards: works(recordsOf(maker.name).map((one) => workAlbum(one, String(one.year)))) }; } },
  { of: ['book'], make: (time, kind, { books }) => ({ name: 'You can listen to these', as: 'cards', cards: works(turned([...books].sort((one, other) => one.hours - other.hours), time).map((one) => workBook(one, `${one.hours} hours`))) }) },
  { of: ['album'], make: (time, kind, { albums }) => ({ name: 'One song only', as: 'cards', cards: works(turned(albums.filter(({ single }) => single), time).map((one) => workAlbum(one))) }) },
  { of: ['book'], make: (time, kind, { books }) => ({ name: 'Done in a weekend', as: 'cards', cards: works(turned(books.filter((one) => one.pages < 330 && !read(one)), time).map((one) => workBook(one, `${one.pages} pages`))) }) },
  { of: ['book'], in: ['library', 'discover'], make: (time, kind, { books }) => { const by = at(writers, time); return by ? { name: `More by ${by}`, as: 'cards', cards: works(books.filter((one) => one.by === by).map((one) => workBook(one, String(one.year)))) } : undefined; } },
  { of: ['comic'], in: ['library', 'yours'], make: (time, kind, { runs }) => ({ name: 'Your series', as: 'cards', cards: works(turned(runs, time + 1).map((one) => workRun(one))) }) },
  { of: ['game'], make: (time, kind, { games }) => ({ name: 'Something big', as: 'cards', cards: works(turned([...games].sort((one, other) => other.left - one.left).slice(0, 8), time).map((one) => workGame(one, `${one.left} hours`))) }) },
  { of: ['album'], make: (time, kind, { albums }) => ({ name: 'New here', as: 'cards', cards: works(turned(albums.filter(({ single }) => !single).sort((one, other) => other.year - one.year), time).map((one) => workAlbum(one))) }) },
  { of: SCREEN, in: ['yours'], make: (time, kind, { screen }) => ({ name: 'Saved the longest ago', as: 'cards', cards: titles(turned([...screen(kind)].reverse(), time)) }) },
  { of: ['', 'movie'], in: ['yours'], make: (time, kind, { screen }) => ({ name: 'Short enough for tonight', as: 'cards', cards: titles(turned(screen('movie').filter(({ minutes }) => minutes && minutes <= 100), time)) }) },
  { of: ['', 'album'], in: ['discover'], make: (time) => ({ name: 'Someone you never played', as: 'people', decks: turned([...makersHere].reverse().filter(({ art }) => art), time, 8).map(({ id, name, art }) => ({ id, name, line: 'New to you', arts: [art!], page: 'artist' })) }) },
  { of: ['', 'show'], in: ['discover'], make: (time, kind, { screen }) => ({ name: 'Everyone is on these', as: 'cards', cards: titles(turned([...screen('show')].reverse(), time)) }) },
];
/** by hand: the same row waits until this many others came */
const WAIT = 8;
/** What fills a row. Of all there is, when it isn't about only one side of it. */
const fills = (focus: Focus, where?: Of[]): Of | 'all' | undefined => { if (!where) return focus; if (focus === 'yours') return where.includes('yours') ? 'yours' : undefined; const library = where.includes('library'), discover = where.includes('discover'); return library && discover ? 'all' : library ? 'library' : discover ? 'discover' : undefined; };
/** What comes next. `own` are the page's own, which don't come again. Nothing once the same rows would only come round again. */
export function nextRow(kind: Any, had: Spec[], focus: Focus = 'all', own: Spec[] = []): Spec | undefined {
  /** With so little of a kind two rows can hold just the same, which reads as one row twice. */
  const holds = ({ cards, decks }: Pick<Spec, 'cards' | 'decks'>) => [...(cards ?? []).map((card) => ('work' in card ? card.work.id : card.title.id)), ...(decks ?? []).map(({ id }) => id)].sort().join();
  const mine = families.map((family, i) => ({ ...family, i })).filter(({ of, in: where }) => fills(focus, where) && (of.includes(kind) || (!kind && of.includes('mixed')))), last = had.slice(-WAIT);
  for (let step = 0; step < mine.length * 2; step++) {
    const { make, i, in: where } = mine[(had.length + step) % mine.length]!, time = had.filter(({ key }) => key.startsWith(`${i} `)).length, row = make(time, kind, sources[fills(focus, where)!]);
    if (!row || (row.cards ?? row.decks ?? []).length < 3 || [...own, ...last].some((one) => one.name === row.name || holds(one) === holds(row))) continue;
    return { ...row, key: `${i} ${time}` };
  }
}

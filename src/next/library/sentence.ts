// What all there is of a type, a genre or a list can be set to: what that leaves and how it is put in groups. No questions and no looks in here.
import { letterOf, type Kept, type ShelfAnswer, type ShelfTitle, type WhereTitle } from '#lib/screen-pages.js';
import type { Watched as Kind } from '../for-you/spread';
import type { Choice, Setting } from '../narrow';
import { written } from 'coastal/plain';

/** A title of a list or a genre too, where there is more to know of it. */
export type Shelved = ShelfTitle & { kind?: string; /** What it is, where its `id` is that of its place in a list or of one time it was seen. */ work?: string; /** Which one it is in the list, from 1. */ place?: number; /** It was not the first time. */ again?: boolean } & Omit<WhereTitle, 'id'>;
/** What a shelf holds: movies, whose length counts as it is, shows, which are as long as one episode, or what has no length here at all. */
export type Held = Kind | 'music' | 'book' | 'comic' | 'game';
/** `place`: as someone put them. `back`: from Z to A. `old`: what came first. `last`: what they were at last. `left`: what is over soonest. */
export type Order = 'title' | 'back' | 'added' | 'old' | 'year' | 'long' | 'stars' | 'place' | 'last' | 'left';
export type Said = {
  /** What can be played, everything in your Collection, or what of that cannot be played. */ which: 'here' | 'kept' | 'away';
  /** Empty for all of them. */ genre: string; /** Only of this kind. Empty for all of them. */ part: string;
  seen: 'any' | 'not' | 'going' | 'next' | 'paused' | 'seen' | 'dropped' | 'loved'; /** What you did with it. */ yours: 'any' | Kept | 'rated';
  long: string; /** Which server it is on. Empty for all of them. */ on: string;
  /** Of what was seen: this month, this year or one year. Empty for all of it. */ when: string; again: 'any' | 'first' | 'again'; order: Order;
};
export const plain: Said = { which: 'here', genre: '', part: '', seen: 'any', yours: 'any', long: 'any', on: '', when: '', again: 'any', order: 'title' };
/** Whether each show then stands there as the episode someone is at, or the one that comes next. */
export const atPart = (seen: Said['seen']) => seen === 'next' || seen === 'going';
/** Whether that can only be told once it is known how far someone is. */
export const asksWhere = ({ seen, order }: Pick<Said, 'seen' | 'order'>) => atPart(seen) || order === 'last' || order === 'left';
/** What an address can set, so that something else can lead to a part of the library. */
const linked = { which: ['here', 'kept', 'away'], seen: ['not', 'going', 'next', 'paused', 'seen', 'dropped', 'loved'], yours: ['liked', 'later', 'rated', 'listed'], order: ['title', 'added', 'last', 'left'], part: ['movie', 'show'] } as const satisfies Partial<Record<keyof Said, readonly string[]>>;
export type Linked = { [Key in keyof typeof linked]?: (typeof linked)[Key][number] };
/** `kind`: which part of the library, as its own address calls it. */
export const libraryPath = (kind: string, said: Linked = {}) => `/library?${new URLSearchParams({ kind, ...said })}`;
/** What an address sets, if it sets anything. */
export function linkedBy(parameters: Pick<URLSearchParams, 'get'>): Linked | undefined {
  const said = Object.fromEntries(Object.entries(linked).flatMap(([key, all]) => { const value = parameters.get(key); return value && (all as readonly string[]).includes(value) ? [[key, value]] : []; }));
  return Object.keys(said).length ? said : undefined;
}
type Behind = { label: string; icon: Setting['icon']; choices: Choice<Said['seen']>[] };
const loved: Choice<Said['seen']> = { value: 'loved', label: 'Loved' }, next: Choice<Said['seen']> = { value: 'next', label: 'Next' };
/** `done`: what it is once it is behind you. */
const behind = (done: string, icon: Setting['icon']): Behind => ({ label: done, icon, choices: [
  { value: 'any', label: `${done} or not` }, { value: 'not', label: `Not ${done.toLowerCase()} yet`, short: `not ${done.toLowerCase()}` }, { value: 'going', label: 'In the middle of it', short: 'in the middle' }, { value: 'paused', label: 'Paused' }, { value: 'seen', label: done }, { value: 'dropped', label: 'Dropped' }, loved,
] });
const seen = behind('Seen', 'eye'), read = behind('Read', 'book'), heard = behind('Played', 'headphones');
/** Whether it is behind you, in the words of what it is. Music never is, so nobody is in the middle of it either. */
const seens: Record<Held, Behind> = { movie: seen, show: seen, book: read, comic: read, game: behind('Finished', 'gamepad'), music: { ...heard, choices: heard.choices.filter(({ value }) => !['going', 'paused', 'dropped'].includes(value)) } };
const whiches: Choice<Said['which']>[] = [{ value: 'here', label: 'In your library' }, { value: 'kept', label: 'In your Collection', short: 'in your Collection' }, { value: 'away', label: 'Not here yet' }];
const yours: Choice<Said['yours']>[] = [{ value: 'any', label: 'Anything' }, { value: 'liked', label: 'Pinned' }, { value: 'later', label: 'Kept for later' }, { value: 'rated', label: 'With your stars' }, { value: 'listed', label: 'In your lists' }];
const orders: Choice<Order>[] = [{ value: 'title', label: 'A to Z' }, { value: 'back', label: 'Z to A' }, { value: 'added', label: 'Newest first' }, { value: 'old', label: 'Oldest first' }, { value: 'year', label: 'By year' }, { value: 'long', label: 'By length' }, { value: 'stars', label: 'Your stars' }];
/** Of what was seen. */
const pasts: Choice<Order>[] = [{ value: 'added', label: 'Latest first' }, { value: 'old', label: 'Oldest first' }, { value: 'title', label: 'A to Z' }, { value: 'back', label: 'Z to A' }];
const times: Choice<Said['again']>[] = [{ value: 'any', label: 'Every time' }, { value: 'first', label: 'The first time' }, { value: 'again', label: 'Again' }];
/** How far someone is in it, in the words of what it is. Only of what is watched does anyone know how much is left. */
const lasts: Record<Held, string> = { movie: 'Last watched', show: 'Last watched', book: 'Last read', comic: 'Last read', game: 'Last played', music: 'Last played' };
const wheres = (kind: Held): Choice<Order>[] => [{ value: 'last', label: lasts[kind] }, ...(timed(kind) ? [{ value: 'left' as const, label: 'Least left' }] : [])];
const placed: Choice<Order> = { value: 'place', label: 'Your order' };
/** What the parts of a shelf that holds several kinds are called, in this order. */
const kinds: Choice[] = [{ value: 'movie', label: 'Movies' }, { value: 'show', label: 'Shows' }, { value: 'season', label: 'Seasons' }, { value: 'episode', label: 'Episodes' }, { value: 'collection', label: 'Collections' }, { value: 'album', label: 'Albums' }, { value: 'track', label: 'Songs' }, { value: 'artist', label: 'Artists' }, { value: 'book', label: 'Books' }, { value: 'comic', label: 'Comics' }, { value: 'game', label: 'Games' }];
/** by hand: what people call short and long, in minutes. A show is as long as one episode of it */
const spans: Record<Kind, (Choice & { from: number; to: number })[]> = {
  movie: [{ value: 'any', label: 'Any length', from: 0, to: Infinity }, { value: 'short', label: 'Under 90 minutes', from: 1, to: 90 }, { value: 'two', label: 'About two hours', from: 90, to: 130 }, { value: 'evening', label: 'A whole evening', from: 130, to: Infinity }],
  show: [{ value: 'any', label: 'Any length', from: 0, to: Infinity }, { value: 'short', label: 'Short episodes', from: 1, to: 31 }, { value: 'evening', label: 'Long episodes', from: 31, to: Infinity }],
};
const timed = (kind: Held): kind is Kind => kind in spans, lengths = (kind: Held) => (timed(kind) ? spans[kind] : [])
/** by hand: how many stars are love */
const LOVED = 4;

/** The kinds that are in it. */
export const partsIn = (titles: readonly Shelved[]) => { const there = new Set(titles.map(({ kind }) => kind)); return kinds.filter(({ value }) => there.has(value)); };
/** The parts of music, each a shelf of its own. */
export const musicParts = kinds.filter(({ value }) => ['album', 'artist', 'track'].includes(value));

type Offers = {
  genres?: readonly string[]; servers?: ShelfAnswer['servers']; parts?: readonly Choice[];
  /** Someone put them in an order. */ own?: boolean;
  /** There is more in the Collection than can be played. */ more?: boolean;
  /** They are not from any year, like an artist. */ ageless?: boolean;
  /** How far someone is in each can be asked for. */ where?: boolean;
};
type Set = { said: Said; begins: Said; say: (more: Partial<Said>) => void };
const setter = ({ said, begins, say }: Set) => (key: keyof Said, label: string, icon: Setting['icon'], choices: readonly Choice[], more: Partial<Setting> = {}): Setting => ({ key, label, icon, choices, value: said[key], set: (value) => say({ [key]: value }), plain: begins[key], ...more });
/** Every genre, and the one that is set also where nothing of it is left. */
const genreChoices = (genres: readonly string[], set: string): Choice[] => [{ value: '', label: 'Every genre' }, ...(set && !genres.includes(set) ? [set, ...genres] : genres).map((name) => ({ value: name, label: name, short: name }))];
const partChoices = (parts: readonly Choice[]): Choice[] => [{ value: '', label: 'Everything' }, ...parts];

/** What there is to set, with what it is set to. `begins`: how it comes, `parts`: the kinds that are in it, where it holds several. */
export function settingsOf(set: Set & { kind: Held }, { genres = [], servers = [], parts = [], own = false, more = false, ageless = false, where = false }: Offers = {}): Setting[] {
  const { said, kind } = set, { label, icon, choices } = seens[kind], one = setter(set), sorts = [...orders.filter(({ value }) => (timed(kind) || value !== 'long') && !(ageless && value === 'year')), ...(where ? wheres(kind) : [])];
  // Something comes next only of what has parts, or of what someone put in line to watch.
  const parted = where && timed(kind) ? choices.flatMap((choice) => (choice.value === 'going' ? [choice, next] : [choice])) : choices;
  return [
    ...(more ? [one('which', 'Which', 'library', whiches)] : []),
    ...(parts.length > 1 ? [one('part', 'Kind', 'film', partChoices(parts))] : []),
    ...(genres.length || said.genre ? [one('genre', 'Genre', 'layers', genreChoices(genres, said.genre))] : []),
    // Everything in a list is in one of your lists.
    one('seen', label, icon, parted), one('yours', 'Yours', 'pin', own ? yours.filter(({ value }) => value !== 'listed') : yours),
    ...(timed(kind) ? [one('long', 'Length', 'clock', lengths(kind))] : []),
    ...(servers.length > 1 ? [one('on', 'Server', 'server', [{ value: '', label: 'Every server' }, ...servers.map(({ id, name }) => ({ value: id, label: name, short: name }))])] : []),
    one('order', 'Order', 'sliders', own ? [placed, ...sorts] : sorts, { order: true }),
  ];
}
const yearOf = ({ added }: Shelved) => new Date(added).getFullYear();
/** The same for what was seen. */
export function pastSettings(set: Set, titles: readonly Shelved[], genres: readonly string[]): Setting[] {
  const one = setter(set), parts = partsIn(titles), years = [...new Set(titles.filter(({ added }) => added).map(yearOf))].sort((a, b) => b - a).map(String);
  return [
    ...(parts.length > 1 ? [one('part', 'Kind', 'film', partChoices(parts))] : []),
    ...(genres.length ? [one('genre', 'Genre', 'layers', genreChoices(genres, set.said.genre))] : []),
    one('when', 'When', 'calendar', [{ value: '', label: 'All of it' }, { value: 'month', label: 'This month' }, { value: 'year', label: 'This year' }, ...years.map((year) => ({ value: year, label: year }))]),
    one('again', 'Time', 'history', times), one('order', 'Order', 'sliders', pasts, { order: true }),
  ];
}

const isSeen: Record<Said['seen'], (one: Shelved) => boolean> = {
  any: () => true, not: ({ seen }) => seen !== 2, going: ({ seen, rest }) => seen === 1 && !rest, next: ({ next, rest }) => !!next && !rest, paused: ({ rest }) => rest === 'paused', seen: ({ seen }) => seen === 2, dropped: ({ rest }) => rest === 'dropped', loved: ({ stars = 0 }) => stars >= LOVED,
};
/** They ask for what they are in, had or kept, so it shows wherever it is. */
const theirs = ({ seen, yours }: Said) => ['going', 'next', 'paused', 'seen', 'dropped'].includes(seen) || yours === 'liked' || yours === 'later';
export function answer(titles: readonly Shelved[], { genres, servers = [] }: Pick<ShelfAnswer, 'genres' | 'servers'>, said: Said, kind: Held, now = new Date()): Shelved[] {
  const { from, to } = lengths(kind).find(({ value }) => value === said.long) ?? { from: 0, to: Infinity }, genre = genres.indexOf(said.genre), on = servers.findIndex(({ id }) => id === said.on);
  const then = (one: Shelved) => { const at = new Date(one.added); return at.getFullYear() === (/^\d+$/.test(said.when) ? Number(said.when) : now.getFullYear()) && (said.when !== 'month' || at.getMonth() === now.getMonth()); };
  const wherever = theirs(said);
  return titles.filter((one) => (!one.out || wherever) && (said.which !== 'away' || one.here === false) && (!said.genre || one.genres.includes(genre)) && (!said.part || one.kind === said.part) && isSeen[said.seen](one)
    && (said.yours === 'any' || (said.yours === 'rated' ? !!one.stars : !!one.kept?.includes(said.yours))) && (one.minutes ?? 0) >= from && (one.minutes ?? 0) < to
    && (!said.on || !!one.on?.includes(on)) && (!said.when || (!!one.added && then(one))) && (said.again === 'any' || !!one.again === (said.again === 'again')));
}

/** `says` stands over its mark, `short` along the side. */
export type Lot = { key: string; mark: string; says?: string; short: string; ids: string[]; /** Which one each of them is, where they stand in someone's order. */ places?: number[] };
const NONE = '–';
/** by hand: as many as a top ten has */
const TEN = 10;
/** A month, with its year where that is another one. */
export function monthOf(date: Date, now: Date): Omit<Lot, 'ids'> {
  const month = written(date, { month: 'short' }).slice(0, 3), year = String(date.getFullYear());
  return { key: `${year} ${date.getMonth()}`, mark: month, says: date.getFullYear() === now.getFullYear() ? undefined : year, short: month };
}
function markOf(one: Shelved, order: Order, kind: Held, now: Date): Omit<Lot, 'ids'> {
  if (order === 'place') { const mark = String(Math.floor(((one.place ?? 1) - 1) / TEN) * TEN + 1); return { key: mark, mark, short: mark }; }
  if (order === 'title' || order === 'back') { const mark = letterOf(one); return { key: mark, mark, short: mark }; }
  if (order === 'added' || order === 'old' || order === 'last') {
    const day = order === 'last' ? one.last : one.added;
    if (!day) return { key: NONE, mark: NONE, says: 'No day', short: NONE };
    return monthOf(new Date(day), now);
  }
  if (order === 'year') { if (!one.year) return { key: NONE, mark: NONE, says: 'No year', short: NONE }; const decade = Math.floor(one.year / 10) * 10, mark = decade < 1930 ? `${decade}s` : `${String(decade).slice(2)}s`; return { key: String(decade), mark, short: mark }; } // by hand: from here on two digits can mean another century
  if (order === 'stars') { const stars = Math.floor(one.stars ?? 0); return stars ? { key: String(stars), mark: String(stars), says: stars === 1 ? 'Star' : 'Stars', short: String(stars) } : { key: NONE, mark: NONE, says: one.stars ? 'Under a star' : 'No stars yet', short: NONE }; }
  const minutes = order === 'left' ? one.left : one.minutes;
  if (!minutes) return { key: NONE, mark: NONE, says: 'Nobody says', short: NONE };
  // An episode by tens of minutes, a movie by half hours, and what is left by minutes as long as it is less than an hour.
  if (kind === 'show' || order === 'left' && minutes < 55) { const mark = String(Math.max(1, Math.round(minutes / 10)) * 10); return { key: mark, mark, says: 'Minutes', short: mark }; }
  const halves = Math.max(1, Math.round(minutes / 30)), hours = Math.floor(halves / 2), mark = `${hours || ''}${halves % 2 ? '½' : ''}`;
  return { key: String(halves), mark, says: halves > 2 ? 'Hours' : 'Hour', short: mark };
}
/** What has no day comes last either way. A date as the server writes it sorts as text. */
const byDay = (way: 1 | -1, of: 'added' | 'last' = 'added') => (a: Shelved, b: Shelved) => { const one = a[of], other = b[of]; return !one || !other ? Number(!one) - Number(!other) : one < other ? -way : one > other ? way : 0; };
/** `titles` come from A to Z, and so do those that are alike. */
export function lotsOf(titles: readonly Shelved[], order: Order, kind: Held, now = new Date()): Lot[] {
  const by: Record<Order, ((a: Shelved, b: Shelved) => number) | undefined> = {
    title: undefined, back: undefined, added: byDay(-1), old: byDay(1), year: (a, b) => (b.year ?? 0) - (a.year ?? 0),
    long: (a, b) => (a.minutes ?? Infinity) - (b.minutes ?? Infinity) || 0, stars: (a, b) => (b.stars ?? 0) - (a.stars ?? 0),
    place: (a, b) => (a.place ?? 0) - (b.place ?? 0),
    last: byDay(-1, 'last'), left: (a, b) => (a.left ?? Infinity) - (b.left ?? Infinity) || 0,
  };
  const found = new Map<string, Lot>();
  for (const one of by[order] ? [...titles].sort(by[order]) : order === 'back' ? titles.toReversed() : titles) { const mark = markOf(one, order, kind, now), had = found.get(mark.key); if (had) { had.ids.push(one.id); had.places?.push(one.place!); } else found.set(mark.key, { ...mark, ids: [one.id], ...(order === 'place' && { places: [one.place!] }) }); }
  // What begins with a digit or a sign comes last, wherever a language sorts it.
  const lots = [...found.values()], other = order === 'title' || order === 'back' ? lots.findIndex(({ key }) => key === '#') : -1;
  return other < 0 ? lots : [...lots.slice(0, other), ...lots.slice(other + 1), lots[other]!];
}

/** What stands along the side: every letter from A to Z, so each is always in its place, also one with nothing under it. Of anything else only what there is. */
export function marksOf(lots: readonly Pick<Lot, 'key' | 'short'>[], order: Order): { id: string; says: string; none?: boolean }[] {
  const all = lots.map(({ key, short }) => ({ id: key, says: short }));
  const alphabet = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'], letters = order === 'back' ? alphabet.toReversed() : alphabet;
  // Another alphabet has its own, and nobody misses these there.
  if (order !== 'title' && order !== 'back' || !all.some(({ id }) => letters.includes(id))) return all;
  const at = new Map(all.map((one) => [one.id, one]));
  return [...letters.map((says) => at.get(says) ?? { id: says, says, none: true }), ...all.filter(({ id }) => !letters.includes(id))];
}

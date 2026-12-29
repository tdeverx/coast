// What all there is of a type, a genre or a list can be set to: what that leaves and how it is put in groups. No questions and no looks in here.
import { letterOf, type ShelfTitle } from '#lib/screen-pages.js';
import type { Watched as Kind } from '../for-you/spread';
import type { Choice, Setting } from '../narrow';
import { written } from 'coastal/plain';

/** A title of a list or a genre too, where there is more to know of it. */
export type Shelved = ShelfTitle & { kind?: string; /** What it is, where its `id` is that of its place in a list. */ work?: string; /** It can be played. Not said where all of them can. */ here?: boolean; /** Which one it is in the list, from 1. */ place?: number };
/** What a shelf holds: movies, whose length counts as it is, shows, which are as long as one episode, or what has no length here at all. */
export type Held = Kind | 'music' | 'book' | 'comic' | 'game';
/** `place`: as someone put them. */
export type Order = 'title' | 'added' | 'year' | 'long' | 'stars' | 'place';
export type Said = { /** Empty for all of them. */ genre: string; /** Only of this kind. Empty for all of them. */ part: string; seen: 'any' | 'not' | 'loved'; long: string; order: Order };
export const plain: Said = { genre: '', part: '', seen: 'any', long: 'any', order: 'title' };
type Behind = { label: string; icon: Setting['icon']; choices: Choice<Said['seen']>[] };
const loved: Choice<Said['seen']> = { value: 'loved', label: 'Loved' }, seen: Behind = { label: 'Seen', icon: 'eye', choices: [{ value: 'any', label: 'Seen or not' }, { value: 'not', label: 'Not seen yet', short: 'not seen' }, loved] }, read: Behind = { label: 'Read', icon: 'book', choices: [{ value: 'any', label: 'Read or not' }, { value: 'not', label: 'Not read yet', short: 'not read' }, loved] };
/** Whether it is behind you, in the words of what it is. An album is never behind you. */
const seens: Record<Held, Behind> = {
  movie: seen, show: seen, book: read, comic: read, music: { label: 'Loved', icon: 'heart', choices: [{ value: 'any', label: 'Loved or not' }, loved] },
  game: { label: 'Finished', icon: 'gamepad', choices: [{ value: 'any', label: 'Finished or not' }, { value: 'not', label: 'Not finished yet', short: 'not finished' }, loved] },
};
const orders: Choice<Order>[] = [{ value: 'title', label: 'A to Z' }, { value: 'added', label: 'Newest first' }, { value: 'year', label: 'By year' }, { value: 'long', label: 'By length' }, { value: 'stars', label: 'Your stars' }];
const placed: Choice<Order> = { value: 'place', label: 'Your order' };
/** What the parts of a list are called, in this order. */
export const kinds: Choice[] = [{ value: 'movie', label: 'Movies' }, { value: 'show', label: 'Shows' }, { value: 'season', label: 'Seasons' }, { value: 'episode', label: 'Episodes' }, { value: 'collection', label: 'Collections' }, { value: 'album', label: 'Albums' }, { value: 'track', label: 'Songs' }, { value: 'artist', label: 'Artists' }, { value: 'book', label: 'Books' }, { value: 'comic', label: 'Comics' }, { value: 'game', label: 'Games' }];
/** by hand: what people call short and long, in minutes. A show is as long as one episode of it */
const spans: Record<Kind, (Choice & { from: number; to: number })[]> = {
  movie: [{ value: 'any', label: 'Any length', from: 0, to: Infinity }, { value: 'short', label: 'Under 90 minutes', from: 1, to: 90 }, { value: 'two', label: 'About two hours', from: 90, to: 130 }, { value: 'evening', label: 'A whole evening', from: 130, to: Infinity }],
  show: [{ value: 'any', label: 'Any length', from: 0, to: Infinity }, { value: 'short', label: 'Short episodes', from: 1, to: 31 }, { value: 'evening', label: 'Long episodes', from: 31, to: Infinity }],
};
const timed = (kind: Held): kind is Kind => kind in spans, lengths = (kind: Held) => (timed(kind) ? spans[kind] : [])
/** by hand: how many stars are love */
const LOVED = 4;

/** What there is to set, with what it is set to. `plain`: how it begins, `parts`: the kinds that are in it, where it holds several. */
export function settingsOf({ said, say, begins, kind }: { said: Said; begins: Said; say: (more: Partial<Said>) => void; kind: Held }, { genres = [], parts = [], own = false }: { genres?: string[]; parts?: readonly Choice[]; /** Someone put them in an order. */ own?: boolean } = {}): Setting[] {
  const behind = seens[kind], sorts = timed(kind) ? orders : orders.filter(({ value }) => value !== 'long');
  const one = (key: keyof Said, label: string, icon: Setting['icon'], choices: readonly Choice[], more: Partial<Setting> = {}): Setting => ({ key, label, icon, choices, value: said[key], set: (value) => say({ [key]: value }), plain: begins[key], ...more });
  return [
    ...(parts.length > 1 ? [one('part', 'Kind', 'film', [{ value: '', label: 'Everything' }, ...parts])] : []),
    ...(genres.length ? [one('genre', 'Genre', 'layers', [{ value: '', label: 'Every genre' }, ...genres.map((name) => ({ value: name, label: name, short: name }))])] : []),
    one('seen', behind.label, behind.icon, behind.choices), ...(timed(kind) ? [one('long', 'Length', 'clock', lengths(kind))] : []), one('order', 'Order', 'sliders', own ? [placed, ...sorts] : sorts, { order: true }),
  ];
}

export function answer(titles: Shelved[], genres: string[], said: Said, kind: Held): Shelved[] {
  const { from, to } = lengths(kind).find(({ value }) => value === said.long) ?? { from: 0, to: Infinity }, genre = said.genre ? genres.indexOf(said.genre) : -1;
  return titles.filter((one) => (!said.genre || one.genres.includes(genre)) && (!said.part || one.kind === said.part) && (said.seen === 'any' || (said.seen === 'loved' ? (one.stars ?? 0) >= LOVED : one.seen !== 2)) && (one.minutes ?? 0) >= from && (one.minutes ?? 0) < to);
}

/** `says` stands over its mark, `short` along the side. */
export type Lot = { key: string; mark: string; says?: string; short: string; ids: string[]; /** Which one each of them is, where they stand in someone's order. */ places?: number[] };
const NONE = '–';
/** by hand: as many as a top ten has */
const TEN = 10;
function markOf(one: Shelved, order: Order, kind: Held, now: Date): Omit<Lot, 'ids'> {
  if (order === 'place') { const mark = String(Math.floor(((one.place ?? 1) - 1) / TEN) * TEN + 1); return { key: mark, mark, short: mark }; }
  if (order === 'title') { const mark = letterOf(one); return { key: mark, mark, short: mark }; }
  if (order === 'added') {
    const date = new Date(one.added), month = written(date, { month: 'short' }).slice(0, 3), year = String(date.getFullYear());
    return { key: `${year} ${date.getMonth()}`, mark: month, says: date.getFullYear() === now.getFullYear() ? undefined : year, short: month };
  }
  if (order === 'year') { if (!one.year) return { key: NONE, mark: NONE, says: 'No year', short: NONE }; const decade = Math.floor(one.year / 10) * 10, mark = decade < 1930 ? `${decade}s` : `${String(decade).slice(2)}s`; return { key: String(decade), mark, short: mark }; } // by hand: from here on two digits can mean another century
  if (order === 'stars') { const stars = Math.floor(one.stars ?? 0); return stars ? { key: String(stars), mark: String(stars), says: stars === 1 ? 'Star' : 'Stars', short: String(stars) } : { key: NONE, mark: NONE, says: one.stars ? 'Under a star' : 'No stars yet', short: NONE }; }
  if (!one.minutes) return { key: NONE, mark: NONE, says: 'Nobody says', short: NONE };
  // An episode by tens of minutes, a movie by half hours.
  if (kind === 'show') { const mark = String(Math.max(1, Math.round(one.minutes / 10)) * 10); return { key: mark, mark, says: 'Minutes', short: mark }; }
  const halves = Math.max(1, Math.round(one.minutes / 30)), hours = Math.floor(halves / 2), mark = `${hours || ''}${halves % 2 ? '½' : ''}`;
  return { key: String(halves), mark, says: halves > 2 ? 'Hours' : 'Hour', short: mark };
}
/** `titles` come from A to Z, and so do those that are alike. */
export function lotsOf(titles: Shelved[], order: Order, kind: Held, now = new Date()): Lot[] {
  const by: Record<Order, ((a: Shelved, b: Shelved) => number) | undefined> = {
    title: undefined, added: (a, b) => b.added.localeCompare(a.added), year: (a, b) => (b.year ?? 0) - (a.year ?? 0),
    long: (a, b) => (a.minutes ?? Infinity) - (b.minutes ?? Infinity) || 0, stars: (a, b) => (b.stars ?? 0) - (a.stars ?? 0),
    place: (a, b) => (a.place ?? 0) - (b.place ?? 0),
  };
  const found = new Map<string, Lot>();
  for (const one of by[order] ? [...titles].sort(by[order]) : titles) { const mark = markOf(one, order, kind, now), had = found.get(mark.key); if (had) { had.ids.push(one.id); had.places?.push(one.place!); } else found.set(mark.key, { ...mark, ids: [one.id], ...(order === 'place' && { places: [one.place!] }) }); }
  // What begins with a digit or a sign comes last, wherever a language sorts it.
  const lots = [...found.values()], other = order === 'title' ? lots.findIndex(({ key }) => key === '#') : -1;
  return other < 0 ? lots : [...lots.slice(0, other), ...lots.slice(other + 1), lots[other]!];
}

/** What stands along the side: every letter from A to Z, so each is always in its place, also one with nothing under it. Of anything else only what there is. */
export function marksOf(lots: Lot[], order: Order): { id: string; says: string; none?: boolean }[] {
  const all = lots.map(({ key, short }) => ({ id: key, says: short }));
  const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
  // Another alphabet has its own, and nobody misses these there.
  if (order !== 'title' || !all.some(({ id }) => letters.includes(id))) return all;
  const at = new Map(all.map((one) => [one.id, one]));
  return [...letters.map((says) => at.get(says) ?? { id: says, says, none: true }), ...all.filter(({ id }) => !letters.includes(id))];
}

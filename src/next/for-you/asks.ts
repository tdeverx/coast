// What is in each row, asked for when the row comes near and once a visit. Every line under a card says why it is there. No looks in here.
import { api } from '#lib/ui/client.js';
import type { AlbumsAnswer, CollectionsAnswer, DecadesAnswer, LeftOffAnswer, RatedAnswer, RowSeed } from '#lib/recommendations/your-rows.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { MediaView } from '#lib/ui/types.js';
import { long } from '../card/badges';
import { picturesOf } from '../pictures';
import { nameOf, shownOf, type Shown } from '../titles';
import type { Own } from './spread';

export type One = {
  title: Shown;
  /** The one it is like, for a title that goes along. */
  seed?: MediaView;
  /** What stands before it: a place, a day or a decade, with a few words over it. */
  place?: number | string; label?: string;
};
export type Pile = { id: string; name: string; line: string; arts: string[]; href: string };
export type Filled = { cards: One[]; piles?: Pile[]; show?: MediaView; meet?: [MediaView, MediaView]; at?: number };

/** Fewer than this is no row. */
const ENOUGH = 3, MANY = 20;
const known = (item: ShelfItem): item is MediaView => !('href' in item);
const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** What it has in common with all of these, by what the catalogue says it is. */
export const shares = (item: MediaView, ...all: MediaView[]) => upper((item.genres ?? []).filter((genre) => all.every(({ genres }) => genres?.includes(genre))).slice(0, 2).join(', ').toLowerCase());
const made = ({ genres, runtimeMinutes, year }: MediaView) => [genres?.[0], runtimeMinutes ? long(runtimeMinutes) : year && String(year)].filter(Boolean).join(', ');
const card = (item: MediaView, line: string | undefined, more: Omit<One, 'title'> = {}): One => ({ title: { ...shownOf(item), line: line || (item.year ? String(item.year) : undefined) }, ...more });

/** A day as the calendar has it, whatever the time zone. */
const dateOf = (item: MediaView) => { const [year, month, day] = (item.releaseDate ?? item.firstAiredAt ?? '').slice(0, 10).split('-').map(Number); return year && month && day ? new Date(year, month - 1, day) : undefined; };
/** What comes when, one card for each title and day, with the day before the first of it. */
export function daysOf(items: ShelfItem[], now = new Date()): One[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()), found = new Map<string, { item: MediaView; date: Date; many: number }>();
  for (const item of items) {
    const date = known(item) ? dateOf(item) : undefined;
    if (!date || !known(item) || date < today) continue;
    const key = `${item.showId ?? item.id} ${date.getTime()}`, had = found.get(key);
    if (had) had.many += 1; else found.set(key, { item, date, many: 1 });
  }
  let last = 0;
  return [...found.values()].sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, MANY).map(({ item, date, many }) => {
    const away = Math.round((date.getTime() - today.getTime()) / 86400000), fresh = date.getTime() !== last;
    last = date.getTime();
    const line = item.kind !== 'episode' ? (item.kind === 'show' ? 'A new show' : 'Comes out') : many > 1 ? `${many} episodes` : item.episodeNumber === 1 ? `Season ${item.seasonNumber} starts` : `Season ${item.seasonNumber}, episode ${item.episodeNumber}`;
    const label = away === 0 ? 'Today' : away === 1 ? 'Tomorrow' : date.toLocaleDateString('en-GB', away < 7 ? { weekday: 'long' } : { month: 'long' });
    return { title: { ...shownOf(item, true), line }, ...(fresh && { place: date.getDate(), label }) };
  });
}
/** What was watched when, as someone would say it. */
export const watchedIn = (when: string | undefined, now = new Date()) => {
  if (!when) return undefined;
  const date = new Date(when);
  return `Watched in ${date.toLocaleDateString('en-GB', date.getFullYear() === now.getFullYear() ? { month: 'long' } : { month: 'long', year: 'numeric' })}`;
};
/** In turns from each, and nothing twice. */
export function inTurns<Item extends { id: string }>(lists: Item[][], many: number): { item: Item; from: number }[] {
  const seen = new Set<string>(), all: { item: Item; from: number }[] = [];
  for (let at = 0; all.length < many && lists.some((list) => at < list.length); at++) lists.forEach((list, from) => { const item = list[at]; if (item && !seen.has(item.id) && all.length < many) { seen.add(item.id); all.push({ item, from }); } });
  return all;
}

/** One for a visit: rows about the same title share its answer. */
export class Asks {
  #likes = new Map<string, Promise<MediaView[]>>();
  constructor(private seed: string, private signal: AbortSignal) {}
  #get = <Answer>(path: string, query: Record<string, string> = {}) => api<Answer>(`${path}?${new URLSearchParams(query)}`, undefined, 'GET', { signal: this.signal });
  #items = (path: string, query: Record<string, string>) => this.#get<{ items: ShelfItem[] }>(path, query).then(({ items }) => items.filter(known));
  #like({ item }: RowSeed) {
    const had = this.#likes.get(item.id);
    if (had) return had;
    // The server also counts taste in general. Here only what they really have in common counts.
    const asked = this.#items('experiments/row', { category: 'screen', work: item.id, page: '1', seed: this.seed }).then((all) => all.filter((one) => shares(one, item)));
    this.#likes.set(item.id, asked);
    asked.catch(() => this.#likes.delete(item.id));
    return asked;
  }

  /** Nothing when there is too little for a row. `stars`: which rating, for the row that has them in its title. */
  async fill(own: Own, stars = 5): Promise<Filled | undefined> {
    const filled = await this.#fill(own, stars);
    return own.row === 'stars' || (filled && (filled.piles ?? filled.cards).length >= ENOUGH) ? filled : undefined;
  }
  async #fill(own: Own, stars: number): Promise<Filled | undefined> {
    switch (own.row) {
      case 'top': {
        const items = (await this.#items('discover/browse', { category: 'screen', variant: 'provider-popular', kind: own.kind })).slice(0, 10);
        return items.length < 10 ? undefined : { cards: items.map((item, at) => card(item, [item.genres?.[0], item.year].filter(Boolean).join(', '), { place: at + 1 })) };
      }
      case 'left-off': {
        const { show, items, at } = await this.#get<LeftOffAnswer>('for-you/left-off');
        return show ? { show, at, cards: items.map((item) => ({ title: { ...shownOf(item), line: `Season ${item.seasonNumber}, episode ${item.episodeNumber}` } })) } : undefined;
      }
      case 'because': {
        const lists = await Promise.all(own.seeds.map((seed) => this.#like(seed)));
        return { cards: inTurns(lists, MANY).map(({ item, from }) => card(item, `Like ${nameOf(own.seeds[from]!.item)}`, { seed: own.seeds[from]!.item })) };
      }
      case 'like': return { cards: (await this.#like(own.seed)).slice(0, MANY).map((item) => card(item, shares(item, own.seed.item))) };
      case 'meets': {
        // The first two that have enough between them.
        const lists = await Promise.all(own.seeds.map((seed) => this.#like(seed)));
        for (let a = 0; a < lists.length; a++) for (let b = a + 1; b < lists.length; b++) {
          const one = own.seeds[a]!.item, two = own.seeds[b]!.item, theirs = new Set(lists[b]!.map(({ id }) => id));
          const both = lists[a]!.filter((item) => theirs.has(item.id) && shares(item, one, two));
          if (both.length >= ENOUGH) return { meet: [one, two], cards: both.slice(0, MANY).map((item) => card(item, shares(item, one, two))) };
        }
        return undefined;
      }
      case 'genre': return { cards: (await this.#items('experiments/row', { category: 'screen', genre: own.genre, reason: 'liked', page: '1', seed: this.seed })).slice(0, MANY).map((item) => card(item, made(item))) };
      case 'miss': return { cards: (await this.#items('experiments/recommendations', { category: 'screen', available: 'true', page: '1', seed: this.seed })).slice(0, 6).map((item) => card(item, made(item))) };
      case 'releases': return { cards: daysOf((await this.#get<{ items: ShelfItem[] }>('planning', { view: 'releases', category: 'screen' })).items) };
      case 'years': return { cards: (await this.#get<DecadesAnswer>('for-you/years', { seed: this.seed })).decades.flatMap(({ from, items }) => items.map((item, at) => card(item, item.year ? String(item.year) : undefined, at ? {} : { place: `${from}s` }))) };
      case 'stars': {
        const { items, watched } = await this.#get<RatedAnswer>('for-you/rated', { stars: String(stars) });
        return { cards: items.map((item) => card(item, watchedIn(watched[item.id]))) };
      }
      case 'albums': {
        const { items, plays } = await this.#get<AlbumsAnswer>('for-you/albums');
        const piles = items.map((item): Pile => { const title = shownOf(item), many = plays['workId' in item ? item.workId ?? item.id : item.id] ?? 0; return { id: item.id, name: title.name, line: `${many} ${many === 1 ? 'play' : 'plays'}`, arts: title.talls.slice(0, 1), href: title.href }; });
        return { cards: [], piles: piles.filter(({ arts }) => arts.length) };
      }
      case 'collections': {
        const { items, covers, counts } = await this.#get<CollectionsAnswer>('for-you/collections');
        return { cards: [], piles: items.flatMap((item): Pile[] => {
          const arts = (covers[item.id] ?? []).flatMap((cover) => picturesOf(cover, false).slice(0, 1)), many = counts[item.id] ?? 0;
          return arts.length > 1 ? [{ id: item.id, name: nameOf(item), line: `${many} titles`, arts, href: `/media/${item.id}` }] : [];
        }) };
      }
    }
  }
}

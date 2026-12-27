// What is in each row, asked for when the row comes near and once a visit. No looks in here.
import { api } from '#lib/ui/client.js';
import type { AlbumsAnswer, BeforeAnswer, CollectionsAnswer, DecadesAnswer, ItemsAnswer, LeftOffAnswer, NetworksAnswer, NightsAnswer, RatedAnswer, RowSeed, TonightAnswer } from '#lib/recommendations/your-rows.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { MediaView } from '#lib/ui/types.js';
import { picturesOf } from '../pictures';
import { nameOf, shownOf } from '../titles';
import { ENOUGH, MANY, card, channelsOf, clock, daysOf, inTurns, known, made, minuteOf, shares, watchedIn, type Choice, type Filled, type Pile } from './cards';
import type { Own } from './spread';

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

  /** Nothing when there is too little for a row. `choice`: for a row that has something to choose in its title. */
  async fill(own: Own, choice: Choice = ''): Promise<Filled | undefined> {
    const filled = await this.#fill(own, choice);
    return own.row === 'stars' || own.row === 'in-time' || (own.row === 'networks' && choice) || filled?.channels || (filled && (filled.piles ?? filled.cards).length >= ENOUGH) ? filled : undefined;
  }
  async #fill(own: Own, choice: Choice): Promise<Filled | undefined> {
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
      case 'before': {
        const { next, items, watched } = await this.#get<BeforeAnswer>('for-you/before');
        return next ? { next, cards: items.map((item) => card(item, item.id in watched ? watchedIn(watched[item.id] ?? undefined) ?? 'Watched' : 'Not seen yet')) } : undefined;
      }
      case 'years': return { cards: (await this.#get<DecadesAnswer>('for-you/years', { seed: this.seed })).decades.flatMap(({ from, items }) => items.map((item, at) => card(item, item.year ? String(item.year) : undefined, at ? {} : { place: `${from}s` }))) };
      case 'stars': {
        const { items, watched } = await this.#get<RatedAnswer>('for-you/rated', { stars: String(choice) });
        return { cards: items.map((item) => card(item, watchedIn(watched[item.id]))) };
      }
      case 'in-time': {
        const now = minuteOf(new Date()), { items } = await this.#get<ItemsAnswer>('for-you/in-time', { minutes: String(Number(choice) - now), seed: this.seed });
        return { cards: items.map((item) => card(item, `Over at ${clock(now + (item.runtimeMinutes ?? 0))}`)) };
      }
      case 'tonight': {
        const today = new Date(), at = (hour: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate(), hour);
        const { airing } = await this.#get<TonightAnswer>('for-you/tonight', { from: at(18).toISOString(), to: at(24).toISOString() }), channels = channelsOf(airing);
        const all = channels.flatMap((one) => one.all), items = new Map(airing.map(({ item }) => [item.id, item]));
        return all.length < ENOUGH ? undefined : { channels, start: Math.floor(Math.min(...all.map((one) => one.at)) / 30) * 30, cards: all.map((one) => ({ title: shownOf(items.get(one.id)!, true) })) };
      }
      case 'networks': {
        if (choice) return { cards: (await this.#get<ItemsAnswer>('for-you/network', { name: String(choice) })).items.map((item) => card(item, made(item))) };
        const { networks } = await this.#get<NetworksAnswer>('for-you/networks');
        return { cards: [], piles: networks.map(({ name, many, covers }) => ({ id: name, name, line: `${many} shows`, arts: covers.flatMap((cover) => picturesOf(cover, false).slice(0, 1)), href: '' })).filter(({ arts }) => arts.length > 1) };
      }
      case 'nights': return { cards: (await this.#get<NightsAnswer>('for-you/nights')).nights.map(({ id, at, item, with: people }) => {
        const date = new Date(at);
        return { ...card(item, undefined), key: id, day: date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(date.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) }), hour: clock(minuteOf(date)), faces: people.map(({ username, avatar }) => ({ name: username, art: avatar ?? undefined })) };
      }) };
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

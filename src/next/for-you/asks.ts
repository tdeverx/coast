// What is in each row, asked for when the row comes near and once a visit. No looks in here.
import { api } from '#lib/ui/client.js';
import type { AlbumsAnswer, BeforeAnswer, CollectionsAnswer, Cover, DecadesAnswer, ItemsAnswer, LeftOffAnswer, LovedAnswer, MakersAnswer, NightsAnswer, RatedAnswer, RowSeed, TonightAnswer, WorldsAnswer } from '#lib/recommendations/your-rows.js';
import { makerHref } from '#lib/media/makers.js';
import type { DynamicRow } from '#lib/recommendations/model.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { MediaView } from '#lib/ui/types.js';
import { isWide, picturesOf } from '../pictures';
import type { Detail } from '../title/pages';
import { heroOf, nameOf, shownOf } from '../titles';
import { ENOUGH, MANY, MORE, and, card, channelsOf, clock, dateOf, daysOf, featuredOf, inTurns, known, made, minuteOf, shares, some, watchedIn, type Choice, type Filled, type Pile } from './cards';
import type { Own } from './spread';

/** One for a visit: rows about the same title share its answer. */
export class Asks {
  #likes = new Map<string, Promise<MediaView[]>>();
  #before?: Promise<BeforeAnswer>;
  #collections?: Promise<CollectionsAnswer>;
  /** `personal`: this person has rows of their own. Without it the server answers for everyone. */
  constructor(private seed: string, private signal: AbortSignal, readonly personal = true) {}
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

  #sets() {
    const asked = this.#collections ??= this.#get<CollectionsAnswer>('for-you/collections');
    asked.catch(() => { this.#collections = undefined; });
    return asked;
  }

  /** What the server would show further down, in another order each round. */
  onward = (round: number) => this.#get<{ rows: DynamicRow[] }>(`${this.#from}/feed`, { category: 'screen', seed: `${this.seed}${round}` }).then(({ rows }) => rows);
  get #from() { return this.personal ? 'experiments' : 'discover'; }
  /** Nothing when there is too little for a row. `choice`: for a row that has something to choose in its title. `round`: how often the page came past it before, so it goes on where it was. */
  async fill(own: Own, choice: Choice = '', round = 0): Promise<Filled | undefined> {
    const filled = await this.#fill(own, choice, round);
    return own.row === 'stars' || own.row === 'in-time' || filled?.channels || (filled && (filled.piles ?? filled.cards).length >= ENOUGH) ? filled : undefined;
  }
  async #fill(own: Own, choice: Choice, round: number): Promise<Filled | undefined> {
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
      case 'here': return { cards: (await this.#items(`${this.#from}/recommendations`, { category: 'screen', kind: own.kind, available: 'true', page: String(round + 1), seed: `${this.seed}${round}` })).slice(0, MANY).map((item) => card(item, made(item))) };
      case 'found': return { cards: (await this.#items(`${this.#from}/browse`, { category: 'screen', kind: own.kind, variant: own.variant, page: String(round + 1), seed: `${this.seed}${round}`, ...(own.genre && { genre: own.genre }) })).slice(0, MANY).map((item) => card(item, made(item))) };
      case 'by': return { cards: (await this.#get<ItemsAnswer>(`for-you/${own.of}`, { name: own.name })).items.map((item) => card(item, made(item))) };
      case 'genre': return { cards: (await this.#items(`${this.#from}/row`, { category: 'screen', genre: own.genre, reason: own.reason ?? 'liked', page: String(round + 1), seed: `${this.seed}${round}`, ...(own.kind && { kind: own.kind }), ...(own.here && { available: 'true' }) })).slice(0, MANY).map((item) => card(item, made(item))) };
      case 'miss': return { cards: (await this.#items('experiments/recommendations', { category: 'screen', available: 'true', page: '1', seed: this.seed })).slice(0, 6).map((item) => card(item, made(item))) };
      case 'releases': return { cards: daysOf((await this.#get<{ items: ShelfItem[] }>('planning', { view: 'releases', category: 'screen' })).items) };
      case 'before': {
        const asked = this.#before ??= this.#get<BeforeAnswer>('for-you/before');
        asked.catch(() => { this.#before = undefined; });
        const it = (await asked).all[own.at];
        return it && { next: it.next, on: dateOf(it.on), minutes: it.minutes, ready: it.items.every(({ id }) => id in it.watched), cards: it.items.map((item) => (item.kind === 'episode' ? { title: shownOf(item) } : card(item, item.id in it.watched ? watchedIn(it.watched[item.id] ?? undefined) ?? 'Watched' : 'Not seen yet'))) };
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
      case 'networks': case 'studios': {
        const studios = own.row === 'studios', of = (name: string) => this.#get<ItemsAnswer>(studios ? 'for-you/studio' : 'for-you/network', { name }).then(({ items }) => items);
        const { makers } = await this.#get<MakersAnswer>(`for-you/${own.row}`);
        return { cards: [], piles: makers.map(({ name, many, covers }) => ({ id: name, name, line: `${many} ${studios ? 'movies' : 'shows'}`, arts: covers.flatMap((cover) => picturesOf(cover, false).slice(0, 1)), href: makerHref(own.row, name), more: () => of(name).then((items) => some(items.flatMap((item) => picturesOf(item, false).slice(0, 1)), MORE)) })).filter(({ arts }) => arts.length > 1) };
      }
      case 'worlds': {
        const { worlds } = await this.#get<WorldsAnswer>('for-you/worlds'), tall = (cover: Cover) => picturesOf(cover, false).slice(0, 1);
        return { cards: [], piles: worlds.flatMap(({ id, name, have, picture, covers }): Pile[] => {
          // The world is one wide picture, the first of its titles that has one, and only its titles go round it.
          const wide = picture ?? covers.filter(isWide).flatMap((cover) => picturesOf(cover, true, 'large').slice(0, 1))[0];
          return wide ? [{ id, name, line: `${have} titles`, arts: [wide, ...covers.flatMap(tall)], href: `/worlds/${id}`, more: () => this.#get<ItemsAnswer>('for-you/world', { id }).then(({ items }) => some(items.flatMap(tall), MORE)) }] : [];
        }) };
      }
      case 'nights': return { cards: (await this.#get<NightsAnswer>('for-you/nights')).nights.map(({ id, at, item, with: people }) => {
        const date = new Date(at);
        return { ...card(item, undefined), key: id, day: date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(date.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) }), hour: clock(minuteOf(date)), faces: people.map(({ username, avatar }) => ({ name: username, art: avatar ?? undefined })) };
      }) };
      case 'loved': return { cards: (await this.#get<LovedAnswer>('for-you/loved')).loved.map(({ item, by }) => card(item, and(by.map(({ username }) => username)), { faces: by.map(({ username, avatar }) => ({ name: username, art: avatar ?? undefined })) })) };
      case 'albums': {
        const { items, plays } = await this.#get<AlbumsAnswer>('for-you/albums');
        const piles = items.map((item): Pile => { const title = shownOf(item), many = plays['workId' in item ? item.workId ?? item.id : item.id] ?? 0; return { id: item.id, name: title.name, line: `${many} ${many === 1 ? 'play' : 'plays'}`, arts: title.talls.slice(0, 1), href: title.href }; });
        return { cards: [], piles: piles.filter(({ arts }) => arts.length) };
      }
      case 'collection': {
        for (const item of featuredOf(await this.#sets(), own.day)) {
          const { members } = await this.#get<Detail>(`media/${item.id}`), wide = [item, ...members].filter(isWide).flatMap((one) => picturesOf(one, true, 'whole').slice(0, 1));
          if (members.length < ENOUGH || !wide.length) continue;
          // It starts at the first one they have not seen.
          return { over: { ...heroOf(item), art: wide, facts: ['Collection', `${members.length} titles`] }, at: Math.max(0, members.findIndex(({ watched }) => !watched)), cards: members.map((one) => card(one, undefined)) };
        }
        return undefined;
      }
      case 'collections': {
        const { items, covers, counts } = await this.#sets();
        return { cards: [], piles: items.flatMap((item): Pile[] => {
          const arts = (covers[item.id] ?? []).flatMap((cover) => picturesOf(cover, false).slice(0, 1)), many = counts[item.id] ?? 0;
          return arts.length > 1 ? [{ id: item.id, name: nameOf(item), line: `${many} titles`, arts, href: `/media/${item.id}` }] : [];
        }) };
      }
    }
  }
}

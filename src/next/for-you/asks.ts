// What is in each row, asked for when the row comes near and once a visit. No looks in here.
import { api } from '#lib/ui/client.js';
import type { AlbumsAnswer, BeforeAnswer, CollectionsAnswer, Cover, DecadesAnswer, ItemsAnswer, LovedAnswer, MakersAnswer, NightsAnswer, RatedAnswer, RowSeed, TonightAnswer, WorldsAnswer } from '#lib/recommendations/your-rows.js';
import type { MusicRows } from '#lib/music/pages.js';
import { makerHref } from '#lib/media/makers.js';
import type { DynamicMedium, DynamicRow } from '#lib/recommendations/model.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import { isWide, picturedAs, picturesOf } from '../pictures';
import type { Detail } from '../title/pages';
import { heroOf, nameOf, shownOf } from '../titles';
import { ENOUGH, MANY, MORE, and, card, channelsOf, clock, dateOf, daysOf, doingsOf, featuredOf, known, made, minuteOf, shares, some, watchedIn, type Choice, type Filled, type Pile } from './cards';
import { idOf, mediumOf, shared, type Kind, type Own, type Said } from './spread';

/** The server's word for each medium where it is about what is out. */
const surfaces: Record<DynamicMedium, string> = { screen: 'watch', music: 'listen', reading: 'read', game: 'play' };

/** by hand: as many titles as the server answers for in one go */
const TOGETHER = 8;

/** One for a visit: rows about the same title share its answer. */
export class Asks {
  #likes = new Map<string, Promise<ShelfItem[]>>();
  #before?: Promise<BeforeAnswer>;
  #collections?: Promise<CollectionsAnswer>;
  #music?: Promise<MusicRows>;
  /** `personal`: this person has rows of their own. Without it the server answers for everyone. */
  constructor(private seed: string, private signal: AbortSignal, readonly personal = true) {}
  /** What was asked for in this visit. The same question further down has the same answer, so it is asked once. */
  #had = new Map<string, Promise<unknown>>();
  #get = <Answer>(path: string, query: Record<string, string> = {}): Promise<Answer> => {
    const whole = `${path}?${new URLSearchParams(query)}`, had = this.#had.get(whole) as Promise<Answer> | undefined;
    if (had) return had;
    const asked = api<Answer>(whole, undefined, 'GET', { signal: this.signal });
    this.#had.set(whole, asked);
    asked.catch(() => this.#had.delete(whole));
    return asked;
  };
  #all = (path: string, query: Record<string, string>) => this.#get<{ items: ShelfItem[] }>(path, query).then(({ items }) => items);
  #items = (path: string, query: Record<string, string>) => this.#all(path, query).then((items) => items.filter(known));
  /** The titles whose rows are wanted now. Rows come near a few at a time, and those few are asked for in one go. */
  #wanted = new Map<string, { ids: string[]; got: Promise<Record<string, ShelfItem[]>> }>();
  #alike(medium: string, id: string): Promise<ShelfItem[]> {
    let wait = this.#wanted.get(medium);
    if (!wait || wait.ids.length >= TOGETHER) {
      const ids: string[] = [], mine = { ids, got: new Promise<Record<string, ShelfItem[]>>((done, failed) => setTimeout(() => {
        if (this.#wanted.get(medium) === mine) this.#wanted.delete(medium);
        this.#get<{ rows: Record<string, ShelfItem[]> }>('experiments/rows', { category: medium, works: ids.join(','), page: '1', seed: this.seed }).then(({ rows }) => done(rows), failed);
      })) };
      this.#wanted.set(medium, wait = mine);
    }
    wait.ids.push(id);
    return wait.got.then((rows) => rows[id] ?? []);
  }
  #like({ item }: RowSeed<ShelfItem>) {
    const id = idOf(item), had = this.#likes.get(id);
    if (had) return had;
    // The server also counts taste in general. Here only what they really have in common counts.
    // Only movies and shows say what they are about on their cards. For the rest the server's word is enough.
    const asked = this.#alike(mediumOf(item.kind as Kind), id).then((all) => (known(item) ? all.filter((one) => known(one) && shares(one, item)) : all));
    this.#likes.set(id, asked);
    asked.catch(() => this.#likes.delete(id));
    return asked;
  }

  #sets() {
    const asked = this.#collections ??= this.#get<CollectionsAnswer>('for-you/collections');
    asked.catch(() => { this.#collections = undefined; });
    return asked;
  }

  /** What someone listened to is asked for again. */
  forget() { this.#music = undefined; this.#had.clear(); }

  /** What the server would show further down, in another order each round. One that does not answer is left out, and only when none does is there nothing. */
  async onward(round: number, media: readonly DynamicMedium[]): Promise<Said> {
    const feed = (from: string, query: Record<string, string>) => this.#get<{ rows: DynamicRow[] }>(`${from}/feed`, { ...query, seed: `${this.seed}${round}` }).then(({ rows }) => rows);
    const [yours, ...general] = await Promise.allSettled([this.personal ? feed('experiments', {}) : Promise.resolve([]), ...media.map((category) => feed('discover', { category }))]);
    const rows = (one: PromiseSettledResult<DynamicRow[]>) => (one.status === 'fulfilled' ? one.value : []);
    return { yours: rows(yours), general: general.flatMap(rows) };
  }
  /** Titles of one genre. */
  #genre = ({ kind, genre, reason = 'liked', here, general }: { kind?: Kind; genre: string; reason?: string; here?: boolean; general?: boolean }, round: number) => this.#all(`${this.personal && !general ? 'experiments' : 'discover'}/row`, { category: kind ? mediumOf(kind) : 'screen', genre, reason, page: String(round + 1), seed: `${this.seed}${round}`, ...(kind && { kind }), ...(here && { available: 'true' }) });
  /** Where a row is asked for: what is picked for you, or what is the same for everyone. */
  #from = (own: Own) => (this.personal && !('general' in own && own.general) ? 'experiments' : 'discover');
  /** Nothing when there is too little for a row. `choice`: for a row that has something to choose in its title. `round`: how often the page came past it before, so it goes on where it was. */
  async fill(own: Own, choice: Choice = '', round = 0): Promise<Filled | undefined> {
    const filled = await this.#fill(own, choice, round);
    if (own.row === 'music') return filled && (filled.piles ?? filled.cards).length ? filled : undefined;
    return own.row === 'stars' || own.row === 'in-time' || filled?.channels || (filled && (filled.piles ?? filled.cards).length >= ENOUGH) ? filled : undefined;
  }
  async #fill(own: Own, choice: Choice, round: number): Promise<Filled | undefined> {
    switch (own.row) {
      case 'top': {
        const items = (await this.#items('discover/browse', { category: 'screen', variant: 'provider-popular', kind: own.kind })).slice(0, 10);
        return items.length < 10 ? undefined : { cards: items.map((item, at) => card(item, [item.genres?.[0], item.year].filter(Boolean).join(', '), { place: at + 1 })) };
      }
      case 'because': case 'like': return { cards: (await this.#like(own.seed)).slice(0, MANY).map((item) => card(item, known(item) && known(own.seed.item) ? shares(item, own.seed.item) : undefined)) };
      case 'meets': {
        // The first two that have enough between them.
        const lists = await Promise.all(own.seeds.map((seed) => this.#like(seed).then((all) => all.filter(known))));
        for (let a = 0; a < lists.length; a++) for (let b = a + 1; b < lists.length; b++) {
          const one = own.seeds[a]!.item, two = own.seeds[b]!.item, theirs = new Set(lists[b]!.map(({ id }) => id));
          const both = lists[a]!.filter((item) => theirs.has(item.id) && shares(item, one, two));
          if (both.length >= ENOUGH) return { meet: [one, two], cards: both.slice(0, MANY).map((item) => card(item, shares(item, one, two))) };
        }
        return undefined;
      }
      case 'here': return { cards: (await this.#all(`${this.#from(own)}/recommendations`, { category: mediumOf(own.kind), kind: own.kind, available: 'true', page: String(round + 1), seed: `${this.seed}${round}` })).slice(0, MANY).map((item) => card(item, made(item))) };
      case 'found': return { cards: (await this.#all(`${this.#from(own)}/browse`, { category: mediumOf(own.kind), kind: own.kind, variant: own.variant, page: String(round + 1), seed: `${this.seed}${round}`, ...(own.genre && { genre: own.genre }) })).slice(0, MANY).map((item) => card(item, made(item))) };
      case 'by': return { cards: (await this.#get<ItemsAnswer>(`for-you/${own.of}`, { name: own.name })).items.map((item) => card(item, made(item))) };
      case 'genre': return { cards: (await this.#genre(own, round)).slice(0, MANY).map((item) => card(item, made(item))) };
      case 'mixed': {
        // A part that does not answer is left out. With only one medium left it is the row of a genre, which stands somewhere else.
        const parts = (await Promise.allSettled(own.parts.map((part) => this.#genre(part, round)))).flatMap((one) => (one.status === 'fulfilled' && one.value.length ? [one.value] : []));
        const items = shared(parts.map((all) => ({ all, share: 1 }))).slice(0, MANY);
        const cards = items.map((item) => card(item, made(item)));
        return doingsOf(cards).length > 1 ? { cards } : undefined;
      }
      case 'newest': return { cards: (await this.#all('discover/recommendations', { category: mediumOf(own.kind), kind: own.kind, page: String(round + 1), seed: `${this.seed}${round}` })).slice(0, MANY).map((item) => card(item, made(item))) };
      case 'out': return { cards: (await this.#all('discover', { surface: surfaces[own.medium], section: own.section })).slice(0, MANY).map((item) => card(item, made(item))) };
      case 'friendly': return { cards: (await this.#all('social/popular', { category: own.medium })).slice(0, MANY).map((item) => card(item, undefined)) };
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
        const { airing } = await this.#get<TonightAnswer>('for-you/tonight', { from: at(18).toISOString(), to: at(24).toISOString() }), channels = channelsOf(airing).map((one) => ({ ...one, art: one.all[0]!.art, href: makerHref('networks', one.name) }));
        const all = channels.flatMap((one) => one.all), items = new Map(airing.map(({ item }) => [item.id, item]));
        return all.length < ENOUGH ? undefined : { channels, start: Math.floor(Math.min(...all.map((one) => one.at)) / 30) * 30, cards: all.map((one) => ({ title: shownOf(items.get(one.id)!, true) })) };
      }
      case 'networks': case 'studios': {
        const studios = own.row === 'studios', of = (name: string) => this.#get<ItemsAnswer>(studios ? 'for-you/studio' : 'for-you/network', { name }).then(({ items }) => items);
        const { makers } = await this.#get<MakersAnswer>(`for-you/${own.row}`);
        return { cards: [], piles: makers.map(({ name, many, logo, covers }) => ({ id: name, name, logo, line: `${many} ${studios ? 'movies' : 'shows'}`, arts: covers.flatMap((cover) => picturesOf(cover, false).slice(0, 1)), href: makerHref(own.row, name), more: () => of(name).then((items) => some(items.flatMap((item) => picturesOf(item, false).slice(0, 1)), MORE)) })).filter(({ arts }) => arts.length > 1) };
      }
      case 'worlds': {
        const { worlds } = await this.#get<WorldsAnswer>('for-you/worlds'), tall = (cover: Cover) => picturesOf(cover, false).slice(0, 1);
        return { cards: [], piles: worlds.flatMap(({ id, name, have, logo, picture, covers }): Pile[] => {
          // The world is one wide picture, the first of its titles that has one, and only its titles go round it.
          const wide = picture ?? picturedAs(covers.filter(isWide).flatMap((cover) => picturesOf(cover, true, 'large').slice(0, 1)), {})[0];
          return wide ? [{ id, name, logo, line: `${have} titles`, arts: [wide, ...covers.flatMap(tall)], href: `/worlds/${id}`, more: () => this.#get<ItemsAnswer>('for-you/world', { id }).then(({ items }) => some(items.flatMap(tall), MORE)) }] : [];
        }) };
      }
      case 'nights': return { cards: (await this.#get<NightsAnswer>('for-you/nights')).nights.map(({ id, at, item, with: people }) => {
        const date = new Date(at);
        return { title: shownOf(item, true), key: id, day: `${date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...(date.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) })}, ${clock(minuteOf(date))}`, hour: people.length ? `With ${and(people.map(({ username }) => username))}` : undefined, faces: people.map(({ username, avatar }) => ({ name: username, art: avatar ?? undefined })) };
      }) };
      case 'loved': return { cards: (await this.#get<LovedAnswer>('for-you/loved')).loved.map(({ item, by }) => card(item, and(by.map(({ username }) => username)), { faces: by.map(({ username, avatar }) => ({ name: username, art: avatar ?? undefined })) })) };
      case 'albums': {
        const { items, plays } = await this.#get<AlbumsAnswer>('for-you/albums');
        const piles = items.map((item): Pile => { const title = shownOf(item), many = plays['workId' in item ? item.workId ?? item.id : item.id] ?? 0; return { id: item.id, name: title.name, line: `${many} ${many === 1 ? 'play' : 'plays'}`, arts: title.talls.slice(0, 1), href: title.href }; });
        return { cards: [], piles: piles.filter(({ arts }) => arts.length) };
      }
      case 'music': {
        const asked = this.#music ??= this.#get<MusicRows>('music/rows');
        asked.catch(() => { this.#music = undefined; });
        const items = (await asked)[own.of];
        if (own.of === 'singles') return { cards: items.map((item) => ({ title: shownOf(item) })) };
        return { cards: [], piles: items.map((item): Pile => { const { name, line, talls, href } = shownOf(item); return own.of === 'repeat' ? { id: item.id, name, line, arts: talls.slice(0, 1), href } : { id: item.id, name, arts: talls, href }; }) };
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

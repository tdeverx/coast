// All there is of a type, a genre or a list of one visit: what is known of each, what someone set and how far someone was. It outlives the page, so going back finds it as it was.
import { api, ApiError } from '#lib/ui/client.js';
import type { Past, PastAnswer } from '#lib/history-shelf.js';
import type { ListAnswer } from '#lib/list-pages.js';
import type { PersonShelf } from '#lib/media/details.js';
import type { MakerKind, MakerShelf } from '#lib/media/makers.js';
import { inOrder, type ShelfAnswer, type WhereAnswer, type WhereTitle } from '#lib/screen-pages.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { MediaView } from '#lib/ui/types.js';
import type { Watched as Kind } from '../for-you/spread';
import { Cards } from './cards.svelte';
import { answer, asksWhere, atPart, lotsOf, plain, type Held, type Lot, type Said, type Shelved } from './sentence';

/** by hand: how many of a group come at once */
const PART = 60;
/** Everything there is of something, from A to Z. */
export type Known = Omit<ShelfAnswer, 'titles'> & { titles: Shelved[] };
export type Source<Item extends ShelfItem, All extends Known> = {
  read: (signal: AbortSignal) => Promise<All>;
  /** What it holds, which says what there is to choose from. */
  kind: Held;
  /** Which part of music. */
  part?: MusicPart;
  cards?: Cards<Item>;
  /** Everything in someone's Collection, whether it can be played or not. It is only read once someone wants to see it. */
  kept?: (signal: AbortSignal) => Promise<Known>;
  /** How far someone is in each of them. It is only read once someone sorts by that or wants what comes next. */
  where?: (signal: AbortSignal) => Promise<WhereTitle[]>;
  /** Its cards are asked for by what each of them is. One title can be there many times. */
  byWork?: boolean;
  /** What is set at first, and again once that is something else. */
  said?: (all: All) => Partial<Said>;
};
export class Shelf<Item extends ShelfItem = MediaView, All extends Known = Known> {
  readonly cards: Cards<Item>;
  readonly kind: Held;
  /** What can be played. */
  all = $state.raw<All>();
  #kept = $state.raw<Known>();
  #where = $state.raw<ReadonlyMap<string, WhereTitle>>();
  failed = $state(false);
  /** Not there any more, or not for whoever looks. */
  gone = $state(false);
  said = $state.raw<Said>(plain);
  /** What it is while nobody set anything. Without anything to play it is what someone keeps track of. */
  begins = $derived.by<Said>(() => ({ ...plain, ...(this.all && this.#begin(this.all)) }));
  /** Nothing can be played and nothing is kept track of either. */
  none = $derived.by(() => !!this.all && !this.all.titles.length && (!this.source.kept || !!this.#kept && this.#kept.titles.every(({ out }) => out)));
  /** What is being chosen from, once it is there. */
  now = $derived.by<Known | undefined>(() => {
    const all = this.said.which === 'here' ? this.all : this.#kept, where = this.#where;
    if (!all || !this.source.where || !asksWhere(this.said)) return all;
    return where && { ...all, titles: all.titles.map((one) => { const at = where.get(one.id); return at ? { ...one, ...at } : one; }) };
  });
  /** Which card each of them has, where that is not what it goes by: the title it is, or the part of it that comes next. */
  #works = $derived(new Map((this.now?.titles ?? []).flatMap(({ id, work, at, next }) => { const card = (this.source.where && atPart(this.said.seen) ? this.said.seen === 'next' ? next : at ?? next : undefined) ?? (this.source.byWork ? work : undefined); return card ? [[id, card] as const] : []; })));
  found = $derived.by(() => (this.now ? answer(this.now.titles, this.now, this.said, this.kind) : []));
  lots = $derived.by(() => lotsOf(this.found, this.said.order, this.kind));
  /** How many of each group are there. */
  shown = $state.raw<Record<string, number>>({});
  #heights = new Map<string, Map<string, number>>();
  #gone = new AbortController();
  #said = '';
  constructor(readonly source: Source<Item, All>) { this.kind = source.kind; this.cards = source.cards ?? new Cards<Item>(); }
  #ids = $derived(this.lots.flatMap(({ ids }) => ids));
  #starts = $derived.by(() => { let at = 0; return new Map(this.lots.map(({ key, ids }) => { const from = at; at += ids.length; return [key, from] as const; })); });
  #begin = (all: All): Partial<Said> => ({ ...(this.source.kept && !all.titles.length && { which: 'kept' as const }), ...this.source.said?.(all) });
  #cardsOf = (ids: readonly string[]) => (this.#works.size ? [...new Set(ids.map((id) => this.#works.get(id) ?? id))] : ids);
  card = (id: string) => this.cards.at(this.#works.get(id) ?? id);
  near = (lot: Lot) => lot.ids.slice(0, this.shown[lot.key] ?? PART);
  /** It came near, so its cards are asked for, and those of the groups after it when it is a small one. */
  comes(lot: Lot) { const ids = this.near(lot), from = (this.#starts.get(lot.key) ?? 0) + ids.length; this.cards.want(this.#cardsOf(ids), this.#cardsOf(this.#ids.slice(from, from + PART))); }
  /** The next of a group, once those before are there. */
  further = (lot: Lot) => { const ids = this.near(lot); return ids.length < lot.ids.length && this.cards.has(this.#cardsOf(ids)) ? () => { this.shown = { ...this.shown, [lot.key]: ids.length + PART }; } : undefined; };
  /** What is set in one line, for what changes with it. */
  get as() { return Object.values(this.said).join(' '); }
  get heights() { const had = this.#heights.get(this.as) ?? new Map<string, number>(); this.#heights.set(this.as, had); return had; }
  say = (more: Partial<Said>) => { this.shown = {}; this.said = { ...this.said, ...more }; if (this.said.which !== 'here' && !this.#kept) void this.#keep(); if (asksWhere(this.said) && !this.#where) void this.#locate(); };
  /** The last time each was asked for. */
  #asked: { kept?: Promise<void>; where?: Promise<void> } = {};
  #keep = () => (this.#asked.kept = this.#readKept());
  #locate = () => (this.#asked.where = this.#readWhere());
  async #readKept() {
    try { this.failed = false; this.#kept = await this.source.kept?.(this.#gone.signal); } catch { this.#asked.kept = undefined; if (!this.#gone.signal.aborted) this.failed = true; }
  }
  async #readWhere() {
    if (!this.source.where) return;
    try { this.failed = false; this.#where = new Map((await this.source.where(this.#gone.signal)).map((one) => [one.id, one])); } catch { this.#asked.where = undefined; if (!this.#gone.signal.aborted) this.failed = true; }
  }
  async load() {
    this.failed = this.gone = false;
    // A page that opens on what is kept asks for that just before this.
    const { kept, where } = this.all ? this.#asked : {};
    try {
      const all = await this.source.read(this.#gone.signal), said = this.#begin(all), says = JSON.stringify(said);
      this.all = all;
      // What was asked for since then is as new as this is, so it is waited for and not asked again.
      await Promise.all([this.#kept || this.said.which !== 'here' ? (this.#asked.kept === kept ? this.#keep() : this.#asked.kept) : undefined, this.#where || asksWhere(this.said) ? (this.#asked.where === where ? this.#locate() : this.#asked.where) : undefined]);
      if (says !== this.#said) { const first = !this.#said; this.#said = says; if (!first || says !== '{}') this.say(said); }
    } catch (cause) { if (!this.#gone.signal.aborted) { this.failed = true; this.gone = cause instanceof ApiError && [403, 404].includes(cause.status); } }
  }
  stop() { this.#gone.abort(); this.cards.stop(); }
}

/** by hand: how many someone can come back to */
const KEPT = 6;
const last = new Map<string, { shelf: unknown; who: string; end: () => void }>();
/** The one of the last time, or a new one. What it works out belongs to no page: it would stand still once the page that made it is gone. */
export function kept<One extends { failed: boolean; stop: () => void }>(id: string, who: string, make: () => One): One {
  const had = last.get(id) as { shelf: One; who: string; end: () => void } | undefined, holds = had?.who === who && !had.shelf.failed;
  if (!holds && had) { had.shelf.stop(); had.end(); }
  let shelf = had?.shelf as One, end = had?.end as () => void;
  if (!holds) end = $effect.root(() => { shelf = make(); });
  last.delete(id); last.set(id, { shelf, who, end });
  if (last.size > KEPT) { const [oldest] = last; (oldest![1].shelf as One).stop(); oldest![1].end(); last.delete(oldest![0]); }
  return shelf;
}
type Works = Exclude<Held, Kind>;
/** The parts of music are a shelf each, since a library can have very many songs. */
export type MusicPart = 'album' | 'artist' | 'track';
const readOf = (kind: Kind, kept = false) => (signal: AbortSignal) => api<ShelfAnswer>(`library/shelf?kind=${kind}${kept ? '&kept=true' : ''}`, undefined, 'GET', { signal });
const readWorks = (kind: Works, part?: MusicPart, kept = false) => (signal: AbortSignal) => api<ShelfAnswer>(`library/works?${new URLSearchParams({ type: kind, ...(part && { part }), ...(kept && { kept: 'true' }) })}`, undefined, 'GET', { signal });
/** The card of anything there is, by what it is. */
const anyCards = () => new Cards<ShelfItem>('library/work-cards', (card) => ('workId' in card ? card.workId : undefined));
/** How far someone is in everything of these kinds. */
const whereOf = (...kinds: Exclude<Held, 'music'>[]) => async (signal: AbortSignal) => (await Promise.all(kinds.map((kind) => api<WhereAnswer>(`library/where?type=${kind}`, undefined, 'GET', { signal })))).flatMap(({ titles }) => titles);
export const shelfOf = (kind: Kind, who: string) => kept(kind, who, () => new Shelf({ kind, read: readOf(kind), kept: readOf(kind, true), where: whereOf(kind) }));
/** All albums, artists, songs, books, comics or games. */
export const worksOf = (kind: Works, who: string, part?: MusicPart) => kept(kind === 'music' ? `music ${part ?? 'album'}` : kind, who, () => new Shelf<ShelfItem>({ kind, part, read: readWorks(kind, part), kept: readWorks(kind, part, true), where: kind === 'music' ? undefined : whereOf(kind), cards: anyCards() }));

/** Several kinds together, each genre and server once however any of them writes it, the genre with most titles first. */
export function together(all: { kind: Held | 'album'; answer: ShelfAnswer }[]): Known {
  const many = new Map<string, { name: string; many: number }>(), servers = new Map(all.flatMap(({ answer }) => (answer.servers ?? []).map((one) => [one.id, one] as const)));
  const said = all.flatMap(({ kind, answer }) => answer.titles.map((one) => ({ ...one, kind, named: one.genres.map((at) => answer.genres[at]!), ons: (one.on ?? []).map((at) => answer.servers![at]!.id) })));
  for (const { named } of said) for (const name of named) { const had = many.get(name.toLowerCase()); if (had) had.many += 1; else many.set(name.toLowerCase(), { name, many: 1 }); }
  const genres = [...many].sort(([, a], [, b]) => b.many - a.many || a.name.localeCompare(b.name)), at = new Map(genres.map(([key], i) => [key, i])), place = new Map([...servers.keys()].map((id, i) => [id, i]));
  return { genres: genres.map(([, { name }]) => name), ...(servers.size && { servers: [...servers.values()] }), titles: inOrder(said.map(({ named, ons, ...one }) => ({ ...one, on: ons.map((id) => place.get(id)!), genres: named.map((name) => at.get(name.toLowerCase())!) }))) };
}
/** All there is of several kinds, as one. */
const several = (kinds: readonly Held[], kept = false) => async (signal: AbortSignal) => together(await Promise.all(kinds.map(async kind => ({
  kind: kind === 'music' ? 'album' as const : kind,
  answer: await (kind === 'movie' || kind === 'show' ? readOf(kind, kept) : readWorks(kind, undefined, kept))(signal),
}))));
/** All movies and shows. */
export const screenOf = (who: string) => kept('screen', who, () => new Shelf<ShelfItem>({ kind: 'movie', cards: anyCards(), read: several(['movie', 'show']), kept: several(['movie', 'show'], true), where: whereOf('movie', 'show') }));
/** Only the enabled types, using the same filters and card reader as a mixed library. */
export const genreOf = (name: string, who: string, kinds: readonly Held[]) => kept(`genre ${kinds.join(',')} ${name.toLowerCase()}`, who, () => {
  const read = (kept = false) => async (signal: AbortSignal) => {
    const { titles, ...all } = await several(kinds, kept)(signal);
    const at = all.genres.findIndex(one => one.toLowerCase() === name.toLowerCase());
    return { ...all, titles: titles.filter(one => one.genres.includes(at)) };
  };
  return new Shelf<ShelfItem>({ kind: 'movie', cards: anyCards(), read: read(), kept: read(true) });
});
/** Only the genres and the servers that are left once most of a shelf is not. */
function only(all: Known, holds: (one: Shelved) => boolean): Known {
  const titles = all.titles.filter(holds), used = new Set(titles.flatMap(({ genres }) => genres)), left = [...used].sort((a, b) => a - b), at = new Map(left.map((old, i) => [old, i]));
  return { ...all, genres: left.map((old) => all.genres[old]!), titles: titles.map((one) => ({ ...one, genres: one.genres.map((old) => at.get(old)!) })) };
}
/** What of a studio or a network can be played. */
export const makerOf = (of: MakerKind, name: string, who: string) => { const kind = of === 'studios' ? 'movie' as const : 'show' as const; return kept(`${of} ${name}`, who, () => new Shelf({ kind, read: async (signal) => {
  const [all, { ids }] = await Promise.all([readOf(kind)(signal), api<MakerShelf>(`makers/${of}/here?${new URLSearchParams({ name })}`, undefined, 'GET', { signal })]), theirs = new Set(ids);
  return only(all, ({ id }) => theirs.has(id));
} })); };
/** What of someone can be played, and who they are in each. */
export type Credited = Known & { as: ReadonlyMap<string, string | undefined> };
export const personOf = (id: number, who: string) => kept(`person ${id}`, who, () => new Shelf<ShelfItem, Credited>({ kind: 'movie', cards: anyCards(), read: async (signal) => {
  const { titles } = await api<PersonShelf>(`people/${id}/shelf`, undefined, 'GET', { signal }), as = new Map(titles.map(({ id, as }) => [id, as]));
  const kinds = (['movie', 'show', 'game'] as const).filter((kind) => titles.some((one) => one.kind === kind));
  const all = await Promise.all(kinds.map(async (kind) => ({ kind, answer: await (kind === 'game' ? readWorks(kind) : readOf(kind))(signal) })));
  return { ...only(together(all), ({ id }) => as.has(id)), as };
} }));
/** Everything someone watched, heard, read or played, each title once a day. Nobody's name is your own. */
export type Told = Known & Pick<PastAnswer, 'name' | 'mine'> & { past: ReadonlyMap<string, Past> };
export const historyOf = (username: string, who: string) => kept(`history ${username.toLowerCase()}`, who, () => new Shelf<ShelfItem, Told>({ kind: 'movie', byWork: true, cards: anyCards(), said: () => ({ order: 'added' }), read: async (signal) => {
  const { works, past, ...all } = await api<PastAnswer>(`profile/history?${new URLSearchParams({ username, zone: Intl.DateTimeFormat().resolvedOptions().timeZone })}`, undefined, 'GET', { signal });
  const each = past.map((one) => { const { id: work, ...title } = works[one.work]!; return { one, title: { ...title, work, id: `${work} ${one.at ?? ''}`, added: one.at ?? '', seen: 2 as const, again: one.again } }; });
  return { ...all, past: new Map(each.map(({ one, title }) => [title.id, one])), titles: inOrder(each.map(({ title }) => title)) };
} }));

/** A list someone made. Its cards are asked for by their places in it, since a title can be there twice. */
export type Listed = Known & Pick<ListAnswer, 'list'>;
export const listOf = (id: string, who: string) => kept(`list ${id}`, who, () => new Shelf<ShelfItem, Listed>({
  kind: 'movie', cards: new Cards<ShelfItem>('lists/cards', ({ entryId }) => entryId), said: ({ list }) => ({ order: list.layout === 'letters' ? 'title' : 'place' }),
  read: async (signal) => { const { titles, ...all } = await api<ListAnswer>(`lists/${id}/whole`, undefined, 'GET', { signal }); return { ...all, titles: inOrder(titles.map((one, i) => ({ ...one, here: !!one.here, place: i + 1 }))) }; },
}));

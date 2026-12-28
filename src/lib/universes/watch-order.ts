import * as v from 'valibot';
import type { ProviderTransport } from '#lib/providers/contracts.js';
import { mainOrder } from './order';
import type { Entry, Order, Route, Strand } from './model';

/** Watch Order: which movies and shows belong together, and in which orders people watch them. Open to read, without a key. */
export const WATCH_ORDER_URL = 'https://watchlist.wxlter.dev/api/v1';
/** It allows sixty requests a minute. Coast stays well below that. */
export const WATCH_ORDER_PACE_MS = 1500;

const id = v.pipe(v.string(), v.minLength(1), v.maxLength(200), v.regex(/^[a-zA-Z0-9][\w.-]*$/));
/** A title, or one season of a show, as `id#2`. */
const key = v.pipe(v.string(), v.minLength(1), v.maxLength(210), v.regex(/^[a-zA-Z0-9][\w.-]*(#\d{1,4})?$/));
const name = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(300));
const words = v.fallback(v.pipe(v.string(), v.trim(), v.maxLength(5000)), '');
const day = v.fallback(v.nullish(v.pipe(v.string(), v.isoDate()), null), null);
const link = v.fallback(v.nullish(v.pipe(v.string(), v.url(), v.startsWith('https://'), v.maxLength(1000)), null), null);
const orderSummary = v.object({ id, type: v.string(), name, description: v.optional(words, '') });
const summary = v.object({ id, name, description: v.optional(words, ''), url: v.optional(link, null), orders: v.pipe(v.array(orderSummary), v.maxLength(100)) });
const listSchema = v.object({ franchises: v.pipe(v.array(summary), v.maxLength(2000)) });
const itemSchema = v.object({
  position: v.number(), titleId: id, title: name, kind: v.string(), releaseDate: day,
  importance: v.fallback(v.picklist(['essential', 'recommended', 'optional', 'skippable']), 'recommended'),
  continuityId: v.string(), season: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(1000))), section: v.optional(v.pipe(v.string(), v.maxLength(200))),
});
const universeSchema = v.object({
  ...summary.entries,
  continuities: v.pipe(v.array(v.object({ id: v.string(), name, canonLevel: v.fallback(v.picklist(['main', 'semicanon', 'alternate', 'non-canon']), 'alternate'), hiddenByDefault: v.optional(v.boolean(), false) })), v.maxLength(200)),
  order: v.object({ id, items: v.pipe(v.array(itemSchema), v.maxLength(5000)) }),
  routes: v.optional(v.pipe(v.array(v.object({ id, kind: v.string(), name, description: v.optional(words, ''), titleIds: v.pipe(v.array(key), v.maxLength(5000)), targetTitleId: v.optional(key) })), v.maxLength(500)), []),
});
const titleSchema = v.object({
  id, title: name, originalTitle: v.fallback(v.nullish(v.string(), null), null), releaseDate: day, overview: v.fallback(v.nullish(v.string(), null), null), posterUrl: link,
  tmdbId: v.fallback(v.nullish(v.pipe(v.number(), v.integer(), v.minValue(1)), null), null), tmdbType: v.fallback(v.nullish(v.picklist(['movie', 'tv']), null), null),
  imdbId: v.fallback(v.nullish(v.pipe(v.string(), v.regex(/^tt\d{5,12}$/)), null), null),
  runtimeMin: v.fallback(v.nullish(v.pipe(v.number(), v.minValue(1), v.maxValue(2000)), null), null),
  seasons: v.fallback(v.optional(v.array(v.object({ number: v.number(), episodes: v.number() })), []), []),
});

export type UniverseSummary = v.InferOutput<typeof summary>;
export type WatchOrderTitle = v.InferOutput<typeof titleSchema>;
export type WatchOrderUniverse = { id: string; name: string; description: string; url: string | null; strands: Strand[]; orders: Order[]; routes: Route[]; entries: Entry[] };

export const keyOf = (titleId: string, season?: number) => (season === undefined ? titleId : `${titleId}#${season}`);
/** `phase-1` is a name to a program. People read "Phase 1". */
export const sectionName = (section: string, strands: readonly Strand[]) => {
  const strand = strands.find((one) => one.id === section);
  if (strand) return strand.name;
  if (!/^[a-z0-9-_]+$/.test(section)) return section;
  const said = section.replace(/[-_]+/g, ' ').trim();
  return said.charAt(0).toUpperCase() + said.slice(1);
};
/** The path on TMDB's own picture server, which Coast already knows how to fetch and keep. */
export const posterPath = (url: string | null) => /^https:\/\/image\.tmdb\.org\/t\/p\/\w+(\/[\w.-]+\.(?:jpg|png|webp|svg))$/i.exec(url ?? '')?.[1];

export class WatchOrder {
  #read: ProviderTransport;
  constructor(read: ProviderTransport) { this.#read = read; }
  #get = (path: string, signal?: AbortSignal) => this.#read(path, { signal, headers: { Accept: 'application/json', 'User-Agent': 'Coast' } });
  async list(signal?: AbortSignal): Promise<UniverseSummary[]> { return v.parse(listSchema, await this.#get('franchises', signal)).franchises; }
  async title(titleId: string, signal?: AbortSignal): Promise<WatchOrderTitle> { return v.parse(titleSchema, await this.#get(`titles/${encodeURIComponent(titleId)}`, signal)); }
  /** One answer holds one order, so a universe takes as many as it has. */
  async universe(about: UniverseSummary, signal?: AbortSignal): Promise<WatchOrderUniverse> {
    const orders: Order[] = [], entries = new Map<string, Entry>();
    let strands: Strand[] = [], routes: Route[] = [];
    for (const order of mainOrder(about.orders).slice(0, 12)) {
      const answer = v.parse(universeSchema, await this.#get(`franchises/${encodeURIComponent(about.id)}?order=${encodeURIComponent(order.id)}`, signal));
      if (answer.order.id !== order.id) continue;
      strands = answer.continuities.map(({ canonLevel, hiddenByDefault, ...one }) => ({ ...one, level: canonLevel, hidden: hiddenByDefault }));
      routes = answer.routes.map(({ titleIds, targetTitleId, ...one }) => ({ ...one, keys: titleIds, target: targetTitleId }));
      const items = answer.order.items.toSorted((one, other) => one.position - other.position), steps: Order['steps'] = [];
      for (const item of items) {
        const key = keyOf(item.titleId, item.season);
        if (steps.some((step) => step.key === key)) continue;
        steps.push({ key, ...(item.section && { part: sectionName(item.section, strands) }) });
        if (!entries.has(key)) entries.set(key, { key, titleId: item.titleId, season: item.season ?? null, name: item.title, kind: item.kind, out: item.releaseDate, weight: item.importance, strand: item.continuityId });
      }
      if (steps.length) orders.push({ ...order, steps });
    }
    return { id: about.id, name: about.name, description: about.description, url: about.url, strands, orders, routes, entries: [...entries.values()] };
  }
}

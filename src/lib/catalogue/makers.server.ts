import * as v from 'valibot';
import { and, eq, sql } from 'drizzle-orm';
import { makerParts, type MakerAnswer, type MakerKind, type MakerPart, type MakerShelf, type MakerTitles } from '#lib/media/makers.js';
import type { Metadata } from '#lib/providers/contracts.js';
import { getTmdb } from '#lib/providers/tmdb/connection.server.js';
import { tmdbArtworkUrl } from '#lib/providers/tmdb/artwork.server.js';
import { providerRowCache } from '#lib/recommendations/provider-read.server.js';
import type { TonightAnswer } from '#lib/recommendations/your-rows.js';
import { coverOf, networkOf, tonight } from '#lib/recommendations/your-rows.server.js';
import { getConfig } from '#lib/server/config.js';
import { getDb } from '#lib/server/db/index.js';
import { withReadCancellation } from '#lib/server/db/read-cancellation.js';
import * as s from '#lib/server/db/schema.js';
import { requireFeature } from '#lib/server/features.js';
import { hasPermittedMediaSource, mediaViewsForIds } from '#lib/server/queries/media.js';
import { AppError } from '#lib/server/security/errors.js';
import type { MediaView } from '#lib/ui/types.js';
import { factsOf, kinds, madeBy } from './maker-facts.server';
import { persistScreenListings } from './service.server';

/** How many stand in each row, how many make the wall, and how many a page of everything has. */
const NEWEST = 6, BEST = 10, WALL = 18, PER_DECADE = 6, PAGE = 24;
/** Pages of TMDB: the most popular ones that fill the decades, and how many are read on when a page has only what you have. */
const FILLS = 3, ONWARD = 5;
const nameSchema = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(250));
const pageSchema = v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(500));
const momentSchema = v.pipe(v.string(), v.isoTimestamp());

type Listing = { items: Metadata[]; pages: number; total: number };
const listings = providerRowCache<Listing>(200);
type Asked = { userId: string; of: MakerKind; name: string; signal: AbortSignal };

/** A network or a studio by its name: the top of its page, everything of it page by page, and what it shows between two moments. */
export async function makerData(userId: string, path: string[], url: URL, signal: AbortSignal): Promise<MakerAnswer | MakerTitles | MakerShelf | TonightAnswer> {
  await requireFeature(userId, 'screen');
  const [of, what] = path, get = (key: string) => url.searchParams.get(key);
  if ((of !== 'networks' && of !== 'studios') || path.length > 2) throw new AppError(404, 'This page was not found.');
  const asked: Asked = { userId, of, name: v.parse(nameSchema, get('name')), signal };
  if (!what) return about(asked);
  if (what === 'titles') return titles(asked, v.parse(v.picklist(makerParts), get('which') ?? 'all'), v.parse(pageSchema, Number(get('page') ?? 1)));
  if (what === 'here') return { ids: (await owned(asked)).map(({ id }) => id) };
  if (what === 'airing' && of === 'networks') {
    const from = v.parse(momentSchema, get('from')), to = v.parse(momentSchema, get('to'));
    return withReadCancellation(signal, () => tonight(userId, from, to, { network: asked.name }));
  }
  throw new AppError(404, 'This page was not found.');
}

/** What you can play of it, the newest first. A title can be by several. */
async function owned({ userId, of, name, signal }: Asked) {
  const named = sql`exists(select 1 from metadata_snapshots snapshot,${madeBy(of)} where snapshot.media_id=${s.media.id} and btrim(made->>'name')=${name})`;
  return withReadCancellation(signal, async () => Array.from(await getDb().execute<{ id: string; year: number | null; score: number | null }>(sql`
    select ${s.media.id} as id,${s.media.year} as year,(
      select max((snapshot.raw->'facts'->'audience'->>'score')::float) from metadata_snapshots snapshot
      where snapshot.media_id=${s.media.id} and snapshot.provider='tmdb' and (snapshot.raw->'facts'->'audience'->>'votes')::int>=100
    ) as score from ${s.media}
    where ${and(eq(s.media.kind, kinds[of]), eq(s.media.catalogueExcluded, false), hasPermittedMediaSource(userId))}
      and (${named}${of === 'networks' ? sql` or ${networkOf(sql`${s.media.id}`)}=${name}` : sql``})
    order by ${s.media.releaseDate} desc nulls last,${s.media.year} desc nulls last,${s.media.id}`)));
}
/** Which one it is on TMDB. Two can have one name: then it is the one more titles are by. */
async function idOf({ of, name, signal }: Asked) {
  const [found] = await withReadCancellation(signal, async () => getDb().execute<{ id: string }>(sql`
    select made->>'id' as id from metadata_snapshots snapshot join media m on m.id=snapshot.media_id and m.kind=${kinds[of]},${madeBy(of)}
    where snapshot.provider='tmdb' and btrim(made->>'name')=${name} and made->>'id'~'^[1-9][0-9]{0,8}$'
    group by 1 order by count(*) desc,1 limit 1`));
  return found && Number(found.id);
}
/** What TMDB lists of it. Nothing without TMDB, or for one it has no number for. No viewer goes along. */
async function outside(asked: Asked) {
  const [source, id] = await Promise.all([getTmdb(), idOf(asked)]);
  if (!source || !id) return undefined;
  const kind = kinds[asked.of], today = new Date().toISOString().slice(0, 10);
  return {
    facts: () => factsOf(source, asked.of, id),
    read: (order: 'popular' | 'rated' | 'newest', page: number) => listings(JSON.stringify([source.cacheScope, kind, id, order, page, order === 'newest' ? today : '']), asked.signal, signal => source.madeBy(kind, id, order, page, today, signal)),
  };
}
async function viewsOf({ userId, signal }: Asked, ids: string[]) {
  const views = new Map((await withReadCancellation(signal, () => mediaViewsForIds(userId, [...new Set(ids)]))).map(item => [item.id, item]));
  return (wanted: string[]) => wanted.flatMap(id => views.get(id) ?? []);
}
const yearOf = ({ releaseDate }: Metadata) => { const year = Number(releaseDate?.slice(0, 4)); return year >= 1880 ? year : undefined; };

async function about(asked: Asked): Promise<MakerAnswer> {
  const [mine, source] = await Promise.all([owned(asked), outside(asked)]);
  if (!mine.length && !source) throw new AppError(404, 'This page was not found.');
  // Each part stands on its own: what TMDB does not answer is made of what is here.
  const settled = async <T>(read: (() => Promise<T>) | undefined) => { try { return await read?.(); } catch { asked.signal.throwIfAborted(); return undefined; } };
  const [facts, newest, best, ...popular] = await Promise.all([
    settled(source?.facts), settled(source && (() => source.read('newest', 1))), settled(source && (() => source.read('rated', 1))),
    ...Array.from({ length: FILLS }, (_, i) => settled(source && (() => source.read('popular', i + 1)))),
  ]);
  const pool = new Map<number, Metadata[]>();
  for (const item of popular.flatMap(page => page?.items ?? [])) { const year = yearOf(item); if (year) pool.set(Math.floor(year / 10) * 10, [...(pool.get(Math.floor(year / 10) * 10) ?? []), item]); }
  // Only what a row has room for is taken into the catalogue, never everything somebody ever made.
  const keep = (items: Metadata[] | undefined) => persistScreenListings(items ?? [], asked.signal);
  const latest = await keep(newest?.items.filter(({ backdropPath }) => backdropPath).slice(0, NEWEST)), rated = await keep(best?.items.slice(0, BEST));
  const wall = [...mine.slice(0, WALL).map(({ id }) => id), ...await keep(popular[0]?.items.slice(0, Math.max(0, WALL - mine.length)))];
  const decades: { from: number; ids: string[] }[] = [];
  for (const from of [...new Set([...pool.keys(), ...mine.flatMap(({ year }) => (year && year >= 1880 ? [Math.floor(year / 10) * 10] : []))])].sort((a, b) => b - a)) {
    const here = mine.filter(({ year }) => year && Math.floor(year / 10) * 10 === from).map(({ id }) => id), more = here.length < PER_DECADE ? await keep(pool.get(from)?.slice(0, PER_DECADE)) : [];
    decades.push({ from, ids: [...new Set([...here, ...more])].slice(0, PER_DECADE) });
  }
  const top = rated.length ? rated : mine.filter(({ score }) => score).sort((a, b) => b.score! - a.score!).slice(0, BEST).map(({ id }) => id), first = latest.length ? latest : mine.slice(0, NEWEST).map(({ id }) => id);
  const views = await viewsOf(asked, [...wall, ...first, ...top, ...decades.flatMap(({ ids }) => ids)]);
  // At the top of a page it is larger than in a row.
  const logo = facts?.logo && tmdbArtworkUrl(facts.logo.replace('/w342/', '/w780/'), (await getConfig()).cacheTmdbArtwork, true) || undefined;
  return {
    links: [], ...facts, logo, name: asked.name, kind: asked.of, here: mine.length, total: popular[0]?.total, wall: views(wall).map(coverOf), newest: views(first), best: views(top),
    decades: decades.map(({ from, ids }) => ({ from, items: views(ids) })).filter(({ items }) => items.length),
  };
}

async function titles(asked: Asked, which: MakerPart, page: number): Promise<MakerTitles> {
  const source = which === 'here' ? undefined : await outside(asked);
  if (!source) {
    if (which === 'away') return { items: [], page: 1, pages: 1, total: 0 };
    const mine = await owned(asked), pages = Math.max(1, Math.ceil(mine.length / PAGE)), now = Math.min(page, pages), ids = mine.slice((now - 1) * PAGE, now * PAGE).map(({ id }) => id);
    return { items: (await viewsOf(asked, ids))(ids), page: now, pages, total: mine.length };
  }
  const items: MediaView[] = [];
  for (let now = page; ; now++) {
    const { items: found, pages, total } = await source.read('popular', now), ids = await persistScreenListings(found, asked.signal);
    items.push(...(await viewsOf(asked, ids))(ids).filter(({ available }) => which === 'all' || !available));
    if (items.length >= PAGE / 2 || now >= pages || now - page + 1 >= ONWARD || now >= 500) return { items, page: now, pages, total };
  }
}

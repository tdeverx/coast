import { eq, notInArray, sql } from 'drizzle-orm';
import type { Metadata } from '#lib/providers/contracts.js';
import { persistScreenListings } from '#lib/catalogue/service.server.js';
import { getConfig } from '#lib/server/config.js';
import { getDb } from '#lib/server/db/index.js';
import * as s from '#lib/server/db/schema.js';
import { ProviderHttpError, createProviderTransport } from '#lib/server/security/provider-fetch.js';
import { titleMedia } from './match.server';
import { WATCH_ORDER_URL, WatchOrder, posterPath, type WatchOrderTitle, type WatchOrderUniverse } from './watch-order';

const hour = 3_600_000, listEvery = 24 * hour, listedKey = 'universes.listed';
/** An order changes when something new comes out, the numbers of a title hardly ever. */
const universeEvery = '7 days', titleEvery = '90 days';
const LISTINGS = 40;

export const watchOrder = () => new WatchOrder(createProviderTransport({ provider: 'watch-order', baseUrl: WATCH_ORDER_URL, approved: true, allowedPorts: [443], maxResponseBytes: 4 * 1024 ** 2, queueTimeoutMs: 120_000 }));

export async function saveUniverse(universe: WatchOrderUniverse, position: number) {
  const { id, entries, ...rest } = universe, values = { ...rest, position, fetchedAt: new Date() };
  await getDb().transaction(async (tx) => {
    await tx.insert(s.universes).values({ id, ...values }).onConflictDoUpdate({ target: s.universes.id, set: values });
    await tx.delete(s.universeEntries).where(eq(s.universeEntries.universeId, id));
    if (entries.length) await tx.insert(s.universeEntries).values(entries.map((entry, at) => ({ ...entry, universeId: id, position: at })));
  });
}
export async function saveTitle(title: WatchOrderTitle) {
  const values = {
    mediaKind: title.tmdbType === 'movie' ? 'movie' as const : title.tmdbType === 'tv' ? 'show' as const : null,
    tmdbId: title.tmdbId === null ? null : String(title.tmdbId), imdbId: title.imdbId, runtimeMinutes: title.runtimeMin,
    episodes: Object.fromEntries(title.seasons.map(({ number, episodes }) => [String(number), episodes])),
    listing: { title: title.title, originalTitle: title.originalTitle ?? undefined, overview: title.overview ?? undefined, posterPath: posterPath(title.posterUrl), releaseDate: title.releaseDate ?? undefined },
    fetchedAt: new Date(),
  };
  await getDb().insert(s.universeTitles).values({ id: title.id, ...values }).onConflictDoUpdate({ target: s.universeTitles.id, set: values });
}

/** A title of a universe that someone here has something of gets a page and a cover, as one found under Discover does, so it can be asked for. */
export async function knowTitles(signal?: AbortSignal) {
  const missing = await getDb().execute<{ tmdb_id: string; imdb_id: string | null; media_kind: 'movie' | 'show'; listing: { title: string } & Partial<Metadata> }>(sql`
    with matched as materialized (select t.id, ${titleMedia(sql`t`)} as media_id from universe_titles t),
    alive as (select distinct e.universe_id from universe_entries e join matched m on m.id=e.title_id join availability a on a.media_id=m.media_id and a.state='available'
      union select distinct e.universe_id from universe_entries e join matched m on m.id=e.title_id join episodes p on p.show_id=m.media_id join availability a on a.media_id=p.media_id and a.state='available')
    select distinct t.id, t.tmdb_id, t.imdb_id, t.media_kind, t.listing from universe_titles t join matched m on m.id=t.id and m.media_id is null
    join universe_entries e on e.title_id=t.id join alive on alive.universe_id=e.universe_id where t.tmdb_id is not null and t.media_kind is not null order by t.id`);
  const listings = Array.from(missing, ({ tmdb_id, imdb_id, media_kind, listing }): Metadata => ({ provider: 'tmdb', externalId: tmdb_id, kind: media_kind, ...listing, externalIds: { tmdb: tmdb_id, ...(imdb_id && { imdb: imdb_id }) } }));
  for (let at = 0; at < listings.length; at += LISTINGS) { signal?.throwIfAborted(); await persistScreenListings(listings.slice(at, at + LISTINGS), signal); }
  return listings.length;
}

/** What is wrong with one answer keeps none of the others waiting. Being told to wait, or no answer at all, ends the round. */
const only = (cause: unknown) => (cause instanceof Error && cause.name === 'ValiError') || (cause instanceof ProviderHttpError && [400, 404, 410].includes(cause.status));

let again = 0, running: AbortController | undefined;
/** Asked every minute, unless the last one is still at it. Each part is kept as soon as it is there, so one that was cut short goes on where it was. */
export async function universeRound(service = watchOrder()): Promise<number> {
  if (!(await getConfig()).universes || Date.now() < again) return 0;
  const { signal } = running = new AbortController(), db = getDb();
  let done = 0;
  // Turned off halfway, it stops there.
  const goes = async () => { signal.throwIfAborted(); return (await getConfig()).universes; };
  try {
    const [listed] = await db.select().from(s.systemSettings).where(eq(s.systemSettings.key, listedKey));
    const stale = sql`${s.universes.fetchedAt} < now() - ${universeEvery}::interval`;
    if (!listed || Date.now() - listed.updatedAt.getTime() > listEvery) {
      const all = await service.list(signal);
      const kept = new Map((await db.select({ id: s.universes.id, stale: sql<boolean>`${stale}` }).from(s.universes)).map((one) => [one.id, one.stale]));
      for (const [position, about] of all.entries()) {
        if (kept.get(about.id) === false) continue;
        if (!await goes()) return done;
        try { await saveUniverse(await service.universe(about, signal), position); done++; } catch (cause) { if (!only(cause)) throw cause; }
      }
      // An empty answer is a fault over there, not the end of every universe.
      if (all.length) await db.delete(s.universes).where(notInArray(s.universes.id, all.map(({ id }) => id)));
      await db.insert(s.systemSettings).values({ key: listedKey, value: true, updatedAt: new Date() }).onConflictDoUpdate({ target: s.systemSettings.key, set: { updatedAt: new Date() } });
    }
    const open = await db.execute<{ id: string; name: string }>(sql`select e.title_id as id, min(e.name) as name from universe_entries e left join universe_titles t on t.id=e.title_id
      where t.id is null or t.fetched_at < now() - ${titleEvery}::interval group by e.title_id order by min(e.position), e.title_id`);
    for (const { id, name } of open) {
      if (!await goes()) return done;
      try { await saveTitle(await service.title(id, signal)); done++; }
      catch (cause) {
        if (!only(cause)) throw cause;
        // Kept as one nobody knows, so it is not asked for again every minute.
        await saveTitle({ id, title: name, originalTitle: null, releaseDate: null, overview: null, posterUrl: null, tmdbId: null, tmdbType: null, imdbId: null, runtimeMin: null, seasons: [] });
      }
    }
    await knowTitles(signal);
    // Everything is there. What is added to the library meanwhile is matched when a page is read.
    again = Date.now() + hour;
    return done;
  } catch (cause) { again = Date.now() + (cause instanceof ProviderHttpError && cause.retryAfterSeconds ? cause.retryAfterSeconds * 1000 : 10 * 60_000); throw cause; }
}
/** After the switch was turned on nobody waits for the next hour. */
export const universesSoon = () => { again = 0; };
export function stopUniverseRound() { running?.abort(new DOMException('Coast is stopping.', 'AbortError')); }

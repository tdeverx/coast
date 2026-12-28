import { eq, notInArray, sql } from 'drizzle-orm';
import type { Metadata } from '#lib/providers/contracts.js';
import { persistScreenListings } from '#lib/catalogue/service.server.js';
import { getConfig } from '#lib/server/config.js';
import { getDb } from '#lib/server/db/index.js';
import * as s from '#lib/server/db/schema.js';
import { ProviderHttpError, createProviderTransport } from '#lib/server/security/provider-fetch.js';
import { titleMedia } from './match.server';
import { chosen, playable } from './shown.server';
import { WATCH_ORDER_URL, WatchOrder, posterPath, type WatchOrderTitle, type WatchOrderWorld } from './watch-order';

const hour = 3_600_000, listEvery = 24 * hour, listedKey = 'worlds.listed';
/** An order changes when something new comes out, the numbers of a title hardly ever. */
const worldEvery = '7 days', titleEvery = '90 days';
const LISTINGS = 40;

export const watchOrder = () => new WatchOrder(createProviderTransport({ provider: 'watch-order', baseUrl: WATCH_ORDER_URL, approved: true, allowedPorts: [443], maxResponseBytes: 4 * 1024 ** 2, queueTimeoutMs: 120_000 }));

export async function saveWorld(world: WatchOrderWorld, position: number) {
  const { id, entries, ...rest } = world, values = { ...rest, position, fetchedAt: new Date() };
  await getDb().transaction(async (tx) => {
    await tx.insert(s.worlds).values({ id, ...values }).onConflictDoUpdate({ target: s.worlds.id, set: values });
    await tx.delete(s.worldEntries).where(eq(s.worldEntries.worldId, id));
    if (entries.length) await tx.insert(s.worldEntries).values(entries.map((entry, at) => ({ ...entry, worldId: id, position: at })));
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
  await getDb().insert(s.worldTitles).values({ id: title.id, ...values }).onConflictDoUpdate({ target: s.worldTitles.id, set: values });
}

/** A title of a world that is shown gets a page and a cover, as one found under Discover does, so it can be asked for. */
export async function knowTitles(signal?: AbortSignal) {
  const missing = await getDb().execute<{ tmdb_id: string; imdb_id: string | null; media_kind: 'movie' | 'show'; listing: { title: string } & Partial<Metadata> }>(sql`
    with matched as materialized (select t.id, ${titleMedia(sql`t`)} as media_id from universe_titles t),
    alive as (select u.id as universe_id from universes u where coalesce(${chosen(sql`u.id`)}, u.id in (select p.universe_id from (${playable}) p)))
    select distinct t.id, t.tmdb_id, t.imdb_id, t.media_kind, t.listing from universe_titles t join matched m on m.id=t.id and m.media_id is null
    join universe_entries e on e.title_id=t.id join alive on alive.universe_id=e.universe_id where t.tmdb_id is not null and t.media_kind is not null order by t.id`);
  const listings = Array.from(missing, ({ tmdb_id, imdb_id, media_kind, listing }): Metadata => ({ provider: 'tmdb', externalId: tmdb_id, kind: media_kind, ...listing, externalIds: { tmdb: tmdb_id, ...(imdb_id && { imdb: imdb_id }) } }));
  for (let at = 0; at < listings.length; at += LISTINGS) { signal?.throwIfAborted(); await persistScreenListings(listings.slice(at, at + LISTINGS), signal); }
  return listings.length;
}

/** What is wrong with one answer keeps none of the others waiting. Being told to wait, or no answer at all, ends the round. */
const only = (cause: unknown) => (cause instanceof Error && cause.name === 'ValiError') || (cause instanceof ProviderHttpError && [400, 404, 410].includes(cause.status));

let again = 0, running: AbortController | undefined;
/** Asked every minute, unless the last one is still at it. Of a world that is turned off nothing is asked but its name and what is in it, once. Each part is kept as soon as it is there, so one that was cut short goes on where it was. */
export async function worldRound(service = watchOrder()): Promise<number> {
  if (!(await getConfig()).worlds || Date.now() < again) return 0;
  const { signal } = running = new AbortController(), db = getDb();
  let done = 0;
  // Turned off halfway, it stops there.
  const goes = async () => { signal.throwIfAborted(); return (await getConfig()).worlds; };
  try {
    const [listed] = await db.select().from(s.systemSettings).where(eq(s.systemSettings.key, listedKey));
    const stale = sql`${s.worlds.fetchedAt} < now() - ${worldEvery}::interval`;
    if (!listed || Date.now() - listed.updatedAt.getTime() > listEvery) {
      const all = await service.list(signal);
      const kept = new Map((await db.select({ id: s.worlds.id, stale: sql<boolean>`${stale} and ${chosen(sql`${s.worlds.id}`)} is not false` }).from(s.worlds)).map((one) => [one.id, one.stale]));
      for (const [position, about] of all.entries()) {
        if (kept.get(about.id) === false) continue;
        if (!await goes()) return done;
        try { await saveWorld(await service.world(about, signal), position); done++; } catch (cause) { if (!only(cause)) throw cause; }
      }
      // An empty answer is a fault over there, not the end of every world.
      if (all.length) await db.delete(s.worlds).where(notInArray(s.worlds.id, all.map(({ id }) => id)));
      await db.insert(s.systemSettings).values({ key: listedKey, value: true, updatedAt: new Date() }).onConflictDoUpdate({ target: s.systemSettings.key, set: { updatedAt: new Date() } });
    }
    const open = await db.execute<{ id: string; name: string }>(sql`select e.title_id as id, min(e.name) as name from universe_entries e left join universe_titles t on t.id=e.title_id
      where ${chosen(sql`e.universe_id`)} is not false and (t.id is null or t.fetched_at < now() - ${titleEvery}::interval) group by e.title_id order by min(e.position), e.title_id`);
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
export const worldsSoon = () => { again = 0; };
export function stopWorldRound() { running?.abort(new DOMException('Coast is stopping.', 'AbortError')); }

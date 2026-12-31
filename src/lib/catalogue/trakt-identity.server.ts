import { and, eq, sql } from 'drizzle-orm';
import { getDb } from '#lib/server/db/index.js';
import { media, externalIds, episodes, seasons, metadataSnapshots } from '#lib/server/db/schema.js';
import { linkedTrakt, traktEntry } from '#lib/sync/trakt-identity.server.js';
import type { TraktRecord } from '#lib/providers/trakt/adapter.server.js';
import { CatalogueIdentityConflict, ingestMetadata, importTmdbTitle, catalogueDetails, loadSeries } from './service.server';
import { getTmdb } from '#lib/providers/tmdb/connection.server.js';
import { ProviderHttpError } from '#lib/server/security/provider-fetch.js';
import { providerCache } from '#lib/server/utils/provider-cache.js';
import { attachTmdbShow, importTraktChild, importTraktShow } from './trakt-fallback.server';
import { prepareTraktCatalogue } from './trakt-batch.server';
import type { Metadata } from '#lib/providers/contracts.js';
import { createTmdbCatalogueMatcher, tmdbShowIdentity } from './tmdb-match.server';
import { linkedPlace, type Place } from './show-links.server';

// Only suppress a redundant guide refresh for an exact public identity.
// Local bindings are checked first, so a catalogue repair takes effect immediately.
const absentEpisodes = providerCache<boolean>(512, 5 * 60_000);
const gapKey = (showId: string, tmdb: string, episodeId: number) => [showId, tmdb, episodeId].join(':');
const recentlyMissing = (showId: string, tmdb: string, episodeId: number) =>
  absentEpisodes.peek(gapKey(showId, tmdb, episodeId)) === true;

/** Bind only the Trakt alias. A verified TMDB episode in the same TMDB show
 * can take precedence over a numbering scheme from another provider. */
async function bindTraktEpisodeByTmdb(
  showId: string,
  show: NonNullable<TraktRecord['show']>,
  episode: NonNullable<TraktRecord['episode']>
) {
  if (!show.ids.tmdb || !episode.ids.tmdb) return null;
  const traktId = String(episode.ids.trakt);
  return getDb().transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`tmdb:episode:${episode.ids.tmdb}`},0))`);
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`trakt:episode:${traktId}`},0))`);
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`show:${showId}`},0))`);
    const [anchor] = await tx.select({ item: media })
      .from(episodes).innerJoin(media, eq(media.id, episodes.mediaId))
      .innerJoin(externalIds, and(eq(externalIds.mediaId, episodes.mediaId), eq(externalIds.provider, 'tmdb'),
        eq(externalIds.mediaKind, 'episode'), eq(externalIds.externalId, String(episode.ids.tmdb))))
      .where(and(eq(episodes.showId, showId), eq(media.catalogueExcluded,false),
        sql`((${episodes.seasonNumber}=${episode.season} and ${episodes.episodeNumber}=${episode.number}) or exists (
          select 1 from metadata_snapshots snapshot where snapshot.media_id=${episodes.mediaId} and snapshot.provider='tmdb'
            and snapshot.raw->>'externalId'=${String(episode.ids.tmdb)}))`,
        sql`exists (select 1 from external_ids parent where parent.media_id=${showId} and parent.provider='tmdb' and parent.media_kind='show' and parent.external_id=${String(show.ids.tmdb)})`));
    if (!anchor) return null;
    const [bound] = await tx.insert(externalIds)
      .values({ mediaId: anchor.item.id, provider: 'trakt', externalId: traktId, mediaKind: 'episode' })
      .onConflictDoNothing().returning({ id: externalIds.id });
    if (bound) return anchor.item;
    const [existing] = await tx.select({ mediaId: externalIds.mediaId }).from(externalIds)
      .where(and(eq(externalIds.provider, 'trakt'), eq(externalIds.externalId, traktId), eq(externalIds.mediaKind, 'episode')));
    return existing?.mediaId === anchor.item.id ? anchor.item : null;
  });
}

/** Import binds identities. Updating stale descriptions, artwork or language
 * belongs to metadata maintenance, even for a discovery-only snapshot. */
async function existingRoot(kind: 'movie' | 'show', ids: Record<string,string>) {
  const [known] = await getDb().select({ saved: media })
    .from(externalIds).innerJoin(media, eq(media.id, externalIds.mediaId))
    .where(and(eq(externalIds.provider, 'tmdb'), eq(externalIds.mediaKind, kind),
      eq(externalIds.externalId, ids.tmdb), eq(media.kind, kind), eq(media.catalogueExcluded, false),
      sql`exists (select 1 from ${metadataSnapshots} s where s.media_id=${media.id}
        and s.provider='tmdb' and s.raw->>'externalId'=${ids.tmdb})`,
      ...['imdb','tvdb'].filter(provider => ids[provider]).map(provider =>
        sql`not exists (select 1 from external_ids x where x.media_kind=${kind} and x.provider=${provider}
          and ((x.media_id=${media.id} and x.external_id<>${ids[provider]})
            or (x.external_id=${ids[provider]} and x.media_id<>${media.id})))`)))
    .limit(1);
  return known?.saved;
}

/** Share catalogue setup and definitive missing roots within one import chunk.
 * Transient provider failures are retried; no watch/account state is cached. */
function resolutionContext() {
  let configuration: ReturnType<typeof getTmdb> | undefined;
  const configured = () => configuration ??= getTmdb();
  const matchTmdb = createTmdbCatalogueMatcher(configured);
  const roots = new Map<string, ReturnType<typeof importTmdbTitle>>();
  const guides = new Map<string, Metadata[]>();
  const checkedShows = new Set<string>();
  const loadedShows = new Map<string, Metadata>();
  const loadedMovies = new Map<string, Metadata>();
  const importRoot = (kind: 'movie' | 'show', id: string, traktTvdbId?: number) => {
    const key = JSON.stringify([kind, id, traktTvdbId]);
    const existing = roots.get(key);
    if (existing) return existing;
    const result = configured().then(async adapter => {
      if (!adapter) throw new Error('Configure TMDB in Settings to add global catalogue titles.');
      const loaded = kind === 'movie' ? loadedMovies.get(id) : loadedShows.get(id);
      const snapshot = loaded ?? await catalogueDetails(adapter,kind,id);
      const item = await importTmdbTitle(adapter, kind, id, { includeRecommendations: false, traktTvdbId }, snapshot,
        kind==='show' ? guides.get(id) : undefined);
      if (kind==='show') checkedShows.add(id);
      return item;
    });
    roots.set(key, result);
    while (roots.size > 128) roots.delete(roots.keys().next().value!);
    const release = () => { if (roots.get(key) === result) roots.delete(key); };
    void result.then(release, error => {
      if (!(error instanceof ProviderHttpError) || ![404,410].includes(error.status)) release();
    });
    return result;
  };
  const refreshShow = async (id:string, showId:string) => {
    if (checkedShows.has(id)) return null;
    const [verified] = await getDb().execute(sql`select 1 from external_ids x where x.media_id=${showId}
      and x.provider='tmdb' and x.media_kind='show' and x.external_id=${id}
      and not exists(select 1 from external_ids other where other.media_id=x.media_id and other.provider='tmdb'
        and other.media_kind='show' and other.external_id<>x.external_id)`);
    if (!verified || !(await configured())) return null;
    return importRoot('show',id);
  };
  return { configured, matchTmdb, importRoot, loadedMovies, loadedShows, guides, checkedShows, refreshShow, recentlyMissing };
}

export function createTraktResolver() {
  const context = resolutionContext();
  const resolve = (record: TraktRecord) => resolveTrakt(record, context);
  const prepared = new WeakMap<TraktRecord, () => Promise<typeof media.$inferSelect | null>>();
  return Object.assign((record: TraktRecord) => {
    const ready = prepared.get(record);
    if (!ready) return resolve(record);
    prepared.delete(record);
    return ready();
  }, {
    async prepare(records: readonly TraktRecord[], parallel = 1) {
      context.loadedMovies.clear();
      context.loadedShows.clear();
      context.guides.clear();
      context.checkedShows.clear();
      for (const record of records) prepared.delete(record);
      // Rewatches share a catalogue lookup, never a watch receipt. Keep
      // conflicting aliases and differing provider metadata independent.
      const distinct = new Map<string, TraktRecord>();
      const repeats = new Map<TraktRecord, TraktRecord>();
      for (const record of records) {
        const key = JSON.stringify([record.movie, record.show, record.season, record.episode]);
        const first = distinct.get(key);
        if (first) repeats.set(record, first);
        else distinct.set(key, record);
      }
      const results = await prepareTraktCatalogue([...distinct.values()], resolve, context, parallel);
      for (const [record, result] of results) prepared.set(record, result);
      for (const [record, first] of repeats) {
        const result = results.get(first);
        if (result) prepared.set(record, result);
      }
    },
  });
}

/** Trakt has this season under the root, TMDB as a show of its own. It is the same episode, so it is found there.
 * Its number on Trakt gets a name of its own: the episode keeps the identity its own show has. */
async function resolveLinked(record: TraktRecord, place: Place, { matchTmdb }: Pick<ReturnType<typeof resolutionContext>, 'matchTmdb'>) {
  const { kind, item } = traktEntry(record)!;
  const externalId = String(item.ids.trakt);
  const [known] = await getDb().select({ item: media }).from(externalIds).innerJoin(media, eq(media.id, externalIds.mediaId))
    .leftJoin(episodes, eq(episodes.mediaId, media.id)).leftJoin(seasons, eq(seasons.mediaId, media.id))
    .where(and(eq(externalIds.provider, linkedTrakt), eq(externalIds.externalId, externalId), eq(externalIds.mediaKind, kind), eq(media.catalogueExcluded, false),
      sql`coalesce(${episodes.showId},${seasons.showId})=${place.showId}`, sql`coalesce(${episodes.seasonNumber},${seasons.seasonNumber})=${place.seasonNumber}`,
      record.episode ? eq(episodes.episodeNumber, record.episode.number) : undefined));
  if (known) return known.item;
  const ids: Record<string, string> = {};
  for (const provider of ['tmdb', 'imdb', 'tvdb'] as const) if (item.ids[provider]) ids[provider] = String(item.ids[provider]);
  const candidate = (externalIds: Record<string, string>) => ({ kind: record.episode ? 'episode' as const : 'season' as const, seasonNumber: place.seasonNumber,
    episodeNumber: record.episode?.number, metadata: { title: item.title || (record.episode ? `Episode ${record.episode.number}` : `Season ${place.seasonNumber}`), externalIds } });
  let verified = await matchTmdb(candidate(ids), place);
  // TMDB may have had the episode under the root before. The other IDs or its title still tell.
  if ('reason' in verified && ids.tmdb && record.episode) {
    const { tmdb: _, ...others } = ids;
    verified = await matchTmdb(candidate(others), place);
  }
  if ('reason' in verified) return null;
  await getDb().insert(externalIds).values({ mediaId: verified.saved.id, provider: linkedTrakt, externalId, mediaKind: kind })
    .onConflictDoUpdate({ target: [externalIds.provider, externalIds.externalId, externalIds.mediaKind], set: { mediaId: verified.saved.id } });
  return verified.saved;
}

export async function resolveTrakt(
  record: TraktRecord, context = resolutionContext()
): Promise<typeof media.$inferSelect | null> {
  const { configured, matchTmdb, importRoot } = context;
  const entry = traktEntry(record);
  if (!entry) return null;
  const { item: primary, kind } = entry;
  const sourceId = record.show?.ids.tmdb ? String(record.show.ids.tmdb) : null;
  const traktTvdbId = record.show?.ids.tvdb ?? undefined;
  const storyTraktId = record.show ? String(record.show.ids.trakt) : null;
  // Resolve the stored parent from the leaf itself before accepting a new
  // TMDB claim. The incoming show ID alone cannot establish ownership.
  const parentId = kind === 'episode' ? sql`(select show_id from episodes where media_id=binding.native)`
    : kind === 'season' ? sql`(select show_id from seasons where media_id=binding.native)`
    : sql`binding.native`;
  // Read the Trakt binding and its media in one snapshot.
  const [binding] = await getDb().select({
    native: sql<string | null>`binding.native`,
    fallback: record.show ? sql<{id:string; trakt:string} | null>`case when binding.native is not null then (
      select jsonb_build_object('id',x.media_id,'trakt',x.external_id) from external_ids x
      where x.media_id=${parentId} and x.provider='trakt' and x.media_kind='show'
        and not exists(select 1 from external_ids t where t.media_id=x.media_id and t.provider='tmdb')
        and exists(select 1 from metadata_snapshots s where s.media_id=x.media_id and s.provider='trakt')
      order by x.external_id limit 1
    ) end` : sql<null>`null`,
    canonical: sql<boolean>`binding.canonical`,
    item: media,
  }).from(sql`(
    select
      ${(kind === 'show' || kind === 'movie') && primary.ids.tmdb
        ? sql`exists(select 1 from external_ids x where (x.provider,x.external_id,x.media_kind)=('tmdb',${String(primary.ids.tmdb)},${kind}))`
        : sql`false`} as canonical,
      (select x.media_id from external_ids x
        where (x.provider,x.external_id,x.media_kind)=('trakt',${String(primary.ids.trakt)},${kind})) as native
    ) binding`).leftJoin(media, and(eq(media.id, sql`binding.native`), eq(media.catalogueExcluded, false)));
  if (binding.item?.id) {
    if (binding.fallback && binding.fallback.trakt !== storyTraktId) throw new CatalogueIdentityConflict();
    if (binding.fallback && sourceId && record.show) {
      const adapter = await configured();
      if (adapter) {
        const snapshot = await catalogueDetails(adapter,'show',sourceId);
        const guide = await loadSeries(adapter,snapshot);
        await attachTmdbShow(binding.fallback.id,record.show,snapshot);
        await importTmdbTitle(adapter,'show',sourceId,{includeRecommendations:false},snapshot,guide);
        context.checkedShows.add(sourceId);
      }
    }
    return binding.item;
  }
  const ids = Object.fromEntries(
    Object.entries(primary.ids)
      .filter(([key, val]) => key !== 'slug' && val !== null && val !== undefined)
      .map(([key, val]) => [key, String(val)])
  );
  if (kind === 'movie' || kind === 'show') {
    if (primary.ids.tmdb && (await configured())) {
      const known = binding.canonical ? await existingRoot(kind, ids) : null;
      const item = known ?? await importRoot(kind, String(primary.ids.tmdb), traktTvdbId);
      await getDb()
        .insert(externalIds)
        .values({
          mediaId: item.id,
          provider: 'trakt',
          externalId: String(primary.ids.trakt),
          mediaKind: kind,
        })
        .onConflictDoNothing();
      return item;
    }
    const verified = await matchTmdb({
      kind, metadata: { title: primary.title || 'Untitled', externalIds: ids },
    });
    if ('reason' in verified) {
      if (kind === 'show' && record.show && !binding.native &&
          (verified.reason === 'missing-tmdb-title' || verified.reason === 'missing-id'))
        return importTraktShow(record.show);
      return null;
    }
    return ingestMetadata({
      provider: 'trakt', externalId: String(primary.ids.trakt), kind, title: primary.title || verified.saved.title,
      runtimeMinutes: 'runtime' in primary ? (primary.runtime ?? undefined) : undefined,
    }, { mediaId: verified.saved.id });
  }
  if (!record.show) return null;
  const show = await resolveTrakt({ show: record.show }, context);
  if (!show) return null;
  const tmdbId = await tmdbShowIdentity(show.id, sourceId);
  if (sourceId && !tmdbId) throw new CatalogueIdentityConflict();
  const seasonNumber = record.episode?.season ?? record.season?.number;
  if (seasonNumber === undefined) return null;
  if (!tmdbId) return importTraktChild(show.id,record);
  if (record.episode) {
    const existing = await bindTraktEpisodeByTmdb(show.id, record.show, record.episode);
    if (existing) return existing;
  }
  const place = await linkedPlace(show.id, seasonNumber);
  if (place) return resolveLinked(record, place, context);
  const found = await resolveOwn(record, context, show.id, tmdbId, seasonNumber, sourceId);
  if (found || seasonNumber < 1 || !record.episode) return found;
  // The show doesn't have it. The IDs can say which other show does.
  const { number, ids: known } = record.episode;
  const linked = await matchTmdb.discover({ showId: show.id, tmdbId, seasonNumber },
    [{ number, imdb: known.imdb ?? undefined, tvdb: known.tvdb ? String(known.tvdb) : undefined }]);
  return linked ? resolveLinked(record, linked, context) : null;
}

/** Finds the season or episode in the show Trakt has it in. */
async function resolveOwn(record: TraktRecord, context: ReturnType<typeof resolutionContext>, showId: string, tmdbId: string, seasonNumber: number, sourceId: string | null) {
  const { item: primary, kind } = traktEntry(record)!;
  // Single-record imports can bypass prepare(). Repair an absent slot once
  // through its verified parent, never by guessing an episode from its number.
  if (sourceId && (record.season || record.episode?.ids.tmdb)) {
    const episodeId = record.episode?.ids.tmdb;
    if (episodeId && recentlyMissing(showId, sourceId, episodeId)) return null;
    if (!context.checkedShows.has(sourceId)) {
      const [known] = await getDb().execute(sql`select 1 from external_ids where provider='tmdb' and media_kind=${kind}
        and external_id=${record.episode ? String(record.episode.ids.tmdb) : sourceId+':season:'+seasonNumber}`);
      if (!known && await context.refreshShow(sourceId,showId) && record.episode) {
        const refreshed = await bindTraktEpisodeByTmdb(showId,record.show!,record.episode);
        if (refreshed) return refreshed;
      }
    }
    if (episodeId && context.checkedShows.has(sourceId)) {
      absentEpisodes.store(gapKey(showId, sourceId, episodeId), true);
      return null;
    }
  }
  const title = primary.title || (kind === 'episode' ? `Episode ${record.episode?.number}`
    : seasonNumber === 0 ? 'Specials' : `Season ${seasonNumber}`);
  const ids = Object.fromEntries(Object.entries(primary.ids).filter(([key, val]) => key !== 'slug' && val !== null && val !== undefined).map(([key, val]) => [key, String(val)]));
  const verified = await context.matchTmdb({
    kind, seasonNumber, episodeNumber: record.episode?.number, metadata: { title, externalIds: ids },
  }, { showId, tmdbId, seasonNumber });
  if ('reason' in verified) return null;
  return ingestMetadata({
    provider: 'trakt', externalId: String(primary.ids.trakt), kind, title,
    seasonNumber, episodeNumber: record.episode?.number,
    runtimeMinutes: record.episode?.runtime ?? undefined,
  }, { mediaId: verified.saved.id });
}

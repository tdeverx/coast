import { getFeatureConfig, requireFeature } from '#lib/server/features.js';
import { mapConcurrent } from '#lib/server/utils/async.js';
import { searchFallback, searchScore } from '#lib/search.js';
import { providerSingleFlight } from '#lib/server/utils/provider-single-flight.js';
import { providerCache } from '#lib/server/utils/provider-cache.js';
import { ProviderHttpError } from '#lib/server/security/provider-fetch.js';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { getDb } from '#lib/server/db/index.js';
import { withReadCancellation } from '#lib/server/db/read-cancellation.js';
import {
  media,
  movies,
  shows,
  seasons,
  episodes,
  externalIds,
  metadataSnapshots,
  workFeatures,
  providerInstances,
  mediaRelationships,
  users,
} from '#lib/server/db/schema.js';
import { mediaViews } from '#lib/server/queries/media.js';
import { getTmdb } from '#lib/providers/tmdb/connection.server.js';
import { screenListings } from '#lib/providers/screen-discovery.server.js';
import { screenListingIds } from '#lib/recommendations/screen-ranking.js';
import type { DiscoverKind, Metadata } from '#lib/providers/contracts.js';
import type { DiscoverySection } from '#lib/discovery.js';
import { anthologySource, anthologyTmdb, reconcileAnthology } from './anthology.server.js';

function snapshotValues(metadata: Metadata) {
  return {
    title: metadata.title,
    originalTitle: metadata.originalTitle ?? null,
    overview: metadata.overview ?? null,
    posterPath: metadata.posterPath ?? null,
    backdropPath: metadata.backdropPath ?? null,
    releaseDate:
      metadata.releaseDate && /^\d{4}-\d{2}-\d{2}$/.test(metadata.releaseDate)
        ? metadata.releaseDate
        : null,
    runtimeMinutes: metadata.runtimeMinutes ?? null,
    genres: metadata.genres ?? null,
    certificate: metadata.certificate ?? null,
  };
}
/** Retain a provider snapshot independently of presentation overrides and canonical history. */
export class CatalogueIdentityConflict extends Error {
  constructor() {
    super('Conflicting provider identities require administrator review.');
  }
}

type IngestOptions = {
  instanceId?: string;
  showId?: string;
  seasonId?: string;
  mediaId?: string;
  complete?: boolean;
  identityOnly?: boolean;
  identitiesLocked?: boolean;
  isolateConflictingProviderIds?: boolean;
};
export type CatalogueTransaction = Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0];

/** Rebuild existing watch totals when an episode enters or leaves the catalogue. */
export async function refreshEpisodeMembership(tx: CatalogueTransaction, episodeId: string) {
  const [episode] = await tx.select({ showId: episodes.showId, seasonId: episodes.seasonId }).from(episodes)
    .where(and(eq(episodes.mediaId, episodeId), eq(episodes.isSpecial, false), sql`${episodes.seasonNumber}>0`));
  if (!episode) return;
  for (const [parentId, column] of [[episode.showId, sql`show_id`], [episode.seasonId, sql`season_id`]] as const) {
    if (!parentId) continue;
    // Use the same show-before-season fence as tracking before reading the children.
    await tx.select({ id: media.id }).from(media).where(eq(media.id, parentId)).for('no key update');
    await tx.execute(sql`select user_id from tracking_state where media_id=${parentId} order by user_id for update`);
    await tx.execute(sql`with children as (
      select e.media_id from episodes e join media m on m.id=e.media_id
      where e.${column}=${parentId} and not e.is_special and e.season_number>0 and not m.catalogue_excluded
    )
    update tracking_state t set
      total_episodes = (select count(*) from children),
      completed_episodes = (select count(*) from children e join tracking_state child on child.media_id=e.media_id and child.user_id=t.user_id where child.watched),
      watched = not exists(select 1 from children e left join tracking_state child on child.media_id=e.media_id and child.user_id=t.user_id where not coalesce(child.watched,false))
        and exists(select 1 from children), updated_at=now()
      where t.media_id=${parentId}`);
  }
}

export async function ingestMetadata(metadata: Metadata, options: IngestOptions = {}, transaction?: CatalogueTransaction) {
  const apply = async (tx: CatalogueTransaction) => {
    const identityProvider =
      metadata.provider === 'jellyfin' ? `jellyfin:${options.instanceId}` : metadata.provider;
    let ids = { ...metadata.externalIds, [identityProvider]: metadata.externalId };
    if (!options.identitiesLocked) {
      for (const key of Object.entries(ids)
        .map(([provider, id]) => `${provider}:${metadata.kind}:${id}`)
        .sort())
        await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key},0))`);
      if (options.showId)
        await tx.execute(
          sql`select pg_advisory_xact_lock(hashtextextended(${`show:${options.showId}`},0))`
        );
    }
    if (options.mediaId && metadata.provider === 'tmdb' && metadata.kind === 'episode') {
      const [owner] = await tx.select({ mediaId: externalIds.mediaId }).from(externalIds).where(and(
        eq(externalIds.provider, 'tmdb'), eq(externalIds.mediaKind, 'episode'), eq(externalIds.externalId, metadata.externalId)
      ));
      if (owner && owner.mediaId !== options.mediaId) throw new CatalogueIdentityConflict();
    }
    const [scopedIdentity] = metadata.provider === 'jellyfin' && options.isolateConflictingProviderIds
      ? await tx.select({mediaId: externalIds.mediaId}).from(externalIds).where(and(
          eq(externalIds.provider, identityProvider), eq(externalIds.externalId, metadata.externalId),
          eq(externalIds.mediaKind, metadata.kind)))
      : [];
    let mediaId = options.mediaId ?? scopedIdentity?.mediaId;
    if (!options.mediaId) {
      for (const [provider, externalId] of Object.entries(ids)) {
        const [mapping] = await tx
          .select()
          .from(externalIds)
          .where(
            and(
              eq(externalIds.provider, provider),
              eq(externalIds.externalId, externalId),
              eq(externalIds.mediaKind, metadata.kind)
            )
          )
          .limit(1);
        if (mapping) {
          if (mediaId && mediaId !== mapping.mediaId) {
            if (options.isolateConflictingProviderIds && metadata.provider === 'jellyfin') {
              // Preserve the Jellyfin item's identity without merging two canonical records.
              // Conflicting third-party IDs remain in the provider snapshot for later review.
              ids = { [identityProvider]: metadata.externalId };
              mediaId = scopedIdentity?.mediaId;
              break;
            }
            throw new CatalogueIdentityConflict();
          }
          mediaId = mapping.mediaId;
        }
      }
    }
    if (!mediaId && metadata.kind === 'season' && options.showId) {
      const [existing] = await tx
        .select()
        .from(seasons)
        .where(
          and(
            eq(seasons.showId, options.showId),
            eq(seasons.seasonNumber, metadata.seasonNumber ?? 0)
          )
        );
      mediaId = existing?.mediaId;
    }
    if (!mediaId && metadata.kind === 'episode' && options.showId) {
      const [existing] = await tx
        .select()
        .from(episodes)
        .where(
          and(
            eq(episodes.showId, options.showId),
            eq(episodes.seasonNumber, metadata.seasonNumber ?? 0),
            eq(episodes.episodeNumber, metadata.episodeNumber ?? 0)
          )
        );
      mediaId = existing?.mediaId;
    }
    const values = snapshotValues(metadata);
    let addedEpisode = false;
    if (!mediaId) {
      const [created] = await tx
        .insert(media)
        .values({
          kind: metadata.kind,
          title: values.title,
          originalTitle: values.originalTitle,
          overview: values.overview,
          posterPath: values.posterPath,
          backdropPath: values.backdropPath,
          releaseDate: values.releaseDate,
          year: values.releaseDate ? Number(values.releaseDate.slice(0, 4)) : null,
          runtimeMinutes: values.runtimeMinutes,
          genres: values.genres ?? [],
        })
        .returning();
      mediaId = created.id;
      if (metadata.kind === 'movie') await tx.insert(movies).values({ mediaId });
      if (metadata.kind === 'show') await tx.insert(shows).values({ mediaId });
      if (metadata.kind === 'season') {
        if (!options.showId) throw new Error('A season requires its canonical show.');
        await tx
          .insert(seasons)
          .values({ mediaId, showId: options.showId, seasonNumber: metadata.seasonNumber ?? 0 });
      }
      if (metadata.kind === 'episode') {
        if (!options.showId) throw new Error('An episode requires its canonical show.');
        addedEpisode = true;
        await tx.insert(episodes).values({
          mediaId,
          showId: options.showId,
          seasonId: options.seasonId,
          seasonNumber: metadata.seasonNumber ?? 0,
          episodeNumber: metadata.episodeNumber ?? 0,
          isSpecial: metadata.seasonNumber === 0,
          runtimeMinutes: metadata.runtimeMinutes,
        });
      }
    }
    const restored = metadata.provider === 'tmdb'
      ? await tx.update(media).set({ catalogueExcluded: false })
        .where(and(eq(media.id, mediaId), eq(media.catalogueExcluded, true))).returning({ id: media.id })
      : [];
    if (metadata.kind === 'episode' && (addedEpisode || restored.length > 0))
      await refreshEpisodeMembership(tx, mediaId);
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${`metadata:${mediaId}`},0))`
    );
    for (const [provider, externalId] of Object.entries(ids))
      await tx
        .insert(externalIds)
        .values({ mediaId, provider, externalId, mediaKind: metadata.kind })
        .onConflictDoNothing();
    if (options.identityOnly) {
      const [saved] = await tx.select().from(media).where(eq(media.id, mediaId));
      return saved;
    }
    if(metadata.tasteFeatures!==undefined)await tx.insert(workFeatures).values({workId:mediaId,provider:metadata.provider,features:metadata.tasteFeatures}).onConflictDoUpdate({target:[workFeatures.workId,workFeatures.provider],set:{features:sql`excluded.features`,updatedAt:new Date()}});
    const language = metadata.language || 'en-US';
    const region = metadata.region || 'GB';
    const snapshotKey = and(
      eq(metadataSnapshots.mediaId, mediaId),
      eq(metadataSnapshots.provider, metadata.provider),
      options.instanceId
        ? eq(metadataSnapshots.instanceId, options.instanceId)
        : isNull(metadataSnapshots.instanceId),
      eq(metadataSnapshots.language, language),
      eq(metadataSnapshots.region, region)
    );
    const [snapshot] = await tx.select().from(metadataSnapshots).where(snapshotKey).limit(1);
    const suppliedValues = Object.fromEntries(
      Object.entries(values).filter(
        ([key]) => (options.complete && key !== 'genres') || metadata[key as keyof typeof values] !== undefined
      )
    );
    const raw = {
      ...(snapshot?.raw ?? {}),
      ...Object.fromEntries(Object.entries(metadata).filter(([, value]) => value !== undefined)),
      ...(metadata.facts ? { facts: {
        ...((snapshot?.raw.facts as Metadata['facts']) ?? {}),
        ...Object.fromEntries(Object.entries(metadata.facts).filter(([, value]) => value !== undefined)),
      } } : {}),
      ...(metadata.artwork && !metadata.artworkUpdatedAt
        ? {
            artwork: {
              ...((snapshot?.raw.artwork as Record<string, unknown>) ?? {}),
              ...Object.fromEntries(
                Object.entries(metadata.artwork).filter(([, value]) => value !== undefined)
              ),
            },
          }
        : {}),
      ...(options.complete
        ? { detailLoaded: true, detailVersion: 3, detailsUpdatedAt: new Date().toISOString() }
        : {}),
    };
    const data = { ...suppliedValues, raw, updatedAt: new Date() };
    if (snapshot)
      await tx.update(metadataSnapshots).set(data).where(eq(metadataSnapshots.id, snapshot.id));
    else
      await tx.insert(metadataSnapshots).values({
        mediaId,
        provider: metadata.provider,
        instanceId: options.instanceId,
        language,
        region,
        ...data,
      });
    const [saved] = await tx.select().from(media).where(eq(media.id, mediaId));
    return saved;
  };
  return transaction ? apply(transaction) : getDb().transaction(apply);
}
type TmdbImportOptions = { includeEpisodes?: boolean; includeRecommendations?: boolean; traktTvdbId?: number };

export async function importTmdb(
  kind: DiscoverKind,
  id: string,
  options: TmdbImportOptions & { language?: string; region?: string } = {}
) {
  const adapter = await getTmdb(options.language, options.region);
  if (!adapter) throw new Error('Configure TMDB in Settings to add global catalogue titles.');
  return importTmdbTitle(adapter, kind, id, options);
}
type Tmdb = NonNullable<Awaited<ReturnType<typeof getTmdb>>>;

/** Reorder a complete TMDB season by episode ID while preserving the Coast
 * media IDs and every history, file, or list reference attached to them. */
async function updateTmdbEpisodeOrder(showId: string, seasonNumber: number, items: readonly Metadata[]) {
  if (!items.length) return;
  const desired = new Map<string, number>();
  const numbers = new Set<number>();
  for (const item of items) {
    const number = item.episodeNumber;
    if (item.kind !== 'episode' || item.provider !== 'tmdb' || item.seasonNumber !== seasonNumber ||
        !item.externalId || number === undefined || !Number.isSafeInteger(number) || number < 0 ||
        desired.has(item.externalId) || numbers.has(number)) return;
    desired.set(item.externalId, number);
    numbers.add(number);
  }
  await getDb().transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`show:${showId}`},0))`);
    const rows = await tx.execute<{ id: string; number: number; aliases: string[] }>(sql`
      select e.media_id as id, e.episode_number as number, coalesce(array_agg(x.external_id)
        filter (where x.external_id is not null),'{}'::text[]) as aliases
      from episodes e left join external_ids x on x.media_id=e.media_id and x.provider='tmdb' and x.media_kind='episode'
      where e.show_id=${showId} and e.season_number=${seasonNumber}
      group by e.media_id,e.episode_number`);
    if (rows.some(row => row.number < 0)) return;
    const occupants = new Map(rows.map(row => [row.number, row.id]));
    const moves = rows.flatMap(row => {
      const number = row.aliases.length === 1 ? desired.get(row.aliases[0]) : undefined;
      return number === undefined || number === row.number ? [] : [{ id: row.id, number }];
    });
    if (!moves.length) return;
    const moving = new Set(moves.map(row => row.id));
    if (moves.some(row => occupants.has(row.number) && !moving.has(occupants.get(row.number)!))) return;
    // The ordinary uniqueness index checks each row. Reserve distinct negative
    // positions inside this transaction so swaps and longer cycles cannot collide.
    const input = JSON.stringify(moves);
    await tx.execute(sql`update episodes e set episode_number=-e.episode_number-1
      from jsonb_to_recordset(${input}::text::jsonb) as moving(id uuid, number integer) where e.media_id=moving.id`);
    await tx.execute(sql`update episodes e set episode_number=moving.number
      from jsonb_to_recordset(${input}::text::jsonb) as moving(id uuid, number integer) where e.media_id=moving.id`);
  });
}

async function importTmdbTitle(adapter: Tmdb, kind: DiscoverKind, id: string,
  options: TmdbImportOptions
) {
  const snapshot = await adapter.details(kind, id, options.includeRecommendations !== false);
  const hint = options.traktTvdbId;
  const traktTvdbId = kind === 'show' && snapshot.externalId === id &&
    hint !== undefined && Number.isSafeInteger(hint) && hint > 0 ? String(hint) : undefined;
  // Use the Trakt ID for identity matching while keeping TMDB's snapshot faithful to its response.
  const identity = traktTvdbId && !snapshot.externalIds?.tvdb
    ? { ...snapshot, externalIds: { ...snapshot.externalIds, tvdb: traktTvdbId } }
    : snapshot;
  const saved = await ingestMetadata(identity, { identityOnly: kind === 'show' });
  const anthology = kind === 'show' ? await reconcileAnthology(adapter, saved.id, snapshot, traktTvdbId) : null;
  const recommendations: (typeof mediaRelationships.$inferInsert)[] = [];
  const relatedItems = await mapConcurrent(options.includeRecommendations === false ? [] : snapshot.recommendations ?? [], 4, (item) =>
    ingestMetadata(item)
  );
  const seen = new Set([saved.id]);
  for (const [position, related] of relatedItems.entries()) {
    if (seen.has(related.id)) continue;
    seen.add(related.id);
    recommendations.push({
      parentId: saved.id,
      childId: related.id,
      kind: 'related',
      position,
    });
  }
  if (recommendations.length)
    await getDb()
      .insert(mediaRelationships)
      .values(recommendations)
      .onConflictDoUpdate({
        target: [
          mediaRelationships.parentId,
          mediaRelationships.childId,
          mediaRelationships.kind,
        ],
        set: { position: sql`excluded.position` },
      });
  if (snapshot.collection) {
    const collection = await ingestMetadata({
      provider: 'tmdb',
      externalId: snapshot.collection.id,
      kind: 'collection',
      title: snapshot.collection.name,
    });
    await getDb()
      .insert(mediaRelationships)
      .values({ parentId: collection.id, childId: saved.id, kind: 'collection' })
      .onConflictDoNothing();
  }
  if (kind === 'show' && anthology === null)
    await mapConcurrent(snapshot.children || [], 3, async (shell) => {
      const seasonSnapshot =
        options.includeEpisodes === false ? shell : await adapter.season(id, shell.seasonNumber!);
      const season = await ingestMetadata(seasonSnapshot, {
        showId: saved.id,
        complete: options.includeEpisodes !== false,
      });
      if (seasonSnapshot.seasonNumber !== undefined)
        await updateTmdbEpisodeOrder(saved.id, seasonSnapshot.seasonNumber, seasonSnapshot.children ?? []);
      for (const episode of seasonSnapshot.children || [])
        await ingestMetadata(episode, { showId: saved.id, seasonId: season.id });
    });
  if (anthology === null || anthology && id === await primaryTmdbShow(saved.id))
    await ingestMetadata(snapshot, { mediaId: saved.id, complete: true });
  return saved;
}
async function importTmdbCollection(id: string, adapter: Tmdb) {
  const snapshot = await adapter.collection(id),
    saved = await ingestMetadata(snapshot);
  for (const [position, part] of (snapshot.children ?? []).entries()) {
    const child = await ingestMetadata(part);
    await getDb()
      .insert(mediaRelationships)
      .values({ parentId: saved.id, childId: child.id, kind: 'collection', position })
      .onConflictDoUpdate({
        target: [mediaRelationships.parentId, mediaRelationships.childId, mediaRelationships.kind],
        set: { position },
      });
  }
  await ingestMetadata(snapshot, { mediaId: saved.id, complete: true });
  return saved;
}

async function tmdbChild(id: string) {
  const db = getDb();
  const [season] = await db.select().from(seasons).where(eq(seasons.mediaId, id));
  const [episode] = season ? [] : await db.select().from(episodes).where(eq(episodes.mediaId, id));
  const child = season ?? episode;
  if (!child) return;
  const seasonId = season?.mediaId ?? episode?.seasonId;
  const story = seasonId ? await anthologySource(seasonId) : undefined;
  if (story) return { child, season, episode, show: { externalId: story }, nativeSeason: 1, story };
  const [show] = await db
    .select()
    .from(externalIds)
    .where(and(eq(externalIds.mediaId, child.showId), eq(externalIds.provider, 'tmdb')));
  if (show) return { child, season, episode, show, nativeSeason: child.seasonNumber, story: undefined };
}

async function refreshChildDetails(id: string, region: string, episodeExternalId?: string) {
  const adapter = await getTmdb('en-US', region);
  if (!adapter) throw new Error('Configure TMDB to refresh these details.');
  const target = await tmdbChild(id);
  if (!target) throw new Error('The show needs a TMDB match before these details can be refreshed.');
  return importTmdbChild(id, adapter, target, episodeExternalId);
}

async function importTmdbChild(id: string, adapter: Tmdb, {
  child, season, episode, show, nativeSeason, story,
}: NonNullable<Awaited<ReturnType<typeof tmdbChild>>>, episodeExternalId?: string) {
  let missingPosition: ProviderHttpError | undefined;
  let snapshot = season
    ? await adapter.season(show.externalId, nativeSeason)
    : await adapter.episode(show.externalId, nativeSeason, episode!.episodeNumber, !!story && !episodeExternalId).catch(cause => {
      if (!episodeExternalId || !(cause instanceof ProviderHttpError) || ![404, 410].includes(cause.status)) throw cause;
      missingPosition = cause;
      return null;
    });
  if (episode && episodeExternalId && snapshot?.externalId !== episodeExternalId) {
    const currentSeason = await adapter.season(show.externalId, nativeSeason);
    const confirmed = currentSeason.children?.find(item => item.externalId === episodeExternalId);
    if (confirmed?.episodeNumber === undefined) throw missingPosition ?? new CatalogueIdentityConflict();
    snapshot = await adapter.episode(show.externalId, nativeSeason, confirmed.episodeNumber);
    if (snapshot.externalId !== episodeExternalId) throw new CatalogueIdentityConflict();
    await updateTmdbEpisodeOrder(child.showId, child.seasonNumber, (currentSeason.children ?? []).map(item => ({ ...item, seasonNumber: child.seasonNumber })));
  }
  if (!snapshot) throw new CatalogueIdentityConflict();
  if (episode && story && !episodeExternalId) {
    const aliases = await getDb().select({ provider: externalIds.provider, id: externalIds.externalId })
      .from(externalIds).where(eq(externalIds.mediaId, id));
    if (!aliases.some(alias => snapshot!.externalIds?.[alias.provider] === alias.id))
      throw new CatalogueIdentityConflict();
  }
  if (season && story) {
    const [name] = await getDb().select({ title: metadataSnapshots.title }).from(metadataSnapshots)
      .where(and(eq(metadataSnapshots.mediaId, id), eq(metadataSnapshots.provider, 'tmdb'))).limit(1);
    if (name?.title) snapshot.title = name.title;
  }
  const saved = await ingestMetadata({ ...snapshot, seasonNumber: child.seasonNumber }, {
    mediaId: id,
    showId: child.showId,
    seasonId: episode?.seasonId ?? undefined,
    complete: true,
  });
  if (season) {
    let children = (snapshot.children ?? []).map(item => ({ ...item, seasonNumber: season.seasonNumber }));
    if (story) {
      const positions = await getDb().execute<{ number: number; id: string | null }>(sql`
        select episode.episode_number as number, x.external_id as id from episodes episode
        left join external_ids x on x.media_id=episode.media_id and x.provider='tmdb' and x.media_kind='episode'
        where episode.season_id=${id}`);
      const known = new Set(positions.map(position => position.id));
      const occupied = new Set(positions.map(position => position.number));
      children = children.filter(item => known.has(item.externalId) || !occupied.has(item.episodeNumber!));
    }
    await updateTmdbEpisodeOrder(season.showId, season.seasonNumber, children);
    await mapConcurrent(children, 4, (item) =>
      ingestMetadata(item, { showId: season.showId, seasonId: id })
    );
  }
  return saved;
}

async function primaryTmdbShow(id: string) {
  const [source] = await getDb().select({ id: externalIds.externalId })
    .from(seasons).innerJoin(externalIds, and(eq(externalIds.mediaId, seasons.mediaId), eq(externalIds.provider, anthologyTmdb)))
    .where(and(eq(seasons.showId, id), eq(seasons.seasonNumber, 1)));
  return source?.id;
}

async function tmdbIdentity(id: string) {
  const [identity] = await getDb().execute<{ externalId: string; mediaKind: Metadata['kind']; unresolvedAnthology: boolean }>(sql`
    select coalesce(primary_story.external_id,x.external_id) as "externalId",x.media_kind as "mediaKind",
      case when x.media_kind='show' then exists (
        select 1 from external_ids alias
        where alias.media_id=x.media_id and alias.provider='tmdb' and alias.media_kind='show'
          and not exists (select 1 from external_ids story where (story.provider,story.media_kind,story.external_id)=
            (${anthologyTmdb},'season',alias.external_id))
        offset case when primary_story.external_id is null then 1 else 0 end
      ) else false end as "unresolvedAnthology"
    from external_ids x
    left join lateral (
      select source.external_id from seasons season join external_ids source
        on source.media_id=season.media_id and source.provider=${anthologyTmdb}
      where x.media_kind='show' and season.show_id=x.media_id and season.season_number=1
    ) primary_story on true
    where x.media_id=${id} and x.provider='tmdb' limit 1`);
  return identity;
}

const sharedRefresh = providerSingleFlight<Awaited<ReturnType<typeof importTmdb>>>('tmdb-refresh');
const optionalRefresh = providerSingleFlight<boolean>('tmdb-detail-enrichment');
const missingDetails = providerCache<null>(100, 5 * 60_000);
export function refreshMedia(id: string, region = 'GB', includeRecommendations = true) {
  return sharedRefresh(`${id}:${region}:${includeRecommendations}`, () => refreshMediaNow(id, region, includeRecommendations));
}
async function refreshMediaNow(id: string, region = 'GB', includeRecommendations = true) {
  const identity = await tmdbIdentity(id);
  if (!identity) {
    const [item] = await getDb().select({ kind: media.kind }).from(media).where(eq(media.id, id));
    if (item && ['season', 'episode'].includes(item.kind)) return refreshChildDetails(id, region);
  }
  if (identity?.mediaKind === 'collection') {
    const adapter = await getTmdb('en-US', region);
    if (!adapter) throw new Error('Configure TMDB to refresh collection details.');
    return importTmdbCollection(identity.externalId, adapter);
  }
  if (identity?.mediaKind === 'season' || identity?.mediaKind === 'episode')
    return refreshChildDetails(id, region, identity.mediaKind === 'episode' ? identity.externalId : undefined);
  if (!identity || (identity.mediaKind !== 'show' && identity.mediaKind !== 'movie'))
    throw new Error('This title has no refreshable TMDB identity.');
  return importTmdb(identity.mediaKind, identity.externalId, { region, includeRecommendations });
}
/** Refresh only a relevant detail page when its regional snapshot is missing or stale. */
export async function ensureDetails(userId: string, id: string) {
  await requireFeature(userId,'screen');
  const language = 'en-US';
  const viewerRegion = sql<string>`coalesce(${users.settings}->>'region','GB')`;
  // An ordinary visit needs freshness markers, not the stored cast, artwork and recommendations.
  const [identity, [snapshot]] = await Promise.all([
    tmdbIdentity(id),
    getDb().select({
      region: viewerRegion,
      loaded: sql<boolean>`${metadataSnapshots.raw}->'detailLoaded' = 'true'::jsonb`,
      currentVersion: sql<boolean>`${metadataSnapshots.raw}->'detailVersion' = '3'::jsonb`,
      hasRecommendations: sql<boolean>`jsonb_typeof(${metadataSnapshots.raw}->'recommendations') = 'array'`,
      updatedAt: sql<string | null>`${metadataSnapshots.raw}->>'detailsUpdatedAt'`,
    }).from(users).leftJoin(metadataSnapshots, and(
      eq(metadataSnapshots.mediaId,id), eq(metadataSnapshots.provider,'tmdb'), isNull(metadataSnapshots.instanceId),
      eq(metadataSnapshots.language,language), eq(metadataSnapshots.region,viewerRegion),
    )).where(eq(users.id,userId)).limit(1),
  ]);
  const region = snapshot?.region ?? 'GB';
  const needsRecommendations = (identity?.mediaKind === 'movie' || identity?.mediaKind === 'show') &&
    !snapshot?.hasRecommendations;
  if (
    !identity?.unresolvedAnthology && !needsRecommendations && snapshot?.loaded &&
    (identity?.mediaKind === 'collection' || snapshot.currentVersion) && snapshot.updatedAt &&
    Date.now() - Date.parse(snapshot.updatedAt) < 7 * 86400000
  )
    return false;
  const adapter = await getTmdb(language, region);
  if (!adapter) return false;
  const kind = identity?.mediaKind;
  const child = !kind || kind === 'episode' || kind === 'season'
    ? await tmdbChild(id)
    : undefined;
  if (!child && (!identity || kind === 'episode' || kind === 'season')) return false;
  const key = JSON.stringify([adapter.cacheScope, region, id, identity?.externalId,
    child?.show.externalId, child?.child.seasonNumber, child?.episode?.episodeNumber]);
  if (missingDetails.peek(key) === null) return false;
  return optionalRefresh(key, async () => {
    try {
      if (child) await importTmdbChild(id, adapter, child, kind === 'episode' ? identity?.externalId : undefined);
      else if (identity?.mediaKind === 'movie' || identity?.mediaKind === 'show')
        await importTmdbTitle(adapter, identity.mediaKind, identity.externalId, { includeEpisodes: false });
      else if (identity?.mediaKind === 'collection')
        await sharedRefresh(`${id}:${region}:true`, () => importTmdbCollection(identity.externalId, adapter));
      else return false;
      return true;
    } catch (cause) {
      if (!(cause instanceof ProviderHttpError) || ![404, 410].includes(cause.status)) throw cause;
      missingDetails.store(key, null);
      return false;
    }
  });
}
async function seerrDiscovery(userId: string, signal?: AbortSignal) {
  const instances = await getDb()
    .select()
    .from(providerInstances)
    .where(and(eq(providerInstances.provider, 'seerr'), eq(providerInstances.enabled, true)));
  const { getSeerr } = await import('#lib/providers/seerr/connection.server.js');
  for (const instance of instances)
    try {
      return (await getSeerr(userId, instance.id,undefined,signal)).adapter;
    } catch { signal?.throwIfAborted(); }
  return null;
}
export async function searchMedia(userId: string, query: string, initial?: Awaited<ReturnType<typeof mediaViews>>) {
  const needle = query.trim().slice(0, 200);
  if (!needle || !(await getFeatureConfig(userId)).features.screen) return { items: [], providerUnavailable: false, truncated: false };
  let providerUnavailable = false;
  let attemptedImport = false;
  try {
    const adapter = (await getTmdb()) || (await seerrDiscovery(userId));
    if (adapter) {
      let found = await adapter.search(needle);
      const fallback = searchFallback(needle);
      if (!found.length && fallback)
        found = (await adapter.search(fallback)).filter(item => searchScore(needle, item) >= 550);
      if (found.length) {
        attemptedImport = true;
        await mapConcurrent(found, 4, (item) => ingestMetadata(item));
      }
    }
  } catch {
    providerUnavailable = true;
  }
  // Shared resolution includes the user's chosen title, administrator overrides and original titles.
  // Availability is ranked in PostgreSQL before the limit, including a show's permitted episodes.
  // An interrupted batch can still have committed titles, so refresh after any attempted import.
  const items = !attemptedImport && initial ? initial : await mediaViews(userId, { query: needle, availableFirst: true, limit: 101 });
  return { items: items.slice(0, 100), providerUnavailable, truncated: items.length > 100 };
}
const importListing = providerSingleFlight<string>('screen-discovery-import');
/** Resolve the whole provider page by verified aliases before importing. Normal
 * revisits perform one lookup and hydrate cards without rewriting snapshots. */
export async function persistScreenListings(items: readonly Metadata[], signal?: AbortSignal) {
  if (!items.length) return [];
  const candidates = items.slice(0,60).map(item=>({item,aliases:screenListingIds(item)}));
  const aliases = candidates.flatMap(({item,aliases})=>aliases.map(([provider,external_id])=>({provider,external_id,kind:item.kind})));
  const stored = await withReadCancellation(signal,async()=>getDb().execute<{provider:string;external_id:string;kind:string;media_id:string}>(sql`
    select x.provider,x.external_id,x.media_kind as kind,x.media_id from external_ids x
    join jsonb_to_recordset(${JSON.stringify(aliases)}::text::jsonb) as identity(provider text,external_id text,kind text)
      on (x.provider,x.external_id,x.media_kind) = (identity.provider,identity.external_id,identity.kind)`));
  signal?.throwIfAborted();
  const known = new Map(stored.map(row=>[`${row.kind}:${row.provider}:${row.external_id}`,row.media_id]));
  const resolved = await mapConcurrent(candidates,4,async ({item,aliases})=>{
    signal?.throwIfAborted();
    if (!aliases.length) return;
    const keys = aliases.map(([provider,id])=>`${item.kind}:${provider}:${id}`);
    const ids = new Set(keys.flatMap(key=>known.has(key)?[known.get(key)!]:[]));
    if (ids.size>1) return; // An ambiguous provider result cannot merge canonical works.
    if (ids.size===1 && aliases.some(([provider,id])=>(provider==='tmdb'||provider==='trakt') && known.has(`${item.kind}:${provider}:${id}`)))
      return ids.values().next().value;
    const identity = keys.find(key=>key.startsWith(`${item.kind}:tmdb:`)) ?? keys[0];
    return importListing(identity,async ()=>(await ingestMetadata({...item,externalIds:Object.fromEntries(aliases)})).id);
  });
  signal?.throwIfAborted();
  return [...new Set(resolved.filter((id):id is string=>!!id))];
}

export async function discoverMedia(userId: string | null, section?: DiscoverySection, signal: AbortSignal = new AbortController().signal) {
  const {features}=await getFeatureConfig(userId);
  if(!features.screen)return {trending:[],recent:[],configured:true,providerUnavailable:false};
  const names: DiscoverySection[] = section ? [section] : ['trending','recent'];
  const results = await Promise.all(names.map(async name=>{
    const result = await screenListings('all',name,undefined,signal);
    let {items,configured,failed} = result;
    // Seerr mirrors TMDB's trending list. Use the admitted linked account only
    // as a fallback when the public listing sources couldn't supply it.
    if (!items.length && name==='trending' && userId && features.requests) {
      const adapter = await seerrDiscovery(userId,signal);
      configured ||= !!adapter;
      if (adapter) try { items=(await adapter.trending()).slice(0,20); }
      catch { signal.throwIfAborted(); failed=true; }
    }
    try { return {name,ids:await persistScreenListings(items,signal),configured,failed}; }
    catch { signal.throwIfAborted(); return {name,ids:[],configured,failed:true}; }
  }));
  const trending=results.find(result=>result.name==='trending')?.ids??[];
  const recent=results.find(result=>result.name==='recent')?.ids??[];
  return {trending,recent,configured:results.some(result=>result.configured),providerUnavailable:results.some(result=>result.failed)};
}

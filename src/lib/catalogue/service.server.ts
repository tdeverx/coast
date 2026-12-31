import { getFeatureConfig, requireFeature } from '#lib/server/features.js';
import { visibleTitles } from '#lib/server/auth/home-limits.server.js';
import { classifyFailure, diagnosticErrorCode, logDiagnostic } from '#lib/server/diagnostics/index.js';
import { mapConcurrent } from '#lib/server/utils/async.js';
import type { SearchPerson } from '#lib/search-answer.js';
import { searchFallback, searchScore } from '#lib/search.js';
import { providerSingleFlight } from '#lib/server/utils/provider-single-flight.js';
import { providerCache } from '#lib/server/utils/provider-cache.js';
import { ProviderHttpError } from '#lib/server/security/provider-fetch.js';
import { and, eq, inArray, isNull, ne, or, sql } from 'drizzle-orm';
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
import { mediaViews, mediaViewsForIds } from '#lib/server/queries/media.js';
import { getTmdb } from '#lib/providers/tmdb/connection.server.js';
import { screenListings } from '#lib/providers/screen-discovery.server.js';
import { screenListingIds } from '#lib/recommendations/screen-ranking.js';
import type { DiscoverKind, Metadata } from '#lib/providers/contracts.js';
import type { DiscoverySection } from '#lib/discovery.js';
import { anthologySource, anthologyTmdb, reconcileAnthology } from './anthology.server.js';

export function snapshotValues(metadata: Metadata) {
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

export function snapshotPatch(metadata: Metadata, snapshot?: typeof metadataSnapshots.$inferSelect, complete = false) {
  const values = snapshotValues(metadata);
  const suppliedValues = Object.fromEntries(
    Object.entries(values).filter(
      ([key]) => (complete && key !== 'genres') || metadata[key as keyof typeof values] !== undefined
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
    ...(complete
      ? { detailLoaded: true, detailVersion: 3, detailsUpdatedAt: new Date().toISOString() }
      : {}),
  };
  return { ...suppliedValues, raw, updatedAt: new Date() };
}

export function mediaValues(kind: Metadata['kind'], values: ReturnType<typeof snapshotValues>) {
  return {
    kind,
    title: values.title,
    originalTitle: values.originalTitle,
    overview: values.overview,
    posterPath: values.posterPath,
    backdropPath: values.backdropPath,
    releaseDate: values.releaseDate,
    year: values.releaseDate ? Number(values.releaseDate.slice(0, 4)) : null,
    runtimeMinutes: values.runtimeMinutes,
    genres: values.genres ?? [],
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

/** Lock provider identities in key order, then the parent show. Check ownership
 * in a subsequent statement so it sees writes that committed while we waited. */
export async function lockCatalogueIdentities(tx: CatalogueTransaction, keys: string[], showId?: string | string[]) {
  const ordered = [...keys].sort();
  if (showId) {
    const parents = Array.isArray(showId) ? [...new Set(showId)].sort() : [showId];
    for (const id of parents) ordered.push('show:' + id);
  }
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(value,0))
    from unnest(array[${sql.join(ordered.map(key => sql`${key}`), sql`,`)}]::text[])
    with ordinality lock_keys(value,ordinal) order by ordinal`);
}

/** Rebuild existing watch totals when an episode enters or leaves the catalogue. */
export async function refreshEpisodeMembership(tx: CatalogueTransaction, episodeId: string | string[]) {
  // Share a projection refresh across every season of this batch. Acquire
  // locks in a deterministic order, shows before seasons, then take a fresh
  // snapshot so concurrent watch changes are reflected in the totals.
  const children = Array.isArray(episodeId) ? episodeId : [episodeId];
  if (!children.length) return;
  const parents = await tx.execute<{ id: string; kind: string }>(sql`
    with changed as (
      select show_id, season_id from show_episodes where media_id in (${sql.join(children.map(id => sql`${id}::uuid`), sql`,`)})
        and not is_special and season_number>0
    )
    select p.id, p.kind from media p
    where p.id in (select show_id from changed union select season_id from changed)
    order by (p.kind='show') desc, p.id for no key update of p`);
  if (!parents.length) return;
  const ids = sql.join(parents.map(p => sql`${p.id}::uuid`), sql`,`);
  const shows = sql.join(parents.filter(p => p.kind==='show').map(p => sql`${p.id}::uuid`), sql`,`);
  const affected = await tx.execute(sql`
    select 1 from tracking_state where media_id in (${ids})
    order by (media_id in (${shows})) desc, media_id, user_id for update`);
  if (!affected.length) return;
  await tx.execute(sql`
    with children as (
      select e.show_id as parent, e.media_id from show_episodes e
        where e.show_id in (${ids}) and not e.is_special and e.season_number>0
      union all
      select e.season_id, e.media_id from episodes e
        where e.season_id in (${ids}) and not e.is_special and e.season_number>0
    ), totals as (
      select t.user_id,t.media_id,count(m.id) as total,count(m.id) filter(where child.watched) as completed
      from tracking_state t
      left join children c on c.parent=t.media_id
      left join media m on m.id=c.media_id and not m.catalogue_excluded
      left join tracking_state child on child.media_id=m.id and child.user_id=t.user_id
      where t.media_id in (${ids}) group by t.user_id,t.media_id
    )
    update tracking_state t set total_episodes=c.total, completed_episodes=c.completed,
      watched=c.total>0 and c.total=c.completed, updated_at=now()
    from totals c where t.media_id=c.media_id and t.user_id=c.user_id`);
}

export async function ingestMetadata(metadata: Metadata, options: IngestOptions = {}, transaction?: CatalogueTransaction) {
  const apply = async (tx: CatalogueTransaction) => {
    const identityProvider =
      metadata.provider === 'jellyfin' ? `jellyfin:${options.instanceId}` : metadata.provider;
    let ids = { ...metadata.externalIds, [identityProvider]: metadata.externalId };
    if (!options.identitiesLocked) {
      const keys = Object.entries(ids).map(([provider, id]) => `${provider}:${metadata.kind}:${id}`);
      await lockCatalogueIdentities(tx, keys, options.showId);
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
      const mappings = await tx.select({ provider: externalIds.provider, externalId: externalIds.externalId,
        mediaId: externalIds.mediaId }).from(externalIds).where(and(eq(externalIds.mediaKind, metadata.kind),
          or(...Object.entries(ids).map(([provider, externalId]) =>
            and(eq(externalIds.provider, provider), eq(externalIds.externalId, externalId))))));
      // TMDB can give two of its shows the same TVDB or IMDb ID, when it keeps a season as a show of its own.
      // Its own ID tells them apart. The first one keeps the shared ID.
      if (metadata.provider === 'tmdb' && metadata.kind === 'show' && mappings.length) {
        const others = await tx.selectDistinct({ mediaId: externalIds.mediaId }).from(externalIds).where(and(
          inArray(externalIds.mediaId, mappings.map(mapping => mapping.mediaId)), eq(externalIds.provider, 'tmdb'),
          eq(externalIds.mediaKind, 'show'), ne(externalIds.externalId, metadata.externalId),
          sql`not exists (select 1 from external_ids same where same.media_id=${externalIds.mediaId} and same.provider='tmdb'
            and same.media_kind='show' and same.external_id=${metadata.externalId})`));
        const foreign = new Set(others.map(other => other.mediaId));
        for (const mapping of mappings) if (foreign.has(mapping.mediaId)) delete ids[mapping.provider];
      }
      const owners = new Map(mappings.map(mapping =>
        [JSON.stringify([mapping.provider, mapping.externalId]), mapping.mediaId]));
      for (const [provider, externalId] of Object.entries(ids)) {
        const owner = owners.get(JSON.stringify([provider, externalId]));
        if (owner) {
          if (mediaId && mediaId !== owner) {
            if (options.isolateConflictingProviderIds && metadata.provider === 'jellyfin') {
              // Preserve the Jellyfin item's identity without merging two canonical records.
              // Conflicting third-party IDs remain in the provider snapshot for later review.
              ids = { [identityProvider]: metadata.externalId };
              mediaId = scopedIdentity?.mediaId;
              break;
            }
            throw new CatalogueIdentityConflict();
          }
          mediaId = owner;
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
    let created: typeof media.$inferSelect | undefined;
    if (!mediaId) {
      [created] = await tx
        .insert(media)
        .values(mediaValues(metadata.kind, values))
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
    const restored = !created && metadata.provider === 'tmdb'
      ? await tx.update(media).set({ catalogueExcluded: false })
        .where(and(eq(media.id, mediaId), eq(media.catalogueExcluded, true))).returning({ id: media.id })
      : [];
    if (metadata.kind === 'episode' && (created || restored.length > 0))
      await refreshEpisodeMembership(tx, mediaId);
    // A newly allocated UUID is private to this transaction until commit.
    if (!created) await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${`metadata:${mediaId}`},0))`
    );
    await tx.insert(externalIds).values(Object.entries(ids).map(([provider, externalId]) =>
      ({ mediaId, provider, externalId, mediaKind: metadata.kind }))).onConflictDoNothing();
    if (options.identityOnly) {
      if (created) return created;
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
    const [snapshot] = created ? [] : await tx.select().from(metadataSnapshots).where(snapshotKey).limit(1);
    const data = snapshotPatch(metadata,snapshot,options.complete);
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
type TmdbImportOptions = { includeRecommendations?: boolean; traktTvdbId?: number };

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

/** Use the same canonical content hash as the snapshot trigger. Never let
 * the optimisation bypass alias repair, episode moves or restoration. */
async function changedEpisodes(showId: string, seasonId: string, seasonNumber: number, children: Metadata[]) {
  if (!children.length || children.some(item => item.provider !== 'tmdb' || item.kind !== 'episode' ||
      item.seasonNumber !== seasonNumber || item.externalIds || !Number.isSafeInteger(item.episodeNumber) ||
      item.children?.length || item.language !== children[0].language || item.region !== children[0].region) ||
      new Set(children.map(c=>c.externalId)).size !== children.length ||
      new Set(children.map(c=>c.episodeNumber)).size !== children.length) {
    await updateTmdbEpisodeOrder(showId, seasonNumber, children);
    return children;
  }
  const language = children[0].language || 'en-US', region = children[0].region || 'GB';
  const [delta] = await getDb().execute<{ unchanged: number[]; stable: boolean; placed: boolean }>(sql`
    with incoming as (
      select (value->>'episodeNumber')::int as number, value->>'externalId' as external_id,
        coast_catalogue_content(value) as hash from jsonb_array_elements(${JSON.stringify(children)}::text::jsonb)
    ), known as (
      select e.episode_number as number, x.external_id, s.content_hash as hash from episodes e
      join media m on m.id=e.media_id and not m.catalogue_excluded
      join external_ids x on x.media_id=e.media_id and x.provider='tmdb' and x.media_kind='episode'
      join metadata_snapshots s on s.media_id=e.media_id and s.provider='tmdb' and s.instance_id is null
        and s.language=${language} and s.region=${region}
      where e.show_id=${showId} and e.season_id=${seasonId} and e.season_number=${seasonNumber}
    )
    select exists(select 1 from metadata_snapshots p where p.media_id=${seasonId}
      and p.provider='tmdb' and p.instance_id is null and p.language=${language} and p.region=${region}
      and p.branch_hash=md5(p.content_hash||(select string_agg(hash,'' order by number) from incoming))) as stable,
      not exists(select 1 from incoming i left join known k using(number,external_id)
        where k.hash is null) as placed,
      array(select i.number from incoming i join known k using(number,external_id,hash)) as unchanged`);
  // A matching season can skip ordering and all episode writes. Verify its
  // live slots too, since an exclusion or alias change needn't edit a snapshot.
  if (delta.stable && delta.placed && delta.unchanged.length===children.length) return [];
  if (!delta.placed) await updateTmdbEpisodeOrder(showId, seasonNumber, children);
  const unchanged = new Set(delta.unchanged);
  return children.filter(item => !unchanged.has(item.episodeNumber!));
}

// Every import starts with the same parent request. Bundle early seasons
// and specials when they fit. Only the returned inventory decides what to load.
export function catalogueDetails(adapter: Tmdb, kind: DiscoverKind, id: string, recommendations = false) {
  return adapter.details(kind, id, recommendations, kind === 'show' ? [1, 2, 3, 4, 5, 0] : []);
}

export async function loadSeries(
  adapter: Tmdb, show: Metadata, concurrency = 3, onDirectSeason?: (season: Metadata) => void
) {
  const numbers = new Set<number>();
  const ids = new Set<string>();
  for (const shell of show.children ?? []) {
    const number = shell.seasonNumber!;
    if (!Number.isSafeInteger(number) || number < 0 || numbers.has(number)) throw new CatalogueIdentityConflict();
    numbers.add(number);
  }
  const bundled = await adapter.seriesSeasons(show);
  const guide = await mapConcurrent([...numbers], concurrency, async number => {
    const season = bundled.get(number) ?? await adapter.season(show.externalId, number);
    if (season.externalId !== show.externalId + ':season:' + number || season.seasonNumber !== number)
      throw new CatalogueIdentityConflict();
    const slots = new Set<number>();
    for (const item of season.children ?? []) {
      const slot = item.episodeNumber!;
      if (item.seasonNumber !== number || !Number.isSafeInteger(slot) || slot < 0 || slots.has(slot) ||
          !item.externalId || ids.has(item.externalId)) throw new CatalogueIdentityConflict();
      slots.add(slot);
      ids.add(item.externalId);
    }
    return season;
  });
  // A bundled show response is not a standalone season request. Only expose
  // direct results after the complete guide has passed slot and ID validation.
  if (onDirectSeason) for (const season of guide)
    if (!bundled.has(season.seasonNumber!)) onDirectSeason(season);
  return guide;
}

// Compare the whole inventory before opening write transactions. A digest
// alone cannot prove that the episode is still visible and bound to its ID.
async function changedSeasons(showId: string, guide: Metadata[]) {
  if (!guide.length) return [];
  const input = guide.map(season => ({
    number:season.seasonNumber, external:season.externalId, lang:season.language||'en-US', region:season.region||'GB',
    raw:snapshotPatch({...season,children:undefined},undefined,true).raw, episodes:season.children ?? [],
  }));
  const unchanged = await getDb().execute<{number:number}>(sql`
    select i.number from jsonb_to_recordset(${JSON.stringify(input)}::text::jsonb)
      as i(number int,external text,lang text,region text,raw jsonb,episodes jsonb)
    join seasons s on s.show_id=${showId} and s.season_number=i.number
    join media m on m.id=s.media_id and not m.catalogue_excluded
    join external_ids x on x.media_id=s.media_id and x.provider='tmdb' and x.media_kind='season' and x.external_id=i.external
    join metadata_snapshots p on p.media_id=s.media_id and p.provider='tmdb' and p.instance_id is null
      and p.language=i.lang and p.region=i.region
    cross join lateral (
      select string_agg(coast_catalogue_content(item),'' order by e.episode_number) as digest, count(*) as placed
      from jsonb_array_elements(i.episodes) item
      join episodes e on e.show_id=s.show_id and e.season_id=s.media_id and e.season_number=i.number
        and e.episode_number=(item->>'episodeNumber')::int
      join media child on child.id=e.media_id and not child.catalogue_excluded
      join external_ids a on a.media_id=e.media_id and a.provider='tmdb' and a.media_kind='episode'
        and a.external_id=item->>'externalId'
    ) children
    where children.placed=jsonb_array_length(i.episodes) and p.content_hash=coast_catalogue_content(i.raw)
      and p.branch_hash=coalesce(md5(p.content_hash||children.digest),p.content_hash)`);
  const stable = new Set(unchanged.map(row=>row.number));
  return guide.filter(season=>!stable.has(season.seasonNumber!));
}

type SeriesBranch = { showId: string; seasons: Metadata[] };
const branchIdentityLimit = 2000;

// Keep a season and all its children in the same transaction. A long
// series can still use bulk inserts without holding every lock at once.
function* seasonBatches(guide: Metadata[]) {
  let batch: Metadata[] = [];
  let size = 0;
  for (const season of guide) {
    const count = 1 + (season.children?.length ?? 0);
    if (batch.length && size + count > branchIdentityLimit) {
      yield batch;
      batch = [];
      size = 0;
    }
    batch.push(season);
    size += count;
  }
  if (batch.length) yield batch;
}

// Publish complete new branches in bounded SQL statements. Existing placements
// and competing aliases must go through the ordinary identity/ordering checks.
export async function insertFreshBranches(tx: CatalogueTransaction, branches: SeriesBranch[], newRoots = false) {
  const parents = branches.flatMap(({ showId, seasons }) =>
    seasons.map(metadata => ({ showId, metadata, id: crypto.randomUUID() })));
  if (!parents.length) return true;
  const children = parents.flatMap(({showId,id,metadata}) => (metadata.children ?? []).map(child =>
    ({ showId, seasonId: id, metadata: child, id: crypto.randomUUID() })));
  const all = [...parents, ...children];
  if (all.some(({metadata}) => metadata.externalIds || metadata.provider !== 'tmdb')) return false;
  const keys = all.map(({metadata:m}) => 'tmdb:' + m.kind + ':' + m.externalId);
  if (new Set(keys).size !== keys.length) return false;
  const ids = branches.map(branch => branch.showId);
  const slots = parents.map(row => sql`(${row.showId}::uuid,${row.metadata.seasonNumber}::int)`);
  // Very long series can exceed PostgreSQL's shared advisory lock budget.
  // Use the ordinary per-season path for these outliers.
  if (keys.length > branchIdentityLimit) return false;
  await lockCatalogueIdentities(tx, keys, newRoots ? undefined : ids);
  const [occupied] = await tx.execute(sql`select 1 where
    ${newRoots ? sql`false` : sql`exists(select 1 from (values ${sql.join(slots,sql`,`)}) i(id,n)
      where exists(select 1 from seasons where show_id=i.id and season_number=i.n)
        or exists(select 1 from episodes where show_id=i.id and season_number=i.n))`}
    or exists(select 1 from external_ids where provider='tmdb' and (media_kind,external_id) in
      (values ${sql.join(all.map(({metadata:m})=>sql`(${m.kind},${m.externalId})`),sql`,`)}))`);
  if (occupied) return false;
  // Keep the largest snapshot statement below the driver parameter limit.
  const chunk = 800;
  for (let offset = 0; offset < all.length; offset += chunk) {
    const rows = all.slice(offset, offset+chunk);
    const seasonRows = parents.slice(offset, offset+chunk);
    const episodeRows = children.slice(Math.max(0,offset-parents.length),Math.max(0,offset+chunk-parents.length));
    await tx.insert(media).values(rows.map(({id,metadata}) => ({id,...mediaValues(metadata.kind,snapshotValues(metadata))})));
    if (seasonRows.length) await tx.insert(seasons).values(seasonRows.map(({id,showId,metadata}) =>
      ({mediaId:id,showId,seasonNumber:metadata.seasonNumber!})));
    if (episodeRows.length) await tx.insert(episodes).values(episodeRows.map(({id,showId,seasonId,metadata:m}) =>
      ({mediaId:id,showId,seasonId,seasonNumber:m.seasonNumber!,episodeNumber:m.episodeNumber!,
        isSpecial:m.seasonNumber===0,runtimeMinutes:m.runtimeMinutes})));
    await tx.insert(externalIds).values(rows.map(({id,metadata:m}) =>
      ({mediaId:id,provider:'tmdb',mediaKind:m.kind,externalId:m.externalId})));
    const features = rows.flatMap(({id,metadata}) => metadata.tasteFeatures === undefined ? [] :
      [{workId:id,provider:'tmdb',features:metadata.tasteFeatures}]);
    if (features.length) await tx.insert(workFeatures).values(features);
    await tx.insert(metadataSnapshots).values(rows.map(({id,metadata:m}) => ({
      mediaId:id,provider:'tmdb',language:m.language||'en-US',region:m.region||'GB',
      ...snapshotPatch({...m,children:undefined},undefined,m.kind==='season'),
    })));
  }
  if (!newRoots) await refreshEpisodeMembership(tx,children.map(row => row.id));
  return true;
}

export async function importTmdbTitle(adapter: Tmdb, kind: DiscoverKind, id: string,
  options: TmdbImportOptions, prepared?: Metadata, preparedSeasons?: Metadata[]
) {
  const snapshot = prepared ?? await catalogueDetails(adapter, kind, id, options.includeRecommendations !== false);
  if (snapshot.kind !== kind || snapshot.externalId !== id || snapshot.provider !== 'tmdb')
    throw new CatalogueIdentityConflict();
  const hint = options.traktTvdbId;
  const traktTvdbId = kind === 'show' && snapshot.externalId === id &&
    hint !== undefined && Number.isSafeInteger(hint) && hint > 0 ? String(hint) : undefined;
  // Use the Trakt ID for identity matching while keeping TMDB's snapshot faithful to its response.
  const identity = traktTvdbId && !snapshot.externalIds?.tvdb
    ? { ...snapshot, externalIds: { ...snapshot.externalIds, tvdb: traktTvdbId } }
    : snapshot;
  // No relationships to establish or retry. Publish a standalone movie in one transaction.
  if (kind === 'movie' && !snapshot.collection &&
      (options.includeRecommendations === false || !snapshot.recommendations?.length))
    return getDb().transaction(async tx => {
      const movie = await ingestMetadata(snapshot, { complete: true }, tx);
      if (snapshot.collection === null) await leaveOtherCollections(tx, null, [movie.id]);
      return movie;
    });
  // Publish the completion marker only after the relationships are ready.
  const saved = await ingestMetadata(identity, { identityOnly: true });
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
        setWhere: sql`${mediaRelationships.position} is distinct from excluded.position`,
      });
  if (snapshot.collection) {
    const collection = await ingestMetadata({
      provider: 'tmdb',
      externalId: snapshot.collection.id,
      kind: 'collection',
      title: snapshot.collection.name,
    });
    await getDb().transaction(async tx => {
      await leaveOtherCollections(tx, collection.id, [saved.id]);
      await tx
        .insert(mediaRelationships)
        .values({ parentId: collection.id, childId: saved.id, kind: 'collection' })
        .onConflictDoNothing();
    });
  } else if (snapshot.collection === null)
    await leaveOtherCollections(getDb(), null, [saved.id]);
  if (kind === 'show' && anthology === null) {
    const guide = preparedSeasons ?? await loadSeries(adapter, snapshot);
    const updates = await changedSeasons(saved.id, guide);
    const existing: Metadata[] = [];
    for (const batch of seasonBatches(updates)) {
      const fresh = await getDb().transaction(tx =>
        insertFreshBranches(tx, [{showId:saved.id,seasons:batch}]));
      if (!fresh) existing.push(...batch);
    }
    await mapConcurrent(existing, 3, async seasonSnapshot => {
      const season = await ingestMetadata({...seasonSnapshot,children:undefined}, {showId:saved.id,complete:true});
      const changed = await changedEpisodes(saved.id,season.id,seasonSnapshot.seasonNumber!,seasonSnapshot.children ?? []);
      if (changed.length > 1 && await getDb().transaction(tx =>
        saveTmdbParts(tx, changed, {showId:saved.id, seasonId:season.id}))) return;
      for (const episode of changed)
        await ingestMetadata(episode, { showId: saved.id, seasonId: season.id });
    });
  }
  if (anthology === null || anthology && id === await primaryTmdbShow(saved.id))
    await ingestMetadata(snapshot, { mediaId: saved.id, complete: true });
  return saved;
}
// A collection and its movie summaries, or changes to already placed episodes.
// Unknown episode slots, conflicting aliases and restorations need the ordinary
// resolver. Decline the whole batch before writing anything in those cases.
async function saveTmdbParts(tx: CatalogueTransaction, parts: Metadata[], season?: {showId:string; seasonId:string}) {
  const language = parts[0].language || 'en-US';
  const region = parts[0].region || 'GB';
  if (parts.length > branchIdentityLimit || parts.some((part,i) =>
    part.provider !== 'tmdb' || !part.externalId || part.externalIds || part.tasteFeatures !== undefined ||
    part.kind !== (season ? 'episode' : i === 0 ? 'collection' : 'movie') ||
    (part.language || 'en-US') !== language || (part.region || 'GB') !== region)) return;
  const keys = parts.map(part => `tmdb:${part.kind}:${part.externalId}`);
  if (new Set(keys).size !== keys.length) return;
  await lockCatalogueIdentities(tx, keys, season?.showId);
  const owners = await tx.execute<{ordinal:number; id:string; valid:boolean}>(sql`
    select i.ordinal, m.id, (m.kind=i.kind and not m.catalogue_excluded
      ${season ? sql`and exists(select 1 from episodes e where e.media_id=m.id
        and e.show_id=${season.showId} and e.season_id=${season.seasonId}
        and e.season_number=i.season and e.episode_number=i.episode)` : sql``}) as valid
    from jsonb_to_recordset(${JSON.stringify(parts.map((part, ordinal) => ({
      ordinal, kind:part.kind, external:part.externalId, season:part.seasonNumber, episode:part.episodeNumber,
    })))}::text::jsonb) i(ordinal int, kind text, external text, season int, episode int)
    join external_ids x on x.provider='tmdb' and x.media_kind=i.kind and x.external_id=i.external
    join media m on m.id=x.media_id`);
  const ids = owners.map(row => row.id);
  if (owners.some(row => !row.valid) || new Set(ids).size !== ids.length ||
      (season && owners.length !== parts.length)) return;
  const known = new Map(owners.map(row => [row.ordinal,row.id]));
  if (!season && !known.has(0)) return;
  // Metadata can be shared through another provider alias. Read after its
  // lock, retaining richer detail fields omitted from this partial response.
  await lockCatalogueIdentities(tx, ids.map(id => 'metadata:'+id));
  const prior = await tx.select().from(metadataSnapshots).where(and(
    inArray(metadataSnapshots.mediaId,ids), eq(metadataSnapshots.provider,'tmdb'),
    isNull(metadataSnapshots.instanceId), eq(metadataSnapshots.language,language), eq(metadataSnapshots.region,region)
  ));
  const snapshots = new Map(prior.map(row => [row.mediaId,row]));
  const saved = parts.map((part,i) => ({part,id:known.get(i) ?? crypto.randomUUID()}));
  const fresh = saved.filter((_,i) => !known.has(i));
  if (fresh.length) {
    await tx.insert(media).values(fresh.map(({part,id}) => ({id,...mediaValues('movie',snapshotValues(part))})));
    await tx.insert(movies).values(fresh.map(({id}) => ({mediaId:id})));
    await tx.insert(externalIds).values(fresh.map(({part,id}) => ({
      mediaId:id, provider:'tmdb', mediaKind:'movie' as const, externalId:part.externalId,
    })));
  }
  await tx.insert(metadataSnapshots).values(saved.map(({part,id}) => {
    const previous = snapshots.get(id);
    return {...previous, mediaId:id, provider:'tmdb', language, region,
      ...snapshotPatch(part, previous, part.kind === 'collection')};
  })).onConflictDoUpdate({
    target:metadataSnapshots.id,
    set:{title:sql`excluded.title`,originalTitle:sql`excluded.original_title`,overview:sql`excluded.overview`,
      posterPath:sql`excluded.poster_path`,backdropPath:sql`excluded.backdrop_path`,releaseDate:sql`excluded.release_date`,
      runtimeMinutes:sql`excluded.runtime_minutes`,genres:sql`excluded.genres`,certificate:sql`excluded.certificate`,
      raw:sql`excluded.raw`,updatedAt:sql`excluded.updated_at`},
    setWhere:sql`(metadata_snapshots.title,metadata_snapshots.original_title,metadata_snapshots.overview,
      metadata_snapshots.poster_path,metadata_snapshots.backdrop_path,metadata_snapshots.release_date,
      metadata_snapshots.runtime_minutes,metadata_snapshots.genres,metadata_snapshots.certificate,metadata_snapshots.raw)
      is distinct from (excluded.title,excluded.original_title,excluded.overview,excluded.poster_path,
      excluded.backdrop_path,excluded.release_date,excluded.runtime_minutes,excluded.genres,excluded.certificate,excluded.raw)`,
  });
  return saved.map(row => row.id);
}

/** TMDB keeps a movie in one collection at a time. Once it names another, gives the
 * same one a new ID, or says the movie is in none, the link to the earlier TMDB
 * collection is out of date. A collection with nothing left in it is hidden, not
 * deleted: it comes back as it was when TMDB names it again. */
async function leaveOtherCollections(tx: Pick<CatalogueTransaction, 'execute'>, collectionId: string | null, movieIds: string[]) {
  if (!movieIds.length) return;
  // The update does not see what this same statement deletes, so it looks past those links itself.
  await tx.execute(sql`with gone as (
    delete from media_relationships r
    where r.kind='collection' and r.parent_id is distinct from ${collectionId}::uuid and ${inArray(sql`r.child_id`, movieIds)}
      and exists (select 1 from external_ids x where x.media_id=r.parent_id
        and x.provider='tmdb' and x.media_kind='collection')
    returning r.parent_id
  ) update media m set catalogue_excluded=true
    where m.kind='collection' and m.id in (select parent_id from gone)
      and not exists (select 1 from media_relationships r where r.parent_id=m.id and r.kind<>'related'
        and not (r.kind='collection' and ${inArray(sql`r.child_id`, movieIds)}))`);
}

/** TMDB answered that it no longer has this collection, so Coast lets go of it too. */
async function retireTmdbCollection(id: string) {
  return getDb().transaction(async tx => {
    await lockCatalogueIdentities(tx, ['tmdb:collection:' + id]);
    const [saved] = await tx.update(media).set({ catalogueExcluded: true }).where(and(eq(media.kind, 'collection'),
      inArray(media.id, tx.select({ id: externalIds.mediaId }).from(externalIds).where(and(
        eq(externalIds.provider, 'tmdb'), eq(externalIds.mediaKind, 'collection'), eq(externalIds.externalId, id)))))).returning();
    if (saved) await tx.delete(mediaRelationships).where(and(
      eq(mediaRelationships.parentId, saved.id), eq(mediaRelationships.kind, 'collection')));
    return saved;
  });
}

async function importTmdbCollection(id: string, adapter: Tmdb) {
  let snapshot: Metadata;
  try { snapshot = await adapter.collection(id); }
  catch (cause) {
    // Only TMDB's own answer counts. Anything else, such as no answer, leaves the collection alone.
    const retired = cause instanceof ProviderHttpError && [404, 410].includes(cause.status) && await retireTmdbCollection(id);
    if (retired) return retired;
    throw cause;
  }
  if (snapshot.externalId !== id || snapshot.kind !== 'collection' || snapshot.provider !== 'tmdb')
    throw new CatalogueIdentityConflict();
  const refreshed = await getDb().transaction(async tx => {
    const ids = await saveTmdbParts(tx, [snapshot,...(snapshot.children ?? [])]);
    if (!ids) return;
    const [parentId,...children] = ids;
    await leaveOtherCollections(tx, parentId, children);
    if (children.length) await tx.insert(mediaRelationships).values(children.map((childId,position) =>
      ({parentId,childId,kind:'collection' as const,position}))).onConflictDoUpdate({
        target: [mediaRelationships.parentId, mediaRelationships.childId, mediaRelationships.kind],
        set: {position:sql`excluded.position`},
        setWhere:sql`${mediaRelationships.position} is distinct from excluded.position`,
      });
    const [parent] = await tx.select().from(media).where(eq(media.id,parentId));
    return parent;
  });
  if (refreshed) return refreshed;
  const saved = await ingestMetadata(snapshot);
  for (const [position, part] of (snapshot.children ?? []).entries()) {
    const child = await ingestMetadata(part);
    await getDb()
      .insert(mediaRelationships)
      .values({ parentId: saved.id, childId: child.id, kind: 'collection', position })
      .onConflictDoUpdate({
        target: [mediaRelationships.parentId, mediaRelationships.childId, mediaRelationships.kind],
        set: { position },
        setWhere: sql`${mediaRelationships.position} is distinct from excluded.position`,
      });
    await leaveOtherCollections(getDb(), saved.id, [child.id]);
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
    let children: Metadata[] = (snapshot.children ?? []).map(item => ({ ...item, seasonNumber: season.seasonNumber }));
    if (story) {
      const positions = await getDb().execute<{ number: number; id: string | null }>(sql`
        select episode.episode_number as number, x.external_id as id from episodes episode
        left join external_ids x on x.media_id=episode.media_id and x.provider='tmdb' and x.media_kind='episode'
        where episode.season_id=${id}`);
      const known = new Set(positions.map(position => position.id));
      const occupied = new Set(positions.map(position => position.number));
      children = children.filter(item => known.has(item.externalId) || !occupied.has(item.episodeNumber!));
    }
    children = await changedEpisodes(season.showId, id, season.seasonNumber, children);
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
  const { homeOwnerId } = await requireFeature(userId,'screen');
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
    // A managed profile is judged by the certificates of where its home is.
    )).where(eq(users.id,homeOwnerId ?? userId)).limit(1),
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
        await importTmdbTitle(adapter, identity.mediaKind, identity.externalId, {});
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
/** Where movies and shows are looked for outside: TMDB, or else what Seerr knows of it. */
const screenSearch = async (userId: string) => (await getTmdb()) || (await seerrDiscovery(userId));
async function screenMatches(adapter:NonNullable<Awaited<ReturnType<typeof screenSearch>>>, query:string, page = 1) {
  return 'multi' in adapter ? adapter.multi(query,page) : {titles:await adapter.search(query,page), people:[]};
}
/** What a listing brings has no certificate, and a managed profile only gets to see what is known to be fine. So those titles are looked up before they are shown. */
export async function judged(userId: string, ids: string[], signal?: AbortSignal) {
  if (!(await getFeatureConfig(userId)).homeOwnerId) return;
  const seen = new Set(await visibleTitles(userId, ids));
  await mapConcurrent(ids.filter(id => !seen.has(id)), 4, async id => {
    if (signal?.aborted) return;
    // One that can't be looked up stays out of sight.
    await ensureDetails(userId, id).catch(cause => logDiagnostic('info', 'application.failed', { operation: 'media', stage: 'metadata-refresh', provider: 'tmdb', failure: classifyFailure(cause), errorCode: diagnosticErrorCode(cause) }));
  });
}
/** The next page of what is known outside by that name. The first one is `searchMedia`, which also looks through what Coast has. */
export async function searchMediaFurther(userId: string, query: string, page: number, signal?: AbortSignal) {
  const adapter = await screenSearch(userId);
  const {titles:found,people} = adapter ? await screenMatches(adapter,query,page) : {titles:[], people:[]};
  signal?.throwIfAborted();
  const ids = await persistScreenListings(found, signal);
  await judged(userId, ids, signal);
  return { items: await mediaViewsForIds(userId, ids), people:(await getFeatureConfig(userId)).homeOwnerId ? [] : people, more: found.length > 0 };
}
export async function searchMedia(userId: string, query: string, initial?: Awaited<ReturnType<typeof mediaViews>>) {
  const needle = query.trim().slice(0, 200);
  const config = await getFeatureConfig(userId);
  const people:SearchPerson[] = [];
  if (!needle || !config.features.screen) return { items: [], providerUnavailable: false, truncated: false, more: false };
  let providerUnavailable = false;
  let attemptedImport = false, more = false;
  try {
    const adapter = await screenSearch(userId);
    if (adapter) {
      const result = await screenMatches(adapter,needle);
      if (!config.homeOwnerId) people.push(...result.people);
      let found = result.titles;
      more = found.length > 0;
      const fallback = searchFallback(needle);
      if (!found.length && fallback)
        found = (await adapter.search(fallback)).filter(item => searchScore(needle, item) >= 550);
      if (found.length) {
        attemptedImport = true;
        const kept = await mapConcurrent(found, 4, (item) => ingestMetadata(item));
        await judged(userId, kept.map(({ id }) => id));
      }
    }
  } catch {
    providerUnavailable = true;
  }
  // Shared resolution includes the user's chosen title, administrator overrides and original titles.
  // Availability is ranked in PostgreSQL before the limit, including a show's permitted episodes.
  // An interrupted batch can still have committed titles, so refresh after any attempted import.
  const items = !attemptedImport && initial ? initial : await mediaViews(userId, { query: needle, availableFirst: true, limit: 101 });
  return { items: items.slice(0, 100), people, providerUnavailable, truncated: items.length > 100, more };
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

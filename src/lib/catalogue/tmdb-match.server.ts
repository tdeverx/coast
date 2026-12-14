import { and, eq, sql } from 'drizzle-orm';
import { getDb } from '#lib/server/db/index.js';
import { episodes, externalIds, media, metadataSnapshots, seasons } from '#lib/server/db/schema.js';
import { getTmdb } from '#lib/providers/tmdb/connection.server.js';
import type { AvailableItem, Metadata } from '#lib/providers/contracts.js';
import { ProviderHttpError } from '#lib/server/security/provider-fetch.js';
import { providerCache } from '#lib/server/utils/provider-cache.js';
import { CatalogueIdentityConflict, ingestMetadata, importTmdbTitle, catalogueDetails, loadSeries } from './service.server';
import { insertMovies, prepareShowGroups, freshGuide } from './fresh-titles.server';

type Tmdb = NonNullable<Awaited<ReturnType<typeof getTmdb>>>;
type Parent = { showId: string; tmdbId: string; seasonNumber: number };
type Candidate = Pick<AvailableItem, 'kind' | 'seasonNumber' | 'episodeNumber'> & {
  metadata: Pick<Metadata, 'title' | 'externalIds'>;
};
type VerifiedMatch = { saved: typeof media.$inferSelect; tmdbTitle?: string };
type Match = VerifiedMatch | { reason: string };
type DirectSeasons = ReturnType<typeof providerCache<Metadata>>;
const remoteSeason = providerCache<Metadata | null>(80);
export function loadCatalogueSeason(adapter: Tmdb, showId: string, number: number) {
  const load = () => missingIsNull(adapter.season(showId, number));
  return adapter.cacheScope ? remoteSeason(`${adapter.cacheScope}:${showId}:${number}`, load) : load();
}

const idSources = ['imdb', 'tvdb'] as const;
const normalizedTitle = (title: string) => title.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const exactTitle = (title: string) => title.trim().normalize('NFC');
export const titleDifference = (local: string, canonical: string) =>
  exactTitle(local) === exactTitle(canonical) ? undefined : canonical;

export function jellyfinCatalogueIdentity(item: AvailableItem) {
  const ids = item.metadata.externalIds;
  return JSON.stringify([item.kind, item.showId ?? item.parentId, item.seasonNumber, item.episodeNumber,
    ids?.tmdb, ids?.imdb, ids?.tvdb, exactTitle(item.metadata.title)]);
}

async function missingIsNull<T>(load: Promise<T>) {
  try { return await load; }
  catch (error) {
    if (error instanceof ProviderHttpError && [404, 410].includes(error.status)) return null;
    throw error;
  }
}

// Several episodes can name the same parent with only IMDb and TVDB
// identities. Share the public lookup across pages, never the private match.
const externalLookup = providerCache<Awaited<ReturnType<Tmdb['findExternalId']>> | null>(256);
async function findExternalIds(adapter: Tmdb, item: Candidate, kind: 'movie' | 'show' | 'episode', showId?: string) {
  const matches = new Set<string>();
  for (const source of idSources) {
    const id = item.metadata.externalIds?.[source];
    if (!id || !(source === 'imdb' ? /^tt\d+$/.test(id) : /^\d+$/.test(id))) continue;
    const load = () => missingIsNull(adapter.findExternalId(source, id, kind));
    const found = await (adapter.cacheScope
      ? externalLookup(JSON.stringify([adapter.cacheScope,kind,source,id]), load) : load());
    for (const result of found ?? []) if (!showId || result.showId === showId) matches.add(result.id);
  }
  return matches;
}

async function verifiedTitle(kind: AvailableItem['kind'], tmdbId: string) {
  const [known] = await getDb().select({ saved: media, externalIds: sql<unknown>`${metadataSnapshots.raw}->'externalIds'`, title: metadataSnapshots.title })
    .from(externalIds).innerJoin(media, eq(media.id, externalIds.mediaId))
    .innerJoin(metadataSnapshots, and(eq(metadataSnapshots.mediaId, media.id), eq(metadataSnapshots.provider, 'tmdb')))
    .where(and(eq(externalIds.provider, 'tmdb'), eq(externalIds.mediaKind, kind), eq(externalIds.externalId, tmdbId),
      eq(media.catalogueExcluded, false), eq(sql`${metadataSnapshots.raw}->>'externalId'`, tmdbId)))
    .limit(1);
  return known;
}

export function conflictingIds(item: Candidate, verifiedIds: unknown) {
  if (!verifiedIds || typeof verifiedIds !== 'object') return false;
  const expected = verifiedIds as Record<string, unknown>;
  return idSources.some(source => {
    const actual = item.metadata.externalIds?.[source];
    return Boolean(actual && expected[source] && actual !== expected[source]);
  });
}

async function matchRoot(item: Candidate, adapter: () => Promise<Tmdb | null>, direct?: DirectSeasons): Promise<Match> {
  const kind = item.kind === 'movie' ? 'movie' : 'show';
  const claimed = item.metadata.externalIds?.tmdb;
  let id = claimed;
  if (id && !/^\d+$/.test(id)) return { reason: 'invalid-tmdb-id' };
  if (id) {
    const verified = await verifiedTitle(kind, id);
    if (verified) return conflictingIds(item, verified.externalIds)
      ? { reason: 'conflicting-ids' } : { saved: verified.saved };
  }
  if (!id && idSources.every(source => !item.metadata.externalIds?.[source])) return { reason: 'missing-id' };
  const tmdb = await adapter();
  if (!tmdb) return { reason: 'tmdb-unconfigured' };
  if (!id) {
    const ids = await findExternalIds(tmdb, item, kind);
    if (ids.size !== 1) return { reason: ids.size ? 'conflicting-ids' : 'missing-tmdb-title' };
    [id] = ids;
  }
  const verified = await missingIsNull(catalogueDetails(tmdb,kind,id));
  if (!verified || verified.externalId !== id) return { reason: 'missing-tmdb-title' };
  if (conflictingIds(item, verified.externalIds)) return { reason: 'conflicting-ids' };
  // Catalogue scans skip existing identities. Resolve the entire inventory
  // before reserving a new parent so a failed provider read remains retryable.
  const fetched: Metadata[] = [];
  const guide = kind === 'show' ? await loadSeries(tmdb, verified, undefined,
    direct ? season => fetched.push(season) : undefined) : undefined;
  const saved = await importTmdbTitle(tmdb, kind, id, {includeRecommendations:false}, verified, guide);
  for (const season of fetched) direct?.store(season.externalId, season);
  return { saved };
}

async function confirmsSlot(tmdb: Tmdb, item: Candidate, root: string, slot: Metadata) {
  const resolved = await findExternalIds(tmdb, item, 'episode', root);
  if (resolved.size) return resolved.size === 1 && resolved.has(slot.externalId);
  return !idSources.some(source => item.metadata.externalIds?.[source]) &&
    normalizedTitle(slot.title) === normalizedTitle(item.metadata.title);
}

/** Batch only conclusive placement failures of already verified TMDB
 * episode claims. Unknown claims still need the ordinary remote lookup. */
export async function misplacedEpisodes(rows: {
  id: string; claim: string; parent: string; season: number; episode: number;
}[]) {
  if (rows.length<2) return [];
  return getDb().execute<{id:string}>(sql`
    select distinct i.id from jsonb_to_recordset(${JSON.stringify(rows)}::jsonb)
      i(id text,claim text,parent uuid,season integer,episode integer)
    join external_ids x on x.provider='tmdb' and x.media_kind='episode' and x.external_id=i.claim
    join media m on m.id=x.media_id and m.kind='episode' and not m.catalogue_excluded
    join metadata_snapshots meta on meta.media_id=m.id and meta.provider='tmdb'
      and meta.raw->>'externalId'=i.claim
    join episodes e on e.media_id=m.id
    where (e.show_id,e.season_number,e.episode_number) is distinct from (i.parent,i.season,i.episode)`);
}

async function matchChild(item: Candidate, parent: Parent, adapter: () => Promise<Tmdb | null>, direct?: DirectSeasons): Promise<Match> {
  const number = item.seasonNumber;
  if (number === undefined || number < 0 || !Number.isSafeInteger(number)) return { reason: 'missing-number' };
  const episodeNumber = item.episodeNumber;
  if (item.kind === 'episode' && (episodeNumber === undefined || episodeNumber < 0 || !Number.isSafeInteger(episodeNumber)))
    return { reason: 'missing-number' };
  const claimed = item.metadata.externalIds?.tmdb;
  if (item.kind === 'season') {
    const verified = await verifiedTitle('season', `${parent.tmdbId}:season:${number}`);
    if (verified) {
      const [placed] = await getDb().select({ id: seasons.mediaId }).from(seasons).where(and(
        eq(seasons.mediaId, verified.saved.id), eq(seasons.showId, parent.showId), eq(seasons.seasonNumber, parent.seasonNumber)));
      return placed ? { saved: verified.saved } : { reason: 'missing-tmdb-season' };
    }
  }
  if (item.kind === 'episode' && claimed) {
    const verified = await verifiedTitle('episode', claimed);
    if (verified) {
      const [placed] = await getDb().select({ id: episodes.mediaId }).from(episodes).where(and(eq(episodes.mediaId, verified.saved.id),
        eq(episodes.showId, parent.showId), eq(episodes.seasonNumber, parent.seasonNumber), eq(episodes.episodeNumber, episodeNumber!)));
      return placed && !conflictingIds(item, verified.externalIds)
        ? { saved: verified.saved, tmdbTitle: titleDifference(item.metadata.title, verified.title ?? verified.saved.title) }
        : { reason: 'episode-order' };
    }
  }
  const tmdb = await adapter();
  if (!tmdb) return { reason: 'tmdb-unconfigured' };
  const prior = direct?.peek(`${parent.tmdbId}:season:${number}`);
  const confirmed = prior?.children?.some(slot => slot.episodeNumber === episodeNumber &&
    (!claimed || claimed === slot.externalId));
  const season = confirmed ? prior : await loadCatalogueSeason(tmdb, parent.tmdbId, number);
  if (!season) return { reason: 'missing-tmdb-season' };
  const canonicalSeason = { ...season, children: undefined, seasonNumber: parent.seasonNumber };
  const slot = season.children?.find(child => child.episodeNumber === episodeNumber);
  if (item.kind === 'episode') {
    if (!slot) return { reason: 'missing-tmdb-episode' };
    if (claimed && claimed !== slot.externalId) return { reason: 'episode-order' };
    if (!claimed && !await confirmsSlot(tmdb, item, parent.tmdbId, slot))
      return { reason: 'episode-identity' };
    const [occupant] = await getDb().execute<{ title: string; tmdbIds: string[] }>(sql`
      select m.title, array(select x.external_id from external_ids x
        where x.media_id=e.media_id and x.provider='tmdb' and x.media_kind='episode') as "tmdbIds"
      from episodes e join media m on m.id=e.media_id where e.show_id=${parent.showId}
        and e.season_number=${parent.seasonNumber} and e.episode_number=${episodeNumber}`);
    if (occupant && (occupant.tmdbIds.length ? !occupant.tmdbIds.includes(slot.externalId)
      : normalizedTitle(occupant.title) !== normalizedTitle(slot.title))) return { reason: 'episode-order' };
  }
  const savedSeason = await ingestMetadata(canonicalSeason, { showId: parent.showId });
  if (item.kind === 'season') return { saved: savedSeason };
  return { saved: await ingestMetadata({ ...slot!, seasonNumber: parent.seasonNumber },
    { showId: parent.showId, seasonId: savedSeason.id }), tmdbTitle: titleDifference(item.metadata.title, slot!.title) };
}

export async function tmdbShowIdentity(showId: string, hint: unknown) {
  const aliases = await getDb().select({ id: externalIds.externalId }).from(externalIds).where(and(
    eq(externalIds.mediaId, showId), eq(externalIds.mediaKind, 'show'), eq(externalIds.provider, 'tmdb')));
  return typeof hint === 'string' ? aliases.find(alias => alias.id === hint)?.id
    : aliases.length === 1 ? aliases[0].id : undefined;
}

/** Each scan retains its adapter and verifies each new or changed Jellyfin identity. */
export function createTmdbCatalogueMatcher(
  configured?: () => ReturnType<typeof getTmdb>, options?: { reuseDirectSeasons: boolean }
) {
  // The matcher retains exactly one adapter, including language, region and
  // credential scope. This extra cache holds only validated positive results.
  const direct = !configured && options?.reuseDirectSeasons ? providerCache<Metadata>(16, 60_000) : undefined;
  let loading: ReturnType<typeof getTmdb> | undefined;
  const adapter = configured ?? (() => loading ??= getTmdb());
  const match = async (item: Candidate, parent?: Parent): Promise<Match> => {
    try {
      if (item.kind === 'movie' || item.kind === 'show') return await matchRoot(item, adapter, direct);
      return parent ? await matchChild(item, parent, adapter, direct) : { reason: 'missing-show' };
    } catch (error) {
      if (error instanceof CatalogueIdentityConflict) return { reason: 'conflicting-ids' };
      throw error;
    }
  };

  // Read only public metadata, using the same configured adapter and dispatch
  // limits as serial resolution. No member mapping is accepted here.
  async function prepareRoots(items: AvailableItem[]) {
    const roots = items.filter(i => (i.kind === 'movie' || i.kind === 'show') &&
      /^\d+$/.test(i.metadata.externalIds?.tmdb ?? ''));
    if (roots.length < 2) return;
    const keys = roots.map(i => sql`(${i.kind},${i.metadata.externalIds!.tmdb})`);
    const owned = await getDb().execute<{kind:string; id:string}>(sql`
      select media_kind as kind,external_id as id from external_ids where provider='tmdb'
        and (media_kind,external_id) in (values ${sql.join(keys,sql`,`)})`);
    const seen = new Set(owned.map(r => r.kind + ':' + r.id));
    const fresh = roots.filter(i => {
      const key = i.kind + ':' + i.metadata.externalIds!.tmdb;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (fresh.length < 2) return;
    const tmdb = await adapter();
    if (!tmdb) return;
    type Row = {record: AvailableItem; metadata: Metadata};
    const movies: Row[] = [];
    const results = new Map<AvailableItem, () => Promise<typeof media.$inferSelect | null>>();
    await prepareShowGroups(fresh, 1, results, async (record, batch) => {
      const id = record.metadata.externalIds!.tmdb!;
      const kind = record.kind === 'show' ? 'show' : 'movie';
      try {
        const metadata = await catalogueDetails(tmdb, kind, id);
        if (metadata.kind !== kind || metadata.externalId !== id || metadata.provider !== 'tmdb' ||
            conflictingIds(record, metadata.externalIds) || metadata.recommendations?.length) return;
        if (kind === 'movie') {
          if (!metadata.children?.length) movies.push({record, metadata});
        } else if (freshGuide(metadata, id)) {
          const fetched: Metadata[] = [];
          const guide = await loadSeries(tmdb, metadata, 1, season => fetched.push(season));
          batch.push({record, metadata, guide, fetched});
        }
      } catch (error) {
        if (error instanceof CatalogueIdentityConflict ||
            (error instanceof ProviderHttpError && [404,410].includes(error.status))) return;
        throw error;
      }
    }, ({fetched}) => {
      for (const season of fetched ?? []) direct?.store(season.externalId, season);
    });
    await insertMovies(movies, results);
  }

  async function verifySlot(item: AvailableItem, root: string) {
    const number = item.seasonNumber, episode = item.episodeNumber;
    if (item.kind !== 'episode' || item.metadata.externalIds?.tmdb || number === undefined ||
        episode === undefined || !Number.isSafeInteger(number) || !Number.isSafeInteger(episode) ||
        number < 0 || episode <= 0) return;
    const tmdb = await adapter();
    if (!tmdb?.cacheScope) return;
    const prior = direct?.peek(root + ':season:' + number);
    const season = prior?.children?.some(slot => slot.episodeNumber === episode)
      ? prior : await loadCatalogueSeason(tmdb, root, number);
    const slot = season?.children?.find(child => child.episodeNumber === episode);
    if (!season || !slot || slot.kind !== 'episode' || slot.provider !== 'tmdb' ||
        season.kind !== 'season' || season.provider !== 'tmdb' || season.externalIds || slot.externalIds ||
        season.externalId !== root + ':season:' + number || season.seasonNumber !== number ||
        slot.seasonNumber !== number || !await confirmsSlot(tmdb, item, root, slot)) return;
    return {slot, season:{...season, children:undefined}};
  }
  return Object.assign(match, {prepareRoots, verifySlot});
}

import { topicsFor } from '#lib/catalogue/topics.server.js';
import { getFeatureConfig } from '#lib/server/features.js';
import { homeLimit, visibleTitles } from '#lib/server/auth/home-limits.server.js';
import { booksHeardBy } from '#lib/audiobooks/access.server.js';
import type { SequenceSource } from '../../media/sequence';
import { sequenceEntries, sequenceSummaries, nextSequenceEntries, nextSequenceEntry, type SequenceEntry } from '../../core/lists/sequence.server';
import { rewatchBoundary, rewatchFields } from '../../core/tracking/rewatch.server';
import { lifecycle } from '#lib/media/model.js';
import { tmdbArtworkUrl } from '#lib/providers/tmdb/artwork.server.js';
import type { MakerKind } from '#lib/media/makers.js';
import type { CastMember, CatalogueFacts } from '#lib/providers/contracts.js';
import { artworkKeys, type ArtworkImages } from '#lib/artwork.js';
import { and, asc, desc, eq, getTableColumns, inArray, isNull, or, sql, type SQL } from 'drizzle-orm';
import * as v from 'valibot';
import { getDb } from '../db';
import * as s from '../db/schema';
import { getConfig } from '../config';
import { resolveMetadata, sourceOrder, sourcePreference } from '../../catalogue/metadata/resolve';
import { AppError } from '../security/errors';
import { PAGE_SIZE } from './pagination';
import type { MediaView, WorkSummary } from '../../ui/types';
import { searchDocument, searchSql } from './search-ranking';
import { rankSearch } from '#lib/search.js';
import {namedEdition} from '#lib/media/editions.js';
import {editionSnapshot} from '#lib/media/edition-metadata.js';
import { episodeHasAired } from '#lib/catalogue/metadata/release-date.server.js';
import { progressCollections, progressEpisodes, type ProgressPresentation } from './progress-card-context';

const uuidSchema = v.pipe(v.string(), v.uuid());
const viewOptionsSchema = v.object({
  ids: v.optional(v.pipe(v.array(uuidSchema), v.maxLength(10000))),
  query: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(200))),
  limit: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(500))),
  kind: v.optional(v.picklist(['movie', 'show', 'season', 'episode', 'collection'])),
  availableFirst: v.optional(v.boolean(), false),
  yoursFirst: v.optional(v.boolean(), false),
  editionName: v.optional(v.pipe(v.string(),v.minLength(1),v.maxLength(500))),
  airedProgress: v.optional(v.boolean(), false),
  automaticArtwork: v.optional(v.boolean()),
  progressPresentation: v.optional(v.picklist(['continue', 'next', 'paused', 'saved'])),
  exact: v.optional(v.boolean(), false),
});
type CollectionDescendant = {
  rootId: string;
  mediaId: string;
  kind: s.MediaKind;
  runtimeMinutes: number | null;
  positionPath: number[];
};
function groupBy<T>(rows: T[], key: (row: T) => string) {
  const grouped = new Map<string, T[]>();
  for (const row of rows) {
    const id = key(row);
    const group = grouped.get(id);
    if (group) group.push(row);
    else grouped.set(id, [row]);
  }
  return grouped;
}
async function collectionDescendants(ids: string[]): Promise<CollectionDescendant[]> {
  if (!ids.length) return [];
  // The path check bounds malformed cyclic relationships; only selected roots are traversed.
  return Array.from(
    await getDb().execute<CollectionDescendant>(sql`
    with recursive descendants(root_id, media_id, path, position_path) as (
      select parent_id, child_id, array[parent_id, child_id], array[position] from media_relationships
      where ${inArray(s.mediaRelationships.parentId, ids)} and kind in ('collection', 'franchise')
      union all
      select d.root_id, r.child_id, d.path || r.child_id, d.position_path || r.position from descendants d
      join media_relationships r on r.parent_id = d.media_id
      where r.kind in ('collection', 'franchise') and not r.child_id = any(d.path)
    )
    select distinct on (d.root_id, d.media_id) d.root_id as "rootId", d.media_id as "mediaId", m.kind, m.runtime_minutes as "runtimeMinutes", d.position_path as "positionPath"
    from descendants d join media m on m.id = d.media_id
    order by d.root_id, d.media_id, d.position_path
  `)
  ) as CollectionDescendant[];
}
export function permittedAvailability(userId: string) {
  return and(
    eq(s.availability.userId, userId),
    eq(s.providerConnections.userId, userId),
    eq(s.availability.state, 'available'),
    eq(s.providerConnections.status, 'connected'),
    eq(s.providerInstances.enabled, true)
  );
}

/** Everything someone may play from a source that is connected: each file, and the show and season
 * it belongs to. Availability keeps those two itself, so this never leaves its own index. Another show that has
 * the season too is looked up in the few links there are. */
export function permittedMediaSources(userId: string, source = 'all') {
  const each = (of: 'media_id' | 'show_id' | 'season_id', as: SQL = sql.raw(`a.${of}`), through = sql``) => sql`select ${as} as media_id from availability a
    ${through}
    join provider_connections c on c.id = a.connection_id
    join provider_instances p on p.id = c.instance_id
    where a.user_id = ${userId} and c.user_id = ${userId}
      and a.state = 'available' and c.status = 'connected' and p.enabled
      and ${source === 'all' ? sql`true` : sql`p.id = ${source}`}
      and a.${sql.raw(of)} is not null`;
  return sql`${each('media_id')} union ${each('show_id')} union ${each('season_id')} union ${each('season_id', sql`linked.root_id`, sql`join linked_seasons linked on linked.season_id=a.season_id`)}`;
}
export function hasPermittedMediaSource(userId: string, source = 'all') {
  return sql`${s.media.id} in (select permitted.media_id from (${permittedMediaSources(userId, source)}) permitted)`;
}

function cardAvailability(userId: string, ids: string[]) {
  // Start from the selected cards and their episode children. The catalogue
  // query above starts from every source the viewer can access.
  const scope = sql`${`{${ids.join(',')}}`}::uuid[]`;
  return getDb().execute<{ mediaId: string; name: string; playbackState: 'ready' | 'pending' | 'unknown' | null }>(sql`
    with targets as (select ${scope} as ids), related(media_id, source_id, playable) as (
      select id, id, true from targets cross join lateral unnest(targets.ids) as target(id)
      union all
      select e.show_id, e.media_id, not e.is_special and e.season_number>0 from targets join show_episodes e on e.show_id = any(targets.ids)
      union all
      select e.season_id, e.media_id, not e.is_special and e.season_number>0 from targets join episodes e on e.season_id = any(targets.ids)
    )
    select distinct related.media_id as "mediaId", p.name,
      case when related.playable and p.provider = 'jellyfin' and leaf.kind in ('movie', 'episode')
        then coalesce(a.playback_state, 'unknown') end as "playbackState"
    from related
    join media leaf on leaf.id = related.source_id
    -- Keep the indexed lookup per relevant source even when the planner
    -- estimates that scanning all availability for this user is cheaper.
    join lateral (
      select a.connection_id, a.source->>'coastPlaybackState' as playback_state from availability a
      where a.user_id = ${userId} and a.media_id = related.source_id and a.state = 'available'
      offset 0
    ) a on true
    join provider_connections c on c.id = a.connection_id
    join provider_instances p on p.id = c.instance_id
    where c.user_id = ${userId} and c.status = 'connected' and p.enabled and not leaf.catalogue_excluded
  `);
}

/** Mixed work shelves include accessible descendants, such as tracks within albums. */
function workSource(userId: string, category?: string) {
  const file = sql`exists(
    with recursive scope(id,path) as (select ${s.works.id},array[${s.works.id}] union all select r.child_id,d.path||r.child_id from scope d join media_relationships r on r.parent_id=d.id where r.kind in ('contains','collection','sequence') and not r.child_id=any(d.path) and cardinality(d.path)<20)
    select 1 from scope d join availability a on a.media_id=d.id join provider_connections c on c.id=a.connection_id join provider_instances i on i.id=c.instance_id where a.user_id=${userId} and c.user_id=${userId} and a.state='available' and c.status='connected' and i.enabled
  )`;
  // A recording is granted to an account separately from a readable copy of its book.
  if (category && category !== 'reading' && category !== 'book' && category !== 'all') return file;
  return sql`(${file} or (${s.works.kind}='book' and ${s.works.id} in (${booksHeardBy(userId)})))`;
}
export function hasPermittedWorkSource(userId: string, category?: string) {
  const source = workSource(userId, category);
  // Non-screen roots cannot inherit a show's/season's episode grant. Their
  // direct source is already included by the recursive seed; avoid expanding
  // the viewer's entire episode library for music, games and reading shelves.
  return category && category !== 'screen' ? source : or(hasPermittedMediaSource(userId), source);
}

/** The same, but only by what can be played or opened itself: a recording of a book is not its text. */
export const hasPermittedCopy = (userId: string) => or(sql`${s.works.id} in (select permitted.media_id from (${permittedMediaSources(userId)}) permitted)`, workSource(userId, 'copy'))!;

/** The same answer as `hasPermittedWorkSource`, for a few titles at a time: it looks from each title, not through all the viewer can play. */
export async function permittedWorkSources(userId: string, ids: string[], category?: string): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const own = sql`exists(select 1 from (
      select ${s.works.id} as id
      union all select e.media_id from show_episodes e where e.show_id=${s.works.id} or e.season_id=${s.works.id}
    ) part cross join lateral (
      select 1 from availability a join provider_connections c on c.id=a.connection_id join provider_instances i on i.id=c.instance_id
      where a.media_id=part.id and a.user_id=${userId} and c.user_id=${userId} and a.state='available' and c.status='connected' and i.enabled offset 0
    ) source)`;
  const source = workSource(userId, category);
  const rows = await getDb().select({ id: s.works.id }).from(s.works)
    .where(and(inArray(s.works.id, ids), category && category !== 'screen' ? source : or(own, source)));
  return new Set(rows.map((row) => row.id));
}

/** Resolve the same title/year policy without constructing private or visual cards. */
export async function screenWorkSummaries(userId: string, ids: string[], viewerId: string | null = userId): Promise<WorkSummary[]> {
  v.parse(uuidSchema, userId);
  v.parse(v.pipe(v.array(uuidSchema), v.maxLength(PAGE_SIZE)), ids);
  if (!ids.length || !(await getFeatureConfig(viewerId)).features.screen) return [];
  if (viewerId === null) return (await (await import('#lib/social/public.server.js')).publicMedia(ids))
    .map(item => ({id:item.id, kind:item.kind, title:item.title, year:item.year}));
  ids=await visibleTitles(viewerId,ids);
  if(!ids.length)return [];
  const db=getDb();
  const [rows,snapshots,overrides,locks,preferences,userRows,config]=await Promise.all([
    db.select({id:s.media.id,kind:s.media.kind,title:s.media.title,originalTitle:s.media.originalTitle,
      releaseDate:s.media.releaseDate,year:s.media.year}).from(s.media).where(inArray(s.media.id,ids)),
    db.select({id:s.metadataSnapshots.id,mediaId:s.metadataSnapshots.mediaId,title:s.metadataSnapshots.title,originalTitle:s.metadataSnapshots.originalTitle,
      releaseDate:s.metadataSnapshots.releaseDate,provider:s.metadataSnapshots.provider,updatedAt:s.metadataSnapshots.updatedAt})
      .from(s.metadataSnapshots).where(inArray(s.metadataSnapshots.mediaId,ids)),
    db.select({mediaId:s.metadataOverrides.mediaId,title:s.metadataOverrides.title,originalTitle:s.metadataOverrides.originalTitle,
      releaseDate:s.metadataOverrides.releaseDate}).from(s.metadataOverrides).where(inArray(s.metadataOverrides.mediaId,ids)),
    db.select({mediaId:s.metadataLocks.mediaId,field:s.metadataLocks.field}).from(s.metadataLocks).where(inArray(s.metadataLocks.mediaId,ids)),
    db.select({mediaId:s.userMetadataPreferences.mediaId,title:s.userMetadataPreferences.title}).from(s.userMetadataPreferences)
      .where(and(eq(s.userMetadataPreferences.userId,viewerId),inArray(s.userMetadataPreferences.mediaId,ids))),
    db.select({originalTitles:sql<boolean|undefined>`${s.users.settings}->'originalTitles'`}).from(s.users).where(eq(s.users.id,userId)),
    getConfig(),
  ]);
  const bySnapshot=groupBy(snapshots,row=>row.mediaId),byOverride=new Map(overrides.map(row=>[row.mediaId,row])),
    byLock=groupBy(locks,row=>row.mediaId),byPreference=new Map(preferences.map(row=>[row.mediaId,row]));
  return rows.map(row=>{
    const metadata=resolveMetadata({fallback:row,snapshots:bySnapshot.get(row.id),override:byOverride.get(row.id),
      locks:byLock.get(row.id)?.map(lock=>lock.field),user:byPreference.get(row.id),
      policy:config.metadataSource,preferOriginalTitle:userRows[0]?.originalTitles}).values;
    return {id:row.id,kind:row.kind,title:metadata.title??row.title,
      year:metadata.releaseDate?Number(metadata.releaseDate.slice(0,4)):row.year};
  });
}

/** The link of a season that has no place of its own any more: everything of it is shown as part of the whole show. */
export const onlyTogether = (showId: typeof s.episodes.showId | typeof s.seasons.showId | SQL, seasonNumber: typeof s.episodes.seasonNumber | typeof s.seasons.seasonNumber | SQL) => and(
  eq(s.showLinks.partId, showId), eq(s.showLinks.partSeason, seasonNumber), eq(s.showLinks.state, 'linked'), eq(s.showLinks.shown, 'together'),
  sql`not exists(select 1 from filled_seasons own where own.show_id=${s.showLinks.rootId} and own.season_number=${s.showLinks.seasonNumber})`);
/** The show that stands in for this one everywhere, when it is only shown as a season of that. */
export const wholeShow = (id: SQL) => sql<string | null>`(select l.root_id from show_links l where l.part_id=${id} and l.state='linked' and l.shown='together'
  and not exists(select 1 from filled_seasons own where own.show_id=l.root_id and own.season_number=l.season_number)
  -- What isn't in the other show would be nowhere without its own page.
  and not exists(select 1 from seasons rest where rest.show_id=l.part_id and rest.season_number>0 and not exists(
    select 1 from show_links other where other.part_id=l.part_id and other.part_season=rest.season_number and other.state='linked' and other.shown='together')) limit 1)`;
export const standsAlone = (id: SQL) => sql`${wholeShow(id)} is null`;
/** What a season is called that is a title of its own. */
export const partName = (title: string, season: number) => season > 1 ? `${title}, season ${season}` : title;
/** The same cards from the page of a show, whose season they can be under another number and name. */
export async function asPartOf(showId: string, showTitle: string | undefined, views: MediaView[]): Promise<MediaView[]> {
  const away = views.filter(view => (view.kind === 'episode' || view.kind === 'season') && view.showId && view.showId !== showId);
  if (!away.length) return views;
  const links = await getDb().select().from(s.showLinks).where(and(eq(s.showLinks.rootId, showId), eq(s.showLinks.state, 'linked'),
    inArray(s.showLinks.partId, [...new Set(away.map(view => view.showId!))])));
  return views.map(view => {
    const link = links.find(one => one.partId === view.showId && one.partSeason === view.seasonNumber);
    if (!link) return view;
    const name = partName(view.showTitle ?? view.title, link.partSeason);
    return { ...view, seasonNumber: link.seasonNumber, seasonTitle: name, seasonShowId: view.showId, showId, showTitle, ...(view.kind === 'season' ? { title: name } : {}) };
  });
}

type Named = Pick<MediaView, 'id' | 'title'>;
/** The show whose seasons this one has on its page as well, when it is shown that way. Its own progress stays its own. */
async function wholeOf(id: string): Promise<Named | undefined> {
  const [root] = await getDb().execute<{ id: string; title: string }>(sql`select r.id, r.title from show_links l join media r on r.id=l.root_id and not r.catalogue_excluded
    where l.part_id=${id} and l.state='linked' and l.shown='all'
      and not exists(select 1 from filled_seasons own where own.show_id=l.root_id and own.season_number=l.season_number)
      -- A season of its own that isn't in the other show would have no place among them.
      and not exists(select 1 from seasons rest where rest.show_id=l.part_id and rest.season_number>0 and not exists(
        select 1 from show_seasons there where there.show_id=l.root_id and there.media_id=rest.media_id))
    order by l.season_number limit 1`);
  return root && { id: root.id, title: root.title };
}
/** What is on the page of a show with all seasons of the one it belongs to: numbered as they are there, and those that aren't its own by their title. */
async function asWhole(page: Named, root: Named, views: MediaView[]): Promise<MediaView[]> {
  const own = new Set(views.filter(view => view.showId === page.id).map(view => view.id));
  return (await asPartOf(root.id, root.title, views)).map(view => {
    if (view.kind !== 'season' && view.kind !== 'episode' || (view.seasonNumber ?? 0) <= 0) return view;
    const seasonTitle = own.has(view.id) ? undefined : view.seasonTitle ?? partName(root.title, view.seasonNumber!);
    return { ...view, seasonTitle, seasonShowId: own.has(view.id) ? undefined : view.seasonShowId ?? root.id, showId: page.id, showTitle: page.title, ...(view.kind === 'season' ? { title: seasonTitle ?? `Season ${view.seasonNumber}` } : {}) };
  });
}

/** The address of a picture that lies on somebody's own server. */
const serverPicture = /^\/api\/v1\/artwork\/[0-9a-f]{8}-[0-9a-f-]{27}\//;

export async function mediaViews(
  userId: string,
  rawOptions: {
    ids?: string[];
    query?: string;
    limit?: number;
    kind?: string;
    availableFirst?: boolean;
    /** What they have something with counts as much as what can be played, so a limit cuts neither. */
    yoursFirst?: boolean;
    editionName?: string;
    airedProgress?: boolean;
    progressPresentation?: ProgressPresentation;
    /** Their pictures as they are without what anyone picked. What they belong to keeps its own. */
    automaticArtwork?: boolean;
    /** Every title as itself, also one that is only shown as a season of another. */
    exact?: boolean;
  } = {},
  viewerId: string | null = userId
): Promise<MediaView[]> {
  v.parse(uuidSchema, userId);
  const options = v.parse(viewOptionsSchema, rawOptions);
  if (options.ids?.length === 0) return [];
  if(!(await getFeatureConfig(viewerId)).features.screen)return [];
  if(viewerId===null)return (await (await import('#lib/social/public.server.js')).publicMedia(options.ids)).filter(item=>!options.kind||item.kind===options.kind).slice(0,options.limit??150);
  const db = getDb();
  const search = options.query ? searchSql(options.query,
    [searchDocument(sql`${s.media.title}`, sql`${s.media.originalTitle}`)],
    [sql`${s.media.title}`, sql`${s.media.originalTitle}`]) : null;
  function searchMatches(fallback: boolean) {
    if (!search || !options.query) return undefined;
    const match = (title: ReturnType<typeof sql>, original = sql`null`) => {
      const criterion = searchSql(options.query!, [searchDocument(title, original)], [title, original]);
      return fallback ? criterion.fallback : criterion.matches;
    };
    // Each branch uses its own GIN index, which an `or` over the title itself and the three lookups never did:
    // that read every title. Private title choices remain viewer-scoped.
    return sql`${s.media.id} in (
      select found.id from media found where ${match(sql`found.title`, sql`found.original_title`)}
      union all select ms.media_id from metadata_snapshots ms where ${match(sql`ms.title`, sql`ms.original_title`)}
      union all select mo.media_id from metadata_overrides mo where ${match(sql`mo.title`, sql`mo.original_title`)}
      union all select mp.media_id from user_metadata_preferences mp where mp.user_id=${viewerId} and ${match(sql`mp.title`)})`;
  }
  const limit = await homeLimit(viewerId, sql`${s.media.id}`);
  const readRows = (fallback = false) => db
    .select({ ...getTableColumns(s.media), whole: options.exact ? sql<string | null>`null` : wholeShow(sql`${s.media.id}`) })
    .from(s.media)
    .where(
      and(
        eq(s.media.catalogueExcluded, false),
        options.ids ? inArray(s.media.id, options.ids) : undefined,
        options.kind
          ? eq(s.media.kind, options.kind)
          : options.ids
            ? undefined
            : inArray(s.media.kind, ['movie', 'show', 'collection']),
        searchMatches(fallback),
        limit
      )
    )
    .orderBy(
      ...(options.yoursFirst ? [desc(sql`(${hasPermittedMediaSource(viewerId)} or exists(select 1 from tracking_state mine where mine.user_id=${viewerId} and mine.media_id=${s.media.id}))`)] : options.availableFirst ? [desc(hasPermittedMediaSource(viewerId))] : []),
      ...(search && options.query ? [desc(sql`greatest(${search.rank},
        coalesce((select max(${searchSql(options.query, [searchDocument(sql`ms.title`, sql`ms.original_title`)], [sql`ms.title`, sql`ms.original_title`]).rank}) from metadata_snapshots ms where ms.media_id=${s.media.id} and (ms.title,ms.original_title) is distinct from (${s.media.title},${s.media.originalTitle})),0),
        coalesce((select max(${searchSql(options.query, [searchDocument(sql`mo.title`, sql`mo.original_title`)], [sql`mo.title`, sql`mo.original_title`]).rank}) from metadata_overrides mo where mo.media_id=${s.media.id}),0),
        coalesce((select max(${searchSql(options.query, [searchDocument(sql`mp.title`)], [sql`mp.title`]).rank}) from user_metadata_preferences mp where mp.media_id=${s.media.id} and mp.user_id=${viewerId}),0))`)] : [desc(s.media.updatedAt)]),
      asc(s.media.id)
    )
    .limit(options.limit ?? 150);
  let rows = await readRows();
  if (!rows.length && search) rows = await readRows(true);
  if (!rows.length) return [];
  const wholes = [...new Set(rows.flatMap(({ whole }) => whole ?? []))];
  if (wholes.length && options.kind !== 'season' && options.kind !== 'episode') {
    const found = await db.select().from(s.media).where(and(inArray(s.media.id, wholes), eq(s.media.catalogueExcluded, false), limit));
    const byId = new Map(found.map(row => [row.id, { ...row, whole: null }]));
    rows = [...new Map(rows.map(row => { const one = (row.whole ? byId.get(row.whole) : undefined) ?? row; return [one.id, one]; })).values()];
  }
  const ids = rows.map((row) => row.id);
  const resumeContext = options.progressPresentation === 'next' || options.progressPresentation === 'paused';
  const configRead = resumeContext && rows.some(row => row.kind === 'show' || row.kind === 'season') ? getConfig() : undefined;
  const [progressContext, progressGroups] = options.progressPresentation && options.progressPresentation !== 'continue' ? await Promise.all([
    progressEpisodes(userId, rows, options.progressPresentation, configRead),
    progressCollections(rows, options.progressPresentation),
  ]) : [[], []];
  const progressById = new Map(progressContext.map(entry => [entry.rootId, entry]));
  const collectionById = new Map(progressGroups.map(entry => [entry.rootId, entry.collectionId]));
  const queued = new Set(
    (
      await db
        .select({ id: s.upNext.mediaId })
        .from(s.upNext)
        .where(and(eq(s.upNext.userId, userId), inArray(s.upNext.mediaId, ids)))
    ).map((row) => row.id)
  );
  const descendants = await collectionDescendants(
    rows.filter((row) => row.kind === 'collection').map((row) => row.id)
  );
  const boundaries = new Map(
    (
      await db
        .select({
          id: s.media.id,
          startedAt: rewatchBoundary(userId, sql`${s.media.id}`),
        })
        .from(s.media)
        .where(inArray(s.media.id, ids))
    ).map((row) => [row.id, row.startedAt])
  );
  const hierarchyIds = [...new Set([...ids, ...descendants.map((row) => row.mediaId)])];
  // Collection availability includes descendant episodes; progress is resolved by the sequence reader.
  const episodeParents = descendants
    .filter((row) => row.kind === 'show' || row.kind === 'season')
    .map((row) => row.mediaId);
  const episodeRows = await db
    .select({ ...getTableColumns(s.episodes), homeId: s.episodes.showId, partSeason: s.showLinks.partSeason,
      showId: sql<string>`coalesce(${s.showLinks.rootId},${s.episodes.showId})`,
      seasonNumber: sql<number>`coalesce(${s.showLinks.seasonNumber},${s.episodes.seasonNumber})` })
    .from(s.episodes)
    .innerJoin(s.media, and(eq(s.media.id, s.episodes.mediaId), eq(s.media.catalogueExcluded, false)))
    .leftJoin(s.showLinks, onlyTogether(s.episodes.showId, s.episodes.seasonNumber))
    .where(inArray(s.episodes.mediaId, hierarchyIds));
  const memberRows = episodeParents.length ? await db
    .select({ mediaId: s.showEpisodes.mediaId, showId: s.showEpisodes.showId, seasonId: s.showEpisodes.seasonId })
    .from(s.showEpisodes)
    .innerJoin(s.media, and(eq(s.media.id, s.showEpisodes.mediaId), eq(s.media.catalogueExcluded, false)))
    .where(or(inArray(s.showEpisodes.showId, episodeParents), inArray(s.showEpisodes.seasonId, episodeParents))) : [];
  const seasonRows = await db.select({ ...getTableColumns(s.seasons), homeId: s.seasons.showId, partSeason: s.showLinks.partSeason,
      showId: sql<string>`coalesce(${s.showLinks.rootId},${s.seasons.showId})`,
      seasonNumber: sql<number>`coalesce(${s.showLinks.seasonNumber},${s.seasons.seasonNumber})` })
    .from(s.seasons).leftJoin(s.showLinks, onlyTogether(s.seasons.showId, s.seasons.seasonNumber)).where(inArray(s.seasons.mediaId, ids));
  const seasonById = new Map(seasonRows.map((season) => [season.mediaId, season]));
  const scopeIds = [...new Set([...hierarchyIds, ...memberRows.map((row) => row.mediaId)])];
  const artworkIds = [
    ...new Set([
      ...ids,
      ...episodeRows.flatMap((episode) => [
        episode.showId, episode.homeId,
        ...(episode.seasonId ? [episode.seasonId] : []),
      ]),
      ...seasonRows.flatMap((season) => [season.showId, season.homeId]),
      ...progressContext.flatMap(entry => [entry.seasonId, entry.episodeId].filter((id): id is string => !!id)),
      ...collectionById.values(),
    ]),
  ];
  const { raw: _rawSnapshot, ...snapshotColumns } = getTableColumns(s.metadataSnapshots);
  const [
    states,
    scores,
    available,
    snapshots,
    overrides,
    locks,
    preferences,
    userRows,
    config,
    artworkRows,
    tmdbIdentities,
    artworkMedia,
    topics,
  ] = await Promise.all([
    db
      .select({
        ...getTableColumns(s.trackingState),
        watched: rewatchFields(userId, sql`${s.trackingState.mediaId}`).watched,
        positionSeconds: rewatchFields(userId, sql`${s.trackingState.mediaId}`).progress,
      })
      .from(s.trackingState)
      .where(and(eq(s.trackingState.userId, userId), inArray(s.trackingState.mediaId, artworkIds))),
    db
      .select()
      .from(s.ratings)
      .where(and(eq(s.ratings.userId, userId), inArray(s.ratings.mediaId, ids))),
    cardAvailability(viewerId, scopeIds).then((rows) => Array.from(rows)),
    db
      .select({
        ...snapshotColumns,
        artwork: sql<ArtworkImages | null>`${s.metadataSnapshots.raw}->'artwork'`,
      })
      .from(s.metadataSnapshots)
      .where(inArray(s.metadataSnapshots.mediaId, artworkIds)),
    db.select().from(s.metadataOverrides).where(inArray(s.metadataOverrides.mediaId, artworkIds)),
    db.select().from(s.metadataLocks).where(inArray(s.metadataLocks.mediaId, artworkIds)),
    db
      .select()
      .from(s.userMetadataPreferences)
      .where(
        and(
          eq(s.userMetadataPreferences.userId, viewerId),
          inArray(s.userMetadataPreferences.mediaId, artworkIds)
        )
      ),
    db.select({ settings: s.users.settings }).from(s.users).where(eq(s.users.id, userId)),
    configRead ?? getConfig(),
    db
      .select({
        mediaId: s.providerItems.mediaId,
        instanceId: s.providerItems.instanceId,
        externalId: s.providerItems.externalId,
        artwork: sql<ArtworkImages | null>`${s.providerItems.snapshot}->'artwork'`,
        ...(options.editionName===undefined?{}:{snapshot:s.providerItems.snapshot,edition:s.availability.edition,durationSeconds:s.availability.durationSeconds,updatedAt:s.providerItems.lastSeenAt}),
      })
      .from(s.providerItems)
      .innerJoin(s.availability, eq(s.availability.providerItemId, s.providerItems.id))
      .innerJoin(s.providerConnections, eq(s.providerConnections.id, s.availability.connectionId))
      .innerJoin(s.providerInstances, eq(s.providerInstances.id, s.providerItems.instanceId))
      .where(and(inArray(s.providerItems.mediaId, artworkIds), permittedAvailability(viewerId)))
      .orderBy(desc(s.providerItems.lastSeenAt), asc(s.providerItems.id),...(options.editionName===undefined?[]:[desc(s.availability.bitrate),asc(s.availability.sourceId)])),
    db
      .select({ mediaId: s.externalIds.mediaId, externalId: s.externalIds.externalId })
      .from(s.externalIds)
      .where(
        and(
          eq(s.externalIds.provider, 'tmdb'),
          inArray(s.externalIds.mediaId, [
            ...ids,
            ...episodeRows.flatMap((episode) => [episode.showId, episode.homeId]),
            ...seasonRows.flatMap((season) => [season.showId, season.homeId]),
          ])
        )
      ),
    db.select().from(s.media).where(inArray(s.media.id, artworkIds)),
    topicsFor(rows.filter(row => row.kind === 'movie' || row.kind === 'show').map(row => row.id), 'screen'),
  ]);
  const tmdbIds = new Map(tmdbIdentities.map((identity) => [identity.mediaId, identity.externalId]));
  const settings = userRows[0]?.settings ?? {};
  const stateById = new Map(states.map((row) => [row.mediaId, row]));
  const ratingById = new Map(scores.map((row) => [row.mediaId, row.value]));
  const snapshotById = groupBy(snapshots, (row) => row.mediaId);
  const untouched = (id: string) => !!options.automaticArtwork && ids.includes(id);
  const overrideById = new Map(overrides.map((row) => [row.mediaId, untouched(row.mediaId) ? { ...row, artwork: {}, posterPath: null, backdropPath: null } : row]));
  const lockById = groupBy(locks, (row) => row.mediaId);
  const preferenceById = new Map(preferences.map((row) => [row.mediaId, untouched(row.mediaId) ? { ...row, posterPath: null, backdropPath: null } : row]));
  const availableById = groupBy(available, (row) => row.mediaId);
  const episodeById = new Map(episodeRows.map((row) => [row.mediaId, row]));
  const episodesByShow = groupBy(memberRows, (row) => row.showId);
  const episodesBySeason = groupBy(
    memberRows.filter((row) => row.seasonId),
    (row) => row.seasonId!
  );
  const descendantsByRoot = groupBy(descendants, (row) => row.rootId);
  const artworkById = new Map<string, ArtworkImages>();
  const editionById = new Map<string,(typeof artworkRows)[number]>();
  const editionTitles=options.editionName===undefined?undefined:new Map(rows.map(row=>[row.id,row.title]));
  if(options.editionName!==undefined)for(const row of artworkRows){
    const title=row.mediaId?editionTitles?.get(row.mediaId):undefined;
    if(title&&namedEdition(row.edition,title).value===options.editionName&&!editionById.has(row.mediaId))editionById.set(row.mediaId,row);
  }
  for (const row of artworkRows) {
    if(row.mediaId&&editionTitles?.has(row.mediaId)&&row!==editionById.get(row.mediaId))continue;
    if (row.mediaId && row.artwork)
      artworkById.set(row.mediaId, {
        ...row.artwork,
        ...artworkById.get(row.mediaId),
      });
  }
  // A server's own pictures only open for whoever has the title there. Everyone else gets the catalogue's.
  const ownPictures = groupBy(artworkRows, (row) => row.mediaId);
  const opens = (id: string, url: string | null | undefined) => !url || !serverPicture.test(url) ||
    (ownPictures.get(id) ?? []).some((row) => url.startsWith(`/api/v1/artwork/${row.instanceId}/${encodeURIComponent(row.externalId)}/`));
  const readable = <T extends { posterPath?: string | null; backdropPath?: string | null }>(id: string, from: T): T =>
    opens(id, from.posterPath) && opens(id, from.backdropPath) ? from : { ...from,
      posterPath: opens(id, from.posterPath) ? from.posterPath : null,
      backdropPath: opens(id, from.backdropPath) ? from.backdropPath : null };
  const artworkPreference = sourcePreference(config.metadataSource,'artwork');
  const metadataById = new Map(artworkMedia.map((row) => [row.id, resolveArtworkMetadata(row)]));
  function resolveArtworkMetadata(row: typeof s.media.$inferSelect) {
    const edition=editionById.get(row.id);
    if(options.editionName!==undefined&&ids.includes(row.id)&&!edition)throw new AppError(404,'This edition is no longer available.');
    const snapshots = edition?[
        {...editionSnapshot(edition.snapshot??{},edition.durationSeconds),provider:'jellyfin',updatedAt:edition.updatedAt!,region:settings.region},
        ...(snapshotById.get(row.id)??[]).filter(snapshot=>snapshot.provider!=='jellyfin'),
      ]:(snapshotById.get(row.id) ?? []).map(snapshot => readable(row.id, snapshot));
    const override = overrideById.get(row.id), preference = preferenceById.get(row.id);
    const art = artworkById.get(row.id);
    const artworkSnapshot = {provider:'jellyfin',updatedAt:edition?.updatedAt ?? row.updatedAt,
      posterPath:art?.primary,backdropPath:art?.backdrop};
    return resolveMetadata({
      fallback: readable(row.id, row),
      snapshots: Array.isArray(artworkPreference) && (art?.primary || art?.backdrop)
        ? [...snapshots,artworkSnapshot] : snapshots,
      override: override && readable(row.id, override),
      locks: lockById.get(row.id)?.map((lock) => lock.field),
      user: preference && readable(row.id, preference),
      policy: config.metadataSource,
      preferOriginalTitle: settings.originalTitles,
      region: settings.region,
    }).values;
  }
  const artworkProviderOrder = sourceOrder(config.metadataSource,'artwork');
  function artworkFor(id: string, kind: s.MediaKind) {
    const tmdbImages: ArtworkImages = {};
    for (const snapshot of (snapshotById.get(id) ?? [])
      .filter((snapshot) => snapshot.provider === 'tmdb')
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())) {
      for (const key of artworkKeys) {
        if (tmdbImages[key]) continue;
        const image = tmdbArtworkUrl(snapshot.artwork?.[key], config.cacheTmdbArtwork, key === 'logo');
        if (image) tmdbImages[key] = image;
      }
    }
    const local = artworkById.get(id);
    const shared=Object.fromEntries(Object.entries(overrideById.get(id)?.artwork ?? {}).filter(([,url]) => opens(id, url)));
    const images = artworkPreference === 'tmdb-only' ? tmdbImages
      : artworkProviderOrder.indexOf('tmdb') < artworkProviderOrder.indexOf('jellyfin') ? { ...local, ...tmdbImages }
      : { ...tmdbImages, ...local };
    const values = metadataById.get(id);
    Object.assign(images,shared);
    images.primary = tmdbArtworkUrl(values?.posterPath, config.cacheTmdbArtwork) || images.primary;
    const backdrop = tmdbArtworkUrl(values?.backdropPath, config.cacheTmdbArtwork);
    images.backdrop = options.progressPresentation ? images.backdrop || backdrop || undefined : backdrop || images.backdrop;
    if (kind === 'episode') images.thumb ||= images.primary || images.screenshot || images.backdrop;
    return images;
  }
  const views = rows.map((row): MediaView => {
    const state = stateById.get(row.id);
    const metadata = metadataById.get(row.id)!;
    const episode = episodeById.get(row.id);
    const availableIds = new Set([row.id]);
    const includeEpisodes = (parentId: string) => {
      for (const child of [
        ...(episodesByShow.get(parentId) ?? []),
        ...(episodesBySeason.get(parentId) ?? []),
      ]) {
        availableIds.add(child.mediaId);
      }
    };
    includeEpisodes(row.id);
    for (const child of descendantsByRoot.get(row.id) ?? []) {
      availableIds.add(child.mediaId);
      includeEpisodes(child.mediaId);
    }
    const sources = new Set<string>();
    let hasPendingStream = false;
    let canTryPlayback = false;
    for (const id of availableIds) {
      for (const source of availableById.get(id) ?? []) {
        sources.add(source.name);
        hasPendingStream ||= source.playbackState === 'pending';
        canTryPlayback ||= source.playbackState === 'ready' || source.playbackState === 'unknown';
      }
    }
    const progress = state?.positionSeconds ?? 0;
    const duration = state?.durationSeconds ?? 0;
    const watched = state?.watched ?? false;
    const placed = episode ?? seasonById.get(row.id), parentId = placed?.showId, homeId = placed?.homeId;
    const matched = tmdbIds.has(row.id) || (homeId && tmdbIds.has(homeId));
    const fallback = (type: string) =>
      matched ? `/api/v1/artwork/fallback/${row.id}/${type}` : undefined;
    const artwork: ArtworkImages = {};
    const artworkSources: NonNullable<MediaView['artworkSources']> = {};
    const lineage = [...new Set([row.id, episode?.seasonId, homeId, parentId])].filter((id): id is string => Boolean(id));
    for (const id of lineage) {
      const level = id === row.id ? row.kind : id === episode?.seasonId ? 'season' : 'show';
      const inherited = artworkFor(id, level);
      if (level === 'episode' || level === 'season' || level === 'show')
        artworkSources[level] = { ...inherited, ...artworkSources[level] };
      for (const key of artworkKeys) artwork[key] ||= inherited[key];
    }
    const progressEpisode = progressById.get(row.id);
    if (progressEpisode?.seasonId && !artworkSources.season) artworkSources.season = artworkFor(progressEpisode.seasonId, 'season');
    if (progressEpisode?.episodeId && !artworkSources.episode) artworkSources.episode = artworkFor(progressEpisode.episodeId, 'episode');
    artwork.primary ||= fallback('primary');
    artwork.backdrop ||= fallback('backdrop');
    artwork.logo ||= fallback('logo');
    if (row.kind === 'episode')
      artwork.thumb ||= artwork.backdrop || artwork.primary || fallback('thumb');
    const showTitle = parentId ? metadataById.get(parentId)?.title ?? undefined : undefined;
    const partTitle = homeId && homeId !== parentId ? metadataById.get(homeId)?.title : undefined;
    const seasonTitle = partTitle ? partName(partTitle, placed?.partSeason ?? 1) : undefined;
    const title = (row.kind === 'season' ? seasonTitle : undefined) ?? metadata.title ?? row.title;
    const year = metadata.releaseDate ? Number(metadata.releaseDate.slice(0, 4)) : row.year;
    let caption: Pick<MediaView, 'captionTitle' | 'captionTitleHref' | 'captionSubtitle' | 'captionSubtitleHref'> = {};
    if (options.progressPresentation === 'continue' && episode && showTitle) {
      caption = {
        captionTitle: showTitle,
        captionTitleHref: `/media/${episode.showId}`,
        captionSubtitle: title,
        captionSubtitleHref: `/media/${row.id}`,
      };
    } else if (options.progressPresentation === 'next') {
      const seasonId = episode?.seasonId ?? seasonById.get(row.id)?.mediaId ?? progressEpisode?.seasonId;
      const seasonNumber = episode?.seasonNumber ?? seasonById.get(row.id)?.seasonNumber ?? progressEpisode?.seasonNumber;
      const seasonName = seasonTitle ?? ((seasonId ? metadataById.get(seasonId)?.title?.trim() : undefined) || (seasonNumber != null ? `Season ${seasonNumber}` : undefined));
      caption = {
        captionTitle: showTitle,
        captionTitleHref: showTitle && parentId ? `/media/${parentId}` : undefined,
        captionSubtitle: seasonName ?? (year ? String(year) : undefined),
        captionSubtitleHref: seasonName && seasonId ? `/media/${seasonId}` : undefined,
      };
    } else if (options.progressPresentation === 'paused' || options.progressPresentation === 'saved') {
      const relatedId = options.progressPresentation === 'paused' ? progressEpisode?.episodeId : collectionById.get(row.id);
      const subtitle = relatedId ? metadataById.get(relatedId)?.title?.trim() : undefined;
      caption = { captionSubtitle: subtitle || (year ? String(year) : undefined), captionSubtitleHref: subtitle ? `/media/${relatedId}` : undefined };
    }
    return {
      id: row.id,
      tmdbId: tmdbIds.get(row.id),
      kind: row.kind,
      title,
      ...caption,
      originalTitle: metadata.originalTitle,
      overview: metadata.overview,
      poster: tmdbArtworkUrl(metadata.posterPath, config.cacheTmdbArtwork) || artwork.primary,
      backdrop: tmdbArtworkUrl(metadata.backdropPath, config.cacheTmdbArtwork) || artwork.backdrop,
      logo: artwork.logo,
      artwork: Object.values(artwork).some(Boolean) ? artwork : undefined,
      artworkSources: Object.keys(artworkSources).length ? artworkSources : undefined,
      year,
      releaseDate: metadata.releaseDate,
      runtimeMinutes: metadata.runtimeMinutes,
      genres: metadata.genres ?? [],
      topics: topics.get(row.id)?.names,
      certification: metadata.certificate,
      category: 'screen',
      canOpen: canTryPlayback,
      ...(hasPendingStream && !canTryPlayback ? { playbackPending: true } : {}),
      status: state?.paused ? 'paused' : lifecycle({
        completed: watched,
        dropped: state?.dropped ?? false,
        planned: state?.watchlist ?? false,
        progress: { unit: 'seconds', value: progress },
      }),
      trackingProgress: {
        unit: 'seconds',
        value: progress,
        ...(duration > 0 ? { total: duration } : {}),
      },
      available: sources.size > 0,
      availableSources: [...sources],
      progress,
      duration,
      watched,
      playCount: state?.playCount ?? 0,
      queued: queued.has(row.id),
      watchlist: state?.watchlist ?? false,
      favourite: state?.favourite ?? false,
      collected: state?.collected ?? false,
      dropped: state?.dropped ?? false,
      trackingParents: [episode?.seasonId, parentId]
        .filter((id): id is string => Boolean(id))
        .flatMap((id) => {
          const parent = artworkMedia.find((media) => media.id === id);
          return parent
            ? [
                {
                  id,
                  kind: parent.kind,
                  title: String(metadataById.get(id)?.title ?? parent.title),
                  dropped: stateById.get(id)?.dropped ?? false,
                },
              ]
            : [];
        }),
      rewatchStartedAt: boundaries.get(row.id)
        ? new Date(boundaries.get(row.id)!).toISOString()
        : null,
      rating: ratingById.get(row.id) ?? null,
      completedEpisodes: state?.completedEpisodes ?? 0,
      totalEpisodes: state?.totalEpisodes ?? 0,
      seasonNumber: episode?.seasonNumber ?? seasonById.get(row.id)?.seasonNumber,
      seasonId: episode?.seasonId ?? undefined,
      episodeNumber: episode?.episodeNumber,
      showId: parentId,
      showTitle,
      seasonTitle,
    };
  });
  const collectionViews = views.filter(item => item.kind==='collection');
  const summaries = await sequenceSummaries(userId,collectionViews.map(item => ({kind:'collection',id:item.id})));
  for (const item of collectionViews) {
    const summary = summaries.get(`collection:${item.id}`)!;
    item.completedEpisodes = summary.completed;
    item.totalEpisodes = summary.total;
    item.watched = summary.watched;
    item.duration = summary.duration;
    item.progress = summary.progress;
    item.trackingProgress = { unit: 'seconds', value: item.progress, total: item.duration };
    item.status = item.dropped
      ? 'dropped'
      : item.watched
        ? 'completed'
        : item.rewatchStartedAt || item.progress > 0
          ? 'in-progress'
          : null;
  }
  const episodeGroups = views.filter(item => (options.airedProgress || item.rewatchStartedAt) &&
    (item.kind === 'show' || item.kind === 'season'));
  if (episodeGroups.length) {
    const effective = rewatchFields(userId, sql`e.media_id`, sql`child`);
    const counts = await db.execute<{ id: string; total: number; completed: number }>(sql`
      with parents(id,kind,rewatching) as (values ${sql.join(episodeGroups.map(item =>
        sql`(${item.id}::uuid,${item.kind}::text,${!!item.rewatchStartedAt}::boolean)`), sql`, `)})
      select parent.id, count(*)::int total,
        count(*) filter(where case when parent.rewatching then ${effective.watched} else child.watched end)::int completed
      from parents parent join lateral (
        select media_id from show_episodes where parent.kind='show' and show_id=parent.id and not is_special
        union all
        select media_id from episodes where parent.kind='season' and season_id=parent.id and not is_special
      ) e on true
      left join tracking_state child on child.media_id=e.media_id and child.user_id=${userId}
      where ${episodeHasAired(sql`e.media_id`, config.metadataSource)} group by parent.id`);
    const countById = new Map(counts.map(row => [row.id, row]));
    for (const item of episodeGroups) {
      const count = countById.get(item.id);
      const completed = count?.completed ?? 0, total = count?.total ?? 0;
      item.completedEpisodes = completed;
      item.totalEpisodes = total;
      item.trackingProgress = { unit: 'episodes', value: completed, total };
      if (item.rewatchStartedAt) {
        item.watched = total > 0 && completed === total;
        item.progress = completed;
        item.duration = total;
        if (item.status !== 'paused') item.status = item.dropped ? 'dropped' : item.watched ? 'completed' : 'in-progress';
      }
    }
  }
  if(viewerId!==userId){
    const visibility=await (await import('#lib/social/privacy.server.js')).profileVisibility(userId,viewerId);
    for(const item of views){item.queued=false;
      if(!visibility.collection){item.watchlist=false;item.collected=false;}
      if(!visibility.favourites)item.favourite=false;if(!visibility.ratings)item.rating=null;
      if(!visibility.activity){item.watched=false;item.playCount=0;item.dropped=false;item.completedEpisodes=0;item.rewatchStartedAt=null;}
      if(!visibility.activity || !visibility.progress)item.totalEpisodes=undefined;
      if(!visibility.progress){item.progress=0;item.duration=0;item.status=null;item.trackingProgress=undefined;item.trackingParents=[];}
    }
  }
  return options.query ? rankSearch(views, options.query).sort((a, b) => Number(b.available) - Number(a.available)) : views;
}

/** by hand: as many as one read takes. Each batch asks the same questions again, so a show with thousands of episodes takes few large ones. */
const LIST_BATCH = 500;
/** Explicit membership remains complete; each ordered hydration batch stays bounded. */
export async function mediaViewsForIds(userId: string, ids: string[], viewerId = userId, airedProgress = false, progressPresentation?: ProgressPresentation, exact = false): Promise<MediaView[]> {
  const unique = [...new Set(ids)], cards = new Map<string,MediaView>();
  for (let offset=0;offset<unique.length;offset+=LIST_BATCH)
    for (const card of await mediaViews(userId,{ids:unique.slice(offset,offset+LIST_BATCH),limit:LIST_BATCH,airedProgress,progressPresentation,exact},viewerId))
      cards.set(card.id,card);
  // One that is only shown as a season of another show came back as that show.
  const away = unique.filter(id => !cards.has(id)), wholes = new Map(away.length ? (await getDb().select({ id: s.shows.mediaId, whole: wholeShow(sql`${s.shows.mediaId}`) })
    .from(s.shows).where(inArray(s.shows.mediaId, away))).map(({ id, whole }) => [id, whole]) : []);
  return [...new Set(unique.map(id => wholes.get(id) ?? id))].flatMap(id => cards.has(id) ? [cards.get(id)!] : []);
}

export function applySequenceEntry(
  item: MediaView,
  entry: SequenceEntry,
  source: SequenceSource
): MediaView {
  return {
    ...item,
    entryId: entry.entryId,
    sequence: { ...source, entryId: entry.entryId },
    watched: entry.watched,
    dropped: entry.dropped,
    status: entry.dropped
      ? 'dropped'
      : entry.watched
        ? 'completed'
        : entry.progress > 0 || entry.startedAt
          ? 'in-progress'
          : null,
    progress: entry.progress,
    duration: entry.duration,
    rewatchStartedAt: entry.startedAt,
    trackingProgress: { unit: 'seconds', value: entry.progress, total: entry.duration },
  };
}
export async function sequenceNextView(
  userId: string,
  source: SequenceSource,
  afterEntryId?: string,
  fromEntryId?: string
) {
  let next: SequenceEntry | null | undefined;
  if (!afterEntryId && !fromEntryId) {
    // A selected next card needs one entry, not the full expanded sequence.
    next = (await nextSequenceEntries(userId, [source])).get(`${source.kind}:${source.id}`);
  } else {
    const entries = await sequenceEntries(userId, source);
    const first = fromEntryId
      ? entries.findIndex(
          (entry) => entry.entryId === fromEntryId || entry.entryId.startsWith(fromEntryId + '/')
        )
      : 0;
    if (first < 0) throw new AppError(409, 'The sequence changed. Open it again to continue.');
    const selected = fromEntryId
      ? entries.filter(
          (entry) => entry.entryId === fromEntryId || entry.entryId.startsWith(fromEntryId + '/')
        )
      : [];
    next =
      fromEntryId && !afterEntryId
        ? entries[first].entryId === fromEntryId
          ? entries[first]
          : (nextSequenceEntry(selected) ?? selected[0])
        : nextSequenceEntry(entries, afterEntryId);
  }
  if (!next) return null;
  const [item] = await mediaViews(userId, { ids: [next.mediaId] });
  return item ? applySequenceEntry(item, next, source) : null;
}

export async function nextPlayable(userId: string, item: MediaView): Promise<MediaView | null> {
  if (item.playbackPending) return null;
  if (item.kind === 'movie' || item.kind === 'episode') return item.available ? item : null;
  if (item.kind === 'collection')
    return sequenceNextView(userId, { kind: 'collection', id: item.id });
  const {metadataSource} = await getConfig();
  const from = item.kind === 'season' ? s.episodes : s.showEpisodes, id = from.mediaId;
  const state = rewatchFields(userId, sql`${id}`);
  const [candidate] = await getDb()
    .select({ id })
    .from(from)
    .leftJoin(
      s.trackingState,
      and(eq(s.trackingState.mediaId, id), eq(s.trackingState.userId, userId))
    )
    .where(
      and(
        eq(item.kind === 'season' ? from.seasonId : from.showId, item.id),
        eq(from.isSpecial, false),
        sql`${from.seasonNumber}>0`,
        episodeHasAired(sql`${id}`, metadataSource),
        sql`exists (select 1 from availability a join provider_connections c on c.id = a.connection_id join provider_instances p on p.id = c.instance_id where a.media_id = ${id} and a.user_id = ${userId} and c.user_id = ${userId} and a.state = 'available' and c.status = 'connected' and p.enabled and (a.source->>'coastPlaybackState') is distinct from 'pending')`,
        await homeLimit(userId, sql`${id}`)
      )
    )
    .orderBy(
      sql`case when not (${state.watched}) and (${state.progress}) > 0 then 0 when not (${state.watched}) then 1 else 2 end`,
      asc(from.seasonNumber), asc(from.episodeNumber), asc(id)
    )
    .limit(1);
  if (!candidate) return null;
  const found = await mediaViews(userId, { ids: [candidate.id] });
  return (item.kind === 'show' ? await asPartOf(item.id, item.title, found) : found)[0] ?? null;
}

/** Who was saved with a title, from the first of these that has anyone. `made`: its first network and its first studio. */
export async function savedCast(ids: string[]): Promise<{ cast: CastMember[]; credits: NonNullable<CatalogueFacts['credits']>; made?: Partial<Record<MakerKind, string | null>> }> {
  const [saved] = await getDb()
    .select({
      cast: sql<CastMember[] | null>`${s.metadataSnapshots.raw}->'cast'`,
      credits: sql<CatalogueFacts['credits'] | null>`${s.metadataSnapshots.raw}->'facts'->'credits'`,
      networks: sql<string | null>`${s.metadataSnapshots.raw}->'facts'->'networks'->0->>'name'`,
      studios: sql<string | null>`${s.metadataSnapshots.raw}->'facts'->'studios'->0->>'name'`,
    })
    .from(s.metadataSnapshots)
    .where(
      and(
        inArray(s.metadataSnapshots.mediaId, ids),
        eq(s.metadataSnapshots.provider, 'tmdb'),
        sql`jsonb_array_length(coalesce(${s.metadataSnapshots.raw}->'cast','[]'::jsonb)) > 0`
      )
    )
    .orderBy(
      sql`case when ${s.metadataSnapshots.mediaId} = ${ids[0]} then 0 else 1 end`,
      desc(s.metadataSnapshots.updatedAt)
    )
    .limit(1);
  return { cast: saved?.cast ?? [], credits: saved?.credits ?? [], made: { networks: saved?.networks, studios: saved?.studios } };
}

/** Every episode of a show in the order they are watched, the specials after all of them. */
export async function showEpisodes(userId: string, showId: string): Promise<{ episodes: MediaView[] }> {
  v.parse(uuidSchema, showId);
  const [show] = await mediaViews(userId, { ids: [showId] });
  if (show?.kind !== 'show') throw new AppError(404, 'This title was not found.');
  const all = s.showEpisodes, root = await wholeOf(show.id), rows = await getDb()
    .select({ id: all.mediaId })
    .from(all)
    .innerJoin(s.media, and(eq(s.media.id, all.mediaId), eq(s.media.catalogueExcluded, false)))
    .where(root ? or(and(eq(all.showId, root.id), eq(all.isSpecial, false), sql`${all.seasonNumber}>0`), and(eq(all.showId, show.id), or(eq(all.isSpecial, true), sql`${all.seasonNumber}<=0`))) : eq(all.showId, show.id))
    .orderBy(sql`(${all.isSpecial} or ${all.seasonNumber}<=0)`, asc(all.seasonNumber), asc(all.episodeNumber), asc(all.mediaId));
  const found = await mediaViewsForIds(userId, rows.map(({ id }) => id)), episodes = root ? await asWhole(show, root, found) : await asPartOf(show.id, show.title, found);
  // The pictures of the show and its seasons would come along with every single one of them.
  return { episodes: episodes.map((one) => (one.backdrop && one.artworkSources ? { ...one, artworkSources: { episode: one.artworkSources.episode } } : one)) };
}

export async function detailsData(userId: string, id: string, includeChildren = true) {
  v.parse(uuidSchema, id);
  const [item] = await mediaViews(userId, { ids: [id], airedProgress: true });
  if (!item) throw new AppError(404, 'This title was not found.');
  // One that is only shown as a season of another show answers with that show.
  id = item.id;
  const db = getDb();
  const contextId = item.showId ?? id, root = item.kind === 'show' ? await wholeOf(id) : undefined;
  const [episodeIds, seasonRows, relationships, availability, history, ids] = await Promise.all([
    includeChildren ? db
      .select(getTableColumns(s.episodes))
      .from(s.episodes)
      .innerJoin(s.media, and(eq(s.media.id, s.episodes.mediaId), eq(s.media.catalogueExcluded, false)))
      .where(item.kind === 'season' ? eq(s.episodes.seasonId, id) : sql`false`)
      .orderBy(asc(s.episodes.seasonNumber), asc(s.episodes.episodeNumber)) : [],
    includeChildren ? db
      .select({ mediaId: s.showSeasons.mediaId, showId: s.showSeasons.showId, seasonNumber: s.showSeasons.seasonNumber })
      .from(s.showSeasons)
      .innerJoin(s.media, and(eq(s.media.id, s.showSeasons.mediaId), eq(s.media.catalogueExcluded, false)))
      .where(item.kind === 'season' ? and(eq(s.showSeasons.mediaId, id), eq(s.showSeasons.showId, item.showId!)) : root ? or(and(eq(s.showSeasons.showId, root.id), sql`${s.showSeasons.seasonNumber}>0`), and(eq(s.showSeasons.showId, id), sql`${s.showSeasons.seasonNumber}<=0`)) : eq(s.showSeasons.showId, id))
      .orderBy(asc(s.showSeasons.seasonNumber)) : [],
    db
      .select()
      .from(s.mediaRelationships)
      .where(
        or(
          eq(s.mediaRelationships.parentId, contextId),
          eq(s.mediaRelationships.childId, contextId)
        )
      )
      .orderBy(asc(s.mediaRelationships.position)),
    db
      .select({
        id: s.availability.id,
        sourceId: s.availability.sourceId,
        edition: s.availability.edition,
        width: s.availability.width,
        height: s.availability.height,
        connectionId: s.availability.connectionId,
        provider: s.providerInstances.name,
      })
      .from(s.availability)
      .innerJoin(s.providerConnections, eq(s.availability.connectionId, s.providerConnections.id))
      .innerJoin(s.providerInstances, eq(s.providerConnections.instanceId, s.providerInstances.id))
      .where(and(permittedAvailability(userId), eq(s.availability.mediaId, id))),
    db
      .select()
      .from(s.trackingEvents)
      .where(and(eq(s.trackingEvents.userId, userId), eq(s.trackingEvents.mediaId, id), isNull(s.trackingEvents.mergedInto)))
      .orderBy(desc(s.trackingEvents.occurredAt))
      .limit(20),
    db.select().from(s.externalIds).where(eq(s.externalIds.mediaId, id)),
  ]);
  const [episodeParent] =
    item.kind === 'episode'
      ? await db.select().from(s.episodes).where(eq(s.episodes.mediaId, id))
      : [];
  // One detail composition observes each base card once. Sequence state is
  // applied to fresh occurrence copies; never retain these cards between reads.
  const cards = new Map<string, MediaView | undefined>([[item.id, item]]);
  const orderedCards = (ids: string[]) => [...new Set(ids)].flatMap(id => {
    const card = cards.get(id);
    return card ? [card] : [];
  });
  const readCards = async (ids: string[]) => {
    const missing = [...new Set(ids)].filter(id => !cards.has(id));
    if (missing.length) {
      for (const id of missing) cards.set(id, undefined);
      for (const card of await mediaViewsForIds(userId, missing, userId, true)) cards.set(card.id, card);
    }
    return orderedCards(ids);
  };
  const parentIds = [item.showId, episodeParent?.seasonId].filter((id): id is string => Boolean(id));
  const childIds = [...episodeIds.map(episode => episode.mediaId), ...seasonRows.map(season => season.mediaId)];
  await readCards([...parentIds, ...childIds]);
  const parents = orderedCards(parentIds);
  const childViews = root ? await asWhole(item, root, orderedCards(childIds)) : item.kind === 'show' ? await asPartOf(id, item.title, orderedCards(childIds)) : orderedCards(childIds);
  const childById = new Map(childViews.map((child) => [child.id, child]));
  const episodes = episodeIds.flatMap((episode) =>
    childById.get(episode.mediaId) ? [childById.get(episode.mediaId)!] : []
  );
  const [next, related] = await Promise.all([
    nextPlayable(userId, item).then(async one => one && root ? (await asWhole(item, root, [one]))[0]! : one),
    readCards(
      relationships.filter(relationship => includeChildren || (relationship.childId === id && relationship.kind === 'collection')).map((relationship) =>
        relationship.parentId === contextId ? relationship.childId : relationship.parentId
      )
    ),
  ]);
  const collectionIds = new Set(
    relationships
      .filter((relationship) => relationship.childId === id && relationship.kind === 'collection')
      .map((relationship) => relationship.parentId)
  );
  const parentCollections = related.filter(
    (relatedItem) => relatedItem.kind === 'collection' && collectionIds.has(relatedItem.id)
  );
  const sequences = await Promise.all(parentCollections.map(async collection => {
    const source = {kind: 'collection' as const, id: collection.id};
    return {collection, source, entries: includeChildren ? await sequenceEntries(userId, source) : []};
  }));
  const source = {kind: 'collection' as const, id};
  const entries = includeChildren && item.kind === 'collection' ? await sequenceEntries(userId, source) : [];
  await readCards([...sequences.flatMap(sequence => sequence.entries.map(entry => entry.mediaId)), ...entries.map(entry => entry.mediaId)]);
  const collections = sequences.map(({collection, source, entries}) => ({
    item: collection,
    id: collection.id,
    title: collection.title,
    items: entries.flatMap(entry => {
      const card = cards.get(entry.mediaId);
      return card ? [applySequenceEntry(card, entry, source)] : [];
    }),
  }));
  const members = entries.flatMap(entry => {
    const card = cards.get(entry.mediaId);
    return card ? [applySequenceEntry(card, entry, source)] : [];
  });
  const cacheArtwork = (await getConfig()).cacheTmdbArtwork;
  const saved = await savedCast([id, contextId]);
  const cast = saved.cast.map((person) => ({
    ...person,
    portrait: tmdbArtworkUrl(person.portrait, cacheArtwork) ?? undefined,
  }));
  const makes = item.kind === 'movie' ? 'studios' as const : 'networks' as const, maker = saved.made?.[makes]?.trim();
  return {
    item: { ...item, tmdbId: ids.find((row) => row.provider === 'tmdb')?.externalId },
    episodes,
    members,
    parents: parents.sort((a, b) => Number(b.kind === 'show') - Number(a.kind === 'show')),
    cast,
    credits: saved.credits,
    ...(maker ? { maker: { kind: makes, name: maker } } : {}),
    seasons: seasonRows.map((season) => ({
      ...season,
      title: childById.get(season.mediaId)?.title,
      item: childById.get(season.mediaId),
    })),
    next,
    related: includeChildren ? related : [],
    collections,
    availability,
    history,
  };
}

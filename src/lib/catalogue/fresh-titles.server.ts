import { mapConcurrent } from '#lib/server/utils/async.js';
import { tmdbReadConcurrency } from '#lib/server/security/request-priority.js';
import { sql } from 'drizzle-orm';
import type { Metadata } from '#lib/providers/contracts.js';
import { getDb } from '#lib/server/db/index.js';
import { media, movies, shows, externalIds, metadataSnapshots, workFeatures, mediaRelationships } from '#lib/server/db/schema.js';
import { anthologyTmdb, anthologyTrakt } from './anthology.server';
import { CatalogueIdentityConflict, ingestMetadata, insertFreshBranches, lockCatalogueIdentities, mediaValues, snapshotValues } from './service.server';

type Prepared<T> = Map<T, () => Promise<typeof media.$inferSelect | null>>;
type Candidate<T> = { record: T; metadata: Metadata; traktId?: string; tvdbHint?: number | null };
export type Series<T> = Candidate<T> & { guide: Metadata[]; fetched?: Metadata[] };

// Only the Trakt resolver supplies additional aliases. Other callers must
// preserve exactly the identifiers in the canonical response.
function identities(metadata: Metadata, traktId?: string) {
  const ids: Record<string, string> = { ...metadata.externalIds, tmdb: metadata.externalId };
  if (traktId !== undefined) ids.trakt = traktId;
  return ids;
}

export async function insertMovies<T>(rows: Candidate<T>[], results: Prepared<T>) {
  if (!rows.length) return;
  const kind = 'movie';
  const batch = rows.map(row => ({ ...row, id: crypto.randomUUID(), values: snapshotValues(row.metadata) }));
  const aliases = batch.flatMap(({ id, metadata, traktId }) =>
    Object.entries(identities(metadata, traktId))
      .map(([provider, externalId]) => ({ mediaId: id, provider, externalId, mediaKind: kind } as const)));
  const collections = new Map<string,Metadata>();
  for (const {metadata:{collection}} of batch) {
    if (collection) collections.set(collection.id,{provider:'tmdb',kind:'collection',externalId:collection.id,title:collection.name});
  }
  const keys = aliases.map(row => `${row.provider}:${kind}:${row.externalId}`);
  for (const id of collections.keys()) keys.push('tmdb:collection:'+id);
  if (new Set(keys).size !== keys.length) return;
  const saved = await getDb().transaction(async tx => {
    await lockCatalogueIdentities(tx, keys);
    const unowned = sql`not exists (select 1 from external_ids where media_kind=${kind} and (provider,external_id) in
      (values ${sql.join(aliases.map(a => sql`(${a.provider},${a.externalId})`),sql`,`)}))`;
    if (!(await tx.execute(sql`select 1 where ${unowned}`)).length) return;
    // New movies sharing a collection also share one parent lookup. Reuse
    // existing parents without replacing their rich details with a title stub.
    const parents = new Map<string,string>();
    const additions: (typeof media.$inferInsert)[] = [];
    const bindings: (typeof externalIds.$inferInsert)[] = [...aliases];
    const snapshots: (typeof metadataSnapshots.$inferInsert)[] = [];
    if (collections.size) {
      const known = await tx.execute<{external_id:string; media_id:string; title:string; catalogue_excluded:boolean}>(sql`
        select x.external_id,x.media_id,s.title,m.catalogue_excluded from external_ids x
        join media m on m.id=x.media_id
        left join metadata_snapshots s on s.media_id=m.id and s.provider='tmdb' and s.instance_id is null
          and s.language='en-US' and s.region='GB'
        where x.provider='tmdb' and x.media_kind='collection'
          and x.external_id in (${sql.join([...collections.keys()].map(id=>sql`${id}`),sql`,`)})
        order by x.media_id`);
      for (const row of known) {
        const metadata = collections.get(row.external_id)!;
        if (row.catalogue_excluded || row.title!==metadata.title)
          await ingestMetadata(metadata,{identitiesLocked:true},tx);
        parents.set(row.external_id,row.media_id);
      }
      for (const [externalId,metadata] of collections) {
        if (parents.has(externalId)) continue;
        const id=crypto.randomUUID();
        parents.set(externalId,id);
        additions.push({id,...mediaValues('collection',snapshotValues(metadata))});
        bindings.push({mediaId:id,provider:'tmdb',mediaKind:'collection',externalId});
        snapshots.push({mediaId:id,provider:'tmdb',language:'en-US',region:'GB',title:metadata.title,raw:{...metadata}});
      }
    }
    const inserted = await tx.insert(media).values([...additions,...batch.map(({id,values}) => ({id, ...mediaValues(kind,values)}))]).returning();
    await tx.insert(movies).values(batch.map(({id}) => ({mediaId:id})));
    await tx.insert(externalIds).values(bindings);
    if (parents.size) await tx.insert(mediaRelationships).values(batch.flatMap(({metadata,id})=>
      metadata.collection ? [{parentId:parents.get(metadata.collection.id)!,childId:id,kind:'collection' as const}] : []));
    const features = batch.flatMap(({id,metadata}) => metadata.tasteFeatures === undefined ? [] :
      [{workId:id, provider:'tmdb', features:metadata.tasteFeatures}]);
    if (features.length) await tx.insert(workFeatures).values(features);
    for (const {id,metadata,values} of batch) {
      snapshots.push({mediaId:id, provider:'tmdb', language:metadata.language||'en-US', region:metadata.region||'GB',
        ...values, raw:{...metadata,detailLoaded:true,detailVersion:3,detailsUpdatedAt:new Date().toISOString()}});
    }
    await tx.insert(metadataSnapshots).values(snapshots);
    return new Map(inserted.map(item => [item.id,item]));
  });
  if (!saved) return;
  for (const row of batch) results.set(row.record, async () => saved.get(row.id)!);
}

const validId = (id: number | null | undefined) => Number.isSafeInteger(id) && Number(id) > 0;

function guideSize<T>(rows: Series<T>[]) {
  let count = 0;
  for (const row of rows) {
    for (const season of row.guide) count += 1 + (season.children?.length ?? 0);
  }
  return count;
}

// A list can introduce many entirely new shows. Reserve every root, alias
// and season identity together before creating any of them. On contention or
// an anthology mapping the ordinary resolver handles the entire slice.
async function insertShows<T>(rows: Series<T>[], results: Prepared<T>): Promise<void> {
  if (!rows.length) return;
  if (rows.length > 1 && guideSize(rows) > 1400) {
    const middle = Math.ceil(rows.length/2);
    await insertShows(rows.slice(0,middle),results);
    await insertShows(rows.slice(middle),results);
    return;
  }
  const roots = rows.map(row => ({ ...row, id: crypto.randomUUID() }));
  const aliases = roots.flatMap(({id,metadata,tvdbHint,traktId}) => {
    const ids = identities(metadata, traktId);
    if (!ids.tvdb && validId(tvdbHint)) ids.tvdb = String(tvdbHint);
    return Object.entries(ids).map(([provider,externalId]) =>
      ({provider,externalId,mediaKind:'show' as const,mediaId:id}));
  });
  const checks = [...aliases,...aliases.filter(a => a.provider==='tmdb'||a.provider==='trakt')
    .map(a=>({...a,provider:a.provider==='tmdb'?anthologyTmdb:anthologyTrakt,mediaKind:'season'}))];
  const keys = checks.map(a=>[a.provider,a.mediaKind,a.externalId].join(':'));
  if (new Set(keys).size !== keys.length) return;
  const saved = await getDb().transaction(async tx => {
    await lockCatalogueIdentities(tx, keys);
    const occupied = await tx.execute(sql`select 1 from external_ids where (provider,media_kind,external_id) in
      (values ${sql.join(checks.map(a=>sql`(${a.provider},${a.mediaKind},${a.externalId})`),sql`,`)}) limit 1`);
    if (occupied.length) return;
    const inserted = await tx.insert(media).values(roots.map(({id,metadata}) =>
      ({id,...mediaValues(metadata.kind,snapshotValues(metadata))}))).returning();
    await tx.insert(shows).values(roots.map(root=>({mediaId:root.id})));
    await tx.insert(externalIds).values(aliases);
    const features = roots.flatMap(({id,metadata}) => metadata.tasteFeatures === undefined ? [] :
      [{workId:id,provider:'tmdb',features:metadata.tasteFeatures}]);
    if (features.length) await tx.insert(workFeatures).values(features);
    const detailsUpdatedAt = new Date().toISOString();
    await tx.insert(metadataSnapshots).values(roots.map(({id,metadata}) => ({
      mediaId:id,provider:'tmdb',language:metadata.language||'en-US',region:metadata.region||'GB',
      ...snapshotValues(metadata),raw:{...metadata,detailLoaded:true,detailVersion:3,detailsUpdatedAt},
    })));
    const complete = await insertFreshBranches(tx,roots.map(r=>({showId:r.id,seasons:r.guide})),true);
    if (!complete) throw new CatalogueIdentityConflict();
    return new Map(inserted.map(row=>[row.id,row]));
  }).catch(error => {
    if (!(error instanceof CatalogueIdentityConflict)) throw error;
  });
  if (saved) for (const root of roots) results.set(root.record,async()=>saved.get(root.id)!);
}

export function freshGuide(raw: Metadata, tmdb: string) {
  const shells = raw.children ?? [];
  return raw.kind==='show' && raw.provider==='tmdb' && raw.externalId===tmdb && !raw.collection &&
    !raw.recommendations?.length && !raw.externalIds?.trakt &&
    new Set(shells.map(s=>s.seasonNumber)).size===shells.length &&
    shells.every(s=>s.kind==='season' && s.provider==='tmdb' && Number.isSafeInteger(s.seasonNumber)
      && s.externalId===tmdb+':season:'+s.seasonNumber && !s.externalIds && !s.children?.length && s.tasteFeatures===undefined);
}

// Keep fetches bounded independently of writes. Small shows can share
// a transaction across several fetches. Flush large guides promptly.
export async function prepareShowGroups<Group, T>(
  pending: Group[], parallel: number, results: Prepared<T>,
  load: (group: Group, batch: Series<T>[]) => Promise<void>,
  saved: (row: Series<T>) => void
) {
  const batch: Series<T>[] = [];
  const reads = Math.max(1, Math.floor(tmdbReadConcurrency / parallel));
  for (let offset=0; offset<pending.length; offset+=tmdbReadConcurrency) {
    await mapConcurrent(pending.slice(offset,offset+tmdbReadConcurrency),reads,group=>load(group,batch));
    if (!batch.length) continue;
    if (offset + tmdbReadConcurrency < pending.length && guideSize(batch) < 1000) continue;
    await insertShows(batch,results);
    for (const row of batch) if (results.has(row.record)) saved(row);
    batch.length = 0;
  }
}

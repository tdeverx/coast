import { createHash } from 'node:crypto';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { getDb } from '#lib/server/db/index.js';
import { artworkKeys } from '#lib/artwork.js';
import {
  lockCatalogueIdentities,
  snapshotPatch,
  type CatalogueTransaction
} from '#lib/catalogue/service.server.js';
import { conflictingIds, jellyfinCatalogueIdentity, titleDifference } from '#lib/catalogue/tmdb-match.server.js';
import { moved } from './jellyfin-moved.server';
import type { AvailableItem, Metadata } from '#lib/providers/contracts.js';
import {
  externalIds,
  jellyfinCatalogueIssues,
  metadataSnapshots,
  providerItems,
  workFeatures
} from '#lib/server/db/schema.js';

export const episodePlacement = (id: ReturnType<typeof sql>) => sql<string | null>`(
    select jsonb_build_array(e.show_id,e.season_number,e.episode_number,
      (select title from metadata_snapshots tmdb where tmdb.media_id=e.media_id and tmdb.provider='tmdb'
        order by tmdb.updated_at desc,tmdb.id limit 1))::text
    from episodes e where e.media_id=${id}
  )`;

type PageParent = { source: string; showId: string; tmdbId: string };

// Only share positive, explicit parent aliases. A missing hint,
// changed owner or indirect parent still needs the hierarchy-aware matcher.
function pageAncestors(instanceId: string, sources: string[]) {
  return sql`select p.external_id as source,p.media_id as "showId",(
      select root.external_id from external_ids root join media m on m.id=root.media_id and not m.catalogue_excluded
      where p.kind='show' and p.snapshot ? 'catalogueMatch'
        and root.media_id=p.media_id and root.provider='tmdb' and root.media_kind='show'
        and root.external_id=p.snapshot->'externalIds'->>'tmdb'
    ) as "tmdbId" from provider_items p
    where p.instance_id=${instanceId} and p.external_id in (${sql.join(sources.map(source => sql`${source}`), sql`,`)})`;
}

/** An existing item avoids a redundant hydration request. Only a verified
 * show can additionally supply placement evidence for its children. */
export async function loadPageAncestors(instanceId: string, sources: string[]) {
  const rows = await getDb().execute<Omit<PageParent,'tmdbId'> & {tmdbId:string|null}>(pageAncestors(instanceId,sources));
  return new Map(rows.map(({source,showId,tmdbId})=>[source,tmdbId ? {source,showId,tmdbId} : undefined]));
}

/** Scoped to one authenticated page. Defer the read until an unverified
 * child actually needs it. A parent on this page can itself be remapped,
 * unless it is `settled`: linked, with the identity it was linked by. */
export function pageParentLookup(instanceId: string, items: AvailableItem[], known?: ReadonlyMap<string,PageParent|undefined>,
  settled?: ReadonlySet<string>) {
  const listed = new Set(items.map(item => item.id));
  const sources = new Set<string>();
  for (const item of items) {
    if ((item.kind === 'episode' || item.kind === 'season') && item.showId && (!listed.has(item.showId) || settled?.has(item.showId)))
      sources.add(item.showId);
  }
  let parents: Map<string, PageParent|undefined> | undefined;
  return async (source: string) => {
    if (!sources.has(source)) return;
    if (known?.has(source)) return known.get(source);
    if (!parents) {
      parents = await loadPageAncestors(instanceId, [...sources].filter(id=>!known?.has(id)));
    }
    return parents.get(source);
  };
}

/** Recheck page evidence in the existing child write transaction. Never
 * publish a link or invalidate an old one against a superseded parent. */
export async function lockJellyfinItem(
  tx: CatalogueTransaction, instanceId: string, id: string, parent?: PageParent, episodeId?: string
) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`jellyfin-match:${instanceId}:${id}`},0))`);
  if (!parent && !episodeId) return;
  // A separate statement sees changes committed while the lock was waiting.
  const guard = parent ? sql`where exists (select 1 from (${pageAncestors(instanceId, [parent.source])}) p
    where p."showId"=${parent.showId} and p."tmdbId"=${parent.tmdbId})` : sql``;
  const placement = episodeId ? episodePlacement(sql`${episodeId}::uuid`) : sql`null`;
  const [current] = await tx.execute<{ value: string | null }>(sql`select ${placement} as value ${guard}`);
  if (!current) throw new Error('A Jellyfin parent mapping changed. Retry the page.');
  return current.value;
}

/** Fingerprint shared presentation only. Personal playback and access stay in
 * the authenticated scan, even when this item is already linked. */
export function preparePresentation(item: AvailableItem, instanceId: string, library: boolean) {
  item.metadata.artwork = Object.fromEntries(
    artworkKeys.flatMap((type) => {
      const image = item.artwork?.[type];
      return image
        ? [
            [
              type,
              `/api/v1/artwork/${instanceId}/${encodeURIComponent(item.id)}/${type}?tag=${encodeURIComponent(image.tag)}&index=${image.index}`
            ]
          ]
        : [];
    })
  );
  item.metadata.posterPath = item.metadata.artwork.primary;
  item.metadata.backdropPath = item.metadata.artwork.backdrop;
  if (library)
    return createHash('sha256')
      .update(JSON.stringify([item.metadata, item.addedAt, item.access?.locationType, item.access?.sourceType]))
      .digest('hex');
}

/** A server can hold a title twice, such as in 4K, with a tag on one copy only. Each copy's tags count. One that nobody can find there any more doesn't. */
export async function copiesTags(tx: CatalogueTransaction, instanceId: string, mediaId: string, item: AvailableItem) {
  const own = item.metadata.tasteFeatures;
  if (!own?.tags) return own;
  const copies = await tx.execute<{ tags: { id: string; name: string }[] }>(sql`select snapshot->'tasteFeatures'->'tags' as tags from provider_items
    where instance_id=${instanceId} and media_id=${mediaId} and external_id<>${item.id} and snapshot->'tasteFeatures'->'tags'->0 is not null
    and (not exists(select 1 from availability a where a.provider_item_id=provider_items.id)
      or exists(select 1 from availability a where a.provider_item_id=provider_items.id and a.state='available'))
    order by external_id`);
  return { ...own, tags: [...new Map([...own.tags, ...copies.flatMap(({ tags }) => tags)].map(tag => [tag.id, tag])).values()] };
}

export function catalogueIssue(instanceId: string, item: AvailableItem, reason: string, tmdbTitle: string | null = null) {
  return {
    instanceId, externalId: item.id, kind: item.kind,
    title: item.metadata.title, showTitle: item.showTitle ?? null, tmdbTitle,
    seasonNumber: item.seasonNumber ?? null, episodeNumber: item.episodeNumber ?? null,
    providerIds: item.metadata.externalIds ?? {}, reason, updatedAt: new Date(),
  };
}

// Several pages of episodes can all point to one unresolved show. A new
// local TMDB identity always takes precedence over a prior remote miss.
export async function unresolvedRoots(instanceId:string,items:AvailableItem[]){
  const roots=items.flatMap(item=>{
    const tmdb=item.metadata.externalIds?.tmdb;
    return (item.kind==='show'||item.kind==='movie')&&tmdb&&/^\d+$/.test(tmdb)
      ? [{id:item.id,kind:item.kind,tmdb,identity:jellyfinCatalogueIdentity(item)}] : [];
  });
  type Evidence={id:string;hash:string;reason:string|null};
  if(!roots.length)return [] as Evidence[];
  return await getDb().execute<Evidence>(sql`
    with scope as (
      select jsonb_agg(jsonb_build_array(id,base_url,enabled,settings) order by id) config
      from provider_instances where provider='tmdb'
    ), candidates as (
      select i.id,md5(jsonb_build_array(i,scope.config)::text) hash
      from jsonb_to_recordset(${JSON.stringify(roots)}::jsonb)
        i(id text,kind text,tmdb text,identity text) cross join scope
      where not exists(select 1 from provider_items p where p.instance_id=${instanceId} and p.external_id=i.id)
        and not exists(select 1 from external_ids x where x.provider='tmdb' and x.media_kind=i.kind and x.external_id=i.tmdb)
    )
    select c.id,c.hash,j.reason from candidates c left join jellyfin_catalogue_issues j
      on j.instance_id=${instanceId} and j.external_id=c.id and j.resolution_hash=c.hash and j.retry_at>now()
      and j.reason in ('missing-tmdb-title','conflicting-ids')`) as Evidence[];
}

// Reuse a negative result only for the same authenticated, still unmapped
// child, or with `lapsed` for one that was mapped and lost its match. This is
// never evidence of ownership, access or a successful match.
export async function childEvidence(instanceId:string,items:AvailableItem[],lookup:ReturnType<typeof pageParentLookup>,lapsed=false){
 const inputs=[];
 for(const item of items){
  if(!item.showId||!['season','episode'].includes(item.kind))continue;
  const parent=await lookup(item.showId);
  if(!parent)continue;
  inputs.push({id:item.id,identity:jellyfinCatalogueIdentity(item),parent:parent.showId,
    root:parent.tmdbId,season:item.seasonNumber,episode:item.episodeNumber,
    imdb:item.metadata.externalIds?.imdb,tvdb:item.metadata.externalIds?.tvdb});
 }
 type Evidence={id:string;hash:string;reason:string|null;alias:string|null};
 if(!inputs.length)return [] as Evidence[];
 return await getDb().execute<Evidence>(sql`
   with scope as (
    select jsonb_agg(jsonb_build_array(id,base_url,enabled,settings) order by id) config
    from provider_instances where provider='tmdb'
   ), candidates as (
    select i.id,md5(jsonb_build_array(i,scope.config,s.media_id,e.media_id,
      (select jsonb_agg(jsonb_build_array(m.id,m.branch_hash,m.content_hash,m.updated_at) order by m.id)
         from metadata_snapshots m where m.provider='tmdb' and m.media_id in (i.parent,s.media_id,e.media_id)),
      (select jsonb_agg(jsonb_build_array(x.provider,x.external_id) order by x.id) from external_ids x
         where x.media_id=e.media_id and x.provider in ('tvdb','imdb','tmdb')),
      -- A link that comes or goes makes an earlier miss worth another look.
      (select jsonb_build_array('links',jsonb_agg(l.part_id)) from show_links l where l.root_id=i.parent and l.season_number=i.season and l.state='linked'))::text) hash,
      case when (i.imdb is not null or i.tvdb is not null)
        and (i.imdb is null or exists(select 1 from external_ids x where x.media_id=e.media_id and x.media_kind='episode' and x.provider='imdb' and x.external_id=i.imdb))
        and (i.tvdb is null or exists(select 1 from external_ids x where x.media_id=e.media_id and x.media_kind='episode' and x.provider='tvdb' and x.external_id=i.tvdb))
        then (select min(x.external_id) from external_ids x where x.media_id=e.media_id and x.media_kind='episode'
          and x.provider='tmdb' having count(*)=1) end alias
    from jsonb_to_recordset(${JSON.stringify(inputs)}::jsonb)
      i(id text,identity text,parent uuid,root text,season bigint,episode bigint,imdb text,tvdb text) cross join scope
    left join seasons s on s.show_id=i.parent and s.season_number=i.season
    left join episodes e on e.show_id=i.parent and e.season_number=i.season and e.episode_number=i.episode and e.season_id=s.media_id
    where not exists(select 1 from provider_items p where p.instance_id=${instanceId} and p.external_id=i.id
      ${lapsed ? sql`and p.snapshot ? 'catalogueMatch'` : sql``})
   )
   select c.id,c.hash,c.alias,j.reason from candidates c left join jellyfin_catalogue_issues j
    on j.instance_id=${instanceId} and j.external_id=c.id and j.resolution_hash=c.hash and j.retry_at>now()
    where not exists(select 1 from candidates b where b.id=c.id and b.hash<>c.hash)`) as Evidence[];
}

export type VerifiedChild = PageParent & {alias?:string;slot?: Metadata; season?: Metadata};

/** First mapping only. Keep changes of owner, edition or placement with the
 * full matcher. An exact episode identity can still carry a title warning. */
export async function linkCataloguePage(
  tx: CatalogueTransaction,
  instanceId: string,
  items: AvailableItem[],
  mode: 'library' | 'member' | 'existing',
  listed?: ReadonlySet<string>,
  evidence?: ReadonlyMap<string, VerifiedChild>
) {
  const provider = 'jellyfin:' + instanceId;
  const library = mode==='library', existingMember = mode==='existing';
  const inputs = items.map(item => {
    const verified = evidence?.get(item.id);
    const {slot, season} = verified ?? {};
    return {
      id: item.id, kind: item.kind, parent: item.showId, season: item.seasonNumber, episode: item.episodeNumber,
      tmdb: item.kind === 'season' ? verified?.tmdbId + ':season:' + item.seasonNumber :
        verified?.alias ?? slot?.externalId ?? item.metadata.externalIds?.tmdb,
      claims:verified?.alias?{imdb:item.metadata.externalIds?.imdb,tvdb:item.metadata.externalIds?.tvdb}:undefined,
      owner: verified?.showId, root: verified?.tmdbId,
      slot, branch: season && snapshotPatch(season, undefined, true).raw
    };
  });
  if (new Set(inputs.map((item) => item.id)).size !== inputs.length) return [];
  await lockCatalogueIdentities(
    tx,
    inputs.map((item) => 'jellyfin-match:' + instanceId + ':' + item.id)
  );
  const matches = await tx.execute<{
    id: string;
    work: string;
    title: string;
    ids: unknown;
    placement: string | null;
    fresh: boolean;
  }>(sql`
    select i.id,m.id as work,pi.id is null as fresh,coalesce(meta.title,m.title) as title,meta.raw->'externalIds' as ids,
      case when i.kind='episode' then ${episodePlacement(sql`m.id`)} end as placement
    from jsonb_to_recordset(${JSON.stringify(inputs)}::jsonb) i(id text,kind text,tmdb text,parent text,season int,episode int,
      owner uuid,root text,slot jsonb,branch jsonb,claims jsonb)
    join external_ids x on x.provider='tmdb' and x.media_kind=i.kind and x.external_id=i.tmdb
    join media m on m.id=x.media_id and m.kind=i.kind and not m.catalogue_excluded
    join metadata_snapshots meta on meta.media_id=m.id and meta.provider='tmdb' and meta.raw->>'externalId'=i.tmdb
    left join provider_items pi on pi.instance_id=${instanceId} and pi.external_id=i.id
    where ((pi.id is null and ${!existingMember}) or (
      (${library} or (${existingMember} and i.kind in ('movie','show')))
      and pi.media_id=m.id and pi.kind=i.kind
      and not (pi.snapshot ? 'catalogueMatch') and not (pi.snapshot ? 'screenAccess')))
      and not exists(select 1 from external_ids o where o.provider=${provider} and o.media_kind=i.kind and o.external_id=i.id)
      and (i.kind in ('movie','show') or (i.kind='season' and i.season>=0 and exists(
        select 1 from seasons s join provider_items p on p.media_id=s.show_id
          and p.instance_id=${instanceId} and p.kind='show' and p.external_id=i.parent
        join media parent_show on parent_show.id=s.show_id and not parent_show.catalogue_excluded
        join external_ids root on root.media_id=s.show_id and root.provider='tmdb' and root.media_kind='show'
          and root.external_id=p.snapshot->'externalIds'->>'tmdb'
        where s.media_id=m.id and s.season_number=i.season and s.show_id=i.owner and root.external_id=i.root
          and p.snapshot ? 'catalogueMatch'
      )) or (i.kind='episode' and i.episode>0 and i.season>=0 and exists(
        select 1 from episodes ep join provider_items parent on parent.media_id=ep.show_id
          and parent.kind='show' and parent.instance_id=${instanceId} and parent.external_id=i.parent
        join media parent_show on parent_show.id=ep.show_id and not parent_show.catalogue_excluded
        join external_ids root on root.media_id=ep.show_id and root.provider='tmdb' and root.media_kind='show'
          and root.external_id=parent.snapshot->'externalIds'->>'tmdb'
        where ep.media_id=m.id and ep.season_number=i.season and ep.episode_number=i.episode and (i.season<>0 or ep.is_special)
          and parent.snapshot ? 'catalogueMatch'
          and (i.claims is null or (ep.show_id=i.owner and root.external_id=i.root and i.claims<>'{}'::jsonb
            and not exists(select 1 from jsonb_each_text(i.claims) claim
              where not exists(select 1 from external_ids a where a.media_id=m.id and a.media_kind='episode'
                and a.provider=claim.key and a.external_id=claim.value))))
          and (i.slot is null or (ep.show_id=i.owner and root.external_id=i.root
            and meta.instance_id is null and meta.language=coalesce(nullif(i.slot->>'language',''),'en-US')
            and meta.region=coalesce(nullif(i.slot->>'region',''),'GB')
            and meta.content_hash=coast_catalogue_content(i.slot) and exists(
              select 1 from seasons s join media sm on sm.id=s.media_id and not sm.catalogue_excluded
              join external_ids sx on sx.media_id=s.media_id and sx.provider='tmdb' and sx.media_kind='season'
                and sx.external_id=i.branch->>'externalId'
              join metadata_snapshots branch on branch.media_id=s.media_id and branch.provider='tmdb'
                and branch.instance_id is null and branch.language=coalesce(nullif(i.branch->>'language',''),'en-US')
                and branch.region=coalesce(nullif(i.branch->>'region',''),'GB')
                and branch.content_hash=coast_catalogue_content(i.branch)
              where s.media_id=ep.season_id and s.show_id=ep.show_id and s.season_number=i.season
            )))
      )))`);
  const byId = new Map(items.map((item) => [item.id, item]));
  const seen = new Set<string>(),
    ambiguous = new Set<string>();
  for (const { work } of matches) {
    if (seen.has(work)) ambiguous.add(work);
    seen.add(work);
  }
  const verified = matches.filter((row) => {
    const item = byId.get(row.id)!;
    return (
      !ambiguous.has(row.work) &&
      !conflictingIds(item, row.ids) &&
      (item.kind !== 'episode' || titleDifference(item.metadata.title, row.title) === undefined ||
        (row.fresh && listed?.has(item.id) && item.showId && !listed.has(item.showId)))
    );
  });
  if (!verified.length) return [];
  await lockCatalogueIdentities(
    tx,
    verified.map((row) => 'metadata:' + row.work)
  );
  const existing = await tx
    .select({ id: metadataSnapshots.mediaId })
    .from(metadataSnapshots)
    .where(
      and(
        eq(metadataSnapshots.instanceId, instanceId),
        eq(metadataSnapshots.provider, 'jellyfin'),
        inArray(
          metadataSnapshots.mediaId,
          verified.map((row) => row.work)
        )
      )
    );
  const prior = new Set(existing.map((row) => row.id));
  const fresh = verified
    .filter((row) => !prior.has(row.work))
    .map((row) => {
      const item = byId.get(row.id)!;
      const libraryHash = preparePresentation(item, instanceId, library);
      return {
        item,
        mediaId: row.work,
        warning: item.kind === 'episode' ? titleDifference(item.metadata.title, row.title) : undefined,
        snapshot: {
          ...item.metadata,
          addedAt: item.addedAt,
          libraryHash,
          libraryVersion: library ? item.version : undefined,
          catalogueMatch: jellyfinCatalogueIdentity(item),
          cataloguePlacement: existingMember ? undefined : row.placement
        }
      };
    });
  if (!fresh.length) return [];
  const written = await tx
    .insert(providerItems)
    .values(
      fresh.map(({ item, mediaId, snapshot }) => ({
        instanceId,
        mediaId,
        externalId: item.id,
        kind: item.kind,
        snapshot
      }))
    )
    .onConflictDoUpdate({
      target: [providerItems.instanceId, providerItems.externalId],
      set: {
        snapshot: sql`excluded.snapshot || case when not (excluded.snapshot ? 'addedAt') and provider_items.snapshot ? 'addedAt'
      then jsonb_build_object('addedAt',provider_items.snapshot->'addedAt') else '{}'::jsonb end`,
        lastSeenAt: new Date()
      },
      setWhere: sql`provider_items.media_id=excluded.media_id and provider_items.kind=excluded.kind
        and (${!existingMember} or not (provider_items.snapshot ?| array['catalogueMatch','screenAccess']))`
    })
    .returning({ id: providerItems.id });
  if (written.length !== fresh.length) throw new Error('A Jellyfin catalogue mapping changed. Retry the page.');
  await tx
    .insert(externalIds)
    .values(fresh.map(({ item, mediaId }) => ({ mediaId, provider, externalId: item.id, mediaKind: item.kind })));
  if (existingMember) {
    // An authenticated light page confirms ownership only. As in the
    // single-item path, leave the shared presentation and taste data alone.
    await tx.execute(sql`update availability a set state='unavailable',source=a.source || ${moved} from provider_items pi
      where a.provider_item_id=pi.id and a.state='available' and a.media_id<>pi.media_id
        and pi.id in (${sql.join(written.map(row=>sql`${row.id}::uuid`),sql`,`)})`);
  } else {
    await tx.insert(metadataSnapshots).values(
      fresh.map(({ item, mediaId }) => ({
        mediaId,
        provider: 'jellyfin',
        instanceId,
        language: item.metadata.language || 'en-US',
        region: item.metadata.region || 'GB',
        ...snapshotPatch({ ...item.metadata, externalIds: undefined })
      }))
    );
    const features = fresh.flatMap(({ item, mediaId }) =>
      item.metadata.tasteFeatures
        ? [{ workId: mediaId, provider, features: item.metadata.tasteFeatures }]
        : []
    );
    if (features.length)
      await tx
        .insert(workFeatures)
        .values(features)
        .onConflictDoUpdate({
          target: [workFeatures.workId, workFeatures.provider],
          set: { features: sql`excluded.features`, updatedAt: new Date() }
        });
  }
  const ids = fresh.map(({ item }) => item.id);
  await tx
    .delete(jellyfinCatalogueIssues)
    .where(
      and(eq(jellyfinCatalogueIssues.instanceId, instanceId), inArray(jellyfinCatalogueIssues.externalId, ids))
    );
  const warnings = fresh.flatMap(({ item, warning }) =>
    warning ? [catalogueIssue(instanceId, item, 'episode-title', warning)] : []
  );
  if (warnings.length) await writeIssues(tx, warnings);
  return ids;
}

/** A concurrent scanner may have linked an item since the page was read.
 * Recheck under the same ordered identity locks before recording any misses. */
export async function saveUnmappedIssues(
  tx: CatalogueTransaction,
  instanceId: string,
  issues: (typeof jellyfinCatalogueIssues.$inferInsert)[]
) {
  const ids = issues.map(issue => issue.externalId);
  await lockCatalogueIdentities(tx, ids.map(id => 'jellyfin-match:' + instanceId + ':' + id));
  const linked = await tx.select({id:providerItems.externalId}).from(providerItems)
    .where(and(eq(providerItems.instanceId, instanceId), inArray(providerItems.externalId, ids)));
  const resolved = new Set(linked.map(row => row.id));
  const pending = issues.filter(issue => !resolved.has(issue.externalId));
  if (pending.length) await writeIssues(tx, pending);
}

async function writeIssues(tx: CatalogueTransaction, pending: (typeof jellyfinCatalogueIssues.$inferInsert)[]) {
  await tx.insert(jellyfinCatalogueIssues).values(pending).onConflictDoUpdate({
    target: [jellyfinCatalogueIssues.instanceId, jellyfinCatalogueIssues.externalId],
    set: {
      title: sql`excluded.title`, kind: sql`excluded.kind`, showTitle: sql`excluded.show_title`,
      tmdbTitle: sql`excluded.tmdb_title`, seasonNumber: sql`excluded.season_number`,
      episodeNumber: sql`excluded.episode_number`, providerIds: sql`excluded.provider_ids`,
      resolutionHash:sql`excluded.resolution_hash`,retryAt:sql`excluded.retry_at`,
      showId: sql`excluded.show_id`, reason: sql`excluded.reason`, updatedAt: sql`excluded.updated_at`
    }
  });
}

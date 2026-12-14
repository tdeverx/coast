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

// Only share positive, explicit parent aliases. A missing hint, anthology,
// changed owner or indirect parent still needs the hierarchy-aware matcher.
function verifiedParents(instanceId: string, sources: string[]) {
  return sql`select p.external_id as source,p.media_id as "showId",root.external_id as "tmdbId"
    from provider_items p join media m on m.id=p.media_id and not m.catalogue_excluded
    join external_ids root on root.media_id=p.media_id and root.provider='tmdb' and root.media_kind='show'
      and root.external_id=p.snapshot->'externalIds'->>'tmdb'
    where p.instance_id=${instanceId} and p.kind='show' and p.snapshot ? 'catalogueMatch'
      and p.external_id in (${sql.join(sources.map(source => sql`${source}`), sql`,`)})
      and not exists(select 1 from external_ids story where story.provider='tmdb:anthology'
        and story.external_id=root.external_id and story.media_kind='season')`;
}

/** Scoped to one authenticated page. Defer the read until an unverified
 * child actually needs it. A parent on this page can itself be remapped. */
export function pageParentLookup(instanceId: string, items: AvailableItem[]) {
  const listed = new Set(items.map(item => item.id));
  const sources = new Set<string>();
  for (const item of items) {
    if ((item.kind === 'episode' || item.kind === 'season') && item.showId && !listed.has(item.showId))
      sources.add(item.showId);
  }
  let parents: Map<string, PageParent> | undefined;
  return async (source: string) => {
    if (!sources.has(source)) return;
    if (!parents) {
      const rows = await getDb().execute<PageParent>(verifiedParents(instanceId, [...sources]));
      parents = new Map(rows.map(({ source, showId, tmdbId }) => [source, { source, showId, tmdbId }]));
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
  const guard = parent ? sql`where exists (select 1 from (${verifiedParents(instanceId, [parent.source])}) p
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

export function catalogueIssue(instanceId: string, item: AvailableItem, reason: string, tmdbTitle: string | null = null) {
  return {
    instanceId, externalId: item.id, kind: item.kind,
    title: item.metadata.title, showTitle: item.showTitle ?? null, tmdbTitle,
    seasonNumber: item.seasonNumber ?? null, episodeNumber: item.episodeNumber ?? null,
    providerIds: item.metadata.externalIds ?? {}, reason, updatedAt: new Date(),
  };
}

export type VerifiedChild = PageParent & {slot?: Metadata; season?: Metadata};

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
        slot?.externalId ?? item.metadata.externalIds?.tmdb,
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
      owner uuid,root text,slot jsonb,branch jsonb)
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
          and not exists(select 1 from external_ids story where story.provider='tmdb:anthology'
            and story.external_id=root.external_id and story.media_kind='season')
      )) or (i.kind='episode' and i.episode>0 and i.season>=0 and exists(
        select 1 from episodes ep join provider_items parent on parent.media_id=ep.show_id
          and parent.kind='show' and parent.instance_id=${instanceId} and parent.external_id=i.parent
        join media parent_show on parent_show.id=ep.show_id and not parent_show.catalogue_excluded
        join external_ids root on root.media_id=ep.show_id and root.provider='tmdb' and root.media_kind='show'
          and root.external_id=parent.snapshot->'externalIds'->>'tmdb'
        where ep.media_id=m.id and ep.season_number=i.season and ep.episode_number=i.episode and (i.season<>0 or ep.is_special)
          and parent.snapshot ? 'catalogueMatch'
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
          and not exists(select 1 from external_ids story where story.provider='tmdb:anthology'
            and story.external_id=root.external_id and story.media_kind='season')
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
    await tx.execute(sql`update availability a set state='unavailable' from provider_items pi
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
        ? [{ workId: mediaId, provider: 'jellyfin', features: item.metadata.tasteFeatures }]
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
      reason: sql`excluded.reason`, updatedAt: sql`excluded.updated_at`
    }
  });
}

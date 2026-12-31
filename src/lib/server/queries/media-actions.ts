import { eventRewatch } from '#lib/core/tracking/recorded-watches.server.js';
import { effectiveReleaseDate } from '#lib/catalogue/metadata/release-date.server.js';
import { anthologySource, isAnthologyRoot } from '#lib/catalogue/anthology.server.js';
import { activeCheckinSql } from '#lib/social/checkins-query.server.js';
import { supportsCheckin } from '#lib/social/checkins.js';
import { historyScope } from '../../core/tracking/history-scope.server';
import { wholeWorkId } from '../../core/tracking/continue.server';
import { rewatchFields } from '../../core/tracking/rewatch.server';
import { and, desc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import * as v from 'valibot';
import { getDb } from '../db';
import { featureDenialMessage,getFeatureConfig } from '../features';
import { seerrAllows, SeerrPermission } from '../../providers/seerr/adapter.server';
import { asksAnywhere } from '../../providers/seerr/connection.server';
import * as s from '../db/schema';
import { mediaViewsForIds, nextPlayable, permittedAvailability } from './media';
import { AppError } from '../security/errors';
import type { MediaActionData, MediaHistory } from '../../media/actions';
import { pageNumberSchema, pagination, PAGE_SIZE } from './pagination';

const uuid = v.pipe(v.string(), v.uuid());
/** Menu data is local and fetched on open; no provider calls block menu navigation. */
export async function mediaActionData(userId: string, mediaId: string): Promise<MediaActionData> {
  v.parse(uuid, mediaId);
  const db = getDb();
  const [item] = await mediaViewsForIds(userId, [mediaId]);
  if (!item) throw new AppError(404, 'This title was not found.');
  const config = await getFeatureConfig(userId);
  const wholeId = await wholeWorkId(db, mediaId);
  const canCheckIn = config.features.presence && supportsCheckin(item.kind);
  const [dated] = await db
    .select({
      releaseDate: effectiveReleaseDate(sql`${s.media.id}`, config.metadataSource),
      activeCheckin: canCheckIn
        ? activeCheckinSql(userId, mediaId, item.kind === 'show' || item.kind === 'season' ? item.kind : undefined)
        : sql<null>`null`,
    })
    .from(s.media)
    .where(eq(s.media.id, mediaId));
  const hasReleaseDate = ['show', 'season', 'collection'].includes(item.kind)
    ? (
        await db.execute(sql`with recursive scope(id) as (
        select ${mediaId}::uuid union select edge.id from scope parent join lateral (
          select media_id id from show_episodes where (show_id=parent.id and not is_special) or season_id=parent.id
          union select child_id from media_relationships where parent_id=parent.id and kind in ('collection','franchise')
        ) edge on true
      ) select 1 from media where id in (select id from scope) and kind in ('movie','episode') and ${effectiveReleaseDate(sql`media.id`,config.metadataSource)} <= (now() at time zone 'UTC')::date limit 1`)
      ).length > 0
    : !!dated?.releaseDate && dated.releaseDate <= new Date().toISOString().slice(0, 10);
  const parentIds = new Set([
    ...(item.trackingParents ?? []).map((row) => row.id),
    ...(item.showId ? [item.showId] : []),
  ]);
  const context = await mediaViewsForIds(userId, [
    ...parentIds,
    ...(wholeId === mediaId ? [] : [wholeId]),
  ]);
  const wholeWork = wholeId === mediaId ? item : context.find(view => view.id === wholeId);
  // Whole-work hydration shares this batch without adding unrelated reset/rewatch targets.
  const views = context.filter(view => parentIds.has(view.id));
  const byId = new Map(views.map((view) => [view.id, view]));
  const season = item.kind === 'season' ? item : views.find(view => view.kind === 'season');
  const isStory = config.features.requests && season && await anthologySource(season.id);
  const grouped = config.features.requests && item.kind === 'show' && (await db.execute(sql`select 1 where ${isAnthologyRoot(item.id)}`)).length > 0;
  const requestTarget = isStory && season
    ? { ...season, kind: 'show' as const }
    : ['season', 'episode'].includes(item.kind)
      ? (byId.get(item.showId!) ?? null)
    : ['show', 'movie'].includes(item.kind)
      ? (grouped ? null : item)
      : null;
  const refreshTarget =
    [item, requestTarget].find(
      (target) => target?.tmdbId && ['show', 'movie', 'collection'].includes(target.kind)
    ) ?? null;
  const playable = config.features.playback && item.available ? await nextPlayable(userId, item) : null;
  const [seerr, asks] = await Promise.all([
    db
      .select({ id: s.providerInstances.id })
      .from(s.providerInstances)
      .where(
        and(
          eq(s.providerInstances.provider, 'seerr'),
          eq(s.providerInstances.enabled, true),
          isNotNull(s.providerInstances.credentials),
          isNotNull(s.providerInstances.linkedMediaInstanceId)
        )
      )
      .limit(1),
    asksAnywhere(userId),
  ]);
  const [sources, requests] = await Promise.all([
    playable
      ? db
          .select({ edition: s.availability.edition })
          .from(s.availability)
          .innerJoin(
            s.providerConnections,
            eq(s.providerConnections.id, s.availability.connectionId)
          )
          .innerJoin(
            s.providerInstances,
            eq(s.providerInstances.id, s.providerConnections.instanceId)
          )
          .where(and(permittedAvailability(userId), eq(s.availability.mediaId, playable.id)))
      : [],
    requestTarget
      ? db
          .select({
            id: s.mediaRequests.id,
            state: s.mediaRequests.state,
            seasons: s.mediaRequests.seasons,
            destination: s.providerInstances.name,
            is4k: s.mediaRequests.is4k,
            externalId: s.mediaRequests.externalId,
            enabled: s.providerInstances.enabled,
            connectionStatus: s.providerConnections.status,
            settings: s.providerConnections.settings,
          })
          .from(s.mediaRequests)
          .innerJoin(s.providerInstances, eq(s.providerInstances.id, s.mediaRequests.instanceId))
          .leftJoin(
            s.providerConnections,
            and(
              eq(s.providerConnections.instanceId, s.mediaRequests.instanceId),
              eq(s.providerConnections.userId, userId)
            )
          )
          .where(
            and(eq(s.mediaRequests.userId, userId), eq(s.mediaRequests.mediaId, requestTarget.id))
          )
          .orderBy(desc(s.mediaRequests.createdAt))
      : [],
  ]);
  const rewatches = await db
    .select({ mediaId: s.rewatches.mediaId, startedAt: s.rewatches.startedAt })
    .from(s.rewatches)
    .where(
      and(
        eq(s.rewatches.userId, userId),
        inArray(s.rewatches.mediaId, [mediaId, ...views.map((view) => view.id)])
      )
    );
  const resetCandidates = [mediaId, ...views.map((view) => view.id)];
  const progressTargets = await db.execute<{ id: string }>(sql`
    with recursive scope(root, id) as (
      select id, id from media where ${inArray(sql`id`, resetCandidates)}
      union
      select parent.root, edge.id from scope parent join lateral (
        select e.media_id id from show_episodes e where (e.show_id = parent.id and not e.is_special) or e.season_id = parent.id
        union select r.child_id from media_relationships r where r.parent_id = parent.id and r.kind in ('collection', 'franchise')
      ) edge on true
    )
    select distinct scope.root as id from scope join tracking_state on tracking_state.media_id = scope.id
    where tracking_state.user_id = ${userId} and (${rewatchFields(userId, sql`scope.id`).progress}) > 0
  `);
  const [personal] = await db
    .select()
    .from(s.userMetadataPreferences)
    .where(
      and(
        eq(s.userMetadataPreferences.userId, userId),
        eq(s.userMetadataPreferences.mediaId, mediaId)
      )
    );
  const rewatch = rewatches.find((row) => row.mediaId === mediaId);
  return {
    item,
    wholeWork: wholeWork ?? item,
    releaseDate: dated?.releaseDate ?? null,
    hasReleaseDate,
    progressTargetIds: progressTargets.map((row) => row.id),
    hasPersonalOverrides: !!(personal?.title || personal?.posterPath || personal?.backdropPath),
    activeCheckinId: dated?.activeCheckin?.workId === mediaId ? dated.activeCheckin.id : null,
    activeCheckin: dated?.activeCheckin ?? null,
    ownRewatchStartedAt: rewatch?.startedAt.toISOString() ?? null,
    rewatchTargetIds: rewatches.map((row) => row.mediaId),
    targets: [
      item,
      ...(item.trackingParents ?? []).flatMap((parent) =>
        byId.has(parent.id) ? [byId.get(parent.id)!] : []
      ),
    ],
    requestTarget,
    requestsEnabled: config.enableRequests && asks,
    requestUnavailable:!config.features.requests?featureDenialMessage(config.featureDenials.requests)
      :!seerr.length?'Ask a Coast admin to configure Seerr.':!asks?'Requests go by a Jellyfin account here, and yours isn’t connected.':undefined,
    refreshTarget,
    playable,
    editions: [...new Set(sources.map((source) => source.edition ?? ''))],
    requests: requests
      .filter((request) => !['cancelled', 'declined'].includes(request.state))
      .map(({ externalId, enabled, connectionStatus, settings, ...request }) => {
        const connected = config.enableRequests && enabled && connectionStatus === 'connected';
        const manager =
          connected &&
          seerrAllows(Number(settings?.seerrPermissions) || 0, SeerrPermission.MANAGE_REQUESTS);
        return {
          ...request,
          canCancel: !externalId
            ? ['pending', 'failed'].includes(request.state)
            : connected &&
              (manager || request.state === 'pending') &&
              ['pending', 'approved', 'failed'].includes(request.state),
          canApprove: !!externalId && manager && request.state === 'pending',
          canDecline: !!externalId && manager && request.state === 'pending',
        };
      }),
  };
}
/** Group history includes its descendants, with cycles and repeated membership deduplicated. */
export async function mediaHistory(
  userId: string,
  mediaId: string,
  requestedPage = 1
): Promise<MediaHistory> {
  v.parse(uuid, mediaId);
  v.parse(pageNumberSchema, requestedPage);
  const db = getDb();
  const scope = historyScope(mediaId);
  // Scope/count/page share one statement; keep counting before the media join.
  const scopedWhere = and(
    eq(s.trackingEvents.userId, userId),
    isNull(s.trackingEvents.mergedInto),
    sql`${s.trackingEvents.mediaId} in (select id from audit_scope)`,
    inArray(s.trackingEvents.action, ['watch', 'unwatch', 'progress'])
  );
  type Event = Omit<MediaHistory['items'][number], 'occurredAt'> & {occurredAt: Date};
  const rows = (await db.execute(sql`
    with audit_scope as materialized (${scope}),
    totals as (select count(*)::int as total from ${s.trackingEvents} where ${scopedWhere})
    select totals.total, page.* from totals left join lateral (
      select ${s.trackingEvents.id} as id, ${s.media.id} as "mediaId", ${s.media.title} as title,
        ${s.trackingEvents.action} as action, ${s.trackingEvents.source} as source,
        ${s.trackingEvents.occurredAt} as "occurredAt", ${s.trackingEvents.occurredAtKnown} as "occurredAtKnown",
        ${eventRewatch(sql`tracking_events`)} as rewatch, ${s.trackingEvents.positionSeconds} as "positionSeconds",
        ${s.trackingEvents.applied} as applied
      from ${s.trackingEvents} inner join ${s.media} on ${s.media.id}=${s.trackingEvents.mediaId}
      where ${scopedWhere} order by ${s.trackingEvents.occurredAt} desc, ${s.trackingEvents.id} desc
      limit ${PAGE_SIZE} offset (least(${requestedPage},greatest(1,ceil(totals.total::numeric/${PAGE_SIZE})::int))-1)*${PAGE_SIZE}
    ) page on true order by page."occurredAt" desc, page.id desc
  `)) as ({total:number} & {[K in keyof Event]:Event[K]|null})[];
  const total=rows[0].total;
  return {
    items:rows.flatMap(row=>row.id===null?[]:[{
      id:row.id,mediaId:row.mediaId!,title:row.title!,action:row.action!,source:row.source!,
      occurredAt:row.occurredAt!.toISOString(),occurredAtKnown:row.occurredAtKnown!,
      rewatch:row.rewatch!,positionSeconds:row.positionSeconds,applied:row.applied!,
    }]),
    ...pagination(total,requestedPage),total,
  };
}

/** Hydrated audit activity uses the same journal layout as profile activity. */
export async function mediaActivity(userId: string, mediaId: string, page = 1) {
  const history = await mediaHistory(userId, mediaId, page);
  const views = await mediaViewsForIds(userId, [
    ...new Set(history.items.map((row) => row.mediaId)),
  ]);
  const shows = await mediaViewsForIds(userId, [
    ...new Set(views.flatMap((item) => (item.showId ? [item.showId] : []))),
  ]);
  const byId = new Map(views.map((item) => [item.id, item]));
  const showById = new Map(shows.map((item) => [item.id, item]));
  return {
    ...history,
    items: history.items.flatMap((event) => {
      const item = byId.get(event.mediaId);
      if (!item || !['watch', 'unwatch', 'progress'].includes(event.action)) return [];
      return [
        {
          ...item,
          ...(item.kind === 'episode'
            ? {
                captionTitle: showById.get(item.showId!)?.title ?? item.title,
                captionTitleHref: item.showId?`/media/${item.showId}`:undefined,
                captionSubtitleHref: `/media/${item.id}`,
                captionSubtitle: `S${String(item.seasonNumber ?? 0).padStart(2, '0')}E${String(item.episodeNumber ?? 0).padStart(2, '0')} · ${item.title}`,
              }
            : {}),
          eventId: event.id,
          watchedAt: event.occurredAt,
          dateKnown: event.occurredAtKnown,
          source: event.source,
          rewatched: event.rewatch,
          action: v.parse(v.picklist(['watch', 'unwatch', 'progress']), event.action),
          applied: event.applied,
          positionSeconds: event.positionSeconds,
        },
      ];
    }),
  };
}

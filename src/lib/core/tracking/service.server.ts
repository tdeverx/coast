import { requireWorkFeature } from '#lib/server/features.js';
import { sharedGameId } from '../games/groups.server';
import { effectiveReleaseDate } from '#lib/catalogue/metadata/release-date.server.js';
import { getConfig } from '#lib/server/config.js';
import { sequenceContextSchema } from '../../media/sequence';
import { sequenceEntries, sequenceEntry, type SequenceEntry } from '../lists/sequence.server';
import { APART, moves } from './apart';
import { rewatchBoundary } from './rewatch.server';
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import * as v from 'valibot';
import { getDb, type Database } from '../../server/db';
import {
  editionProgress,
  listItems,
  episodes,
  showEpisodes,
  media,
  works,
  mediaRelationships,
  trackingEvents,
  removedTrackingSources,
  trackingState,
  upNext,
} from '../../server/db/schema';
import { AcknowledgementRequired, DomainError } from '../errors';
import {
  emptyTrackingState,
  episodeOrderWarning,
  projectTracking,
  type TrackingProjection,
} from './state';

const uuidSchema = v.pipe(v.string(), v.uuid());
const seconds = v.pipe(v.number(), v.finite(), v.minValue(0), v.maxValue(60 * 60 * 24 * 30));
export const trackingInputSchema = v.object({
  sequence: v.optional(sequenceContextSchema),
  mediaId: uuidSchema,
  action: v.picklist([
    'watch',
    'unwatch',
    'progress',
    'pause',
    'resume',
    'drop',
    'restore',
    'watchlist',
    'favourite',
    'collect',
  ]),
  value: v.optional(v.boolean()),
  positionSeconds: v.optional(seconds),
  durationSeconds: v.optional(seconds),
  editionId: v.optional(v.pipe(v.string(), v.maxLength(300))),
  rewatch: v.optional(v.boolean()),
  acknowledged: v.optional(v.boolean()),
  source: v.optional(v.pipe(v.string(), v.minLength(1), v.maxLength(50)), 'coast'),
  sourceEventId: v.optional(v.pipe(v.string(), v.minLength(1), v.maxLength(300))),
  occurredAtKnown: v.optional(v.boolean()),
  occurredAt: v.optional(v.pipe(v.string(), v.isoTimestamp())),
});
export type TrackingInput = v.InferInput<typeof trackingInputSchema>;
type ParsedInput = v.InferOutput<typeof trackingInputSchema>;
type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

export interface TrackingResult {
  state: TrackingProjection;
  eventId: string | null;
  changed: boolean;
  trackingStatusChanged?: boolean;
  progressChanged: boolean;
  duplicate: boolean;
  reviewRequired: boolean;
  warning?: string;
  removedQueueIds?: string[];
}
function hasResumePosition(state: TrackingProjection) {
  return state.positionSeconds > 0 && (!state.durationSeconds || state.positionSeconds < state.durationSeconds);
}

function trackingKey(userId: string, mediaId: string) {
  return and(eq(trackingState.userId, userId), eq(trackingState.mediaId, mediaId));
}
/** Exact queue consumption membership shared by tracking and Continue Undo snapshots. */
export function consumedQueueCondition(userId: string, mediaId: string) {
  return and(
    eq(upNext.userId, userId),
    sql`${upNext.mediaId} in (
      with recursive parents(id) as (
        select ${mediaId}::uuid
        union select r.parent_id from media_relationships r join parents p on r.child_id = p.id
      )
      select id from parents
      union select show_id from show_episodes where media_id = ${mediaId}
      union select season_id from episodes where media_id = ${mediaId}
    )`
  );
}
async function ensureProjection(tx: Transaction, userId: string, mediaId: string) {
  await tx.insert(trackingState).values({ userId, mediaId }).onConflictDoNothing();
  const [state] = await tx.select().from(trackingState).where(trackingKey(userId, mediaId)).for('update');
  return state!;
}
async function warningFor(
  tx: Transaction,
  userId: string,
  input: ParsedInput,
  state: TrackingProjection
): Promise<string | null> {
  if (input.action === 'unwatch' && (state.positionSeconds >= 1200 || state.playCount >= 3))
    return 'This will mark the title unwatched and clear substantial viewing progress. Continue?';
  if (
    input.action === 'progress' &&
    state.positionSeconds >= 1200 &&
    (input.positionSeconds ?? state.positionSeconds) < state.positionSeconds / 4 &&
    input.source !== 'playback'
  )
    return 'This change clears most of the saved progress. Continue?';
  if (input.action !== 'watch' && input.action !== 'unwatch') return null;
  const [episode] = await tx.select().from(episodes).where(eq(episodes.mediaId, input.mediaId));
  if (!episode) return null;
  const siblings = await tx
    .select({
      mediaId: episodes.mediaId,
      seasonNumber: episodes.seasonNumber,
      episodeNumber: episodes.episodeNumber,
      isSpecial: episodes.isSpecial,
      watched: trackingState.watched,
    })
    .from(episodes)
    .leftJoin(
      trackingState,
      and(eq(trackingState.mediaId, episodes.mediaId), eq(trackingState.userId, userId))
    )
    .where(eq(episodes.showId, episode.showId));
  return episodeOrderWarning(
    siblings.map((e) => ({ ...e, watched: e.watched ?? false })),
    input.mediaId,
    input.action
  );
}

async function applyChange(
  tx: Transaction,
  userId: string,
  input: ParsedInput,
  skipOrderWarning = false
): Promise<TrackingResult> {
  const [item] = await tx
    .select({ kind: works.kind, category: works.category })
    .from(works)
    .where(eq(works.id, input.mediaId));
  if (!item) throw new DomainError('This title was not found.', 404, 'not_found');
  if (['pause', 'resume'].includes(input.action) && item.kind !== 'movie' && item.kind !== 'show')
    throw new DomainError('Pause or resume tracking on the whole movie or show.');
  if (item.category !== 'screen' && ['watch', 'unwatch', 'progress', 'drop', 'restore'].includes(input.action))
    throw new DomainError('Use this medium’s activity controls.');
  if (
    (item.kind === 'show' || item.kind === 'season' || item.kind === 'collection') &&
    ['watch', 'unwatch', 'progress'].includes(input.action)
  )
    throw new DomainError('Use the bulk tracking action for a show, season or collection.');
  const state = await ensureProjection(tx, userId, input.mediaId);
  if (input.sourceEventId) {
    const [removed] = await tx
      .select()
      .from(removedTrackingSources)
      .where(
        and(
          eq(removedTrackingSources.userId, userId),
          eq(removedTrackingSources.source, input.source),
          eq(removedTrackingSources.sourceEventId, input.sourceEventId)
        )
      );
    if (removed)
      return {
        state,
        eventId: null,
        changed: false,
        progressChanged: false,
        duplicate: true,
        reviewRequired: false,
      };
    const [existing] = await tx
      .select({
        id: trackingEvents.id,
        mergedInto: trackingEvents.mergedInto,
        applied: trackingEvents.applied,
        reviewedAt: trackingEvents.reviewedAt,
        reviewReason: trackingEvents.reviewReason,
      })
      .from(trackingEvents)
      .where(
        and(
          eq(trackingEvents.userId, userId),
          eq(trackingEvents.source, input.source),
          eq(trackingEvents.sourceEventId, input.sourceEventId)
        )
      );
    if (existing)
      return {
        state,
        eventId: existing.mergedInto ?? existing.id,
        changed: false,
        progressChanged: false,
        duplicate: true,
        reviewRequired: !existing.mergedInto && !existing.applied && existing.reviewedAt === null,
        warning: existing.reviewedAt ? undefined : (existing.reviewReason ?? undefined),
      };
  }
  if (input.sequence && input.source === 'coast') {
    const entry = await sequenceEntry(userId, input.sequence, input.mediaId, tx);
    if (!entry) throw new DomainError('This sequence entry no longer exists.');
    if (input.action === 'watch' && state.watched && !entry.watched) input.rewatch = true;
  }
  // A manual completion in a rewatch is a new play, even though lifetime completion remains true.
  if (input.action === 'watch' && input.source === 'coast' && state.watched && !input.rewatch) {
    const [row] = await tx
      .select({ startedAt: rewatchBoundary(userId, sql`${input.mediaId}::uuid`) })
      .from(media)
      .where(eq(media.id, input.mediaId));
    if (row?.startedAt && (!state.lastWatchedAt || state.lastWatchedAt < new Date(row.startedAt)))
      input.rewatch = true;
  }
  const imported = input.source !== 'coast' && input.source !== 'playback';
  const occurredAtKnown = input.occurredAtKnown ?? (!imported || !!input.occurredAt);
  // A Trakt history ID establishes a separate occurrence after the duplicate
  // and tombstone checks above. Its arrival order says nothing about repeats.
  const distinctPlay = input.action === 'watch' && input.source === 'trakt' && !!input.sourceEventId?.includes(':history:');
  let resumeAt: Date | null = null;
  if (distinctPlay) {
    input.rewatch = false;
    const hasResume = hasResumePosition(state);
    if ((state.playCount || hasResume) && input.occurredAt) {
      // Use the applied seek, not tracking_state.updated_at (also changed by
      // favourites and imports). Read it alongside the first-play check.
      const [prior] = await tx.execute<{rewatch:boolean; resume_at:Date|null}>(sql`
        select exists(select 1 from tracking_events
          where user_id=${userId} and media_id=${input.mediaId} and action='watch' and applied
            and occurred_at<=${input.occurredAt}::timestamptz) as rewatch,
          ${hasResume ? sql`(select case when occurred_at_known then occurred_at end from tracking_events
            where user_id=${userId} and media_id=${input.mediaId} and action='progress' and applied
            order by created_at desc,id desc limit 1)` : sql`null`} as resume_at`);
      input.rewatch = state.playCount > 0 && prior.rewatch;
      if (prior.resume_at) resumeAt = new Date(prior.resume_at);
    }
  }
  const projected = projectTracking(state, {
    ...input, distinctPlay, resumeAt,
    occurredAt: occurredAtKnown
      ? input.occurredAt
        ? new Date(input.occurredAt)
        : new Date()
      : null,
  });
  const contradictory =
    imported &&
    projected.changed &&
    state.watched &&
    (input.action === 'unwatch' || (input.action === 'progress' && input.positionSeconds === 0))
      ? 'This imported change contradicts completed Coast history. Review it before applying.'
      : null;
  const warning = projected.changed
    ? (contradictory ?? (skipOrderWarning || (imported && input.action === 'watch') ? null : await warningFor(tx, userId, input, state)))
    : null;
  const reviewRequired = Boolean(warning && !input.acknowledged && imported);
  if (warning && !input.acknowledged && !imported) throw new AcknowledgementRequired(warning);
  // A manual position edit or completed playback supersedes every saved edition seek.
  if (
    ((input.source === 'coast' && input.action === 'progress' && !input.editionId) ||
      (input.source === 'playback' && input.action === 'watch' && input.positionSeconds === 0)) &&
    !reviewRequired
  )
    await tx
      .delete(editionProgress)
      .where(and(eq(editionProgress.userId, userId), eq(editionProgress.mediaId, input.mediaId)));
  // Preserve a source identity for no-op imports so reconnect/retry never counts it as new.
  if (!projected.changed && !input.sourceEventId && !input.sequence)
    return {
      state,
      eventId: null,
      changed: false,
      progressChanged: false,
      duplicate: false,
      reviewRequired: false,
    };
  const [event] = await tx
    .insert(trackingEvents)
    .values({
      userId,
      mediaId: input.mediaId,
      action: input.action,
      source: input.source,
      sourceEventId: input.sourceEventId,
      sequence: input.sequence,
      value: input.value,
      positionSeconds: input.positionSeconds,
      durationSeconds: input.durationSeconds,
      editionId: input.editionId,
      rewatch: input.rewatch ?? false,
      occurredAtKnown,
      occurredAt: input.occurredAt ? new Date(input.occurredAt) : new Date(),
      applied: !reviewRequired,
      reviewReason: reviewRequired ? warning : null,
    })
    .returning({ id: trackingEvents.id });
  if (reviewRequired)
    return {
      state,
      eventId: event.id,
      changed: false,
      progressChanged: false,
      duplicate: false,
      reviewRequired: true,
      warning: warning ?? undefined,
    };
  await tx
    .update(trackingState)
    .set({ ...projected.state, updatedAt: new Date() })
    .where(trackingKey(userId, input.mediaId));
  let removedQueueIds: string[] = [];
  // Starting a queued title also consumes queued season/show/collection parents.
  if (
    (projected.progressChanged && (projected.state.positionSeconds > 0 || input.action === 'watch')) ||
    (projected.changed && input.action === 'drop')
  ) {
    const removed = await tx
      .delete(upNext)
      .where(consumedQueueCondition(userId, input.mediaId))
      .returning({ mediaId: upNext.mediaId });
    removedQueueIds = removed.map((row) => row.mediaId);
  }
  if (input.editionId && (input.action === 'progress' || input.action === 'watch')) {
    const progress = {
      positionSeconds: projected.state.positionSeconds,
      durationSeconds: projected.state.durationSeconds,
      updatedAt: new Date(),
    };
    await tx
      .insert(editionProgress)
      .values({ userId, mediaId: input.mediaId, editionId: input.editionId, ...progress })
      .onConflictDoUpdate({
        target: [editionProgress.userId, editionProgress.mediaId, editionProgress.editionId],
        set: progress,
      });
  }
  return {
    state: projected.state,
    trackingStatusChanged: (state.dropped || state.paused) !== (projected.state.dropped || projected.state.paused),
    removedQueueIds,
    eventId: event.id,
    changed: projected.changed,
    progressChanged: projected.progressChanged,
    duplicate: false,
    reviewRequired: false,
  };
}

export async function refreshAncestors(
  tx: Transaction,
  userId: string,
  ids: string[],
  { source = 'coast', rebuilding = false }: { source?: string; rebuilding?: boolean } = {}
) {
  if (!ids.length) return;
  const preserveTrackingStatus = rebuilding || (source !== 'coast' && source !== 'playback');
  // An episode counts for every show it is in, so also for the one it is linked to.
  const changed = await tx.select().from(showEpisodes).where(and(
    inArray(showEpisodes.mediaId, ids), eq(showEpisodes.isSpecial, false), sql`${showEpisodes.seasonNumber}>0`,
  ));
  const parents = new Map<string, 'show' | 'season'>();
  for (const episode of changed) {
    parents.set(episode.showId, 'show');
    if (episode.seasonId) parents.set(episode.seasonId, 'season');
  }
  const orderedParents = [...parents].sort(([leftId,leftKind],[rightId,rightKind]) =>
    (leftKind === 'show' ? 0 : 1) - (rightKind === 'show' ? 0 : 1) || leftId.localeCompare(rightId)
  );
  if (orderedParents.length) {
    // SHARE fences membership import, including first-ever projections.
    // Acquire every show lock before season locks in the same stable order.
    const parentIds = sql.join(orderedParents.map(([id]) => sql`${id}::uuid`), sql`,`);
    await tx.execute(sql`select id from media where id in (${parentIds})
      order by (kind='show') desc,id for share`);
    if (source === 'trakt' || source === 'jellyfin' || rebuilding) {
      // Provider imports preserve paused/dropped state. Aggregate each affected
      // parent once without a separate projection round trip for every season.
      await tx.execute(sql`
        with children as (
          select show_id as parent,media_id from show_episodes
            where show_id in (${parentIds}) and not is_special and season_number>0
          union all
          select season_id,media_id from episodes
            where season_id in (${parentIds}) and not is_special and season_number>0
        ), totals as (
          select p.id,count(m.id) as total,count(m.id) filter(where t.watched) as completed,
            min(coalesce(t.play_count,0)) filter(where m.id is not null) as plays,max(t.last_watched_at) as latest
          from media p left join children c on c.parent=p.id
          left join media m on m.id=c.media_id and not m.catalogue_excluded
          left join tracking_state t on t.user_id=${userId} and t.media_id=m.id
          where p.id in (${parentIds}) group by p.id
        )
        insert into tracking_state(user_id,media_id,total_episodes,completed_episodes,watched,play_count,last_watched_at)
          select ${userId}::uuid,id,total,completed,total>0 and completed=total,
            ${rebuilding ? sql`coalesce(plays,0)` : source === 'jellyfin' ? sql`(total>0 and completed=total)::int`
              : sql`case when total>0 and completed=total then plays else 0 end`},
            latest from totals
        on conflict(user_id,media_id) do update set
          total_episodes=excluded.total_episodes, completed_episodes=excluded.completed_episodes,
          watched=excluded.watched,
          play_count=${rebuilding ? sql`excluded.play_count` : source === 'jellyfin'
            ? sql`tracking_state.play_count+(excluded.watched and not tracking_state.watched)::int`
            : sql`greatest(tracking_state.play_count,excluded.play_count)`},
          last_watched_at=${rebuilding ? sql`excluded.last_watched_at` : sql`coalesce(excluded.last_watched_at,tracking_state.last_watched_at)`},
          updated_at=now()`);
      return refreshCollections(tx, userId, [...ids, ...parents.keys()], rebuilding, true);
    }
  }
  const restoredParents: string[] = [];
  for (const [parentId, kind] of orderedParents) {
    const existing = await ensureProjection(tx, userId, parentId);
    const members = kind === 'show' ? showEpisodes : episodes;
    const [children] = await tx
      .select({
        total: sql<number>`count(*)::int`,
        completed: sql<number>`count(*) filter(where ${trackingState.watched})::int`,
        minimumPlayCount: sql<number>`coalesce(min(coalesce(${trackingState.playCount},0)),0)::int`,
        lastWatchedAt: sql<Date | null>`max(${trackingState.lastWatchedAt})`.mapWith(trackingState.lastWatchedAt),
      })
      .from(members)
      .innerJoin(media, and(eq(media.id, members.mediaId), eq(media.catalogueExcluded, false)))
      .leftJoin(
        trackingState,
        and(eq(trackingState.mediaId, members.mediaId), eq(trackingState.userId, userId))
      )
      .where(
        and(
          eq(kind === 'show' ? members.showId : members.seasonId, parentId),
          eq(members.isSpecial, false),
          sql`${members.seasonNumber}>0`
        )
      );
    const total = children.total;
    const completed = children.completed;
    const watched = total > 0 && completed === total;
    const dropped = preserveTrackingStatus && existing.dropped;
    let playCount = existing.playCount;
    if (rebuilding) playCount = children.minimumPlayCount;
    else if (watched && !existing.watched) playCount++;
    const lastWatchedAt = children.lastWatchedAt ?? (rebuilding ? null : existing.lastWatchedAt);
    await tx
      .update(trackingState)
      .set({
        totalEpisodes: total,
        completedEpisodes: completed,
        watched,
        dropped,
        playCount,
        lastWatchedAt,
        updatedAt: new Date(),
      })
      .where(trackingKey(userId, parentId));
    if (existing.dropped && !dropped && !existing.paused) restoredParents.push(parentId);
  }
  await refreshCollections(tx, userId, [...ids, ...parents.keys()], rebuilding, source==='trakt'||source==='jellyfin');
  if (restoredParents.length) {
    const { enqueueTraktChangeInTransaction } = await import('#lib/sync/changes.server.js');
    for (const mediaId of restoredParents)
      await enqueueTraktChangeInTransaction(tx, userId, { mediaId, category: 'trackingStatus', remove: true });
  }
}

async function refreshCollections(
  tx: Transaction,
  userId: string,
  changedIds: string[],
  rebuilding = false,
  batch = false
) {
  let frontier = changedIds;
  let nested = false;
  const ancestors = new Set<string>();
  while (frontier.length) {
    const relationships = await tx
      .select({ id: mediaRelationships.parentId })
      .from(mediaRelationships)
      .where(
        and(
          inArray(mediaRelationships.childId, frontier),
          inArray(mediaRelationships.kind, ['collection', 'franchise'])
        )
      );
    if (ancestors.size && relationships.length) nested = true;
    frontier = [];
    for (const { id } of relationships) {
      if (ancestors.has(id)) continue;
      ancestors.add(id);
      frontier.push(id);
    }
  }
  // A flat set of parent collections is independent. Nested franchises
  // still need the ordered walk below to observe child changes first.
  if (batch && !rebuilding && !nested && ancestors.size>0) {
    const members = sql.join([...ancestors].map(id=>sql`${id}::uuid`),sql`,`);
    await tx.execute(sql`
      with totals as (
        select r.parent_id, bool_and(coalesce(t.watched,false)) as watched, max(t.last_watched_at) as latest
        from media_relationships r left join tracking_state t on t.user_id=${userId} and t.media_id=r.child_id
        where r.parent_id in (${members}) and r.kind in ('collection','franchise')
        group by r.parent_id
      )
      insert into tracking_state(user_id,media_id,watched,play_count,last_watched_at)
        select ${userId}::uuid,parent_id,watched,watched::int,latest from totals order by parent_id
      on conflict(user_id,media_id) do update set watched=excluded.watched,dropped=false,
        play_count=tracking_state.play_count+(excluded.watched and not tracking_state.watched)::int,
        last_watched_at=coalesce(excluded.last_watched_at,tracking_state.last_watched_at),updated_at=now()`);
    return;
  }
  const visited = new Set<string>();
  const update = async (id: string): Promise<void> => {
    if (visited.has(id)) return;
    visited.add(id);
    const relationships = await tx
      .select()
      .from(mediaRelationships)
      .where(
        and(
          eq(mediaRelationships.parentId, id),
          inArray(mediaRelationships.kind, ['collection', 'franchise'])
        )
      );
    for (const relationship of relationships)
      if (ancestors.has(relationship.childId)) await update(relationship.childId);
    const children = relationships.length
      ? (await tx
          .select({
            total: sql<number>`count(*)::int`,
            completed: sql<number>`count(*) filter(where ${trackingState.watched})::int`,
            minimumPlayCount: sql<number>`coalesce(min(coalesce(${trackingState.playCount},0)),0)::int`,
            lastWatchedAt: sql<Date | null>`max(${trackingState.lastWatchedAt})`.mapWith(trackingState.lastWatchedAt),
          })
          .from(trackingState)
          .where(
            and(
              eq(trackingState.userId, userId),
              inArray(
                trackingState.mediaId,
                relationships.map((relationship) => relationship.childId)
              )
            )
          ))[0]
      : {total:0,completed:0,minimumPlayCount:0,lastWatchedAt:null};
    const existing = await ensureProjection(tx, userId, id);
    const watched =
      relationships.length > 0 &&
      children.total === new Set(relationships.map((relationship) => relationship.childId)).size &&
      children.completed === children.total;
    const lastWatchedAt = children.lastWatchedAt ?? (rebuilding ? null : existing.lastWatchedAt);
    await tx
      .update(trackingState)
      .set({
        watched,
        dropped: rebuilding ? existing.dropped : false,
        playCount: rebuilding
          ? children.minimumPlayCount
          : !existing.watched && watched
            ? existing.playCount + 1
            : existing.playCount,
        lastWatchedAt,
        updatedAt: new Date(),
      })
      .where(trackingKey(userId, id));
  };
  for (const id of ancestors) await update(id);
}

/** Services accept source identities only from trusted server callers; public routes must set source=coast. */
export async function track(userId: string, raw: TrackingInput): Promise<TrackingResult> {
  return getDb().transaction((tx) => trackInTransaction(tx, userId, raw));
}

/** Join an existing Coast transaction, e.g. request + saved intent + durable outbox. */
export async function trackInTransaction(
  tx: Transaction,
  userId: string,
  raw: TrackingInput
): Promise<TrackingResult> {
  v.parse(uuidSchema, userId);
  const input = v.parse(trackingInputSchema, raw);
  if(['collect','watchlist','favourite'].includes(input.action))input.mediaId=await sharedGameId(tx,input.mediaId);
  await requireWorkFeature(tx,userId,input.mediaId);
  if (
    input.source === 'coast' &&
    input.occurredAt &&
    new Date(input.occurredAt).getTime() > Date.now()
  )
    throw new DomainError('Choose a watch date in the past or now.');
  if (input.action === 'progress' && input.positionSeconds === undefined)
    throw new DomainError('A progress position is required.');
  if (
    input.positionSeconds !== undefined &&
    input.durationSeconds !== undefined &&
    input.durationSeconds > 0 &&
    input.positionSeconds > input.durationSeconds + 5
  )
    throw new DomainError('Progress cannot be beyond the end of the video.');
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId}, 0))`);
  const result = await applyChange(tx, userId, input);
  // A historical play changes parent play counts even when resume stays put.
  if ((result.progressChanged || (input.action === 'watch' && result.changed)) && !result.duplicate && !result.reviewRequired)
    await refreshAncestors(tx, userId, [input.mediaId], { source: input.source });
  if (result.changed && !result.reviewRequired && !result.duplicate) {
    const { emitWebhook } = await import('#lib/server/public-api/webhooks.server.js');
    await emitWebhook(
      tx,
      userId,
      ['collect', 'watchlist', 'favourite'].includes(input.action)
        ? 'relationship.changed'
        : 'tracking.changed',
      {
        workId: input.mediaId,
        action: input.action,
        ...(input.value !== undefined ? { value: input.value } : {}),
        ...(input.positionSeconds !== undefined ? { positionSeconds: input.positionSeconds } : {}),
      }
    );
  }
  return result;
}
export const bulkTrackingInputSchema = v.object({
  sequence: v.optional(sequenceContextSchema),
  mediaId: uuidSchema,
  action: v.picklist(['watch', 'unwatch', 'progress']),
  occurredAt: v.optional(v.pipe(v.string(), v.isoTimestamp())),
  rewatch: v.optional(v.boolean()),
  includeSpecials: v.optional(v.boolean(), false),
  onReleaseDate: v.optional(v.boolean(), false),
  acknowledged: v.optional(v.boolean(), false),
});
export async function bulkTrack(userId: string, raw: v.InferInput<typeof bulkTrackingInputSchema>) {
  return getDb().transaction((tx) => bulkTrackInTransaction(tx, userId, raw));
}
export async function bulkTrackInTransaction(
  tx: Transaction,
  userId: string,
  raw: v.InferInput<typeof bulkTrackingInputSchema>
) {
  v.parse(uuidSchema, userId);
  const input = v.parse(bulkTrackingInputSchema, raw);
  await requireWorkFeature(tx,userId,input.mediaId);
  if (input.occurredAt && new Date(input.occurredAt).getTime() > Date.now())
    throw new DomainError('Choose a watch date in the past or now.');
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId}, 0))`);
  const [parent] = await tx.select().from(media).where(eq(media.id, input.mediaId));
  if (!parent || !['show', 'season', 'collection'].includes(parent.kind))
    throw new DomainError('Choose a show, season or collection for bulk tracking.');
  const sequenceCensus = input.sequence ? await sequenceEntries(userId, input.sequence, tx) : [];
  let scopedEntries = sequenceCensus;
  if (input.sequence) {
    const prefix = input.sequence.entryId;
    if (input.sequence.kind === 'playlist') v.parse(uuidSchema, prefix.split('/')[0]);
    const [root] =
      input.sequence.kind === 'playlist'
        ? await tx
            .select()
            .from(listItems)
            .where(eq(listItems.id, prefix.split('/')[0]))
        : [];
    const matches =
      prefix.endsWith('/' + input.mediaId) ||
      (input.sequence.kind === 'collection' && prefix === input.mediaId) ||
      (root?.mediaId === input.mediaId && prefix === root.id);
    if (!matches) throw new DomainError('This sequence target no longer exists.');
    scopedEntries = scopedEntries.filter((entry) => entry.entryId.startsWith(prefix + '/'));
  }
  let ids = input.sequence
    ? [...new Set(scopedEntries.map((entry) => entry.mediaId))]
    : await bulkTargets(tx, input.mediaId, input.includeSpecials);
  const dates = new Map<string, string>();
  if (input.onReleaseDate) {
    if (input.action !== 'watch') throw new DomainError('Release dates only apply to watches.');
    const config = await getConfig(tx);
    const rows = ids.length
      ? await tx
          .select({ id: media.id, date: effectiveReleaseDate(sql`${media.id}`,config.metadataSource) })
          .from(media)
          .where(inArray(media.id, ids))
      : [];
    const today = new Date().toISOString().slice(0, 10);
    for (const row of rows)
      if (row.date && row.date <= today) dates.set(row.id, `${row.date}T00:00:00.000Z`);
    ids = ids.filter((id) => dates.has(id));
    scopedEntries = scopedEntries.filter((entry) => dates.has(entry.mediaId));
  }
  if (!ids.length)
    throw new DomainError(
      'No titles or episodes are available to track yet. Add titles or refresh the metadata first.'
    );
  const existing = await tx
    .select()
    .from(trackingState)
    .where(and(eq(trackingState.userId, userId), inArray(trackingState.mediaId, ids)));
  if (
    input.action === 'unwatch' &&
    !input.acknowledged &&
    existing.some((state) => state.watched || state.positionSeconds > 0)
  )
    throw new AcknowledgementRequired(
      `Mark ${ids.length} ${parent.kind === 'collection' ? 'titles and episodes' : 'episodes'} unwatched?`
    );
  const collectionEntries =
    !input.sequence && parent.kind === 'collection' && input.action === 'watch'
      ? await sequenceEntries(userId, { kind: 'collection', id: parent.id }, tx)
      : [];
  const firstUnwatched = new Map<string, SequenceEntry>();
  for (const entry of collectionEntries)
    if (!entry.watched && !firstUnwatched.has(entry.mediaId)) firstUnwatched.set(entry.mediaId, entry);
  const targets = input.sequence
    ? scopedEntries.map((entry) => ({ mediaId: entry.mediaId, entry }))
    : ids.map((mediaId) => ({
        mediaId,
        entry: firstUnwatched.get(mediaId),
      }));
  const results: TrackingResult[] = [];
  for (const { mediaId, entry } of targets) {
    results.push(
      await applyChange(
        tx,
        userId,
        {
          mediaId,
          action: input.action,
          positionSeconds: input.action === 'progress' ? 0 : undefined,
          occurredAt: dates.get(mediaId) ?? input.occurredAt,
          rewatch: input.rewatch,
          source: 'coast',
          acknowledged: true,
          sequence: entry
            ? {
                kind: input.sequence?.kind ?? 'collection',
                id: input.sequence?.id ?? parent.id,
                entryId: entry.entryId,
              }
            : undefined,
        },
        true
      )
    );
  }
  const events = results.flatMap((result, index) =>
    result.changed && result.eventId
      ? [{ mediaId: targets[index].mediaId, eventId: result.eventId, action: input.action }]
      : []
  );
  const changedIds = events.map((event) => event.mediaId);
  if (changedIds.length) await refreshAncestors(tx, userId, changedIds);
  return { changed: changedIds.length, total: targets.length, events };
}

async function bulkTargets(
  tx: Transaction,
  mediaId: string,
  includeSpecials: boolean
): Promise<string[]> {
  const visited = new Set<string>();
  const leaves = new Set<string>();
  const walk = async (id: string): Promise<void> => {
    if (visited.has(id)) return;
    visited.add(id);
    const [item] = await tx.select({ kind: media.kind }).from(media).where(eq(media.id, id));
    if (!item) return;
    if (item.kind === 'movie') {
      leaves.add(id);
      return;
    }
    if (item.kind === 'episode') {
      const [episode] = await tx.select().from(episodes).where(eq(episodes.mediaId, id));
      if (includeSpecials || !episode?.isSpecial) leaves.add(id);
      return;
    }
    if (item.kind === 'show' || item.kind === 'season') {
      const members = item.kind === 'show' ? showEpisodes : episodes;
      const children = await tx
        .select({ id: members.mediaId })
        .from(members)
        .where(
          and(
            eq(item.kind === 'show' ? members.showId : members.seasonId, id),
            includeSpecials || (item.kind === 'season' && id === mediaId)
              ? undefined
              : eq(members.isSpecial, false)
          )
        )
        .orderBy(asc(members.seasonNumber), asc(members.episodeNumber));
      children.forEach((child) => leaves.add(child.id));
      return;
    }
    const children = await tx
      .select({ id: mediaRelationships.childId })
      .from(mediaRelationships)
      .where(
        and(
          eq(mediaRelationships.parentId, id),
          inArray(mediaRelationships.kind, ['collection', 'franchise'])
        )
      )
      .orderBy(asc(mediaRelationships.position));
    for (const child of children) await walk(child.id);
  };
  await walk(mediaId);
  return [...leaves];
}
export async function getTracking(userId: string, mediaId: string) {
  v.parse(uuidSchema, userId);
  v.parse(uuidSchema, mediaId);
  const [state] = await getDb().select().from(trackingState).where(trackingKey(userId, mediaId));
  return state ?? { ...emptyTrackingState(), userId, mediaId };
}
export async function getHistory(
  userId: string,
  options: { mediaId?: string; before?: string; limit?: number; reviewOnly?: boolean } = {}
) {
  v.parse(uuidSchema, userId);
  if (options.mediaId) v.parse(uuidSchema, options.mediaId);
  const limit = Math.max(1, Math.min(100, options.limit ?? 50));
  if (options.before && !Number.isFinite(new Date(options.before).getTime()))
    throw new DomainError('Invalid history cursor.');
  return getDb()
    .select({
      event: trackingEvents,
      title: media.title,
      kind: media.kind,
      posterPath: media.posterPath,
    })
    .from(trackingEvents)
    .innerJoin(media, eq(media.id, trackingEvents.mediaId))
    .where(
      and(
        eq(trackingEvents.userId, userId),
        isNull(trackingEvents.mergedInto),
        options.mediaId ? eq(trackingEvents.mediaId, options.mediaId) : undefined,
        options.before
          ? sql`${trackingEvents.occurredAt} < ${new Date(options.before)}`
          : undefined,
        options.reviewOnly
          ? and(eq(trackingEvents.applied, false), isNull(trackingEvents.reviewedAt))
          : undefined
      )
    )
    .orderBy(desc(trackingEvents.occurredAt), desc(trackingEvents.id))
    .limit(limit);
}

/** Rebuild only viewing fields; saved lists, favourites and drop choices are independent. */
export async function rebuildHistoryInTransaction(
  tx: Transaction,
  userId: string,
  mediaIds: string[],
  removed: (typeof trackingEvents.$inferSelect)[] = [],
  clearPlayCount = false,
  preserveImportedCounts = false
) {
  // Bound the replay working set. Keep each title's event order and rebuild
  // parents after all changed children have their final projections.
  const ids = [...new Set(mediaIds)].sort();
  const removedByTitle = Map.groupBy(removed.filter(event => event.applied && event.source !== APART), event => event.mediaId);
  // A season removal often leaves few or no events. Process those titles
  // together, falling back to smaller reads for heavily replayed titles.
  const titleLimit = 1000;
  const eventLimit = 1800;
  for (let offset = 0; offset < ids.length; offset += titleLimit) {
    const batch = ids.slice(offset, offset + titleLimit);
    await tx.insert(trackingState).values(batch.map(mediaId => ({userId, mediaId}))).onConflictDoNothing();
    const states = await tx.select().from(trackingState).where(and(eq(trackingState.userId,userId),
      inArray(trackingState.mediaId,batch))).orderBy(asc(trackingState.mediaId)).for('update');
    const read = (keys: string[]) => tx.select().from(trackingEvents).where(and(eq(trackingEvents.userId,userId),
      inArray(trackingEvents.mediaId,keys),eq(trackingEvents.applied,true),moves(sql`${trackingEvents}`)))
      .orderBy(asc(trackingEvents.createdAt),asc(trackingEvents.id));
    const probe = batch.length > 100 ? await read(batch).limit(eventLimit + 1) : undefined;
    const size = probe && probe.length <= eventLimit ? batch.length : 100;
    for (let start = 0; start < states.length; start += size) {
      const window = states.slice(start, start + size);
      const history = probe && size === batch.length ? probe : await read(window.map(state => state.mediaId));
      const eventsByTitle = Map.groupBy(history, event => event.mediaId);
      const replay = (history: (typeof trackingEvents.$inferSelect)[]) => {
        let resumeAt: Date | null = null;
        return history.reduce((state, event) => {
          const occurredAt = event.occurredAtKnown ? event.occurredAt : null;
          if (event.action === 'progress') resumeAt = occurredAt;
          return projectTracking(state, {
            action: event.action,
            value: event.value ?? undefined,
            rewatch: event.rewatch,
            distinctPlay: event.source === 'trakt' && !!event.sourceEventId?.includes(':history:'),
            positionSeconds: event.positionSeconds ?? undefined,
            durationSeconds: event.durationSeconds ?? undefined,
            occurredAt, resumeAt: hasResumePosition(state) ? resumeAt : null,
          }).state;
        }, emptyTrackingState());
      };
      const reset: string[] = [];
      const updates = window.map(previous => {
        const {mediaId} = previous;
        const events = eventsByTitle.get(mediaId) ?? [];
        const state = replay(events);
        const deleted = removedByTitle.get(mediaId) ?? [];
        // Preserve the surplus from cumulative provider counts unless the
        // imported summary itself was explicitly removed.
        if (!clearPlayCount && (preserveImportedCounts || !deleted.some(event => event.action === 'watch' && event.source === 'jellyfin'))) {
          const original = replay([...events, ...deleted].sort(
            (a,b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id)));
          state.playCount += Math.max(0, previous.playCount - original.playCount);
        }
        if (!preserveImportedCounts || clearPlayCount || state.positionSeconds !== previous.positionSeconds) reset.push(mediaId);
        return {mediaId, watched: state.watched, plays: state.playCount, position: state.positionSeconds,
          duration: state.durationSeconds ?? previous.durationSeconds, latest: state.lastWatchedAt};
      });
      await tx.execute(sql`update tracking_state s set watched=b.watched,play_count=b.plays,
        position_seconds=b.position,duration_seconds=b.duration,last_watched_at=b.latest,updated_at=now()
        from jsonb_to_recordset(${JSON.stringify(updates)}::text::jsonb)
          b("mediaId" uuid,watched boolean,plays integer,position real,duration real,latest timestamptz)
        where s.user_id=${userId} and s.media_id=b."mediaId"`);
      if (reset.length) await tx.delete(editionProgress)
        .where(and(eq(editionProgress.userId,userId),inArray(editionProgress.mediaId,reset)));
    }
  }
  await refreshAncestors(tx, userId, mediaIds, { rebuilding: true });
}

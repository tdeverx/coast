import { requireWorkFeature } from '#lib/server/features.js';
import { and, eq, sql, type SQL } from 'drizzle-orm';
import * as v from 'valibot';
import { getDb, type Database } from '../../server/db';
import { media, rewatches, trackingState } from '../../server/db/schema';
import { DomainError } from '../errors';
import { moves } from './apart';

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/** A viewing boundary, never a mutation of canonical watched history. */
export function rewatchBoundary(userId: string | SQL, mediaId: SQL) {
  return sql<Date | null>`(select max(r.started_at) from rewatches r where r.user_id=${userId}
    and r.media_id=any(array(
      select ${mediaId}::uuid
      union all
      select parent.id from show_episodes rewatch_episode
        cross join lateral (values (rewatch_episode.show_id), (rewatch_episode.season_id)) parent(id)
        where rewatch_episode.media_id=${mediaId}
      union all
      select rewatch_season.media_id from show_seasons rewatch_season where rewatch_season.show_id=${mediaId}
      union all
      select rewatch_parent.show_id from show_seasons rewatch_parent where rewatch_parent.media_id=${mediaId}
    )))`;
}
export function rewatchFields(
  userId: string | SQL,
  mediaId: SQL,
  state = sql`tracking_state`,
  boundary: SQL = rewatchBoundary(userId, mediaId)
) {
  return {
    watched: sql<boolean>`coalesce(${state}.watched,false) and (${boundary} is null or ${state}.last_watched_at >= ${boundary})`,
    progress: sql<number>`case when ${boundary} is null then coalesce(${state}.position_seconds,0)
      else coalesce((select case when event.action='progress' then event.position_seconds else 0 end
        from tracking_events event where event.user_id=${userId} and event.media_id=${mediaId}
          and event.applied and event.occurred_at_known and event.occurred_at>=${boundary}
          and event.action in ('progress','watch','unwatch') and ${moves(sql`event`)}
        order by event.occurred_at desc,event.id desc limit 1),0) end`,
  };
}

/** Expand the user's rewatch roots once when projecting a large set of tracking rows. */
export function rewatchBoundaries(userId: string) {
  return sql`select target.id as media_id, max(r.started_at) as started_at
    from rewatches r cross join lateral (
      select r.media_id as id
      union all
      select child.media_id from show_episodes child where child.show_id=r.media_id
      union all
      select child.media_id from episodes child where child.season_id=r.media_id
      union all
      select child.media_id from show_seasons child where child.show_id=r.media_id
      union all
      select child.show_id from show_seasons child where child.media_id=r.media_id
    ) target
    where r.user_id=${userId}
    group by target.id`;
}
export async function setRewatch(userId: string, raw: unknown) {
  const input = v.parse(
    v.object({
      mediaId: v.pipe(v.string(), v.uuid()),
      startedAt: v.nullable(v.pipe(v.string(), v.isoTimestamp())),
    }),
    raw
  );
  const startedAt = input.startedAt ? new Date(input.startedAt) : null;
  if (startedAt && startedAt.getTime() > Date.now())
    throw new DomainError('Choose a start date in the past or now.');
  const db = getDb();
  const [item] = await db
    .select({ kind: media.kind })
    .from(media)
    .where(eq(media.id, input.mediaId));
  if (!item || !['movie', 'show', 'season', 'episode', 'collection'].includes(item.kind))
    throw new DomainError('This title cannot be rewatched.');
  await db.transaction(async (tx) => {
    // Clearing remains available after a medium is disabled, but all boundary
    // writes share the policy/account order held by bulk tracking's census.
    if (startedAt) await requireWorkFeature(tx,userId,input.mediaId);
    else await tx.execute(sql`select coast_lock_feature_policy(${userId}::uuid)`);
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId}, 0))`);
    await writeRewatchBoundary(tx, userId, input.mediaId, item.kind, startedAt);
    const { enqueueTraktChangeInTransaction } = await import('#lib/sync/changes.server.js');
    if (startedAt) {
      const [restored] = await tx.update(trackingState).set({ dropped: false })
        .where(and(eq(trackingState.userId, userId), eq(trackingState.mediaId, input.mediaId), eq(trackingState.dropped, true)))
        .returning({ paused: trackingState.paused });
      if (restored && !restored.paused) {
        await enqueueTraktChangeInTransaction(tx, userId, { mediaId: input.mediaId, category: 'trackingStatus', remove: true });
      }
    }
    await enqueueTraktChangeInTransaction(tx, userId, {
      mediaId: input.mediaId, category: 'rewatch', occurredAt: startedAt?.toISOString(), remove: !startedAt,
    });
  });
}

/** Remote boundaries only change how progress is counted. */
export async function writeRewatchBoundary(
  tx: Transaction, userId: string, mediaId: string, kind: string, startedAt: Date | null
) {
  if (!startedAt) {
    await tx.delete(rewatches).where(and(eq(rewatches.userId, userId), eq(rewatches.mediaId, mediaId)));
    return;
  }
  // A whole-show run supersedes old season/episode boundaries.
  if (kind === 'show')
    await tx.delete(rewatches).where(and(
      eq(rewatches.userId, userId),
      sql`${rewatches.mediaId} in (select media_id from show_seasons where show_id=${mediaId} union select media_id from show_episodes where show_id=${mediaId})`
    ));
  await tx.insert(trackingState).values({ userId, mediaId }).onConflictDoNothing();
  await tx.insert(rewatches).values({ userId, mediaId, startedAt })
    .onConflictDoUpdate({ target: [rewatches.userId, rewatches.mediaId], set: { startedAt } });
}

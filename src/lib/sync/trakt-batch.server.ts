import { and, eq, sql } from 'drizzle-orm';
import * as v from 'valibot';
import { refreshAncestors, trackingInputSchema } from '#lib/core/tracking/service.server.js';
import { ratingInputSchema } from '#lib/core/ratings/service.server.js';
import { emptyTrackingState, projectTracking } from '#lib/core/tracking/state.js';
import { traktAllows } from '#lib/providers/trakt/access.js';
import type { TraktRecord } from '#lib/providers/trakt/adapter.server.js';
import { providerConnections, ratings, syncValues, trackingEvents, trackingState, watchProviderLinks } from '#lib/server/db/schema.js';
import { traktPlayReference, type WatchTransaction } from './watch-links.server';

export type Observation = { mediaId: string; record: TraktRecord; generation: string; runtimeMinutes?: number | null };
export const freshCategories = ['history', 'progress', 'collection', 'ratings', 'watchlist', 'trackingStatus'] as const;
export type FreshCategory = typeof freshCategories[number];
// Four provider pages of distinct titles. Keep the independent observation
// limit as the ceiling when several feeds or repeated plays share a batch.
export const maxItems = 1000;
export const maxObservations = 1800;

function pendingWrites() {
  return {
    states: new Map<string, typeof trackingState.$inferInsert>(),
    events: [] as (typeof trackingEvents.$inferInsert)[],
    links: [] as (typeof watchProviderLinks.$inferInsert)[],
    ratings: [] as (typeof ratings.$inferInsert)[],
    values: [] as (typeof syncValues.$inferInsert)[],
    ancestors: new Set<string>(),
  };
}

/** Validate each feed independently before writing. A rejected feed keeps its
 * original staged records for ordinary conflict resolution. Never let a new
 * collection or resume row get ahead of an unresolved history decision. */
export async function applyFreshGroups(tx: WatchTransaction, userId: string, connectionId: string,
  groups: Partial<Record<FreshCategory, readonly Observation[]>>,
  lockedOwner?: { accountId: string | null; generation: string; settings: typeof providerConnections.$inferSelect.settings }) {
  const accepted = new Set<FreshCategory>();
  const feeds = Object.values(groups);
  if (feeds.some(rows => rows.length > maxItems) || feeds.reduce((n, rows) => n + rows.length, 0) > maxObservations)
    return accepted;
  const owner = lockedOwner ?? (await tx.select({
    accountId: providerConnections.syncAccountId,
    generation: providerConnections.accountGeneration,
    settings: providerConnections.settings,
  }).from(providerConnections).where(and(
    eq(providerConnections.id, connectionId), eq(providerConnections.userId, userId),
    eq(providerConnections.status, 'connected')
  )).for('update'))[0];
  if (!owner?.accountId) return accepted;
  const batch = pendingWrites();
  for (const category of freshCategories) {
    const rows = groups[category];
    if (!rows?.length) continue;
    if (!traktAllows(owner.settings, 'import', category) || rows.some(row => row.generation !== owner.generation))
      return new Set<FreshCategory>();
    if (await stageFresh(tx, userId, connectionId, owner.accountId, category, rows, batch)) accepted.add(category);
    else if (category === 'history') break;
  }
  if (batch.events.length) await tx.insert(trackingEvents).values(batch.events);
  if (batch.states.size) {
    const projections = [...batch.states.values()];
    const plays = projections.filter(row => batch.ancestors.has(row.mediaId));
    const flags = projections.filter(row => !batch.ancestors.has(row.mediaId));
    // A collected or watchlisted episode can still have empty viewing state.
    // Merge only into an untouched projection, preserving unrelated flags.
    if (plays.length) {
      const saved = await tx.insert(trackingState).values(plays).onConflictDoUpdate({
        target: [trackingState.userId,trackingState.mediaId],
        set: {
          watched: sql`excluded.watched`, playCount: sql`excluded.play_count`,
          positionSeconds: sql`excluded.position_seconds`, durationSeconds: sql`excluded.duration_seconds`,
          lastWatchedAt: sql`excluded.last_watched_at`, updatedAt: new Date(),
          collected: sql`tracking_state.collected or excluded.collected`,
          watchlist: sql`tracking_state.watchlist or excluded.watchlist`,
        },
        setWhere: emptyViewingState(sql`tracking_state`),
      }).returning({id:trackingState.mediaId});
      if (saved.length !== plays.length) throw new Error('Viewing activity changed during the import. Retry the batch.');
    }
    if (flags.length) await tx.insert(trackingState).values(flags).onConflictDoUpdate({ target: [trackingState.userId, trackingState.mediaId], set: {
      collected: sql`tracking_state.collected or excluded.collected`,
      watchlist: sql`tracking_state.watchlist or excluded.watchlist`,
      dropped: sql`tracking_state.dropped or excluded.dropped`, updatedAt: new Date(),
    } });
  }
  if (batch.links.length) await tx.insert(watchProviderLinks).values(batch.links);
  if (batch.ancestors.size) await refreshAncestors(tx, userId, [...batch.ancestors], { source: 'trakt' });
  if (batch.ratings.length) await tx.insert(ratings).values(batch.ratings);
  if (batch.values.length) await tx.insert(syncValues).values(batch.values);
  return accepted;
}

function emptyViewingState(t: ReturnType<typeof sql>) {
  return sql`not ${t}.watched and ${t}.play_count=0 and ${t}.position_seconds=0
    and ${t}.duration_seconds is null and ${t}.last_watched_at is null and not ${t}.dropped and not ${t}.paused`;
}

async function stageFresh(tx: WatchTransaction, userId: string, connectionId: string, accountId: string,
  category: FreshCategory, rows: readonly Observation[], batch: ReturnType<typeof pendingWrites>) {
  const progress = category === 'progress';
  const watchlist = category === 'watchlist';
  const history = category === 'history';
  const eligible = sql`exists(select 1 from sync_accounts where id=${accountId} and user_id=${userId} and provider='trakt')
      and coast_category_enabled(${userId}::uuid,'screen')
      and not exists(select 1 from api_webhooks where user_id=${userId} and enabled)
      and not exists(select 1 from provider_connections c join provider_instances p on p.id=c.instance_id
        where c.user_id=${userId} and c.id<>${connectionId} and c.status='connected' and p.enabled
          and (p.provider='trakt' or (${history || progress} and p.provider='jellyfin')))`;

  const priorDecision = sql`exists (select 1 from sync_values v join provider_connections c on c.id=v.connection_id
            where c.user_id=${userId} and v.media_id=i.id and v.category=${category})
          or exists (select 1 from outbox_actions a where a.user_id=${userId} and a.state in ('pending','running')
            and a.payload->>'mediaId'=i.id::text and a.payload->>'category'=${category})`;

  if (category === 'ratings') {
    // A first rating has no tracking event. Preserve the ordinary path for
    // local edits, competing destinations, prior decisions and webhooks.
    const entries = rows.map(({mediaId, record}) => v.safeParse(ratingInputSchema,
      { mediaId, value: typeof record.rating === 'number' ? record.rating / 2 : null }));
    const values = entries.flatMap(entry => entry.success && entry.output.value !== null
      ? [{ userId, mediaId: entry.output.mediaId, value: entry.output.value, source: 'trakt' }] : []);
    if (values.length !== rows.length || new Set(values.map(r => r.mediaId)).size !== rows.length) return false;
    const [check] = await tx.execute<{fresh: boolean}>(sql`
      select ${eligible} and not exists(
        select 1 from unnest(array[${sql.join(values.map(r => sql`${r.mediaId}::uuid`), sql`,`)}]) as i(id)
        left join works w on w.id=i.id
        where w.id is null or w.category<>'screen' or w.kind not in ('movie','episode','show','season')
          or exists(select 1 from ratings r where r.user_id=${userId} and r.media_id=i.id)
          or exists(select 1 from tracking_events e where e.user_id=${userId} and e.media_id=i.id and e.action='ratings')
          or (${priorDecision})
      ) as fresh`);
    if (!check.fresh) return false;
    batch.ratings.push(...values);
    batch.values.push(...values.map(({mediaId,value}) => ({
      accountId, connectionId, mediaId, category, remote: {value}, agreed: {value}, conflict: false,
    })));
    return true;
  }

  if (category === 'trackingStatus') {
    // This endpoint only supplies positive show identities, without dates.
    // Leave queue consumption, prior pauses and local edits to reconciliation.
    if (new Set(rows.map(row => row.mediaId)).size !== rows.length ||
        rows.some(({record}) => !record.show || record.movie || record.episode || record.season)) return false;
    const [check] = await tx.execute<{fresh: boolean}>(sql`
      select ${eligible} and not exists(select 1 from up_next where user_id=${userId})
        and not exists(
          select 1 from unnest(array[${sql.join(rows.map(row => sql`${row.mediaId}::uuid`), sql`,`)}]) as i(id)
          left join works w on w.id=i.id
          left join tracking_state t on t.user_id=${userId} and t.media_id=i.id
          where w.id is null or w.category<>'screen' or w.kind not in ('show','season')
            or t.paused or t.dropped or (${priorDecision})
            or exists(select 1 from tracking_events e where e.user_id=${userId} and e.media_id=i.id
              and e.action in ('pause','resume','drop','restore'))
        ) as fresh`);
    if (!check.fresh) return false;
    for (const {mediaId} of rows) {
      const change = v.parse(trackingInputSchema, { mediaId, source: 'trakt', action: 'drop', acknowledged: true });
      batch.events.push({ ...change, userId, id: crypto.randomUUID(), occurredAt: new Date() });
      const state = batch.states.get(mediaId) ?? { userId, mediaId };
      batch.states.set(mediaId, { ...state, dropped: true });
      batch.values.push({ accountId, connectionId, mediaId, category, remote: {value:true}, agreed: {value:true}, conflict:false });
    }
    return true;
  }

  const entries = rows.map(({ mediaId, record, runtimeMinutes }) => {
    const kind = record.movie ? 'movie' : record.episode ? 'episode' : record.season ? 'season' : 'show';
    if (record.movie ? record.show || record.episode || record.season : !record.show || (!watchlist && !record.episode)) return null;
    const time = history ? record.watched_at : progress ? record.paused_at : watchlist ? record.listed_at : record.collected_at;
    const reference = history ? traktPlayReference(record.id) : undefined;
    if (!time || !Number.isFinite(Date.parse(time)) || (history && !reference)) return null;
    const durationSeconds = (runtimeMinutes ?? 0) * 60;
    const positionSeconds = Math.round((durationSeconds * (record.progress ?? 0) / 100) * 1000) / 1000;
    if (progress && !(positionSeconds > 0 && positionSeconds < durationSeconds)) return null;
    const change = v.safeParse(trackingInputSchema, {
      mediaId, source: 'trakt', occurredAt: time,
      ...(history
        ? { action: 'watch', sourceEventId: `${connectionId}:history:${reference}:${time}` }
        : progress ? { action: 'progress', positionSeconds, durationSeconds, acknowledged: true }
        : { action: watchlist ? 'watchlist' : 'collect', value: true, acknowledged: true }),
    });
    if (!change.success) return null;
    return { mediaId, kind, reference, action: record.action, change: change.output, occurredAt: new Date(time) };
  });
  const valid = entries.filter(row => row !== null);
  if (valid.length !== rows.length || new Set(valid.map(row => history ? row.reference : row.mediaId)).size !== rows.length)
    return false;

  // The ordinary path owns merging, tombstones, conflicts, queue consumption,
  // generated collections, webhook delivery and sync to other destinations.
  const incoming = valid.map(row => ({
    id: row.mediaId, kind: row.kind, reference: row.reference, source_id: row.change.sourceEventId,
  }));
  const [check] = await tx.execute<{ fresh: boolean }>(sql`
    with incoming as (
      select * from jsonb_to_recordset(${JSON.stringify(incoming)}::text::jsonb)
        as row(id uuid, kind text, reference text, source_id text)
    )
    select ${eligible}
      and not exists(select 1 from up_next where user_id=${userId} and ${history || progress})
      and not exists (
        select 1 from incoming i left join works w on w.id=i.id
        left join tracking_state t on t.media_id=i.id and t.user_id=${userId}
        where w.id is null or w.category<>'screen' or w.kind<>i.kind
          or ${history || progress ? sql`(t.media_id is not null and not (${emptyViewingState(sql`t`)}))`
            : watchlist ? sql`t.watchlist is true` : sql`t.collected is true`}
          or exists (select 1 from tracking_events e where e.user_id=${userId} and e.media_id=i.id
            and ${history ? sql`e.action in ('watch','unwatch')` : sql`e.action=${watchlist || progress ? category : 'collect'}`})
          or (${priorDecision})
          or ${history ? sql`exists (select 1 from watch_provider_links l where l.account_id=${accountId}
              and l.reference ~ '^[0-9]+$' and l.reference=i.reference)
            or exists (select 1 from removed_tracking_sources r where r.user_id=${userId}
              and r.source='trakt' and r.source_event_id=i.source_id)
            or exists (select 1 from tracking_events e where e.user_id=${userId}
              and e.source='trakt' and e.source_event_id=i.source_id)` :
            category !== 'collection' ? sql`false` : sql`exists (select 1 from collection_projection_entries p where p.account_id=${accountId}
              and p.work_id=i.id and p.attribution<>'pre-existing')`}
      ) as fresh`);
  if (!check.fresh) return false;

  // One event per occurrence, one final projection and sync value per title.
  const values = new Map<string, { value: boolean } | { positionSeconds: number; durationSeconds: number }>();
  if (history) valid.sort((a,b) => a.occurredAt.getTime() - b.occurredAt.getTime());
  for (const { mediaId, change, occurredAt, reference, action } of valid) {
    const id = crypto.randomUUID();
    const previous = batch.states.get(mediaId);
    batch.events.push({ ...change, userId, occurredAt, id, rewatch: history && !!previous?.playCount });
    const state = projectTracking({ ...emptyTrackingState(), ...previous }, { ...change, occurredAt, distinctPlay: history }).state;
    batch.states.set(mediaId, { ...state, userId, mediaId });
    if (history) batch.links.push({ accountId, mediaId, reference: reference!, watchId: id, traktAction: action });
    if (history || progress) batch.ancestors.add(mediaId);
    values.set(mediaId, progress
      ? { positionSeconds: change.positionSeconds!, durationSeconds: change.durationSeconds! }
      : { value: true });
  }
  for (const [mediaId, remote] of values)
    batch.values.push({ accountId, connectionId, mediaId, category, remote, agreed: remote, conflict: false });
  return true;
}

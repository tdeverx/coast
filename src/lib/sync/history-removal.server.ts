import { traktFeatureAllowed } from '#lib/providers/trakt/access.server.js';
import { and, asc, eq, inArray, isNotNull, isNull, notInArray, sql } from 'drizzle-orm';
import * as v from 'valibot';
import { getDb } from '#lib/server/db/index.js';
import * as s from '#lib/server/db/schema.js';
import { DomainError } from '#lib/core/errors.js';
import { APART } from '#lib/core/tracking/apart.js';
import { historyScope } from '#lib/core/tracking/history-scope.server.js';
import { rebuildHistoryInTransaction } from '#lib/core/tracking/service.server.js';
import { enqueueInTransaction } from './changes.server';
import { acknowledgeProviderValue } from './values.server';
import { getJellyfin } from '#lib/providers/jellyfin/connection.server.js';
import { getTrakt } from '#lib/providers/trakt/connection.server.js';
import { PermanentActionError } from '#lib/server/queue/index.js';
import { exportIdentity, resolveTraktHistoryTarget } from './trakt-identity.server.js';
import type { WatchTransaction } from './watch-links.server';
import { assertJobLease, jobExecution } from '#lib/server/queue/execution.js';
import { requireFeature } from '#lib/server/features.js';
const uuid = v.pipe(v.string(), v.uuid());
const inputSchema = v.object({
  eventIds: v.array(uuid),
  excludedIds: v.optional(v.array(uuid), []),
  all: v.optional(v.boolean(), false),
  expectedCount: v.pipe(v.number(), v.integer(), v.minValue(1)),
  before: v.pipe(v.string(), v.isoTimestamp()),
});
const summary = (state: typeof s.trackingState.$inferSelect) => ({
  watched: state.watched,
  playCount: state.playCount,
  positionSeconds: state.positionSeconds,
  lastWatchedAt: state.lastWatchedAt?.toISOString() ?? null,
});
/** What was watched in a mix and only counted in Coast has nothing to take back anywhere else. */
const elsewhere = (entry: typeof s.trackingEvents.$inferSelect) => entry.source !== APART || entry.value === true;
type ViewingSummary = ReturnType<typeof summary>;

function jellyfinRemovalProjection(links: (typeof s.watchProviderLinks.$inferSelect)[], removed: Set<string>, clearTitle: boolean) {
  const dated = links.flatMap(link => link.watchId && link.jellyfinObservation && link.reference.startsWith('observed:')
    ? [{ id:link.watchId, date:link.reference.slice('observed:'.length), ...link.jellyfinObservation }] : [])
    .sort((left,right)=>right.date.localeCompare(left.date));
  const latest = dated[0];
  if (!latest) return undefined;
  if (!clearTitle && latest.positionSeconds > 0) return null;
  const count = new Set(links.flatMap(link=>link.watchId && removed.has(link.watchId) ? [link.watchId] : [])).size;
  if (!clearTitle && count > latest.playCount) return null;
  const before: ViewingSummary = { watched:true, playCount:latest.playCount, positionSeconds:latest.positionSeconds, lastWatchedAt:latest.date };
  const playCount = clearTitle ? 0 : latest.playCount - count;
  const lastWatchedAt = playCount > 0 ? dated.find(play=>!removed.has(play.id))?.date : null;
  if (lastWatchedAt === undefined) return null;
  return {before,after:{watched:playCount>0,playCount,positionSeconds:0,lastWatchedAt}};
}
export async function removeHistory(userId: string, mediaId: string, raw: unknown) {
  v.parse(uuid, mediaId);
  const input = v.parse(inputSchema, raw);
  if (!input.all && !input.eventIds.length) throw new DomainError('Select history entries first.');
  if (Date.parse(input.before) > Date.now())
    throw new DomainError('Refresh history before removing entries.');
  return getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId}, 0))`);
    const entries = await tx
      .select()
      .from(s.trackingEvents)
      .where(
        and(
          eq(s.trackingEvents.userId, userId),
          isNull(s.trackingEvents.mergedInto),
          sql`${s.trackingEvents.mediaId} in (${historyScope(mediaId)})`,
          inArray(s.trackingEvents.action, ['watch', 'unwatch', 'progress']),
          sql`${s.trackingEvents.createdAt} <= ${new Date(input.before)}`,
          input.all
            ? input.excludedIds.length
              ? notInArray(s.trackingEvents.id, input.excludedIds)
              : undefined
            : inArray(s.trackingEvents.id, input.eventIds)
        )
      );
    if (
      entries.length !== input.expectedCount ||
      (!input.all && entries.length !== new Set(input.eventIds).size)
    )
      throw new DomainError(
        'History changed or some entries are outside this title. Refresh and select them again.',
        409
      );
    return removeWatchEntries(tx, userId, entries);
  });
}

/** Automatic removals may target only accounts with a linked watch. */
export async function removeWatchEntries(tx: WatchTransaction, userId: string, entries: (typeof s.trackingEvents.$inferSelect)[],
  automation?: { originConnectionId?: string; clearTitle?: boolean }) {
  const mediaIds = [...new Set(entries.map((entry) => entry.mediaId))];
  if (!mediaIds.length) return { removed: 0, queued: 0 };
  // A merged observation may arrive after the panel opened. Remove it with its
  // watch and tombstone both identities, while counting one user selection.
  const aliases = await tx
    .select({
      id: s.trackingEvents.id,
      source: s.trackingEvents.source,
      sourceEventId: s.trackingEvents.sourceEventId,
      mergedInto: s.trackingEvents.mergedInto,
    })
    .from(s.trackingEvents)
    .where(and(
      eq(s.trackingEvents.userId, userId),
      inArray(s.trackingEvents.mergedInto, entries.map((entry) => entry.id))
    ));
  const removed = [...entries, ...aliases];
  const connections = await tx
    .select({ connection: s.providerConnections, provider: s.providerInstances.provider })
    .from(s.providerConnections)
    .innerJoin(s.providerInstances, eq(s.providerInstances.id, s.providerConnections.instanceId))
    .where(
      and(
        eq(s.providerConnections.userId, userId),
        eq(s.providerConnections.status, 'connected'),
        eq(s.providerInstances.enabled, true),
        sql`(${s.providerInstances.provider}='jellyfin' or (${s.providerInstances.provider}='trakt' and ${traktFeatureAllowed('export', 'history')}))`
      )
    )
    .orderBy(asc(s.providerConnections.id)).for('share',{of:s.providerConnections});
  const conflicts = await tx
    .select({ id: s.syncValues.id })
    .from(s.syncValues)
    .where(
      and(
        sql`${s.syncValues.connectionId} in (select id from provider_connections where user_id=${userId})`,
        inArray(s.syncValues.mediaId, mediaIds),
        inArray(s.syncValues.category, ['history', 'progress']),
        eq(s.syncValues.conflict, true)
      )
    );
  if (conflicts.length && automation) return { removed: 0, queued: 0 };
  if (conflicts.length)
    throw new DomainError(
      'Resolve the history or progress sync conflicts for these titles before removing entries.',
      409
    );
  const removedWatches = new Set(entries.filter(entry=>entry.action==='watch').map(entry=>entry.id));
  const destinations = connections.filter(({connection}) => connection.id !== automation?.originConnectionId);
  const previous = !destinations.length ? [] : await tx
    .select()
    .from(s.trackingState)
    .where(and(eq(s.trackingState.userId, userId), inArray(s.trackingState.mediaId, mediaIds)));
  const links = !destinations.length ? [] : await tx.select().from(s.watchProviderLinks).where(automation
    ? and(inArray(s.watchProviderLinks.mediaId,mediaIds),isNotNull(s.watchProviderLinks.watchId),
      inArray(s.watchProviderLinks.accountId,connections.flatMap(({connection})=>connection.syncAccountId?[connection.syncAccountId]:[])))
    : inArray(s.watchProviderLinks.watchId,[...removedWatches]));
  await tx
    .insert(s.removedTrackingSources)
    .values(
      removed.flatMap((entry) => [
        { userId, source: 'removed-coast-event', sourceEventId: entry.id },
        ...(entry.sourceEventId
          ? [{ userId, source: entry.source, sourceEventId: entry.sourceEventId }]
          : []),
      ])
    )
    .onConflictDoNothing();
  await tx
    .update(s.outboxActions)
    .set({ state: 'cancelled', lastError: 'History entry removed.', updatedAt: new Date() })
    .where(
      and(
        eq(s.outboxActions.userId, userId),
        inArray(s.outboxActions.state, ['pending', 'failed']),
        sql`${s.outboxActions.payload}->>'eventId' in (${sql.join(
          entries.map((entry) => sql`${entry.id}`),
          sql`,`
        )})`
      )
    );
  await tx.delete(s.trackingEvents).where(
    inArray(
      s.trackingEvents.id,
      entries.map((entry) => entry.id)
    )
  );
  // What was watched in a mix moved nothing, so there is nothing to put back.
  const moved = [...new Set(entries.filter((entry) => entry.source !== APART).map((entry) => entry.mediaId))];
  await rebuildHistoryInTransaction(tx, userId, moved, entries, automation?.clearTitle === true, !!automation);
  const aliasByWatch = new Map(aliases.map((alias) => [alias.mergedInto, alias]));
  let queued = 0;
  if (!destinations.length) return {removed: entries.length, queued};
  const current = await tx.select().from(s.trackingState)
    .where(and(eq(s.trackingState.userId,userId),inArray(s.trackingState.mediaId,mediaIds)));
  const byId = new Map(current.map(row => [row.mediaId,row]));
  for (const old of previous) {
    const id = old.mediaId, state = byId.get(id);
    if (!state) continue;
    for (const { connection, provider } of destinations) {
      const events = entries.filter((entry) => entry.mediaId === id && elsewhere(entry));
      if (!events.length) continue;
      const titleLinks = links.filter(link => link.mediaId === id && link.accountId === connection.syncAccountId);
      const accountLinks = titleLinks.filter(link=>link.watchId && removedWatches.has(link.watchId));
      if (automation && (!accountLinks.length || (provider === 'jellyfin' && connection.settings.syncWatchRemovals !== true))) continue;
      const projection = automation && provider === 'jellyfin' ? jellyfinRemovalProjection(titleLinks,removedWatches,!!automation.clearTitle) : undefined;
      if (projection === null) continue;
      if (automation && provider === 'jellyfin' && !projection && events.some(event=>!accountLinks.some(link=>link.watchId===event.id))) continue;
      if (provider === 'jellyfin') {
        const [mapping] = await tx
          .select({ id: s.availability.id })
          .from(s.availability)
          .where(
            and(
              eq(s.availability.userId, userId),
              eq(s.availability.connectionId, connection.id),
              eq(s.availability.mediaId, id),
              automation ? eq(s.availability.state, 'available') : undefined
            )
          )
          .limit(1);
        if (!mapping) continue;
      } else if (!events.some((event) => event.action === 'watch' || event.action === 'progress'))
        continue;
      // Keep old remote values as the comparison baseline until the queued correction finishes.
      for (const category of ['history', 'progress'] as const) {
        const value =
          category === 'history'
            ? { value: old.watched }
            : { positionSeconds: old.positionSeconds, durationSeconds: old.durationSeconds ?? 0 };
        await tx
          .insert(s.syncValues)
          .values({
            connectionId: connection.id,
            mediaId: id,
            category,
            remote: value,
            agreed: value,
          })
          .onConflictDoNothing();
      }
      const remoteEvents = events.flatMap((event): RemovalEvent[] => {
        const receipt = provider === 'trakt' && accountLinks.find(link => link.watchId === event.id);
        if (receipt) return [{ action: 'watch', source: 'trakt', sourceEventId: `${connection.id}:history:${receipt.reference}`,
          occurredAt: event.occurredAtKnown ? event.occurredAt.toISOString() : null }];
        if (automation && provider === 'trakt') return [];
        const alias = aliasByWatch.get(event.id);
        const observation = provider === 'trakt' && alias?.source === 'trakt' &&
          alias.sourceEventId?.startsWith(`${connection.id}:history:`) ? alias : event;
        return [{ action: event.action, source: observation.source, sourceEventId: observation.sourceEventId,
          occurredAt: event.occurredAtKnown ? event.occurredAt.toISOString() : null }];
      });
      if (provider === 'trakt' && !remoteEvents.length) continue;
      await enqueueInTransaction(tx, {
        userId,
        connectionId: connection.id,
        kind: 'history.remove',
        payload: {
          mediaId: id,
          provider,
          category: 'history',
          before: projection?.before ?? (automation?.clearTitle ? { ...summary(old), watched: true } : summary(old)),
          after: projection?.after ?? summary(state),
          ...(projection ? { expectedCoast: summary(state) } : {}),
          events: remoteEvents,
          ...(automation ? { automatic: true, accountId: connection.syncAccountId,
            ...(automation.clearTitle ? { clearTitle: true } : {}) } : {}),
        },
      });
      queued++;
    }
  }
  return { removed: entries.length, queued };
}

export async function clearPlaysOnUnwatch(tx: WatchTransaction, userId: string, mediaId: string, originConnectionId?: string) {
  const [user] = await tx.select({ settings: s.users.settings }).from(s.users).where(eq(s.users.id, userId));
  if (user?.settings.clearPlaysOnUnwatch !== true) return false;
  const entries = await tx.select().from(s.trackingEvents).where(and(eq(s.trackingEvents.userId, userId),
    eq(s.trackingEvents.mediaId, mediaId), eq(s.trackingEvents.action, 'watch'), eq(s.trackingEvents.applied, true),
    isNull(s.trackingEvents.mergedInto)));
  return (await removeWatchEntries(tx, userId, entries, { originConnectionId, clearTitle: true })).removed > 0;
}

type RemovalEvent = {
  action: string;
  source: string;
  sourceEventId: string | null;
  occurredAt: string | null;
};
/** Exact history IDs only: never send media IDs to Trakt's destructive history endpoint. */
export async function removeTraktHistory(
  adapter: Awaited<ReturnType<typeof getTrakt>>['adapter'],
  connectionId: string,
  kind: 'movie' | 'episode',
  resolveId: () => Promise<number | undefined>,
  events: RemovalEvent[],
  exactOnly = false
) {
  const removals = new Set<number>();
  let verifiedId: Promise<number | undefined> | undefined;
  let skipped = 0;
  for (const event of events.filter((entry) => entry.action === 'watch')) {
    const source =
      event.source === 'trakt' && event.sourceEventId?.startsWith(`${connectionId}:history:`)
        ? event.sourceEventId.split(':')[2]
        : undefined;
    if (source && /^\d+$/.test(source) && Number.isSafeInteger(Number(source))) {
      removals.add(Number(source));
      continue;
    }
    if (exactOnly) throw new PermanentActionError('A synced history removal requires a confirmed Trakt play ID.');
    if (!event.occurredAt)
      throw new PermanentActionError(
        'A watch has no date or matching Trakt history ID. Remove that entry in Trakt manually.'
      );
    const traktId = await (verifiedId ??= resolveId());
    if (!traktId) {
      skipped++;
      continue;
    }
    const matches = (await adapter.historyFor(kind, traktId, event.occurredAt)).filter(
      (row) => row.watched_at && Date.parse(row.watched_at) === Date.parse(event.occurredAt!)
    );
    if (matches.length > 1)
      throw new PermanentActionError(
        'Multiple Trakt watches share this timestamp. Choose the entry in Trakt manually.'
      );
    if (matches[0]?.id) removals.add(matches[0].id);
  }
  if (removals.size) {
    if (jobExecution.getStore()) await assertJobLease(getDb());
    await adapter.write('history', { ids: [...removals] }, true);
  }
  if (skipped) return { skipped };
}
export async function executeHistoryRemoval(
  userId: string,
  connectionId: string,
  input: Record<string, unknown>
) {
  const summarySchema = v.object({ watched: v.boolean(), playCount: v.number(), positionSeconds: v.number(), lastWatchedAt: v.nullable(v.string()) });
  const data = v.parse(
    v.object({
      mediaId: uuid,
      provider: v.picklist(['jellyfin', 'trakt']),
      automatic: v.optional(v.boolean(), false),
      clearTitle: v.optional(v.boolean(), false),
      accountId: v.optional(v.nullable(uuid)),
      before: v.optional(summarySchema),
      after: v.optional(summarySchema),
      expectedCoast: v.optional(summarySchema),
      events: v.array(
        v.object({
          action: v.string(),
          source: v.string(),
          sourceEventId: v.nullable(v.string()),
          occurredAt: v.nullable(v.string()),
        })
      ),
    }),
    input
  );
  const db = getDb();
  await requireFeature(userId, 'screen');
  if (data.clearTitle) {
    const [user] = await db.select({ settings: s.users.settings }).from(s.users).where(eq(s.users.id, userId));
    if (user?.settings.clearPlaysOnUnwatch !== true) return;
  }
  if (data.provider === 'trakt') {
    const { adapter, connection } = await getTrakt(userId, connectionId, 'export', 'history');
    if (data.automatic && (!data.accountId || data.accountId !== connection.syncAccountId)) return;
    const [item] = await db.select().from(s.media).where(eq(s.media.id, data.mediaId));
    if (!item || item.kind !== 'movie' && item.kind !== 'episode') return;
    const kind = item.kind;
    const result = await removeTraktHistory(
      adapter,
      connectionId,
      kind,
      async () => (await resolveTraktHistoryTarget(adapter, data.mediaId, kind))?.id,
      data.events,
      data.automatic
    );
    // Progress records are distinct from completed history. Do not erase newer remote playback.
    const progress = data.events.filter((event) => event.action === 'progress');
    if (progress.length)
      await adapter.clearProgress(kind, await exportIdentity(data.mediaId, kind), {
        ids: progress.flatMap((event) =>
          event.source === 'trakt' && event.sourceEventId?.startsWith(`${connectionId}:progress:`)
            ? [Number(event.sourceEventId.split(':')[2])].filter(Number.isSafeInteger)
            : []
        ),
        dates: progress.flatMap((event) => (event.occurredAt ? [event.occurredAt] : [])),
      });
    return result;
  } else {
    const { adapter, connection, instance } = await getJellyfin(userId, connectionId);
    if (data.automatic && (connection.settings.syncWatchRemovals !== true || !data.accountId || data.accountId !== connection.syncAccountId)) return;
    const before = data.before, after = data.after;
    if (!before || !after) throw new PermanentActionError('The Jellyfin correction has no viewing summary.');
    const [current] = await db
      .select()
      .from(s.trackingState)
      .where(and(eq(s.trackingState.userId, userId), eq(s.trackingState.mediaId, data.mediaId)));
    if (!current || JSON.stringify(summary(current)) !== JSON.stringify(data.expectedCoast ?? after))
      throw new PermanentActionError(
        'Coast progress changed after removal. Review the Jellyfin correction before retrying.'
      );
    const items = await db
      .selectDistinct({ id: s.providerItems.externalId })
      .from(s.availability)
      .innerJoin(s.providerItems, eq(s.providerItems.id, s.availability.providerItemId))
      .where(
        and(
          eq(s.availability.userId, userId),
          eq(s.availability.connectionId, connectionId),
          eq(s.availability.mediaId, data.mediaId),
          data.automatic ? eq(s.availability.state, 'available') : undefined
        )
      );
    const corrections: string[] = [];
    for (const item of items) {
      const remote = (await adapter.item(connection.externalUserId!, item.id)).userData;
      if (!remote)
        throw new PermanentActionError(
          'Jellyfin did not return viewing information for this title.'
        );
      const matches = (state: ViewingSummary): boolean =>
        remote.played === state.watched &&
        remote.playCount === state.playCount &&
        ((!data.automatic && state.watched) || Math.abs(remote.positionSeconds - state.positionSeconds) < 1) &&
        (remote.lastPlayedAt ? Date.parse(remote.lastPlayedAt) : null) ===
          (state.lastWatchedAt ? Date.parse(state.lastWatchedAt) : null);
      if (matches(after)) continue;
      if (!matches(before) && !(data.clearTitle && matches({ ...before, watched:false, positionSeconds:after.positionSeconds })))
        throw new PermanentActionError(
          'Jellyfin has different viewing history. No Jellyfin data was changed; review this correction.'
        );
      corrections.push(item.id);
    }
    if (corrections.length) await adapter.identity(instance.serverIdentity || undefined);
    for (const id of corrections) {
      await assertJobLease(db);
      await adapter.setViewingSummary(connection.externalUserId!, id, after);
    }
    await acknowledgeProviderValue(userId, connectionId, data.mediaId, 'history', {
      value: after.watched,
    }, connection.accountGeneration);
    await acknowledgeProviderValue(userId, connectionId, data.mediaId, 'progress', {
      positionSeconds: after.positionSeconds,
      durationSeconds: current.durationSeconds ?? 0,
    }, connection.accountGeneration);
  }
}

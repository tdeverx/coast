import { and, eq, sql, inArray } from 'drizzle-orm';
import { getDb } from '#lib/server/db/index.js';
import {
  providerConnections,
  providerInstances,
  musicProgress,
  syncValues,
  trackingState,
  trackingEvents,
  watchProviderLinks,
  users,
  works
} from '#lib/server/db/schema.js';
import type { AvailableItem } from '#lib/providers/contracts.js';
import { lockSyncUser, sameValue, planSyncBatch, reconcileProviderValue } from './values.server';
import { assertJobLease } from '#lib/server/queue/execution.js';
import { APART } from '#lib/core/tracking/apart.js';
import { emptyTrackingState, projectTracking } from '#lib/core/tracking/state.js';
import { refreshAncestors, trackInTransaction } from '#lib/core/tracking/service.server.js';
import { linkWatch, nearbyUnlinkedWatch, watchLink, type WatchTransaction } from './watch-links.server';

export type JellyfinPlaybackObservation = {
  id: string;
  kind: AvailableItem['kind'];
  played: boolean;
  favourite: boolean | null;
  position: number;
  playCount: number;
  lastPlayedAt: string | null;
  duration: number | null;
};

async function lockPlaybackConnection(
  tx: WatchTransaction,
  userId: string,
  connectionId: string,
  generation: string
) {
  await lockSyncUser(tx, userId);
  const [connection] = await tx
    .select({ settings: providerConnections.settings, accountId: providerConnections.syncAccountId })
    .from(providerConnections)
    .innerJoin(providerInstances, eq(providerInstances.id, providerConnections.instanceId))
    .innerJoin(users, eq(users.id, providerConnections.userId))
    .where(
      and(
        eq(providerConnections.id, connectionId),
        eq(providerConnections.userId, userId),
        eq(providerConnections.accountGeneration, generation),
        eq(providerConnections.status, 'connected'),
        eq(users.disabled, false),
        eq(providerInstances.enabled, true)
      )
    )
    .for('update', { of: providerConnections });
  if (!connection) throw new Error('The connected account changed before reconciliation.');
  await assertJobLease(tx, true);
  return connection;
}

// Changing one field cannot bypass an unresolved sibling, pending write or
// user edit. Both screen and music pages use the same exclusion test.
function pendingTracking(userId: string) {
  return sql<boolean>`exists(select 1 from outbox_actions a where a.user_id=${userId}
      and a.state in ('pending','running','failed') and a.payload->>'mediaId'=${works.id}::text)
    or exists(select 1 from reconciliation_intents r join provider_connections c on c.id=r.connection_id
      where c.user_id=${userId} and r.work_id=${works.id})
    or exists(select 1 from sync_values v join provider_connections c on c.id=v.connection_id
      where c.user_id=${userId} and v.media_id=${works.id} and v.conflict)`;
}

/** Plan and write unambiguous changes under the same account and user locks.
 * Merge, removal, rewatch and delivery decisions belong to normal reconciliation. */
export async function applyJellyfinPlaybackBatch(
  userId: string,
  connectionId: string,
  accountGeneration: string,
  observations: JellyfinPlaybackObservation[]
) {
  const handled = new Set<string>(),
    favouriteOnly = new Set<string>();
  if (!observations.length) return { handled, favouriteOnly };
  const ids = observations.map((row) => row.id);
  if (ids.length > 200 || new Set(ids).size !== ids.length) throw new Error('Invalid Jellyfin playback page.');
  return getDb().transaction(async (tx) => {
    const connection = await lockPlaybackConnection(tx, userId, connectionId, accountGeneration);
    if (connection.settings.importPlayback === false) return { handled, favouriteOnly };
    const { accountId } = connection;
    const rows = await tx
      .select({
        id: works.id,
        kind: works.kind,
        state: trackingState,
        dirty: pendingTracking(userId)
      })
      .from(works)
      .leftJoin(trackingState, and(eq(trackingState.userId, userId), eq(trackingState.mediaId, works.id)))
      .where(inArray(works.id, ids));
    const clean = new Map(rows.filter((row) => !row.dirty).map((row) => [row.id, row]));
    const baselines = await tx
      .select()
      .from(syncValues)
      .where(and(eq(syncValues.connectionId, connectionId), inArray(syncValues.mediaId, ids)));
    const previous = new Map(baselines.map((row) => [row.mediaId + ':' + row.category, row]));
    const candidates: JellyfinPlaybackObservation[] = [];
    const parentReceipts: (typeof syncValues.$inferInsert)[] = [];
    const resume = new Set<string>();
    for (const row of observations) {
      const current = clean.get(row.id);
      if (!current || current.kind !== row.kind) continue;
      const { state } = current;
      const duration = Math.round(row.duration ?? 0),
        position = row.duration ? Math.min(row.position, row.duration) : row.position;
      if (
        !Number.isFinite(duration) ||
        !Number.isFinite(position) ||
        position < 0 ||
        position > 2592000 ||
        duration < 0 ||
        duration > 2592000
      )
        continue;
      const checks: { category: string; remote: Record<string, unknown>; local: Record<string, unknown> }[] = [];
      if (row.favourite !== null)
        checks.push({
          category: 'favourite',
          remote: { value: row.favourite },
          local: { value: state?.favourite ?? false }
        });
      const video = row.kind === 'movie' || row.kind === 'episode';
      if (video) {
        const localPosition =
          state?.watched &&
          state.durationSeconds &&
          state.positionSeconds >= state.durationSeconds - Math.min(1, state.durationSeconds * 0.01)
            ? 0
            : (state?.positionSeconds ?? 0);
        checks.push(
          { category: 'history', remote: { value: row.played }, local: { value: state?.watched ?? false } },
          {
            category: 'progress',
            remote: { positionSeconds: Math.round(position * 1000) / 1000, durationSeconds: duration },
            local: {
              positionSeconds: Math.round(localPosition * 1000) / 1000,
              durationSeconds: Math.round(state?.durationSeconds ?? 0)
            }
          }
        );
      }
      const { writes, reconcile } = planSyncBatch(checks, (check) => {
        const baseline = previous.get(row.id + ':' + check.category);
        return {
          ...check,
          previous: baseline,
          blocked: check.category === 'progress' && baseline?.remote.durationSeconds !== duration
        };
      });
      const changed = [...writes, ...reconcile];
      const countChanged = video && row.played && (state?.playCount ?? 0) < Math.min(row.playCount, 2147483647);
      if (checks.length && !changed.length && !countChanged) {
        handled.add(row.id);
      } else if (!countChanged && changed.length === 1 && changed[0].category === 'favourite') {
        // Episode playback can create parent state before the first favourite
        // observation. A matching flag only needs a receipt under the page lock.
        if (!video && row.favourite !== null && row.favourite === (state?.favourite ?? false)
          && !previous.has(row.id + ':favourite')) {
          const value = { value: row.favourite };
          parentReceipts.push({ connectionId, mediaId: row.id, category: 'favourite', remote: value, agreed: value });
          handled.add(row.id);
          continue;
        }
        favouriteOnly.add(row.id);
        if (writes.length && previous.has(row.id + ':favourite')) candidates.push(row);
      } else if (
        video &&
        !row.played &&
        !state?.watched &&
        changed.length === 1 &&
        writes[0]?.category === 'progress' &&
        row.position <= duration &&
        row.position === position &&
        duration > 0
      ) {
        resume.add(row.id);
        candidates.push(row);
      } else if (
        video &&
        !state &&
        row.position === 0 &&
        row.played &&
        row.playCount === 1 &&
        row.lastPlayedAt &&
        Number.isFinite(Date.parse(row.lastPlayedAt)) &&
        checks.every((check) => {
          const prior = previous.get(row.id + ':' + check.category);
          return (
            !prior ||
            (!prior.conflict && sameValue(prior.remote, check.local) && sameValue(prior.agreed, check.local))
          );
        })
      )
        candidates.push(row);
    }
    if (parentReceipts.length) await tx.insert(syncValues).values(parentReceipts);
    if (candidates.length) {
      const applied = await writePlaybackChanges(
        tx,
        userId,
        connectionId,
        accountId,
        candidates,
        favouriteOnly,
        resume
      );
      for (const id of applied) handled.add(id);
    }
    // Retain the user, connection and job locks acquired above. The fresh
    // receipt query still excludes every local edit, conflict and pending action.
    const empty = emptyObservations(observations.filter(row=>!handled.has(row.id) && !favouriteOnly.has(row.id)));
    if (empty.length) for (const id of await seedUnderLock(tx,userId,connectionId,empty)) handled.add(id);
    return { handled, favouriteOnly };
  });
}

async function writePlaybackChanges(
  tx: WatchTransaction,
  userId: string,
  connectionId: string,
  accountId: string | null,
  candidates: JellyfinPlaybackObservation[],
  favouriteOnly: Set<string>,
  resume: Set<string>
) {
  const incoming = candidates.map((row) => ({
    id: row.id,
    flag: favouriteOnly.has(row.id),
    resume: resume.has(row.id)
  }));
  const ready = await tx.execute<{ id: string }>(sql`
    select i.id from jsonb_to_recordset(${JSON.stringify(incoming)}::jsonb) i(id uuid,flag boolean,resume boolean)
    where coast_category_enabled(${userId}::uuid,'screen')
      and not exists(select 1 from provider_connections c join provider_instances p on p.id=c.instance_id
        where c.user_id=${userId} and c.id<>${connectionId} and c.status='connected' and p.enabled
          and (p.provider='jellyfin' or (not i.flag and p.provider='trakt'
            and coast_trakt_sync_allowed(c.settings,'export',case when i.resume then 'progress' else 'history' end))))
      and (i.flag or (
        not exists(select 1 from up_next where user_id=${userId})
        and (i.resume or (not exists(select 1 from tracking_events e where e.user_id=${userId} and e.media_id=i.id)
        and not exists(select 1 from watch_provider_links l where l.account_id=${accountId}::uuid and l.media_id=i.id)
        and not exists(select 1 from removed_tracking_sources r where r.user_id=${userId}
          and r.source='jellyfin' and r.source_event_id like ${accountId}::text||':'||i.id::text||':%')
        and not exists(select 1 from sync_values v join provider_connections c on c.id=v.connection_id
          where c.user_id=${userId} and c.id<>${connectionId} and v.media_id=i.id)))
      ))`);
  const applied = new Set(ready.map((row) => row.id));
  const plays: (typeof trackingState.$inferInsert)[] = [];
  const flags: (typeof trackingState.$inferInsert)[] = [];
  const positions: (typeof trackingState.$inferInsert)[] = [];
  const receipts: (typeof syncValues.$inferInsert)[] = [];
  const events: (typeof trackingEvents.$inferInsert)[] = [];
  const links: (typeof watchProviderLinks.$inferInsert)[] = [];
  for (const row of candidates) {
    const mediaId = row.id;
    if (!applied.has(mediaId)) continue;
    const key = { userId, mediaId, source: 'jellyfin' };
    if (resume.has(mediaId)) {
      const value = {
        positionSeconds: Math.round(row.position * 1000) / 1000,
        durationSeconds: Math.round(row.duration!)
      };
      const when =
        row.lastPlayedAt && Number.isFinite(Date.parse(row.lastPlayedAt)) ? new Date(row.lastPlayedAt) : null;
      positions.push({ userId, mediaId, ...value });
      events.push({
        ...key,
        action: 'progress',
        ...value,
        occurredAtKnown: !!when,
        occurredAt: when ?? new Date()
      });
      receipts.push({ connectionId, mediaId, category: 'progress', remote: value, agreed: value });
      continue;
    }
    const flag = favouriteOnly.has(mediaId);
    if (row.favourite !== null) {
      const value = { value: row.favourite };
      receipts.push({ connectionId, mediaId, category: 'favourite', remote: value, agreed: value });
      if (flag || row.favourite) events.push({ ...key, action: 'favourite', ...value, occurredAtKnown: false });
    }
    if (flag) {
      flags.push({ userId, mediaId, favourite: row.favourite! });
      continue;
    }
    const occurredAt = new Date(row.lastPlayedAt!);
    const reference = 'observed:' + occurredAt.toISOString(),
      watchId = crypto.randomUUID();
    const { state } = projectTracking(emptyTrackingState(), { action: 'watch', occurredAt });
    plays.push({ userId, mediaId, ...state, favourite: row.favourite ?? false });
    events.push({
      ...key,
      id: watchId,
      action: 'watch',
      occurredAt,
      sourceEventId: accountId ? accountId + ':' + mediaId + ':' + reference : undefined
    });
    if (accountId)
      links.push({
        accountId,
        mediaId,
        reference,
        watchId,
        jellyfinObservation: { playCount: 1, positionSeconds: 0 }
      });
    receipts.push(
      { connectionId, mediaId, category: 'history', remote: { value: true }, agreed: { value: true } },
      {
        connectionId,
        mediaId,
        category: 'progress',
        remote: { positionSeconds: 0, durationSeconds: Math.round(row.duration ?? 0) },
        agreed: { positionSeconds: 0, durationSeconds: 0 }
      }
    );
  }
  if (events.length) {
    await tx.insert(trackingEvents).values(events);
    const { emitWebhooks } = await import('#lib/server/public-api/webhooks.server.js');
    await emitWebhooks(
      tx,
      userId,
      'relationship.changed',
      events.flatMap((e) =>
        e.action === 'favourite' ? [{ workId: e.mediaId, action: e.action, value: e.value }] : []
      )
    );
    await emitWebhooks(tx, userId, 'tracking.changed', [
      ...plays.map((row) => ({ workId: row.mediaId, action: 'watch' })),
      ...positions.map((row) => ({ workId: row.mediaId, action: 'progress', positionSeconds: row.positionSeconds }))
    ]);
  }
  if (flags.length)
    await tx
      .insert(trackingState)
      .values(flags)
      .onConflictDoUpdate({
        target: [trackingState.userId, trackingState.mediaId],
        set: { favourite: sql`excluded.favourite`, updatedAt: new Date() }
      });
  if (plays.length) {
    await tx.insert(trackingState).values(plays);
    if (links.length) await tx.insert(watchProviderLinks).values(links);
  }
  if (positions.length)
    await tx
      .insert(trackingState)
      .values(positions)
      .onConflictDoUpdate({
        target: [trackingState.userId, trackingState.mediaId],
        set: {
          positionSeconds: sql`excluded.position_seconds`,
          durationSeconds: sql`excluded.duration_seconds`,
          dropped: false,
          updatedAt: new Date()
        }
      });
  if (plays.length || positions.length)
    await refreshAncestors(
      tx,
      userId,
      [...plays, ...positions].map((row) => row.mediaId),
      { source: 'jellyfin' }
    );
  if (receipts.length)
    await tx
      .insert(syncValues)
      .values(receipts)
      .onConflictDoUpdate({
        target: [syncValues.connectionId, syncValues.mediaId, syncValues.category],
        set: { remote: sql`excluded.remote`, agreed: sql`excluded.agreed`, updatedAt: new Date() }
      });
  return applied;
}

type MusicObservation = {
  id: string;
  kind: 'track' | 'album';
  favourite: boolean | null;
  playCount: number;
  positionSeconds: number;
  durationSeconds: number;
};

/** Use exact receipt comparisons on clean recordings only. Hidden occurrences,
 * pending imports and count resets still need the ordinal-aware resolver. */
export async function prepareMusicPlayback(
  userId: string,
  connectionId: string,
  generation: string,
  page: MusicObservation[]
) {
  const handled = new Set<string>();
  if (!page.length) return handled;
  const ids = page.map((row) => row.id);
  return getDb().transaction(async (tx) => {
    const connection = await lockPlaybackConnection(tx, userId, connectionId, generation);
    if (connection.settings.importPlayback === false) return handled;
    const rows = await tx
      .select({
        id: works.id,
        favourite: trackingState.favourite,
        progress: musicProgress,
        dirty: pendingTracking(userId),
        hidden: sql<boolean>`exists(select 1 from removed_tracking_sources r where r.user_id=${userId}
        and r.source='removed-music-listen'
        and r.source_event_id>=${works.id}::text||':00000000-0000-0000-0000-000000000000'
        and r.source_event_id<=${works.id}::text||':ffffffff-ffff-ffff-ffff-ffffffffffff'
        and r.source_event_id like ${works.id}::text||':%')`,
        edited: sql<boolean>`exists(select 1 from tracking_events e where e.user_id=${userId} and e.media_id=${works.id})`
      })
      .from(works)
      .leftJoin(trackingState, and(eq(trackingState.userId, userId), eq(trackingState.mediaId, works.id)))
      .leftJoin(musicProgress, and(eq(musicProgress.userId, userId), eq(musicProgress.trackId, works.id)))
      .where(and(eq(works.category, 'music'), inArray(works.id, ids)));
    const clean = new Map(rows.filter((row) => !row.dirty && !row.hidden).map((row) => [row.id, row]));
    const baselines = await tx
      .select()
      .from(syncValues)
      .where(and(eq(syncValues.connectionId, connectionId), inArray(syncValues.mediaId, ids)));
    const previous = new Map(baselines.map((row) => [row.mediaId + ':' + row.category, row]));
    const seeds: (typeof syncValues.$inferInsert)[] = [];
    for (const row of page) {
      const current = clean.get(row.id);
      if (!current) continue;
      const state = current.progress;
      const checks: { category: string; remote: Record<string, unknown>; local: Record<string, unknown> }[] = [];
      if (row.favourite !== null)
        checks.push({
          category: 'favourite',
          remote: { value: row.favourite },
          local: { value: current.favourite ?? false }
        });
      if (row.kind === 'track') {
        const count = Math.max(0, Math.min(row.playCount, 10000)),
          localCount = state?.playCount ?? 0;
        const history = previous.get(row.id + ':history');
        if (history && Number(history.remote.importedPlayCount ?? history.remote.playCount) !== count) continue;
        checks.push(
          {
            category: 'history',
            remote: { value: count > 0, playCount: count },
            local: { value: localCount > 0, playCount: localCount }
          },
          {
            category: 'progress',
            remote: {
              positionSeconds: Math.round(row.positionSeconds * 1000) / 1000,
              durationSeconds: Math.round(row.durationSeconds)
            },
            local: {
              positionSeconds: Math.round((state?.positionSeconds ?? 0) * 1000) / 1000,
              durationSeconds: Math.round(state?.durationSeconds ?? 0)
            }
          }
        );
      }
      const plan = planSyncBatch(checks, (check) => {
        const prior = previous.get(row.id + ':' + check.category);
        return {
          ...check,
          previous: prior,
          blocked: check.category === 'progress' && prior?.remote.durationSeconds !== check.remote.durationSeconds
        };
      });
      if (plan.unchanged.length === checks.length) handled.add(row.id);
      else if (
        !current.edited &&
        current.favourite === null &&
        !state &&
        !row.favourite &&
        !row.playCount &&
        !row.positionSeconds &&
        checks.every((check) => !previous.has(row.id + ':' + check.category))
      ) {
        for (const { category, remote, local } of checks)
          seeds.push({
            connectionId,
            mediaId: row.id,
            category,
            agreed: local,
            remote:
              category === 'history'
                ? { ...remote, importedPlayCount: 0, ignoredRemovedPlayCount: 0, activeImportedPlayCount: 0 }
                : remote
          });
        handled.add(row.id);
      }
    }
    if (seeds.length) await tx.insert(syncValues).values(seeds);
    return handled;
  });
}

/** Seed untouched titles in one bounded batch. Anything with personal state or
 * another provider baseline still goes through the ordinary conflict resolver. */
export async function seedEmptyJellyfinPlayback(
  userId: string,
  connectionId: string,
  accountGeneration: string,
  observations: JellyfinPlaybackObservation[]
) {
  const candidates = emptyObservations(observations);
  if (!candidates.length) return new Set<string>();
  return getDb().transaction(async (tx) => {
    const connection = await lockPlaybackConnection(tx, userId, connectionId, accountGeneration);
    if (connection.settings.importPlayback === false) return new Set<string>();
    return seedUnderLock(tx,userId,connectionId,candidates);
  });
}

function emptyObservations(observations: JellyfinPlaybackObservation[]) {
  return observations.filter(
    (row) =>
      row.kind === 'show' || row.kind === 'season'
        ? row.favourite === false
        : !row.played &&
          !row.favourite &&
          row.position === 0 &&
          !row.playCount &&
          !row.lastPlayedAt &&
          Number.isFinite(row.duration ?? 0) &&
          (row.duration ?? 0) >= 0 &&
          (row.duration ?? 0) <= 2592000
  );
}

async function seedUnderLock(tx: WatchTransaction,userId:string,connectionId:string,candidates:JellyfinPlaybackObservation[]) {
  const eligible = await tx.execute<{ id: string }>(sql`
    select m.id from media m where m.id in (${sql.join(
      candidates.map((row) => sql`${row.id}::uuid`),
      sql`,`
    )})
    and not exists(select 1 from tracking_state t where t.user_id=${userId} and t.media_id=m.id)
    and not exists(select 1 from tracking_events t where t.user_id=${userId} and t.media_id=m.id)
    and not exists(select 1 from sync_values v join provider_connections c on c.id=v.connection_id
      where c.user_id=${userId} and v.media_id=m.id)
    and not exists(select 1 from reconciliation_intents r join provider_connections c on c.id=r.connection_id
      where c.user_id=${userId} and r.work_id=m.id)
    and not exists(select 1 from outbox_actions a where a.user_id=${userId} and a.state in ('pending','running','failed')
      and a.payload->>'mediaId'=m.id::text)`);
  const ids = new Set(eligible.map((row) => row.id));
  const baselines: (typeof syncValues.$inferInsert)[] = [];
  for (const row of candidates) {
    if (!ids.has(row.id)) continue;
    if (row.favourite !== null)
      baselines.push({
        connectionId,
        mediaId: row.id,
        category: 'favourite',
        remote: { value: false },
        agreed: { value: false }
      });
    if (row.kind === 'movie' || row.kind === 'episode')
      baselines.push(
        {
          connectionId,
          mediaId: row.id,
          category: 'history',
          remote: { value: false },
          agreed: { value: false }
        },
        {
          connectionId,
          mediaId: row.id,
          category: 'progress',
          remote: { positionSeconds: 0, durationSeconds: Math.round(row.duration ?? 0) },
          agreed: { positionSeconds: 0, durationSeconds: 0 }
        }
      );
  }
  if (baselines.length) await tx.insert(syncValues).values(baselines);
  return ids;
}

async function apart(tx: WatchTransaction, watchId: string | null) {
  if (!watchId) return false;
  const [watch] = await tx.select({ source: trackingEvents.source }).from(trackingEvents).where(eq(trackingEvents.id, watchId));
  return watch?.source === APART;
}

/** Import current user state, retaining a baseline so remote removals and conflicts are detectable. */
export async function importJellyfinPlayback(
  userId: string,
  connectionId: string,
  mediaId: string,
  item: Pick<AvailableItem, 'kind' | 'userData'> & {
    sources: { durationSeconds?: number }[];
    metadata: { runtimeMinutes?: number | null };
  },
  accountGeneration?: string
) {
  const remote = item.userData;
  if (!remote) return;
  const options = {
    source: 'jellyfin',
    accountGeneration,
    occurredAt:
      remote.lastPlayedAt && Number.isFinite(Date.parse(remote.lastPlayedAt))
        ? new Date(remote.lastPlayedAt).toISOString()
        : undefined
  };
  if (remote.favourite !== undefined)
    await reconcileProviderValue(
      userId,
      connectionId,
      mediaId,
      'favourite',
      { value: remote.favourite },
      { source: 'jellyfin', accountGeneration }
    );
  if (item.kind !== 'movie' && item.kind !== 'episode') return;
  const kind = item.kind;
  const duration =
    item.sources.find((source) => source.durationSeconds)?.durationSeconds ??
    (item.metadata.runtimeMinutes ? item.metadata.runtimeMinutes * 60 : 0);
  const position = duration ? Math.min(remote.positionSeconds, duration) : remote.positionSeconds;
  if (!Number.isFinite(position) || position > 2592000 || duration > 2592000) return;
  let removedObservation = false;
  // What comes back of a viewing in someone's own mix. It cleared the place in Jellyfin, which says nothing about the place in Coast.
  let echo = false;
  const history = await reconcileProviderValue(
    userId,
    connectionId,
    mediaId,
    'history',
    { value: remote.played },
    {
      ...options,
      confirmedUnwatch: !remote.played && remote.playCount === 0 && !remote.lastPlayedAt,
      ...(remote.played
        ? {
            apply: async (tx: WatchTransaction) => {
              const [connection] = await tx
                .select({
                  id: providerConnections.syncAccountId,
                  generation: providerConnections.accountGeneration
                })
                .from(providerConnections)
                .where(and(eq(providerConnections.id, connectionId), eq(providerConnections.userId, userId)));
              const at = options.occurredAt;
              const reference = at ? `observed:${at}` : undefined;
              const evidence = { jellyfin: { playCount: remote.playCount, positionSeconds: position } };
              if (reference && at && connection?.id) {
                const [linked] = await watchLink(tx, connection.id, mediaId, reference);
                if (linked) {
                  removedObservation = linked.watchId === null;
                  echo = await apart(tx, linked.watchId);
                  return { duplicate: true };
                }
                const nearby = await nearbyUnlinkedWatch(tx, userId, connection.id, mediaId, at, {
                  provider: 'jellyfin',
                  kind,
                  runtimeSeconds: duration
                });
                if (nearby) {
                  await linkWatch(
                    tx,
                    userId,
                    connectionId,
                    connection.generation,
                    mediaId,
                    reference,
                    nearby,
                    evidence
                  );
                  echo = await apart(tx, nearby);
                  return { duplicate: true };
                }
              }
              const [state] = await tx
                .select({
                  watched: trackingState.watched,
                  playCount: trackingState.playCount,
                  lastWatchedAt: trackingState.lastWatchedAt
                })
                .from(trackingState)
                .where(and(eq(trackingState.userId, userId), eq(trackingState.mediaId, mediaId)));
              if (
                state?.watched &&
                !(
                  at &&
                  remote.playCount > state.playCount &&
                  Date.parse(at) > (state.lastWatchedAt?.getTime() ?? 0)
                )
              )
                return { duplicate: true };
              const result = await trackInTransaction(tx, userId, {
                mediaId,
                action: 'watch',
                source: 'jellyfin',
                ...(connection?.id && reference
                  ? { sourceEventId: `${connection.id}:${mediaId}:${reference}` }
                  : {}),
                occurredAt: at,
                acknowledged: true,
                rewatch: state?.watched === true
              });
              if (reference && connection?.id && result.eventId && !result.reviewRequired)
                await linkWatch(
                  tx,
                  userId,
                  connectionId,
                  connection.generation,
                  mediaId,
                  reference,
                  result.eventId,
                  evidence
                );
              return result;
            }
          }
        : {})
    }
  );
  if (history === 'conflict') return;
  await reconcileProviderValue(
    userId,
    connectionId,
    mediaId,
    'progress',
    { positionSeconds: Math.round(position * 1000) / 1000, durationSeconds: Math.round(duration) },
    { ...options, echo: echo && position === 0 }
  );
  if (remote.played && !removedObservation && history !== 'local')
    await getDb()
      .update(trackingState)
      .set({
        playCount: sql`greatest(${trackingState.playCount}, ${Math.min(remote.playCount, 2147483647)})`
      })
      .where(and(eq(trackingState.userId, userId), eq(trackingState.mediaId, mediaId)));
}

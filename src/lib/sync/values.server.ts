import { isTraktShowTrackingFeature, traktAllows, type TraktShowTrackingFeature } from '#lib/providers/trakt/access.js';
import { conflictPreference } from './preference.server';
import { requireWorkFeature } from '#lib/server/features.js';
import { and, eq, sql, inArray, or } from 'drizzle-orm';
import { getDb, type Database } from '#lib/server/db/index.js';
import {
  providerConnections,
  syncValues,
  trackingState,
  ratings,
  outboxActions,
  rewatches,
  works, musicProgress,
  type JsonObject,
} from '#lib/server/db/schema.js';
import { trackInTransaction } from '#lib/core/tracking/service.server.js';
import { writeRewatchBoundary } from '#lib/core/tracking/rewatch.server.js';
import { rateInTransaction } from '#lib/core/ratings/service.server.js';
import { enqueueSyncValueInTransaction } from './changes.server';
import { assertJobLease } from '#lib/server/queue/execution.js';
import { applyImportedMusicCount, clearMusicCount, musicRemovalState } from '#lib/music/sync-count.server.js';

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

// Keep policy before user in the lock order for individual and batch writes.
// Read permissions in the next statement, after both locks are held.
export async function lockSyncUser(tx: Transaction, userId: string) {
  await tx.execute(sql`
    with policy as materialized (select coast_lock_feature_policy(${userId}::uuid))
    select pg_advisory_xact_lock(hashtextextended(${userId}, 0)) from policy`);
}

export type ValueCategory =
  | 'history'
  | 'progress'
  | 'watchlist'
  | 'collection'
  | 'favourite'
  | 'ratings'
  | TraktShowTrackingFeature;
export const valueCategories: ValueCategory[] = [
  'history',
  'progress',
  'watchlist',
  'collection',
  'favourite',
  'ratings',
  'trackingStatus',
  'rewatch',
];
export function sameValue(a: JsonObject | null | undefined, b: JsonObject) {
  // Resume positions arrive as percentages, ticks or rounded seconds.
  // Runtime is metadata, not a competing personal edit.
  if (a && typeof a.positionSeconds === 'number' && typeof b.positionSeconds === 'number')
    return a.positionSeconds === b.positionSeconds ||
      (a.positionSeconds > 0 && b.positionSeconds > 0 && Math.abs(a.positionSeconds - b.positionSeconds) <= 1);
  return (
    !!a &&
    Object.keys({ ...a, ...b }).every((key) => key==='importedPlayCount'||key==='ignoredRemovedPlayCount'||key==='activeImportedPlayCount'||JSON.stringify(a[key]) === JSON.stringify(b[key]))
  );
}
export async function localSyncValue(
  tx: Transaction,
  userId: string,
  mediaId: string,
  category: ValueCategory
): Promise<JsonObject> {
  if (category === 'rewatch') {
    const [rewatch] = await tx.select({ startedAt: rewatches.startedAt }).from(rewatches)
      .where(and(eq(rewatches.userId, userId), eq(rewatches.mediaId, mediaId)));
    return { value: rewatch?.startedAt.toISOString() ?? null };
  }
  if (category === 'ratings') {
    const [rating] = await tx.select().from(ratings).where(and(eq(ratings.userId,userId),eq(ratings.mediaId,mediaId)));
    return { value: rating?.value ?? null };
  }
  const [snapshot]=await tx.select({category:works.category,state:trackingState}).from(works)
    .leftJoin(trackingState,and(eq(trackingState.mediaId,works.id),eq(trackingState.userId,userId))).where(eq(works.id,mediaId));
  const state=snapshot?.state;
  if(snapshot?.category==='music'&&(category==='history'||category==='progress')){
    const [state]=await tx.select().from(musicProgress).where(and(eq(musicProgress.userId,userId),eq(musicProgress.trackId,mediaId)));
    if(category==='history'){
      // A local-only removal hides an occurrence, rather than requesting a provider count change.
      // Keep these occurrences in sync comparisons; the visible progress counter stays separate.
      const removal=await musicRemovalState(tx,userId,mediaId);
      const playCount=(state?.playCount??0)+removal.hidden-removal.ignored;
      return {value:playCount>0,playCount};
    }
    return {positionSeconds:Math.round((state?.positionSeconds??0)*1000)/1000,durationSeconds:Math.round(state?.durationSeconds??0)};
  }
  if (category === 'trackingStatus') return { value: !!(state?.paused || state?.dropped) };
  if (category === 'progress')
    return {
      // Providers clear resume markers after completion. Preserve concrete Coast
      // history/progress while comparing the shared resume state.
      positionSeconds: state?.watched && state.durationSeconds &&
        state.positionSeconds >= state.durationSeconds - Math.min(1,state.durationSeconds * 0.01)
        ? 0 : Math.round((state?.positionSeconds ?? 0) * 1000) / 1000,
      durationSeconds: Math.round(state?.durationSeconds ?? 0),
    };
  const field =
    category === 'history' ? 'watched' : category === 'collection' ? 'collected' : category;
  return { value: state?.[field] ?? false };
}
export async function applySyncValue(
  tx: Transaction,
  userId: string,
  mediaId: string,
  category: ValueCategory,
  value: JsonObject,
  source: string,
  occurredAt?: string
) {
  const [work]=await tx.select().from(works).where(eq(works.id,mediaId));
  if (category === 'rewatch') {
    if (!work || (work.kind !== 'show' && work.kind !== 'season')) return;
    if (typeof value.value === 'string') await requireWorkFeature(tx, userId, mediaId);
    await writeRewatchBoundary(tx, userId, mediaId, work.kind,
      typeof value.value === 'string' ? new Date(value.value) : null);
    return;
  }
  if (category === 'trackingStatus') {
    if (!work || (work.kind !== 'show' && work.kind !== 'season')) return;
    const [state] = await tx.select({ paused: trackingState.paused, dropped: trackingState.dropped })
      .from(trackingState).where(and(eq(trackingState.userId, userId), eq(trackingState.mediaId, mediaId)));
    if (!!(state?.paused || state?.dropped) === value.value) return;
    const action = value.value ? 'drop' : state?.paused ? 'resume' : 'restore';
    await trackInTransaction(tx, userId, { mediaId, action, source, acknowledged: true, occurredAt });
    return;
  }
  if(work?.category==='music'&&(category==='history'||category==='progress')){
    // Aggregate-only observations cannot rematerialize lifetime history into the
    // active counter. The domain importer owns accepted occurrence deltas.
    if(category==='history'){
      if(!value.value)await clearMusicCount(tx,userId,mediaId);
      return;
    }
    const fields={positionSeconds:Number(value.positionSeconds),durationSeconds:Number(value.durationSeconds)};
    await tx.insert(musicProgress).values({userId,trackId:mediaId,...fields}).onConflictDoUpdate({target:[musicProgress.userId,musicProgress.trackId],set:{...fields,updatedAt:new Date()}});return;
  }
  if (category === 'ratings') {
    await rateInTransaction(tx, userId, { mediaId, value: value.value as number | null });
    await tx
      .update(ratings)
      .set({ source })
      .where(and(eq(ratings.userId, userId), eq(ratings.mediaId, mediaId)));
  } else
    await trackInTransaction(tx, userId, {
      mediaId,
      source,
      acknowledged: true,
      occurredAt,
      action:
        category === 'history'
          ? value.value
            ? 'watch'
            : 'unwatch'
          : category === 'collection'
            ? 'collect'
            : category,
      ...(category === 'progress'
        ? {
            positionSeconds: Number(value.positionSeconds),
            durationSeconds: Number(value.durationSeconds),
          }
        : { value: Boolean(value.value) }),
    });
}
/** Compare personal edits. Convergence needs no winner or remote write. */
export function decideSync(
  local: JsonObject,
  remote: JsonObject,
  previous?: { remote: JsonObject; agreed: JsonObject | null; conflict: boolean }
): 'agree'|'local'|'remote'|'conflict' {
  if (sameValue(local, remote)) return 'agree';
  // An uninitialized destination has no competing user value. This also
  // reclassifies initial-empty conflicts produced by earlier comparisons.
  if (previous?.agreed === null && emptySyncValue(remote) && !emptySyncValue(local))
    return 'local';
  if (previous?.conflict) return 'conflict';
  if (previous) {
    if (sameValue(previous.remote, remote)) return 'local';
    return sameValue(previous.agreed, local) ? 'remote' : 'conflict';
  }
  // An initial import can fill empty state; existing divergent user choices require review.
  return emptySyncValue(local) ? 'remote' : emptySyncValue(remote) ? 'local' : 'conflict';
}
/** Partition a bounded set after loading local values and provider receipts
 * together. A pending edit only disqualifies its own key from bulk writes. */
export function planSyncBatch<T>(items: readonly T[], read: (item: T) => {
  local: JsonObject;
  remote: JsonObject;
  previous?: Parameters<typeof decideSync>[2];
  blocked?: boolean;
}) {
  const unchanged: T[] = [], writes: T[] = [], reconcile: T[] = [];
  for (const item of items) {
    const { local, remote, previous, blocked } = read(item);
    if (blocked || previous?.conflict) {
      reconcile.push(item);
    } else if (previous && sameValue(previous.remote, remote) && sameValue(previous.agreed, local)
        && sameValue(local, remote)) {
      unchanged.push(item);
    } else if (decideSync(local, remote, previous) === 'remote') {
      writes.push(item);
    } else {
      reconcile.push(item);
    }
  }
  return { unchanged, writes, reconcile };
}

function emptySyncValue(value: JsonObject) {
  return Object.entries(value).every(([key, value]) => key === 'durationSeconds' || key === 'importedPlayCount' || key === 'ignoredRemovedPlayCount' || !value);
}
export async function reconcileProviderValue(
  userId: string,
  connectionId: string,
  mediaId: string,
  category: ValueCategory,
  remote: JsonObject,
  options: {
    source?: string;
    accountGeneration?: string;
    importRemote?: boolean;
    traktDirection?: 'import'|'export';
    occurredAt?: string;
    confirmedUnwatch?: boolean;
    /** The other side only repeats what Coast told it, so it is remembered as seen and moves nothing. */
    echo?: boolean;
    apply?: (tx: Transaction) => Promise<unknown>;
    onReconciled?: (tx: Transaction, decision: 'agree' | 'local' | 'remote' | 'conflict') => Promise<void>;
  } = {}
) {
  return getDb().transaction(async (tx) => {
    await lockSyncUser(tx, userId);
    const [connection] = await tx
      .select()
      .from(providerConnections)
      .where(and(eq(providerConnections.id, connectionId), eq(providerConnections.userId, userId))).for('update');
    if (!connection) throw new Error('Connection does not belong to this account.');
    await assertJobLease(tx,true);
    if(options.accountGeneration && (connection.accountGeneration!==options.accountGeneration || connection.status!=='connected'))
      throw new Error('The connected account changed before reconciliation.');
    const feature = category === 'favourite' ? undefined : category;
    const isTrakt = options.source === 'trakt';
    if (isTrakt && !traktAllows(connection.settings, options.traktDirection ?? 'import', feature))
      throw new Error('This Trakt sync category is disabled.');
    const importRemote = options.importRemote !== false && (!isTrakt || traktAllows(connection.settings, 'import', feature)) &&
      (options.source !== 'jellyfin' || connection.settings.importPlayback !== false);
    const ownedConnections = tx
      .select({ id: providerConnections.id })
      .from(providerConnections)
      .where(eq(providerConnections.userId, userId));
    // One snapshot covers the last agreement here and conflicts on other
    // destinations. An unresolved sibling can affect the decision even if
    // this connection has no previous value.
    const observations = await tx.select({
      connectionId: syncValues.connectionId, remote: syncValues.remote,
      agreed: syncValues.agreed, conflict: syncValues.conflict,
    }).from(syncValues).where(and(
      eq(syncValues.mediaId, mediaId), eq(syncValues.category, category),
      or(eq(syncValues.connectionId, connectionId),
        and(eq(syncValues.conflict, true), inArray(syncValues.connectionId, ownedConnections)))
    ));
    const previous = observations.find(row => row.connectionId === connectionId);
    const pending = observations.some(row => row.conflict);
    const local = await localSyncValue(tx, userId, mediaId, category);
    const musicHistory=category==='history'&&'playCount' in local;
    if (options.source === 'jellyfin' && category === 'history' && !musicHistory &&
      local.value === true && remote.value === false) {
      // An observation may run before a queued watched update has reached this server.
      const [sending] = await tx.select({id:outboxActions.id}).from(outboxActions).where(and(
        eq(outboxActions.userId, userId), eq(outboxActions.connectionId, connectionId),
        eq(outboxActions.accountGeneration, connection.accountGeneration),
        inArray(outboxActions.kind, ['jellyfin.user-state', 'jellyfin.reconcile']),
        inArray(outboxActions.state, ['pending', 'running']),
        sql`${outboxActions.payload}->>'mediaId' = ${mediaId}`,
        sql`${outboxActions.payload}->>'field' = 'watched' and ${outboxActions.payload}->'value' = 'true'::jsonb`,
      )).limit(1);
      if (sending) {
        await options.onReconciled?.(tx, 'local');
        return 'local';
      }
    }
    let importedPlayCount=Number(previous?.remote.importedPlayCount??previous?.remote.playCount??local.playCount??0);
    let activeImportedPlayCount:number|undefined;
    function retainImportWatermark(result:unknown){
      if(musicHistory&&result&&typeof result==='object'&&'importedPlayCount' in result
        &&typeof result.importedPlayCount==='number'&&Number.isFinite(result.importedPlayCount))importedPlayCount=result.importedPlayCount;
      if(musicHistory&&result&&typeof result==='object'&&'activeImportedPlayCount' in result
        &&typeof result.activeImportedPlayCount==='number'&&Number.isFinite(result.activeImportedPlayCount))activeImportedPlayCount=result.activeImportedPlayCount;
    }
    async function applyRemote(){
      if(options.apply)return options.apply(tx);
      const count=Number(remote.playCount??0);
      if(musicHistory&&count<importedPlayCount)return applyImportedMusicCount(tx,userId,mediaId,connection.syncAccountId??connection.id,importedPlayCount,count);
      await applySyncValue(tx,userId,mediaId,category,remote,options.source??'provider-sync',options.occurredAt);
    }
    let decision = decideSync(local, remote, previous);
    // An accepted aggregate observation can precede its concrete occurrence import.
    // Revisit that gap when the domain importer runs, without inventing a local edit.
    if(musicHistory&&options.apply&&previous&&!previous.conflict&&sameValue(previous.agreed,local)
      &&Number(remote.playCount??0)>importedPlayCount)decision='remote';
    // An outbound read can expose divergence, but an import opt-out must still
    // prevent it from silently applying that remote state to Coast.
    if(!importRemote && decision==='remote')decision='conflict';
    if (options.echo && !pending && decision !== 'agree') decision = 'local';
    if (!previous && decision === 'remote') {
      const actions =
        category === 'history'
          ? ['watch', 'unwatch']
          : category === 'collection'
            ? ['collect']
            : category === 'trackingStatus' ? ['pause', 'resume', 'drop', 'restore']
              : [category];
      const [{edited, queued}] = await tx.execute<{edited: boolean; queued: boolean}>(sql`
        select exists(select 1 from tracking_events where user_id=${userId} and media_id=${mediaId}
          and action in (${sql.join(actions.map(action => sql`${action}`),sql`,`)})
          and applied and source in ('coast','playback','coast-review')) as edited,
        exists(select 1 from outbox_actions where user_id=${userId}
          and payload->>'mediaId'=${mediaId} and payload->>'category'=${category}
          and state in ('pending','running')) as queued`);
      if (queued && isTraktShowTrackingFeature(category) && options.traktDirection === 'export')
        decision = 'local';
      else if (edited || queued) decision = 'conflict';
    }
    const selectedPreference = decision==='conflict'||pending ? await conflictPreference(tx,userId,connectionId) : 'manual';
    const preference=!importRemote&&selectedPreference==='remote'?'manual':selectedPreference;
    // A preferred account can also settle conflicts first observed on another destination.
    const automatic = (decision === 'conflict' || !!pending) && preference !== 'manual';
    let duplicateObservation = false;
    let watchEventId: string | undefined;
    if (automatic) {
      decision = preference;
      let winning = preference === 'remote' ? remote : local;
      if (preference === 'remote'){
        const result = await applyRemote();
        retainImportWatermark(result);
        duplicateObservation = !!(result && typeof result === 'object' && 'duplicate' in result && result.duplicate);
        if(musicHistory)winning=await localSyncValue(tx,userId,mediaId,category);
      }
      await tx
        .update(syncValues)
        .set({ conflict: false, agreed: winning, updatedAt: new Date() })
        .where(
          and(
            inArray(syncValues.connectionId, ownedConnections),
            eq(syncValues.mediaId, mediaId),
            eq(syncValues.category, category)
          )
        );
    }
    if (!automatic && (decision === 'remote' || (decision === 'agree' && options.apply))) {
      let changed = true;
      if (options.apply) {
        const result = (await options.apply(tx)) as
          | { changed?: boolean; duplicate?: boolean; reviewRequired?: boolean; importedPlayCount?:number; eventId?:string|null }
          | undefined;
        retainImportWatermark(result);
        changed = !!result?.changed && !result.duplicate && !result.reviewRequired;
        if (result?.reviewRequired) decision = 'conflict';
        else if (changed) decision = 'remote';
        if (category === 'history' && changed) watchEventId = result?.eventId ?? undefined;
      } else if(musicHistory){
        const result=await applyRemote();
        retainImportWatermark(result);
        changed=!!(result&&typeof result==='object'&&'changed' in result&&result.changed);
      } else
        await applySyncValue(
          tx,
          userId,
          mediaId,
          category,
          remote,
          options.source ?? 'provider-sync',
          options.occurredAt
        );
      if (changed)
        await enqueueSyncValueInTransaction(tx, userId, mediaId, category,musicHistory?await localSyncValue(tx,userId,mediaId,category):remote, connectionId, watchEventId);
    }
    if (options.confirmedUnwatch && options.source === 'jellyfin' && category === 'history' &&
      decision === 'remote' && previous?.remote.value === true && previous.agreed?.value === true && remote.value === false) {
      const { clearPlaysOnUnwatch } = await import('./history-removal.server');
      await clearPlaysOnUnwatch(tx,userId,mediaId,connectionId);
    }
    const agreed =
      automatic || decision === 'remote' || decision === 'agree'
        ? await localSyncValue(tx, userId, mediaId, category)
        : (previous?.agreed ?? null);
    const removal=musicHistory?await musicRemovalState(tx,userId,mediaId):undefined;
    const observedRemote=removal?{...remote,importedPlayCount,ignoredRemovedPlayCount:removal.ignored,activeImportedPlayCount:activeImportedPlayCount??removal.active}:remote;
    await tx
      .insert(syncValues)
      .values({
        connectionId,
        mediaId,
        category,
        remote:observedRemote,
        agreed,
        conflict: decision === 'conflict',
      })
      .onConflictDoUpdate({
        target: [syncValues.connectionId, syncValues.mediaId, syncValues.category],
        set: { remote:observedRemote, agreed, conflict: decision === 'conflict', updatedAt: new Date() },
      });
    if (automatic && !duplicateObservation)
      await enqueueSyncValueInTransaction(
        tx,
        userId,
        mediaId,
        category,
        musicHistory?await localSyncValue(tx,userId,mediaId,category):preference === 'remote' ? remote : local,
        preference === 'remote' ? connectionId : undefined
      );
    await options.onReconciled?.(tx, decision);
    return decision;
  });
}

export async function acknowledgeProviderValue(
  userId: string,
  connectionId: string,
  mediaId: string,
  category: ValueCategory,
  remote: JsonObject,
  accountGeneration?: string
) {
  await getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId}, 0))`);
    if(accountGeneration){
      const [sameAccount]=await tx.select({id:providerConnections.id}).from(providerConnections)
        .where(and(eq(providerConnections.id,connectionId),eq(providerConnections.userId,userId),eq(providerConnections.accountGeneration,accountGeneration))).for('share');
      if(!sameAccount)throw new Error('The connected account changed before delivery was acknowledged.');
    }
    const agreed = remote;
    const local = await localSyncValue(tx, userId, mediaId, category);
    const removal=category==='history'&&'playCount' in local?await musicRemovalState(tx,userId,mediaId):undefined;
    const observedRemote=removal?{...remote,importedPlayCount:Number(remote.playCount??0),ignoredRemovedPlayCount:removal.ignored,activeImportedPlayCount:removal.active}:remote;
    await tx
      .insert(syncValues)
      .values({ connectionId, mediaId, category, remote:observedRemote, agreed })
      .onConflictDoUpdate({
        target: [syncValues.connectionId, syncValues.mediaId, syncValues.category],
        set: { remote:observedRemote, agreed, ...(sameValue(local, remote) ? {conflict:false} : {}), updatedAt: new Date() },
      });
  });
}

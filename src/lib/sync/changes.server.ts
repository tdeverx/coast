import { isTraktShowTrackingFeature, traktPreferences, traktWatchedPercent, type TraktShowTrackingFeature } from '#lib/providers/trakt/access.js';
import { traktExportAllowed, traktFeatureAllowed } from '#lib/providers/trakt/access.server.js';
import type { MediaCategory } from '#lib/media/model.js';
import { context } from '#lib/server/diagnostics/index.js';
import { correlationId } from '#lib/diagnostics.js';
import { supportsProviderField } from '#lib/providers/capabilities.js';
import { and, eq, ne, inArray, asc, sql, isNull } from 'drizzle-orm';
import { getDb, type Database } from '#lib/server/db/index.js';
import {
  providerConnections,
  providerInstances,
  outboxActions,
  externalIds,
  systemSettings,
  notifications,
  availability,
  syncValues,
  trackingState,
  reconciliationIntents,
  works,
  lists,
} from '#lib/server/db/schema.js';
import {
  trackInTransaction,
  bulkTrackInTransaction,
  type TrackingInput,
  bulkTrackingInputSchema,
} from '#lib/core/tracking/service.server.js';
import { rateInTransaction, ratingInputSchema } from '#lib/core/ratings/service.server.js';
import * as v from 'valibot';
import { anthologyTmdb, anthologyTrakt, isAnthologyRoot } from '#lib/catalogue/anthology.server.js';

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];
type ExportChange = {
  mediaId: string;
  category: 'history' | 'collection' | 'ratings' | 'watchlist' | TraktShowTrackingFeature;
  remove?: boolean;
  value?: number;
  occurredAt?: string;
  eventId?: string;
  fromPlayback?: boolean;
  excludeConnectionId?: string;
  excludeConnectionIds?: string[];
};
async function traktConnectionsForMedia(tx: Transaction, userId: string, mediaId: string, anthology = false) {
  const [settings] = await tx.select().from(systemSettings).where(eq(systemSettings.key, 'coast'));
  if ((settings?.value as { enableTrakt?: boolean } | undefined)?.enableTrakt === false) return [];
  const [mapping] = await tx
    .select({ id: externalIds.id })
    .from(externalIds)
    .where(
      and(
        eq(externalIds.mediaId, mediaId),
        inArray(externalIds.provider, anthology ? [anthologyTmdb, anthologyTrakt] : ['trakt', 'tmdb', 'tvdb', 'imdb']),
        sql`not ${isAnthologyRoot(mediaId)}`
      )
    )
    .limit(1);
  if (!mapping) return [];
  return tx
    .select({ connection: providerConnections })
    .from(providerConnections)
    .innerJoin(providerInstances, eq(providerInstances.id, providerConnections.instanceId))
    .where(
      and(
        eq(providerConnections.userId, userId),
        eq(providerConnections.status, 'connected'),
        eq(providerInstances.provider, 'trakt'), traktExportAllowed,
        eq(providerInstances.enabled, true)
      )
    )
    .orderBy(asc(providerConnections.id)).for('share', { of: providerConnections });
}

/** Shares the existing transaction so native state and outbound intent cannot diverge. */
type QueuedChange = {
  userId: string;
  connectionId?: string;
  kind: string;
  payload: Record<string, unknown>;
  compactionKey?: string;
};

export async function enqueueInTransaction(tx: Transaction, action: QueuedChange) {
  return enqueueChanges(tx, action.userId, action.connectionId, [action]);
}

/** Callers supply distinct keys for a single connection. Retain one independent
 * job and version per intent, compacting pending work under one account lock. */
async function enqueueChanges(tx:Transaction, userId:string, connectionId:string|undefined, changes:Omit<QueuedChange,'userId'|'connectionId'>[]) {
  if (!changes.length) return;
  // Acquire the outbox FK lock before the per-connection advisory lock.
  // KEY SHARE remains compatible with sync finalization's NO KEY UPDATE.
  if (connectionId) await tx.execute(sql`select id from provider_connections where id=${connectionId} for key share`);
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`${userId}:${connectionId??'local'}`},0))`);
  const keys = changes.flatMap(change => change.compactionKey ? [change.compactionKey] : []);
  if (keys.length) {
    const replaced = await tx.update(outboxActions).set({
      state: 'cancelled', lastError: 'Replaced by a newer pending edit.', updatedAt: new Date(),
    }).where(and(
      eq(outboxActions.userId, userId),
      connectionId ? eq(outboxActions.connectionId, connectionId) : isNull(outboxActions.connectionId),
      eq(outboxActions.state, 'pending'), inArray(outboxActions.compactionKey, keys),
    )).returning({ id: outboxActions.id });
    if (replaced.length) await tx.delete(notifications).where(and(eq(notifications.userId,userId),
      inArray(notifications.sourceKey,replaced.map(old => `outbox:${old.id}`))));
  }
  await tx.insert(outboxActions).values(changes.map(change=>({
    ...change,userId,connectionId,correlationId:correlationId(context.getStore()),createdAt:sql`clock_timestamp()`,
  })));
}

export async function enqueueJellyfinIntents(tx:Transaction, userId:string, connectionId:string,
  intents: (typeof reconciliationIntents.$inferSelect)[]) {
  const watches=intents.filter(i=>i.category==='history'&&i.value.value===true&&i.value.playCount===undefined);
  if(watches.length){
    const [approved]=await tx.execute(sql`select h.id from history_previews h join provider_connections c
      on c.id=h.connection_id and c.account_generation=h.account_generation and c.sync_account_id=h.account_id
      where h.connection_id=${connectionId} and c.user_id=${userId} and h.approved`);
    if(approved){
      const selected=new Set(watches);
      intents=intents.filter(i=>!selected.has(i));
      for(let i=0;i<watches.length;i+=50){
        const historyBatch=watches.slice(i,i+50).map(row=>({workId:row.workId,version:row.version}));
        await enqueueInTransaction(tx,{userId,connectionId,kind:'jellyfin.reconcile',
          payload:{historyBatch,previewId:approved.id},compactionKey:`jellyfin-history:${historyBatch[0].version}`});
      }
    }
  }
  await enqueueChanges(tx,userId,connectionId,intents.map(intent=>({
    kind:'jellyfin.reconcile',
    payload:{mediaId:intent.workId,field:intent.category==='history'?'watched':intent.category,
      value:intent.category==='progress'?Number(intent.value.positionSeconds):Boolean(intent.value.value),
      playCount:intent.value.playCount,durationSeconds:intent.value.durationSeconds,intentVersion:intent.version,backfill:true},
    compactionKey:`jellyfin-reconcile:${intent.workId}:${intent.category}`,
  })));
}

/** List edits retain their delivery intent in the same canonical transaction. */
export async function enqueueTraktListChangeInTransaction(tx: Transaction, userId: string, listId: string) {
  const [list] = await tx.select().from(lists).where(and(eq(lists.id,listId),eq(lists.userId,userId)));
  if (!list || list.playlist) return;
  const [settings] = await tx.select().from(systemSettings).where(eq(systemSettings.key,'coast'));
  if ((settings?.value as {enableTrakt?:boolean}|undefined)?.enableTrakt === false) return;
  const connections = await tx.select({ connection: providerConnections }).from(providerConnections)
    .innerJoin(providerInstances,eq(providerInstances.id,providerConnections.instanceId))
    .where(and(eq(providerConnections.userId,userId),eq(providerConnections.status,'connected'),
      eq(providerInstances.provider,'trakt'),traktExportAllowed,eq(providerInstances.enabled,true)))
    .orderBy(asc(providerConnections.id)).for('share', { of: providerConnections });
  for (const { connection } of connections) {
    if (!traktPreferences(connection.settings).export.lists) continue;
    await enqueueInTransaction(tx,{userId,connectionId:connection.id,kind:'trakt.list-export',
      payload:{listId},compactionKey:`trakt-list:${listId}`});
  }
}

export async function enqueueCollectionProjectionInTransaction(tx:Transaction,userId:string){
  const accounts=await tx.select({id:providerConnections.id}).from(providerConnections)
    .innerJoin(providerInstances,eq(providerInstances.id,providerConnections.instanceId))
    .where(and(eq(providerConnections.userId,userId),eq(providerConnections.status,'connected'),eq(providerInstances.provider,'trakt'),traktFeatureAllowed('export', 'collection'),eq(providerInstances.enabled,true),sql`${providerConnections.settings}->'collectionProjection'->>'enabled'='true'`)).orderBy(asc(providerConnections.id)).for('share', { of: providerConnections });
  for(const account of accounts)await enqueueInTransaction(tx,{userId,connectionId:account.id,kind:'trakt.collection-project',payload:{},compactionKey:'trakt-collection-project'});
}

/** Native mutation and its outbound intent commit together, including bulk child events. */
export async function enqueueTraktChangeInTransaction(
  tx: Transaction,
  userId: string,
  change: ExportChange
) {
  // Trakt derives watched state from history. Removals go through exact play IDs.
  if (change.category === 'history' && change.remove) return;
  const [work] = await tx.select({ category: works.category, kind: works.kind }).from(works).where(eq(works.id, change.mediaId));
  if (!work || !supportsProviderField('trakt', work.category as MediaCategory, change.category, 'write')) return;
  if (isTraktShowTrackingFeature(change.category) && work.kind !== 'show' && work.kind !== 'season') return;
  let occurredAt = change.occurredAt;
  if (change.category === 'history' && !change.remove && !change.eventId && !occurredAt) {
    const [state] = await tx
      .select({ date: trackingState.lastWatchedAt })
      .from(trackingState)
      .where(and(eq(trackingState.userId, userId), eq(trackingState.mediaId, change.mediaId)));
    occurredAt = state?.date?.toISOString();
  }
  const connections = await traktConnectionsForMedia(tx, userId, change.mediaId,
    isTraktShowTrackingFeature(change.category) && work.kind === 'season');
  for (const { connection } of connections) {
    const sync = traktPreferences(connection.settings).export;
    if (connection.id === change.excludeConnectionId || change.excludeConnectionIds?.includes(connection.id)) continue;
    if(change.category==='collection'){
      if(sync.collection && (connection.settings.collectionProjection as {enabled?:boolean})?.enabled)await enqueueInTransaction(tx,{userId,connectionId:connection.id,kind:'trakt.collection-project',payload:{},compactionKey:'trakt-collection-project'});
      continue;
    }
    if (!sync[change.category] || (change.fromPlayback && sync.scrobble)) continue;
    const [conflict] = await tx
      .select({ id: syncValues.id })
      .from(syncValues)
      .where(
        and(
          eq(syncValues.connectionId, connection.id),
          eq(syncValues.mediaId, change.mediaId),
          eq(syncValues.category, change.category),
          eq(syncValues.conflict, true)
        )
      );
    if (conflict) continue;
    await enqueueInTransaction(tx, {
      userId,
      connectionId: connection.id,
      kind: 'trakt.export',
      payload: { ...change, occurredAt },
      compactionKey:
        change.category === 'history' ? undefined : `trakt:${change.category}:${change.mediaId}`,
    });
  }
}
/** Manual Jellyfin edits use the same durable transaction as native tracking. */
async function enqueueJellyfinChange(
  tx: Transaction,
  userId: string,
  mediaId: string,
  action: string,
  value?: boolean | number,
  excludeConnectionId?: string,
  durationSeconds?: number,
  watchEventId?: string
) {
  const field =
    action === 'watch' || action === 'unwatch'
      ? 'history'
      : action === 'favourite'
        ? 'favourite'
        : action === 'progress'
          ? 'progress'
          : null;
  if (!field || (excludeConnectionId&&action==='unwatch')) return;
  const [work]=await tx.select({category:works.category}).from(works).where(eq(works.id,mediaId));
  if (!work || !supportsProviderField('jellyfin', work.category as MediaCategory, field, 'write')) return;
  const connections = await tx.select({id:providerConnections.id, settings:providerConnections.settings}).from(providerConnections)
    .innerJoin(providerInstances,eq(providerInstances.id,providerConnections.instanceId))
    .where(and(eq(providerConnections.userId,userId),eq(providerConnections.status,'connected'),eq(providerInstances.provider,'jellyfin'),eq(providerInstances.enabled,true),
      sql`(${providerConnections.settings}->>'reconcileTracking'='true' or (${!excludeConnectionId && field!=='history'} and exists(select 1 from availability a where a.connection_id=${providerConnections.id} and a.user_id=${userId} and a.media_id=${mediaId} and a.state='available')))`))
    .orderBy(asc(providerConnections.id));
  for (const connection of connections) {
    if (connection.id === excludeConnectionId) continue;
    let desired:Record<string,unknown>=field==='progress'?{positionSeconds:Number(value??0),durationSeconds:durationSeconds??0}:{value:action==='unwatch'?false:Boolean(value??true)};
    if(field==='history'){const {localSyncValue}=await import('#lib/sync/values.server.js');const local=await localSyncValue(tx,userId,mediaId,'history');if('playCount' in local)desired=local;}
    const version=crypto.randomUUID();
    await tx.insert(reconciliationIntents).values({connectionId:connection.id,workId:mediaId,category:field,value:desired,version})
      .onConflictDoUpdate({target:[reconciliationIntents.connectionId,reconciliationIntents.workId,reconciliationIntents.category],set:{value:desired,version,updatedAt:new Date()}});
    const [mapped]=await tx.select({id:availability.id}).from(availability).where(and(eq(availability.userId,userId),eq(availability.connectionId,connection.id),eq(availability.mediaId,mediaId),eq(availability.state,'available'))).limit(1);
    if(!mapped)continue;
    const [conflict] = await tx
      .select({ id: syncValues.id })
      .from(syncValues)
      .where(
        and(
          eq(syncValues.connectionId, connection.id),
          eq(syncValues.mediaId, mediaId),
          eq(
            syncValues.category,
            action === 'favourite' ? 'favourite' : action === 'progress' ? 'progress' : 'history'
          ),
          eq(syncValues.conflict, true)
        )
      );
    if (conflict) continue;
    await enqueueInTransaction(tx, {
      userId,
      connectionId: connection.id,
      kind: 'jellyfin.user-state',
      payload: {
        mediaId,
        intentVersion:version,
        backfill:!!excludeConnectionId,
        field:
          action === 'progress' ? 'progress' : action === 'favourite' ? 'favourite' : 'watched',
        ...(durationSeconds !== undefined ? { durationSeconds } : {}),
        value: action === 'unwatch' ? false : (value ?? true),
        playCount: desired.playCount,
        ...(watchEventId ? { watchEventId } : {}),
      },
      compactionKey: `jellyfin:${action === 'progress' ? 'progress' : action === 'favourite' ? 'favourite' : 'watched'}:${mediaId}`,
    });
  }
}
export async function enqueueSyncValueInTransaction(
  tx: Transaction,
  userId: string,
  mediaId: string,
  category: import('./values.server').ValueCategory,
  value: Record<string, unknown>,
  excludeConnectionId?: string,
  watchEventId?: string
) {
  if(category==='progress'&&!Number(value.durationSeconds))return;
  // A first-provider import has no other destination. Avoid its capability,
  // identity and projection queries; actual recipients retain all checks below.
  const providers:('jellyfin'|'trakt')[]=category==='favourite'?['jellyfin']:
    category==='history'||category==='progress'?['jellyfin','trakt']:['trakt'];
  const [destination]=await tx.select({id:providerConnections.id}).from(providerConnections)
    .innerJoin(providerInstances,eq(providerInstances.id,providerConnections.instanceId))
    .where(and(eq(providerConnections.userId,userId),eq(providerConnections.status,'connected'),eq(providerInstances.enabled,true),
      inArray(providerInstances.provider,providers),excludeConnectionId?ne(providerConnections.id,excludeConnectionId):undefined)).limit(1);
  if(!destination)return;
  if (category === 'history' || category === 'favourite')
    await enqueueJellyfinChange(
      tx,
      userId,
      mediaId,
      category === 'history' ? (value.value ? 'watch' : 'unwatch') : 'favourite',
      Boolean(value.value),
      excludeConnectionId,
      undefined,
      category === 'history' && value.value === true ? watchEventId : undefined
    );
  if (category === 'favourite') return;
  if (category === 'progress') {
    const duration = Number(value.durationSeconds);
    if (!duration) return;
    await enqueueJellyfinChange(
      tx,
      userId,
      mediaId,
      'progress',
      Number(value.positionSeconds),
      excludeConnectionId,
      duration
    );
    for (const { connection } of await traktConnectionsForMedia(tx, userId, mediaId)) {
      if (
        connection.id === excludeConnectionId ||
        !traktPreferences(connection.settings).export.progress
      )
        continue;
      await enqueueInTransaction(tx, {
        userId,
        connectionId: connection.id,
        kind: 'trakt.progress',
        payload: {
          mediaId,
          progress: (Number(value.positionSeconds) / duration) * 100,
          resolved: true,
          durationSeconds: duration,
        },
        compactionKey: `trakt-progress:${mediaId}`,
      });
    }
    return;
  }
  await enqueueTraktChangeInTransaction(tx, userId, {
    mediaId,
    category,
    value: typeof value.value === 'number' ? value.value : undefined,
    occurredAt: category === 'rewatch' && typeof value.value === 'string' ? value.value : undefined,
    eventId: category === 'history' && value.value === true ? watchEventId : undefined,
    remove: value.value === false || value.value === null,
    excludeConnectionId,
  });
}
export async function trackWithExports(userId: string, input: TrackingInput, transaction?: Transaction) {
  const apply = async (tx: Transaction) => {
    const result = await trackInTransaction(tx, userId, input);
    if (result.trackingStatusChanged)
      await enqueueTraktChangeInTransaction(tx, userId, {
        mediaId: input.mediaId,
        category: 'trackingStatus',
        remove: !(result.state.paused || result.state.dropped),
      });
    if (
      result.changed &&
      result.eventId &&
      !result.reviewRequired &&
      !result.duplicate &&
      ['watch', 'unwatch', 'watchlist', 'collect'].includes(input.action)
    )
      await enqueueTraktChangeInTransaction(tx, userId, {
        mediaId: input.mediaId,
        category:
          input.action === 'watchlist'
            ? 'watchlist'
            : input.action === 'collect'
              ? 'collection'
              : 'history',
        remove: input.action === 'unwatch' || input.value === false,
        eventId: result.eventId,
      });
    if (result.changed && !result.reviewRequired && !result.duplicate)
      await enqueueJellyfinChange(
        tx,
        userId,
        input.mediaId,
        input.action,
        input.action === 'favourite' ? result.state.favourite : input.action === 'progress' ? result.state.positionSeconds : undefined,
        undefined, input.action === 'progress' ? result.state.durationSeconds ?? 0 : undefined,
        input.action === 'watch' ? result.eventId ?? undefined : undefined
      );
    if (result.changed && !result.reviewRequired && !result.duplicate && input.action === 'unwatch') {
      const { clearPlaysOnUnwatch } = await import('./history-removal.server');
      if (await clearPlaysOnUnwatch(tx, userId, input.mediaId)) {
        const [state] = await tx.select().from(trackingState).where(and(eq(trackingState.userId,userId),eq(trackingState.mediaId,input.mediaId)));
        if (state) result.state = state;
      }
    }
    if(result.changed && !result.reviewRequired){
      await enqueueCollectionProjectionInTransaction(tx,userId);
    }
    return result;
  };
  return transaction ? apply(transaction) : getDb().transaction(apply);
}
export async function bulkTrackWithExports(
  userId: string,
  input: v.InferInput<typeof bulkTrackingInputSchema>,
  transaction?: Transaction
) {
  const apply = async (tx: Transaction) => {
    const result = await bulkTrackInTransaction(tx, userId, input);
    const progressIds=result.events.filter(event=>event.action==='progress').map(event=>event.mediaId);
    const progressRows=progressIds.length?await tx.select().from(trackingState).where(and(eq(trackingState.userId,userId),inArray(trackingState.mediaId,progressIds))):[];
    const progressById=new Map(progressRows.map(row=>[row.mediaId,row]));
    for (const event of result.events) {
      await (await import('#lib/server/public-api/webhooks.server.js')).emitWebhook(tx,userId,'tracking.changed',{workId:event.mediaId,action:event.action});
      const state=progressById.get(event.mediaId);
      await enqueueJellyfinChange(tx, userId, event.mediaId, event.action,event.action==='progress'?state?.positionSeconds??0:undefined,undefined,state?.durationSeconds??0,
        event.action === 'watch' ? event.eventId ?? undefined : undefined);
      if (event.action === 'unwatch') {
        const { clearPlaysOnUnwatch } = await import('./history-removal.server');
        await clearPlaysOnUnwatch(tx, userId, event.mediaId);
      }
      if (event.action === 'progress') continue;
      await enqueueTraktChangeInTransaction(tx, userId, {
        mediaId: event.mediaId,
        category: 'history',
        remove: event.action === 'unwatch',
        eventId: event.eventId,
      });
    }
    if(result.changed)await enqueueCollectionProjectionInTransaction(tx,userId);
    return result;
  };
  return transaction ? apply(transaction) : getDb().transaction(apply);
}
export async function rateWithExports(
  userId: string,
  input: v.InferInput<typeof ratingInputSchema>,
  transaction?: Transaction
) {
  const apply = async (tx: Transaction) => {
    const result = await rateInTransaction(tx, userId, input);
    if (result.changed)
      await enqueueTraktChangeInTransaction(tx, userId, {
        mediaId: input.mediaId,
        category: 'ratings',
        value: input.value ?? undefined,
        remove: input.value === null,
      });
    if(result.changed)await enqueueCollectionProjectionInTransaction(tx,userId);
    return result.rating;
  };
  return transaction ? apply(transaction) : getDb().transaction(apply);
}

/** Called under the user's tracking lock so state and playback provider intent commit together. */
export async function enqueuePlaybackActionsInTransaction(
  tx: Transaction,
  userId: string,
  input: {
    sessionId: string;
    viewingId?: string;
    connectionId: string;
    mediaId: string;
    jellyfinEvent: 'start' | 'progress' | 'stop';
    traktEvent?: 'start' | 'pause' | 'stop';
    positionSeconds: number;
    durationSeconds: number;
    paused: boolean;
    operationalOnly?: boolean;
    cleanupOnly?: boolean;
  }
) {
  await enqueueInTransaction(tx, {
    userId,
    connectionId: input.connectionId,
    kind: 'jellyfin.scrobble',
    payload: {
      sessionId: input.sessionId,
      event: input.jellyfinEvent,
      positionSeconds: input.positionSeconds,
      paused: input.paused,
      ...(input.cleanupOnly ? { cleanupOnly: true } : {}),
    },
    compactionKey:
      input.jellyfinEvent === 'progress' ? `playback:${input.sessionId}:progress` : undefined,
  });
  if(input.operationalOnly)return;
  const progress = input.durationSeconds
    ? (input.positionSeconds / input.durationSeconds) * 100
    : 0;
  // The stop that ends this viewing reports the watch. A pause this late adds nothing.
  if (input.traktEvent === 'pause' && progress >= traktWatchedPercent) return;
  const connections = await traktConnectionsForMedia(tx, userId, input.mediaId);
  const [presence]=await tx.execute<{enabled:boolean}>(sql`select coast_feature_enabled(${userId}::uuid,'presence') as enabled`);
  for (const { connection } of connections) {
    const sync = traktPreferences(connection.settings).export;
    if (sync?.scrobble && input.traktEvent && presence.enabled)
      await enqueueInTransaction(tx, {
        userId,
        connectionId: connection.id,
        kind: 'trakt.scrobble',
        payload: {
          sessionId: input.viewingId ?? input.sessionId,
          mediaId: input.mediaId,
          event: input.traktEvent,
          progress,
        },
      });
    else if (sync?.progress && !sync.scrobble && input.durationSeconds && progress < traktWatchedPercent)
      await enqueueInTransaction(tx, {
        userId,
        connectionId: connection.id,
        kind: 'trakt.progress',
        payload: {
          sessionId: input.sessionId,
          mediaId: input.mediaId,
          progress,
        },
        compactionKey: `trakt-progress:${input.mediaId}`,
      });
  }
}

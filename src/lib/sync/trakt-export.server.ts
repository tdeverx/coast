import { historyBackfillSource } from '#lib/providers/trakt/access.server.js';
import { requireFeature } from '#lib/server/features.js';
import {
  reconcileProviderValue,
  acknowledgeProviderValue,
  localSyncValue,
  sameValue,
  type ValueCategory,
} from '#lib/sync/values.server.js';
import * as v from 'valibot';
import { and, eq, sql } from 'drizzle-orm';
import { getDb } from '#lib/server/db/index.js';
import {
  media,
  episodes,
  trackingEvents,
  removedTrackingSources,
  syncValues,
  socialScrobbleDeliveries,
  providerConnections,
  watchProviderLinks,
  syncCheckpoints,
  type JsonObject,
} from '#lib/server/db/schema.js';
import { PermanentActionError } from '#lib/server/queue/index.js';
import { getTrakt } from '#lib/providers/trakt/connection.server.js';
import type { SyncPreferences } from '#lib/providers/contracts.js';
import type { TraktRecord, TraktAdapter } from '#lib/providers/trakt/adapter.server.js';
import { traktEntry, traktPlurals, exportIdentity, exportTarget, resolveTraktHistoryTarget, resolveTraktShowTarget } from '#lib/sync/trakt-identity.server.js';
import { isTraktShowTrackingFeature, traktAllows, type TraktShowTrackingFeature } from '#lib/providers/trakt/access.js';
import { linkWatch, traktPlayReference } from './watch-links.server';
import { enqueueInTransaction } from './changes.server';
import type { WatchTransaction } from './watch-links.server';
import { recordedWatches } from '#lib/core/tracking/recorded-watches.server.js';
import { assertJobLease, jobCheckpoint, readJobCheckpoint } from '#lib/server/queue/execution.js';

type HistoryTarget = NonNullable<Awaited<ReturnType<typeof resolveTraktHistoryTarget>>>;
type TraktConnection = Pick<typeof providerConnections.$inferSelect, 'id'|'syncAccountId'|'accountGeneration'|'settings'>;

async function saveHistoryReceipt(tx: WatchTransaction, userId: string, connection: TraktConnection,
  mediaId: string, watchId: string, remoteId: unknown, traktAction?: string) {
  const reference = traktPlayReference(remoteId);
  if (!reference) return;
  const [link] = await linkWatch(tx,userId,connection.id,connection.accountGeneration,mediaId,reference,watchId,{traktAction}) ?? [];
  if (link?.watchId !== null || !traktAllows(connection.settings,'export','history')) return;
  // A deletion can commit while the provider is acknowledging an outbound play.
  await enqueueInTransaction(tx,{ userId, connectionId:connection.id, kind:'history.remove', payload:{
    mediaId, provider:'trakt', automatic:true, accountId:connection.syncAccountId,
    events:[{ action:'watch',source:'trakt',sourceEventId:`${connection.id}:history:${reference}`,occurredAt:null }],
  }});
}

/** Read the provider value before overwriting it; imports alone cannot detect edits made since the last sync. */
export async function readTraktValue(adapter: TraktAdapter, mediaId: string, category: Exclude<ValueCategory, 'history' | TraktShowTrackingFeature>) {
  const [item] = await getDb().select().from(media).where(eq(media.id, mediaId));
  if (!item || item.kind === 'collection' || category === 'favourite')
    throw new PermanentActionError('Unsupported Trakt value.');
  const target = await exportTarget(mediaId, item.kind);
  if (!target) throw new PermanentActionError('This anthology has a Coast-only rating.');
  const identity = target.ids;
  const matches = (record: TraktRecord) => {
    const entry = traktEntry(record);
    return (
      entry?.kind === target.kind &&
      Object.entries(identity).some(
        ([provider, id]) =>
          String(entry.item.ids[provider as keyof typeof entry.item.ids]) === String(id)
      )
    );
  };
  if (category === 'collection' && item.kind === 'episode') {
    if(identity.trakt){
      for await(const page of adapter.collectionEpisodePages())
        if(page.some(record=>record.episode.ids.trakt===identity.trakt))return {value:true};
      return {value:false};
    }
    const [episode] = await getDb()
      .select()
      .from(episodes)
      .where(eq(episodes.mediaId, mediaId));
    if (!episode) throw new PermanentActionError('Episode identity is missing.');
    const story = episode.seasonId ? await exportTarget(episode.seasonId, 'season') : undefined;
    const grouped = story?.kind === 'show';
    const showIds = grouped ? story.ids : await exportIdentity(episode.showId, 'show');
    for await (const page of adapter.collectionEpisodePages()) {
      if (page.some(record => {
        const comparable=Object.keys(identity).filter(provider=>record.episode.ids[provider as keyof typeof record.episode.ids]!=null);
        if(comparable.length)return matches(record);
        return record.episode.season === (grouped ? 1 : episode.seasonNumber) && record.episode.number === episode.episodeNumber &&
          Object.entries(showIds).some(([provider,id]) => String(record.show.ids[provider as keyof typeof record.show.ids]) === String(id));
      })) return { value:true };
    }
    return { value:false };
  }
  for (let page = 1; page <= 10000; page++) {
    const records = await adapter.read(category, page);
    const record = records.find(matches);
    if (record) {
      if (category === 'ratings') return { value: record.rating ? record.rating / 2 : null };
      if (category === 'progress') {
        const duration = (item.runtimeMinutes ?? 0) * 60;
        return {
          positionSeconds: Math.round(duration * (record.progress ?? 0) * 10) / 1000,
          durationSeconds: duration,
        };
      }
      return { value: true };
    }
    // Trakt can cap page sizes. Only an empty page proves absence, which
    // can otherwise be mistaken for agreement and suppress a removal.
    if (!records.length) {
      return category === 'progress'
        ? { positionSeconds: 0, durationSeconds: (item.runtimeMinutes ?? 0) * 60 }
        : { value: category === 'ratings' ? null : false };
    }
  }
  throw new Error('Trakt value lookup exceeded the supported page bound.');
}

export async function executeTraktExport(
  userId: string,
  connectionId: string,
  input: Record<string, unknown>
) {
  const category = input.category;
  if (isTraktShowTrackingFeature(category))
    return exportShowTracking(userId, connectionId, category, input, await getTrakt(userId, connectionId, 'export', category));
  if (category !== 'history' && category !== 'collection' && category !== 'ratings' && category !== 'watchlist')
    throw new PermanentActionError('Unsupported Trakt export.');
  if (category === 'history' && input.remove === true) return;
  const context = await getTrakt(userId, connectionId, 'export', category);
  if (!context.sync[category]) return;
  if (category === 'history' && input.backfill === true)
    return backfillWatchHistory(userId, input, context);
  if (category === 'history' && context.connection.syncAccountId && v.is(v.pipe(v.string(),v.uuid()),input.eventId)) {
    const [linked] = await getDb().select({ id: watchProviderLinks.watchId }).from(watchProviderLinks)
      .where(and(eq(watchProviderLinks.accountId,context.connection.syncAccountId),eq(watchProviderLinks.watchId,input.eventId))).limit(1);
    if (linked) return;
  }
  const mediaId = String(input.mediaId);
  const [item] = await getDb().select({ kind: media.kind }).from(media).where(eq(media.id, mediaId));
  if (item?.kind === 'show' && !(await exportTarget(mediaId, item.kind))) return;
  const desired = {
    value: category === 'ratings' ? (input.remove ? null : input.value) : !input.remove,
  };
  const local = await getDb().transaction((tx) =>
    localSyncValue(tx, userId, mediaId, category)
  );
  if (!sameValue(local, desired)) return;
  let history: HistoryTarget | undefined;
  let remote: JsonObject;
  if (category === 'history') {
    if (item?.kind !== 'movie' && item?.kind !== 'episode') return {skipped:1};
    history = await resolveTraktHistoryTarget(context.adapter, mediaId, item.kind);
    if (!history) return {skipped:1};
    remote = { value: (await context.adapter.historyFor(history.kind, history.id)).length > 0 };
  } else {
    remote = await readTraktValue(context.adapter, mediaId, category);
  }
  const decision = await reconcileProviderValue(
    userId,
    connectionId,
    mediaId,
    category,
    remote,
    {
      source: 'trakt', traktDirection: 'export', accountGeneration: context.connection.accountGeneration,
    }
  );
  if (decision === 'conflict') return {applied:0,review:1};
  if (decision === 'remote') return;
  // Fresh reconciliation already acknowledged an identical value. History
  // still needs its exact play receipt, even when both watched flags are true.
  if (decision === 'agree' && category !== 'history') return;
  const result = await dispatchTraktExport(userId, input, context, history);
  if (result?.skipped) return result;
  await acknowledgeProviderValue(userId, connectionId, String(input.mediaId), category, {
    value: category === 'ratings' ? (input.remove ? null : input.value) : !input.remove,
  },context.connection.accountGeneration);
}

async function backfillWatchHistory(userId: string, input: Record<string, unknown>, context: Awaited<ReturnType<typeof getTrakt>>) {
  const before = v.parse(v.pipe(v.string(),v.isoTimestamp()),input.before);
  const { connection } = context;
  const destination = connection.syncAccountId;
  const db = getDb();
  if (!destination || input.destinationAccountId !== destination)
    throw new PermanentActionError('Verify the Trakt destination and enable a fresh history backfill.');
  const source = await historyBackfillSource(db,userId,destination);
  if (source !== input.sourceAccountId)
    throw new PermanentActionError('The Trakt history source changed. Review the accounts before retrying.');
  const checkpoint = await readJobCheckpoint();
  const sameScope = checkpoint?.task === 'trakt-history-backfill' && checkpoint.generation === connection.accountGeneration
    && checkpoint.destination === destination && checkpoint.source === source;
  let after: string | null = sameScope ? v.parse(v.pipe(v.string(),v.uuid()),checkpoint.after) : null;
  for (;;) {
    const events = await db.execute<{ eventId: string; mediaId: string }>(sql`
      select w.event_id as "eventId",w.media_id as "mediaId" from (${recordedWatches(userId)}) w
      join tracking_events event on event.id=w.event_id join media m on m.id=w.media_id and not m.catalogue_excluded
      where w.occurred_at_known and event.created_at<=${before}::timestamptz
        and (${after}::uuid is null or w.event_id>${after}::uuid)
        and ${source ? sql`w.trakt_play and exists (
          select 1 from watch_provider_links src where src.account_id=${source}
            and src.watch_id=w.event_id and src.media_id=w.media_id and src.reference ~ '^[0-9]+$'
            and split_part(event.source_event_id,':',1)=${connection.id}::text
            and split_part(event.source_event_id,':',3)=src.reference)` : sql`w.source<>'trakt'`}
        and not exists(select 1 from watch_provider_links l where l.watch_id=w.event_id and l.account_id=${destination} and l.media_id=w.media_id and l.reference ~ '^[0-9]+$')
        and not exists(select 1 from sync_values s where s.connection_id=${connection.id} and s.media_id=w.media_id
          and s.category='history' and s.conflict)
      order by w.event_id limit 20`);
    if (!events.length) return;
    for (const event of events) {
      await assertJobLease(db);
      const result = await dispatchTraktExport(userId, { category:'history', mediaId:event.mediaId, eventId:event.eventId }, context);
      if (result?.skipped) throw new PermanentActionError('Trakt could not identify a history entry. Review its title before resuming.');
      const [receipt] = await db.execute(sql`select 1 from watch_provider_links where account_id=${destination}
        and watch_id=${event.eventId} and media_id=${event.mediaId} and reference ~ '^[0-9]+$'`);
      if (!receipt) throw new Error('Waiting for a confirmed Trakt history receipt.');
      after = event.eventId;
      await jobCheckpoint({ task:'trakt-history-backfill', source, destination, generation:connection.accountGeneration, after });
    }
  }
}

export async function exportShowTracking(
  userId: string, connectionId: string, category: TraktShowTrackingFeature,
  input: Record<string, unknown>, context: Pick<Awaited<ReturnType<typeof getTrakt>>, 'adapter' | 'sync' | 'connection'>
) {
  const { adapter, sync, connection } = context;
  if (!sync[category]) return;
  const { mediaId, remove, occurredAt } = v.parse(v.object({
    mediaId: v.pipe(v.string(), v.uuid()),
    remove: v.optional(v.boolean(), false),
    occurredAt: v.optional(v.pipe(v.string(), v.isoTimestamp(), v.transform(date => new Date(date).toISOString()))),
  }), input);
  if (category === 'rewatch' && !remove && !occurredAt)
    throw new PermanentActionError('The rewatch has no start date.');
  const desired = { value: category === 'trackingStatus' ? !remove : remove ? null : occurredAt! };
  const current = () => getDb().transaction(tx => localSyncValue(tx, userId, mediaId, category));
  if (!sameValue(await current(), desired)) return;
  const [item] = await getDb().select({ kind: media.kind }).from(media).where(eq(media.id, mediaId));
  if (item?.kind !== 'show' && item?.kind !== 'season') return { skipped: 1 };
  const id = await resolveTraktShowTarget(adapter, mediaId, item.kind);
  if (!id) return { skipped: 1 };
  const generation = connection.accountGeneration;
  if (category === 'rewatch') {
    const remote = { value: await adapter.showRewatchDate(id) };
    const decision = await reconcileProviderValue(userId, connectionId, mediaId, category, remote, {
      source: 'trakt', traktDirection: 'export', accountGeneration: generation,
    });
    if (decision === 'conflict') return { applied: 0, review: 1 };
    if (decision !== 'local' || !sameValue(await current(), desired)) return;
    if (await adapter.writeShowRewatch(id, remove ? null : occurredAt!) !== desired.value)
      throw new PermanentActionError('Trakt saved a different rewatch start date. Review the date before retrying.');
  } else {
    // The explicit local edit is a binary, idempotent write. There is no reason
    // to fetch the whole remote drop list for every edited show.
    if (!sameValue(await current(), desired)) return;
    await adapter.writeDroppedShow(id, !remove);
  }
  await acknowledgeProviderValue(userId, connectionId, mediaId, category, desired, generation);
}

// A committed intent survives a lost reply, cancellation or a worker restart.
// Once claimed, only reads can resolve uncertainty for this account and minute.
async function deliverWatch(userId: string, connection: TraktConnection, adapter: TraktAdapter,
  target: HistoryTarget, mediaId: string, watchId: string, occurredAt: string,
  write: () => Promise<void>) {
  const db = getDb();
  const accountId = connection.syncAccountId;
  if (!accountId) throw new PermanentActionError('Verify the Trakt account before exporting history.');
  const time = Date.parse(occurredAt);
  const minute = Math.floor(time / 60_000) * 60_000;
  const key = {connectionId:connection.id, kind:`trakt-write:${target.kind}:${target.id}:${minute}`};
  const scope = and(eq(syncCheckpoints.connectionId,key.connectionId),eq(syncCheckpoints.kind,key.kind));
  const cursor = JSON.stringify([accountId, mediaId, watchId, occurredAt]);
  const ambiguous = () => new PermanentActionError('This Trakt play is ambiguous. Review history before retrying.');
  const lookup = async () => {
    const rows = await adapter.historyMinute(target.kind,target.id,time);
    const exact = rows.filter(row => Date.parse(row.watched_at!) === time);
    const rounded = rows.filter(row => Date.parse(row.watched_at!) === minute);
    if (exact.length > 1 || (!exact.length && rounded.length && rows.length > 1)) throw ambiguous();
    return { match:exact[0], rounded:rounded[0], empty:!rows.length };
  };
  let observation = await lookup();
  const intentState = await db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId},0))`);
    const [active] = await tx.execute(sql`select 1 from provider_connections c join tracking_events e on e.user_id=c.user_id
      where c.id=${connection.id} and c.user_id=${userId} and c.account_generation=${connection.accountGeneration}
        and c.sync_account_id=${accountId} and c.status='connected' and e.id=${watchId} and e.media_id=${mediaId}
        and e.action='watch' and e.applied and e.merged_into is null and e.occurred_at_known
        and date_trunc('milliseconds',e.occurred_at)=${occurredAt}::timestamptz for share of c,e`);
    if (!active) throw new PermanentActionError('The Trakt account or Coast watch changed.');
    await assertJobLease(tx,true);
    const [intent] = await tx.select().from(syncCheckpoints).where(scope);
    if (intent) {
      if (intent.scanId !== connection.accountGeneration || (intent.cursor !== cursor && intent.cursor !== 'empty:'+cursor))
        throw ambiguous();
      return {pending:true, empty:intent.cursor === 'empty:'+cursor};
    }
    if (observation.match) return {pending:false, empty:false};
    // Never adopt a pre-existing approximate match, or write past it.
    if (observation.rounded) throw ambiguous();
    const [linked] = await tx.select().from(watchProviderLinks).where(and(
      eq(watchProviderLinks.accountId,accountId),eq(watchProviderLinks.watchId,watchId))).limit(1);
    if (linked) throw ambiguous();
    await tx.insert(syncCheckpoints).values({...key,scanId:connection.accountGeneration,
      cursor:observation.empty ? 'empty:'+cursor : cursor});
    return {pending:false, empty:observation.empty};
  });
  if (!intentState.pending && !observation.match) {
    await write();
    observation = await lookup();
  }
  const match = observation.match ?? observation.rounded;
  if (!match) throw new Error('Waiting for a confirmed Trakt history receipt. Retry will only check history.');
  await db.transaction(async tx => {
    if (!observation.match) {
      if (!intentState.empty) throw ambiguous();
      // A minute-only response cannot distinguish two local plays.
      const [other] = await tx.execute(sql`select 1 from tracking_events where user_id=${userId} and media_id=${mediaId}
        and action='watch' and applied and id<>${watchId} and occurred_at>=${new Date(minute).toISOString()}::timestamptz
        and occurred_at<${new Date(minute+60_000).toISOString()}::timestamptz limit 1`);
      if (other) throw ambiguous();
    }
    await saveHistoryReceipt(tx,userId,connection,mediaId,watchId,match.id,match.action);
    const [receipt] = await tx.select().from(watchProviderLinks).where(and(eq(watchProviderLinks.accountId,accountId),
      eq(watchProviderLinks.mediaId,mediaId),eq(watchProviderLinks.reference,String(match.id))));
    if (!receipt || (receipt.watchId !== null && receipt.watchId !== watchId)) throw ambiguous();
    await tx.delete(syncCheckpoints).where(and(scope,eq(syncCheckpoints.scanId,connection.accountGeneration),eq(syncCheckpoints.cursor,intentState.empty ? 'empty:'+cursor : cursor)));
  });
}

/** Shared dispatch engine; only server-resolved adapters can reach it. */
export function exportTraktToAdapter(
  userId: string,
  input: Record<string, unknown>,
  context: { adapter: TraktAdapter; sync: SyncPreferences }
) {
  return dispatchTraktExport(userId, input, context);
}

async function dispatchTraktExport(
  userId: string,
  input: Record<string, unknown>,
  { adapter, sync, connection }: { adapter: TraktAdapter; sync: SyncPreferences; connection?: TraktConnection },
  history?: HistoryTarget
) {
  const data = v.parse(
    v.object({
      mediaId: v.pipe(v.string(), v.uuid()),
      category: v.picklist(['history', 'collection', 'ratings', 'watchlist']),
      remove: v.optional(v.boolean(), false),
      value: v.optional(v.number()),
      occurredAt: v.optional(v.string()),
      eventId: v.optional(v.string()),
    }),
    input
  );
  if (!sync[data.category]) return;
  if (data.category === 'history' && data.remove) return;
  const [item] = await getDb().select().from(media).where(eq(media.id, data.mediaId));
  if (!item) throw new PermanentActionError('The Coast media item no longer exists.');
  if (item.kind === 'collection')
    throw new PermanentActionError('This media type cannot be exported to Trakt.');
  if (data.category === 'history') {
    if (item.kind !== 'movie' && item.kind !== 'episode') return {skipped:1};
    history ??= await resolveTraktHistoryTarget(adapter, item.id, item.kind);
    if (!history || history.kind !== item.kind) return {skipped:1};
  }
  const target = history ? { kind: history.kind, ids: { trakt: history.id } } : await exportTarget(item.id, item.kind);
  if (!target) return;
  const { ids } = target;
  if (!Object.keys(ids).length)
    throw new PermanentActionError('This title has no identity Trakt can match.');
  const plural = traktPlurals[target.kind];
  let occurredAt = data.occurredAt;
  if (data.eventId) {
    const [event] = await getDb()
      .select()
      .from(trackingEvents)
      .where(
        and(
          eq(trackingEvents.id, data.eventId),
          eq(trackingEvents.userId, userId),
          eq(trackingEvents.mediaId, item.id)
        )
      );
    if (!event) {
      const [removed] = await getDb()
        .select()
        .from(removedTrackingSources)
        .where(
          and(
            eq(removedTrackingSources.userId, userId),
            eq(removedTrackingSources.source, 'removed-coast-event'),
            eq(removedTrackingSources.sourceEventId, data.eventId)
          )
        );
      if (removed) return;
      throw new PermanentActionError('The export has no matching Coast event.');
    }
    if (data.category === 'history' && !data.remove && !event.occurredAtKnown)
      throw new PermanentActionError(
        'This completion has no known date. Dated history was not exported to Trakt.'
      );
    occurredAt = event.occurredAt.toISOString();
  }
  if (data.category === 'history' && !data.remove && !occurredAt)
    throw new PermanentActionError(
      'This completion has no known date. Dated history was not exported to Trakt.'
    );
  const record = {
    ids,
    ...(data.category === 'history' && occurredAt ? { watched_at: occurredAt } : {}),
    ...(data.category === 'ratings' && !data.remove
      ? { rating: Math.round((data.value || 0) * 2) }
      : {}),
  };
  if (history && !data.remove && occurredAt) {
    const write = () => adapter.write('history', { [plural]: [record] });
    if (connection && data.eventId)
      return deliverWatch(userId,connection,adapter,history,item.id,data.eventId,occurredAt,write);
    if (connection) throw new PermanentActionError('This Trakt watch needs a Coast event ID before export.');
    const matches = await adapter.historyMinute(history.kind,history.id,Date.parse(occurredAt));
    if (!matches.length) await write();
    else if (matches.length !== 1 || Date.parse(matches[0].watched_at!) !== Date.parse(occurredAt))
      throw new PermanentActionError('This Trakt watch needs an exact event identity.');
    return;
  }
  await adapter.write(data.category, { [plural]: [record] }, data.remove);
}

export async function executeLiveScrobble(
  userId: string,
  connectionId: string,
  input: Record<string, unknown>
) {
  return executeLiveScrobbleToAdapter(userId,connectionId,input,await getTrakt(userId,connectionId, 'export', 'scrobble'));
}
export async function executeLiveScrobbleToAdapter(userId:string,connectionId:string,input:Record<string,unknown>,{adapter,sync,connection}:Awaited<ReturnType<typeof getTrakt>>) {
  if(connection.userId!==userId||connection.id!==connectionId)throw new PermanentActionError('The connected account is unavailable.');
  const data = v.parse(
    v.object({
      mediaId: v.pipe(v.string(), v.uuid()),
      sessionId: v.pipe(v.string(), v.uuid()),
      event: v.picklist(['start', 'pause', 'stop']),
      progress: v.pipe(v.number(), v.minValue(0), v.maxValue(100)),
    }),
    input
  );
  if (!sync.scrobble) return;
  await requireFeature(userId,'presence');
  await requireFeature(userId,'screen');
  // Terminal pauses queued by older versions have no resumable position or watch receipt.
  if (data.event === 'pause' && data.progress === 100) return { skipped: 1 };
  const [item] = await getDb().select().from(media).where(eq(media.id, data.mediaId));
  if (!item || (item.kind !== 'movie' && item.kind !== 'episode')) return;
  const ids = await exportIdentity(item.id, item.kind);
  if (!Object.keys(ids).length) return {skipped:1};
  // Only completion can create history. Reserve its evidence before sending so a lost
  // response cannot silently become a second play on retry.
  const completion=data.event==='stop' && data.progress>=80 && data.sessionId;
  if(completion){
    const [previous]=await getDb().select().from(socialScrobbleDeliveries).where(and(eq(socialScrobbleDeliveries.connectionId,connectionId),eq(socialScrobbleDeliveries.sessionId,completion)));
    if(previous?.accountGeneration===connection.accountGeneration){
      if(previous.state==='confirmed')return;
      throw new PermanentActionError('Scrobble delivery is uncertain. Review Trakt history before retrying.');
    }
    await getDb().insert(socialScrobbleDeliveries).values({connectionId,sessionId:completion,workId:data.mediaId,accountGeneration:connection.accountGeneration,state:'uncertain'}).onConflictDoUpdate({target:[socialScrobbleDeliveries.connectionId,socialScrobbleDeliveries.sessionId],set:{accountGeneration:connection.accountGeneration,state:'uncertain',remoteId:null,updatedAt:new Date()}});
  }
  const receipt=await adapter.scrobble(data.event, item.kind as 'movie' | 'episode', ids, data.progress);
  if(completion){
    if(receipt.action!=='scrobble')throw new PermanentActionError('Trakt did not confirm a completed play. Review Trakt history before retrying.');
    await getDb().transaction(async tx=>{
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId},0))`);
      const [current]=await tx.select().from(providerConnections).where(eq(providerConnections.id,connectionId)).for('update');
      if(current?.accountGeneration!==connection.accountGeneration)return;
      await tx.update(socialScrobbleDeliveries).set({remoteId:String(receipt.id),state:'confirmed',updatedAt:new Date()}).where(and(eq(socialScrobbleDeliveries.connectionId,connectionId),eq(socialScrobbleDeliveries.sessionId,completion),eq(socialScrobbleDeliveries.accountGeneration,connection.accountGeneration)));
      const [watch] = await tx.select({ id: trackingEvents.id }).from(trackingEvents).where(and(eq(trackingEvents.userId,userId),
        eq(trackingEvents.source,'playback'),eq(trackingEvents.sourceEventId,`playback:${completion}`)));
      if (watch) await saveHistoryReceipt(tx,userId,current,data.mediaId,watch.id,receipt.id,'scrobble');
    });
  }
}

export async function executeProgressExport(
  userId: string,
  connectionId: string,
  input: Record<string, unknown>
) {
  const data = v.parse(
    v.object({
      mediaId: v.pipe(v.string(), v.uuid()),
      progress: v.pipe(v.number(), v.minValue(0), v.maxValue(100)),
      resolved: v.optional(v.boolean(), false),
      durationSeconds: v.optional(v.number()),
    }),
    input
  );
  const { adapter, sync, connection } = await getTrakt(userId, connectionId, 'export', 'progress');
  if (!sync.progress || (sync.scrobble && !data.resolved)) return;
  const [item] = await getDb().select().from(media).where(eq(media.id, data.mediaId));
  if (!item || (item.kind !== 'movie' && item.kind !== 'episode')) return;
  const ids = await exportIdentity(item.id, item.kind);
  if (!Object.keys(ids).length) return {skipped:1};
  const duration = data.durationSeconds ?? (item.runtimeMinutes ?? 0) * 60;
  const desired = {
    positionSeconds: Math.round(duration * data.progress * 10) / 1000,
    durationSeconds: duration,
  };
  if (data.resolved) {
    const local = await getDb().transaction((tx) =>
      localSyncValue(tx, userId, item.id, 'progress')
    );
    if (!sameValue(local, desired)) return;
    const remote = await readTraktValue(adapter, item.id, 'progress');
    const decision = await reconcileProviderValue(
      userId,
      connectionId,
      item.id,
      'progress',
      remote,
      { source: 'trakt', traktDirection: 'export', accountGeneration: connection.accountGeneration }
    );
    if (decision === 'conflict') return {applied:0,review:1};
    if (decision === 'remote' || decision === 'agree') return;
  } else {
    const [pending] = await getDb()
      .select({ id: syncValues.id })
      .from(syncValues)
      .where(
        and(
          eq(syncValues.connectionId, connectionId),
          eq(syncValues.mediaId, item.id),
          eq(syncValues.category, 'progress'),
          eq(syncValues.conflict, true)
        )
      );
    if (pending) return {applied:0,review:1};
  }
  if (data.progress === 0) await adapter.clearProgress(item.kind as 'movie' | 'episode', ids);
  else await adapter.scrobble('pause', item.kind as 'movie' | 'episode', ids, data.progress);
  await acknowledgeProviderValue(userId, connectionId, item.id, 'progress', desired, connection.accountGeneration);
}

import { reconcileProviderList } from '#lib/sync/list-values.server.js';
import { reconcileProviderValue } from '#lib/sync/values.server.js';
import { and, eq, sql } from 'drizzle-orm';
import { getDb } from '#lib/server/db/index.js';
import {
  lists,
  media,
  providerConnections,
  removedTrackingSources,
  syncValues,
  syncListValues,
  trackingEvents,
} from '#lib/server/db/schema.js';
import { notify } from '#lib/server/notifications/index.js';
import { getTrakt } from '#lib/providers/trakt/connection.server.js';
import { isAnthologyRoot } from '#lib/catalogue/anthology.server.js';
import { trackInTransaction } from '#lib/core/tracking/service.server.js';
import type { SyncCategory } from '#lib/providers/contracts.js';
import { isTraktShowTrackingFeature, type TraktShowTrackingFeature, type TraktTrackingPreferences } from '#lib/providers/trakt/access.js';
import type { TraktActivityCategory, TraktRecord, TraktAdapter } from '#lib/providers/trakt/adapter.server.js';
import { resolveTraktShowTarget, traktEntry } from '#lib/sync/trakt-identity.server.js';
import { compactTraktHistory, type TraktHistoryTitles } from '#lib/sync/trakt-history.js';
import { jobCheckpoint, jobExecution, readJobCheckpoint } from '#lib/server/queue/execution.js';
import { freshCategories } from './trakt-batch.server';
import { stageInitialImport, stagedTraktCategory, stagedTraktLists, unchangedRewatches, unchangedTraktFeeds, type StageCommit } from './trakt-staging.server';
import { createTraktImportMatcher } from './trakt-import-match.server';
import { linkWatch, traktPlayReference, nearbyUnlinkedWatch, watchLink } from './watch-links.server';

export async function importTrakt(
  userId: string,
  connectionId: string,
  scope: 'tracking' | 'lists' | 'initial'
) {
  const context = await getTrakt(userId, connectionId);
  const preferences=context.sync;
  const sync =
    scope === 'initial' ? preferences : scope === 'tracking'
      ? { ...preferences, lists: false }
      : {
          ...preferences,
          history: false,
          progress: false,
          collection: false,
          ratings: false,
          watchlist: false,
          trackingStatus: false,
          rewatch: false,
        };
  return importTraktFromAdapter(userId, connectionId, { ...context, sync, accountGeneration: context.connection.accountGeneration });
}

/** Internal engine: service entrypoints resolve the authenticated connection before supplying capabilities. */
export async function importTraktFromAdapter(
  userId: string,
  connectionId: string,
  { adapter, sync, accountGeneration }: { adapter: TraktAdapter; sync: TraktTrackingPreferences; accountGeneration?: string }
) {
  // A list-only worker resumes from its durable header and member stages.
  const checkpoint = jobExecution.getStore()?.kind === 'trakt.lists-import' ? null : await readJobCheckpoint();
  const resume = checkpoint?.task === 'trakt-import' ? checkpoint : null;
  const completedCategories = new Set(Array.isArray(resume?.categories) ? resume.categories.filter((value): value is string => typeof value === 'string') : []);
  const completedLists = new Set(Array.isArray(resume?.lists) ? resume.lists.filter((value): value is string => typeof value === 'string') : []);
  let imported = typeof resume?.imported === 'number' ? resume.imported : 0,
    review = typeof resume?.review === 'number' ? resume.review : 0,
    unmatched = typeof resume?.unmatched === 'number' ? resume.unmatched : 0;
  const match = createTraktImportMatcher(userId, connectionId);
  let snapshot: ReturnType<TraktAdapter['activitySnapshot']> | undefined;
  const peek = jobExecution.getStore()?.purpose === 'scheduled'
    ? () => snapshot ??= adapter.activitySnapshot() : undefined;
  let grouped = resume?.grouped === true;
  const commitChunk = async () => {
    await jobCheckpoint({ task: 'trakt-import', grouped, categories: [...completedCategories], lists: [...completedLists], imported, review, unmatched });
  };
  const seen = new Set<string>();
  const confirmedRewatch = async (mediaId: string) => {
    const [item] = await getDb().select({ kind: media.kind }).from(media).where(eq(media.id, mediaId));
    if (item?.kind !== 'show' && item?.kind !== 'season') return;
    const id = await resolveTraktShowTarget(adapter, mediaId, item.kind);
    if (id) return { value: await adapter.showRewatchDate(id) };
  };
  const apply = async (
    category: Exclude<SyncCategory, 'lists' | 'scrobble'> | TraktShowTrackingFeature,
    record: TraktRecord,
    staged?: StageCommit
  ) => {
    if (category === 'rewatch' && !record.reset_at) return;
    const item = staged?.matched ? staged.matched.item : await match(record);
    if (item === undefined && category !== 'history') {
      if(category==='collection')throw new Error('Trakt returned a collection observation without an item identity.');
      return;
    }
    // A play ID alone cannot prove that an older watch disappeared. Only
    // matched movies and episodes can contribute to a complete history census.
    if (!item || (category === 'history' && item.kind !== 'movie' && item.kind !== 'episode')) {
      if (staged) await staged.skipUnmatched();
      else unmatched++;
      return true;
    }
    if(category==='collection'){
      if(!staged)seen.add(item.id);
      const {isGeneratedProjection}=await import('#lib/collection/projection.server.js');
      if(await isGeneratedProjection(connectionId,item.id))return;
    }
    const timestamp =
      record.watched_at ||
      record.paused_at ||
      record.rated_at ||
      record.collected_at ||
      record.listed_at;
    const sourceEventId = `${connectionId}:${category}:${record.id ?? traktEntry(record)?.item.ids.trakt}:${timestamp || 'initial'}`;
    if (category === 'history') {
      const [removed] = await getDb()
        .select()
        .from(removedTrackingSources)
        .where(
          and(
            eq(removedTrackingSources.userId, userId),
            eq(removedTrackingSources.source, 'trakt'),
            eq(removedTrackingSources.sourceEventId, sourceEventId)
          )
        );
      if (removed) return;
    }
    if (category === 'ratings') {
      if (record.rating && record.rating >= 1 && record.rating <= 10) {
        const decision = await reconcileProviderValue(
          userId,
          connectionId,
          item.id,
          category,
          { value: record.rating / 2 },
          { source: 'trakt', accountGeneration:staged?.generation,onReconciled:staged?(tx,decision)=>staged.commit(tx,item.id,decision):undefined }
        );
        if (!staged) {
          if (decision === 'conflict') review++;
          else if (decision === 'remote') imported++;
          seen.add(item.id);
        }
        return true;
      }
      return;
    }
    if (
      category === 'progress' &&
      (item.kind === 'show' || item.kind === 'season')
    )
      return;
    const duration = (item.runtimeMinutes || 0) * 60;
    if (category === 'progress' && !duration) return;
    if (isTraktShowTrackingFeature(category) && (!record.show || (item.kind !== 'show' && item.kind !== 'season'))) return;
    if(!staged)seen.add(item.id);
    const remote =
      category === 'progress'
        ? {
            positionSeconds:
              Math.round(((duration * (record.progress || 0)) / 100) * 1000) / 1000,
            durationSeconds: duration,
          }
        : { value: category === 'rewatch' ? record.reset_at! : true };
    const decision = await reconcileProviderValue(
      userId,
      connectionId,
      item.id,
      category,
      remote,
      {
        source: 'trakt',
        accountGeneration:staged?.generation ?? accountGeneration,
        onReconciled:staged?(tx,decision)=>staged.commit(tx,item.id,decision):undefined,
        occurredAt: timestamp,
        ...(category === 'history'
          ? {
              apply: async (tx) => {
                const reference = traktPlayReference(record.id);
                const evidence = { traktAction: record.action };
                const [connection] = reference ? await tx.select({ id: providerConnections.syncAccountId,
                  generation: providerConnections.accountGeneration }).from(providerConnections)
                  .where(and(eq(providerConnections.id, connectionId), eq(providerConnections.userId, userId))) : [];
                if (reference && connection?.id) {
                  const [linked] = await watchLink(tx, connection.id, item.id, reference);
                  if (linked) return { duplicate: true };
                  const [legacy] = await tx.select({ id: trackingEvents.id, mergedInto: trackingEvents.mergedInto,
                    applied: trackingEvents.applied }).from(trackingEvents).where(and(eq(trackingEvents.userId,userId),
                    eq(trackingEvents.source,'trakt'),eq(trackingEvents.sourceEventId,sourceEventId),eq(trackingEvents.mediaId,item.id)));
                  if (legacy && (legacy.applied || legacy.mergedInto)) {
                    await linkWatch(tx,userId,connectionId,connection.generation,item.id,reference,legacy.mergedInto ?? legacy.id,evidence);
                    return { duplicate: true };
                  }
                  const existing = timestamp && Number.isFinite(Date.parse(timestamp)) &&
                    await nearbyUnlinkedWatch(tx,userId,connection.id,item.id,timestamp,{provider:'trakt',
                      kind:record.movie?'movie':'episode',runtimeSeconds:(item.runtimeMinutes ?? record.movie?.runtime ?? record.episode?.runtime ?? 0)*60,
                      action:record.action});
                  if (existing) {
                    await linkWatch(tx,userId,connectionId,connection.generation,item.id,reference,existing,evidence);
                    await tx.insert(trackingEvents).values({ userId, mediaId: item.id, action: 'watch', source: 'trakt',
                      sourceEventId, occurredAt: new Date(timestamp!), applied: false, mergedInto: existing }).onConflictDoNothing();
                    return { duplicate: true };
                  }
                }
                const result = await trackInTransaction(tx, userId, {
                  mediaId: item.id,
                  action: 'watch',
                  source: 'trakt',
                  sourceEventId,
                  occurredAt: timestamp,
                });
                if (reference && connection?.id && result.eventId && !result.reviewRequired)
                  await linkWatch(tx,userId,connectionId,connection.generation,item.id,reference,result.eventId,evidence);
                return result;
              },
            }
          : {}),
      }
    );
    if(!staged){
      if (decision === 'conflict') review++;
      else if (decision === 'remote') imported++;
    }
    return true;
  };
  // A cold job can share catalogue and first-write work across all selected
  // feeds. Finalisation, removals and conflicts always use the ordinary fences.
  if (jobExecution.getStore()?.purpose === 'bootstrap' && !grouped && !completedCategories.size) {
    const feeds = [...freshCategories, 'lists' as const].filter(category => sync[category]);
    if (feeds.length) {
      await stageInitialImport(userId, connectionId, adapter, match, feeds);
      grouped = true;
      await commitChunk();
    }
  }
  // Reconcile history before current resume positions.
  const ordered = [
    'history',
    'progress',
    'collection',
    'ratings',
    'watchlist',
    'trackingStatus',
    'rewatch',
  ] as const;
  const pending = ordered.filter(category => sync[category] && !completedCategories.has(category));
  let firstChanged: typeof pending[number] | undefined;
  for (const [index, category] of pending.entries()) {
    if (completedCategories.has(category)) continue;
    if (category === 'rewatch' && peek && await unchangedRewatches(userId,connectionId,adapter)) {
      completedCategories.add(category);
      continue;
    }
    if (peek && category !== 'rewatch' && category !== firstChanged) {
      const changed = !grouped && !resume && index === 0 ? new Set<TraktActivityCategory>() : undefined;
      const skipped = await unchangedTraktFeeds(userId,connectionId,pending.slice(index),await peek(),changed);
      if (changed && changed.size > 1) {
        // Share catalogue resolution and fresh private writes across feeds.
        // A resume position must still be compared after history has settled.
        const feeds = freshCategories.filter(key => changed.has(key) && key !== 'progress');
        if (feeds.length > 1) {
          const settled = await stageInitialImport(userId,connectionId,adapter,match,feeds,await peek());
          grouped = true;
          for (const stage of settled ?? []) {
            imported += stage.imported;
            review += stage.review;
            unmatched += stage.unmatched;
            completedCategories.add(stage.category);
          }
          if (settled?.length) await commitChunk();
        }
      }
      for (const key of skipped) completedCategories.add(key);
      // The first non-reusable category was just checked. No intervening
      // writes occur while advancing past the clean prefix.
      firstChanged = pending[index + skipped.length];
      if (skipped.length || completedCategories.has(category)) continue;
    }
    const readPage = (page: number) => category === 'trackingStatus' ? adapter.droppedShowsPage(page)
      : category === 'rewatch' ? adapter.rewatchingShowsPage(page) : adapter.read(category, page);
    if(jobExecution.getStore()) {
      const result=await stagedTraktCategory({userId,connectionId,category,adapter,match,
        openingStamp:snapshot && (await snapshot)(category),
        readPage:isTraktShowTrackingFeature(category)?readPage:undefined,
        missingValue:category==='rewatch'?confirmedRewatch:undefined,apply:(record,commit)=>apply(category,record,commit)});
      imported+=result.imported;review+=result.review;unmatched+=result.unmatched;
      completedCategories.add(category);
      await commitChunk();
      continue;
    }
    seen.clear();
    const unmatchedBefore = unmatched;
    const history: TraktRecord[] = [];
    const historyTitles: TraktHistoryTitles = new Map();
    for (let page = 1; ; page++) {
      const records = await readPage(page);
      if (category === 'history')
        for (const record of records) history.push(compactTraktHistory(record, historyTitles));
      else for (const record of records) await apply(category, record);
      if (!records.length) break;
      if (page >= 10000) throw new Error('Trakt import exceeded the supported page bound.');
    }
    if (category === 'history') {
      historyTitles.clear();
      history.sort((a, b) => (a.watched_at || '').localeCompare(b.watched_at || ''));
      for (const record of history) await apply(category, record);
    }
    if (category === 'collection') {
      for await (const page of adapter.collectionEpisodePages())
        for (const record of page) await apply(category, record);
    }
    const previous = unmatched !== unmatchedBefore ? [] : await getDb()
      .select()
      .from(syncValues)
      .where(and(eq(syncValues.connectionId, connectionId), eq(syncValues.category, category),
        category==='rewatch'?sql`${syncValues.remote}->>'value' is not null`:undefined,
        category==='trackingStatus'?sql`${syncValues.remote}->'value'='true'::jsonb`:undefined,
        sql`not ${isAnthologyRoot(syncValues.mediaId)}`));
    for (const entry of previous)
      if (!seen.has(entry.mediaId)) {
        if(category==='collection'){const {isGeneratedProjection}=await import('#lib/collection/projection.server.js');if(await isGeneratedProjection(connectionId,entry.mediaId))continue;}
        const remote =
          category === 'rewatch'
            ? await confirmedRewatch(entry.mediaId)
            : category === 'ratings'
            ? { value: null }
            : category === 'progress'
              ? {
                  positionSeconds: 0,
                  durationSeconds: Number(entry.remote.durationSeconds) || 0,
                }
              : { value: false };
        if (!remote) continue;
        const decision = await reconcileProviderValue(
          userId,
          connectionId,
          entry.mediaId,
          category,
          remote,
          { source: 'trakt', accountGeneration }
        );
        if (decision === 'conflict') review++;
      }
    // Absence reconciliation needs the entire category's observed set. Yield
    // only after it finishes, so a resumed category never revokes unseen pages.
    completedCategories.add(category);
    await commitChunk();
  }
  let listsAdded = 0, membershipsAdded = 0;
  if(sync.lists&&jobExecution.getStore()){
    const skipped = peek && await unchangedTraktFeeds(userId,connectionId,['lists'],await peek());
    if (!skipped?.length) {
      const result=await stagedTraktLists(userId,connectionId,adapter,match,snapshot && (await snapshot)('lists'));
      listsAdded = result.listsAdded;
      membershipsAdded = result.membershipsAdded;
      imported += result.imported + membershipsAdded;
      review+=result.review;
      unmatched+=result.unmatched;
    }
  }else if (sync.lists) {
    const [connection] = await getDb()
      .select()
      .from(providerConnections)
      .where(
        and(eq(providerConnections.id, connectionId), eq(providerConnections.userId, userId))
      );
    if (!connection) throw new Error('Connection not found.');
    const observed = new Set<string>();
    for (const remote of await adapter.lists()) {
      const mapped = Object.entries(
        (connection.settings.exportedLists as Record<string, string>) ?? {}
      ).find(([, id]) => id === String(remote.ids.trakt))?.[0];
      let [local] = await getDb()
        .select()
        .from(lists)
        .where(
          and(
            eq(lists.userId, userId),
            mapped
              ? eq(lists.id, mapped)
              : and(
                  eq(lists.sourceConnectionId, connectionId),
                  eq(lists.sourceAccountId,connection.syncAccountId!),
                  eq(lists.externalId, String(remote.ids.trakt))
                )
          )
        );
      if (local?.playlist) continue;
      const initial = !local;
      if (!local)
        [local] = await getDb()
          .insert(lists)
          .values({
            userId,
            name: remote.name,
            description: remote.description,
            source: 'trakt',
            sourceAccountId: connection.syncAccountId,
            externalId: String(remote.ids.trakt),
            sourceConnectionId: connectionId,
          })
          .returning();
      observed.add(local.id);
      if (!initial && completedLists.has(String(remote.ids.trakt))) continue;
      const members: string[] = [];
      const unmatchedBefore = unmatched;
      for (const record of await adapter.listItems(String(remote.ids.trakt))) {
        const item = await match(record);
        if (item) members.push(item.id);
        else if (item === null) unmatched++;
      }
      const decision = await reconcileProviderList(
        userId,
        connectionId,
        local.id,
        {
          name: remote.name,
          description: (remote.description ?? '')
            .split('\n')
            .filter((line) => !line.startsWith('Coast reference: '))
            .join('\n')
            .trim(),
          items: members,
        },
        initial,
        { accountGeneration, partial: unmatched !== unmatchedBefore,
          onReconciled: async (_tx, decision, added) => {
            if (initial) listsAdded++;
            membershipsAdded += added;
            if (decision === 'remote') imported += 1 + added;
          },
          initialSnapshot: { name: remote.name, description: remote.description ?? '' } }
      );
      if (decision === 'conflict') review++;
      completedLists.add(String(remote.ids.trakt));
      await commitChunk();
    }
    const previous = await getDb()
      .select()
      .from(syncListValues)
      .where(eq(syncListValues.connectionId, connectionId));
    for (const entry of previous)
      if (!observed.has(entry.listId))
        await reconcileProviderList(userId, connectionId, entry.listId, {
          name: String(entry.remote.name ?? 'Deleted list'),
          description: String(entry.remote.description ?? ''),
          items: [],
          deleted: true,
        });
  }
  if (imported||review||unmatched)await notify({
    userId,
    kind: 'sync',
    title: 'Trakt import complete',
    body: `Imported ${imported} ${imported===1?'change':'changes'}.${review ? ` ${review} need review in Sync conflicts.` : ''}${unmatched ? ` ${unmatched} ${unmatched===1?'entry remains':'entries remain'} unmatched. Admins can review identified titles in Integrations.` : ''}`,
    data:{actorId:userId,subjectId:connectionId,destination:review?'/settings/pending':'/settings/connections'},
    sourceKey: `trakt-import:${connectionId}`,
  });
  return { imported, review, unmatched, ...(sync.lists ? { listsAdded, membershipsAdded } : {}) };
}

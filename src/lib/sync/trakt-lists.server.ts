import { traktPreferences } from '#lib/providers/trakt/access.js';
import { traktFeatureAllowed } from '#lib/providers/trakt/access.server.js';
import { context } from '#lib/server/diagnostics/index.js';
import { correlationId } from '#lib/diagnostics.js';
import { reconcileProviderList, acknowledgeProviderList } from '#lib/sync/list-values.server.js';
import * as v from 'valibot';
import { and, eq, sql, asc } from 'drizzle-orm';
import { getDb } from '#lib/server/db/index.js';
import {
  media,
  lists,
  listItems,
  providerConnections,
  providerInstances,
  outboxActions,
  syncListValues,
} from '#lib/server/db/schema.js';
import { PermanentActionError } from '#lib/server/queue/index.js';
import { getTrakt } from '#lib/providers/trakt/connection.server.js';
import type { SyncPreferences } from '#lib/providers/contracts.js';
import type { TraktAdapter, TraktRecord } from '#lib/providers/trakt/adapter.server.js';
import {
  traktEntry,
  type TraktKind,
  type TraktIds,
  traktPlurals,
  exportTargets,
} from '#lib/sync/trakt-identity.server.js';
import { createTraktResolver } from '#lib/catalogue/trakt-identity.server.js';
import { matchTraktList } from './trakt-list-matching';

type ListObservation = { id: string; name: string; description: string; records: TraktRecord[] };

function remoteEntries(records: TraktRecord[]) {
  return records.map(record => {
    const entry = traktEntry(record);
    if (!entry || record.id == null)
      throw new PermanentActionError('Trakt returned an incomplete list. Review its entries before exporting.');
    return { kind: entry.kind, ids: entry.item.ids, rankId: record.id };
  });
}

export async function executeTraktListExport(
  userId: string,
  connectionId: string,
  input: Record<string, unknown>
) {
  const { listId } = v.parse(v.object({ listId: v.pipe(v.string(), v.uuid()) }), input);
  const context = await getTrakt(userId, connectionId, 'export', 'lists');
  if (!context.sync.lists) return;
  const [list] = await getDb()
    .select()
    .from(lists)
    .where(and(eq(lists.id, listId), eq(lists.userId, userId)));
  if (!list || list.playlist) return;
  const [pending] = await getDb()
    .select()
    .from(syncListValues)
    .where(
      and(
        eq(syncListValues.connectionId, connectionId),
        eq(syncListValues.listId, listId),
        eq(syncListValues.conflict, true)
      )
    );
  if (pending) return {applied:0,review:1};
  const remoteId =
    (list.sourceConnectionId === connectionId ? list.externalId : null) ||
    (context.connection.settings.exportedLists as Record<string, string>)?.[listId];

  let observed: ListObservation | undefined;
  if (remoteId) {
    const remote = (await context.adapter.lists()).find(entry => String(entry.ids.trakt) === remoteId);
    const members: string[] = [];
    if (remote) {
      const records = await context.adapter.listItems(remoteId);
      const resolveTrakt = createTraktResolver();
      await resolveTrakt.prepare(records);
      for (const record of records) {
        const item = await resolveTrakt(record);
        if (!item || record.id == null)
          throw new PermanentActionError('Trakt returned an incomplete list. Review its entries before exporting.');
        members.push(item.id);
      }
      const description = (remote.description ?? '').split('\n')
        .filter(line => !line.startsWith('Coast reference: ')).join('\n').trim();
      observed = { id: remoteId, name: remote.name, description, records };
    }
    const decision = await reconcileProviderList(userId, connectionId, listId, {
      name: observed?.name ?? list.name,
      description: observed?.description ?? '',
      items: members,
      ...(!remote ? { deleted: true } : {}),
    }, false, {direction:'export',accountGeneration:context.connection.accountGeneration});
    if (decision === 'conflict') return {applied:0,review:1};
    if (decision === 'remote' || decision === 'agree') return;
  }
  const sent = await exportTraktListToAdapter(userId, connectionId, input, context, observed);
  if (sent) await acknowledgeProviderList(connectionId, listId, sent, context.connection.accountGeneration);
}

/** The public entrypoint supplies the authenticated account; fixtures use the same reconciliation. */
export async function exportTraktListToAdapter(
  userId: string,
  connectionId: string,
  input: Record<string, unknown>,
  {
    adapter,
    sync,
    connection,
  }: {
    adapter: TraktAdapter;
    sync: SyncPreferences;
    connection: typeof providerConnections.$inferSelect;
  },
  observed?: ListObservation
) {
  const { listId } = v.parse(v.object({ listId: v.pipe(v.string(), v.uuid()) }), input);
  if (connection.id !== connectionId || connection.userId !== userId)
    throw new PermanentActionError('The Trakt connection does not belong to this account.');
  if (!sync.lists) return;
  // Capture metadata and ordered membership together. Network requests must
  // never acknowledge a later local edit as if it had been transmitted.
  const snapshot = await getDb().transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId},0))`);
    const [list] = await tx.select().from(lists)
      .where(and(eq(lists.id,listId),eq(lists.userId,userId))).for('update');
    if (!list || list.playlist) return null;
    const local = await tx.select({ item: media, position: listItems.position }).from(listItems)
      .innerJoin(media,eq(media.id,listItems.mediaId)).where(eq(listItems.listId,listId))
      .orderBy(asc(listItems.position));
    return { list, local };
  });
  if (!snapshot) return;
  const { list, local } = snapshot;
  const exportable = local.flatMap(({ item }) => item.kind === 'collection' ? [] : [{ mediaId: item.id, kind: item.kind }]);
  const targets = await exportTargets(exportable);
  const desired = targets.map(target => {
    if (!target) throw new PermanentActionError('Add the individual seasons to export a grouped anthology to Trakt.');
    if (!Object.keys(target.ids).length)
      throw new PermanentActionError('This list contains a title with no identity Trakt can match.');
    return target;
  });
  const marker = `Coast reference: ${list.id}`;
  let remoteId =
    (list.source === 'trakt' && list.sourceConnectionId === connectionId
      ? list.externalId
      : null) ||
    (connection.settings.exportedLists as Record<string, string> | undefined)?.[list.id];
  if (observed && observed.id !== remoteId) throw new PermanentActionError('The Trakt list changed before delivery.');
  let created = false;
  if (!remoteId) {
    const existing = (await adapter.lists()).find((remote) =>
      remote.description?.split('\n').includes(marker)
    );
    created = !existing;
    remoteId = existing
      ? String(existing.ids.trakt)
      : String(
          (
            await adapter.createList(
              list.name,
              [list.description, marker].filter(Boolean).join('\n\n')
            )
          ).ids.trakt
        );
    if (existing) await adapter.updateList(remoteId,list.name,[list.description,marker].filter(Boolean).join('\n\n'));
    const [saved] = await getDb()
      .update(providerConnections)
      .set({
        settings: sql`jsonb_set(${providerConnections.settings},'{exportedLists}',coalesce(${providerConnections.settings}->'exportedLists','{}'::jsonb)||jsonb_build_object(${list.id}::text,${remoteId}::text),true)`,
      })
      .where(and(eq(providerConnections.id,connectionId),eq(providerConnections.accountGeneration,connection.accountGeneration)))
      .returning({id:providerConnections.id});
    if(!saved)throw new PermanentActionError('The Trakt account changed before the list was linked.');
  } else if (!observed || observed.name !== list.name || observed.description !== (list.description ?? '')) {
    await adapter.updateList(remoteId, list.name, [list.description,marker].filter(Boolean).join('\n\n'));
  }

  // Use the same complete list that passed reconciliation. A newly created
  // private list starts empty, while a recovered link needs its own census.
  const before = remoteEntries(observed?.records ?? (created ? [] : await adapter.listItems(remoteId)));
  const initial = matchTraktList(desired, before);
  const additions = desired.filter((_, index) => !initial.matches[index]);
  if (additions.length) {
    const payload: Record<(typeof traktPlurals)[TraktKind], { ids: TraktIds }[]> = {
      movies: [], shows: [], seasons: [], episodes: [],
    };
    for (const { kind, ids } of additions) payload[traktPlurals[kind]].push({ ids });
    await adapter.writeList(remoteId, payload);
  }
  const current = additions.length ? remoteEntries(await adapter.listItems(remoteId)) : before;
  const matched = additions.length ? matchTraktList(desired, current) : initial;
  const rank = matched.matches.flatMap(entry => entry ? [entry.rankId] : []);
  if (rank.length !== desired.length || new Set(rank).size !== desired.length ||
    current.length !== rank.length + matched.removed.length)
    throw new PermanentActionError('Trakt did not retain every exported list item. Review the title identities before retrying.');

  const removedRanks = new Set(initial.removed.map(entry => entry.rankId));
  if (matched.removed.length) {
    // A concurrent remote addition was never approved for removal.
    if (matched.removed.some(entry => !removedRanks.has(entry.rankId)))
      throw new Error('The remote Trakt list changed during delivery. Retry reconciliation.');
    const removed: Record<(typeof traktPlurals)[TraktKind], { ids: Record<string, unknown> }[]> = {
      movies: [], shows: [], seasons: [], episodes: [],
    };
    for (const entry of matched.removed) removed[traktPlurals[entry.kind]].push({ ids: entry.ids });
    await adapter.writeList(remoteId, removed, true);
  }
  const retained = current.filter(entry => !removedRanks.has(entry.rankId));
  if (rank.some((id,index) => retained[index]?.rankId !== id)) await adapter.reorderList(remoteId, rank);
  return {name:list.name,description:list.description ?? '',items:local.filter(row=>row.item.kind!=='collection').map(row=>row.item.id)};
}

export async function deleteListWithExports(userId: string, listId: string) {
  return getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId},0))`);
    const [list] = await tx
      .select()
      .from(lists)
      .where(
        and(
          eq(lists.userId, userId),
          eq(lists.id, v.parse(v.pipe(v.string(), v.uuid()), listId))
        )
      );
    if (!list) throw new Error('List not found.');
    if (list.playlist) {
      await tx.delete(lists).where(eq(lists.id, list.id));
      return { deleted: true };
    }
    const connections = await tx
      .select({connection:providerConnections})
      .from(providerConnections)
      .innerJoin(providerInstances,eq(providerInstances.id,providerConnections.instanceId))
      .where(and(eq(providerConnections.userId,userId),eq(providerConnections.status,'connected'),
        eq(providerInstances.provider,'trakt'),eq(providerInstances.enabled,true),traktFeatureAllowed('export', 'lists')))
      .orderBy(asc(providerConnections.id)).for('share',{of:providerConnections});
    for (const {connection} of connections) {
      if (!traktPreferences(connection.settings).export.lists) continue;
      const externalId =
        list.source === 'trakt' && list.sourceConnectionId === connection.id
          ? list.externalId
          : (connection.settings.exportedLists as Record<string, string> | undefined)?.[
              list.id
            ];
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtextextended(${`${userId}:${connection.id}`},0))`
      );
      await tx
        .update(outboxActions)
        .set({ state: 'cancelled', updatedAt: new Date() })
        .where(
          and(
            eq(outboxActions.connectionId, connection.id),
            eq(outboxActions.kind, 'trakt.list-export'),
            eq(outboxActions.state, 'pending'),
            sql`${outboxActions.payload}->>'listId'=${list.id}`
          )
        );
      // A running create can finish after local deletion; the tombstone resolves its stable marker at dispatch.
      await tx.insert(outboxActions).values({
        correlationId: correlationId(context.getStore()),
        userId,
        connectionId: connection.id,
        kind: 'trakt.list-delete',
        payload: { listId: list.id, ...(externalId ? { externalId } : {}) },
        createdAt: sql`clock_timestamp()`,
      });
    }
    await tx.delete(lists).where(eq(lists.id, list.id));
    return { deleted: true };
  });
}

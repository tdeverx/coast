import { traktExportAllowed } from '#lib/providers/trakt/access.server.js';
import { traktAllows, traktPreferences } from '#lib/providers/trakt/access.js';
import { conflictPreference } from './preference.server';
import { and, asc, eq, inArray, or, sql } from 'drizzle-orm';
import { getDb, type Database } from '#lib/server/db/index.js';
import {
  lists,
  listItems,
  providerConnections,
  providerInstances,
  syncListValues,
  media,
} from '#lib/server/db/schema.js';
import { decideSync, sameValue } from './values.server';
import { enqueueInTransaction } from './changes.server';
import { assertJobLease } from '#lib/server/queue/execution.js';

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];
export type ListValue = { name: string; description: string; items: string[]; deleted?: boolean };
/** Provider list comparisons cover only kinds Trakt can represent. */
export function projectProviderList(value: ListValue, supported: ReadonlySet<string>): ListValue {
  return {...value,items:value.items.filter(id=>supported.has(id))};
}

/** Replace supported slots while preserving every unsupported local member and
 * its order relative to the other unsupported members. */
export function mergeProviderListItems(current: string[], remote: string[], supported: ReadonlySet<string>) {
  const pending = [...new Set(remote.filter(id=>supported.has(id)))];
  let next = 0;
  const merged = current.flatMap(id=>supported.has(id) ? next<pending.length ? [pending[next++]] : [] : [id]);
  return [...merged,...pending.slice(next)];
}

async function supportedListItems(tx: Transaction, ids: string[]) {
  const unique = [...new Set(ids)], supported = new Set<string>();
  for (let start=0; start<unique.length; start+=1000) {
    const rows = await tx.select({id:media.id}).from(media)
      .where(and(inArray(media.id,unique.slice(start,start+1000)),inArray(media.kind,['movie','show','season','episode'])));
    for (const row of rows) supported.add(row.id);
  }
  return supported;
}

export async function projectProviderListInTransaction(tx: Transaction, value: ListValue) {
  return projectProviderList(value,await supportedListItems(tx,value.items));
}

export async function localListValue(
  tx: Transaction,
  userId: string,
  listId: string
): Promise<ListValue> {
  const [list] = await tx.select({
    name: lists.name, description: lists.description,
    items: sql<string[]>`coalesce((select jsonb_agg(media_id order by position,added_at,id) from list_items where list_id=lists.id),'[]'::jsonb)`,
  }).from(lists).where(and(eq(lists.id, listId), eq(lists.userId, userId)));
  if (!list) throw new Error('List not found.');
  return { ...list, description: list.description ?? '' };
}

async function applyListValue(tx: Transaction, listId: string, value: ListValue,
  snapshot?: { items: string[]; supported: ReadonlySet<string> }) {
  const current = snapshot?.items ?? (await tx.select({id:listItems.mediaId}).from(listItems)
    .where(eq(listItems.listId,listId)).orderBy(asc(listItems.position),asc(listItems.addedAt),asc(listItems.id))).map(row=>row.id);
  const supported = snapshot?.supported ?? await supportedListItems(tx,[...current,...value.items]);
  const merged = mergeProviderListItems(current,value.items,supported);
  // Normal lists have one membership per title. Keep its identity and added
  // date when moving it. Only touch the slots that differ from the new order.
  const ordered = JSON.stringify([...new Set(merged)]);
  await tx.execute(sql`
    with renamed as (
      update lists set name=${value.name},description=${value.description},updated_at=now() where id=${listId}
    ), desired as (
      select id::uuid as media_id,(ord - 1)::int as position
      from jsonb_array_elements_text(${ordered}::text::jsonb) with ordinality as item(id,ord)
    ), existing as (
      select id,media_id,position,
        row_number() over(partition by media_id order by position,added_at,id) as occurrence
      from list_items where list_id=${listId}
    ), removed as (
      delete from list_items i using existing e
      where i.id=e.id and (e.occurrence>1 or not exists(select 1 from desired d where d.media_id=e.media_id))
    ), moved as (
      update list_items i set position=d.position from desired d join existing e using(media_id)
      where i.id=e.id and e.occurrence=1 and e.position<>d.position
    )
    insert into list_items(list_id,media_id,position)
    select ${listId}::uuid,d.media_id,d.position from desired d
    where not exists(select 1 from existing e where e.media_id=d.media_id)`);
}
async function exportLists(
  tx: Transaction,
  userId: string,
  listId: string,
  except?: string,
  deleted = false
) {
  const connections = await tx
    .select({ connection: providerConnections })
    .from(providerConnections)
    .innerJoin(providerInstances, eq(providerInstances.id, providerConnections.instanceId))
    .where(
      and(
        eq(providerConnections.userId, userId),
        eq(providerConnections.status, 'connected'),
        eq(providerInstances.provider, 'trakt'), traktExportAllowed,
        sql`(select value->'enableTrakt' from system_settings where key='coast') is distinct from 'false'::jsonb`,
        eq(providerInstances.enabled, true)
      )
    )
    .orderBy(asc(providerConnections.id)).for('share', { of: providerConnections });
  const targets = connections.filter(({connection}) =>
    connection.id !== except && traktPreferences(connection.settings).export.lists);
  if (!targets.length) return;
  const [list] = await tx.select().from(lists).where(eq(lists.id, listId));
  for (const { connection } of targets) {
    const externalId =
      list.sourceConnectionId === connection.id
        ? list.externalId
        : (connection.settings.exportedLists as Record<string, string>)?.[listId];
    await enqueueInTransaction(tx, {
      userId,
      connectionId: connection.id,
      kind: deleted ? 'trakt.list-delete' : 'trakt.list-export',
      payload: { listId, ...(externalId ? { externalId } : {}) },
      compactionKey: `trakt-list:${listId}`,
    });
  }
}
export async function reconcileProviderList(
  userId: string,
  connectionId: string,
  listId: string,
  remote: ListValue,
  initial = false,
  options: { direction?:'import'|'export'; accountGeneration?:string; partial?:boolean; initialSnapshot?:Pick<ListValue,'name'|'description'>; onReconciled?:(tx:Transaction,decision:'agree'|'local'|'remote'|'conflict', membershipsAdded:number)=>Promise<void> } = {}
) {
  return getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId}, 0))`);
    const [connection] = await tx
      .select({ id: providerConnections.id, accountGeneration:providerConnections.accountGeneration,status:providerConnections.status,settings:providerConnections.settings })
      .from(providerConnections)
      .where(and(eq(providerConnections.id, connectionId), eq(providerConnections.userId, userId))).for('update');
    if (!connection) throw new Error('Connection does not belong to this account.');
    await assertJobLease(tx,true);
    if(options.accountGeneration&&(connection.accountGeneration!==options.accountGeneration||connection.status!=='connected'))throw new Error('The connected account changed before list reconciliation.');
    const importRemote = traktAllows(connection.settings, 'import', 'lists');
    if (!traktAllows(connection.settings, options.direction ?? 'import', 'lists')) throw new Error('This Trakt sync category is disabled.');
    const fullLocal = await localListValue(tx, userId, listId);
    const observations = await tx.select().from(syncListValues).where(and(
      eq(syncListValues.listId, listId),
      or(eq(syncListValues.connectionId, connectionId), eq(syncListValues.conflict, true))
    ));
    const saved = observations.find(row => row.connectionId === connectionId);
    const pending = observations.some(row => row.conflict);
    const supported = await supportedListItems(tx,[...fullLocal.items,...remote.items,
      ...((saved?.remote as ListValue | undefined)?.items ?? []),...((saved?.agreed as ListValue | null)?.items ?? [])]);
    const local = projectProviderList(fullLocal,supported);
    remote = projectProviderList(remote,supported);
    const previous = saved ? {...saved,remote:projectProviderList(saved.remote as ListValue,supported),
      agreed:saved.agreed ? projectProviderList(saved.agreed as ListValue,supported) : null} : undefined;
    const untouchedInitial=initial&&(!options.initialSnapshot||(!local.items.length&&local.name===options.initialSnapshot.name&&local.description===options.initialSnapshot.description));
    if (options.partial) {
      // Keep local edits and abstain from removal or reordering on a partial observation.
      const agrees = previous?.agreed && !previous.conflict &&
        sameValue(local, previous.agreed) && sameValue(previous.remote, previous.agreed);
      if (!(untouchedInitial && !previous) && !agrees) {
        await options.onReconciled?.(tx, 'local', 0);
        return 'local';
      }
      remote = { ...(previous ? local : remote), items: [...new Set([...local.items, ...remote.items])] };
    }
    let decision:'agree'|'local'|'remote'|'conflict' = remote.deleted
      ? previous?.agreed?.deleted && !local.items.length ? 'agree' : 'conflict'
      : untouchedInitial && !previous
        ? 'remote'
        : decideSync(local, remote, previous);
    if (!importRemote && decision === 'remote') decision = 'conflict';
    const selected = !options.partial && (decision === 'conflict' || pending)
      ? await conflictPreference(tx, userId, connectionId) : 'manual';
    const preference = !importRemote && selected === 'remote' ? 'manual' : selected;
    const automatic = preference !== 'manual';
    if (!automatic && decision === 'remote') {
      await applyListValue(tx, listId, remote, {items:fullLocal.items,supported});
      if (!options.partial) await exportLists(tx, userId, listId, connectionId);
    }
    const agreed =
      decision === 'remote' || decision === 'agree' ? remote : (previous?.agreed ?? null);
    await tx
      .insert(syncListValues)
      .values({ connectionId, listId, remote, agreed, conflict: decision === 'conflict' })
      .onConflictDoUpdate({
        target: [syncListValues.connectionId, syncListValues.listId],
        set: { remote, agreed, conflict: decision === 'conflict', updatedAt: new Date() },
      });
    if (automatic) {
      const [entry] = await tx
        .update(syncListValues)
        .set({ conflict: true })
        .where(
          and(eq(syncListValues.connectionId, connectionId), eq(syncListValues.listId, listId))
        )
        .returning();
      await resolveListConflict(tx, userId, entry, preference === 'remote');
      decision = preference;
    }
    const before = new Set(local.items);
    const membershipsAdded = decision === 'remote' && !remote.deleted
      ? new Set(remote.items.filter(id => !before.has(id))).size : 0;
    await options.onReconciled?.(tx,decision,membershipsAdded);
    return decision;
  });
}
export async function resolveListConflict(
  tx: Transaction,
  userId: string,
  entry: typeof syncListValues.$inferSelect,
  remoteWins: boolean
) {
  if (!entry.conflict) return;
  const local = await localListValue(tx,userId,entry.listId);
  const supported = await supportedListItems(tx,[...local.items,...((entry.remote as ListValue).items)]);
  const winning = projectProviderList(remoteWins ? entry.remote as ListValue : local,supported);
  if (winning.deleted) {
    await exportLists(tx, userId, entry.listId, undefined, true);
    if (local.items.every(id=>supported.has(id))) {
      await tx.delete(lists).where(eq(lists.id, entry.listId));
    } else {
      // Deleting the provider's projection cannot delete unrelated Coast works.
      await applyListValue(tx,entry.listId,{...local,items:[]});
      await tx.update(providerConnections).set({settings:sql`jsonb_set(${providerConnections.settings},'{exportedLists}',coalesce(${providerConnections.settings}->'exportedLists','{}')-${entry.listId},true)`})
        .where(eq(providerConnections.userId,userId));
      await tx.update(lists).set({externalId:null}).where(eq(lists.id,entry.listId));
      await tx.update(syncListValues).set({conflict:false,agreed:winning,updatedAt:new Date()}).where(eq(syncListValues.listId,entry.listId));
    }
    return;
  }
  await applyListValue(tx, entry.listId, winning);
  // If Coast wins against a deleted remote list, recreate it on the next export.
  if (entry.remote.deleted) {
    await tx
      .update(providerConnections)
      .set({
        settings: sql`jsonb_set(${providerConnections.settings}, '{exportedLists}', coalesce(${providerConnections.settings}->'exportedLists','{}') - ${entry.listId}, true)`,
      })
      .where(eq(providerConnections.id, entry.connectionId));
    await tx
      .update(lists)
      .set({ externalId: null })
      .where(and(eq(lists.id, entry.listId), eq(lists.sourceConnectionId, entry.connectionId)));
  }
  await tx
    .update(syncListValues)
    .set({ conflict: false, agreed: winning, updatedAt: new Date() })
    .where(eq(syncListValues.listId, entry.listId));
  await exportLists(tx, userId, entry.listId);
}
export async function acknowledgeProviderList(
  connectionId: string,
  listId: string,
  value: ListValue,
  accountGeneration?: string
) {
  await getDb().transaction(async tx => {
    const [connection] = await tx.select().from(providerConnections).where(eq(providerConnections.id,connectionId));
    if(!connection)throw new Error('Connection not found.');
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${connection.userId},0))`);
    const [current]=await tx.select().from(providerConnections).where(eq(providerConnections.id,connectionId)).for('update');
    if(!current || accountGeneration && (current.accountGeneration!==accountGeneration || current.status!=='connected'))
      throw new Error('The connected account changed before list acknowledgement.');
    await assertJobLease(tx,true);
    const fullLocal=await localListValue(tx,connection.userId,listId);
    const supported=await supportedListItems(tx,[...fullLocal.items,...value.items]);
    const local=projectProviderList(fullLocal,supported);
    value=projectProviderList(value,supported);
    await tx.insert(syncListValues).values({connectionId,listId,remote:value,agreed:value}).onConflictDoUpdate({
      target:[syncListValues.connectionId,syncListValues.listId],
      set:{remote:value,agreed:value,...(sameValue(local,value)?{conflict:false}:{}),updatedAt:new Date()},
    });
  });
}

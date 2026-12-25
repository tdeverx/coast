import { approveHistory, revokeHistory } from '#lib/sync/history-preview.server.js';
import { enqueueInTransaction } from '#lib/sync/changes.server.js';
import { AppError } from '#lib/server/security/errors.js';
import { jellyfinItemKey } from './paging';
import * as v from 'valibot';
import { and, eq, sql } from 'drizzle-orm';
import { getDb } from '#lib/server/db/index.js';
import { providerConnections, syncCheckpoints } from '#lib/server/db/schema.js';
import { decryptCredential } from '#lib/server/security/credentials.js';
import { enqueueAction, type OutboxAction } from '#lib/server/queue/index.js';
import { ProviderHttpError } from '#lib/server/security/provider-fetch.js';
import { JellyfinAdapter } from '#lib/providers/jellyfin/adapter.server.js';
import { getInstance, instanceTransport } from '#lib/providers/instances.server.js';
import { connectionFor, saveConnection, type ConnectionSaved } from '#lib/providers/connections.server.js';
import { holdRefusedSignIn } from '#lib/providers/sign-in.server.js';

const uuid = v.pipe(v.string(), v.uuid());

export async function connectJellyfin(
  userId: string,
  input: { instanceId: string; username: string; password: string },
  expectedId?: string,
  onSaved?: ConnectionSaved,
  created?: {at: Date; libraryOnly: boolean}
) {
  const instance = await getInstance(v.parse(uuid, input.instanceId), 'jellyfin');
  const account = await new JellyfinAdapter(instanceTransport(instance), userId).authenticate(
    input.username,
    input.password,
    instance.serverIdentity || undefined
  );
  if (expectedId && jellyfinItemKey(expectedId)!==jellyfinItemKey(account.id)) throw new AppError(409,'Jellyfin returned a different account.');
  const connection = await saveConnection(userId, instance.id, account.id, account.username, {
    accessToken: account.accessToken,
  }, {}, true, async (tx, saved) => {
    if (created && expectedId) {
      const checkpoint = {connectionId: saved.id, kind: 'jellyfin-created', cursor: saved.accountGeneration, completedAt: created.at};
      await tx.insert(syncCheckpoints).values(checkpoint).onConflictDoUpdate({
        target: [syncCheckpoints.connectionId, syncCheckpoints.kind],
        set: {cursor: saved.accountGeneration, completedAt: created.at},
      });
    } else {
      // A pending bootstrap can survive a same-account reconnect. It must now check for intervening plays.
      await tx.delete(syncCheckpoints).where(and(eq(syncCheckpoints.connectionId,saved.id),eq(syncCheckpoints.kind,'jellyfin-created')));
    }
    await onSaved?.(tx, saved);
  });
  if (created?.libraryOnly && expectedId) {
    // Give a restricted invite its first verified titles before it opens Library.
    // The durable bootstrap below retries the same bounded read if Jellyfin is temporarily unavailable.
    const {seedNewJellyfinLibrary} = await import('#lib/sync/jellyfin.server.js');
    try { await seedNewJellyfinLibrary(userId, connection.id); } catch { /* retried by the bootstrap */ }
  }
  await enqueueAction({
    userId,
    connectionId: connection.id,
    kind: 'jellyfin.bootstrap',
    payload: created && expectedId ? {createdAt: created.at.toISOString()} : {},
    compactionKey: 'jellyfin.bootstrap',
  });
  return connection;
}

export async function getJellyfin(userId: string, connectionId: string) {
  const context = await connectionFor(userId, connectionId, 'jellyfin');
  if (!context.connection.credentials || !context.connection.externalUserId)
    throw new Error('Reconnect Jellyfin to continue.');
  const credentials = v.parse(
    v.object({ accessToken: v.string() }),
    JSON.parse(await decryptCredential(context.connection.credentials))
  );
  return {
    ...context,
    adapter: new JellyfinAdapter(
      instanceTransport(context.instance),
      userId,
      credentials.accessToken
    ),
  };
}

/** One page can answer 401 for its own reasons. Only a token that cannot even name
 * its own user was really refused; then the account waits for a new sign-in. */
export async function checkRefusedJellyfinSignIn(action: OutboxAction, error: unknown) {
  if (!action.connectionId || !(error instanceof ProviderHttpError) || error.status !== 401) return;
  let context: Awaited<ReturnType<typeof getJellyfin>> | undefined;
  try {
    context = await getJellyfin(action.userId, action.connectionId);
    await context.adapter.accessIdentity(context.connection.externalUserId!);
  } catch (cause) {
    if (!context || !(cause instanceof ProviderHttpError) || cause.status !== 401) return;
    const refused = context;
    await getDb().transaction(tx => holdRefusedSignIn(tx, refused));
  }
}

export async function updateJellyfinPlaybackImport(
  userId: string,
  connectionId: string,
  input: unknown
) {
  await connectionFor(userId, connectionId, 'jellyfin');
  const { enabled } = v.parse(v.object({ enabled: v.boolean() }), input);
  await getDb()
    .update(providerConnections)
    .set({
      settings: sql`${providerConnections.settings} || jsonb_build_object('importPlayback', ${enabled}::boolean)`,
      updatedAt: new Date(),
    })
    .where(
      and(eq(providerConnections.id, connectionId), eq(providerConnections.userId, userId))
    );
  return { enabled };
}

export async function updateJellyfinReconciliation(userId:string,connectionId:string,input:unknown){
  await connectionFor(userId,connectionId,'jellyfin');
  const {enabled,previewId,accountGeneration}=v.parse(v.object({
    enabled:v.boolean(),previewId:v.optional(uuid),accountGeneration:uuid,
  }),input);
  await getDb().transaction(async tx=>{
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId},0))`);
    const [current]=await tx.select().from(providerConnections).where(and(eq(providerConnections.id,connectionId),
      eq(providerConnections.userId,userId),eq(providerConnections.status,'connected'),
      eq(providerConnections.accountGeneration,accountGeneration))).for('update');
    if(!current)throw new AppError(409,'The Jellyfin account changed. Reload your settings.');
    if(enabled&&(previewId||current.settings.reconcileTracking!==true))await approveHistory(tx,current,'jellyfin',previewId);
    if(!enabled)await revokeHistory(tx,connectionId);
    await tx.update(providerConnections).set({settings:{...current.settings,reconcileTracking:enabled}})
      .where(eq(providerConnections.id,connectionId));
    if(enabled)await enqueueInTransaction(tx,{userId,connectionId,kind:'jellyfin.sync',payload:{}});
  });
  return {enabled};
}

export async function updateJellyfinWatchRemovals(userId: string, connectionId: string, input: unknown) {
  await connectionFor(userId, connectionId, 'jellyfin');
  const { enabled, accountGeneration } = v.parse(v.object({ enabled: v.boolean(), accountGeneration: uuid }), input);
  const [updated] = await getDb().update(providerConnections).set({
    settings: sql`${providerConnections.settings} || jsonb_build_object('syncWatchRemovals', ${enabled}::boolean)`,
    updatedAt: new Date(),
  }).where(and(eq(providerConnections.id, connectionId), eq(providerConnections.userId, userId),
    eq(providerConnections.accountGeneration, accountGeneration), eq(providerConnections.status, 'connected')))
    .returning({ id: providerConnections.id });
  if (!updated) throw new AppError(409, 'The Jellyfin account changed. Reload before saving preferences.');
  return { enabled };
}

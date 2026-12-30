import * as v from 'valibot';
import { and, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import { classifyFailure } from '#lib/server/diagnostics/index.js';
import { ProviderHttpError } from '#lib/server/security/provider-fetch.js';
import { getFeatureConfig, lockFeaturePolicyInTransaction } from '#lib/server/features.js';
import { getDb, type Database } from '#lib/server/db/index.js';
import { providerConnections, providerInstances, users } from '#lib/server/db/schema.js';
import { decryptCredential } from '#lib/server/security/credentials.js';
import { canRequest, quotaRemaining, SeerrAdapter } from '#lib/providers/seerr/adapter.server.js';
import { getInstance, instanceTransport } from '#lib/providers/instances.server.js';
import { saveConnection } from '#lib/providers/connections.server.js';
import { PermanentActionError } from '#lib/server/queue/index.js';
import { assertJobLease } from '#lib/server/queue/execution.js';

type Tx=Parameters<Parameters<Database['transaction']>[0]>[0];
export type SeerrAccountScope={userId:string;instanceId:string;connectionId:string;accountGeneration:string;externalUserId:string;
  linkedInstanceId:string;linkedConnectionId:string;linkedGeneration:string;linkedExternalUserId:string};
/** Pin both the request identity and its verified linked Jellyfin account before personal writes. */
export async function assertSeerrAccount(tx:Tx,scope:SeerrAccountScope) {
  // Match reconciliation: policy/user first, then instances and accounts in ID order.
  // The shared user lock fences settings/disable without a later exclusive upgrade.
  await lockFeaturePolicyInTransaction(tx,scope.userId);
  const [user]=await tx.select().from(users).where(eq(users.id,scope.userId));
  const instances=await tx.select().from(providerInstances).where(inArray(providerInstances.id,[scope.instanceId,scope.linkedInstanceId])).orderBy(providerInstances.id).for('update');
  const accounts=await tx.select().from(providerConnections).where(inArray(providerConnections.id,[scope.connectionId,scope.linkedConnectionId])).orderBy(providerConnections.id).for('update');
  const instance=instances.find(row=>row.id===scope.instanceId),mediaInstance=instances.find(row=>row.id===scope.linkedInstanceId);
  const connection=accounts.find(row=>row.id===scope.connectionId),linked=accounts.find(row=>row.id===scope.linkedConnectionId);
  if(!connection||connection.userId!==scope.userId||connection.instanceId!==scope.instanceId||connection.status!=='connected'||
    connection.accountGeneration!==scope.accountGeneration||connection.externalUserId!==scope.externalUserId||
    !linked||linked.userId!==scope.userId||linked.instanceId!==scope.linkedInstanceId||linked.status!=='connected'||
    linked.accountGeneration!==scope.linkedGeneration||linked.externalUserId!==scope.linkedExternalUserId||
    !instance?.enabled||instance.linkedMediaInstanceId!==scope.linkedInstanceId||!mediaInstance?.enabled||!user||user.disabled)
    throw new PermanentActionError('The connected request account changed. Run the task for the current account.');
  await assertJobLease(tx,true);
  return connection;
}

type ResolvedSeerr = {
  adapter: SeerrAdapter;
  instance: Awaited<ReturnType<typeof getInstance>>;
  connection: typeof providerConnections.$inferSelect;
  account: Awaited<ReturnType<SeerrAdapter['user']>>;
  scope: SeerrAccountScope;
  linkedJellyfinUserId: string;
  homeQuotaRemaining?: (kind: 'movie' | 'show', is4k?:boolean) => Promise<number>;
};

export async function getSeerr(userId: string, instanceId: string,expected?:{connectionId:string;accountGeneration:string},signal?:AbortSignal): Promise<ResolvedSeerr> {
  signal?.throwIfAborted();
  const config = await getFeatureConfig(userId);
  if (!config.enableRequests)
    throw new Error('Requests are disabled by the administrator.');
  signal?.throwIfAborted();
  const instance = await getInstance(instanceId, 'seerr');
  if (!instance.credentials || !instance.linkedMediaInstanceId)
    throw new Error('Seerr is not configured.');
  const credentials = v.parse(
    v.object({ apiKey: v.string() }),
    JSON.parse(await decryptCredential(instance.credentials))
  );
  signal?.throwIfAborted();
  // Only a verified linked Jellyfin account can establish the Seerr identity. Never accept an arbitrary Seerr user ID.
  const [jellyfin] = await getDb()
    .select()
    .from(providerConnections)
    .where(
      and(
        eq(providerConnections.userId, userId),
        eq(providerConnections.instanceId, instance.linkedMediaInstanceId),
        eq(providerConnections.status, 'connected')
      )
    );
  if (!jellyfin?.externalUserId)
    throw new Error('Connect the associated Jellyfin account before making requests.');
  signal?.throwIfAborted();
  const transport=instanceTransport(instance,signal);
  const admin = new SeerrAdapter(transport, credentials.apiKey);
  // Verify the saved identity before any provider-side policy write from a queued action.
  const existingIdentity = async (subject:string, pinned?:{connectionId:string;accountGeneration:string}) => {
    const [stored] = await getDb().select().from(providerConnections).where(and(
      eq(providerConnections.userId,subject), eq(providerConnections.instanceId,instance.id),
      eq(providerConnections.status,'connected'),
      pinned ? and(eq(providerConnections.id,pinned.connectionId),eq(providerConnections.accountGeneration,pinned.accountGeneration)) : undefined));
    if (!stored) throw new PermanentActionError('The connected request account changed.');
    return stored;
  };
  const pinned = expected ? await existingIdentity(userId,expected) : undefined;
  const pinnedMapping = pinned ? await admin.jellyfinUser(jellyfin.externalUserId) : undefined;
  if (pinned && pinned.externalUserId !== String(pinnedMapping?.id))
    throw new PermanentActionError('The connected request account changed.');
  const ownerPin = expected && config.homeOwnerId ? await existingIdentity(config.homeOwnerId) : undefined;
  const owner = config.homeOwnerId ? await getSeerr(config.homeOwnerId,instanceId,
    ownerPin ? {connectionId:ownerPin.id,accountGeneration:ownerPin.accountGeneration} : undefined,signal) : undefined;
  const mapped = pinnedMapping ?? await admin.mapJellyfinUser(jellyfin.externalUserId,true,!!owner);
  const managedPermissions = owner ? await admin.capHomeUser(owner.account,mapped) : undefined;
  const adapter = new SeerrAdapter(transport, credentials.apiKey, mapped.id);
  const account = await adapter.user();
  if (account.id !== mapped.id)
    throw new Error('Seerr did not preserve the linked account identity.');
  if (owner && account.permissions !== managedPermissions)
    throw new PermanentActionError('The managed request permissions could not be verified.');
  const [existing] = await getDb()
    .select()
    .from(providerConnections)
    .where(
      and(
        eq(providerConnections.userId, userId),
        eq(providerConnections.instanceId, instance.id),
        eq(providerConnections.status, 'connected'),
        eq(providerConnections.externalUserId, String(mapped.id))
      )
    );
  // A queued task must never establish or remap a replacement account while resolving its identity.
  if(expected&&(!existing||existing.id!==expected.connectionId||existing.accountGeneration!==expected.accountGeneration))
    throw new PermanentActionError('The connected request account changed. Run the task for the current account.');
  signal?.throwIfAborted();
  const saved = existing
    ? existing
    : await saveConnection(
        userId,
        instance.id,
        String(mapped.id),
        mapped.username || mapped.displayName || 'Seerr',
        {},
        {}
      );
  const [connection]=await getDb().select().from(providerConnections).where(eq(providerConnections.id,saved.id));
  if(!connection||expected&&(connection.id!==expected.connectionId||connection.accountGeneration!==expected.accountGeneration))
    throw new PermanentActionError('The connected request account changed.');
  const scope:SeerrAccountScope={userId,instanceId:instance.id,connectionId:connection.id,accountGeneration:connection.accountGeneration,
    externalUserId:String(mapped.id),linkedInstanceId:instance.linkedMediaInstanceId,linkedConnectionId:jellyfin.id,
    linkedGeneration:jellyfin.accountGeneration,linkedExternalUserId:jellyfin.externalUserId};
  await getDb().transaction(async tx=>{
    await assertSeerrAccount(tx,scope);
    signal?.throwIfAborted();
    await tx
    .update(providerConnections)
    .set({
      settings: sql`${providerConnections.settings} || jsonb_build_object('seerrPermissions',${account.permissions}::integer,'seerrVerifiedAt',${new Date().toISOString()}::text)`,
    })
    .where(eq(providerConnections.id, connection.id));
  });
  return {
    adapter,
    instance,
    connection,
    account,
    scope,
    linkedJellyfinUserId: jellyfin.externalUserId,
    homeQuotaRemaining: owner ? async (kind,is4k) => {
      if (is4k !== undefined) {
        const currentOwner=await owner.adapter.user();
        if (currentOwner.id!==owner.account.id || !canRequest(currentOwner.permissions,kind,is4k)) return 0;
      }
      const type = kind === 'show' ? 'tv' : 'movie';
      const [ownerQuota, memberQuota] = await Promise.all([admin.quota(owner.account.id), adapter.quota(account.id)]);
      const parent = ownerQuota[type], member = memberQuota[type];
      if (parent.limit && (!member.limit || member.limit > parent.limit || parent.days && member.days && member.days < parent.days ||
        !parent.days && member.days)) return 0;
      return Math.min(quotaRemaining(parent),quotaRemaining(member));
    } : undefined,
  };
}

/** Someone's own account in Seerr. It comes with their Jellyfin account, so whoever never asked for anything gets it here, the first time they need it. */
export async function ownSeerr(userId:string,instanceId:string,resolve=getSeerr):Promise<typeof providerConnections.$inferSelect|undefined> {
  const [known]=await getDb().select().from(providerConnections).where(and(eq(providerConnections.userId,userId),
    eq(providerConnections.instanceId,instanceId),eq(providerConnections.status,'connected')));
  if(known)return known;
  const [linked]=await getDb().select({id:providerConnections.id}).from(providerConnections)
    .innerJoin(providerInstances,and(eq(providerInstances.linkedMediaInstanceId,providerConnections.instanceId),eq(providerInstances.id,instanceId),eq(providerInstances.enabled,true)))
    .where(and(eq(providerConnections.userId,userId),eq(providerConnections.status,'connected')));
  if(!linked)return undefined;
  const {connection}=await resolve(userId,instanceId);
  // With what it may do, which is written after it is made.
  return (await getDb().select().from(providerConnections).where(eq(providerConnections.id,connection.id)))[0];
}

/** Someone's account is being asked for, or Seerr did not give it just now. */
const finding=new Map<string,Promise<typeof providerConnections.$inferSelect|undefined>>();
const patience=1_500, quiet=30_000;

/** The same for a list that is only being looked at, which never waits long for Seerr. What comes in later is there the next time. `null`: Seerr doesn't answer. */
export async function ownSeerrSoon(userId:string,instanceId:string,resolve=getSeerr,wait=patience):Promise<typeof providerConnections.$inferSelect|undefined|null> {
  const key=`${userId}:${instanceId}`;
  let asked=finding.get(key);
  if(!asked){
    asked=ownSeerr(userId,instanceId,resolve);
    finding.set(key,asked);
    asked.then(()=>finding.delete(key),()=>setTimeout(()=>finding.delete(key),quiet).unref());
  }
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{return await Promise.race([asked,new Promise<null>(done=>{timer=setTimeout(()=>done(null),wait);})]);}
  catch(cause){
    const down=cause instanceof ProviderHttpError?cause.status>=500:['timeout','network','local-busy','local-queue-timeout'].includes(classifyFailure(cause));
    return down?null:undefined;
  }
  finally{clearTimeout(timer);}
}

/** Whether there is a Seerr someone could ask at all: it goes by their account on the Jellyfin it belongs to. Nobody is asked, Coast knows this itself. */
export async function asksAnywhere(userId:string):Promise<boolean> {
  return !!(await getDb().select({id:providerInstances.id}).from(providerInstances)
    .innerJoin(providerConnections,and(eq(providerConnections.instanceId,providerInstances.linkedMediaInstanceId),eq(providerConnections.userId,userId),eq(providerConnections.status,'connected')))
    .where(and(eq(providerInstances.provider,'seerr'),eq(providerInstances.enabled,true),isNotNull(providerInstances.credentials))).limit(1)).length;
}

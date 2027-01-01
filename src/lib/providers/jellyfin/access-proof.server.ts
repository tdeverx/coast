import {and,eq,inArray,sql} from 'drizzle-orm';
import * as v from 'valibot';
import {getDb,type Database} from '#lib/server/db/index.js';
import {providerConnections,providerInstances,syncCheckpoints,users} from '#lib/server/db/schema.js';
import {PermanentActionError} from '#lib/server/queue/index.js';
import {ProviderHttpError} from '#lib/server/security/provider-fetch.js';
import type {JellyfinAdapter} from './adapter.server';
import type {AvailableItem} from '../contracts';
import type {JellyfinScanProgress} from '#lib/sync/jellyfin-progress.js';
import {jellyfinItemKey} from './paging';
import {assertJobLease} from '#lib/server/queue/execution.js';
import {providerSchedule} from '../schedule';
import {lockFeaturePolicyInTransaction} from '#lib/server/features.js';

type Tx=Parameters<Parameters<Database['transaction']>[0]>[0];
export type JellyfinAccessContext={connection:typeof providerConnections.$inferSelect;instance:typeof providerInstances.$inferSelect;adapter:JellyfinAdapter};
export type ScreenAccessProof={serverIdentity:string;serverVersion:string;connectionId:string;accountGeneration:string;externalUserId:string;libraryIds:string[];policyFingerprint:string};
/** Only release lines whose collection folders, policy and omitted SourceType contracts were verified. */
export function screenCensusVersion(version:string) {
  return /^(?:10\.(?:10|11)|12\.4)\./.test(version);
}
/** Permissions are always fetched anew; this fence bounds the inventory observation. */
export function screenCensusMaxAgeMs(savedSchedule?:unknown) {
  const schedule=providerSchedule('jellyfin',savedSchedule);
  return schedule.fullIntervalHours*3600000+Math.min(schedule.intervalMinutes,60)*60000;
}
const knownPolicyKeys=new Set(`IsAdministrator IsHidden EnableCollectionManagement EnableSubtitleManagement EnableLyricManagement IsDisabled MaxParentalRating MaxParentalSubRating BlockedTags AllowedTags EnableUserPreferenceAccess AccessSchedules BlockUnratedItems EnableRemoteControlOfOtherUsers EnableSharedDeviceControl EnableRemoteAccess EnableLiveTvManagement EnableLiveTvAccess EnableMediaPlayback EnableAudioPlaybackTranscoding EnableVideoPlaybackTranscoding EnablePlaybackRemuxing ForceRemoteSourceTranscoding EnableContentDeletion EnableContentDeletionFromFolders EnableContentDownloading EnableSyncTranscoding EnableMediaConversion EnabledDevices EnableAllDevices EnabledChannels EnableAllChannels EnabledFolders EnableAllFolders InvalidLoginAttemptCount LoginAttemptsBeforeLockout MaxActiveSessions EnablePublicSharing BlockedMediaFolders BlockedChannels RemoteClientBitrateLimit AuthenticationProviderId PasswordResetProviderId SyncPlayAccess`.split(' '));
const strings=v.array(v.string());
const policySchema=v.object({IsDisabled:v.literal(false),EnableMediaPlayback:v.literal(true),EnableRemoteAccess:v.literal(true),EnableAllDevices:v.literal(true),
  EnableAllFolders:v.boolean(),EnabledFolders:strings,BlockedMediaFolders:strings,
  // Known server versions omit null policy fields (JsonDefaults.WhenWritingNull).
  MaxParentalRating:v.optional(v.nullable(v.number()),null),MaxParentalSubRating:v.optional(v.nullable(v.number()),null),BlockedTags:strings,AllowedTags:strings,
  BlockUnratedItems:strings,AccessSchedules:v.array(v.unknown())});
/** Only proven unrestricted item visibility is locally projected. Folder restrictions are supported. */
export function unrestrictedScreenPolicy(policy:Record<string,unknown>):string|null {
  if(Object.keys(policy).some(key=>!knownPolicyKeys.has(key)))return null;
  const result=v.safeParse(policySchema,policy);
  if(!result.success)return null;
  const p=result.output;
  if(p.MaxParentalRating!==null||p.MaxParentalSubRating!==null||p.BlockedTags.length||p.AllowedTags.length||p.BlockUnratedItems.length||p.AccessSchedules.length)return null;
  return JSON.stringify({...p,EnabledFolders:p.EnabledFolders.map(jellyfinItemKey).sort(),BlockedMediaFolders:p.BlockedMediaFolders.map(jellyfinItemKey).sort()});
}
export async function captureScreenAccessProof(context:JellyfinAccessContext):Promise<ScreenAccessProof|null> {
  const {adapter,connection,instance}=context;
  if(!connection.externalUserId||!instance.serverIdentity)return null;
  try {
    const identity=await adapter.identity(instance.serverIdentity);
    // These versions' GroupingOptions and omitted Library SourceType semantics are verified against upstream source.
    if(!screenCensusVersion(identity.version))return null;
    const own=await adapter.accessIdentity(connection.externalUserId);
    if(own.ServerId!==identity.id)throw new PermanentActionError('Jellyfin account returned a different server identity.');
    const policyFingerprint=unrestrictedScreenPolicy(own.Policy);
    if(policyFingerprint===null)return null;
    const libraryIds=await adapter.screenLibraries(connection.externalUserId);
    return {serverIdentity:identity.id,serverVersion:identity.version,connectionId:connection.id,accountGeneration:connection.accountGeneration,
      externalUserId:connection.externalUserId,libraryIds,policyFingerprint};
  } catch(error) {
    // Missing capability falls back to authenticated normal traversal; auth/rate/outage failures retain their meaning.
    if(error instanceof v.ValiError||error instanceof ProviderHttpError&&error.status===404)return null;
    throw error;
  }
}
export function sameScreenAccessProof(a:ScreenAccessProof,b:ScreenAccessProof|null):boolean {
  return b!==null&&JSON.stringify(a)===JSON.stringify(b);
}
async function assertContext(tx:Tx,context:JellyfinAccessContext) {
  await lockFeaturePolicyInTransaction(tx,context.connection.userId);
  const [user]=await tx.select().from(users).where(eq(users.id,context.connection.userId));
  const [instance]=await tx.select().from(providerInstances).where(eq(providerInstances.id,context.instance.id)).for('update');
  const [connection]=await tx.select().from(providerConnections).where(eq(providerConnections.id,context.connection.id)).for('update');
  if(!instance?.enabled||instance.provider!=='jellyfin'||instance.serverIdentity!==context.instance.serverIdentity||!user||user.disabled||
    !connection||connection.userId!==user.id||connection.instanceId!==instance.id||connection.accountGeneration!==context.connection.accountGeneration||
    connection.externalUserId!==context.connection.externalUserId||connection.status!=='connected'||!connection.credentials)
    throw new PermanentActionError('The connected account changed during this task.');
  await assertJobLease(tx,true);
  return {instance,connection};
}
function libraryEvidence(item:AvailableItem,scanId:string) {
  // Jellyfin emits SourceType only for Channel; a real CollectionFolder census on known versions establishes Library.
  const ordinary=item.access?.sourceType==null||item.access.sourceType==='Library';
  // Missing movies/episodes are explicitly negative inventory, never positive access.
  const virtual=ordinary&&(item.kind==='movie'||item.kind==='episode')&&item.access?.locationType==='Virtual';
  return {scanId,sourceType:ordinary&&item.access?.locationType==='FileSystem'?'Library':virtual?'Virtual':'Unsupported',locationType:item.access?.locationType??null,
    parentId:item.parentId??null,officialRating:item.access?.officialRating??null,customRating:item.access?.customRating??null,
    tags:item.access?.tags??null,expectedMembers:item.expectedMembers??null};
}
/** Somebody's scan counted this library not long ago and found it just as this page shows it. That says the same for everyone,
 * so nothing has to be written once more. A page that differs takes the count away, unless it is the first: then this scan counts anew. */
export async function pageCounted(context:JellyfinAccessContext,proof:ScreenAccessProof,libraryId:string,items:AvailableItem[],total:number,offset:number):Promise<boolean> {
  return getDb().transaction(async tx=>{
    const {instance}=await assertContext(tx,context);
    const parsed=v.safeParse(censusSchema,(instance.settings.screenLibraryCensus as Record<string,unknown>|undefined)?.[libraryId]);
    if(!parsed.success)return false;
    const census=parsed.output,age=Date.now()-Date.parse(census.completedAt);
    if(census.serverIdentity!==proof.serverIdentity||census.serverVersion!==proof.serverVersion||age<0||age>screenCensusMaxAgeMs(instance.settings.schedule)/4)return false;
    // Jellyfin leaves out how many episodes a season has unless it is asked for somebody's own state.
    // Counted for an account that is gone it no longer stands, as for everyone who wants to rely on it.
    const [found]=await tx.execute<{same:number;source:boolean}>(sql`select (select count(*)::int from
        jsonb_each(${JSON.stringify(Object.fromEntries(items.map(item=>[item.id,libraryEvidence(item,census.scanId)])))}::text::jsonb) e
        join provider_items pi on pi.instance_id=${instance.id} and pi.external_id=e.key
        cross join lateral (select pi.snapshot->'screenAccess'->'libraries'->(${libraryId}::text) as value) filed
        where filed.value=case when e.value->>'expectedMembers' is null then e.value || jsonb_build_object('expectedMembers',filed.value->'expectedMembers') else e.value end) as same,
      exists(select 1 from provider_connections c join users u on u.id=c.user_id and not u.disabled where c.id=${census.sourceConnectionId}::uuid and c.status='connected'
        and c.account_generation=${census.accountGeneration}::uuid and c.external_user_id=${census.externalUserId} and coalesce(c.credentials,'')<>'') as source`);
    if(found.source&&census.total===total&&found.same===items.length)return true;
    if(offset)await tx.update(providerInstances).set({settings:sql`${providerInstances.settings} #- array['screenLibraryCensus',${libraryId}]::text[]`}).where(eq(providerInstances.id,instance.id));
    return false;
  });
}
/** Attach actual library membership after canonical metadata was committed. No user observation is stored. */
export async function observeScreenLibraryPage(context:JellyfinAccessContext,proof:ScreenAccessProof,libraryId:string,scanId:string,items:AvailableItem[],offset:number) {
  if(!proof.libraryIds.includes(libraryId)||proof.connectionId!==context.connection.id||proof.accountGeneration!==context.connection.accountGeneration)throw new Error('Invalid Jellyfin library census scope.');
  if(!items.length)return;
  await getDb().transaction(async tx=>{
    const {instance}=await assertContext(tx,context);
    const parsed=v.safeParse(censusSchema,(instance.settings.screenLibraryCensus as Record<string,unknown>|undefined)?.[libraryId]);
    const completedScanId=parsed.success?parsed.output.scanId:null;
    const repeated=offset>0?await tx.execute(sql`select id from provider_items where instance_id=${context.instance.id} and external_id in (${sql.join(items.map(item=>sql`${item.id}`),sql`,`)})
      and snapshot->'screenAccess'->'libraries'->${libraryId}->>'scanId'=${scanId} limit 1`):[];
    if(repeated.length)throw new Error('Jellyfin library repeated items during pagination.');
    const rows=await tx.execute(sql`update provider_items pi set snapshot=pi.snapshot || jsonb_build_object('screenAccess',jsonb_build_object(
      'libraries',coalesce(pi.snapshot->'screenAccess'->'libraries','{}'::jsonb) || jsonb_build_object(${libraryId}::text,e.evidence),
      'completedLibraries',case when e.evidence->>'sourceType'<>'Library' then coalesce(pi.snapshot->'screenAccess'->'completedLibraries','{}'::jsonb)-${libraryId}::text
        else coalesce(pi.snapshot->'screenAccess'->'completedLibraries','{}'::jsonb) || case when pi.snapshot->'screenAccess'->'libraries'->${libraryId}->>'scanId'=${completedScanId}
          then jsonb_build_object(${libraryId}::text,pi.snapshot->'screenAccess'->'libraries'->${libraryId}) else '{}'::jsonb end end))
      from (values ${sql.join(items.map(item=>sql`(${item.id}::text,${libraryEvidence(item,scanId)}::jsonb)`),sql`,`)}) as e(external_id,evidence)
      where pi.instance_id=${context.instance.id} and pi.external_id=e.external_id returning pi.id`);
    if(rows.length!==items.length)throw new Error('Jellyfin library census has incomplete canonical mappings.');
  });
}
const censusSchema=v.object({sourceConnectionId:v.pipe(v.string(),v.uuid()),accountGeneration:v.pipe(v.string(),v.uuid()),externalUserId:v.string(),
  serverIdentity:v.string(),serverVersion:v.string(),scanId:v.pipe(v.string(),v.uuid()),total:v.pipe(v.number(),v.integer(),v.minValue(0)),completedAt:v.pipe(v.string(),v.isoTimestamp()),expiresAt:v.pipe(v.string(),v.isoTimestamp())});
type Census=v.InferOutput<typeof censusSchema>;
async function eligibleScreenLibraries(tx:Tx,instance:typeof providerInstances.$inferSelect,
  proof:Pick<ScreenAccessProof,'libraryIds'|'serverIdentity'|'serverVersion'>) {
  const raw=instance.settings.screenLibraryCensus as Record<string,unknown>|undefined;
  const maxAge=screenCensusMaxAgeMs(instance.settings.schedule);
  if(!screenCensusVersion(proof.serverVersion))return [];
  const candidates=new Map<string,Census>();
  for(const libraryId of proof.libraryIds) {
    const parsed=v.safeParse(censusSchema,raw?.[libraryId]);
    if(!parsed.success)continue;
    const census=parsed.output,age=Date.now()-Date.parse(census.completedAt);
    if(age<0||age>maxAge||Date.parse(census.expiresAt)<=Date.now()||census.serverIdentity!==proof.serverIdentity||census.serverVersion!==proof.serverVersion)continue;
    candidates.set(libraryId,census);
  }
  if(!candidates.size)return [];
  // Lock each source account once, even when it published several libraries.
  const sourceIds=[...new Set([...candidates.values()].map(c=>c.sourceConnectionId))];
  const sources=await tx.select({id:providerConnections.id,generation:providerConnections.accountGeneration,
      viewer:providerConnections.externalUserId})
    .from(providerConnections).innerJoin(users,eq(users.id,providerConnections.userId))
    .where(and(inArray(providerConnections.id,sourceIds),eq(providerConnections.instanceId,instance.id),
      eq(providerConnections.status,'connected'),eq(users.disabled,false),sql`coalesce(${providerConnections.credentials},'')<>''`))
    .orderBy(providerConnections.id).for('share');
  const byId=new Map(sources.map(row=>[row.id,row]));
  const valid=[...candidates].filter(([,census])=>{
    const source=byId.get(census.sourceConnectionId);
    return source && source.generation===census.accountGeneration && source.viewer===census.externalUserId;
  });
  if(!valid.length)return [];
  // An interrupted refresh can leave two copies of the same evidence. Count
  // each mapped item once per visible library, including virtual inventory.
  const scans=Object.fromEntries(valid.map(([id,census])=>[id,census.scanId]));
  const sizes=await tx.execute<{library:string;total:number;availableTotal:number}>(sql`
    select e.key as library,count(distinct p.id)::int total,
      count(distinct p.id) filter(where e.value->>'sourceType'='Library')::int as "availableTotal"
    from provider_items p cross join lateral (
      select key,value from jsonb_each(coalesce(p.snapshot->'screenAccess'->'libraries','{}'::jsonb))
      union all select key,value from jsonb_each(coalesce(p.snapshot->'screenAccess'->'completedLibraries','{}'::jsonb))
    ) e
    where p.instance_id=${instance.id} and p.kind in ('movie','show','season','episode')
      and e.value->>'scanId'=(${scans}::jsonb->>e.key)
      and e.value->>'sourceType' in ('Library','Virtual')
    group by e.key`);
  const byLibrary=new Map(sizes.map(row=>[row.library,row]));
  return valid.flatMap(([libraryId,census])=>{
    const size=byLibrary.get(libraryId);
    return (size?.total??0)===census.total?[{libraryId,census,availableTotal:size?.availableTotal??0}]:[];
  });
}
/** A visible folder is grantable only with complete, fresh inventory from an unchanged source account. */
export async function verifiedScreenLibraries(context:JellyfinAccessContext) {
  const identity=await context.adapter.identity(context.instance.serverIdentity??undefined);
  const owner=await context.adapter.accessIdentity(context.connection.externalUserId!);
  if(owner.ServerId!==identity.id||owner.Policy.IsDisabled!==false||owner.Policy.EnableMediaPlayback!==true)return [];
  const folders=await context.adapter.visibleLibraries(context.connection.externalUserId!);
  return getDb().transaction(async tx=>{
    const {instance}=await assertContext(tx,context);
    const eligible=await eligibleScreenLibraries(tx,instance,{libraryIds:folders.map(folder=>folder.id),serverIdentity:identity.id,serverVersion:identity.version});
    const ids=new Set(eligible.filter(({availableTotal})=>availableTotal>0).map(({libraryId})=>libraryId));
    return folders.filter(folder=>ids.has(folder.id));
  });
}
/** Publish only a stable completed library traversal; partial pages never replace its completion marker. */
export async function publishScreenLibraryCensus(context:JellyfinAccessContext,initial:ScreenAccessProof,libraryId:string,scanId:string,total:number):Promise<boolean> {
  if(!initial.libraryIds.includes(libraryId)||!sameScreenAccessProof(initial,await captureScreenAccessProof(context)))throw new Error('Jellyfin library permissions changed before census completion.');
  return getDb().transaction(async tx=>{
    const {instance}=await assertContext(tx,context);
    const [size]=await tx.execute<{total:number}>(sql`select count(*)::integer as total from provider_items where instance_id=${context.instance.id}
      and kind in ('movie','show','season','episode') and snapshot->'screenAccess'->'libraries'->${libraryId}->>'scanId'=${scanId}
      and snapshot->'screenAccess'->'libraries'->${libraryId}->>'sourceType' in ('Library','Virtual')`);
    if(size.total!==total)return false;
    const completedAt=new Date();
    const marker:Census={sourceConnectionId:context.connection.id,accountGeneration:context.connection.accountGeneration,externalUserId:context.connection.externalUserId!,
      serverIdentity:initial.serverIdentity,serverVersion:initial.serverVersion,scanId,total,completedAt:completedAt.toISOString(),
      expiresAt:new Date(completedAt.getTime()+screenCensusMaxAgeMs(instance.settings.schedule)).toISOString()};
    await tx.update(providerInstances).set({settings:sql`${providerInstances.settings} || jsonb_build_object('screenLibraryCensus',
      coalesce(${providerInstances.settings}->'screenLibraryCensus','{}'::jsonb) || jsonb_build_object(${libraryId}::text,${marker}::jsonb))`}).where(eq(providerInstances.id,context.instance.id));
    return true;
  });
}
/** Positive access projection from completed per-library inventory, independent of personal import/tracking coverage.
 * With `features` the account was only just made. If every one of its libraries is known, its first whole scan
 * goes on after the movies and shows instead of walking them again. */
export async function tryReuseScreenAccess(context:JellyfinAccessContext,features?:string):Promise<number|null> {
  const proof=await captureScreenAccessProof(context);
  if(!proof)return null;
  return getDb().transaction(async tx=>{
    const {instance}=await assertContext(tx,context);
    const eligible=await eligibleScreenLibraries(tx,instance,proof);
    if(!eligible.length)return null;
    const inheritedId=crypto.randomUUID(),verifiedAt=new Date(),libraries=Object.fromEntries(eligible.map(({libraryId,census})=>[libraryId,census.scanId]));
    const [granted]=await tx.execute<{count:number}>(sql`with granted as (insert into availability (user_id,connection_id,provider_item_id,media_id,source_id,state,source,verified_at,scan_id)
      select ${context.connection.userId}::uuid,${context.connection.id}::uuid,pi.id,pi.media_id,'default','available',
        jsonb_build_object('coastAccessKind','library-cache','coastSourceType','Library','coastAccessGeneration',${context.connection.accountGeneration}::text,
          'coastMembershipCount',e.evidence->'expectedMembers','coastLibraryId',e.library_id,'coastLibraryScanId',e.evidence->>'scanId'),${verifiedAt},${inheritedId}::uuid
      from provider_items pi cross join lateral (
        select entry.key as library_id,entry.value as evidence from (
          select key,value from jsonb_each(coalesce(pi.snapshot->'screenAccess'->'libraries','{}'::jsonb))
          union all select key,value from jsonb_each(coalesce(pi.snapshot->'screenAccess'->'completedLibraries','{}'::jsonb))
        ) entry
        where entry.value->>'scanId'=(${libraries}::jsonb->>entry.key)
          and entry.value->>'sourceType'='Library' order by entry.key limit 1
      ) e where pi.instance_id=${instance.id} and pi.kind in ('movie','show','season','episode')
      on conflict(user_id,connection_id,provider_item_id,source_id) do update set state='available',verified_at=excluded.verified_at,scan_id=excluded.scan_id,
        source=excluded.source where availability.source->>'coastAccessKind'='library-cache' returning 1) select count(*)::int as count from granted`);
    await tx.update(providerConnections).set({settings:sql`${providerConnections.settings} || jsonb_build_object('screenAccessInherited',
      ${{accountGeneration:context.connection.accountGeneration,verifiedAt:verifiedAt.toISOString(),scanId:inheritedId,libraries,count:granted.count}}::jsonb)`})
      .where(eq(providerConnections.id,context.connection.id));
    if(features!==undefined&&eligible.length===proof.libraryIds.length)await continueFrom(tx,context,{scanId:inheritedId,startedAt:verifiedAt.toISOString(),count:granted.count,features});
    return granted.count;
  });
}
async function continueFrom(tx:Tx,{connection}:JellyfinAccessContext,{scanId,startedAt,count,features}:{scanId:string;startedAt:string;count:number;features:string}) {
  const [begun]=await tx.insert(syncCheckpoints).values({connectionId:connection.id,kind:'jellyfin-user',cursor:'0',scanId,updatedAt:new Date()}).onConflictDoNothing().returning({kind:syncCheckpoints.kind});
  if(!begun)return;
  // What its own first page already showed belongs to the same scan, or finishing it would take those titles away.
  await tx.execute(sql`update availability set scan_id=${scanId}::uuid where user_id=${connection.userId} and connection_id=${connection.id}
    and state='available' and source->>'coastAccessKind' is distinct from 'library-cache'`);
  const progress:JellyfinScanProgress={featureSignature:features,processed:count,total:count,startedAt,scanId,accountGeneration:connection.accountGeneration,phase:'reconciling'};
  await tx.update(providerConnections).set({settings:sql`${providerConnections.settings} || jsonb_build_object('userSync',${progress}::jsonb)`}).where(eq(providerConnections.id,connection.id));
}

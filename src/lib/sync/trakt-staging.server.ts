import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { getDb, type Database } from '#lib/server/db/index.js';
import { traktImportStages as stages, traktImportRecords as records, syncValues, syncListValues, providerConnections,
  lists, syncCheckpoints, trackingEvents } from '#lib/server/db/schema.js';
import { JobYield, jobCheckpoint, jobExecution } from '#lib/server/queue/execution.js';
import { PermanentActionError } from '#lib/server/queue/index.js';
import type { TraktAdapter, TraktRecord } from '#lib/providers/trakt/adapter.server.js';
import { compactTraktHistory } from './trakt-history';
import { reconcileProviderValue, type ValueCategory } from './values.server';
import { reconcileProviderList } from './list-values.server';
import type { TraktImportMatcher } from './trakt-import-match.server';
import { isAnthologyRoot } from '#lib/catalogue/anthology.server.js';
import { isTraktShowTrackingFeature, traktAllows, type TraktShowTrackingFeature } from '#lib/providers/trakt/access.js';
import { requireWorkFeature, lockFeaturePolicyInTransaction } from '#lib/server/features.js';
import { removeWatchEntries } from './history-removal.server';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type Decision = 'agree'|'local'|'remote'|'conflict';
export type StageCommit = {
  stageId: string;
  ordinal: number;
  generation: string;
  commit: (tx: Tx, mediaId: string, decision: Decision, unmatched?: number) => Promise<void>;
  skipUnmatched: () => Promise<void>;
};
type Category = 'history'|'progress'|'ratings'|'watchlist'|'collection'|'lists'|TraktShowTrackingFeature;
const fullHistoryActivityPrefix = 'history-through-empty-page:';

/** Stage and account effects share the worker lease and account generation. A
 * replaced worker rolls back its reconciliation instead of advancing a cursor. */
async function assertLease(tx: Tx, userId: string, connectionId: string) {
  const execution=jobExecution.getStore();
  if(!execution)throw new Error('A durable Trakt stage requires a queue execution.');
  const [row]=await tx.execute<{account_generation:string}>(sql`
    select c.account_generation from provider_connections c join outbox_actions a on a.connection_id=c.id
    join provider_instances i on i.id=c.instance_id join users u on u.id=c.user_id
    where a.id=${execution.id} and a.user_id=${userId} and c.id=${connectionId}
      and a.state='running' and a.attempts=${execution.attempts}
      and a.account_generation=c.account_generation and c.status='connected' and i.enabled and not u.disabled
    for update of c,a
  `);
  if(!row)throw new PermanentActionError('The Trakt account or import execution changed. Run the job for the current account.');
  return row.account_generation;
}

/** Durable raw observations remain private to one job/account. History is
 * fetched completely before its bounded oldest-first application starts. */
export async function stagedTraktCategory(options: {
  userId:string; connectionId:string; category:Category; adapter:TraktAdapter;
  stageKey?:string; readPage?:(page:number)=>Promise<TraktRecord[]>; skipCleanup?:boolean; retainRecords?:boolean;
  apply:(record:TraktRecord, commit:StageCommit)=>Promise<boolean|void>;
  missingValue?:(mediaId:string)=>Promise<{ value: string | null } | undefined>;
}) {
  const {userId,connectionId,category,adapter,apply}=options;
  const execution=jobExecution.getStore()!;
  const db=getDb();
  const key=options.stageKey??category;
  // Old stages and checkpoints can have treated a short page as complete.
  const readActivity = category === 'history'
    ? async () => fullHistoryActivityPrefix + await adapter.lastActivity('history')
    : () => adapter.lastActivity();
  let [stage]=await db.select().from(stages).where(and(eq(stages.actionId,execution.id),eq(stages.category,key)));
  if(!stage){
    const [clock] = category === 'history'
      ? await db.execute<{ started_at: Date }>(sql`select clock_timestamp() as started_at`)
      : [];
    const activity=await readActivity();
    stage=await db.transaction(async tx=>{
      const generation=await assertLease(tx,userId,connectionId);
      const [checkpoint] = category === 'history' && execution.purpose === 'scheduled' ? await tx.select()
        .from(syncCheckpoints).where(and(eq(syncCheckpoints.connectionId,connectionId),
          eq(syncCheckpoints.kind,'trakt-linked-history'),eq(syncCheckpoints.scanId,generation))) : [];
      const unchanged = checkpoint?.cursor === activity && checkpoint.completedAt &&
        Date.now() - checkpoint.completedAt.getTime() < 24 * 60 * 60 * 1000;
      const [created]=await tx.insert(stages).values({actionId:execution.id,connectionId,accountGeneration:generation,
        category:key,activity,observationStartedAt:clock?.started_at,phase:unchanged?'done':'fetching'}).returning();
      return created;
    });
  }
  const reload=async()=>{
    const [current]=await db.select().from(stages).where(eq(stages.id,stage.id));
    if(!current)throw new JobYield();
    stage=current;
  };
  const needsHistoryRevalidation = () => category === 'history' && !stage.activity.startsWith(fullHistoryActivityPrefix);
  async function restart(activity:string){
    const restarts = needsHistoryRevalidation() ? 0 : stage.restarts + 1;
    const exhausted = restarts > 3;
    await db.transaction(async tx=>{
      await assertLease(tx,userId,connectionId);
      await tx.delete(records).where(eq(records.stageId,stage.id));
      if(category==='lists')await tx.delete(stages).where(and(eq(stages.actionId,execution.id),sql`${stages.category} like 'list:%'`));
      await tx.update(stages).set({phase:'fetching',nextPage:1,activity,restarts:exhausted?0:restarts,cleanedThrough:null,unmatched:0,
        observationStartedAt:category==='history'?sql`clock_timestamp()`:undefined,updatedAt:new Date()}).where(eq(stages.id,stage.id));
    });
    await reload();
    // Retain a fresh starting fence before backoff so a later stable retry can
    // converge instead of being permanently stuck at the restart bound.
    if(exhausted)throw new Error('Trakt changed repeatedly during the import. Retry when account activity has settled; incomplete coverage has not been published.');
    await jobCheckpoint();
  }
  if (needsHistoryRevalidation()) await restart(await readActivity());
  for(;;){
    if(stage.phase==='done'){
      if(options.retainRecords){const activity=await readActivity();if(activity!==stage.activity){await restart(activity);continue;}}
      return {stageId:stage.id,generation:stage.accountGeneration,imported:stage.imported,review:stage.review,unmatched:stage.unmatched};
    }
    if(stage.phase==='fetching'){
      if(Math.abs(stage.nextPage)>10000)throw new Error('Trakt import exceeded the supported page bound.');
      // Collection movies and episodes form one census. Negative page
      // numbers retain which endpoint comes next without a second cursor table.
      const episodes=category==='collection'&&stage.nextPage<0;
      const page:TraktRecord[]=options.readPage?await options.readPage(stage.nextPage):episodes?await adapter.collectionEpisodesPage(-stage.nextPage):await adapter.read(category as Exclude<Category,'lists'|TraktShowTrackingFeature>,stage.nextPage);
      if(page.length>100)throw new Error('Trakt returned an oversized import page; incomplete coverage has not been published.');
      // A short history page is not evidence of absence. Read through the empty page.
      const complete=(category==='history'||isTraktShowTrackingFeature(category)?!page.length:page.length<100)&&(category!=='collection'||episodes);
      const nextPage=episodes?stage.nextPage-1:category==='collection'&&page.length<100?-1:stage.nextPage+1;
      const titles=new Map();
      await db.transaction(async tx=>{
        await assertLease(tx,userId,connectionId);
        const [tail]=await tx.execute<{next:number}>(sql`select coalesce(max(ordinal)+1,0)::int as next from trakt_import_records where stage_id=${stage.id}`);
        if(page.length)await tx.insert(records).values(page.map((record,index)=>({stageId:stage.id,ordinal:tail.next+index,sortKey:category==='history'?record.watched_at||'':'',record:category==='history'?compactTraktHistory(record,titles):record})));
        await tx.update(stages).set({nextPage,updatedAt:new Date()}).where(eq(stages.id,stage.id));
      });
      await reload();
      if(complete){
        const activity=await readActivity();
        if(activity!==stage.activity){await restart(activity);continue;}
        await db.transaction(async tx=>{await assertLease(tx,userId,connectionId);await tx.update(stages).set({phase:'applying',updatedAt:new Date()}).where(eq(stages.id,stage.id));});
        await reload();
      }
      await jobCheckpoint();
      continue;
    }
    if(stage.phase==='applying'){
      const batch=await db.select().from(records).where(and(eq(records.stageId,stage.id),eq(records.applied,false))).orderBy(asc(records.sortKey),asc(records.ordinal)).limit(20);
      for(const record of batch){
        const recordKey=and(eq(records.stageId,stage.id),eq(records.ordinal,record.ordinal));
        const committed=await apply(record.record,{stageId:stage.id,ordinal:record.ordinal,generation:stage.accountGeneration,commit:async(tx,mediaId,decision,unmatched=0)=>{
          await assertLease(tx,userId,connectionId);
          await tx.update(records).set({applied:true,observedMediaId:mediaId}).where(recordKey);
          await tx.update(stages).set({imported:sql`${stages.imported}+${decision==='remote'?1:0}`,review:sql`${stages.review}+${decision==='conflict'?1:0}`,unmatched:sql`${stages.unmatched}+${unmatched}`,updatedAt:new Date()}).where(eq(stages.id,stage.id));
        },skipUnmatched:()=>db.transaction(async tx=>{
          await assertLease(tx,userId,connectionId);
          await tx.update(records).set({applied:true}).where(recordKey);
          await tx.update(stages).set({unmatched:sql`${stages.unmatched}+1`,updatedAt:new Date()}).where(eq(stages.id,stage.id));
        })});
        // Suppressed, unresolved and unsupported titles still have a durable
        // skip marker, so a retry cannot loop on the same record forever.
        if(!committed)await db.transaction(async tx=>{await assertLease(tx,userId,connectionId);await tx.update(records).set({applied:true}).where(recordKey);});
        if(performance.now()-execution.started>=10_000)await jobCheckpoint();
      }
      if(!batch.length){
        const activity=await readActivity();
        if(activity!==stage.activity){await restart(activity);continue;}
        // An unrecognized positive observation does not establish absence.
        const done=options.skipCleanup || (category!=='lists' && stage.unmatched>0);
        await db.transaction(async tx=>{
          await assertLease(tx,userId,connectionId);
          await tx.update(stages).set({phase:done?'done':'cleaning',updatedAt:new Date()}).where(eq(stages.id,stage.id));
          if(done && !options.retainRecords)await tx.delete(records).where(eq(records.stageId,stage.id));
        });
      }
      await reload();
      await jobCheckpoint();
      continue;
    }
    // Keep all observations until the entire absence pass finishes. Cursor and
    // each negative reconciliation commit together; partial fetch never enters here.
    const activity=await readActivity();
    if(activity!==stage.activity){await restart(activity);continue;}
    if(category==='history') {
      // A complete, stable census of exact play IDs proves absence. A title's
      // watched flag or an unidentified row does not identify a removed play.
      const [coverage] = await db.execute<{ complete: boolean }>(sql`select not exists (
        select 1 from trakt_import_records where stage_id=${stage.id}
          and (jsonb_typeof(record->'id') is distinct from 'number'
            or coalesce(record->>'id','') !~ '^[1-9][0-9]{0,15}$'
            or (length(record->>'id')=16 and record->>'id' > '9007199254740991'))) as complete`);
      const missing = coverage.complete ? await db.execute<{ mediaId: string; watchIds: string[]; legacy: boolean }>(sql`
        select * from (
        select l.media_id as "mediaId", array_agg(distinct l.watch_id) as "watchIds", false as legacy
        from watch_provider_links l join provider_connections c on c.sync_account_id=l.account_id
        where c.id=${connectionId} and c.account_generation=${stage.accountGeneration}
          and l.watch_id is not null and l.linked_at<=${stage.observationStartedAt?.toISOString() ?? null}::timestamptz
          and (${stage.cleanedThrough}::uuid is null or l.media_id>${stage.cleanedThrough}::uuid)
          and not exists (select 1 from trakt_import_records r where r.stage_id=${stage.id} and r.record->>'id'=l.reference)
        group by l.media_id
        union all
        select s.media_id, array[]::uuid[], true from sync_values s join provider_connections c on c.id=s.connection_id
        where s.connection_id=${connectionId} and c.account_generation=${stage.accountGeneration}
          and s.category='history' and s.remote->'value'='true'::jsonb
          and (${stage.cleanedThrough}::uuid is null or s.media_id>${stage.cleanedThrough}::uuid)
          and not exists(select 1 from watch_provider_links l where l.account_id=c.sync_account_id and l.media_id=s.media_id)
          and not exists(select 1 from trakt_import_records r where r.stage_id=${stage.id} and r.observed_media_id=s.media_id)
        ) missing order by "mediaId" limit 20`) : [];
      for (const item of missing) {
        if (item.legacy) {
          // Old flags establish title state only. An exact link is required to erase a play.
          await reconcileProviderValue(userId,connectionId,item.mediaId,'history',{value:false},{
            source:'trakt',accountGeneration:stage.accountGeneration,onReconciled:async(tx,decision)=>{
              await assertLease(tx,userId,connectionId);
              await tx.update(stages).set({cleanedThrough:item.mediaId,review:sql`${stages.review}+${decision==='conflict'?1:0}`,
                updatedAt:new Date()}).where(eq(stages.id,stage.id));
            },
          });
          if(performance.now()-execution.started>=10_000)await jobCheckpoint();
          continue;
        }
        await db.transaction(async tx=>{
          await lockFeaturePolicyInTransaction(tx,userId);
          await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId},0))`);
          await assertLease(tx,userId,connectionId);
          const [connection] = await tx.select({ settings: providerConnections.settings, accountId: providerConnections.syncAccountId }).from(providerConnections)
            .where(eq(providerConnections.id,connectionId));
          if(!traktAllows(connection.settings,'import','history')) throw new PermanentActionError('Trakt watch history import is off.');
          await requireWorkFeature(tx,userId,item.mediaId);
          const entries = await tx.select().from(trackingEvents).where(and(eq(trackingEvents.userId,userId),
            eq(trackingEvents.mediaId,item.mediaId),eq(trackingEvents.action,'watch'),eq(trackingEvents.applied,true),
            isNull(trackingEvents.mergedInto),inArray(trackingEvents.id,item.watchIds)));
          const { removed } = await removeWatchEntries(tx,userId,entries,{ originConnectionId:connectionId });
          if (removed) {
            // Persist the origin's confirmed value so the next Coast watch can export.
            // A receipt delivered after the snapshot makes its title baseline stale.
            const [census] = await tx.execute<{ present: boolean; newer: boolean }>(sql`
              select exists(select 1 from trakt_import_records r where r.stage_id=${stage.id} and r.observed_media_id=${item.mediaId})
                or exists(select 1 from watch_provider_links l join trakt_import_records r
                  on r.stage_id=${stage.id} and r.record->>'id'=l.reference
                  where l.account_id=${connection.accountId} and l.media_id=${item.mediaId}) as present,
                exists(select 1 from watch_provider_links l where l.account_id=${connection.accountId} and l.media_id=${item.mediaId}
                  and l.watch_id is not null and l.linked_at>${stage.observationStartedAt?.toISOString() ?? null}::timestamptz
                  and not exists(select 1 from trakt_import_records r where r.stage_id=${stage.id} and r.record->>'id'=l.reference)) as newer`);
            if (!census.newer) {
              const value = { value: census.present };
              await tx.insert(syncValues).values({connectionId,mediaId:item.mediaId,category:'history',remote:value,agreed:value})
                .onConflictDoUpdate({target:[syncValues.connectionId,syncValues.mediaId,syncValues.category],
                  set:{remote:value,agreed:value,updatedAt:new Date()}});
            }
          }
          await tx.update(stages).set({cleanedThrough:item.mediaId,imported:sql`${stages.imported}+${removed}`,
            review:sql`${stages.review}+${entries.length && !removed ? 1 : 0}`,updatedAt:new Date()})
            .where(eq(stages.id,stage.id));
        });
        if(performance.now()-execution.started>=10_000)await jobCheckpoint();
      }
      if(!missing.length)await db.transaction(async tx=>{
        await assertLease(tx,userId,connectionId);
        if(coverage.complete && !stage.review) {
          const values = {connectionId,kind:'trakt-linked-history',scanId:stage.accountGeneration,cursor:stage.activity,completedAt:new Date()};
          await tx.insert(syncCheckpoints).values(values).onConflictDoUpdate({
            target:[syncCheckpoints.connectionId,syncCheckpoints.kind],set:{scanId:values.scanId,cursor:values.cursor,completedAt:values.completedAt},
          });
        }
        await tx.update(stages).set({phase:'done',updatedAt:new Date()}).where(eq(stages.id,stage.id));
        await tx.delete(records).where(eq(records.stageId,stage.id));
      });
      await reload();await jobCheckpoint();continue;
    }
    if(category==='lists'){
      const previous=await db.select().from(syncListValues).where(and(eq(syncListValues.connectionId,connectionId),
        sql`(${stage.cleanedThrough}::uuid is null or ${syncListValues.listId}>${stage.cleanedThrough}::uuid)`,
        sql`not exists(select 1 from trakt_import_records r where r.stage_id=${stage.id} and r.observed_media_id=${syncListValues.listId})`
      )).orderBy(asc(syncListValues.listId)).limit(20);
      for(const entry of previous){
        await reconcileProviderList(userId,connectionId,entry.listId,{name:String(entry.remote.name??'Deleted list'),description:String(entry.remote.description??''),items:[],deleted:true},false,{accountGeneration:stage.accountGeneration,onReconciled:async(tx,decision)=>{
          await assertLease(tx,userId,connectionId);
          await tx.update(stages).set({cleanedThrough:entry.listId,review:sql`${stages.review}+${decision==='conflict'?1:0}`,updatedAt:new Date()}).where(eq(stages.id,stage.id));
        }});
        if(performance.now()-execution.started>=10_000)await jobCheckpoint();
      }
      if(!previous.length)await db.transaction(async tx=>{await assertLease(tx,userId,connectionId);await tx.update(stages).set({phase:'done',updatedAt:new Date()}).where(eq(stages.id,stage.id));await tx.delete(records).where(eq(records.stageId,stage.id));await tx.delete(stages).where(and(eq(stages.actionId,execution.id),sql`${stages.category} like 'list:%'`));});
      await reload();await jobCheckpoint();continue;
    }
    const previous=await db.select().from(syncValues).where(and(eq(syncValues.connectionId,connectionId),eq(syncValues.category,category),
      sql`not ${isAnthologyRoot(syncValues.mediaId)}`,
      category==='rewatch'?sql`${syncValues.remote}->>'value' is not null`:undefined,
      category==='trackingStatus'?sql`${syncValues.remote}->'value'='true'::jsonb`:undefined,
      sql`(${stage.cleanedThrough}::uuid is null or ${syncValues.mediaId}>${stage.cleanedThrough}::uuid)`,
      sql`not exists(select 1 from trakt_import_records r where r.stage_id=${stage.id} and r.observed_media_id=${syncValues.mediaId})`
    )).orderBy(asc(syncValues.mediaId)).limit(20);
    for(const entry of previous){
      if(category==='collection'){
        const {isGeneratedProjection}=await import('#lib/collection/projection.server.js');
        if(await isGeneratedProjection(connectionId,entry.mediaId)){
          await db.transaction(async tx=>{await assertLease(tx,userId,connectionId);await tx.update(stages).set({cleanedThrough:entry.mediaId,updatedAt:new Date()}).where(eq(stages.id,stage.id));});
          continue;
        }
      }
      const remote=options.missingValue?await options.missingValue(entry.mediaId)
        :category==='ratings'?{value:null}:category==='progress'?{positionSeconds:0,durationSeconds:Number(entry.remote.durationSeconds)||0}:{value:false};
      const advance = async (tx: Tx, decision: Decision) => {
        await assertLease(tx,userId,connectionId);
        await tx.update(stages).set({cleanedThrough:entry.mediaId,review:sql`${stages.review}+${decision==='conflict'?1:0}`,updatedAt:new Date()}).where(eq(stages.id,stage.id));
      };
      if (remote) await reconcileProviderValue(userId,connectionId,entry.mediaId,category as ValueCategory,remote,
        {source:'trakt',accountGeneration:stage.accountGeneration,onReconciled:advance});
      else await db.transaction(tx => advance(tx, 'local'));
      if(performance.now()-execution.started>=10_000)await jobCheckpoint();
    }
    if(!previous.length)await db.transaction(async tx=>{
      await assertLease(tx,userId,connectionId);
      await tx.update(stages).set({phase:'done',updatedAt:new Date()}).where(eq(stages.id,stage.id));
      if(!options.retainRecords)await tx.delete(records).where(eq(records.stageId,stage.id));
    });
    await reload();
    await jobCheckpoint();
  }
}

/** Header census and every ordered member page are independently durable.
 * Personal list replacement remains one atomic conflict-aware reconciliation. */
export async function stagedTraktLists(userId:string,connectionId:string,adapter:TraktAdapter,match:TraktImportMatcher){
  type RemoteList=Awaited<ReturnType<TraktAdapter['listsPage']>>[number];
  const db=getDb();
  return stagedTraktCategory({userId,connectionId,category:'lists',adapter,
    readPage:async page=>(await adapter.listsPage(page)).map(remote=>({metadata:{remoteList:remote}})),
    apply:async(record,header)=>{
      const remote=record.metadata?.remoteList as RemoteList;
      const [local]=await db.transaction(async tx=>{
        await assertLease(tx,userId,connectionId);
        const [connection]=await tx.select().from(providerConnections).where(eq(providerConnections.id,connectionId));
        const mapped=Object.entries((connection.settings.exportedLists as Record<string,string>)??{}).find(([,id])=>id===String(remote.ids.trakt))?.[0];
        let [local]=await tx.select().from(lists).where(and(eq(lists.userId,userId),mapped?eq(lists.id,mapped):and(eq(lists.sourceConnectionId,connectionId),eq(lists.sourceAccountId,connection.syncAccountId!),eq(lists.externalId,String(remote.ids.trakt)))));
        const initial=typeof record.metadata?.initial==='boolean'?record.metadata.initial:!local;
        if(!local)[local]=await tx.insert(lists).values({userId,name:remote.name,description:remote.description,source:'trakt',sourceAccountId:connection.syncAccountId,sourceConnectionId:connectionId,externalId:String(remote.ids.trakt)}).returning();
        await tx.update(records).set({record:{...record,metadata:{...record.metadata,initial}}}).where(and(eq(records.stageId,header.stageId),eq(records.ordinal,header.ordinal)));
        return [{...local,initial}];
      });
      if(local.playlist)return;
      const members=await stagedTraktCategory({userId,connectionId,category:'watchlist',stageKey:`list:${remote.ids.trakt}`,adapter,skipCleanup:true,retainRecords:true,
        readPage:page=>adapter.listItemsPage(String(remote.ids.trakt),page),
        apply:async(record,member)=>{
          const item=await match(record);
          if(item === undefined)return;
          if(item)await db.transaction(tx=>member.commit(tx,item.id,'agree'));
          else await member.skipUnmatched();
          return true;
        }
      });
      const mapped=await db.select({id:records.observedMediaId}).from(records).where(and(eq(records.stageId,members.stageId),sql`${records.observedMediaId} is not null`)).orderBy(asc(records.ordinal));
      await reconcileProviderList(userId,connectionId,local.id,{name:remote.name,description:(remote.description??'').split('\n').filter(line=>!line.startsWith('Coast reference: ')).join('\n').trim(),items:mapped.map(row=>row.id!)},local.initial,
        {accountGeneration:header.generation,partial:members.unmatched>0,initialSnapshot:{name:remote.name,description:remote.description??''},
          onReconciled:(tx,decision)=>header.commit(tx,local.id,decision==='conflict'?'conflict':'agree',members.unmatched)});
      return true;
    }
  });
}

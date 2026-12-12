/** RESEARCH ONLY: shared generic publication followed by bounded inbound activity batches.
 * Uses the actual matcher, private apply closure, lease checks and final census/list cleanup. */
import {and,eq,inArray,sql} from 'drizzle-orm';
import {getDb} from '#lib/server/db/index.js';
import {media,episodes,seasons,externalIds,outboxActions,traktImportStages as stages,traktImportRecords as records} from '#lib/server/db/schema.js';
import {jobExecution,jobCheckpoint,assertJobLease} from '#lib/server/queue/execution.js';
import {lockFeaturePolicyInTransaction} from '#lib/server/features.js';
import {mapConcurrent} from '#lib/server/utils/async.js';
import {traktAllows,type TraktTrackingPreferences} from '#lib/providers/trakt/access.js';
import type {TraktAdapter,TraktRecord} from '#lib/providers/trakt/adapter.server.js';
import {createTraktImportMatcher} from './trakt-import-match.server';
import {createGroupedPrivateApplier} from './trakt-import.server';
import {stagedTraktCategory,stagedTraktLists,assertLease,acknowledgeConfirmedRecords,type StageCommit} from './trakt-staging.server';
import {traktEntry,resolveTraktShowTarget} from './trakt-identity.server';
import {planTraktImport,type GroupedObservation,type GroupedList,type GroupedCategory} from './grouped-plan-experiment';

type Tx=Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0];
type Status='ready'|'unmatched'|'unsupported';
type Stage=typeof stages.$inferSelect;
type Row=typeof records.$inferSelect;
type Source={stage:Stage;row:Row;category?:GroupedCategory;listId?:string;sequence:number;status?:Status};
type State={phase:'fetch'|'metadata'|'apply'|'cleanup'|'lists'|'done';cursor:number};
const categories=['history','progress','collection','ratings','watchlist','trackingStatus','rewatch'] as const;
const cache=new Map<string,{sources:Source[];plan:ReturnType<typeof planTraktImport>;referenceSources:Source[]}>();
const identity=(record:TraktRecord)=>{const entry=traktEntry(record);return JSON.stringify([entry?.kind,entry?.item.ids,entry?.item.title,record.show?.ids,record.show?.title,record.season?.number,record.episode?.season,record.episode?.number]);};
const phase=(name:string)=>{(globalThis as any)[Symbol.for('coast.grouped.phase')]=name;};
async function loadState():Promise<State>{const [row]=await getDb().execute<{state:State|null}>(sql`select payload->'_groupedResearch' as state from outbox_actions where id=${jobExecution.getStore()!.id}`);return row?.state??{phase:'fetch',cursor:0};}
async function saveState(state:State){await getDb().execute(sql`update outbox_actions set payload=jsonb_set(payload,'{_groupedResearch}',${state}::jsonb,true),updated_at=now() where id=${jobExecution.getStore()!.id} and state='running' and attempts=${jobExecution.getStore()!.attempts}`);}
function stamp(metrics:Record<string,unknown>){const symbol=Symbol.for('coast.grouped.metrics'),shared=globalThis as any;(shared[symbol]??=[]).push(metrics);}

export async function runGroupedTraktImport(userId:string,connectionId:string,{adapter,sync,accountGeneration}:{adapter:TraktAdapter;sync:TraktTrackingPreferences;accountGeneration?:string},mode:'metadata-only'|'grouped'='grouped'){
 const db=getDb(),execution=jobExecution.getStore();if(!execution)throw new Error('Grouped research requires a valid running worker lease.');
 const started=performance.now();let state=await loadState();
 await db.execute(sql`create table if not exists coast_research_grouped_ready(stage_id uuid not null references trakt_import_stages(id) on delete cascade,ordinal integer not null,status text not null,primary key(stage_id,ordinal))`);
 const readOptions=(category:GroupedCategory)=>({userId,connectionId,category,adapter,
  readPage:category==='trackingStatus'?(page:number)=>adapter.droppedShowsPage(page):category==='rewatch'?(page:number)=>adapter.rewatchingShowsPage(page):undefined,
 });
 if(state.phase==='fetch'){
  phase('fetch');
  for(const category of categories)if(sync[category])await stagedTraktCategory({...readOptions(category),fetchOnly:true,apply:async()=>false});
  if(sync.lists){
   const header=await stagedTraktCategory({userId,connectionId,category:'lists',adapter,fetchOnly:true,readPage:async page=>(await adapter.listsPage(page)).map(remote=>({metadata:{remoteList:remote}})),apply:async()=>false});
   const remote=await db.select().from(records).where(eq(records.stageId,header.stageId)).orderBy(records.ordinal);
   for(const entry of remote){const list=(entry.record as any).metadata.remoteList;await stagedTraktCategory({userId,connectionId,category:'watchlist',activityCategory:'lists',stageKey:`list:${list.ids.trakt}`,adapter,fetchOnly:true,skipCleanup:true,retainRecords:true,readPage:page=>adapter.listItemsPage(String(list.ids.trakt),page),apply:async()=>false});}
  }
  state={phase:'metadata',cursor:0};await saveState(state);
 }
 let prepared=cache.get(execution.id);
 if(!prepared&&['metadata','apply'].includes(state.phase)){
  const stageRows=await db.select().from(stages).where(eq(stages.actionId,execution.id));
  const raw=stageRows.length?await db.select().from(records).where(inArray(records.stageId,stageRows.map(row=>row.id))):[];
  const ready=await db.execute<{stage_id:string;ordinal:number;status:Status}>(sql`select r.stage_id,r.ordinal,r.status from coast_research_grouped_ready r join trakt_import_stages s on s.id=r.stage_id where s.action_id=${execution.id}`);
  for(const stage of stageRows.filter(stage=>stage.category==='history'||stage.category==='collection')){const stagedRows=raw.filter(row=>row.stageId===stage.id&&!row.applied);for(let offset=0;offset<stagedRows.length;offset+=100){const batch=stagedRows.slice(offset,offset+100),confirmed=await acknowledgeConfirmedRecords(userId,connectionId,stage,batch);for(const row of batch)if(confirmed.has(row.ordinal))row.applied=true;}}
  const statuses=new Map(ready.map(row=>[`${row.stage_id}:${row.ordinal}`,row.status]));
  const sources:Source[]=[];let sequence=0;
  for(const category of categories){const stage=stageRows.find(row=>row.category===category);if(!stage)continue;const rows=raw.filter(row=>row.stageId===stage.id&&!row.applied).sort((a,b)=>category==='history'?a.sortKey.localeCompare(b.sortKey)||a.ordinal-b.ordinal:a.ordinal-b.ordinal);for(const row of rows)sources.push({stage,row,category,sequence:sequence++,status:statuses.get(`${stage.id}:${row.ordinal}`)});}
  const observations:GroupedObservation[]=sources.map(source=>({category:source.category!,record:source.row.record,sequence:source.sequence}));
  const listPlans:GroupedList[]=[],listSources:Source[]=[];
  const listHeader=stageRows.find(row=>row.category==='lists');
  for(const header of listHeader?raw.filter(row=>row.stageId===listHeader.id).sort((a,b)=>a.ordinal-b.ordinal):[]){
   const id=String((header.record as any).metadata.remoteList.ids.trakt),stage=stageRows.find(row=>row.category===`list:${id}`);if(!stage)continue;
   const members=raw.filter(row=>row.stageId===stage.id).sort((a,b)=>a.ordinal-b.ordinal);listPlans.push({id,entries:members.map(row=>({rank:row.ordinal,record:row.record}))});
   for(const row of members)listSources.push({stage,row,listId:id,sequence:sequence++,status:statuses.get(`${stage.id}:${row.ordinal}`)});
  }
  const plan=planTraktImport(observations,listPlans);prepared={sources,plan,referenceSources:[...sources,...listSources]};
  cache.clear();cache.set(execution.id,prepared);
 }
 const match=createTraktImportMatcher(userId,connectionId);
 if(state.phase==='metadata'){
  phase('metadata');const {plan,referenceSources}=prepared!;
  let waveReady:Array<{index:number;status:Status}>=[];
  const publish=async(group:typeof plan.groups[number])=>{
   const pending=group.references.filter(ref=>!referenceSources[ref.index].status);if(!pending.length)return;
   const completed=new Map<number,Status>();let targetsSinceFlush=0;
   const flush=async()=>{if(!completed.size)return;const updates=[...completed].map(([index,status])=>({stage_id:referenceSources[index].stage.id,ordinal:referenceSources[index].row.ordinal,status}));await db.transaction(async tx=>{await assertLease(tx,userId,connectionId);await tx.execute(sql`insert into coast_research_grouped_ready(stage_id,ordinal,status) values ${sql.join(updates.map(row=>sql`(${row.stage_id},${row.ordinal},${row.status})`),sql`,`)} on conflict(stage_id,ordinal) do update set status=excluded.status`);});for(const [index,status]of completed)referenceSources[index].status=status;completed.clear();};
   if(!group.deferred)for(const target of group.targets.filter(target=>!target.implicit)){
    const refs=group.references.filter(ref=>!ref.deferredReason&&ref.targetKey===target.key&&!referenceSources[ref.index].status);if(!refs.length)continue;
    const item=await match(target.record),status:Status=item?'ready':item===null?'unmatched':'unsupported';for(const ref of refs)completed.set(ref.index,status);if(++targetsSinceFlush>=20){await flush();targetsSinceFlush=0;await jobCheckpoint();}
   }
   for(const ref of pending)if(!referenceSources[ref.index].status&&!completed.has(ref.index)){const item=await match(ref.record);completed.set(ref.index,item?'ready':item===null?'unmatched':'unsupported');}
   for(const [index,status]of completed)waveReady.push({index,status});
  };
  for(let cursor=state.cursor;cursor<plan.groups.length;cursor+=4){await mapConcurrent(plan.groups.slice(cursor,cursor+4),4,publish);if(waveReady.length){await db.transaction(async tx=>{await assertLease(tx,userId,connectionId);await tx.execute(sql`insert into coast_research_grouped_ready(stage_id,ordinal,status) values ${sql.join(waveReady.map(({index,status})=>sql`(${referenceSources[index].stage.id},${referenceSources[index].row.ordinal},${status})`),sql`,`)} on conflict(stage_id,ordinal) do update set status=excluded.status`);});for(const {index,status}of waveReady)referenceSources[index].status=status;waveReady=[];}state={phase:'metadata',cursor:cursor+4};await saveState(state);await jobCheckpoint();}
  // Invalid/ambiguous records outside any public group still use the real matcher.
  for(const ref of plan.references.filter(ref=>!referenceSources[ref.index].status)){const item=await match(ref.record),source=referenceSources[ref.index],status:Status=item?'ready':item===null?'unmatched':'unsupported';await db.transaction(async tx=>{await assertLease(tx,userId,connectionId);await tx.execute(sql`insert into coast_research_grouped_ready(stage_id,ordinal,status) values(${source.stage.id},${source.row.ordinal},${status}) on conflict(stage_id,ordinal) do update set status=excluded.status`);});source.status=status;}
  state={phase:mode==='metadata-only'?'cleanup':'apply',cursor:0};await saveState(state);
 }
 const statusByIdentity=new Map(prepared?.referenceSources.map(source=>[identity(source.row.record),source.status])??[]);
 const readReady=async(store:typeof db|Tx,sources:Source[])=>{
  const unique=new Map(sources.filter(source=>source.status==='ready').map(source=>{const entry=traktEntry(source.row.record)!;return [entry.kind+':'+entry.item.ids.trakt,source.row.record];})),found=new Map<string,{item:typeof media.$inferSelect;root:string}>();
  const entries=[...unique];
  for(let offset=0;offset<entries.length;offset+=500){const batch=entries.slice(offset,offset+500),rows=await store.select({item:media,externalId:externalIds.externalId,root:sql<string>`coalesce(e.show_id,s.show_id,${media.id})`,seasonNumber:sql<number|null>`coalesce(e.season_number,s.season_number)`,episodeNumber:sql<number|null>`e.episode_number`,aliases:sql<Array<[string,string]>>`coalesce((select jsonb_agg(jsonb_build_array(x.provider,x.external_id)) from external_ids x where x.media_id=${media.id}),'[]'::jsonb)`,parentAliases:sql<Array<[string,string]>>`coalesce((select jsonb_agg(jsonb_build_array(x.provider,x.external_id)) from external_ids x where x.media_id=coalesce(e.show_id,s.show_id)),'[]'::jsonb)`}).from(media).innerJoin(externalIds,and(eq(externalIds.mediaId,media.id),eq(externalIds.provider,'trakt'))).leftJoin(sql`episodes e`,sql`e.media_id=${media.id}`).leftJoin(sql`seasons s`,sql`s.media_id=${media.id}`).where(sql`(${externalIds.mediaKind},${externalIds.externalId}) in (${sql.join(batch.map(([,record])=>{const entry=traktEntry(record)!;return sql`(${entry.kind},${String(entry.item.ids.trakt)})`;}),sql`,`)})`);for(const row of rows){const record=unique.get(row.item.kind+':'+row.externalId)!,entry=traktEntry(record)!;const owns=(aliases:Array<[string,string]>,provider:string,id:unknown)=>aliases.some(([p,value])=>p===provider&&value===String(id));if(entry.kind!=='season'&&entry.item.ids.tmdb&&!owns(row.aliases,'tmdb',entry.item.ids.tmdb))throw new Error('Prepared canonical TMDB binding changed.');if(entry.kind==='episode'&&(row.seasonNumber!==record.episode!.season||row.episodeNumber!==record.episode!.number))throw new Error('Prepared episode placement changed.');if(entry.kind==='season'&&row.seasonNumber!==record.season!.number)throw new Error('Prepared season placement changed.');if(record.show&&entry.kind!=='show'&&((record.show.ids.tmdb&&!owns(row.parentAliases,'tmdb',record.show.ids.tmdb))||(record.show.ids.trakt&&!owns(row.parentAliases,'trakt',record.show.ids.trakt))))throw new Error('Prepared canonical show binding changed.');found.set(row.item.kind+':'+row.externalId,{item:row.item,root:row.root});}}
  const result=new Map<string,{item:typeof media.$inferSelect;root:string}>();for(const [key,record]of entries){const value=found.get(key);if(!value||value.item.catalogueExcluded)throw new Error('Published canonical alias changed before grouped private application.');result.set(identity(record),value);}return result;
 };
 let activeReady:Map<string,{item:typeof media.$inferSelect;root:string}>|undefined;
 const readyMatch:ReturnType<typeof createTraktImportMatcher>=async record=>{
  const status=statusByIdentity.get(identity(record));if(status==='unmatched')return null;if(status==='unsupported')return undefined;const ready=activeReady?.get(identity(record));return ready?ready.item:match(record);
 };
 const applier=createGroupedPrivateApplier(userId,connectionId,accountGeneration,readyMatch);
 if(state.phase==='apply'){
  phase('private');const pending=prepared!.sources.filter(source=>!source.row.applied);
  const canonical=await readReady(db,pending);
  const groups=new Map<string,Source[]>();
  for(const source of pending){const root=canonical.get(identity(source.row.record))?.root??`unmatched:${prepared!.plan.references[source.sequence]?.rootKey??identity(source.row.record)}`,group=groups.get(root)??[];group.push(source);groups.set(root,group);}
  const ordered=[...groups.values()].sort((a,b)=>Math.max(...a.map(row=>row.sequence))-Math.max(...b.map(row=>row.sequence)));
  const orderedRows=ordered.flatMap(group=>group.sort((a,b)=>categories.indexOf(a.category!)-categories.indexOf(b.category!)||(a.category==='history'?(a.row.record.watched_at??'').localeCompare(b.row.record.watched_at??''):0)||a.sequence-b.sequence));
   for(let offset=0;offset<orderedRows.length;offset+=20){const batch=orderedRows.slice(offset,offset+20);
    await db.transaction(async tx=>{
     await lockFeaturePolicyInTransaction(tx,userId);await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId},0))`);await assertJobLease(tx,true);await assertLease(tx,userId,connectionId);
     activeReady=await readReady(tx,batch);
     for(const source of batch){let acknowledged=false;const recordKey=and(eq(records.stageId,source.stage.id),eq(records.ordinal,source.row.ordinal));
      const commit:StageCommit={stageId:source.stage.id,ordinal:source.row.ordinal,generation:source.stage.accountGeneration,
       commit:async(store,mediaId,decision,unmatched=0)=>{await assertLease(store,userId,connectionId);await store.update(records).set({applied:true,observedMediaId:mediaId}).where(recordKey);await store.update(stages).set({imported:sql`${stages.imported}+${decision==='remote'?1:0}`,review:sql`${stages.review}+${decision==='conflict'?1:0}`,unmatched:sql`${stages.unmatched}+${unmatched}`,updatedAt:new Date()}).where(eq(stages.id,source.stage.id));acknowledged=true;},
       skipUnmatched:async()=>{await assertLease(tx,userId,connectionId);await tx.update(records).set({applied:true}).where(recordKey);await tx.update(stages).set({unmatched:sql`${stages.unmatched}+1`,updatedAt:new Date()}).where(eq(stages.id,source.stage.id));acknowledged=true;},
      };
      await applier.apply(source.category!,source.row.record,commit,tx);
      if(!acknowledged){await assertLease(tx,userId,connectionId);await tx.update(records).set({applied:true}).where(recordKey);}
     }
    });
    activeReady=undefined;for(const source of batch)source.row.applied=true;stamp({phase:'private-batch',observations:batch.length});await jobCheckpoint();
   }
  state={phase:'cleanup',cursor:0};await saveState(state);
 }
 if(state.phase==='cleanup'){
  phase('cleanup');
  const missingRewatch=async(mediaId:string)=>{const [item]=await db.select({kind:media.kind}).from(media).where(eq(media.id,mediaId));if(item?.kind!=='show'&&item?.kind!=='season')return;const id=await resolveTraktShowTarget(adapter,mediaId,item.kind);if(id)return{value:await adapter.showRewatchDate(id)};};
  for(const category of categories)if(sync[category])await stagedTraktCategory({...readOptions(category),missingValue:category==='rewatch'?missingRewatch:undefined,apply:(record,commit)=>applier.apply(category,record,commit)});
  state={phase:'lists',cursor:0};await saveState(state);
 }
 if(state.phase==='lists'){
  phase('lists');if(sync.lists)await stagedTraktLists(userId,connectionId,adapter,readyMatch);state={phase:'done',cursor:0};await saveState(state);
 }
 const completed=await db.select().from(stages).where(eq(stages.actionId,execution.id));
 const result=completed.filter(stage=>categories.includes(stage.category as any)||stage.category==='lists').reduce((sum,row)=>({imported:sum.imported+row.imported,review:sum.review+row.review,unmatched:sum.unmatched+row.unmatched}),{imported:0,review:0,unmatched:0});
 cache.delete(execution.id);stamp({phase:'complete',mode,invocationMs:performance.now()-started});phase('complete');return result;
}

import { ProviderQueueBusyError } from '#lib/server/security/request-priority.js';
import { ProviderHttpError } from '#lib/server/security/provider-fetch.js';
import { JobYield, assertJobLease } from '#lib/server/queue/execution.js';
import * as v from 'valibot';
import {and,eq,sql,inArray} from 'drizzle-orm';
import {getDb} from '#lib/server/db/index.js';
import {games,gameExternalIds,providerInstances,gameAchievements as achievementDefinitions,gameAchievementStates} from '#lib/server/db/schema.js';
import {gameDetails,gamePresentationMetadata} from '#lib/core/games/service.server.js';
import {requireFeature} from '#lib/server/features.js';
import {igdbEnrichmentBatch} from '#lib/providers/igdb/service.server.js';
import {steamReviews} from '#lib/providers/steam/reviews.server.js';
import {gameCard} from './presentation';
import {storedGameCredits,storedProviderCredits} from './credits.server';
import type {GameCatalogueFacts} from './model';
import type {GameInsights} from './enrichment';
import {AppError} from '#lib/server/security/errors.js';
export async function gameInsights(userId:string,id:string,version:string|null,_signal:AbortSignal):Promise<GameInsights>{
 await requireFeature(userId,'game');
 const item=await gameDetails(userId,id,version);
 const facts=item.catalogueFacts;
 const credits=await storedGameCredits([...new Set([item.id,item.selectedVersionId])]);
 const effective={...item.catalogueFacts,...facts};
 const relations=effective.enrichment?.relationships??[];
 const external=relations.length?await getDb().select().from(gameExternalIds).where(and(eq(gameExternalIds.provider,'igdb'),inArray(gameExternalIds.externalId,relations.map(entry=>entry.id)))):[];
 const known=await gamePresentationMetadata([...new Set(external.map(entry=>entry.gameId))],undefined,userId);
 const [instance]=await getDb().select({id:providerInstances.id}).from(providerInstances).where(and(eq(providerInstances.provider,'igdb'),eq(providerInstances.enabled,true),sql`${providerInstances.credentials} is not null`)).limit(1);
 const related=relations.flatMap(entry=>{const local=external.find(row=>row.externalId===entry.id),game=local?known.get(local.gameId):undefined;
  if(game)return [{...gameCard(game),relationship:entry.type}];
  return instance?[{id:`igdb:${entry.id}`,kind:'game' as const,title:entry.name,href:`/games/igdb/${instance.id}/${entry.id}`,poster:entry.image,year:entry.releaseDate?Number(entry.releaseDate.slice(0,4)):undefined,captionSubtitle:entry.type,relationship:entry.type}]:[];
 });
 const failures=(facts as GameCatalogueFacts&{enrichmentFailures?:string[]}).enrichmentFailures??[];
 return {facts:effective,credits,related:[...new Map(related.map(item=>[`${item.relationship}:${item.id}`,item])).values()],reviews:[],failures};
}
/** The view reads stored review pages; provider collection runs in the metadata worker. */
export async function gameReviews(userId:string,id:string,version:string|null,cursor:string,_signal:AbortSignal){
 await requireFeature(userId,'game');const item=await gameDetails(userId,id,version);
 const [stored]=await getDb().select({reviews:sql<GameCatalogueFacts['reviews']>`${games.catalogueFacts}->'reviews'`}).from(games).where(and(inArray(games.id,[item.id,item.selectedVersionId]),sql`${games.catalogueFacts}->'reviews' is not null`)).orderBy(sql`${games.id}=${item.selectedVersionId} desc`).limit(1);
 return storedReviewPage({reviews:stored?.reviews},cursor);
}
function storedReviewPage(facts:GameCatalogueFacts,cursor:string){
 const offset=cursor==='*'?0:Number(cursor);if(!Number.isSafeInteger(offset)||offset<0||offset>1000)throw new AppError(400,'Invalid review page.');
 const saved=facts.reviews;if(!saved||saved.language!=='english')return {items:[],summary:undefined,cursor:undefined};
 return {items:saved.items.slice(offset,offset+20),summary:offset===0?saved.summary:undefined,cursor:saved.items.length>offset+20?String(offset+20):undefined};
}
async function readReviews(appId:string,signal:AbortSignal){
 const items:import('#lib/media/details.js').Review[]=[],seen=new Set<string>();let cursor='*',summary:import('#lib/providers/steam/reviews.server.js').SteamReviews['summary'];
 for(let page=0;page<3&&cursor&&items.length<60;page++){const result=await steamReviews(appId,signal,cursor);summary??=result.summary;for(const item of result.items)if(items.length<60&&!seen.has(item.id)){seen.add(item.id);items.push(item);}cursor=result.cursor??'';}
 signal.throwIfAborted();
 return {checkedAt:new Date().toISOString(),language:'english' as const,items,summary};
}

// Reload aliases after details import. Match the previous component on commit so
// concurrent refreshes and newly linked aliases cannot overwrite fresher data.
export async function refreshGameInsightsBatch(instanceId:string,ids:string[],signal:AbortSignal,onReviewFailure:(cause:unknown)=>void){
 if(!ids.length)return 0;
 type Row={id:string;igdb:string;steam:string|null;enrich:boolean;reviews:boolean;prior:string};
 const rows=await getDb().execute<Row>(sql`select g.id,x.external_id igdb,
   (select min(external_id) from game_external_ids where game_id=g.id and provider='steam') steam,
   coalesce((catalogue_facts#>>'{enrichment,checkedAt}')::timestamptz,'epoch')<now()-
    case when jsonb_array_length(coalesce(catalogue_facts#>'{enrichment,incomplete}','[]'))>0
      then interval '1 hour' else interval '7 days' end as enrich,
   coalesce((catalogue_facts#>>'{reviews,checkedAt}')::timestamptz,'epoch')<now()-case when g.release_date > now()-interval '90 days' then interval '1 day' else interval '7 days' end as reviews,
   md5(jsonb_build_array(catalogue_facts->'reviews',catalogue_facts->'enrichment')::text) prior
   from games g join game_external_ids x on x.game_id=g.id and x.provider='igdb'
   where x.external_id in (select jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb))`);
 const due=Array.from(rows as Row[]).filter(row=>row.enrich||row.reviews&&row.steam);
 if(!due.length)return 0;
 const patches=due.map(row=>({...row,patch:{} as Partial<GameCatalogueFacts>,failed:false}));
 const igdb=due.filter(row=>row.enrich).map(row=>row.igdb);
 async function enrich(){
  if(!igdb.length)return;
  const values=await igdbEnrichmentBatch(instanceId,igdb,signal);
  for(const row of patches)if(row.enrich){
   const facts=values.get(row.igdb);
   if(facts)row.patch.enrichment=facts;
   else row.failed=true;
  }
 }
 async function reviews(){
  for(const row of patches)if(row.reviews&&row.steam){
   try{row.patch.reviews=await readReviews(row.steam,signal);}
   catch(error){
    signal.throwIfAborted();
    if(error instanceof JobYield || error instanceof ProviderQueueBusyError ||
      error instanceof ProviderHttpError && [401,403,429].includes(error.status))throw error;
    onReviewFailure(error);
    row.failed=true;
   }
  }
 }
 // Independent origins retain transport pacing. Drain both before yielding.
 const finished=await Promise.allSettled([enrich(),reviews()]);
 for(const result of finished)if(result.status==='rejected')throw result.reason;
 signal.throwIfAborted();
 await getDb().transaction(async tx=>{
  await assertJobLease(tx,true);
  await tx.execute(sql`update games g set catalogue_facts=g.catalogue_facts||p.patch||
    case when p.failed then jsonb_build_object('metadataRetryAt',(now()+interval '1 hour')::text) else '{}'::jsonb end
    from jsonb_to_recordset(${JSON.stringify(patches)}::jsonb) p(id uuid,igdb text,steam text,patch jsonb,prior text,failed boolean)
    where g.id=p.id and md5(jsonb_build_array(g.catalogue_facts->'reviews',g.catalogue_facts->'enrichment')::text)=p.prior
    and exists(select 1 from game_external_ids x where x.provider='igdb' and x.game_id=g.id and x.external_id=p.igdb)
    and (p.steam is null or exists(select 1 from game_external_ids x where x.provider='steam' and x.game_id=g.id and x.external_id=p.steam))`);
 });
 return patches.filter(p=>p.failed).length;
}
export async function gameProviderInsights(userId:string,instanceId:string,id:string,_signal:AbortSignal):Promise<GameInsights>{
 await requireFeature(userId,'game');
 const [stored]=await getDb().select({facts:sql<GameCatalogueFacts>`${games.catalogueFacts}-'reviews'`}).from(games).innerJoin(gameExternalIds,and(eq(gameExternalIds.gameId,games.id),eq(gameExternalIds.provider,'igdb'),eq(gameExternalIds.externalId,id))).limit(1);
 const enrichment=stored?.facts.enrichment,failures:string[]=[];const credits=await storedProviderCredits(id);
 if(!enrichment)return {facts:stored?.facts??{},credits,reviews:[],related:[],failures};
 return {facts:{enrichment},credits,reviews:[],failures,related:enrichment.relationships.map(entry=>({id:`igdb:${entry.id}`,kind:'game' as const,title:entry.name,poster:entry.image,href:`/games/igdb/${instanceId}/${entry.id}`,relationship:entry.type}))};
}
export async function gameProviderReviews(userId:string,_instanceId:string,id:string,cursor:string,_signal:AbortSignal){
 await requireFeature(userId,'game');const [stored]=await getDb().select({facts:games.catalogueFacts}).from(games).innerJoin(gameExternalIds,and(eq(gameExternalIds.gameId,games.id),eq(gameExternalIds.provider,'igdb'),eq(gameExternalIds.externalId,id))).limit(1);
 return storedReviewPage(stored?.facts??{},cursor);
}
/** What there is to get in one version, with what this person has of it: from their account, and over that what they said themselves. */
export const achievementScope=(userId:string,versionId:string)=>sql`with viewer_progress as (
  select p.*,c.username as account from game_achievement_progress p
  join game_achievements g on g.id=p.achievement_id
  join game_account_state a on a.account_id=p.account_id and a.game_id=g.game_id and a.app_id=g.app_id
  join provider_connections c on c.sync_account_id=a.account_id join provider_instances i on i.id=c.instance_id
  where c.user_id=${userId} and c.status='connected' and i.provider='steam' and i.enabled and g.game_id=${versionId}
 ), effective as (
  select g.*,p.account_id,p.account,coalesce(m.unlocked,p.unlocked,false) as unlocked,
   case when m.achievement_id is not null then m.unlocked_at else p.unlocked_at end as unlocked_at,
   m.achievement_id is not null as manual
  from game_achievements g left join viewer_progress p on p.achievement_id=g.id
  left join game_achievement_states m on m.achievement_id=g.id and m.user_id=${userId}
  where g.game_id=${versionId}
 )`;
export async function gameAchievements(userId:string,id:string,version:string|null,requestedPage=1,state='all'):Promise<import('./enrichment').GameAchievements>{
 await requireFeature(userId,'game');if(!Number.isInteger(requestedPage)||requestedPage<1||requestedPage>500||!['all','unlocked','locked','hidden'].includes(state))throw new AppError(400,'Invalid achievement filter.');
 const item=await gameDetails(userId,id,version),db=getDb(),scope=achievementScope(userId,item.selectedVersionId);
 const base=sql`from effective g where ${state==='all'?sql`true`:state==='hidden'?sql`g.hidden and not coalesce(g.unlocked,false)`:state==='locked'?sql`g.unlocked=false and not g.hidden`:sql`g.unlocked=true`}`;
 const [counts]=await db.execute<Record<'all'|'unlocked'|'locked'|'hidden',number>>(sql`${scope} select count(*)::int as all,
  count(*) filter(where unlocked=true)::int as unlocked,count(*) filter(where unlocked=false and not hidden)::int as locked,
  count(*) filter(where hidden and not coalesce(unlocked,false))::int as hidden from effective`);
 const total=counts[state as keyof typeof counts],pages=Math.max(1,Math.ceil(total/24)),page=Math.min(requestedPage,pages);
 const result=await db.execute<{id:string;achievement_id:string;name:string;description:string;icon:string|null;locked_icon:string|null;hidden:boolean;unlocked:boolean;unlocked_at:Date|null;account:string|null;manual:boolean}>(sql`${scope} select g.id||coalesce(':'||g.account_id::text,'') as id,g.id as achievement_id,g.name,g.description,g.icon,g.locked_icon,g.hidden,g.unlocked,g.unlocked_at,g.account,g.manual ${base} order by g.unlocked desc nulls last,g.unlocked_at desc nulls last,g.name,g.id,g.account_id limit 24 offset ${(page-1)*24}`);
 return {items:Array.from(result,row=>({id:row.id,achievementId:row.achievement_id,name:row.hidden&&!row.unlocked?'Hidden achievement':row.name,description:row.hidden&&!row.unlocked?'Unlock this achievement to reveal its details.':row.description,icon:(row.unlocked===false?row.locked_icon:row.icon)??undefined,unlocked:row.unlocked,unlockedAt:row.unlocked_at?.toISOString(),account:row.account??undefined,manual:row.manual})),total,page,pages,counts};
}
export async function setGameAchievement(userId:string,gameId:string,achievementId:string,raw:unknown){
 await requireFeature(userId,'game');
 const input=v.parse(v.strictObject({unlocked:v.nullable(v.boolean())}),raw);
 const [achievement]=await getDb().select({id:achievementDefinitions.id}).from(achievementDefinitions).where(and(eq(achievementDefinitions.id,achievementId),sql`coast_game_root(${achievementDefinitions.gameId})=coast_game_root(${gameId}::uuid)`));
 if(!achievement)throw new AppError(404,'Achievement not found.');
 if(input.unlocked===null)await getDb().delete(gameAchievementStates).where(and(eq(gameAchievementStates.userId,userId),eq(gameAchievementStates.achievementId,achievementId)));
 else{const now=new Date(),values={userId,achievementId,unlocked:input.unlocked,unlockedAt:input.unlocked?now:null,updatedAt:now};await getDb().insert(gameAchievementStates).values(values).onConflictDoUpdate({target:[gameAchievementStates.userId,gameAchievementStates.achievementId],set:{unlocked:values.unlocked,unlockedAt:sql`case when ${gameAchievementStates.unlocked}=excluded.unlocked then ${gameAchievementStates.unlockedAt} else excluded.unlocked_at end`,updatedAt:now}});}
 return {ok:true};
}

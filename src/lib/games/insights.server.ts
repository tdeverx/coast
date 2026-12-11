import * as v from 'valibot';
import {and,eq,sql,inArray} from 'drizzle-orm';
import {getDb} from '#lib/server/db/index.js';
import {games,gameExternalIds,providerInstances,gameAchievements as achievementDefinitions,gameAchievementStates} from '#lib/server/db/schema.js';
import {gameDetails,gamePresentationMetadata} from '#lib/core/games/service.server.js';
import {requireFeature} from '#lib/server/features.js';
import {igdbEnrichment} from '#lib/providers/igdb/service.server.js';
import {steamReviews} from '#lib/providers/steam/reviews.server.js';
import {gameCard} from './presentation';
import {storedGameCredits,storedProviderCredits} from './credits.server';
import type {GameCatalogueFacts} from './model';
import type {GameInsights} from './enrichment';
import {AppError} from '#lib/server/security/errors.js';
/** Shared, bounded provider enrichment. The page's hero never waits for this read. */
export async function refreshGameEnrichment(gameId:string,signal:AbortSignal,instanceId?:string){
 const [record]=await getDb().select({facts:games.catalogueFacts}).from(games).where(eq(games.id,gameId));
 if(!record)return {} as GameCatalogueFacts;
 const [identity]=await getDb().select().from(gameExternalIds).where(and(eq(gameExternalIds.gameId,gameId),eq(gameExternalIds.provider,'igdb'))).limit(1);
 const failures:string[]=[];const patch:Partial<GameCatalogueFacts>={};
 let enrichment=record.facts.enrichment;
 const fresh=enrichment&&Date.parse(enrichment.checkedAt)>Date.now()-(enrichment.incomplete?.length?3600000:7*86400000);
 if(identity&&!fresh){
  const [instance]=await getDb().select({id:providerInstances.id}).from(providerInstances).where(and(eq(providerInstances.provider,'igdb'),eq(providerInstances.enabled,true),sql`${providerInstances.credentials} is not null`,instanceId?eq(providerInstances.id,instanceId):undefined)).limit(1);
  if(instance)try{enrichment=await igdbEnrichment(instance.id,identity.externalId,signal);patch.enrichment=enrichment;}catch(cause){signal.throwIfAborted();failures.push('IGDB details');}
 }
 signal.throwIfAborted();
 if(Object.keys(patch).length)await getDb().update(games).set({catalogueFacts:sql`${games.catalogueFacts} || ${patch}::jsonb`}).where(eq(games.id,gameId));
 return {...record.facts,...patch,enrichmentFailures:failures};
}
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
export async function refreshGameReviews(gameId:string,signal:AbortSignal){
 const [game]=await getDb().select({facts:games.catalogueFacts}).from(games).where(eq(games.id,gameId));
 if(!game||game.facts.reviews&&Date.parse(game.facts.reviews.checkedAt)>Date.now()-86400000)return;
 const [steam]=await getDb().select().from(gameExternalIds).where(and(eq(gameExternalIds.gameId,gameId),eq(gameExternalIds.provider,'steam'))).limit(1);
 if(!steam)return;
 const items:import('#lib/media/details.js').Review[]=[],seen=new Set<string>();let cursor='*',summary:import('#lib/providers/steam/reviews.server.js').SteamReviews['summary'];
 for(let page=0;page<3&&cursor;page++){const result=await steamReviews(steam.externalId,signal,cursor);summary??=result.summary;for(const item of result.items)if(!seen.has(item.id)){seen.add(item.id);items.push(item);}cursor=result.cursor??'';}
 signal.throwIfAborted();const reviews={checkedAt:new Date().toISOString(),language:'english' as const,items,summary};
 await getDb().update(games).set({catalogueFacts:sql`${games.catalogueFacts} || ${{reviews}}::jsonb`}).where(eq(games.id,gameId));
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
export async function gameAchievements(userId:string,id:string,version:string|null,requestedPage=1,state='all'):Promise<import('./enrichment').GameAchievements>{
 await requireFeature(userId,'game');if(!Number.isInteger(requestedPage)||requestedPage<1||requestedPage>500||!['all','unlocked','locked','hidden'].includes(state))throw new AppError(400,'Invalid achievement filter.');
 const item=await gameDetails(userId,id,version),db=getDb();
 const scope=sql`with viewer_progress as (
  select p.*,c.username as account from game_achievement_progress p
  join game_achievements g on g.id=p.achievement_id
  join game_account_state a on a.account_id=p.account_id and a.game_id=g.game_id and a.app_id=g.app_id
  join provider_connections c on c.sync_account_id=a.account_id join provider_instances i on i.id=c.instance_id
  where c.user_id=${userId} and c.status='connected' and i.provider='steam' and i.enabled and g.game_id=${item.selectedVersionId}
 ), effective as (
  select g.*,p.account_id,p.account,coalesce(m.unlocked,p.unlocked,false) as unlocked,
   case when m.achievement_id is not null then m.unlocked_at else p.unlocked_at end as unlocked_at,
   m.achievement_id is not null as manual
  from game_achievements g left join viewer_progress p on p.achievement_id=g.id
  left join game_achievement_states m on m.achievement_id=g.id and m.user_id=${userId}
  where g.game_id=${item.selectedVersionId}
 )`;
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

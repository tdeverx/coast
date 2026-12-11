import {eq} from 'drizzle-orm';
import {getDb} from '#lib/server/db/index.js';
import {works} from '#lib/server/db/schema.js';
import {AppError} from '#lib/server/security/errors.js';
import {readingDetails} from '#lib/reading/query.server.js';
import {gameDetailData,gameProviderDetailData} from '#lib/games/detail.server.js';
import {musicDetailData,musicSourceDetailData} from '#lib/music/detail.server.js';
import {detailsData,mediaViewsForIds} from '#lib/server/queries/media.js';
import {loadMediaDetails} from '#lib/application/media-details.server.js';
import {mediaDetailTarget,screenDetailChildren} from '#lib/media/detail-target.js';
import {readingRemoteDetail} from '#lib/reading/query.server.js';
import {readingGroupDetail} from '#lib/reading/groups.server.js';
import {personDetailData} from '#lib/catalogue/details.server.js';
import {mediaActivity} from '#lib/server/queries/media-actions.js';
/** Resolve canonical work identities before loading their medium-specific presentation. */
export async function workDetailData(userId:string,id:string,options:{page?:number;playthrough?:string|null;version?:string|null;section?:string|null;enhance?:boolean}={},signal?:AbortSignal){
 const [work]=await getDb().select({category:works.category}).from(works).where(eq(works.id,id)).limit(1);
 if(!work)throw new AppError(404,'This title was not found.','not_found');
 if(work.category==='game')return {kind:'game' as const,data:await gameDetailData(userId,id,options.playthrough,options.version)};
 if(work.category==='music')return {kind:'music' as const,data:await musicDetailData(userId,id,options.page)};
 if(work.category==='book'||work.category==='comic'){
  const detail=await readingDetails(userId,id);
  return {kind:'reading' as const,data:{...detail,kind:detail.item.kind,remote:false}};
 }
 const includeChildren=screenDetailChildren(options.section);
 return {kind:'screen' as const,data:options.enhance
  ? await (await loadMediaDetails(userId,id,signal,includeChildren)).enhancement
  : await detailsData(userId,id,includeChildren)};
}
/** Explicit route dispatch only: never fetch a client-supplied URL. */
export async function mediaDetailData(userId:string,href:string,signal?:AbortSignal,enhance=false){
 const target=mediaDetailTarget(href,new URL('http://coast.invalid/'));
 if(!target||target.kind==='profile')throw new AppError(400,'Choose a supported media detail link.','invalid_request');
 switch(target.kind){
  case 'history': {
   const [item]=await mediaViewsForIds(userId,[target.id]);
   if(!item)throw new AppError(404,'This title was not found.','not_found');
   const activity=await mediaActivity(userId,item.id);
   const historySnapshot=new Date().toISOString();
   return {kind:'history' as const,data:{item,activity,historySnapshot,today:historySnapshot.slice(0,10)}};
  }
  case 'work':return workDetailData(userId,target.id,{...target,enhance},signal);
  case 'reading-provider':return {kind:'reading' as const,data:await readingRemoteDetail(userId,target.provider==='openlibrary'?'book':'comic',target.id)};
  case 'reading-group':return {kind:'reading-group' as const,data:await readingGroupDetail(userId,target.id)};
  case 'game-provider':return {kind:'remote-game' as const,data:await gameProviderDetailData(userId,target.instanceId,target.id)};
  case 'music-source':return {kind:'music' as const,data:await musicSourceDetailData(userId,target.connectionId,target.id,target.page,signal)};
  case 'person':return {kind:'person' as const,data:await personDetailData(userId,Number(target.id))};
 }
}

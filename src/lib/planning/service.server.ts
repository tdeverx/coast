import { requireFeature, getFeatureConfig } from '#lib/server/features.js';
import { categoryEnabled } from '#lib/experimental.js';
import * as v from 'valibot';
import { getSql } from '#lib/server/db/index.js';
import { AppError } from '#lib/server/security/errors.js';
import { requireFriends } from '#lib/social/service.server.js';
import { workCards,workCardsById } from '#lib/collection/query.server.js';
import { notify, notifyMany } from '#lib/server/notifications/index.js';
import { resolveNotification } from '#lib/server/notifications/index.js';
import { pagination,PAGE_SIZE } from '#lib/server/queries/pagination.js';
const uuid=v.pipe(v.string(),v.uuid());
async function enabled(userId:string){return requireFeature(userId,'planning');}
export async function createPlan(userId:string,input:unknown){
 const config=await enabled(userId);
 const data=v.parse(v.strictObject({workId:uuid,startsAt:v.pipe(v.string(),v.isoTimestamp(),v.check(value=>Date.parse(value)>Date.now()&&Date.parse(value)<Date.now()+365*86400000,'Plan within the next year.')),party:v.optional(v.boolean(),false),friends:v.optional(v.pipe(v.array(uuid),v.maxLength(20)),[])}),input);
 const friends=[...new Set(data.friends)];
 const db=getSql(),[work]=await db`select category,kind from works where id=${data.workId}`;
 if(!work||!categoryEnabled(config,work.category))throw new AppError(404,'Work not found.');
 if(data.party&&(!config.experimentalParties||!['movie','episode','track','book','comic'].includes(work.kind)))throw new AppError(400,'Enable Parties and choose a playable or readable title.');
 await requireFriends(userId,friends);
 return db.begin(async tx=>{
  const current=await requireFeature(userId,'planning',tx);
  if(!categoryEnabled(current,work.category)||data.party&&!current.features.parties)throw new AppError(403,'This planned feature is disabled.','feature_disabled');
  await requireFriends(userId,friends,tx);
  await tx`select pg_advisory_xact_lock(hashtextextended(${userId},0))`;
  const [count]=await tx`select count(*)::int as total from media_plans where user_id=${userId} and state='scheduled'`;
  if(count.total>=100)throw new AppError(409,'Complete or cancel a plan before adding more.');
  const [row]=await tx`insert into media_plans(user_id,work_id,starts_at,party,friends) values(${userId},${data.workId},${data.startsAt}::timestamptz,${data.party},${JSON.stringify(friends)}::text::jsonb) returning id`;
  await tx`insert into outbox_actions(user_id,kind,payload,next_attempt_at) values(${userId},'planning.reminder',${{planId:row.id}}::jsonb,${new Date(Math.max(Date.now(),Date.parse(data.startsAt)-15*60000))})`;
  return {id:row.id};
 });
}
async function finishPlan(userId:string,id:string,state:'completed'|'cancelled'){
 v.parse(uuid,id);
 await getSql().begin(async tx=>{
  const rows=await tx`update media_plans set state=${state} where id=${id} and user_id=${userId} and (${state}='cancelled' or state='scheduled') returning id`;
  if(!rows.length)throw new AppError(404,'Plan not found.');
  const jobs=await tx`update outbox_actions set state='cancelled',updated_at=now()
   where user_id=${userId} and kind='planning.reminder' and payload->>'planId'=${id}
    and state in ('pending','failed') returning id`;
  for(const job of jobs)await resolveNotification(userId,`outbox:${job.id}`,tx);
 });
}
export async function completePlan(userId:string,id:string){await enabled(userId);await finishPlan(userId,id,'completed');return {completed:true};}
export async function cancelPlan(userId:string,id:string){await finishPlan(userId,id,'cancelled');return {cancelled:true};}
export async function planningData(userId:string,url:URL){
 const config=await enabled(userId),view=v.parse(v.picklist(['plans','releases']),url.searchParams.get('view')??'plans');
 const category=v.parse(v.picklist(['screen','game','music','reading']),url.searchParams.get('category')??'screen');
 const requested=v.parse(v.pipe(v.number(),v.integer(),v.minValue(1),v.maxValue(10000)),Number(url.searchParams.get('page')??1));
 const db=getSql();
 if(view==='plans'){
  const [count]=await db`select count(*)::int as total from media_plans p join works w on w.id=p.work_id where p.user_id=${userId} and p.state='scheduled' and (w.category=${category} or ${category}='reading' and w.category in ('book','comic')) and (w.category='screen' and ${config.features.screen} or (w.category='music' and ${config.experimentalMusic}) or (w.category='game' and ${config.experimentalGaming}) or (w.category='book' and ${config.experimentalBooks}) or (w.category='comic' and ${config.experimentalComics}))`;
  const paging=pagination(count.total,requested);
  const rows=await db<{id:string;workId:string;startsAt:Date;party:boolean;friends:string[]}[]>`select p.id,p.work_id as "workId",p.starts_at as "startsAt",p.party,p.friends from media_plans p join works w on w.id=p.work_id where p.user_id=${userId} and p.state='scheduled' and (w.category=${category} or ${category}='reading' and w.category in ('book','comic')) and (w.category='screen' and ${config.features.screen} or (w.category='music' and ${config.experimentalMusic}) or (w.category='game' and ${config.experimentalGaming}) or (w.category='book' and ${config.experimentalBooks}) or (w.category='comic' and ${config.experimentalComics})) order by p.starts_at,p.id limit ${PAGE_SIZE} offset ${(paging.page-1)*PAGE_SIZE}`;
  const cardsById=await workCardsById(userId,userId,[...new Set(rows.map(row=>row.workId as string))]);
  return {view,category,...paging,total:count.total,plans:rows,items:rows.flatMap(row=>{const card=cardsById.get(row.workId);return card?[{...card,captionSubtitle:new Date(row.startsAt).toLocaleString(),entryId:row.id}]:[];})};
 }
 if(!categoryEnabled(config,category))return {view,category,page:1,pages:1,total:0,plans:[],items:[]};
 // The few titles with a date in reach come first: asking all of them what someone follows took seconds.
 const [result]=await db`with soon as materialized(
  select id from media where release_date between current_date and current_date+90 union select id from games where release_date between current_date and current_date+90
  union select id from music_works where release_date between current_date and current_date+90 union select id from reading_works where release_date between current_date and current_date+90
 ), upcoming as (
  select w.id,coalesce(m.release_date,g.release_date,a.release_date,b.release_date) as release from soon join works w on w.id=soon.id left join media m on m.id=w.id left join games g on g.id=w.id left join music_works a on a.id=w.id left join reading_works b on b.id=w.id
  where (w.category=${category} or ${category}='reading' and w.category in ('book','comic')) and (w.kind<>'book' or ${config.experimentalBooks}) and (w.kind<>'comic' or ${config.experimentalComics}) and w.kind in ('movie','show','episode','game','album','book','comic') and coalesce(m.release_date,g.release_date,a.release_date,b.release_date) between current_date and current_date+90
  and (exists(select 1 from reading_progress rp where rp.user_id=${userId} and rp.work_id=w.id and rp.state='planned') or exists(select 1 from tracking_state t where t.user_id=${userId} and t.media_id=w.id and t.watchlist and not t.dropped)
    or exists(select 1 from episodes e join tracking_state t on t.media_id=e.show_id where e.media_id=w.id and t.user_id=${userId} and not t.dropped and (t.watchlist or t.collected or t.watched or t.position_seconds>0 or t.completed_episodes>0 or exists(select 1 from episodes watched join tracking_state wt on wt.media_id=watched.media_id and wt.user_id=${userId} where watched.show_id=e.show_id and (wt.watched or wt.position_seconds>0)))))
 ), totals as(select count(*)::int as total from upcoming)
 select total,coalesce((select jsonb_agg(row_to_json(p)) from(select * from upcoming order by release,id limit ${PAGE_SIZE} offset (least(${requested},greatest(1,ceil(total::numeric/${PAGE_SIZE})::int))-1)*${PAGE_SIZE})p),'[]'::jsonb) as items from totals`;
 const upcoming=result.items as {id:string;release:string}[];
 const releaseById=new Map(upcoming.map(item=>[item.id,item.release]));
 return {view,category,...pagination(result.total,requested),total:result.total,plans:[],items:(await workCards(userId,userId,upcoming.map(item=>item.id))).map(item=>({...item,captionSubtitle:`Releases ${releaseById.get(('workId' in item?item.workId:undefined)??item.id)}`}))};
}
export async function remindPlan(userId:string,id:string){
 if(!(await getFeatureConfig(userId)).features.planning)return;
 const [row]=await getSql()`select p.*,u.username from media_plans p join users u on u.id=p.user_id join works w on w.id=p.work_id where p.id=${v.parse(uuid,id)} and p.user_id=${userId} and p.state='scheduled' and not u.disabled and coast_feature_enabled(p.user_id,'planning') and coast_category_enabled(p.user_id,w.category) and (not p.party or coast_feature_enabled(p.user_id,'parties'))`;
 if(!row||new Date(row.starts_at).getTime()<Date.now()||!(await getFeatureConfig(userId)).features.planning)return;
 // by hand: under half an hour is right now, more than that is still ahead
 const near=!row.titles.length||new Date(row.starts_at).getTime()-Date.now()<=30*60000;
 const {comingTo,said}=await import('./parties.server.js');
 await notify({userId,kind:'planning',sourceKey:`plan:${id}${row.titles.length?`:soon:${new Date(row.starts_at).getTime()}`:''}`,title:near?'Your plan is coming up':'Your party is coming up',body:near?'Open Planning to start or change this plan.':said(row.starts_at),data:{actorId:userId,subjectId:id,destination:row.titles.length?`/planning?party=${id}`:'/planning',workId:row.work_id}});
 if(row.titles.length){
   await notifyMany((await comingTo(id)).map(friend=>({userId:friend,kind:'planning',sourceKey:`plan:${id}:soon:${new Date(row.starts_at).getTime()}`,title:`${row.username}’s party is ${near?'about to start':'coming up'}`,
     body:near?'You’ll get a separate invitation when it starts.':said(row.starts_at),data:{actorId:userId,subjectId:id,workId:row.work_id,destination:`/planning?party=${id}`}})));
   return;
 }
 // Participants receive a plan notification only while the friendship still exists.
 if(row.party&&row.friends.length){
   const db=getSql();
   const participants=await db<{id:string}[]>`select u.id from users u
     join friendships f on f.user_a=least(u.id,${userId}::uuid) and f.user_b=greatest(u.id,${userId}::uuid) and f.state='accepted'
     where u.id=any(${db.array(row.friends,'TEXT')}::uuid[]) and coast_feature_enabled(u.id,'parties')`;
   const time=new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'}).format(new Date(row.starts_at));
   await notifyMany(participants.map(friend=>({userId:friend.id,kind:'planning',sourceKey:`plan:${id}`,title:`${row.username} planned a party`,
       body:`${time} UTC. You’ll get a separate invitation when the party starts.`,
       data:{actorId:userId,subjectId:id,workId:row.work_id,destination:'/for-you?friends=true'}})),db);
 }
}

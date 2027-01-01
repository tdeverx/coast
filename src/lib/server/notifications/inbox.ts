import * as v from 'valibot';
import { getSql } from '#lib/server/db/index.js';
import { requireUser,type SessionUser } from '#lib/server/auth/index.js';
import { AppError } from '#lib/server/security/errors.js';
import { find } from '#lib/automations/steps.js';
import { serviceTasks } from '#lib/providers/tasks.js';
import { workCardsById,workAssessments } from '#lib/collection/query.server.js';
import { activityFeed } from '#lib/social/queries.server.js';
import { friends } from '#lib/social/service.server.js';
import { statusesForUsers } from '#lib/social/status.server.js';
import { defaultNotificationFilters,notificationKinds,notificationDestination,type NotificationFilters,type NotificationEntry } from '#lib/notifications/model.js';
import { causeOpenSql, inbox, notificationJobSql } from './index.js';
import { nearLiveSql } from '#lib/social/near-live.server.js';
import { friendOpenSql } from '#lib/social/status.server.js';
import type { ToastNotification } from '#lib/ui/controls/notification-toasts.js';

const socialKinds = ['friend-near','profile-ask','friend-request','friend-accepted','recommendation','reaction','word-reply','synced-invite','club-invite','club-news','club-reply'];
function notificationActors(userId: string, ids: string[]) {
 const db = getSql();
 return ids.length ? db<{id:string;username:string;avatar:string|null}[]>`select u.id,u.username,case when social_visible(u.id,${userId}::uuid,'details') then u.settings->'profile'->>'avatar' end as avatar from users u where u.id in ${db(ids)} and not u.disabled` : [];
}

export async function notificationToasts(user: SessionUser, rich = false): Promise<ToastNotification[]> {
 const rows = await inbox(user, 50, {toasts:true,omitContext:!rich});
 if (!rich) return rows.map(({data: _data, ...notice}) => notice);
 if (!rows.length) return [];
 const actorIds = [...new Set(rows.flatMap(row => socialKinds.includes(row.kind) && row.data?.actorId ? [row.data.actorId] : []))];
 // Older persisted notices can still keep their media identity on the subject.
 const unresolved = rows.filter(row => !row.data?.workId &&
  (row.kind === 'availability' || ['recommendation','synced-invite','reaction','request'].includes(row.kind))).map(row => row.id);
 const db = getSql();
 const context = unresolved.length ? await db<{id:string;work_id:string|null}[]>`${visible(user)} select id,work_id from visible where id=any(${db.array(unresolved,'TEXT')}::uuid[])` : [];
 const workByNotice = new Map(context.map(row => [row.id, row.work_id]));
 const workIds = [...new Set(rows.map(row => row.data?.workId ?? workByNotice.get(row.id)).filter((id): id is string => !!id))];
 const [actors,cards] = await Promise.all([
  notificationActors(user.id, actorIds),
  workCardsById(user.id, user.id, workIds),
 ]);
 const byActor = new Map(actors.map(actor => [actor.id, actor]));
 const byWork = cards;
 return rows.map(({data,...notice}) => {
  const actor = data?.actorId && socialKinds.includes(notice.kind) ? byActor.get(data.actorId) : undefined;
  const workId = data?.workId ?? workByNotice.get(notice.id);
  const card = workId ? byWork.get(workId) : undefined;
  return {
   ...notice,
   actor: actor && {username:actor.username,avatar:actor.avatar},
   media: card && {id:card.id,workId:'workId' in card?card.workId:undefined,href:'href' in card?card.href:`/media/${card.id}`,kind:card.kind,title:card.title,poster:card.poster ?? card.artwork?.primary,backdrop:card.backdrop,year:card.year,captionSubtitle:card.captionSubtitle,durationLabel:card.durationLabel},
  };
 });
}
const uuid=v.pipe(v.string(),v.uuid());
const filterSchema=v.object({segment:v.optional(v.picklist(['all','social','requests','system']),'all'),kind:v.optional(v.picklist(notificationKinds.map(k=>k.value)),'all'),unread:v.optional(v.boolean(),false),category:v.optional(v.picklist(['all','screen','game','music','reading']),'all'),period:v.optional(v.picklist(['all','week','month']),'all')});
export function notificationFilters(input:unknown):NotificationFilters {return v.parse(filterSchema,input);}
export function notificationParameters(url:URL){return {...Object.fromEntries(['segment','kind','category','period','before','beforeId'].flatMap(key=>url.searchParams.has(key)?[[key,url.searchParams.get(key)]]:[])),unread:url.searchParams.get('unread')==='true'};}
function visible(user:SessionUser,filters:NotificationFilters=defaultNotificationFilters){
 const userId=user.id;
 return getSql()`with context as (
 select n.*,recommendation.note,coalesce(case when n.data->>'workId'~'^[0-9a-fA-F-]{36}$' then (n.data->>'workId')::uuid end,
 room.media_id,recommendation.work_id,request.media_id,case when job.payload->>'mediaId'~'^[0-9a-fA-F-]{36}$' then (job.payload->>'mediaId')::uuid end,case when n.source_key~'^available:[0-9a-fA-F-]{36}$' then substring(n.source_key from 11)::uuid end) as work_id,
 job.kind as job_kind,provider.id as job_instance,job.connection_id as job_connection,job.payload->'_jobFailure'->>'code' as failure_code,provider.name as service_name,provider.provider as provider_kind,
 request.state as request_state,case when room.id is not null then case when room.ended_at is not null then 'Ended' when room.paused then 'Paused' else 'Playing' end end as session_state
 from notifications n
 -- One lookup per notice: a plain join reads every job with its payload, for each open page.
 left join lateral(select id,user_id,connection_id,kind,state,payload from outbox_actions where n.kind='external-action'
   and id=${getSql().unsafe(notificationJobSql('n'))}
   and (user_id=n.user_id or ${user.role==='admin'} and n.source_key like 'job-attention:%') offset 0) job on true
 left join provider_connections connection on connection.id=job.connection_id
 left join provider_instances provider on provider.id=connection.instance_id or (job.kind in ('tmdb.refresh','tmdb.recommendations','igdb.recommendations','trakt.air-schedule') and job.kind like provider.provider||'.%' and provider.id::text=job.payload->>'instanceId')
 left join social_recommendations recommendation on n.kind='recommendation' and recommendation.id::text=n.data->>'subjectId' and recommendation.recipient_id=n.user_id
 left join synced_rooms room on n.kind='synced-invite' and room.id::text=n.data->>'subjectId'
 left join lateral(select media_id,state from media_requests r where r.user_id=n.user_id and n.kind='request' and (r.id::text=n.data->>'subjectId' or n.source_key like 'seerr:'||r.instance_id||':'||r.external_id||':%') order by updated_at desc limit 1) request on true
 where n.user_id=${userId} and (not ${user.access?.libraryOnly===true} or n.kind in ('membership-expiry','action-feedback','sign-in','request')) and n.kind<>'friend-request' and n.dismissed_at is null and coast_notification_visible(${userId}::uuid,n.kind,n.data,n.source_key)
 and (${user.role==='admin'} or (n.source_key is null or n.source_key not like 'job-attention:%' and n.source_key not like 'admin-attention:%'))
 and (job.id is null or job.state not in ('cancelled','succeeded') or ${getSql().unsafe(causeOpenSql('n','job'))})
 and (n.kind<>'friend-near' or ${getSql().unsafe(nearLiveSql('n'))})
 ), visible as (
 select n.*,w.category
 from context n left join lateral(select id,category from works where id=n.work_id offset 0) w on true
 where (${filters.segment}='all' or case when n.kind in ${getSql()(socialKinds)} then 'social' when n.kind in ('request','request-bump','request-remove','home-request','availability','report','report-told') then 'requests' else 'system' end=${filters.segment})
 and (${filters.kind}='all' or n.kind=${filters.kind}) and (${!filters.unread} or n.read_at is null)
 and (${filters.category}='all' or w.category=${filters.category} or (${filters.category}='reading' and w.category in ('book','comic')))
 and (w.id is null or coast_category_enabled(${userId}::uuid,w.category))
 and (${filters.period}='all' or n.created_at>=now()-case when ${filters.period}='week' then interval '7 days' else interval '30 days' end)
 )`;
}
/** The layout needs only the unread count. Leave read history out before checking each notice's audience. */
export async function notificationUnread(actor:SessionUser|null){
 const user=requireUser(actor);
 const [row]=await getSql()`${visible(user,{...defaultNotificationFilters,unread:true})} select count(*)::int as count from visible`;
 return Number(row.count);
}
/** Whose episode can be joined right now: they are Open, and it is in the library of whoever looks. */
async function joinable(userId:string,rows:any[]){
 const near=rows.filter(row=>row.kind==='friend-near'&&row.work_id);
 if(!near.length)return new Set<string>();
 const db=getSql(),found=await db<{key:string}[]>`select distinct u.id||' '||a.media_id as key from users u join user_presence up on up.user_id=u.id cross join availability a join provider_connections c on c.id=a.connection_id
 where u.id in ${db(near.map(row=>row.data.actorId))} and ${friendOpenSql(userId)} and a.user_id=${userId} and a.media_id in ${db(near.map(row=>row.work_id))} and a.state='available' and c.status='connected' and coast_feature_enabled(${userId}::uuid,'parties')`;
 return new Set(found.map(({key})=>key));
}
/** The episodes of a week, each with its show and when it came out. */
async function episodesOf(userId:string,rows:any[]){
 const ids=[...new Set(rows.flatMap(row=>row.kind==='new-week'?(row.data?.workIds??[]) as string[]:[]))];
 if(!ids.length)return new Map<string,NonNullable<NotificationEntry['episodes']>[number]>();
 const db=getSql(),found=await db<{id:string;show_id:string;title:string;season:number;episode:number;at:string|null}[]>`select e.media_id as id,e.show_id,m.title,e.season_number as season,e.episode_number as episode,to_char(own.release_date,'YYYY-MM-DD') as at
 from episodes e join media own on own.id=e.media_id join media m on m.id=e.show_id where e.media_id in ${db(ids)}`;
 const cards=await workCardsById(userId,userId,[...new Set(found.map(row=>row.show_id))]);
 return new Map(found.map(row=>{const card=cards.get(row.show_id);return [row.id,{id:row.id,title:row.title,line:`S${row.season} E${row.episode}`,href:`/media/${row.id}`,artwork:card?.artwork?.thumb??card?.backdrop??card?.poster??null,available:card?.available,canOpen:card&&'canOpen' in card?card.canOpen:undefined,at:row.at}];}));
}
const runId=v.pipe(v.string(),v.uuid());
/** Which automation said each, and whether that is about the server: it started because something failed, or it is for the admins. */
async function automationsOf(rows:any[]){
 const ids=[...new Set(rows.flatMap(row=>String(row.kind).startsWith('automation')&&v.is(runId,row.data?.subjectId)?[row.data.subjectId]:[]))];
 if(!ids.length)return ()=>null;
 const db=getSql(),{automations}=await import('#lib/server/automations/store.server.js');
 const [runs,all]=await Promise.all([db<{id:string;automation:string}[]>`select id::text as id,automation_id as automation from automation_runs where id in ${db(ids)}`,automations(db)]);
 const by=new Map(runs.map(run=>[run.id,run.automation]));
 return (row:any)=>{
  const id=by.get(String(row.data?.subjectId));
  if(!id||!String(row.kind).startsWith('automation'))return null;
  const steps=all.find(one=>one.id===id)?.steps??[],said=find(steps,String(row.source_key??'').split(':')[2]??'');
  return {id,server:steps[0]?.block==='fails'||said?.list[said.at].set.who==='admins'};
 };
}
/** What a club is called now. Whoever is asked in may know that much of it. */
async function clubsIn(rows:any[]){
 const ids=[...new Set(rows.flatMap(row=>String(row.kind).startsWith('club-')&&v.is(runId,row.data?.subjectId)?[String(row.data.subjectId)]:[]))];
 const db=getSql();
 return new Map(ids.length?(await db<{id:string;name:string}[]>`select id,name from clubs where id in ${db(ids)}`).map(club=>[club.id,club.name]):[]);
}
async function hydrate(user:SessionUser,rows:any[]):Promise<NotificationEntry[]>{
 const userId=user.id;
 if(!rows.length)return [];
 const ids=[...new Set(rows.flatMap(row=>row.work_id?[String(row.work_id)]:[]))];
 const actorIds=[...new Set(rows.flatMap(row=>socialKinds.includes(row.kind)&&row.data?.actorId?[String(row.data.actorId)]:[]))];
 const activityIds=[...new Set(rows.flatMap(row=>row.kind==='reaction'&&row.data?.subjectId?[String(row.data.subjectId)]:[]))];
 const db=getSql();
 const parents:{id:string;root_id:string|null}[]=ids.length?await db`select w.id,coalesce(e.show_id,s.show_id) as root_id from works w left join episodes e on e.media_id=w.id left join seasons s on s.media_id=w.id where w.id in ${db(ids)} and w.kind in ('episode','season')`:[];
 const friendIds=[...new Set(rows.flatMap(row=>row.kind==='friend-accepted'&&row.data?.actorId?[String(row.data.actorId)]:[]))];
 const friendCards=friendIds.length?await friends(userId,1,'accepted',friendIds):[];
 const artworkIds=[...new Set([...rows.flatMap(row=>row.kind==='friend-near'&&row.data?.subjectId?[String(row.data.subjectId)]:[]),...ids,...friendCards.flatMap(friend=>friend.backgroundWorkId?[friend.backgroundWorkId]:[]),...parents.flatMap(parent=>parent.root_id?[String(parent.root_id)]:[])])];
 const [cards,assessments,actors,statuses,activity,reactions]=await Promise.all([workCardsById(userId,userId,artworkIds),workAssessments(userId,userId,ids),notificationActors(userId,actorIds),statusesForUsers(userId,actorIds),activityIds.length?activityFeed(userId,{},activityIds):{items:[]},activityIds.length?db`select target_id,user_id,emoji from social_reactions where target_kind='activity' and target_id in ${db(activityIds)}`:[]]);
 const [open,episodes,automation,clubs]=await Promise.all([joinable(userId,rows),episodesOf(userId,rows),automationsOf(rows),clubsIn(rows)]);
 return rows.map(row=>{
  const card=cards.get(row.work_id),assessment=assessments.find(a=>a.id===row.work_id),actor=socialKinds.includes(row.kind)?actors.find(actor=>actor.id===row.data?.actorId):null;
  const parent=parents.find(parent=>parent.id===row.work_id);
  const specific=['recommendation','reaction','word-reply','synced-invite','club-news','club-reply'].includes(row.kind);
  const artworkCard=!specific&&parent?.root_id?cards.get(parent.root_id)??card:card;
  const task=row.provider_kind?serviceTasks(row.provider_kind).find(task=>task.kinds.includes(row.job_kind)):null;
  const destination=row.kind==='external-action'&&row.data?.destination==='/settings/jobs'&&user.role!=='admin'
    ? '/settings/connections':row.data?.destination;
  const jobDestination=destination==='/settings/jobs'&&row.job_instance&&task?`/settings/jobs#job-${row.job_instance}-${task.id}`:null;
  const href=card?('href' in card?card.href:`/media/${card.id}`):null;
  return {id:row.id,kind:row.kind,title:row.title,body:row.body,createdAt:new Date(row.created_at).toISOString(),readAt:row.read_at?new Date(row.read_at).toISOString():null,locked:row.locked,said:!!row.toast_hidden_at,actor:actor?{id:actor.id,username:actor.username,avatar:actor.avatar,status:statuses[actor.id]??'offline'}:row.kind==='shared-link'&&row.data?.guest?{username:String(row.data.guest.name),avatar:row.data.guest.picture??null,status:'offline' as const}:null,
   reaction:row.kind==='reaction'?reactions.find((reaction:{target_id:string;user_id:string;emoji:string})=>reaction.target_id===row.data?.subjectId&&reaction.user_id===row.data?.actorId)?.emoji??null:null,
   activity:row.kind==='reaction'?activity.items.find(item=>item.captionActivity?.id===row.data?.subjectId)??null:null,
   friend:row.kind==='friend-accepted'?(()=>{const friend=friendCards.find(friend=>friend.userId===row.data?.actorId);const background=friend?.backgroundWorkId?cards.get(friend.backgroundWorkId):undefined;return friend?{...friend,backgroundArtwork:background?.backdrop??background?.poster??undefined}:null;})():null,
   media:card&&!['friend-request','friend-accepted'].includes(row.kind)?{card:artworkCard??card,id:row.work_id,title:card.title,href:href!,artwork:artworkCard?.artwork?.thumb??artworkCard?.backdrop??artworkCard?.poster??null,availability:assessment?.availability??'unknown',stale:assessment?.stale??false}:null,
   sourceLabel:row.service_name?`${row.service_name}${task?' · '+task.title:''}`:null,
   destination:jobDestination??notificationDestination(row.kind,destination)??(row.kind==='availability'?href:null),requestState:row.request_state??null,sessionState:row.session_state??null,
   actions:row.kind==='friend-request'?['accept','decline']:row.kind==='recommendation'?['save','dismiss']:row.kind==='synced-invite'?['decline']:[],subjectId:row.data?.subjectId??null,
   ...row.kind === 'recommendation' && row.note && { note: row.note },
   ...row.kind === 'word-reply' && {
     reviewId: row.data.reviewId, replyTo: row.data.reviewId === row.data.targetId ? 'review' as const : 'comment' as const,
   },
   near:row.kind==='friend-near'?{step:row.data?.step==='behind'?'behind':'same',open:open.has(`${row.data?.actorId} ${row.work_id}`),show:cards.get(row.data?.subjectId)?.title??''}:null,
   episodes:row.kind==='new-week'?(row.data?.workIds??[]).flatMap((id:string)=>episodes.get(id)??[]):null,
   ...clubs.has(row.data?.subjectId)&&{club:{id:row.data.subjectId,name:clubs.get(row.data.subjectId)!,track:row.data.trackId}},
   automation:automation(row)};
 });
}
export async function notificationInbox(actor:SessionUser|null,input:unknown={}){
 const user=requireUser(actor),filters=notificationFilters(input);
 const cursor=v.parse(v.object({before:v.optional(v.pipe(v.string(),v.isoTimestamp())),beforeId:v.optional(uuid)}),input);
 if(!!cursor.before!==!!cursor.beforeId)throw new AppError(400,'Choose a complete notification cursor.');
 // Count and page the same permission-filtered snapshot. The outer join
 // preserves the count and read-all watermark even on an empty cursor page.
 // Count every visible unread notice, even above the cursor. The read history
 // can contribute at most one page and the extra row that says there is more.
 const earlier=getSql()`(${cursor.before??null}::timestamptz is null or (n.created_at,n.id)<(${cursor.before??null}::timestamptz,${cursor.beforeId??null}::uuid))`;
 const rows=await getSql()`${visible(user,filters)}, needed as (
   select batch.* from (values (true), (false)) as part(is_unread)
   cross join lateral (
     select * from visible n where (n.read_at is null)=part.is_unread and (part.is_unread or ${earlier})
     order by n.created_at desc,n.id desc limit case when part.is_unread then null else 61 end
   ) batch
 ), totals as (
   select count(*) filter(where read_at is null)::int as unread,
     to_char(statement_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as snapshot from needed
 )
 select page.*,totals.* from totals left join lateral (
   select n.*,to_char(n.created_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as cursor_at from needed n
   where ${earlier}
   order by n.created_at desc,n.id desc limit 61
 ) page on true order by page.created_at desc,page.id desc`;
 const page=rows[0].id ? Array.from(rows).slice(0,60) as any[] : [],last=page.at(-1);
 return {items:await hydrate(user,page),hasMore:rows.length>60,next:last?{before:String(last.cursor_at),beforeId:last.id}:null,
   unread:Number(rows[0].unread),snapshot:String(rows[0].snapshot)};
}
/** These, as far as they are still there for someone. */
export async function notificationEntries(user:SessionUser,ids:string[]):Promise<NotificationEntry[]>{
 if(!ids.length)return [];
 const rows=await getSql()`${visible(user)} select * from visible where id=any(${getSql().array(ids,'TEXT')}::uuid[]) order by created_at desc,id desc`;
 return hydrate(user,Array.from(rows));
}
export async function markNotification(actor:SessionUser|null,id:string,action:'read'|'dismiss'){
 const user=requireUser(actor);v.parse(uuid,id);
 const rows=await getSql()`${visible(user)} update notifications n set read_at=coalesce(n.read_at,now()),dismissed_at=case when ${action}='dismiss' then now() else n.dismissed_at end
 where n.user_id=${user.id} and n.id=${id} and n.id in(select id from visible) returning n.id`;
 if(!rows.length)throw new AppError(404,'Notification no longer available.');
 return {updated:rows.length};
}
export async function markNotificationsRead(actor:SessionUser|null,input:unknown){
 const user=requireUser(actor),filters=notificationFilters(input);
 const {snapshot}=v.parse(v.object({snapshot:v.pipe(v.string(),v.isoTimestamp())}),input);
 const rows=await getSql()`${visible(user,filters)} update notifications n set read_at=now() where n.user_id=${user.id} and n.id in(select id from visible where read_at is null and created_at<=${snapshot}::timestamptz) returning n.id`;
 return {updated:rows.length};
}

export async function markNotificationsSeen(actor:SessionUser|null,input:unknown){
 const user=requireUser(actor),{ids}=v.parse(v.object({ids:v.pipe(v.array(uuid),v.minLength(1),v.maxLength(60))}),input);
 const rows=await getSql()`${visible(user)} update notifications n set read_at=coalesce(n.read_at,now()) where n.user_id=${user.id} and n.id in(select id from visible where id=any(${getSql().array(ids,'TEXT')}::uuid[])) returning n.id`;
 return {ids:rows.map((row:{id:string})=>row.id)};
}

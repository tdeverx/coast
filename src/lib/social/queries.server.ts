import { eventRewatch } from '#lib/core/tracking/recorded-watches.server.js';
import { getFeatureConfig } from '#lib/server/features.js';
import {statusesForUsers} from './status.server';
import type {WorkFriend} from './friends-of-work';
import {activityAction,activityFiltersSchema,activityTypeEvents,workFriendFilters,workFriendOptions} from './model';
import {activityRelationships,relationshipReasonsOf,relationshipEventFilter} from './relationships.server';
import {getDb} from '#lib/server/db/index.js';
import {withReadCancellation} from '#lib/server/db/read-cancellation.js';
import {sql,type SQL} from 'drizzle-orm';
import * as v from 'valibot';
import {workCardsById} from '#lib/collection/query.server.js';
const uuid=v.pipe(v.string(),v.uuid());
// Relationship cursor IDs are PostgreSQL UUID values derived from MD5, with no RFC version/variant bits.
const cursorId=v.pipe(v.string(),v.regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i));
export const feedOptionsSchema=v.object({...activityFiltersSchema.entries,category:v.optional(v.picklist(['all','screen','music','game','reading']),'all'),kind:v.optional(v.pipe(v.string(),v.maxLength(40)),'all'),friendId:v.optional(uuid),profileId:v.optional(uuid),workId:v.optional(uuid),artistId:v.optional(uuid),readingGroupId:v.optional(uuid),relationship:v.optional(v.picklist(workFriendFilters)),beforeRelationship:v.optional(v.picklist(['true','false'])),beforeKnown:v.optional(v.picklist(['true','false'])),before:v.optional(v.pipe(v.string(),v.isoTimestamp())),beforeId:v.optional(cursorId),/** Also the show of every episode, for whoever says something about the show. */shows:v.optional(v.literal('true'))});
export async function activityFeed(userId:string,raw:unknown={},activityIds?:string[]) {
 if(activityIds)v.parse(v.pipe(v.array(uuid),v.maxLength(60)),activityIds);
 const o=v.parse(feedOptionsSchema,raw);
 const mediaKindWork=o.mediaKind==='track'||o.mediaKind==='album'?sql`combined.work_id`:sql`combined.display_work_id`;
 const audienceScope=(actor:SQL)=>o.profileId?sql`${actor}=${o.profileId}::uuid`:o.audience==='you'?sql`${actor}=${userId}::uuid`:o.audience==='friends'?sql`${actor}<>${userId}::uuid`:sql`true`;
 if(o.relationship!==undefined)v.parse(v.literal(true),!o.profileId&&!!(o.workId||o.artistId||o.readingGroupId));
 const scoped=!!(o.profileId||o.workId||o.artistId||o.readingGroupId)||activityIds!==undefined;
 const activityScope=sql`and (${activityIds===undefined} or a.id in (${activityIds?.length?sql.join(activityIds.map(id=>sql`${id}::uuid`),sql`, `):sql`null::uuid`}))`;
 const workScope=o.workId?sql`and (a.work_id=${o.workId}::uuid or e.show_id=${o.workId}::uuid or e.season_id=${o.workId}::uuid or se.show_id=${o.workId}::uuid or exists(select 1 from show_episodes part where part.show_id=${o.workId}::uuid and part.media_id=a.work_id) or exists(select 1 from show_seasons part where part.show_id=${o.workId}::uuid and part.media_id=a.work_id) or exists(select 1 from games variant where variant.id=a.work_id and variant.group_root_id=${o.workId}::uuid) or exists(select 1 from media_relationships member where member.parent_id=${o.workId}::uuid and member.child_id in (a.work_id,e.show_id,e.season_id,se.show_id) and member.kind='contains'))`:sql``;
 const artistScope=o.artistId?sql`and (a.work_id=${o.artistId}::uuid and exists(select 1 from music_works artist where artist.id=a.work_id and artist.kind='artist')
  or exists(select 1 from music_credits credit where credit.work_id=a.work_id and credit.artist_id=${o.artistId}::uuid))`:sql``;
 const readingGroupScope=o.readingGroupId?sql`and exists(select 1 from reading_group_members member where member.group_id=${o.readingGroupId}::uuid and member.work_id=a.work_id)`:sql``;
 // Expand only the requested work and its direct contains members. Each
 // subtype lookup uses that original root set; this is not recursive descent.
 const admittedWork=o.workId?sql`admitted_work_roots as materialized (
  select ${o.workId}::uuid as work_id
  union select child_id from media_relationships where parent_id=${o.workId}::uuid and kind='contains'
 ), admitted_work_ids as materialized (
  select work_id from admitted_work_roots
  union select media_id from show_episodes where show_id in(select work_id from admitted_work_roots)
  union select media_id from episodes where season_id in(select work_id from admitted_work_roots)
  union select media_id from show_seasons where show_id in(select work_id from admitted_work_roots)
  union select id from games where group_root_id in(select work_id from admitted_work_roots)
 ), `:sql``;
 // Materialize only admitted event rows before policy and enrichment. A
 // semijoin keeps each event once even when several structural paths match.
 const admitted=scoped?sql`${admittedWork}admitted_activity as materialized (
  select a.* from social_activity a
  where ${o.profileId?sql`a.user_id=${o.profileId}::uuid`:sql`true`} ${activityScope} ${o.workId?sql`and a.work_id in(select work_id from admitted_work_ids)`:sql``} ${artistScope} ${readingGroupScope}
 ), `:sql``;
 type FeedRow={id:string;userId:string;username:string;workId:string;eventKind:string;occurredAt:string;count:number;members:string[];dateKnown:boolean;displayWorkId:string;rootId:string;avatar:string|null;episodeCodes:string[];rating:number|null;minutes:number|null;rewatch:boolean;trackTitle:string|null;listenNumber:number;readingPage:number|null;readingTotal:number|null;isRelationship:boolean;relationships:string[]};
 const eventFilters=sql`${relationshipEventFilter(o.relationship)}
   ${o.activityType==='all'?sql``:sql`and a.event_kind in (${sql.join(activityTypeEvents[o.activityType].map(kind=>sql`${kind}`),sql`,`)})`}
   and (${o.category}='all' or w.category=${o.category} or ${o.category}='reading' and w.category in ('book','comic')) and (${o.kind}='all' or a.event_kind=${o.kind})
   and (${o.friendId??null}::uuid is null or a.user_id=${o.friendId??null}::uuid)`;
 // Rounds, episode runs and play counts need every event of a title, not every
 // event there is. `newest` names the titles of the newest events, admits all
 // of their events and leaves out groups older than the oldest event it saw.
 const newest=(size:number)=>sql`newest_events as materialized (
  select a.id,a.user_id,a.work_id,a.occurred_at,a.event_kind,a.batch_key from (select distinct user_id from activity_policy) person
  cross join lateral (
   select a.* from social_activity a cross join lateral (select w.category from works w where w.id=a.work_id offset 0) w
   where a.user_id=person.user_id and a.date_known and (${o.before??null}::timestamptz is null or a.occurred_at<=${o.before??null}::timestamptz)
    and exists(select 1 from activity_policy policy where policy.user_id=a.user_id and policy.section=a.section and policy.category=w.category)
    ${eventFilters} ${o.mediaKind==='all'?sql``:sql`and exists(select 1 from (
      select a.work_id as id union all select show_id from episodes where media_id=a.work_id union all select show_id from seasons where media_id=a.work_id
      union all select parent_id from media_relationships where child_id=a.work_id and kind='contains'
     ) shown cross join lateral (select w.kind from works w where w.id=shown.id offset 0) named
     where named.kind=${o.mediaKind} or ${o.mediaKind}='show' and named.kind in ('episode','season'))`}
   order by a.occurred_at desc,a.id desc limit ${size}
  ) a order by a.occurred_at desc,a.id desc limit ${size}
 ), newest_reach as materialized (
  select occurred_at,id from newest_events order by occurred_at desc,id desc offset ${size-1}
 ), newest_works as materialized (
  select distinct user_id,work_id from newest_events
  union select a.user_id,a.work_id from social_activity a where (a.user_id,a.batch_key) in (select user_id,batch_key from newest_events where event_kind='listen' and batch_key is not null)
 ), newest_roots as materialized (
  select distinct n.user_id,coalesce(e.show_id,se.show_id,r.parent_id,n.work_id) as root_id from newest_works n
  left join lateral (select show_id from episodes where media_id=n.work_id offset 0) e on true
  left join lateral (select show_id from seasons where media_id=n.work_id offset 0) se on true
  left join lateral (select parent_id from media_relationships where e.show_id is null and se.show_id is null and child_id=n.work_id and kind='contains' order by position,parent_id limit 1) r on true
 ), newest_titles as materialized (
  select user_id,root_id as work_id from newest_roots
  union select n.user_id,e.media_id from newest_roots n join episodes e on e.show_id=n.root_id
  union select n.user_id,se.media_id from newest_roots n join seasons se on se.show_id=n.root_id
  union select n.user_id,r.child_id from newest_roots n join media_relationships r on r.parent_id=n.root_id and r.kind='contains'
 ), admitted_activity as materialized (
  select a.* from social_activity a where (a.user_id,a.work_id) in (select user_id,work_id from newest_titles)
 ), `;
 const read=async(size?:number):Promise<FeedRow[]>=>Array.from(await getDb().execute(sql`
 with recursive ${admitted}${activityRelationships(userId,o)} activity_policy_keys as materialized (
  ${size?sql`select a.user_id,a.section,c.category from (select distinct a.user_id,a.section from social_activity a where ${audienceScope(sql`a.user_id`)}) a
  cross join unnest(array['screen','music','game','book','comic','reading']) c(category)`
  :sql`select distinct a.user_id,a.section,w.category
  from ${scoped?sql`admitted_activity`:sql`social_activity`} a join works w on w.id=a.work_id
  where ${audienceScope(sql`a.user_id`)}`}
 ), activity_policy as materialized (
  select k.user_id,k.section,k.category from activity_policy_keys k
  where coast_category_enabled(${userId}::uuid,k.category)
   and (k.user_id=${userId}::uuid or coast_feature_enabled(k.user_id,'social') and coast_feature_enabled(${userId}::uuid,'social'))
   ${o.profileId
     ? sql`and social_visible(k.user_id,${userId}::uuid,'activity',k.category)`
     : sql`and (k.user_id=${userId}::uuid or exists(select 1 from friendships f where f.state='accepted' and f.user_a=least(${userId}::uuid,k.user_id) and f.user_b=greatest(${userId}::uuid,k.user_id)))`}
   and social_visible(k.user_id,${userId}::uuid,k.section,k.category)
 ), ${size?newest(size):sql``}visible_raw as (
  select a.*,w.category,w.kind,u.username,coalesce(e.show_id,se.show_id,r.parent_id,a.work_id) as root_id,
   case when e.media_id is not null then 'S'||lpad(e.season_number::text,greatest(2,length(e.season_number::text)),'0')||'E'||lpad(e.episode_number::text,greatest(2,length(e.episode_number::text)),'0') end as episode_code,
   history.page as reading_page,history.total_pages as reading_total,rating.value as rating, session.minutes_played as minutes,coalesce(${eventRewatch(sql`tracking`)},false) as rewatch,music.title as track_title
  from ${scoped||size?sql`admitted_activity`:sql`social_activity`} a join works w on w.id=a.work_id join users u on u.id=a.user_id and not u.disabled
  join activity_policy policy on policy.user_id=a.user_id and policy.section=a.section and policy.category=w.category
  left join reading_history history on history.id=substring(a.source_key from '^reading:([0-9a-f-]{36})$')::uuid
  left join music_works music on music.id=a.work_id
  left join ratings rating on a.event_kind='rating' and rating.user_id=a.user_id and rating.media_id=a.work_id
  left join game_sessions session on session.id=substring(a.source_key from '^game_sessions:([0-9a-f-]{36})$')::uuid
  left join tracking_events tracking on tracking.id=substring(a.source_key from '^tracking_events:([0-9a-f-]{36})$')::uuid
  left join episodes e on e.media_id=a.work_id
  left join seasons se on se.media_id=a.work_id
  left join lateral(select parent_id from media_relationships where e.show_id is null and se.show_id is null and child_id=a.work_id and kind='contains' order by case when parent_id=${o.workId??null}::uuid then 0 else 1 end,position,parent_id limit 1) r on true
  where true
   ${eventFilters}
   ${activityScope}
   ${workScope}
   ${artistScope}
   ${readingGroupScope}
 ), deduplicated as (
 select *,row_number() over(partition by user_id,case when source='jellyfin' and event_kind='watch' and date_known then work_id::text||':'||occurred_at::text else id::text end order by created_at,id) as observation_rank from visible_raw
 ), visible as (select *,sum(case when event_kind='listen' and date_known then 1 else 0 end) over(partition by user_id,work_id order by occurred_at,id) as listen_number,lag(occurred_at) over(partition by user_id,root_id order by occurred_at,id) as previous_date from deduplicated where observation_rank=1), numbered as (
  select *,sum(case when previous_date is null or occurred_at-previous_date>interval '3 hours' then 1 else 0 end) over(partition by user_id,root_id order by occurred_at,id) as run from visible
 ), keyed as (
 select *,event_kind as display_kind,
 case when ${activityIds!==undefined} then id::text when event_kind='listen' and batch_key is not null and date_known then 'album:'||batch_key
 when kind='episode' and event_kind='watch' and date_known then 'episode:'||root_id||':'||run else id::text end as group_key from numbered
 ), grouped as (
 select (array_agg(id order by occurred_at desc,id desc))[1] as id,user_id,username,
 (array_agg(work_id order by occurred_at desc,id desc))[1] as work_id,
 (array_agg(root_id order by occurred_at desc,id desc))[1] as root_id,
 case when count(*)=1 and bool_or(kind='episode') then (array_agg(work_id order by occurred_at desc,id desc))[1] else (array_agg(root_id order by occurred_at desc,id desc))[1] end as display_work_id,
 coalesce(array_agg(episode_code order by occurred_at,id) filter(where episode_code is not null),'{}'::text[]) as episode_codes,display_kind as event_kind,
 max(occurred_at) as occurred_at,
 max(reading_page) as reading_page,max(reading_total) as reading_total,max(track_title) as track_title,max(listen_number)::int as listen_number,max(rating) as rating,sum(minutes)::int as minutes,bool_or(rewatch) as rewatch,count(*)::int as count,array_agg(id order by occurred_at,id) as members,bool_and(date_known) as date_known
 from keyed group by user_id,username,display_kind,group_key
 ), combined as (
  select *,false as is_relationship,'{}'::text[] as relationships from grouped
  ${o.relationship!==undefined?sql`union all
  select md5('relationship:'||r.user_id::text||':'||r.work_id::text)::uuid as id,r.user_id,u.username,r.work_id,r.work_id as root_id,r.work_id as display_work_id,
   '{}'::text[] as episode_codes,'relationship' as event_kind,'1970-01-01T00:00:00Z'::timestamptz as occurred_at,
   case when social_visible(r.user_id,${userId}::uuid,'progress',w.category) then progress.page end as reading_page,
   case when social_visible(r.user_id,${userId}::uuid,'progress',w.category) then progress.total_pages end as reading_total,
   null::text as track_title,0::int as listen_number,
   case when social_visible(r.user_id,${userId}::uuid,'ratings',w.category) then rating.value end as rating,
   null::int as minutes,false as rewatch,1::int as count,'{}'::uuid[] as members,false as date_known,true as is_relationship,r.relationships
  from relationship_states r join users u on u.id=r.user_id join works w on w.id=r.work_id
  left join reading_progress progress on progress.user_id=r.user_id and progress.work_id=r.work_id
  left join ratings rating on rating.user_id=r.user_id and rating.media_id=r.work_id
  where not exists(select 1 from visible_raw a where a.user_id=r.user_id and a.work_id=any(r.work_ids))`:sql``}
 )
 select is_relationship as "isRelationship",relationships,id,user_id as "userId",username,work_id as "workId",event_kind as "eventKind",occurred_at as "occurredAt",count,members,rating,minutes,rewatch,reading_page as "readingPage",reading_total as "readingTotal",track_title as "trackTitle",listen_number as "listenNumber",date_known as "dateKnown",display_work_id as "displayWorkId",root_id as "rootId",episode_codes as "episodeCodes",
 case when social_visible(user_id,${userId}::uuid,'details') then (select settings->'profile'->>'avatar' from users where users.id=combined.user_id) end as avatar from combined
 where ${audienceScope(sql`user_id`)}
 ${size?sql`and date_known and not exists(select 1 from newest_reach reach where (combined.occurred_at,combined.id)<(reach.occurred_at,reach.id))`:sql``}
 and ${o.mediaKind==='all'?sql`true`:sql`exists(select 1 from works filter_work where filter_work.id=${mediaKindWork} and (filter_work.kind=${o.mediaKind} or ${o.mediaKind}='show' and filter_work.kind in ('episode','season')))`}
 and (is_relationship or ${o.period}='all' or occurred_at>=now()-case when ${o.period}='year' then interval '1 year' else interval '30 days' end) and (${o.before??null}::timestamptz is null or
 (not is_relationship,date_known,occurred_at,id)<(not coalesce(${o.beforeRelationship??null}::boolean,false),coalesce(${o.beforeKnown??null}::boolean,true),${o.before??null}::timestamptz,coalesce(${o.beforeId??null}::uuid,'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)))
 order by is_relationship,date_known desc,occurred_at desc,id desc limit 61`),row=>row as FeedRow);
 let rows:FeedRow[]=[];
 // Events without a date come after all others: only the whole feed knows them.
 if(!scoped&&o.relationship===undefined&&o.beforeKnown!=='false')for(const size of [400,4000]){
  rows=await read(size);
  if(rows.length===61)break;
 }
 if(rows.length<61)rows=await read();
 const page=Array.from(rows).slice(0,60),cards=await workCardsById(userId,userId,[...new Set(page.flatMap(r=>[r.displayWorkId,r.rootId]))]);
 const [statuses,reactions]=await Promise.all([statusesForUsers(userId,page.map(event=>event.userId)),reactionSummary(userId,'activity',page.filter(event=>!event.isRelationship).map(event=>event.id))]);
 const items=page.flatMap(event=>{
   const item=cards.get(event.displayWorkId);
   if(!item)return [];
   if(event.isRelationship){
    const labels=workFriendOptions(item.kind);
    const states=event.relationships.map((state:string)=>state==='favourites'?'Favourited':state==='lists'?'In a list':state==='collected'?'Collected':labels.find(option=>option.value===state)?.label??(event.rating!==null?'Rated':'Tracked'));
    const detail=[...new Set(states),...(event.readingPage!==null?[`${event.readingPage}${event.readingTotal?' of '+event.readingTotal:''} pages`]:[]),...(event.rating!==null?[`${event.rating} / 5`]:[])].join(' · ');
    return [{...item,entryId:`relationship:${event.id}`,captionActor:{username:event.username,avatar:event.avatar,status:statuses[event.userId]??'offline'},captionSubtitle:detail}];
   }
   const extras=[event.readingPage!=null?`${event.readingPage}${event.readingTotal?' of '+event.readingTotal:''} pages`:null,event.eventKind==='listen'&&event.count===1?event.trackTitle:null,event.eventKind==='listen'&&event.count===1&&event.listenNumber>1?`Listen ${event.listenNumber}`:null,event.rating!=null?`${event.rating}/5`:null,event.minutes!=null?`${event.minutes} minutes`:null,event.rewatch?'Rewatch':null].filter(Boolean);
   const episodeCount=new Set(event.episodeCodes).size;
   const action=event.eventKind==='watch'&&episodeCount>0?`Watched ${episodeCount} ${episodeCount===1?'episode':'episodes'}`:activityAction(event.eventKind);
   const root=cards.get(event.rootId);
   const detail=[event.eventKind==='watch'&&episodeCount>0?`${episodeCount} ${episodeCount===1?'episode':'episodes'}`:event.count>1?`${event.count} ${event.eventKind==='listen'?'tracks':'items'}`:null,...extras].filter(Boolean).join(' · ');
   return [{...item,captionTitle:item.kind==='episode'?root?.title??item.title:item.title,captionTitleHref:item.kind==='episode'&&root?`/media/${root.id}`:undefined,entryId:event.id,captionActivity:{rootId:event.rootId,episodes:episodeCount||undefined,rating:event.eventKind==='rating'?event.rating??undefined:undefined,myReaction:reactions[event.id]?.find(reaction=>reaction.mine)?.emoji??null,id:event.id,occurredAt:new Date(event.occurredAt).toISOString(),dateKnown:event.dateKnown,kind:event.eventKind,action:activityAction(event.eventKind),detail},captionActor:{username:event.username,avatar:event.avatar,status:statuses[event.userId]??'offline'},captionSubtitle:`${action}${episodeCount===0&&event.count>1?` · ${event.count} ${event.eventKind==='listen'?'tracks':'items'}`:''}${extras.length?` · ${extras.join(' · ')}`:''}`}];
 });
 const last=page.at(-1);
 const shows=o.shows?Object.fromEntries(page.flatMap(event=>{const show=event.displayWorkId!==event.rootId&&cards.get(event.rootId);return show?[[event.rootId,show]]:[];})):undefined;
 return {items,shows,events:page.filter(event=>!event.isRelationship),hasMore:rows.length>60,next:last?{before:new Date(last.occurredAt).toISOString(),beforeId:last.id,beforeKnown:String(last.dateKnown),...(o.relationship!==undefined?{beforeRelationship:String(last.isRelationship)}:{})}:null};
}
/** Compact media-card heads only; item Activity owns the detailed relationship view. */
export function workSocial(userId:string,ids:string[],signal?:AbortSignal) {
 return withReadCancellation(signal,()=>readWorkSocial(userId,ids));
}
/** Everyone the heads on one card stand for, whoever saw it first, and how far each is where they share that. */
export function workFriends(userId:string,id:string,signal?:AbortSignal):Promise<WorkFriend[]> {
 return withReadCancellation(signal,async()=>{
  const all=(await readWorkSocial(userId,[id],100))[id]?.friends??[];
  if(!all.length)return [];
  const list=sql.join(all.map(friend=>sql`${friend.userId}::uuid`),sql`,`);
  const seen=await getDb().execute<{userId:string;episodes:number}>(sql`select t.user_id as "userId",count(*)::int as episodes
   from show_episodes e join tracking_state t on t.media_id=e.media_id and t.watched
   where (e.show_id=${id}::uuid or e.season_id=${id}::uuid and e.home_id=e.show_id) and not e.is_special and t.user_id in (${list}) and social_visible(t.user_id,${userId}::uuid,'activity','screen')
   group by t.user_id`);
  const episodes=new Map(Array.from(seen).map(row=>[row.userId,row.episodes]));
  return all.map(({userId:friend,username,avatar,rating,watched,progress,how})=>({id:friend,username,avatar,rating,watched:watched||how.includes('consumed')&&!episodes.has(friend),episodes:episodes.get(friend)??0,started:progress>0||how.includes('progress'),saved:how.includes('watchlist')}))
   .toSorted((a,b)=>Number(b.watched)-Number(a.watched)||b.episodes-a.episodes||Number(b.started)-Number(a.started)||a.username.localeCompare(b.username));
 });
}
async function readWorkSocial(userId:string,ids:string[],most=3) {
 v.parse(v.pipe(v.array(uuid),v.maxLength(60)),ids);if(!ids.length||!(await getFeatureConfig(userId)).features.social)return {};
 const list=sql.join(ids.map(id=>sql`${id}::uuid`),sql`,`);
 const rows=await getDb().execute<{workId:string;userId:string;username:string;avatar:string|null;rating:number|null;watched:boolean;progress:number;how:string[];total:number}>(sql`
 with recursive roots as (select id from works where id in (${list})),
 -- An episode has nothing in it, so it is never opened: a show with thousands of them would ask as many times.
 descendants(root,id,opens) as (
   select id,id,true from roots
   union select d.root,child.id,child.opens from descendants d cross join lateral (
     select child_id as id,true as opens from media_relationships where parent_id=d.id and kind='contains'
     union all select media_id,false from show_episodes where show_id=d.id
     union all select media_id,false from episodes where season_id=d.id
     union all select media_id,true from show_seasons where show_id=d.id
   ) child where d.opens
 ), ancestors(root,id) as (
   select id,id from roots
   union select a.root,parent.id from ancestors a cross join lateral (
     select parent_id as id from media_relationships where child_id=a.id and kind='contains'
     union all select show_id from episodes where media_id=a.id
     union all select season_id from episodes where media_id=a.id and season_id is not null
     union all select show_id from seasons where media_id=a.id
   ) parent
 ), named as materialized (
 -- One lookup per title: a plain join reads every title on the server, because the number of descendants is unknown in advance.
 select d.root,d.id,w.category from descendants d cross join lateral (select category from works where id=d.id offset 0) w
 ), friend as materialized (
 select id from (select case when user_a=${userId}::uuid then user_b else user_a end as id from friendships
  where state='accepted' and ${userId}::uuid in (user_a,user_b)) friends where coast_feature_enabled(id,'social')
 ), shared as materialized (
 -- Sharing depends on the friend, section and category alone, so ask it once per combination, not once per episode.
 select friend.id as user_id,section,category from friend cross join unnest(array['collection','favourites','activity','progress','ratings']) section
  cross join (select distinct category from named) categories
  where social_visible(friend.id,${userId}::uuid,section,category)
 ), reasons as (${relationshipReasonsOf(user=>sql`${user} in (select id from friend)`)}), visible_related as materialized (
 select named.root,r.user_id,named.category,array_agg(distinct r.relationship) as how
 from named join reasons r on r.id=named.id
 join shared on shared.user_id=r.user_id and shared.section=r.section and shared.category=named.category
 group by named.root,r.user_id,named.category
 ), visible_friends as (
 select distinct w.root as "workId",u.id as "userId",u.username,
 case when social_visible(u.id,${userId}::uuid,'details') then u.settings->'profile'->>'avatar' end as avatar,
 case when social_visible(u.id,${userId}::uuid,'ratings',w.category) then rating.value end as rating,
 case when w.category in ('book','comic') then social_visible(u.id,${userId}::uuid,'progress',w.category) and coalesce(rp.state='completed',false) when social_visible(u.id,${userId}::uuid,'activity',w.category) then coalesce(t.watched,false) else false end as watched,
 case when social_visible(u.id,${userId}::uuid,'progress',w.category) then case when w.category in ('book','comic') then coalesce(rp.page,0) else coalesce(t.position_seconds,0) end else 0 end as progress,w.how
 from visible_related w join users u on u.id=w.user_id
 left join ratings rating on rating.user_id=u.id and rating.media_id=w.root left join tracking_state t on t.user_id=u.id and t.media_id=w.root left join reading_progress rp on rp.user_id=u.id and rp.work_id=w.root
 ), ranked_friends as (
 select *,count(*) over(partition by "workId")::int as total,
 row_number() over(partition by "workId" order by username,"userId") as ordinal from visible_friends
 )
 select "workId","userId",username,avatar,rating,watched,progress,how,total
 from ranked_friends where ordinal<=${most} order by "workId",ordinal`);
 const reactions=await getDb().execute<{targetId:string;emoji:string;count:number}>(sql`select r.target_id as "targetId",r.emoji,count(*)::int as count from social_reactions r join works w on w.id=r.target_id where r.target_kind='work' and r.target_id in (${list}) and social_visible(r.user_id,${userId}::uuid,'reactions',w.category) group by r.target_id,r.emoji`);
 // Resolve only the three visible heads per work after privacy filtering.
 const socialFriends=Array.from(rows);
 const statuses=await statusesForUsers(userId,socialFriends.map(row=>row.userId));
 type WorkFriends={friends:(Omit<typeof socialFriends[number],'total'>&{status:import('./status').ActivityStatus})[];total:number};
 const byWork=new Map<string,WorkFriends>();
 for(const {total,...friend} of socialFriends){
  const entry:WorkFriends=byWork.get(friend.workId)??{friends:[],total};
  entry.friends.push({...friend,status:statuses[friend.userId]??'offline'});byWork.set(friend.workId,entry);
 }
 return Object.fromEntries(ids.map(id=>[id,{friends:byWork.get(id)?.friends??[],total:byWork.get(id)?.total??0,reactions:Array.from(reactions).filter(r=>r.targetId===id)}]));
}

/** Batch reads share the same visibility predicate as activity and media indicators. */
export async function reactionSummary(userId:string,targetKind:'work'|'activity',ids:string[]) {
 v.parse(v.pipe(v.array(uuid),v.maxLength(60)),ids);if(!ids.length||!(await getFeatureConfig(userId)).features.social)return {};
 const targets=sql.join(ids.map(id=>sql`${id}::uuid`),sql`,`);
 const rows=await getDb().execute<{targetId:string;emoji:string;count:number;mine:boolean}>(sql`
 select r.target_id as "targetId",r.emoji,count(*)::int as count,bool_or(r.user_id=${userId}) as mine
 from social_reactions r
 left join social_activity a on r.target_kind='activity' and a.id=r.target_id
 join works w on w.id=case when r.target_kind='work' then r.target_id else a.work_id end
 where coast_feature_enabled(r.user_id,'social') and coast_category_enabled(${userId}::uuid,w.category) and r.target_kind=${targetKind} and r.target_id in (${targets})
 and (r.target_kind='work' or social_visible(a.user_id,${userId}::uuid,a.section,w.category))
 and social_visible(r.user_id,${userId}::uuid,'reactions',w.category)
 group by r.target_id,r.emoji`);
 return Object.fromEntries(ids.map(id=>[id,Array.from(rows).filter(row=>row.targetId===id)]));
}

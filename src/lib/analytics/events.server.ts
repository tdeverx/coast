import { getSql } from '#lib/server/db/index.js';
import { analyticsSearchText } from './search-text.server';
import { mapObservationKeys } from './media-keys.server';
import { countAnalyticsIngress } from './health.server';
import type { AnalyticsObservation } from './observations';

type Actor = { userId:string; libraryOnly?:boolean; guestId?:never } | { userId:null; guestId:string; libraryOnly?:never };

/** Accept browser evidence once. Only Coast can bind a member, playback session or share. */
export async function recordObservations(actor:Actor, events:AnalyticsObservation[]) {
  const result=await getSql().begin(async tx=>{
    const [policy] = await tx`select (value->>'enabled')::boolean as enabled from system_settings where key='analytics' for share`;
    if (!policy?.enabled) return {accepted:0,verified:0,enabled:false};
    const sanitized=await mapObservationKeys(tx,actor.userId,events.map(event=>event.query ? {...event,query:analyticsSearchText(event.query)} : event));
    const [counts] = await tx`
      with browser as (
        select * from jsonb_to_recordset(${JSON.stringify(sanitized)}::text::jsonb) as b(
          id uuid,type text,"occurredAt" timestamptz,"sessionId" uuid,"workId" uuid,"mediaKey" text,
          "viewingId" uuid,"journeyId" uuid,"parentId" uuid,surface text,shelf text,position int,
          query text,"resultCount" int,"resultState" text,reason text,intervals jsonb,"durationSeconds" real,"readingPage" int,"readingFraction" real,"activeSeconds" real)
      ), verified as materialized (
        select b.*,w.id as work_id,coalesce(p.viewing_id,p.id,r.id) as logical_viewing,coalesce(r.edition,p.edition) as edition,
          least(b."durationSeconds",p.duration_seconds) as duration,p.created_at as prepared_at
        from browser b join analytics_periods period on period.ended_at is null
        left join works w on w.id=b."workId"
        left join lateral (
          select s.id,s.viewing_id,s.duration_seconds,s.created_at,s.edition from playback_sessions s
          where s.id=b."viewingId" and s.user_id=${actor.userId}::uuid and s.media_id=w.id and s.share_id is null limit 1
        ) p on true
        left join reading_sessions r on b.type='read_activity' and r.id=b."viewingId" and r.user_id=${actor.userId}::uuid and r.work_id=w.id and r.share_id is null
        where b."occurredAt" between greatest(now()-interval '24 hours',period.started_at) and now()+interval '30 seconds'
          and (b."workId" is null or w.id is not null)
          and (not ${!!actor.libraryOnly} or ((b."mediaKey" is null or w.id is not null) and (w.id is null or
            (coast_category_enabled(${actor.userId}::uuid,w.category) and coast_managed_work_visible(${actor.userId}::uuid,w.id)))))
          and (b."viewingId" is null or p.id is not null or r.id is not null)
          and (b.type<>'read_activity' or r.id is not null)
          and (b.type <> 'play_coverage' or (p.id is not null and p.duration_seconds>0))
          and (${actor.userId}::uuid is not null or b.type in ('impression','detail_open','select','search','search_result'))
      ), accepted as (
        insert into analytics_events(id,user_id,guest_id,kind,occurred_at,work_id,media_key,session_id,viewing_id,
          journey_id,parent_id,surface,shelf,position,query,result_count,result_state,reason,active_seconds,reading_page,reading_fraction,edition)
        select id,${actor.userId}::uuid,${actor.guestId??null}::uuid,type,least("occurredAt",now()),work_id,"mediaKey","sessionId",logical_viewing,
          "journeyId","parentId",surface,shelf,position,query,"resultCount","resultState",reason,round("activeSeconds")::int,"readingPage","readingFraction",edition
        from verified on conflict(id) do nothing returning id
      ), pieces as (
        select v.*,greatest(0,ceil((part->>0)::real)::int) as lo,
          floor(least(v.duration,(part->>1)::real))::int as hi
        from accepted a join verified v on v.id=a.id
        cross join lateral jsonb_array_elements(v.intervals) part
        where v.type='play_coverage'
      ), credible as (
        select parts.*,sum(hi-lo) over(partition by id) as reported_seconds from pieces parts where hi>lo
      ), merged as (
        insert into analytics_coverage(user_id,work_id,day,viewing_id,duration_seconds,intervals,edition)
        select ${actor.userId}::uuid,work_id,(least("occurredAt",now()) at time zone 'UTC')::date,logical_viewing,
          max(ceil(duration)::int),range_agg(int4range(lo,hi,'[)')),coalesce(edition,'') from credible
        where reported_seconds <= greatest(0,extract(epoch from (now()-prepared_at)))*4+5
        group by work_id,(least("occurredAt",now()) at time zone 'UTC')::date,logical_viewing,edition
        on conflict(user_id,work_id,day,viewing_id) do update set intervals=analytics_coverage.intervals+excluded.intervals,
          duration_seconds=greatest(analytics_coverage.duration_seconds,excluded.duration_seconds)
      )
      select count(*)::int as accepted,(select count(*)::int from verified) as verified from accepted`;
    // The settled result may arrive in the same batch as Enter, in a retry, or after daily projection.
    const resolutions=events.filter(event=>event.type==='search_result').map(event=>event.id);
    if (resolutions.length) await tx`with updates as (
      update analytics_events parent set result_count=child.result_count,result_state=child.result_state
      from analytics_events child where child.id=any(${tx.array(resolutions,'UUID')}::uuid[]) and child.kind='search_result'
        and child.user_id is not distinct from ${actor.userId}::uuid and child.guest_id is not distinct from ${actor.guestId??null}::uuid
        and child.parent_id=parent.id and child.session_id=parent.session_id and child.user_id is not distinct from parent.user_id
        and child.guest_id is not distinct from parent.guest_id and parent.kind='search' and parent.result_state='pending'
        and child.result_state in ('complete','partial') returning parent.*
    ) insert into analytics_daily(day,user_id,actor_key,subject_key,kind,surface,shelf,evidence,occurrences)
      select (occurred_at at time zone 'UTC')::date,user_id,coalesce(user_id::text,'public'),'',
        case when result_state='partial' then 'search_partial' when result_count=0 then 'search_zero' else 'search_matches' end,
        coalesce(surface,''),coalesce(shelf,''),'browser',count(*)::int from updates where processed_at is not null
      group by 1,2,3,5,6,7 on conflict(day,actor_key,subject_key,kind,surface,shelf,evidence) do update
        set occurrences=analytics_daily.occurrences+excluded.occurrences`;
    return {accepted:Number(counts.accepted),verified:Number(counts.verified),enabled:true};
  });
  if (result.enabled) countAnalyticsIngress(result.accepted,result.verified-result.accepted,events.length-result.verified);
  return {accepted:result.accepted,enabled:result.enabled};
}

export async function recordShareObservation(input:{
  shareId:string;viewerId:string;type:'share_open'|'share_start';id:string;occurredAt?:string|Date;
}) {
  // A viewer must already have been admitted by the share service. An owner preview and a
  // cookie-free VRChat resource delivery are not evidence of a guest actively consuming.
  await getSql()`with policy as materialized (select value from system_settings where key='analytics' for share)
    insert into analytics_events(id,owner_id,share_id,guest_id,kind,occurred_at,work_id,session_id,surface)
    select ${input.id}::uuid,s.owner_id,s.id,v.id,${input.type},now(),s.work_id,v.id,'share'
    from playback_shares s join share_viewers v on v.share_id=s.id join analytics_periods p on p.ended_at is null
    where s.id=${input.shareId}::uuid and v.id=${input.viewerId}::uuid and not v.host and s.target='website' and (select (value->>'enabled')::boolean from policy)
    on conflict(id) do nothing`;
}

// A returned VRChat segment proves delivery. Cookie-free clients do not identify a distinct viewer.
export async function recordShareDelivery(shareId:string,playbackId:string) {
  await getSql()`with policy as materialized (select value from system_settings where key='analytics' for share)
    insert into analytics_events(id,owner_id,share_id,kind,occurred_at,work_id,surface)
    select p.id,s.owner_id,s.id,'share_delivery',now(),s.work_id,'share'
    from playback_shares s join playback_sessions p on p.share_id=s.id and p.media_id=s.work_id
    join analytics_periods period on period.ended_at is null
    where s.id=${shareId}::uuid and p.id=${playbackId}::uuid and s.target='vrchat' and (select (value->>'enabled')::boolean from policy)
    on conflict(id) do nothing`;
}

import type { TransactionSQL } from 'bun';

// Operationally pruned sessions lose their original timestamps and identifiers at the raw-data
// horizon. Keep their measured daily contributions and only the qualification of affected cohorts.
export async function archiveExpiredSessions(tx:TransactionSQL, retentionDays:number) {
  await tx`with expired as materialized (
    select f.* from analytics_facts f where f.kind in ('read','video')
    and f.occurred_at<now()-make_interval(days=>${retentionDays}::int)
    and case when f.kind='read' then not exists(select 1 from reading_sessions s where s.id=f.source_id)
      else not exists(select 1 from playback_sessions p where p.viewing_id=f.source_id or (p.viewing_id is null and p.id=f.source_id)) end
    order by f.occurred_at limit 1000 for update of f skip locked
  ), targets as materialized (
    select f.*,parents.title from expired f cross join lateral (
      select f.work_id as title union select e.show_id from episodes e where e.media_id=f.work_id
      union select e.season_id from episodes e where e.media_id=f.work_id
      union select r.parent_id from media_relationships r where r.child_id=f.work_id and r.kind='contains'
    ) parents where parents.title is not null and (f.kind='read' or f.seconds>=120)
  ), discoveries as (
    update analytics_openings o set archived_observed=true from targets t
    where not o.archived_observed and o.user_id=t.user_id and o.work_id=t.title
      and t.occurred_at>=o.opened_at and t.occurred_at<o.opened_at+interval '7 days'
  ), request_plays as (
    select t.user_id,t.work_id,t.occurred_at,r.id as request_id,r.user_id as requester,win.days
    from targets t join media_requests r on r.media_id=t.title
    cross join lateral(select h.observed_at,h.initial from analytics_request_history h
      where h.request_id=r.id and (h.user_id,h.media_id,h.is_4k)=(r.user_id,r.media_id,r.is_4k) and h.seasons @> r.seasons and h.seasons <@ r.seasons and h.is_playable order by h.observed_at,h.id limit 1) ready
    cross join lateral(select h.is_playable,h.playable_episode_ids from analytics_request_history h
      where h.request_id=r.id and (h.user_id,h.media_id,h.is_4k)=(r.user_id,r.media_id,r.is_4k) and h.seasons @> r.seasons and h.seasons <@ r.seasons and h.observed_at<=t.occurred_at order by h.observed_at desc,h.id desc limit 1) state
    cross join (values(7),(30)) win(days)
    where t.kind='video' and not ready.initial and state.is_playable
      and t.occurred_at>=ready.observed_at and t.occurred_at<ready.observed_at+make_interval(days=>win.days)
      and (t.work_id=r.media_id or t.work_id=any(state.playable_episode_ids))
  ), daily as (
    select (occurred_at at time zone 'UTC')::date as day,user_id,work_id,work_id::text as subject,
      case when kind='read' then 'reading_session' when seconds>=120 then 'qualified_video' else 'short_video' end as kind,
      '' as shelf,null::uuid as request_id,null::uuid as owner_id,count(*)::int as n, coalesce(sum(seconds),0)::int as seconds from expired group by 1,2,3,4,5
    union all
    select (occurred_at at time zone 'UTC')::date,user_id,work_id,request_id::text,'request_play_'||days,
      work_id::text,request_id,requester,count(*)::int,0 from request_plays group by 1,2,3,4,5,6,7,8
  ), compacted as (
    insert into analytics_daily(day,user_id,work_id,actor_key,subject_key,kind,surface,shelf,evidence,occurrences,active_seconds,request_id,owner_id)
    select day,user_id,work_id,user_id::text,subject,kind,'',shelf,'operational',n,seconds,request_id,owner_id from daily
    on conflict(day,actor_key,subject_key,kind,surface,shelf,evidence) do update set
      occurrences=analytics_daily.occurrences+excluded.occurrences,active_seconds=analytics_daily.active_seconds+excluded.active_seconds
  ) delete from analytics_facts f using expired e where (f.kind,f.source_id)=(e.kind,e.source_id)`;
}

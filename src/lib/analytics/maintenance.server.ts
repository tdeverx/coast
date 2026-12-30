import type { TransactionSQL } from 'bun';
import { getSql } from '#lib/server/db/index.js';
import { ingressSnapshot, acknowledgeIngress } from './health.server';
import { reconcileAnalyticsFacts } from './facts.server';
import { archiveExpiredSessions } from './retention.server';
import { attachMediaKeys } from './media-keys.server';

async function projectObservations(tx:TransactionSQL) {
  const pending=await tx<{user_id:string|null;media_key:string}[]>`select distinct user_id,media_key from (
    select user_id,media_key,work_id from analytics_events where processed_at is null order by received_at,id limit 5000
  ) batch where work_id is null and media_key is not null`;
  if(pending.length)await attachMediaKeys(tx,pending,true);
  return tx`
    with picked as materialized (
      select * from analytics_events where processed_at is null order by received_at,id limit 5000 for update skip locked
    ), openings as (
      insert into analytics_openings (user_id,work_id,day,period_id,opened_at)
      select e.user_id,e.work_id,(e.occurred_at at time zone 'UTC')::date,p.id,min(e.occurred_at)
      from picked e join analytics_periods p on e.occurred_at>=p.started_at and (p.ended_at is null or e.occurred_at<p.ended_at)
      where e.kind='detail_open' and e.user_id is not null and e.work_id is not null
      group by e.user_id,e.work_id,(e.occurred_at at time zone 'UTC')::date,p.id
      on conflict(day,user_id,work_id,period_id) do update set opened_at=least(analytics_openings.opened_at,excluded.opened_at)
    ), rows_to_count as (
      select p.*,p.kind as metric from picked p where p.kind not in ('search_result','play_coverage')
      union all select p.*,case when p.result_state='partial' then 'search_partial'
        when p.result_count=0 then 'search_zero' else 'search_matches' end
      from picked p where p.kind='search' and p.result_state in ('partial','complete')
      union all select p.*,'exit_'||p.reason from picked p
      where p.kind='play_exit' and p.reason in ('before_frame','under_minimum')
    ), contributions as (
      select (occurred_at at time zone 'UTC')::date as day,user_id,owner_id,share_id,work_id,
        case when user_id is not null then user_id::text when kind='share_delivery' then 'delivery:'||share_id::text
          when share_id is not null then 'link:'||md5(share_id::text||':'||guest_id::text) else 'public' end as actor_key,
        coalesce(work_id::text,media_key,'') as subject_key,metric as kind,coalesce(surface,'') as surface,
        coalesce(shelf,'') as shelf,case when kind='share_delivery' then 'estimated' when share_id is not null then 'share' else 'browser' end as evidence,
        count(*)::int as occurrences,coalesce(sum(active_seconds),0)::int as active_seconds
      from rows_to_count group by 1,2,3,4,5,6,7,8,9,10,11
    ), merged as (
      insert into analytics_daily(day,user_id,owner_id,share_id,work_id,actor_key,subject_key,kind,surface,shelf,evidence,occurrences,active_seconds)
      select * from contributions
      on conflict(day,actor_key,subject_key,kind,surface,shelf,evidence) do update set
        occurrences=analytics_daily.occurrences+excluded.occurrences,active_seconds=analytics_daily.active_seconds+excluded.active_seconds
    ) update analytics_events e set processed_at=now() from picked where e.id=picked.id`;
}

// Runs through Coast's existing minute maintenance pass, including while normal providers are paused.
// Says how much is still to count.
export async function maintainAnalytics(): Promise<number> {
  const snapshot=ingressSnapshot();
  const processed=await getSql().begin(async tx=>{
    const [lock]=await tx`select pg_try_advisory_xact_lock(hashtextextended('coast:analytics-maintenance',0)) as acquired`;
    if (!lock.acquired) return;
    const [policy]=await tx`select value,exists(select 1 from analytics_periods) as configured from system_settings where key='analytics' for share`;
    if (!policy?.configured) return;
    // Drain already accepted data when paused; optional data capture has stopped at the write boundary.
    await projectObservations(tx);
    await reconcileAnalyticsFacts(tx, policy.value.enabled);
    if (policy.value.enabled) {
      // New releases and revoked access may change a request without changing the Seerr row.
      const [position]=await tx`select value #>> '{}' as id from system_settings where key='analyticsRequestCursor'`;
      const batch=await tx`select r.id,coast_observe_request(r) from media_requests r
        where r.state in ('available','processing') and r.id>coalesce(${position?.id??null}::uuid,'00000000-0000-0000-0000-000000000000'::uuid)
        order by r.id limit 300 for share of r skip locked`;
      const cursor=batch.length===300?batch.at(-1)!.id:null;
      if (cursor!==null || position?.id) await tx`insert into system_settings(key,value) values('analyticsRequestCursor',coalesce(to_jsonb(${cursor}::text),'null'::jsonb))
        on conflict(key) do update set value=excluded.value,updated_at=now()`;
    }
    await archiveExpiredSessions(tx, policy.value.retentionDays);
    const [purge]=await tx`with removed as (delete from analytics_events where id in (
      select id from analytics_events where processed_at is not null and occurred_at<now()-make_interval(days=>${policy.value.retentionDays}::int)
      order by occurred_at limit 10000 for update skip locked) returning 1)
      select count(*)::int as total from removed`;
    // Older coverage keeps only compact per-day contributions; no expired session identifiers.
    await tx`with expired as (
        delete from analytics_coverage where (user_id,work_id,day,viewing_id) in (
          select user_id,work_id,day,viewing_id from analytics_coverage
          where day<(now() at time zone 'UTC')::date-${policy.value.retentionDays}::int
            and viewing_id<>md5('archived:'||duration_seconds||':'||edition)::uuid order by day limit 2000
        ) returning *
      ) insert into analytics_coverage(user_id,work_id,day,viewing_id,duration_seconds,intervals,edition)
        select user_id,work_id,day,md5('archived:'||duration_seconds||':'||edition)::uuid,duration_seconds,range_agg(intervals),edition
        from expired group by user_id,work_id,day,duration_seconds,edition
        on conflict(user_id,work_id,day,viewing_id) do update set intervals=analytics_coverage.intervals+excluded.intervals,
          duration_seconds=greatest(analytics_coverage.duration_seconds,excluded.duration_seconds)`;
    const [backlog]=await tx`select count(*)::int as pending,
      coalesce(extract(epoch from (now()-min(received_at)))::int,0) as "oldestSeconds"
      from (select received_at from analytics_events where processed_at is null order by received_at limit 50001) e`;
    await tx`insert into system_settings(key,value) values('analyticsHealth',
      ${{...snapshot,pending:backlog.pending,oldestSeconds:backlog.oldestSeconds,purged:purge.total}}::jsonb)
      on conflict(key) do update set value=excluded.value,updated_at=now()`;
    return {left:Number(backlog.pending)};
  });
  if (processed) acknowledgeIngress(snapshot);
  return processed?.left ?? 0;
}

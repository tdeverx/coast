import type { TransactionSQL } from 'bun';

// Values already held by Coast can seed the first report. Browser journeys always start at opt-in.
export async function reconcileAnalyticsFacts(tx: TransactionSQL, enabled = true) {
  const [start] = await tx`select id from analytics_periods where ended_at is null
    and id::text is distinct from (select value #>> '{}' from system_settings where key='analyticsFactsPeriod')`;
  if (start) {
    await tx`insert into analytics_fact_queue(user_id,work_id)
      select user_id,media_id from tracking_events where action in ('watch','unwatch','watchlist')
      union select user_id,media_id from playback_sessions where share_id is null
      union select user_id,track_id from music_listens
      union select user_id,work_id from reading_history
      union select user_id,work_id from reading_sessions where share_id is null
      union select user_id,game_id from game_playthroughs
      union select user_id,work_id from analytics_facts
      order by 1,2 on conflict do nothing`;
    await tx`insert into system_settings(key,value) values('analyticsFactsPeriod',to_jsonb(${start.id}::text))
      on conflict(key) do update set value=excluded.value,updated_at=now()`;
  }
  const keys = await tx<{user_id:string;work_id:string}[]>`delete from analytics_fact_queue where (user_id,work_id) in
    (select user_id,work_id from analytics_fact_queue order by queued_at,user_id,work_id limit 2048 for update skip locked)
    returning user_id,work_id`;
  if (!keys.length) return;
  const actors = keys.map(k => String(k.user_id)), works = keys.map(k => String(k.work_id));
  // Re-read the complete history of each changed title before evaluating a date range. This matches recordedWatches.
  await tx`with keys(u,w) as (select * from unnest(${tx.array(actors, 'UUID')}::uuid[],${tx.array(works, 'UUID')}::uuid[])),
    history as (select e.*,(e.source='trakt' and coalesce(e.source_event_id like '%:history:%',false)) as trakt_play,
      lag(action) over win prior, count(*) filter(where action='watch') over
      (partition by e.user_id,e.media_id order by e.occurred_at,e.created_at,e.id rows between unbounded preceding and 1 preceding) prior_watches
      from keys k join tracking_events e on e.user_id=k.u and e.media_id=k.w
      join media m on m.id=e.media_id and m.kind in ('movie','episode') where e.applied and e.action in ('watch','unwatch')
      window win as (partition by e.user_id,e.media_id order by e.occurred_at,e.created_at,e.id)),
    facts(kind,source_id,user_id,work_id,occurred_at,date_known,provenance,observed,seconds,repeated) as (
      select 'watch',id,user_id,media_id,occurred_at,occurred_at_known,source,source in ('playback','mix'),null::int,(rewatch and not trakt_play) or prior_watches>0
      from history where action='watch' and (trakt_play or rewatch or prior is distinct from 'watch')
      union all select 'save',e.id,e.user_id,e.media_id,e.occurred_at,e.occurred_at_known,e.source,false,null,false from keys k
      join tracking_events e on (e.user_id,e.media_id)=(k.u,k.w) where e.action='watchlist' and e.applied and coalesce(e.value,true)
      union all select 'video',coalesce(p.viewing_id,p.id),p.user_id,p.media_id,min(p.created_at),true,'playback',true,
      floor(max(p.played_seconds))::int,false from keys k join playback_sessions p on (p.user_id,p.media_id)=(k.u,k.w)
      where p.share_id is null and p.media_type='video' and p.played_seconds>0 group by 2,3,4
      union all select 'listen',l.id,l.user_id,l.track_id,l.occurred_at,l.occurred_at_known,l.source,l.source='playback',null,false
      from keys k join music_listens l on (l.user_id,l.track_id)=(k.u,k.w)
      union all select 'game',s.id,g.user_id,g.game_id,s.played_at,true,'logged',false,s.minutes_played*60,false from keys k
      join game_playthroughs g on (g.user_id,g.game_id)=(k.u,k.w) join game_sessions s on s.playthrough_id=g.id
      union all select 'game_complete',g.id,g.user_id,g.game_id,g.completed_at,true,'logged',false,null,g.repeat from keys k
      join game_playthroughs g on (g.user_id,g.game_id)=(k.u,k.w) where g.completed_at is not null
      union all select 'read',s.id,s.user_id,s.work_id,s.position_updated_at,true,'reader',true,null,false from keys k
      join reading_sessions s on (s.user_id,s.work_id)=(k.u,k.w) where s.share_id is null and s.position_updated_at is not null
      union all select 'book_complete',h.id,h.user_id,h.work_id,h.occurred_at,true,'logged',false,null,false from keys k
      join reading_history h on (h.user_id,h.work_id)=(k.u,k.w) where h.state='completed'), updated as (
    insert into analytics_facts select x.* from facts x where ${enabled} or (x.kind not in ('video','read')
      and exists(select 1 from analytics_facts old where old.kind=x.kind and old.source_id=x.source_id))
    on conflict(kind,source_id) do update set occurred_at=case when excluded.kind in ('video','read')
        then least(analytics_facts.occurred_at,excluded.occurred_at) else excluded.occurred_at end,
      date_known=excluded.date_known,provenance=excluded.provenance,observed=excluded.observed,repeated=excluded.repeated,
      seconds=case when excluded.kind='video' then greatest(analytics_facts.seconds,excluded.seconds) else excluded.seconds end,
      user_id=excluded.user_id,work_id=excluded.work_id
    where analytics_facts is distinct from excluded)
    delete from analytics_facts old using keys k where old.user_id=k.u and old.work_id=k.w and old.kind not in ('video','read')
      and not exists(select 1 from facts x where (x.kind,x.source_id)=(old.kind,old.source_id))`;
}

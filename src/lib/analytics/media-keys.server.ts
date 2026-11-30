import type { TransactionSQL } from 'bun';

type Lookup = { user_id:string|null; media_key:string };
type Match = Lookup & { work_id:string };
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const identity = (key:Lookup) => (key.user_id??'public')+'|'+key.media_key;

// Reading and IGDB IDs are provider catalogue IDs. Jellyfin IDs only identify a work on
// the instance behind the visitor's own current connection.
async function resolveKeys(tx:TransactionSQL, entries:Lookup[]) {
  const lookups=[];
  for(const row of new Map(entries.map(key=>[identity(key),key])).values()){
    const [provider,first,second]=row.media_key.split(':');
    if(provider==='openlibrary' && /^OL[1-9]\d{0,19}W$/i.test(first))lookups.push({...row,provider,external_id:first.toUpperCase()});
    else if(provider==='comic-vine' && /^4000-[1-9]\d{0,14}$/.test(first))lookups.push({...row,provider,external_id:first});
    else if(row.user_id && uuid.test(first) && (provider==='igdb' && /^[1-9]\d*$/.test(second)
      || provider==='music' && /^[a-f0-9]{32}$/i.test(second?.replaceAll('-','')??''))){
      lookups.push({...row,provider,scope:first,external_id:provider==='music'?second.replaceAll('-','').toLowerCase():second});
    }
  }
  if(!lookups.length)return [];
  return await tx<Match[]>`with keys as materialized (
    select * from jsonb_to_recordset(${JSON.stringify(lookups)}::text::jsonb)
      as k(user_id uuid,media_key text,provider text,scope uuid,external_id text)
  ), candidates as (
    select k.user_id,k.media_key,i.work_id from keys k join work_identifiers i on i.provider=k.provider
      and i.external_id=k.external_id join reading_works w on w.id=i.work_id and w.kind=i.kind
      where k.provider in ('openlibrary','comic-vine') and i.kind in ('book','comic')
    union all select k.user_id,k.media_key,g.game_id from keys k join provider_instances s on s.id=k.scope
      and s.provider='igdb' and s.enabled and s.credentials is not null join game_external_ids g
      on g.provider='igdb' and g.external_id=k.external_id where k.provider='igdb' and coast_category_enabled(k.user_id,'game')
    union all select k.user_id,k.media_key,m.id from keys k join provider_connections c on c.id=k.scope
      and c.user_id=k.user_id and c.status='connected' join provider_instances s on s.id=c.instance_id and s.provider='jellyfin' and s.enabled
      cross join lateral (
        select p.media_id from provider_items p where p.instance_id=s.id and replace(lower(p.external_id),'-','')=k.external_id
        union select e.work_id from work_editions e where e.instance_id=s.id and replace(lower(e.external_id),'-','')=k.external_id
        union select a.work_id from music_artists a where a.instance_id=s.id and replace(lower(a.external_id),'-','')=k.external_id
      ) sources join music_works m on m.id=sources.media_id where k.provider='music' and coast_category_enabled(k.user_id,'music')
  ), unique_match as (
    select user_id,media_key,min(work_id::text)::uuid work_id from candidates group by user_id,media_key having count(distinct work_id)=1
  ) select m.* from unique_match m join works w on w.id=m.work_id left join users u on u.id=m.user_id
    where u.access_defaults->>'libraryOnly' is distinct from 'true' or
      (coast_category_enabled(u.id,w.category) and coast_managed_work_visible(u.id,m.work_id))`;
}

// A repeated provider identity may now have a verified work. Repair a bounded set of retained
// observations; move their touched daily buckets atomically, without re-counting their events.
export async function attachMediaKeys(tx:TransactionSQL, entries:Lookup[], pendingOnly = false) {
  const matches=await resolveKeys(tx,entries);
  if(matches.length){
    await tx`with keys as materialized (
      select * from jsonb_to_recordset(${JSON.stringify(matches)}::text::jsonb) as k(user_id uuid,media_key text,work_id uuid)
    ), picked as (
      select k.work_id,b.id from (select id,media_key,user_id,work_id from analytics_events where ${pendingOnly}
        and processed_at is null order by received_at,id limit 5000) b join keys k
        on b.media_key=k.media_key and b.user_id is not distinct from k.user_id where b.work_id is null
      union all
      select k.work_id,e.id from keys k cross join lateral (
        select e.id,e.user_id,e.media_key from (
          (select id,media_key,occurred_at from analytics_events where k.user_id is not null and user_id=k.user_id
            and work_id is null order by occurred_at desc limit 256)
          union all
          (select id,media_key,occurred_at from analytics_events where k.user_id is null and user_id is null
            and work_id is null order by occurred_at desc limit 256)
        ) recent join analytics_events e on e.id=recent.id
        where recent.media_key=k.media_key and recent.occurred_at>=now()-make_interval(days=>(select (value->>'retentionDays')::int
          from system_settings where key='analytics')) and e.work_id is null
        order by recent.occurred_at desc,e.id limit 128 for update of e skip locked
      ) e where not ${pendingOnly}
    ), attached as (
      update analytics_events e set work_id=p.work_id from picked p where e.id=p.id returning e.*
    ), opened as (
      insert into analytics_openings(day,user_id,work_id,period_id,opened_at)
      select (e.occurred_at at time zone 'UTC')::date,e.user_id,e.work_id,p.id,min(e.occurred_at)
      from attached e join analytics_periods p on e.occurred_at>=p.started_at and (p.ended_at is null or e.occurred_at<p.ended_at)
      where e.processed_at is not null and e.kind='detail_open' and e.user_id is not null group by 1,2,3,4
      on conflict(day,user_id,work_id,period_id) do update set opened_at=least(analytics_openings.opened_at,excluded.opened_at)
    ), days as (
      select distinct (occurred_at at time zone 'UTC')::date as day,coalesce(user_id::text,'public') actor,media_key,work_id
      from attached where processed_at is not null
    ), moved as (
      delete from analytics_daily d using days k where d.day=k.day and d.actor_key=k.actor and d.subject_key=k.media_key
        and d.work_id is null and d.evidence='browser' and d.share_id is null
      returning d.day,d.user_id,k.work_id,d.actor_key,d.kind,d.surface,d.shelf,d.evidence,d.occurrences,d.active_seconds
    ) insert into analytics_daily(day,user_id,work_id,actor_key,subject_key,kind,surface,shelf,evidence,occurrences,active_seconds)
      select day,user_id,work_id,actor_key,work_id::text,kind,surface,shelf,evidence,sum(occurrences)::int,sum(active_seconds)::int from moved
      group by 1,2,3,4,6,7,8,9 on conflict(day,actor_key,subject_key,kind,surface,shelf,evidence) do update set
      occurrences=analytics_daily.occurrences+excluded.occurrences,active_seconds=analytics_daily.active_seconds+excluded.active_seconds`;
  }
  return new Map(matches.map(m=>[identity(m),m.work_id]));
}

export async function mapObservationKeys<T extends {mediaKey?:string;workId?:string}>(tx:TransactionSQL,userId:string|null,events:T[]){
  const keys=events.flatMap(e=>e.mediaKey?[{user_id:userId,media_key:e.mediaKey}]:[]);
  if(!keys.length)return events;
  const resolved=await attachMediaKeys(tx,keys);
  return events.map(e=>e.mediaKey?{...e,workId:resolved.get(identity({user_id:userId,media_key:e.mediaKey}))}:e);
}

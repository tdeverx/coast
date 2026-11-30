import { sql } from 'drizzle-orm';
import { actorWhere, discoveryPlayEvidence, emptyReport, mediumWhere, pageItems, pageSize, periodWhere, rows, titleItem, type Context } from './report-context.server';
import type { AnalyticsItem } from './reports';

const journeyLabels: Record<string,string> = {
  search:'Submitted search', search_result:'Search results', select:'Selected', detail_open:'Opened details',
  save:'Saved',request_submit:'Submitted request',play_attempt:'Tried playback',play_first_frame:'First frame',
  play_failure:'Playback failed',play_exit:'Left player',
};

async function searchJourney(c:Context,id:string) {
  const r=emptyReport(c,'Search journey');
  if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))return r;
  // Each edge must be present in retained detail. A reformulation starts its own journey.
  const items=await rows<{id:string;kind:string;work_id:string|null;query:string|null;occurred_at:string;reason:string|null;result_state:string|null;result_count:number|null;depth:number}>(sql`
    with recursive passage as (
      select e.id,e.user_id,e.session_id,e.kind,e.work_id,e.query,e.occurred_at,e.reason,e.result_state,e.result_count,0 depth
      from analytics_retained_events e where e.id=${id}::uuid and e.kind='search' and e.user_id is not null
        and ${actorWhere(c,sql`e.user_id`)} and ${periodWhere(c,sql`e.occurred_at`)}
        and (${!c.work&&c.medium==='all'} or exists(select 1 from analytics_retained_events s join works w on w.id=s.work_id
          where s.parent_id=e.id and s.user_id=e.user_id and s.session_id=e.session_id and s.occurred_at>=e.occurred_at and s.occurred_at<${c.end}::timestamptz
            and s.kind in ('select','save','request_submit') and ${c.work?sql`s.work_id=${c.work}::uuid`:sql`true`} and ${mediumWhere(c,sql`w.category`)}))
      union all select s.id,s.user_id,s.session_id,s.kind,s.work_id,s.query,s.occurred_at,s.reason,s.result_state,s.result_count,p.depth+1
      from passage p join analytics_retained_events s on s.parent_id=p.id and s.user_id=p.user_id and s.session_id=p.session_id
        and s.occurred_at>=p.occurred_at and s.occurred_at<${c.end}::timestamptz
      left join works w on w.id=s.work_id
      where (p.depth=0 and (s.kind in ('search','search_result') or (s.kind in ('select','save','request_submit')
        and ${c.work?sql`s.work_id=${c.work}::uuid`:sql`true`} and ${mediumWhere(c,sql`w.category`)}))
        or p.kind='select' and s.kind in ('detail_open','save','request_submit','play_attempt')
        or p.kind='detail_open' and s.kind in ('save','request_submit','play_attempt')
        or p.kind='play_attempt' and s.kind in ('play_first_frame','play_failure','play_exit')))
    select * from passage order by occurred_at,depth,id limit ${pageSize+1} offset ${c.offset}`);
  r.groups=[{title:'Observed steps',items:pageItems(r,items.map(e=>{
    const date=new Date(e.occurred_at).toISOString(),clock=date.slice(11,19)+' UTC';
    if(e.kind==='search')return {label:e.depth?'Reformulated search':'Submitted search',value:e.query??'Unknown',date,detail:clock,
      target:e.depth && !c.work && c.medium==='all'?{report:'discovery' as const,group:'journey-'+e.id}:undefined};
    if(e.work_id)return {...titleItem(e.work_id,'',journeyLabels[e.kind]??e.kind,[clock,e.reason].filter(Boolean).join(' · ')),date};
    return {label:journeyLabels[e.kind]??e.kind,value:e.result_state==='complete' && e.result_count!=null?e.result_count+' results':e.result_state??'',detail:clock,date};
  }))}];
  return r;
}

export async function discoveryReport(c:Context) {
  if(c.group.startsWith('journey-'))return searchJourney(c,c.group.slice(8));
  const r=emptyReport(c,'Discovery');
  const day=sql`d.day::timestamp at time zone 'UTC'`;
  const work=(column:ReturnType<typeof sql>)=>c.work?sql`${column}=${c.work}::uuid`:sql`true`;
  const specificSearch=c.work!==null || c.medium!=='all';
  const played=discoveryPlayEvidence(c);
  const [exposure,interest,searches,chains]=await Promise.all([
    rows<{kind:string;surface:string;shelf:string;n:number}>(sql`select d.kind,d.surface,d.shelf,sum(d.occurrences)::int n from analytics_daily d
      left join works w on w.id=d.work_id where ${actorWhere(c,sql`d.user_id`)} and d.user_id is not null and ${periodWhere(c,day)}
      and ${work(sql`d.work_id`)} and ${mediumWhere(c,sql`w.category`)}
      and d.kind in ('impression','detail_open','select','save','request_submit','search','search_zero','search_partial','search_matches')
      group by d.kind,d.surface,d.shelf order by n desc`),
    rows<{work_id:string;n:number;played:number;pending:number}>(sql`with first_open as (
      select distinct on(d.user_id,d.work_id) d.* from analytics_discovery_outcomes d join works w on w.id=d.work_id
      where ${work(sql`d.work_id`)} and ${actorWhere(c,sql`d.user_id`)} and ${periodWhere(c,sql`d.opened_at`)} and ${mediumWhere(c,sql`w.category`)}
      order by d.user_id,d.work_id,d.opened_at)
      select work_id,count(*) filter(where mature)::int n,count(*) filter(where mature and ${played})::int played,
        count(*) filter(where not mature)::int pending from first_open group by work_id order by
        count(*) filter(where mature and not ${played}) desc,n desc,work_id limit ${pageSize+1} offset ${c.offset}`),
    rows<{query:string;anchor:string;actor:string;n:number;zero:number;selected:number;refined:number}>(sql`with queries as (
      select e.query,e.id,e.user_id,e.result_state,e.result_count,children.selected,children.refined,
        row_number() over(partition by e.query order by e.occurred_at desc,e.id) recent
      from analytics_retained_events e left join lateral(
        select count(*) filter(where s.kind<>'search')::int linked,bool_or(s.kind='select') selected,
          bool_or(s.kind='search' and lower(s.query)<>lower(e.query)) refined
        from analytics_retained_events s left join works w on w.id=s.work_id where s.parent_id=e.id
          and s.user_id=e.user_id and s.session_id=e.session_id and s.occurred_at>=e.occurred_at and s.occurred_at<${c.end}::timestamptz
          and (s.kind='search' or (s.kind in ('select','save','request_submit') and ${work(sql`s.work_id`)} and ${mediumWhere(c,sql`w.category`)}))) children on true
      where e.kind='search' and e.user_id is not null and ${actorWhere(c,sql`e.user_id`)} and ${periodWhere(c,sql`e.occurred_at`)}
        and (${!specificSearch} or children.linked>0))
      select query,min(id::text) filter(where recent=1) anchor,min(user_id::text) filter(where recent=1) actor,count(*)::int n,count(*) filter(where result_state='complete' and result_count=0)::int zero,
        count(*) filter(where selected)::int selected,count(*) filter(where refined)::int refined from queries
      group by query order by n desc,query limit ${pageSize+1} offset ${c.offset}`),
    rows<{surface:string;position:number|null;n:number;played:number;saved:number;requested:number}>(sql`
      with selections as materialized (
        select e.id,e.user_id,e.session_id,e.occurred_at,e.surface,e.position from analytics_retained_events e
        left join works w on e.work_id=w.id where e.kind='select' and e.user_id is not null
        and ${actorWhere(c,sql`e.user_id`)} and ${periodWhere(c,sql`e.occurred_at`)} and ${work(sql`e.work_id`)} and ${mediumWhere(c,sql`w.category`)}),
      origins as (
        select id,id parent_id,user_id,session_id,occurred_at,surface,position from selections
        union all select e.id,d.id,e.user_id,e.session_id,d.occurred_at,e.surface,e.position from selections e join analytics_retained_events d
          on d.parent_id=e.id and d.kind='detail_open' and d.user_id=e.user_id and d.session_id=e.session_id
          and d.occurred_at>=e.occurred_at and d.occurred_at<${c.end}::timestamptz),
      outcomes as (
        select o.id,o.surface,o.position,bool_or(a.kind='save') saved,bool_or(a.kind='request_submit') requested,bool_or(frame.id is not null) played
        from origins o left join analytics_retained_events a on a.parent_id=o.parent_id and a.kind in ('save','request_submit','play_attempt')
          and a.user_id=o.user_id and a.session_id=o.session_id and a.occurred_at>=o.occurred_at and a.occurred_at<${c.end}::timestamptz
        left join analytics_retained_events frame on a.kind='play_attempt' and frame.parent_id=a.id and frame.kind='play_first_frame'
          and frame.user_id=a.user_id and frame.session_id=a.session_id and frame.occurred_at>=a.occurred_at and frame.occurred_at<${c.end}::timestamptz
        group by o.id,o.surface,o.position)
      select surface,position,count(*)::int n,count(*) filter(where played)::int played,
        count(*) filter(where saved)::int saved,count(*) filter(where requested)::int requested
      from outcomes group by 1,2 order by n desc,1,2 limit 12`)
  ]);
  const count=(k:string)=>exposure.filter(x=>x.kind===k).reduce((n,x)=>n+x.n,0);
  r.metrics=[{label:'Visible impressions',value:String(count('impression'))},{label:'Detail openings',value:String(count('detail_open'))},
    {label:'Confirmed saves',value:String(count('save'))},{label:'Submitted requests',value:String(count('request_submit'))}];
  if(!specificSearch)r.metrics.push({label:'Submitted searches',value:String(count('search'))},
    {label:'Zero-result searches',value:String(count('search_zero'))},{label:'Partial search results',value:String(count('search_partial'))});
  r.groups.push({title:'Opened without a play within seven days',items:pageItems(r,interest.map(x=>titleItem(x.work_id,'',x.n?(x.n-x.played)+' of '+x.n+(x.n===1?' profile':' profiles'):'Follow-up incomplete',
    x.pending+' openings outside a completed window')))},
    {title:'Visible placements',items:exposure.filter(x=>x.kind==='impression').slice(0,24).map(x=>({label:x.shelf||x.surface,value:x.n+' impressions',detail:x.surface}))},
    {title:'Selection outcomes',items:chains.map(x=>({label:x.surface??'Direct',value:x.played+' of '+x.n+' selections reached a first frame',
      detail:[x.position==null?null:'Position '+x.position,x.saved+' led to saves',x.requested+' led to requests'].filter(Boolean).join(' · ')}))},
    {title:specificSearch?'Retained searches leading here':'Retained searches',items:pageItems(r,searches.map(x=>({label:x.query,value:x.n+' searches',
      detail:x.zero+' with zero results · '+x.selected+' with selections · '+x.refined+' reformulated · latest journey',target:{report:'discovery' as const,group:'journey-'+x.anchor,workId:c.work??undefined,profileId:c.admin?x.actor:undefined}})))});
  if(c.work && (exposure.length || interest.length || chains.length || searches.length))r.highlights=[titleItem(c.work,'',count('detail_open')+' detail openings','Discovery')];
  if(c.admin&&!c.owner){
    const [guests]=await rows<{sessions:number;opens:number;shown:number}>(sql`select
      (select count(distinct e.guest_id)::int from analytics_retained_events e left join works w on w.id=e.work_id
        where e.guest_id is not null and e.user_id is null and e.share_id is null and ${periodWhere(c,sql`e.occurred_at`)}
          and ${work(sql`e.work_id`)} and ${mediumWhere(c,sql`w.category`)}) sessions,
      coalesce(sum(d.occurrences) filter(where d.kind='detail_open'),0)::int opens,
      coalesce(sum(d.occurrences) filter(where d.kind='impression'),0)::int shown from analytics_daily d left join works w on w.id=d.work_id
      where d.user_id is null and d.share_id is null and ${periodWhere(c,day)} and ${work(sql`d.work_id`)} and ${mediumWhere(c,sql`w.category`)}`);
    if(guests.sessions||guests.opens||guests.shown)r.groups.push({title:'Anonymous browsing',items:[{label:'Retained guest sessions',value:String(guests.sessions)},
      {label:'Detail openings',value:String(guests.opens)},{label:'Visible impressions',value:String(guests.shown)}]});
  }
  return r;
}
export async function reliabilityReport(c:Context){
  const r=emptyReport(c,'Playback reliability');
  const attempts=await rows<{kind:string;n:number}>(sql`select d.kind,sum(d.occurrences)::int n from analytics_daily d left join works w on w.id=d.work_id
    where d.user_id is not null and ${actorWhere(c,sql`d.user_id`)} and ${periodWhere(c,sql`d.day::timestamp at time zone 'UTC'`)} and ${mediumWhere(c,sql`w.category`)}
    and d.kind in ('play_attempt','play_first_frame','play_exit','play_failure','music_skip','exit_before_frame','exit_under_minimum') group by d.kind`);
  const outcomes=await rows<{work_id:string;reason:string;n:number}>(sql`select e.work_id,e.reason,count(*)::int n from analytics_retained_events e join works w on w.id=e.work_id
    where e.kind in ('play_failure','play_exit') and e.user_id is not null and ${actorWhere(c,sql`e.user_id`)} and ${periodWhere(c,sql`e.occurred_at`)}
    and ${mediumWhere(c,sql`w.category`)} group by 1,2 order by n desc,1,2 limit ${pageSize+1} offset ${c.offset}`);
  const counts=new Map(attempts.map(a=>[a.kind,a.n]));
  r.metrics=[['play_attempt','Playback attempts'],['play_first_frame','First frames'],['play_failure','Failed starts or playback'],['play_exit','Player exits'],['exit_before_frame','Exits before the first frame'],['exit_under_minimum','Video exits under two minutes'],['music_skip','Skipped tracks']]
    .map(([kind,label])=>({label,value:String(counts.get(kind)??0)}));
  r.groups.push({title:'Retained exits and failures',items:pageItems(r,outcomes.map(x=>titleItem(x.work_id,'',String(x.n),x.reason??'Unknown reason')))});
  if(c.admin&&!c.owner){
    const [m]=await rows<{queued:number;invalidations:number;seconds:number;last:Date|null}>(sql`select
      (select count(*)::int from analytics_events where processed_at is null) queued,
      (select count(*)::int from analytics_fact_queue) invalidations,
      coalesce((select extract(epoch from now()-min(received_at))::int from analytics_events where processed_at is null),0) seconds,
      (select max(processed_at) from analytics_events) last`);
    const [health]=await rows<{value:Record<string,number>;updated_at:string}>(sql`select value,updated_at from system_settings where key='analyticsHealth'`);
    if(health)r.groups.push({title:'Last collection check',items:
      [['accepted','Accepted observations'],['duplicates','Duplicate observations'],['discarded','Invalid or out-of-window observations'],['rejectedBatches','Rejected batches'],
        ['limitedBatches','Rate-limited batches'],['purged','Expired detail removed']].map(([key,label])=>({label,value:String(health.value[key]??0),date:new Date(health.updated_at).toISOString()}))});
    r.groups.push({title:'Reporting health',items:[{label:'Observations waiting',value:String(m.queued)},
      {label:'Title histories waiting',value:String(m.invalidations)},{label:'Oldest observation',value:m.seconds+'s'}]});
  }
  return r;
}
export async function sharingReport(c:Context) {
  const r=emptyReport(c,c.admin?'Shared links':'Your shared links');
  const requested=c.group.startsWith('link-')?c.group.slice(5):null;
  if(requested&&!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(requested))return r;
  const links=await rows<{id:string;work_id:string;target:string;together:boolean;guests:number;starts:number;deliveries:number}>(sql`
    select s.id,s.work_id,s.target,s.together,count(distinct d.actor_key) filter(where d.kind='share_open')::int guests,
      coalesce(sum(d.occurrences) filter(where d.kind='share_start'),0)::int starts,
      coalesce(sum(d.occurrences) filter(where d.kind='share_delivery'),0)::int deliveries
    from playback_shares s join works w on w.id=s.work_id left join analytics_daily d on d.share_id=s.id and ${periodWhere(c,sql`d.day::timestamp at time zone 'UTC'`)}
    where ${actorWhere(c,sql`s.owner_id`)} and ${mediumWhere(c,sql`w.category`)} and s.created_at<${c.end} and ${requested?sql`s.id=${requested}::uuid`:sql`true`}
    group by s.id having ${c.start?sql`s.created_at>=${c.start}::timestamptz or count(d.day)>0`:sql`true`}
    order by guests desc,s.created_at desc,s.id limit ${pageSize+1} offset ${requested?0:c.offset}`);
  r.groups=[{title:'Issued links',items:pageItems(r,links.map(s=>({label:'',value:s.target==='vrchat'?'External delivery':s.guests+' guest admissions',
    detail:s.target==='vrchat'?s.deliveries+' observed deliveries · viewing unknown':(s.together?'Shared playback · ':'')+s.starts+' verified starts',
    target:{report:'sharing' as const,group:'link-'+s.id,workId:s.work_id}})))}];
  if(requested && links.length){
    const link=links[0];r.title='Shared link activity';
    r.highlights=[titleItem(link.work_id,'',link.together?'Shared playback':link.target==='vrchat'?'External link':'Guest link')];
    r.metrics=[{label:'Guest admissions',value:String(link.guests)},{label:'Verified starts',value:String(link.starts)},{label:'Estimated deliveries',value:String(link.deliveries)}];
    const entries=await rows<{kind:string;occurred_at:string}>(sql`select kind,occurred_at from analytics_retained_events e where e.share_id=${link.id}::uuid
      and ${actorWhere(c,sql`e.owner_id`)} and ${periodWhere(c,sql`e.occurred_at`)} order by occurred_at desc,id desc limit ${pageSize+1} offset ${c.offset}`);
    r.groups=[{title:'Retained link activity',items:pageItems(r,entries.map(e=>({label:e.kind==='share_open'?'Guest admitted':e.kind==='share_start'?'Guest started playback':'External resource delivered',
      value:link.target==='vrchat'?'Estimated':'Observed',date:new Date(e.occurred_at).toISOString()})))}];
  }
  if(!requested){
    // A room invitation creates a participant row. Only a heartbeat establishes participation.
    const [rooms]=await rows<{rooms:number;hosts:number;participants:number;joined:number}>(sql`select
      count(distinct r.id) filter(where ${actorWhere(c,sql`r.host_id`)})::int rooms,
      count(distinct r.host_id) filter(where ${actorWhere(c,sql`r.host_id`)})::int hosts,
      count(distinct p.user_id) filter(where p.user_id<>r.host_id and p.heartbeat_at is not null)::int participants,
      count(distinct r.id) filter(where p.user_id<>r.host_id and p.heartbeat_at is not null)::int joined
      from synced_rooms r left join works w on w.id=r.media_id left join synced_participants p on p.room_id=r.id
        and ${actorWhere(c,sql`p.user_id`)} and p.heartbeat_at<${c.end}::timestamptz
      where ${periodWhere(c,sql`r.created_at`)} and ${mediumWhere(c,sql`w.category`)}
        and (${actorWhere(c,sql`r.host_id`)} or p.user_id is not null)`);
    if(rooms.rooms||rooms.joined)r.groups.push({title:'Coast watch parties',items:c.owner
      ? [{label:'Rooms hosted',value:String(rooms.rooms)},{label:'Rooms joined as a participant',value:String(rooms.joined)}]
      : [{label:'Rooms created',value:String(rooms.rooms)},{label:'Hosting profiles',value:String(rooms.hosts)},
        {label:'Participating profiles other than the host',value:String(rooms.participants)}]});
    r.coverage='Watch parties use retained rooms created in this period and participants with a recorded heartbeat.';
  }
  return r;
}
export async function readingMetrics(c:Context):Promise<AnalyticsItem[]> {
  if(c.evidence==='reported')return [];
  const [r]=await rows<{seconds:number;days:number}>(sql`select coalesce(sum(active_seconds),0)::int seconds,count(distinct day)::int days from analytics_daily d
    where kind='read_activity' and ${actorWhere(c,sql`d.user_id`)} and d.user_id is not null and ${periodWhere(c,sql`day::timestamp at time zone 'UTC'`)}`);
  return r.days?[{label:'Active reading',value:Math.floor(r.seconds/60)+' min',detail:r.days+' days with measured reading'}]:[];
}

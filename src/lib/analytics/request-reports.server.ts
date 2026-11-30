import { sql } from 'drizzle-orm';
import { actorWhere, duration, emptyReport, evidenceWhere, pageItems, pageSize, periodWhere, rows, titleItem, type Context } from './report-context.server';
import type { AnalyticsItem } from './reports';

const labels: Record<string,string>={requester:'Requester played',others:'Only others played',unplayed:'No recorded play',waiting:'Waiting for availability',recent:'Follow-up in progress',unknown:'Insufficient observation',declined:'Declined',cancelled:'Cancelled',failed:'Failed',lost:'Access interrupted'};
// A request can change owner, mapped title, quality or requested seasons. Match the scope of each observation.
const matchingScope = (alias: 'r' | 't' | 's') => {
  const request = sql.raw(alias);
  return sql`h.user_id=${request}.user_id and h.media_id=${request}.media_id and h.is_4k=${request}.is_4k
    and h.seasons @> ${request}.seasons and h.seasons <@ ${request}.seasons`;
};
function cohorts(c:Context){
  // The request and quality fence comes from readiness observations. Evaluate the episode set as it was when each play occurred.
  return sql`with timelines as (
    select r.id,r.media_id,r.user_id,r.created_at,r.seasons,r.is_4k,r.state,m.kind,u.username,
      ready.observed_at ready_at,ready.initial,ready.period_id,last.is_playable,last.observed_at last_at,
      ready.observed_at+make_interval(days=>${c.window}::int) cutoff
    from media_requests r join media m on m.id=r.media_id join users u on u.id=r.user_id
    left join lateral(select * from analytics_request_history h where h.request_id=r.id and ${matchingScope('r')} and h.is_playable
      and h.observed_at<=${c.now}::timestamptz order by h.observed_at,h.id limit 1) ready on true
    left join lateral(select * from analytics_request_history h where h.request_id=r.id and ${matchingScope('r')} and h.observed_at<=${c.now}::timestamptz
      order by h.observed_at desc,h.id desc limit 1) last on true
    where ${actorWhere(c,sql`r.user_id`)} and ${c.work?sql`r.media_id=${c.work}::uuid`:sql`true`}),
    scoped as (select t.*, snap.eligible_episode_ids,snap.playable_episode_ids,p.ended_at,
      exists(select 1 from analytics_request_history h where h.request_id=t.id and ${matchingScope('t')} and h.observed_at>t.ready_at
        and h.observed_at<=t.cutoff and not h.is_playable) lost
      from timelines t left join analytics_periods p on p.id=t.period_id
      left join lateral(select h.eligible_episode_ids,h.playable_episode_ids from analytics_request_history h where h.request_id=t.id and ${matchingScope('t')}
        and h.observed_at<=least(t.cutoff,${c.now}::timestamptz) order by h.observed_at desc,h.id desc limit 1) snap on true
      where ${periodWhere(c,sql`case when t.cutoff<=${c.now}::timestamptz then t.cutoff else coalesce(t.last_at,t.created_at) end`)}),
    outcomes as (select s.*,(coalesce(play.mine,false) or coalesce(archived.mine,false)) as mine,
        (coalesce(play.others,false) or coalesce(archived.others,false)) as others,
        cardinality(array(select distinct unnest(coalesce(play.episode_ids,'{}'::uuid[]) || coalesce(archived.episode_ids,'{}'::uuid[])))) episodes,
        play.first_play,coalesce(play.recorded_watch,false) recorded_watch,
      case when s.state in ('declined','cancelled','failed') and s.ready_at is null then s.state
        when s.last_at is null then 'unknown' when s.ready_at is null then 'waiting' when s.initial then 'unknown'
        when s.ended_at<s.cutoff then 'unknown' when s.lost then 'lost'
        when s.cutoff>${c.now}::timestamptz then 'recent'
        when play.mine or archived.mine then 'requester' when play.others or archived.others then 'others' else 'unplayed' end outcome
      from scoped s left join lateral (
        select bool_or(f.user_id=s.user_id) mine,bool_or(f.user_id<>s.user_id) others,
          array_agg(distinct f.work_id) filter(where f.user_id=s.user_id and f.work_id=any(s.eligible_episode_ids)) episode_ids,
          min(f.occurred_at) filter(where f.user_id=s.user_id) first_play,
          bool_or(f.kind='watch' and f.user_id=s.user_id) recorded_watch
        from analytics_facts f where (f.kind='watch' or (f.kind='video' and f.seconds>=120))
          and f.date_known and ${evidenceWhere(c,sql`f.observed`)}
          and f.occurred_at>=s.ready_at and f.occurred_at<s.cutoff and f.occurred_at<=${c.now}::timestamptz
          and (f.work_id=s.media_id or (s.kind in ('show','season') and f.work_id=any(s.eligible_episode_ids) and
            f.work_id=any(coalesce((select h.playable_episode_ids from analytics_request_history h where h.request_id=s.id and ${matchingScope('s')}
            and h.observed_at<=f.occurred_at order by h.observed_at desc,h.id desc limit 1),'{}'::uuid[]))))
      ) play on true left join lateral (
        select bool_or(d.user_id=s.user_id) mine,bool_or(d.user_id<>s.user_id) others,
          array_agg(distinct d.work_id) filter(where d.user_id=s.user_id and d.work_id=any(s.eligible_episode_ids)) episode_ids
        from analytics_daily d
        where ${c.evidence!=='reported'} and d.evidence='operational' and d.kind=${'request_play_'+c.window} and d.request_id=s.id and d.owner_id=s.user_id
      ) archived on true)`;
}
export async function requestReport(c:Context) {
  const r=emptyReport(c,'Request outcomes'); if(c.medium!=='all'&&c.medium!=='watch'){r.coverage='Requests apply to movies and series.';return r;}
  const cte=cohorts(c);
  const id=c.group.startsWith('request-')?c.group.slice(8):'';
  if(/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(id)){
    const [request]=await rows<{id:string;media_id:string;user_id:string;username:string;kind:string;ready_at:Date|null;cutoff:Date|null;initial:boolean;outcome:string;first_play:Date|null;is_4k:boolean;seasons:number[];
      eligible:number|null;playable:number|null;episodes:number;mine:boolean;others:boolean;recorded_watch:boolean;ended_at:Date|null}>(
      sql`${cte} select *,cardinality(eligible_episode_ids) eligible,cardinality(playable_episode_ids) playable from outcomes where id=${id}::uuid`);
    if(!request){r.coverage='No matching request in this scope and period.';return r;}
    const hero=titleItem(request.media_id,'',labels[request.outcome],request.is_4k?'4K request':'Request history');
    if(c.admin)hero.target!.profileId=request.user_id;r.highlights=[hero];
    const records=await rows<{observed_at:Date;state:string;initial:boolean;is_playable:boolean;n:number;m:number}>(sql`
      select h.*,cardinality(h.eligible_episode_ids) n,cardinality(h.playable_episode_ids) m from analytics_request_history h join media_requests r on r.id=h.request_id
      where h.request_id=${id}::uuid and ${matchingScope('r')} and h.observed_at<=least(coalesce(${request.cutoff?new Date(request.cutoff).toISOString():null}::timestamptz,${c.now}),${c.now}::timestamptz)
      order by h.observed_at,h.id`);
    r.metrics=[{label:'Requester',value:request.username},{label:'First playable',value:request.initial?'Already playable when first seen':request.ready_at?new Date(request.ready_at).toISOString().slice(0,10):'Unknown'},
      {label:'First requester play',value:request.first_play?new Date(request.first_play).toISOString().slice(0,10):request.outcome==='requester'?'Exact time unavailable':'No recorded play in this window'}];
    if(request.seasons.length)r.metrics.push({label:'Requested seasons',value:request.seasons.join(', ')});
    r.metrics.push({label:'Requested quality',value:request.is_4k?'4K':'Standard'},
      {label:'Other profiles played',value:request.others?'Yes':'No recorded play'});
    if(request.kind==='show'||request.kind==='season'){
      const eligible=request.eligible;
      const playable=request.playable;
      if(eligible!=null && playable!=null)r.metrics.push({label:'Episodes available',value:playable+' of '+eligible},
        {label:'Episodes played by requester',value:String(request.episodes)});
    }else if(request.mine){
      r.metrics.push({label:'Requester completion',value:request.recorded_watch?'Recorded watch':'No recorded watch'});
    }
    if(request.ready_at&&!request.initial && request.cutoff){
      const start=new Date(request.ready_at).getTime(), stop=Math.min(Date.parse(c.now),new Date(request.cutoff).getTime(),
        request.ended_at?new Date(request.ended_at).getTime():Infinity);
      const lost=records.find(h=>!h.is_playable && new Date(h.observed_at).getTime()>start);
      const days=Math.max(0,Math.min(lost?new Date(lost.observed_at).getTime():Infinity,stop)-start)/86_400_000;
      r.metrics.push({label:'Continuously playable',value:days<1?Math.floor(days*24)+'h':Math.floor(days)+' days',
        detail:'Within the '+c.window+'-day follow-up'});
    }
    r.groups=[{title:'Request history',items:records.map(h=>({label:h.initial?'First observed':h.state,value:h.is_playable?'Playable':'Unavailable',
      date:new Date(h.observed_at).toISOString(),detail:h.n?h.m+' of '+h.n+' regular episodes playable':undefined}))}];
    return r;
  }
  const group=Object.hasOwn(labels,c.group)?c.group:'';
  const [summary,list]=await Promise.all([
    rows<{outcome:string;n:number;p50:number|null;p90:number|null;timed:number;watches:number}>(sql`${cte} select outcome,count(*)::int n,count(first_play)::int timed,count(*) filter(where recorded_watch and kind='movie')::int watches,
      percentile_disc(.5) within group(order by extract(epoch from first_play-ready_at))::float8 p50,
      percentile_disc(.9) within group(order by extract(epoch from first_play-ready_at))::float8 p90 from outcomes group by outcome`),
    c.report==='overview'?[]:rows<{id:string;media_id:string;username:string;user_id:string;outcome:string;kind:string;seasons:number[];is_4k:boolean;eligible:number;playable:number;episodes:number}>(
      sql`${cte} select *,cardinality(eligible_episode_ids) eligible,cardinality(playable_episode_ids) playable from outcomes
        where ${group?sql`outcome=${group}`:sql`true`} order by coalesce(cutoff,last_at,created_at) desc,id limit ${pageSize+1} offset ${c.offset}`),
  ]);
  const counts=new Map(summary.map(s=>[s.outcome,s]));const mature=['requester','others','unplayed'];
  const denominator=mature.reduce((n,k)=>n+(counts.get(k)?.n??0),0);
  r.coverage=denominator+' requests reached '+c.window+' days of observed availability in this period. Older requests first seen as playable have an unknown start date.';
  r.metrics=mature.map(k=>({label:labels[k],value:String(counts.get(k)?.n??0),fraction:denominator?(counts.get(k)?.n??0)/denominator:undefined,target:{report:'requests',group:k}}));
  r.metricsDisplay='request-outcomes';
  if(c.report==='overview')return r;
  const elapsed=counts.get('requester');
  if(elapsed)r.groups.push({title:'Movie completions',items:[{label:'Requests with a recorded watch by the requester',value:String(elapsed.watches),
    detail:'During the '+c.window+'-day follow-up'}]});
  if(elapsed?.p50!=null)r.groups.push({title:'First requester play',items:[{label:'Median',value:duration(elapsed.p50),detail:elapsed.timed+' requests with a known play time'},{label:'90th percentile',value:duration(elapsed.p90??0)}]});
  const ongoing:AnalyticsItem[]=summary.filter(x=>!mature.includes(x.outcome)).map(s=>({label:labels[s.outcome],value:String(s.n),target:{report:'requests',group:s.outcome}}));
  if(ongoing.length)r.groups.push({title:'Outside the completed window',items:ongoing});
  r.groups.push({title:group?labels[group]:'Requests',items:pageItems(r,list.map(v=>{
    const details=[c.admin?v.username:'',v.is_4k?'4K':'',v.seasons.length?'Seasons '+v.seasons.join(', '):''];
    if((v.kind==='show'||v.kind==='season')&&v.eligible!=null)details.push(v.playable+' of '+v.eligible+' episodes available',Number(v.episodes)+' played by requester');
    const item=titleItem(v.media_id,'',labels[v.outcome],details.filter(Boolean).join(' · '));
    item.target={report:'requests',group:'request-'+v.id,workId:v.media_id,...(c.admin?{profileId:v.user_id}:{})};return item;
  }))});
  if(c.report==='requests' && !group && !c.offset){
    // Compare only transitions actually witnessed inside one uninterrupted collection period.
    const timings=await rows<{stage:string;n:number;median:number;p90:number}>(sql`${cte},
      stages as (select h.request_id,h.period_id,min(h.observed_at) filter(where h.state='pending') pending,
        min(h.observed_at) filter(where h.state='approved' and not h.initial) approved,
        min(h.observed_at) filter(where h.is_playable and not h.initial) playable
        from outcomes s join analytics_request_history h on h.request_id=s.id and ${matchingScope('s')}
        where h.observed_at<=${c.now}::timestamptz group by h.request_id,h.period_id)
      select v.stage,count(*)::int n,percentile_disc(.5) within group(order by extract(epoch from v.b-v.a))::float8 median,
        percentile_disc(.9) within group(order by extract(epoch from v.b-v.a))::float8 p90 from stages
        cross join lateral(values ('Pending to approval',pending,approved),('Approval to playable',approved,playable)) v(stage,a,b)
        where v.a<=v.b group by v.stage order by v.stage desc`);
    if(timings.length)r.groups.push({title:'Observed request timing',items:timings.map(t=>({label:t.stage,
      value:duration(t.median)+' median',detail:'90th percentile '+duration(t.p90)+' · '+t.n+(t.n===1?' request':' requests')}))});
    const bands=await rows<{band:string;n:number}>(sql`${cte}, coverage as (
      select s.id,s.outcome,cov.versions,cov.low,cov.high from outcomes s left join lateral(
        select count(*) versions,min(v.low) low,max(v.high) high from (
          select duration_seconds,edition,
            (select coalesce(sum(upper(x)-lower(x)),0) from unnest(range_agg(intervals) filter(where a.day>(s.ready_at at time zone 'UTC')::date and
            a.day<(s.cutoff at time zone 'UTC')::date)) x)*100.0/nullif(duration_seconds,0) low,
            (select sum(upper(x)-lower(x)) from unnest(range_agg(intervals)) x)*100.0/nullif(duration_seconds,0) high
            from analytics_coverage a where a.user_id=s.user_id and a.work_id=s.media_id
              and a.day between (s.ready_at at time zone 'UTC')::date and (s.cutoff at time zone 'UTC')::date group by duration_seconds,edition
        ) v) cov on true where s.outcome='requester' and s.kind='movie'
      ), bounds as (select *,width_bucket(low,array[0,25,50,75,90]::numeric[]) lo,width_bucket(high,array[0,25,50,75,90]::numeric[]) hi from coverage)
      select case when versions<>1 or lo is distinct from hi or lo is null then 'Unknown' else
        (array['Under 25%','25–49%','50–74%','75–89%','90% or more'])[lo] end band,count(*)::int n from bounds group by 1 order by 1`);
    if(bands.length)r.groups.push({title:'How much of requested movies was played',items:bands.map(b=>({label:b.band,value:String(b.n),
      detail:b.band==='Unknown'?'Insufficient footage evidence for a band':undefined}))});
  }
  return r;
}

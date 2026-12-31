import { sql } from 'drizzle-orm';
import { activityTotals, actorWhere, consumption, duration, emptyReport, evidenceWhere, factsWhere, mediumWhere, pageItems, pageSize, periodWhere, rows, titleItem, type Context } from './report-context.server';
import type { AnalyticsItem } from './reports';

const plural=(n:number,one:string,many=one+'s')=>n+' '+(n===1?one:many);
const mediumLabels:Record<string,string>={screen:'Watching',music:'Listening',game:'Playing',book:'Reading',comic:'Reading'};
const activities:Record<string,string>={video:'Playback session',watch:'Recorded watch',listen:'Track listened to',read:'Reading session',
  save:'Added to watchlist',game:'Logged game session',book_complete:'Finished reading',game_complete:'Completed playthrough',
  impression:'Visible on screen',detail_open:'Opened details',select:'Selected',search:'Submitted search',play_attempt:'Tried playback',
  play_first_frame:'Playback started',play_failure:'Playback failed',play_exit:'Left player',read_activity:'Reading activity',music_skip:'Skipped track',
  request:'Requested',ready:'Became playable',request_state:'Request updated'};
export async function summaryReport(c:Context, habits=false) {
  const r=emptyReport(c,habits?'Habits':c.admin?'Library activity':'Your activity');
  const measuredVideo=sql`f.observed and f.kind in ('video','short_video') and f.seconds>0`;
  const [ranked,totals,artists,weekly]=await Promise.all([
    rows<{work_id:string;category:string;viewers:number;watches:number;sessions:number;listens:number;reading_days:number;games:number}>(sql`
      with ranked as (select coalesce(ep.show_id,f.work_id) work_id,w.category,count(distinct f.user_id)::int viewers,
        count(*) filter(where f.kind='watch')::int watches,coalesce(sum(f.occurrences) filter(where f.kind='video'),0)::int sessions,
        count(*) filter(where f.kind='listen')::int listens,count(distinct (f.occurred_at at time zone 'UTC')::date) filter(where f.kind='read')::int reading_days,
        count(*) filter(where f.kind='game')::int games from ${activityTotals} f join works w on w.id=f.work_id
        left join episodes ep on ep.media_id=f.work_id where ${factsWhere(c)} and ${consumption} group by 1,2),
      ordered as (select *,row_number() over(partition by category order by viewers desc,greatest(watches,sessions,listens,reading_days,games) desc,work_id) rank from ranked)
      select * from ordered where rank<=6 order by rank,viewers desc,greatest(watches,sessions,listens,reading_days,games) desc,work_id`),
    rows<{profiles:number;active_days:number;seconds:number;games:number;game_seconds:number;listens:number;repeats:number;watches:number;saved:number;returned:number}>(sql`
      select count(distinct f.user_id) filter(where ${consumption})::int profiles,
        count(distinct (f.occurred_at at time zone 'UTC')::date) filter(where f.date_known and ${consumption})::int active_days,
        coalesce(sum(f.seconds) filter(where f.kind in ('video','short_video')),0)::float8 seconds,count(*) filter(where f.kind='game')::int games,
        coalesce(sum(f.seconds) filter(where f.kind='game'),0)::float8 game_seconds,count(*) filter(where f.kind='listen')::int listens,
        count(*) filter(where f.kind='watch' and f.repeated)::int repeats,count(*) filter(where f.kind='watch')::int watches,
        count(*) filter(where ${habits} and f.kind='save' and f.date_known)::int saved,
        count(*) filter(where ${habits} and f.kind='save' and f.date_known and (
          exists(select 1 from analytics_facts p where p.user_id=f.user_id and p.work_id=f.work_id and p.date_known
            and p.occurred_at>=f.occurred_at and p.occurred_at<${c.end} and (p.kind='watch' or (p.kind='video' and p.seconds>=120)))
          or exists(select 1 from analytics_daily d where d.user_id=f.user_id and d.work_id=f.work_id
            and d.kind='qualified_video' and d.evidence='operational' and d.day>(f.occurred_at at time zone 'UTC')::date
            and d.day<(${c.end}::timestamptz at time zone 'UTC')::date)))::int returned
      from ${activityTotals} f join works w on w.id=f.work_id where ${factsWhere(c)}`),
    rows<{id:string;listens:number;profiles:number}>(sql`select credit.artist_id id,count(distinct f.source_id)::int listens,count(distinct f.user_id)::int profiles
      from ${activityTotals} f join works w on w.id=f.work_id join music_credits credit on credit.work_id=f.work_id
      where f.kind='listen' and ${factsWhere(c)} group by credit.artist_id order by ${c.admin?sql`profiles desc,`:sql``} listens desc,id limit 4`),
    rows<{label:string;series:'activity'|'viewing-time';value:number}>(sql`
      with weeks as (
        select date_trunc('week',f.occurred_at at time zone 'UTC') week,
          count(distinct ${c.owner?sql`(f.occurred_at at time zone 'UTC')::date`:sql`f.user_id`}) filter(where ${consumption})::int active,
          sum(f.seconds) filter(where ${measuredVideo})::float8 seconds
        from ${activityTotals} f join works w on w.id=f.work_id
        where f.date_known and ${factsWhere(c)} and (${consumption} or (${measuredVideo}))
        group by 1
      ), recent as (
        (select week,'activity' as series,active as value from weeks where active>0 order by week desc limit 12)
        union all
        (select week,'viewing-time',seconds from weeks where seconds>0 order by week desc limit 12)
      ) select to_char(week,'YYYY-MM-DD') label,series,value from recent order by week`)
  ]);
  const t=totals[0];
  const top=ranked.map(x=>{
    const v=c.admin?plural(x.viewers,'profile'):x.category==='music'?plural(x.listens,'listen'):x.category==='game'?plural(x.games,'session'):
      x.category==='screen'?(x.sessions?plural(x.sessions,'playback session'):plural(x.watches,'recorded watch')):plural(x.reading_days,'reading day');
    return titleItem(x.work_id,'',v,c.admin?'Audience':mediumLabels[x.category]);
  });
  const firstCategories=new Set<string>();r.highlights=top.filter((_,i)=>{const k=ranked[i].category;if(firstCategories.has(k))return false;firstCategories.add(k);return true;}).slice(0,4);
  if(artists.length){const a=artists[0];r.highlights=r.highlights.filter(i=>i.detail!=='Listening');r.highlights.push(titleItem(a.id,'',c.admin?plural(a.profiles,'listener'):plural(a.listens,'listen'),'On repeat'));}
  r.metrics=[
    {label:c.admin?'Active profiles':'Active days',value:String(c.admin?t.profiles:t.active_days)},
    {label:'Measured viewing time',value:t.seconds?duration(t.seconds):'No measured time'},
    {label:'Recorded watches',value:String(t.watches),detail:plural(t.repeats,'rewatch','rewatches')},
    {label:'Track listens',value:String(t.listens)},{label:'Logged game sessions',value:String(t.games),detail:duration(t.game_seconds)+' logged'},
  ];
  const metricKinds=['','video','watch','listen','game'];
  r.metrics.forEach((item,i)=>{item.target={report:'activity',group:metricKinds[i]||undefined};});
  if(c.start && Date.parse(c.end)>Date.parse(c.start)){
    const previous={...c,start:new Date(2*Date.parse(c.start)-Date.parse(c.end)).toISOString(),end:c.start};
    const [last]=await rows<{n:number;profile_count:number;day_count:number;video:number;watches:number;listens:number;games:number}>(sql`
      select count(*)::int n,count(distinct f.user_id) filter(where ${consumption})::int profile_count,
        count(distinct (f.occurred_at at time zone 'UTC')::date) filter(where ${consumption})::int day_count,
        coalesce(sum(f.seconds) filter(where f.kind in ('video','short_video')),0)::float8 video,count(*) filter(where f.kind='watch')::int watches,
        count(*) filter(where f.kind='listen')::int listens,count(*) filter(where f.kind='game')::int games from ${activityTotals} f
        join works w on w.id=f.work_id where ${factsWhere(previous)}`);
    if(last.n>0){
      const prior=[c.admin?last.profile_count:last.day_count,last.video?duration(last.video):null,last.watches,last.listens,last.games];
      r.metrics.forEach((item,i)=>{if(prior[i]!==null)item.comparison=prior[i]+' in the preceding period';});
    }
  }
  if(habits){
    const [times,returns]=await Promise.all([rows<{h:number;n:number}>(sql`select extract(hour from f.occurred_at at time zone 'UTC')::int h,count(*)::int n
      from analytics_retained_facts f join works w on w.id=f.work_id where ${factsWhere(c)} and f.date_known and f.observed and f.kind in ('video','listen','read') group by 1 order by 1`),
      rows<{new_profiles:number;returning_profiles:number;resumes:number}>(sql`with visits as (
        select f.user_id,f.occurred_at,lag(f.occurred_at) over(partition by f.user_id,f.work_id order by f.occurred_at,f.source_id) prior
        from ${activityTotals} f join works w on w.id=f.work_id where f.date_known and f.occurred_at<${c.end}::timestamptz
          and ${actorWhere(c,sql`f.user_id`)} and ${mediumWhere(c,sql`w.category`)} and ${evidenceWhere(c,sql`f.observed`)} and ${consumption}
      ), profiles as (
        select user_id,min(occurred_at) first_seen,
          count(*) filter(where ${periodWhere(c,sql`occurred_at`)} and occurred_at-prior>=interval '7 days') resumes
        from visits group by user_id having ${periodWhere(c,sql`max(occurred_at)`)}
      ) select count(*) filter(where ${periodWhere(c,sql`first_seen`)})::int new_profiles,
        count(*) filter(where first_seen<${c.start??'0001-01-01'}::timestamptz)::int returning_profiles,
        coalesce(sum(resumes),0)::int resumes from profiles`)]);
    r.metrics.push({label:'Saves followed by a play',value:t.returned+' of '+t.saved},{label:'Returns after a week away',value:String(returns[0].resumes)});
    if((c.medium==='all'||c.medium==='play') && c.evidence!=='observed'){
      const steam=await rows<{id:string;minutes:number}>(sql`select s.game_id id,sum(s.minutes_played)::int minutes from game_account_state s
        join sync_accounts a on a.id=s.account_id where ${actorWhere(c,sql`a.user_id`)} and s.minutes_played>0 and a.provider='steam'
        group by s.game_id order by minutes desc,s.game_id limit 8`);
      if(steam.length)r.groups.push({title:'Latest Steam totals · lifetime',items:steam.map(x=>titleItem(x.id,'',duration(x.minutes*60),'Provider-reported playtime'))});
    }
    if(c.admin)r.metrics.push({label:'First recorded activity in period',value:plural(returns[0].new_profiles,'profile')},{label:'Returning profiles',value:String(returns[0].returning_profiles)});
    r.groups.push({title:'Observed sessions by hour',chart:times.map(x=>({label:String(x.h).padStart(2,'0')+':00',value:x.n})),items:times.map(x=>({label:String(x.h).padStart(2,'0')+':00',value:plural(x.n,'session')}))});
  }
  const activity=weekly.filter(point=>point.series==='activity').map(({label,value})=>({label,value}));
  r.groups.push({title:c.admin?'Audience by title':'Your titles',items:top},
    {title:c.owner?'Weekly active days':'Weekly active profiles',chart:activity,
      items:activity.map(({label,value})=>({label,value:String(value)}))});
  const viewing=weekly.filter(point=>point.series==='viewing-time').map(({label,value})=>{
    const seconds=value%60;
    const displayValue=value<60 ? value+'s' : duration(value)+(seconds?' '+seconds+'s':'');
    return {label,value,displayValue};
  });
  if(viewing.length)r.groups.push({title:'Measured viewing time',display:'viewing-time',chart:viewing,
    items:viewing.map(({label,displayValue})=>({label,value:displayValue}))});
  return r;
}
export async function historyReport(c:Context) {
  const r=emptyReport(c,c.work?'Title history':c.admin?'Profile activity':'Your history');
  // A title can be a series or artist. Include canonical descendants when drilling into a ranking.
  const scope=sql`select ${c.work}::uuid id union select media_id from show_episodes where show_id=${c.work} or season_id=${c.work}
    union select work_id from music_credits where artist_id=${c.work}`;
  const match=(col:ReturnType<typeof sql>)=>c.work?sql`${col} in (${scope})`:sql`true`;
  const history=await rows<{work_id:string|null;user_id:string|null;username:string|null;at:Date|string;known:boolean;kind:string;extra:string|null}>(sql`
    select history.*,u.username from (
      select f.work_id,f.user_id,f.occurred_at at,f.date_known known,f.kind,f.provenance extra,f.source_id id
        from analytics_retained_facts f join works w on w.id=f.work_id where ${factsWhere(c)} and ${match(sql`f.work_id`)}
      union all select e.work_id,e.user_id,e.occurred_at,true,e.kind,coalesce(e.query,e.reason,e.surface),e.id
        from analytics_retained_events e left join works w on w.id=e.work_id where e.user_id is not null and ${actorWhere(c,sql`e.user_id`)}
        and ${periodWhere(c,sql`e.occurred_at`)} and ${mediumWhere(c,sql`w.category`)} and ${c.evidence!=='reported'}
        and e.kind not in ('impression','play_coverage','read_activity') and (${match(sql`e.work_id`)} or
        (e.kind='search' and exists(select 1 from analytics_retained_events s where s.user_id=e.user_id and s.session_id=e.session_id and s.parent_id=e.id and ${match(sql`s.work_id`)})))
      union all select h.media_id,h.user_id,h.observed_at,true,case when h.is_playable then 'ready' else 'request_state' end,
        case when h.initial then 'First observed · '||h.state else h.state end,h.id from analytics_request_history h join works w on w.id=h.media_id
        where ${actorWhere(c,sql`h.user_id`)} and ${periodWhere(c,sql`h.observed_at`)} and ${mediumWhere(c,sql`w.category`)} and ${match(sql`h.media_id`)} and ${c.evidence!=='reported'}
    ) history left join users u on u.id=history.user_id where ${['video','watch','listen','read','game','save'].includes(c.group)?sql`history.kind=${c.group}`:sql`true`}
    order by known desc,at desc,id desc limit ${pageSize+1} offset ${c.offset}`);
  r.groups.push({title:'Timeline',items:pageItems(r,history.map(x=>{
    const item:AnalyticsItem={label:activities[x.kind]??x.kind,value:x.extra??'',detail:c.admin?x.username??undefined:undefined,date:x.known?new Date(x.at).toISOString():undefined};
    if(x.work_id&&!c.work)item.target={report:'title',workId:x.work_id,...(c.admin&&x.user_id?{profileId:x.user_id}:{})};
    return item;
  }))});
  if(c.work){
    const [stats,pos,work]=await Promise.all([rows<{seconds:number;sessions:number;watches:number}>(sql`select coalesce(sum(f.seconds) filter(where f.kind in ('video','short_video')),0)::float8 seconds,
      coalesce(sum(f.occurrences) filter(where f.kind in ('video','short_video')),0)::int sessions,count(*) filter(where f.kind='watch')::int watches from ${activityTotals} f join works w on w.id=f.work_id
      where ${factsWhere(c)} and ${match(sql`f.work_id`)}`),
      rows<{duration:number;played:number}>(sql`with versions as(select user_id,work_id,duration_seconds,edition,range_agg(intervals) coverage from analytics_coverage a
        where ${c.evidence!=='reported'} and a.work_id=${c.work}::uuid and ${actorWhere(c,sql`a.user_id`)} and ${periodWhere(c,sql`a.day::timestamp at time zone 'UTC'`)}
        group by 1,2,3,4) select duration_seconds duration,(select sum(upper(part)-lower(part))::int from unnest(coverage) part) played from versions limit 2`),rows<{category:string}>(sql`select category from works where id=${c.work}::uuid`)]);
    const reading=await rows<{edition:string|null;max_page:number|null;fraction:number|null;elapsed:number}>(sql`select e.edition,max(e.reading_page)::int max_page,
      max(e.reading_fraction) fraction,sum(e.active_seconds)::int elapsed from analytics_retained_events e join works w on w.id=e.work_id
      where e.kind='read_activity' and e.work_id=${c.work}::uuid and ${actorWhere(c,sql`e.user_id`)} and ${periodWhere(c,sql`e.occurred_at`)}
      and ${mediumWhere(c,sql`w.category`)} and ${c.evidence!=='reported'} group by e.edition order by elapsed desc limit 24`);
    if(reading.length)r.groups.push({title:'Reading by edition',items:reading.map((x,i)=>({label:'Edition '+(i+1),value:duration(x.elapsed),
      detail:x.fraction!=null?'Furthest recorded position '+Math.round(100*x.fraction)+'%':x.max_page!=null?'Furthest recorded page '+x.max_page:undefined}))});
    if(history.length||stats[0].sessions||pos.length||reading.length){
      r.highlights=[titleItem(c.work,'',work[0]?.category==='screen'?plural(stats[0].sessions,'playback session'):'Activity','Title history')];
      const fraction=pos.length===1&&pos[0].duration>0?Math.min(1,pos[0].played/pos[0].duration):undefined;
      if(work[0]?.category==='screen')r.metrics=[{label:'Distinct runtime played',value:fraction===undefined?'Unknown':Math.round(100*fraction)+'%',fraction,
        detail:pos.length>1?'Includes different viewers or editions':undefined},{label:'Measured viewing time',value:stats[0].seconds?duration(stats[0].seconds):'Unknown'},
        {label:'Recorded watches',value:String(stats[0].watches)}];
    }
  }else if(c.admin&&!c.owner){
    const people=await rows<{id:string;username:string;n:number}>(sql`select u.id,u.username,count(distinct f.work_id)::int n from ${activityTotals} f
      join works w on w.id=f.work_id join users u on u.id=f.user_id where ${factsWhere(c)} and ${consumption} group by u.id order by n desc,u.id limit ${pageSize+1} offset ${c.offset}`);
    r.groups.unshift({title:'Profiles',items:pageItems(r,people.map(p=>({label:p.username,value:plural(p.n,'title'),target:{report:'activity',profileId:p.id}})))});
  }
  return r;
}

import { getSql, closeDb } from '../src/lib/server/db';
import { changeAnalyticsPolicy } from '../src/lib/analytics/policy.server';
import { analyticsReport } from '../src/lib/analytics/report.server';
import { recordObservations } from '../src/lib/analytics/events.server';
import { maintainAnalytics } from '../src/lib/analytics/maintenance.server';
import { reconcileAnalyticsFacts } from '../src/lib/analytics/facts.server';
import { startProviderMaintenance, stopProviderMaintenance } from '../src/lib/providers/maintenance.server';
import type { AnalyticsObservation } from '../src/lib/analytics/observations';
import type { SessionUser } from '../src/lib/server/auth';

// Requires a freshly migrated, explicitly named disposable database. Never seed an installation.
// The final stage exercises two real minute ticks and fails if reports take over five minutes.
const db=getSql();
const [target]=await db`select current_database() name,exists(select 1 from users) occupied`;
if(!/^coast_analytics_bench_[a-z0-9_]+$/.test(target.name)||target.occupied)throw new Error('Use an empty coast_analytics_bench_… database.');
try {
  const users=await db`insert into users(username,role) select 'benchmark-'||i,case when i=1 then 'admin' else 'user' end from generate_series(1,24) i returning id`;
  const media=await db`insert into media(kind,title) select 'movie','Fixture '||i from generate_series(1,700) i returning id`;
  const user=users[0].id,works=media.map((m:{id:string})=>m.id);
  const actor:SessionUser={id:user,username:'benchmark-1',role:'admin',settings:{},email:null};
  await changeAnalyticsPolicy({enabled:true});
  await db`update analytics_periods set started_at=now()-interval '1 year'`;
  // Use persistent UNLOGGED fixture lookup tables because Bun pools connections.
  await db`create unlogged table fixture_actors as select id,row_number() over() n from users`;
  await db`create unlogged table fixture_works as select id,row_number() over() n from works`;
  await db`insert into analytics_facts(kind,source_id,user_id,work_id,occurred_at,date_known,provenance,observed,seconds,repeated)
    select case when i%8=0 then 'video' else 'watch' end,gen_random_uuid(),a.id,w.id,
      now()-make_interval(hours=>i%8720),true,case when i%8=0 then 'playback' else 'trakt' end,i%8=0,
      case when i%8=0 then 300+i%4000 end,i%7=0 from generate_series(1,165917) i
      join fixture_actors a on a.n=1+(i%24) join fixture_works w on w.n=1+(i%700)`;
  await db`insert into analytics_openings(user_id,work_id,day,period_id,opened_at)
    select a.id,w.id,(now()-make_interval(days=>i%100))::date,p.id,now()-make_interval(days=>i%100) from generate_series(1,12000) i
    join fixture_actors a on a.n=1+(i%24) join fixture_works w on w.n=1+(i%700) cross join analytics_periods p
    on conflict do nothing`;
  const [provider]=await db`insert into provider_instances(provider,name,base_url) values('seerr','Fixture','https://example.invalid') returning id`;
  await db`insert into media_requests(user_id,media_id,instance_id) select a.id,w.id,${provider.id} from generate_series(1,75) i
    join fixture_actors a on a.n=1+i%24 join fixture_works w on w.n=1+i%700`;
  await db`insert into analytics_request_history(request_id,user_id,media_id,period_id,observed_at,state,initial,is_playable,is_4k,seasons,eligible_episode_ids,playable_episode_ids)
    select r.id,r.user_id,r.media_id,p.id,now()-interval '40 days','available',false,true,false,'{}','{}','{}' from media_requests r cross join analytics_periods p`;
  await db`analyze analytics_facts`; await db`analyze analytics_openings`;await db`analyze analytics_request_history`;
  for(const [label,query] of [
    ['Personal 30-day overview','scope=personal&report=overview'],['Admin 30-day overview','scope=admin&report=overview'],
    ['Admin 30-day requests','scope=admin&report=requests'],['Admin year discovery','scope=admin&report=discovery&period=year'],
    ['Admin year title','scope=admin&report=title&period=year&workId='+works[0]],['Admin all-time habits','scope=admin&report=habits&period=all']
  ]){
    const timings:number[]=[];const params=new URLSearchParams(query);
    await analyticsReport(actor,params);
    for(let i=0;i<20;i++){const start=performance.now();await analyticsReport(actor,params);timings.push(performance.now()-start);}
    timings.sort((a,b)=>a-b);console.log(label, 'p50',Math.round(timings[9]),'ms · p95',Math.round(timings[18]),'ms');
  }
  // Measure end-to-end publication on the real 60-second worker, after a completed initial backfill.
  // Give seeded watches their underlying source records before the normal reconciler runs.
  await db`insert into tracking_events(id,user_id,media_id,source,action,occurred_at,rewatch)
    select source_id,user_id,work_id,'trakt','watch',occurred_at,true from analytics_facts where kind='watch'`;
  await db`analyze tracking_events`;
  do {
    await maintainAnalytics();
  } while ((await db`select exists(select 1 from analytics_fact_queue) pending`)[0].pending);
  await db`analyze analytics_facts`;
  // Re-importing the same titles must not rewrite their already correct history rows.
  await db.begin(async tx=>{
    await tx`insert into analytics_fact_queue(user_id,work_id)
      select user_id,work_id from analytics_facts where kind='watch' group by user_id,work_id order by 1,2 limit 200`;
    const started=performance.now();
    await reconcileAnalyticsFacts(tx);
    const [stats]=await tx`select n_tup_upd as updated from pg_stat_xact_user_tables where relname='analytics_facts'`;
    if(Number(stats.updated)!==0)throw new Error('Unchanged source histories rewrote '+stats.updated+' facts');
    console.log('Rechecked 200 unchanged user/title histories in',Math.round(performance.now()-started),'ms with no fact updates');
  });
  await db`insert into system_settings(key,value) values('coast','{"developerMode":true}') on conflict(key) do update
    set value=jsonb_set(system_settings.value,'{developerMode}','true')`;
  const [title]=await db`insert into media(kind,title) values('movie','Freshness marker') returning id`;
  const [before]=await db`select updated_at::text as updated_at from system_settings where key='analyticsHealth'`;
  startProviderMaintenance();
  try {
    // Submit just after a tick so the result includes essentially the whole wait for the next one.
    const readyBy=performance.now()+15_000;
    while (!(await db`select updated_at>${before.updated_at} as ready from system_settings where key='analyticsHealth'`)[0].ready) {
      if(performance.now()>readyBy)throw new Error('Analytics worker did not start');
      await Bun.sleep(100);
    }
    const start=performance.now(), watch=crypto.randomUUID(), total=5100;
    await db`insert into tracking_events(id,user_id,media_id,source,action) values(${watch},${user},${title.id},'coast','watch')`;
    // Real ingestion and independent short-lived anonymous sessions, in the supported 50-event batch size.
    for(let offset=0;offset<total;offset+=50){
      const sessionId=crypto.randomUUID(), occurredAt=new Date().toISOString();
      const batch:AnalyticsObservation[]=Array.from({length:50},(_,n)=>({
        id:crypto.randomUUID(),sessionId,occurredAt,workId:works[(offset+n)%works.length],surface:'discover',
        type:n%5===0?'detail_open':'impression',
      }));
      const result=await recordObservations({userId:null,guestId:sessionId},batch);
      if(result.accepted!==batch.length)throw new Error('Freshness fixture observations rejected');
    }
    let projected=-1, canonicalMs=0;
    while(performance.now()-start<300_000){
      const [status]=await db`select (select coalesce(sum(occurrences),0)::int from analytics_daily
        where actor_key='public' and kind in ('detail_open','impression')) as n,
        exists(select 1 from analytics_facts where kind='watch' and source_id=${watch}) as watched`;
      if(status.watched && !canonicalMs){
        const report=await analyticsReport(actor,new URLSearchParams({report:'title',workId:title.id}));
        if(report.metrics.find(m=>m.label==='Recorded watches')?.value!=='1')throw new Error('Projected watch missing from title report');
        canonicalMs=Math.round(performance.now()-start);
      }
      if(status.n!==projected){projected=status.n;console.log('Freshness: public observations projected',projected,'/',total,'after',Math.round(performance.now()-start),'ms');}
      if(projected===total && canonicalMs){
        const report=await analyticsReport(actor,new URLSearchParams('scope=admin&report=discovery'));
        const stats=report.groups.find(g=>g.title==='Anonymous browsing')?.items;
        if(stats?.find(item=>item.label==='Detail openings')?.value!==String(total/5))throw new Error('Published guest total missing from discovery report');
        const visibleMs=Math.round(performance.now()-start);
        if(visibleMs>300_000)throw new Error('Reports exceeded the five-minute freshness target');
        console.log('Freshness: canonical watch in report',canonicalMs,'ms · all public observations in report',visibleMs,'ms');
        break;
      }
      await Bun.sleep(500);
    }
    if(projected!==total || !canonicalMs)throw new Error('Reporting freshness exceeded five minutes');
  } finally {stopProviderMaintenance();}
}finally{await closeDb();}

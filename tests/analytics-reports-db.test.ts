import {test,expect} from 'bun:test';
import {getSql} from '../src/lib/server/db';
import {analyticsReport} from '../src/lib/analytics/report.server';
import {changeAnalyticsPolicy} from '../src/lib/analytics/policy.server';
import {maintainAnalytics} from '../src/lib/analytics/maintenance.server';
import {recordedWatches} from '../src/lib/core/tracking/recorded-watches.server';
import {getDb} from '../src/lib/server/db';
import {sql} from 'drizzle-orm';
import type {SessionUser} from '../src/lib/server/auth';
const run=test.skipIf(process.env.COAST_DB_TEST!=='1');
const uuid=()=>crypto.randomUUID();
run('real reports isolate profiles, reconcile watch history and preserve evidence through follow-up and replay',async()=>{
  const db=getSql(),admin={id:uuid(),role:'admin',settings:{},username:'analyst',email:null} as SessionUser;
  const member={...admin,id:uuid(),role:'user',username:'member'} as SessionUser;
  const a=uuid(),b=uuid(),instance=uuid(),conn=uuid(),item=uuid(),view=uuid(),req=uuid();
  const q=(params:string,actor=admin)=>analyticsReport(actor,new URLSearchParams(params));
  await db`insert into users(id,username,role) values(${admin.id},${admin.username},'admin'),(${member.id},${member.username},'user')`;
  await db`insert into media(id,kind,title) values(${a},'movie','A measured film'),(${b},'movie','Another film')`;
  expect((await q('')).metrics).toEqual([]);
  await expect(q('scope=admin',member)).rejects.toThrow('Administrator');
  await expect(q('profileId='+member.id)).rejects.toThrow('another profile');
  await db`insert into provider_instances(id,provider,name,base_url) values(${instance},'jellyfin','Test','https://example.invalid')`;
  await db`insert into provider_connections(id,user_id,instance_id) values(${conn},${admin.id},${instance})`;
  await db`insert into provider_items(id,instance_id,media_id,external_id,kind) values(${item},${instance},${a},'a','movie')`;
  await db`insert into playback_sessions(id,viewing_id,user_id,media_id,connection_id,provider_item_id,source_id,delivery,stream_path,expires_at,played_seconds,created_at)
    values(gen_random_uuid(),null,${admin.id},${a},${conn},${item},'source','direct','/',now(),35,now()-interval '45 days'),
    (${view},null,${admin.id},${a},${conn},${item},'source','direct','/',now(),127,now()-interval '25 days'),
    (gen_random_uuid(),${view},${admin.id},${a},${conn},${item},'source','hls','/',now(),200,now()-interval '25 days')`;
  await db`insert into tracking_events(user_id,media_id,source,action,occurred_at) values
    (${admin.id},${a},'trakt','watch',now()-interval '2 days'),(${admin.id},${a},'jellyfin','watch',now()-interval '1 day'),
    (${member.id},${b},'coast','watch',now()-interval '1 day')`;
  await changeAnalyticsPolicy({enabled:true});
  await db`update analytics_periods set started_at=now()-interval '60 days'`;
  await db`insert into media_requests(id,user_id,media_id,instance_id) values(${req},${admin.id},${a},${instance})`;
  await db`insert into analytics_request_history(request_id,user_id,media_id,period_id,observed_at,state,initial,is_playable,is_4k,seasons,eligible_episode_ids,playable_episode_ids)
    select ${req},${admin.id},${a},id,now()-interval '37 days','available',false,true,false,'{}','{}','{}' from analytics_periods`;
  await maintainAnalytics();
  const [canonical]=await getDb().execute(sql`select count(*)::int n from (${recordedWatches(admin.id)}) h`);
  const personal=await q('period=all');
  const habits=await q('scope=admin&report=habits&period=7d');
  expect(habits.metrics.find(item=>item.label==='First recorded activity in period')?.value).toBe('1 profile');
  expect(habits.metrics.find(item=>item.label==='Returning profiles')?.value).toBe('1');
  expect(habits.metrics.find(item=>item.label==='Returns after a week away')?.value).toBe('1');
  expect(personal.metrics.find(x=>x.label==='Recorded watches')?.value).toBe(String(canonical.n));
  expect(personal.metrics.find(x=>x.label==='Measured viewing time')?.value).toBe('3m');
  const viewing=personal.groups.find(g=>g.display==='viewing-time')!;
  expect(viewing.chart?.map(point=>[point.value,point.displayValue])).toEqual([[35,'35s'],[200,'3m 20s']]);
  expect(viewing.items.map(item=>item.value)).toEqual(['35s','3m 20s']);
  const active=personal.groups.find(g=>g.title==='Weekly active days')!;
  expect(active.chart?.some(point=>point.label===viewing.items[0].label)).toBe(false);
  expect((await q('period=all&evidence=reported')).groups.some(g=>g.display==='viewing-time')).toBe(false);
  expect(personal.highlights.some(x=>x.label==='Another film')).toBe(false);
  const observed=await q('scope=admin&report=requests&period=all&evidence=observed',admin);
  expect(observed.metrics.find(x=>x.label==='Requester played')?.value).toBe('1');
  await db`insert into analytics_coverage(user_id,work_id,day,viewing_id,duration_seconds,intervals)
    values(${admin.id},${a},current_date,${view},100,'{[0,40)}'),(${admin.id},${a},current_date,${uuid()},100,'{[20,56)}')`;
  const history=await q('report=title&period=all&workId='+a);
  expect(history.metrics.find(x=>x.label==='Distinct runtime played')?.value).toBe('56%');
  for(const report of ['overview','habits','discovery','activity','sharing','requests','reliability']){
    const result=await q('scope=admin&period=all&report='+report,admin);
    expect(result.title.length).toBeGreaterThan(0);
  }
  const detail=await q('scope=admin&report=requests&period=all&group=request-'+req,admin);
  expect(detail.metrics.find(x=>x.label==='Requester')?.value).toBe(admin.username);
  for(const [id,days] of [[uuid(),29],[uuid(),40]] as const){
    await db`insert into media_requests(id,user_id,media_id,instance_id) values(${id},${admin.id},${b},${instance})`;
    await db`update analytics_request_history set observed_at=now()-make_interval(days=>${days+1}::int) where request_id=${id}`;
    await db`insert into analytics_request_history(request_id,user_id,media_id,period_id,observed_at,state,initial,is_playable,is_4k,seasons,eligible_episode_ids,playable_episode_ids)
      select ${id},${admin.id},${b},id,now()-make_interval(days=>${days}::int),'available',false,true,false,'{}','{}','{}' from analytics_periods`;
  }
  const report=await q('report=requests&period=all');
  expect(report.metrics.find(x=>x.label==='No recorded play')?.value).toBe('1');
  expect(report.groups.flatMap(g=>g.items).find(x=>x.label==='Follow-up in progress')?.value).toBe('1');
  // A late provider import can explain a formerly unused request. It never becomes the requester's watch.
  await db`insert into tracking_events(user_id,media_id,source,action,occurred_at,rewatch)
    values(${member.id},${b},'trakt','watch',now()-interval '20 days',true)`;
  await maintainAnalytics();
  const imported=await q('report=requests&period=all&evidence=reported');
  expect(imported.metrics.find(x=>x.label==='Only others played')?.value).toBe('1');
  expect((await q('report=requests&period=all&evidence=observed')).metrics.find(x=>x.label==='Only others played')?.value).toBe('0');
  const timeline=await q('report=title&period=all&workId='+b);
  expect(timeline.groups.flatMap(g=>g.items).some(x=>x.label==='Recorded watch')).toBe(false);
  await db`delete from tracking_events where user_id=${admin.id} and action='watch'`;
  await maintainAnalytics();
  expect((await q('period=all')).metrics.find(x=>x.label==='Recorded watches')?.value).toBe('0');
});

import {expect,test} from 'bun:test';
import {getSql} from '../src/lib/server/db';
import {analyticsReport} from '../src/lib/analytics/report.server';
import {changeAnalyticsPolicy} from '../src/lib/analytics/policy.server';
import type {SessionUser} from '../src/lib/server/auth';

const run=test.skipIf(process.env.COAST_DB_TEST!=='1');

run('rank distinct audiences, activity and interest with period, profile and source isolation',async()=>{
  const db=getSql(), uuid=()=>crypto.randomUUID();
  const owner=uuid(), other=uuid(), movie=uuid(), wider=uuid(), track=uuid(), service=uuid();
  const admin={id:owner,role:'admin',settings:{},username:'analyst',email:null} as SessionUser;
  await db`insert into users(id,username,role) values(${owner},'analyst','admin'),(${other},'viewer','user')`;
  await db`insert into media(id,title,kind,runtime_minutes) values(${movie},'Repeated','movie',180),(${wider},'Broad audience','movie',120)`;
  await db`insert into works(id,category,kind) values(${track},'music','track')`;
  await db`insert into music_works(id,title,kind) values(${track},'A track','track')`;
  await changeAnalyticsPolicy({enabled:true});
  async function fact(userId:string,workId:string,kind:string,days:number,observed:boolean,seconds:number|null,repeated=false){
    await db`insert into analytics_facts(kind,source_id,user_id,work_id,occurred_at,date_known,provenance,observed,seconds,repeated)
      values(${kind},gen_random_uuid(),${userId},${workId},now()-make_interval(days=>${days}::int),true,'fixture',${observed},${seconds},${repeated})`;
  }
  // The same watch also has two qualified start sessions and one short playback.
  await fact(owner,movie,'watch',2,true,null,true);
  await fact(owner,movie,'video',2,true,130);
  await fact(owner,movie,'video',1,true,160);
  await fact(owner,movie,'video',1,true,10);
  await fact(owner,wider,'watch',3,false,null);
  await fact(other,wider,'watch',4,false,null);
  await fact(owner,track,'listen',15,false,null);
  await fact(owner,track,'listen',2,true,null);
  await db`insert into analytics_daily(day,work_id,user_id,actor_key,subject_key,kind,surface,shelf,evidence,occurrences)
    values(current_date-1,${wider},${other},${other},${wider},'detail_open','details','','browser',8),
          (current_date-1,${movie},${owner},${owner},${movie},'detail_open','details','','browser',3),
          (current_date-1,${movie},${owner},${owner},${movie},'request_submit','','','browser',1)`;
  await db`insert into provider_instances(id,provider,name,base_url) values(${service},'seerr','Example','https://example.invalid')`;
  await db`insert into media_requests(id,media_id,user_id,instance_id,external_id) values
    (gen_random_uuid(),${wider},${other},${service},'42'),(gen_random_uuid(),${movie},${owner},${service},null)`;

  async function entries(query:string){
    const params=new URLSearchParams('report=popularity&period=7d&'+query);
    return (await analyticsReport(admin,params)).groups.flatMap(g=>g.items).map(i=>[i.target?.workId,i.value]);
  }
  const all='scope=admin&';
  expect((await entries(all))[0]).toEqual([wider,'2 profiles']);
  expect(await entries('ranking=plays&medium=watch&evidence=observed')).toEqual([[movie,'2 plays']]);
  expect(await entries('ranking=plays&medium=watch&evidence=reported')).toEqual([[wider,'1 play']]);
  expect(await entries('ranking=time&medium=watch')).toEqual([[movie,'5m']]);
  expect(await entries('ranking=time&evidence=reported')).toEqual([]);
  expect(await entries('ranking=repeats&medium=listen&evidence=observed')).toEqual([[track,'1 repeat']]);
  expect(await entries('ranking=repeats&medium=watch')).toEqual([[movie,'1 repeat']]);
  expect(await entries('ranking=interest')).toEqual([[movie,'3 openings']]);
  expect((await entries(all+'ranking=interest'))[0]).toEqual([wider,'8 openings']);
  expect(await entries('ranking=interest&evidence=reported')).toEqual([]);
  expect(await entries('ranking=requests')).toEqual([[movie,'1 request']]);
  expect(await entries(all+'ranking=requests&evidence=reported')).toEqual([[wider,'1 request']]);
  expect(await entries(all+'ranking=requests&evidence=observed')).toEqual([[movie,'1 request']]);
  expect(await entries(all+'ranking=requests&medium=listen')).toEqual([]);
  expect(await entries(all+'ranking=interest&profileId='+owner)).toEqual([[movie,'3 openings']]);
  const series=uuid(), episode=uuid();
  await db`insert into media(id,title,kind) values(${series},'One series','show'),(${episode},'Chapter one','episode')`;
  await db`insert into shows(media_id) values(${series})`;
  await db`insert into episodes(media_id,show_id,season_number,episode_number) values(${episode},${series},1,1)`;
  await db`insert into analytics_daily(day,work_id,user_id,actor_key,subject_key,kind,surface,shelf,evidence,occurrences,active_seconds)
    values(current_date-2,${episode},${owner},${owner},${episode},'qualified_video','','','operational',4,1400)`;
  expect((await entries('ranking=plays&medium=watch&evidence=observed'))[0]).toEqual([series,'4 plays']);
  expect((await entries('ranking=time&medium=watch'))[0]).toEqual([series,'23m']);
  await expect(entries(all+'ranking=invalid')).rejects.toThrow('Invalid analytics ranking');
});

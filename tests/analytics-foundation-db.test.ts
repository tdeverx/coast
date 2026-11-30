import { beforeAll, expect, test } from 'bun:test';
import { getSql } from '../src/lib/server/db';
import { analyticsPolicy, changeAnalyticsPolicy } from '../src/lib/analytics/policy.server';
import { recordObservations } from '../src/lib/analytics/events.server';
import { maintainAnalytics } from '../src/lib/analytics/maintenance.server';
import type { AnalyticsObservation } from '../src/lib/analytics/observations';

const run=test.skipIf(process.env.COAST_DB_TEST!=='1');
const user=crypto.randomUUID(),other=crypto.randomUUID(),work=crypto.randomUUID(),session=crypto.randomUUID();
const instance=crypto.randomUUID(),connection=crypto.randomUUID(),item=crypto.randomUUID(),source=crypto.randomUUID(),viewing=crypto.randomUUID(),request=crypto.randomUUID();
const observation=(type:AnalyticsObservation['type'],extra:Partial<AnalyticsObservation>={}):AnalyticsObservation=>({
  id:crypto.randomUUID(),sessionId:session,type,occurredAt:new Date().toISOString(),...extra,
});
beforeAll(async()=>{
  if(process.env.COAST_DB_TEST!=='1')return;
  const db=getSql();
  await db`insert into users(id,username) values(${user},'analytics-one'),(${other},'analytics-two')`;
  await db`insert into media(id,kind,title) values(${work},'movie','Analytics film')`;
  await db`insert into provider_instances(id,provider,name,base_url) values(${instance},'jellyfin','Analytics fixture','https://example.invalid')`;
  await db`insert into provider_connections(id,user_id,instance_id) values(${connection},${user},${instance})`;
  await db`insert into provider_items(id,instance_id,media_id,external_id,kind) values(${item},${instance},${work},'item','movie')`;
  await db`insert into availability(id,user_id,connection_id,provider_item_id,media_id,source_id,state)
    values(${source},${user},${connection},${item},${work},'source','available')`;
  await db`insert into playback_sessions(id,user_id,media_id,connection_id,provider_item_id,source_id,delivery,stream_path,expires_at,created_at,duration_seconds)
    values(${viewing},${user},${work},${connection},${item},'source','direct','/fixture',now()+interval '1 day',now()-interval '8 minutes',600)`;
  await db`insert into media_requests(id,user_id,media_id,instance_id,state) values(${request},${user},${work},${instance},'pending')`;
});

run('opt-in baselines, requester-specific readiness, deduplicated playback and persisted discovery outcomes',async()=>{
  const db=getSql();
  expect((await analyticsPolicy()).enabled).toBe(false);
  expect((await recordObservations({userId:user},[observation('detail_open',{workId:work})])).enabled).toBe(false);
  await changeAnalyticsPolicy({enabled:true});
  await db`update media_requests set state='available',playback_verified_source_id=${source} where id=${request}`;
  const history=await db`select state,initial,is_playable from analytics_request_history order by observed_at`;
  expect([...history]).toEqual([{state:'pending',initial:true,is_playable:false},{state:'available',initial:false,is_playable:true}]);
  const open=observation('detail_open',{workId:work});
  const coverage=observation('play_coverage',{workId:work,viewingId:viewing,durationSeconds:600,intervals:[[0,120],[100,140],[420,450]]});
  expect((await recordObservations({userId:other},[coverage])).accepted).toBe(0);
  expect((await recordObservations({userId:user},[open,coverage])).accepted).toBe(2);
  expect((await recordObservations({userId:user},[open,coverage])).accepted).toBe(0);
  expect((await db`select intervals::text as pieces from analytics_coverage`)[0].pieces).toBe('{[0,140),[420,450)}');
  const search=observation('search',{query:'film https://fixture.invalid/?token=guest-secret',resultState:'pending',surface:'search'});
  const settled=observation('search_result',{parentId:search.id,resultState:'complete',resultCount:0,surface:'search'});
  await recordObservations({userId:user},[search]);
  expect((await db`select query from analytics_events where id=${search.id}`)[0].query).toBe('film [link]');
  await maintainAnalytics();
  await recordObservations({userId:other},[settled]);
  expect((await db`select result_state from analytics_events where id=${search.id}`)[0].result_state).toBe('pending');
  await recordObservations({userId:user},[{...settled,id:crypto.randomUUID()}]);
  await maintainAnalytics();
  expect((await db`select occurrences from analytics_daily where kind='search_zero'`)[0].occurrences).toBe(1);
  expect((await db`select occurrences from analytics_daily where kind='detail_open'`)[0].occurrences).toBe(1);
  expect((await db`select mature from analytics_discovery_outcomes`)[0].mature).toBe(false);
  // Seven-day discovery derives from corrected dated evidence even after the raw detail has expired.
  await db`update analytics_periods set started_at=now()-interval '10 days'`;
  await db`update analytics_openings set opened_at=now()-interval '9 days',day=current_date-9`;
  await db`update analytics_request_history set observed_at=now()-case when initial then interval '10 days' else interval '9 days' end`;
  const late=crypto.randomUUID();
  await db`insert into analytics_facts(kind,source_id,user_id,work_id,occurred_at,date_known,provenance,observed)
    values('watch',${late},${user},${work},now()-interval '8 days',true,'trakt',false)`;
  expect({...((await db`select mature,observed,reported from analytics_discovery_outcomes`)[0])}).toEqual({mature:true,observed:false,reported:true});
  await db`delete from analytics_facts where kind='watch' and source_id=${late}`;
  expect((await db`select reported from analytics_discovery_outcomes`)[0].reported).toBe(false);
  const durable=crypto.randomUUID(),pausedNew=crypto.randomUUID();
  await db`insert into tracking_events(id,user_id,media_id,source,action,occurred_at)
    values(${durable},${user},${work},'trakt','watch',now()-interval '8 days')`;
  await db`update playback_sessions set created_at=now()-interval '8 days',played_seconds=125 where id=${viewing}`;
  await maintainAnalytics();
  expect((await db`select observed,reported from analytics_discovery_outcomes`)[0]).toMatchObject({observed:true,reported:true});
  await changeAnalyticsPolicy({enabled:false,retentionDays:1});
  // A pending correction is still applied while paused. A newly imported record is only picked up on re-enable.
  await db`update tracking_events set occurred_at_known=false where id=${durable}`;
  await db`insert into tracking_events(id,user_id,media_id,source,action,occurred_at,rewatch)
    values(${pausedNew},${user},${work},'trakt','watch',now(),true)`;
  await db`delete from playback_sessions where id=${viewing}`;
  expect((await db`select count(*)::int n from analytics_retained_facts where source_id=${viewing}`)[0].n).toBe(0);
  await maintainAnalytics();
  expect((await db`select count(*)::int n from analytics_facts where source_id in (${viewing},${pausedNew})`)[0].n).toBe(0);
  expect((await db`select date_known from analytics_facts where source_id=${durable}`)[0].date_known).toBe(false);
  expect((await db`select active_seconds,occurrences from analytics_daily where kind='qualified_video'`)[0]).toMatchObject({active_seconds:125,occurrences:1});
  expect((await db`select kind from analytics_daily where subject_key=${request} and work_id=${work} order by kind`).map((x:{kind:string})=>x.kind)).toEqual(['request_play_30','request_play_7']);
  expect((await db`select observed,reported from analytics_discovery_outcomes`)[0]).toMatchObject({observed:true,reported:false});
  await db`delete from tracking_events where id=${durable}`;
  await maintainAnalytics();
  expect((await db`select count(*)::int n from analytics_facts where source_id=${durable}`)[0].n).toBe(0);
  await db`update analytics_events set occurred_at=now()-interval '3 days'`;
  expect((await db`select count(*)::int n from analytics_retained_events`)[0].n).toBe(0);
  await maintainAnalytics();
  expect((await db`select count(*)::int n from analytics_events`)[0].n).toBe(0);
  expect((await db`select count(*)::int n from analytics_openings`)[0].n).toBe(1);
  await db`delete from media_requests where id=${request}`;
  expect((await db`select count(*)::int n from analytics_daily where request_id=${request}`)[0].n).toBe(0);
  await db`delete from users where id=${user}`;
  expect((await db`select count(*)::int n from analytics_daily where user_id=${user}`)[0].n).toBe(0);
  expect((await db`select count(*)::int n from analytics_openings`)[0].n).toBe(0);
});

run('TV snapshots fence request quality, selected regular seasons, future episodes and access loss',async()=>{
  const db=getSql(), requester=crypto.randomUUID(), link=crypto.randomUUID(), show=crypto.randomUUID(), scopedRequest=crypto.randomUUID();
  await db`insert into users(id,username) values(${requester},'analytics-tv')`;
  await db`insert into provider_connections(id,user_id,instance_id) values(${link},${requester},${instance})`;
  await db`insert into media(id,kind,title) values(${show},'show','TV fixture')`;
  await db`insert into shows(media_id) values(${show}) on conflict do nothing`;
  const episodes=Array.from({length:5},()=>crypto.randomUUID());
  let proof='';
  for (const [index,episode] of episodes.entries()) {
    await db`insert into media(id,kind,title,release_date) values(${episode},'episode','Episode',current_date+${index===4?3:-3}::int)`;
    const season=index===2?0:index===3?2:1;
    await db`insert into episodes(media_id,show_id,season_number,episode_number,is_special)
      values(${episode},${show},${season},${index+1},${season===0})`;
    if(index===4)continue;
    const item=crypto.randomUUID(),availability=crypto.randomUUID();
    await db`insert into provider_items(id,instance_id,media_id,external_id,kind) values(${item},${instance},${episode},${episode},'episode')`;
    await db`insert into availability(id,user_id,connection_id,provider_item_id,media_id,source_id,state,source,width)
      values(${availability},${requester},${link},${item},${episode},'source','available','{"coastPlaybackState":"ready"}',${index===1?1920:3840})`;
    if(!index)proof=availability;
  }
  // A title which already has a source when collection begins has no known first playable time.
  await db`insert into media_requests(id,user_id,media_id,instance_id,state,is_4k,seasons,playback_verified_source_id)
    values(${scopedRequest},${requester},${show},${instance},'available',true,array[1],${proof})`;
  await changeAnalyticsPolicy({enabled:true});
  const [baseline]=await db`select *,to_json(eligible_episode_ids) eligible,to_json(playable_episode_ids) playable from analytics_request_history where request_id=${scopedRequest}`;
  expect(baseline.initial).toBe(true);expect(baseline.is_playable).toBe(true);
  expect(baseline.eligible.sort()).toEqual(episodes.slice(0,2).sort());expect(baseline.playable).toEqual([episodes[0]]);
  await db`update provider_connections set status='disconnected' where id=${link}`;
  await maintainAnalytics();
  const [lost]=await db`select is_playable from analytics_request_history where request_id=${scopedRequest} order by observed_at desc limit 1`;
  expect(lost.is_playable).toBe(false);
});

run('provider identities resolve only for a unique authorized source and retained signals can gain a later match',async()=>{
  const db=getSql(), owner=crypto.randomUUID(),guest=crypto.randomUUID(),musicConnection=crypto.randomUUID();
  const book=crypto.randomUUID(),comic=crypto.randomUUID(),track=crypto.randomUUID(),secondTrack=crypto.randomUUID(),game=crypto.randomUUID(),igdb=crypto.randomUUID(),musicId=crypto.randomUUID();
  await db`insert into users(id,username,settings) values(${owner},'analytics-mapping','{"featurePermissions":{"game":true,"music":true}}')`;
  await db`insert into provider_connections(id,user_id,instance_id) values(${musicConnection},${owner},${instance})`;
  await db`insert into works(id,category,kind) values(${book},'book','book'),(${comic},'comic','comic'),(${track},'music','track'),(${secondTrack},'music','track'),(${game},'game','game')`;
  await db`insert into music_works(id,title,kind) values(${track},'Music','track'),(${secondTrack},'Other music','track')`;
  await db`insert into games(id,title) values(${game},'Game')`;
  await db`insert into reading_works(id,provider,external_id,kind,title,source_url) values
    (${book},'openlibrary','OL287W','book','Book','https://example.invalid'),(${comic},'comic-vine','4000-287','comic','Issue','https://example.invalid')`;
  await db`delete from work_identifiers where work_id in (${book},${comic})`;
  const bookKey='openlibrary:OL287W',comicKey='comic-vine:4000-287';
  const visits=[observation('detail_open',{mediaKey:bookKey}),observation('detail_open',{mediaKey:comicKey})];
  await recordObservations({userId:owner},visits);
  await db`insert into work_identifiers(work_id,external_id,provider,kind) values(${comic},'4000-287','comic-vine','comic')`;
  await maintainAnalytics();
  expect((await db`select work_id from analytics_events where id=${visits[1].id}`)[0].work_id).toBe(comic);
  expect((await db`select subject_key,work_id from analytics_daily where subject_key=${bookKey}`)[0].work_id).toBeNull();
  await db`insert into work_identifiers(work_id,external_id,provider,kind) values(${book},'OL287W','openlibrary','book')`;
  await recordObservations({userId:owner},[observation('select',{mediaKey:bookKey})]);
  await maintainAnalytics();
  expect((await db`select work_id from analytics_events where id=${visits[0].id}`)[0].work_id).toBe(book);
  expect((await db`select count(*)::int n from analytics_daily where subject_key=${bookKey}`)[0].n).toBe(0);
  expect((await db`select occurrences from analytics_daily where user_id=${owner} and work_id=${book} and kind='detail_open'`)[0].occurrences).toBe(1);
  expect((await db`select count(*)::int n from analytics_openings where user_id=${owner} and work_id=${book}`)[0].n).toBe(1);
  await db`insert into provider_instances(id,provider,name,base_url,credentials) values(${igdb},'igdb','Mapping fixture','https://example.invalid','fixture')`;
  await db`insert into game_external_ids(game_id,provider,external_id) values(${game},'igdb','287')`;
  await db`insert into provider_items(instance_id,external_id,media_id,kind) values(${instance},${musicId},${track},'track')`;
  const musicKey='music:'+musicConnection+':'+musicId.replaceAll('-','').toUpperCase();
  const keyEvent=(mediaKey:string)=>observation('detail_open',{mediaKey});
  const candidates=[keyEvent(musicKey),keyEvent('igdb:'+igdb+':287'),keyEvent('igdb:'+instance+':287'),keyEvent('reading-group:'+crypto.randomUUID())];
  await recordObservations({userId:owner},candidates);
  for(const [index,value] of [track,game,null,null].entries()) {
    expect((await db`select work_id from analytics_events where id=${candidates[index].id}`)[0].work_id).toBe(value);
  }
  // A provisioned library-only account can contribute a verified source it is actually allowed to see.
  const remote=crypto.randomUUID().replaceAll('-','');
  const [{generation}]=await db`update provider_connections set external_user_id=${remote} where id=${musicConnection} returning account_generation::text generation`;
  await db`insert into onboarding_provisioning(user_id,authority_instance_id,account_generation,folders,remote_id,state)
    values(${owner},${instance},${generation},'[]',${remote},'complete')`;
  await db`insert into sync_checkpoints(connection_id,kind,cursor,completed_at) values(${musicConnection},'jellyfin-seed',${generation},now())`;
  await db`insert into availability(user_id,connection_id,media_id,provider_item_id,verified_at)
    select ${owner},${musicConnection},${track},id,now() from provider_items where instance_id=${instance} and external_id=${musicId}`;
  await db`update users set access_defaults='{"libraryOnly":true}' where id=${owner}`;
  expect((await db`select coast_category_enabled(${owner}::uuid,'music') as category,
    exists(select 1 from coast_managed_catalogue(${owner}::uuid)) as provisioned,
    coast_managed_work_visible(${owner}::uuid,${track}::uuid) as visible`)[0]).toMatchObject({category:true,provisioned:true,visible:true});
  expect((await recordObservations({userId:owner,libraryOnly:true},[keyEvent(musicKey),keyEvent(bookKey)])).accepted).toBe(1);
  await db`update users set access_defaults='{}' where id=${owner}`;
  const foreign=keyEvent(musicKey),anonymous=keyEvent(musicKey);
  await recordObservations({userId:other},[foreign]);await recordObservations({userId:null,guestId:guest},[anonymous]);
  expect((await db`select count(*)::int n from analytics_events where id in (${foreign.id},${anonymous.id}) and work_id is null`)[0].n).toBe(2);
  expect((await recordObservations({userId:other,libraryOnly:true},[keyEvent(musicKey),keyEvent(bookKey)])).accepted).toBe(0);
  // A contradictory normalized Jellyfin GUID or an Open Library ID asserted for both kinds is not a verified match.
  await db`insert into provider_items(instance_id,external_id,media_id,kind) values(${instance},${musicId.replaceAll('-','')},${secondTrack},'track')`;
  await db`insert into work_identifiers(work_id,external_id,provider,kind) values(${comic},'OL287W','openlibrary','comic')`;
  const ambiguous=[keyEvent(musicKey),keyEvent(bookKey)];await recordObservations({userId:owner},ambiguous);
  expect((await db`select count(*)::int n from analytics_events where id in (${ambiguous[0].id},${ambiguous[1].id}) and work_id is null`)[0].n).toBe(2);
});

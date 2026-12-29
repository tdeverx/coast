import {progressData} from '../src/lib/server/queries/progress';
import {beforeAll,afterAll,test,expect} from 'bun:test';
import {getSql} from '../src/lib/server/db';
import {friends,requestFriend,changeFriend,react,recommend,recommendations,respondRecommendation} from '../src/lib/social/service.server';
import {activityFeed,workSocial,reactionSummary} from '../src/lib/social/queries.server';
import {canView} from '../src/lib/social/privacy.server';
import {startCheckin,cancelCheckin,finishCheckin,completeCheckin} from '../src/lib/social/presence.server';
import {friendInsights} from '../src/lib/social/insights.server';
import {profileUser} from '../src/lib/server/queries/profile-user';
import {reconcileProviderValue} from '../src/lib/sync/values.server';
import {track} from '../src/lib/core/tracking/service.server';
import {addListItem} from '../src/lib/core/lists/service.server';
const run=process.env.COAST_DB_TEST==='1'?test:test.skip;
const ids=[crypto.randomUUID(),crypto.randomUUID(),crypto.randomUUID()],work=crypto.randomUUID(),prefix='social-'+crypto.randomUUID().slice(0,8);let friendId:string;
beforeAll(async()=>{if(process.env.COAST_DB_TEST!=='1')return;const db=getSql();for(let i=0;i<ids.length;i++)await db`insert into users(id,username) values(${ids[i]},${prefix+'-'+i})`;await db`insert into works(id,category,kind) values(${work},'screen','movie')`;await db`insert into media(id,kind,title,runtime_minutes,genres) values(${work},'movie','Social fixture',1,array['Drama'])`;});
afterAll(async()=>{if(process.env.COAST_DB_TEST!=='1')return;const db=getSql();await db`delete from users where id in ${db(ids)}`;await db`delete from media where id=${work}`;await db`delete from works where id=${work}`;});
run('case-insensitive requests are deduplicated and default sharing is friends only',async()=>{
 expect(await canView(ids[0],ids[1],'activity')).toBe(false);
 const requests=await Promise.all([requestFriend(ids[0],{username:(prefix+'-1').toUpperCase()}),requestFriend(ids[0],{username:prefix+'-1'})]);
 expect(requests[0].id).toBe(requests[1].id);friendId=requests[0].id;
 expect((await friends(ids[0],1,'pending')).map(friend=>friend.id)).toEqual([friendId]);
 expect((await profileUser(prefix+'-1',ids[0])).canCompareTaste).toBe(false);
 expect(await friends(ids[0],1,'accepted')).toHaveLength(0);
 await expect(changeFriend(ids[0],friendId,{action:'accept'})).rejects.toThrow();
 await changeFriend(ids[1],friendId,{action:'accept'});expect(await canView(ids[0],ids[1],'activity')).toBe(true);
 expect(await friends(ids[0],1,'pending')).toHaveLength(0);
 expect((await friends(ids[0],1,'accepted')).map(friend=>friend.id)).toEqual([friendId]);
 expect((await profileUser(prefix+'-1',ids[0])).canCompareTaste).toBe(true);
 expect((await profileUser(prefix+'-1',ids[2])).canCompareTaste).toBe(false);
 expect(await canView(ids[0],null,'activity')).toBe(false);
});
run('canonical activity appears once and private categories cannot leak through indicators',async()=>{
 await track(ids[0],{mediaId:work,action:'watch',sourceEventId:'social-fixture-watch'});
 await track(ids[0],{mediaId:work,action:'watch',sourceEventId:'social-fixture-watch'});
 const feed=await activityFeed(ids[1]);expect(feed.events.filter(e=>e.workId===work)).toHaveLength(1);
 expect((await workSocial(ids[1],[work]))[work].total).toBe(1);
 await getSql()`update users set settings=jsonb_set(settings,'{social}',${{audience:'friends',categories:{screen:'private'}}}::jsonb) where id=${ids[0]}`;
 expect((await activityFeed(ids[1])).events.filter(e=>e.workId===work)).toHaveLength(0);
 expect((await workSocial(ids[1],[work]))[work].total).toBe(0);
 await getSql()`update users set settings='{}'::jsonb where id=${ids[0]}`;
});
run('reaction replacement and recommendation responses retain one durable result',async()=>{
 await react(ids[0],{targetKind:'work',targetId:work,emoji:'❤️'});await react(ids[0],{targetKind:'work',targetId:work,emoji:'🔥'});
 const reactions=await getSql()`select emoji from social_reactions where user_id=${ids[0]} and target_id=${work}`;expect(reactions).toHaveLength(1);expect(reactions[0].emoji).toBe('🔥');
 const rec=await recommend(ids[0],{recipientId:ids[1],workId:work});expect((await recommend(ids[0],{recipientId:ids[1],workId:work,note:' Watch it. '})).id).toBe(rec.id);
 await recommend(ids[0],{recipientId:ids[1],workId:work});await expect(recommend(ids[0],{recipientId:ids[1],workId:work,note:'a'.repeat(201)})).rejects.toThrow();
 expect((await recommendations(ids[1])).find(item=>item.id===rec.id)?.note).toBe('Watch it.');
 expect((await recommendations(ids[0])).find(item=>item.id===rec.id)?.username).toBe(prefix+'-1');
 expect((await recommendations(ids[1])).find(item=>item.id===rec.id)?.username).toBe(prefix+'-0');
 await respondRecommendation(ids[1],rec.id,{action:'save'});await respondRecommendation(ids[1],rec.id,{action:'save'});
 expect((await getSql()`select watchlist from tracking_state where user_id=${ids[1]} and media_id=${work}`)[0].watchlist).toBe(true);
});
run('reading shares ordinary social actions and lists while retaining subtype gates and rejecting playback playlists',async()=>{
 const db=getSql(),readingIds=[crypto.randomUUID(),crypto.randomUUID()],listId=crypto.randomUUID(),playlistId=crypto.randomUUID();
 const [settings]=await db`select value from system_settings where key='coast'`;
 await db`insert into system_settings(key,value) values('coast',${{...settings?.value,experimentalBooks:true,experimentalComics:true}}::jsonb) on conflict(key) do update set value=excluded.value`;
 await db`insert into works(id,category,kind) values(${readingIds[0]},'book','book'),(${readingIds[1]},'comic','comic')`;
 await db`insert into lists(id,user_id,name,playlist) values(${listId},${ids[0]},'Reading list',false),(${playlistId},${ids[0]},'Playback list',true)`;
 try{
  for(const id of readingIds){
   const recommendation=await recommend(ids[0],{recipientId:ids[1],workId:id});
   expect((await recommend(ids[0],{recipientId:ids[1],workId:id})).id).toBe(recommendation.id);
   await react(ids[0],{targetKind:'work',targetId:id,emoji:'❤️'});
   const [activity]=await db`insert into social_activity(user_id,work_id,source_key,event_kind,section,source,occurred_at) values(${ids[0]},${id},${'reading-social:'+id},'collect','collection','coast',now()) returning id`;
   await react(ids[1],{targetKind:'activity',targetId:activity.id,emoji:'🔥'});
   expect(await db`select target_id from social_reactions where target_id in (${id}::uuid,${activity.id}::uuid)`).toHaveLength(2);
   expect((await reactionSummary(ids[0],'work',[id]))[id].map(reaction=>reaction.emoji)).toEqual(['❤️']);
   expect(await db`select id from social_recommendations where work_id=${id}`).toHaveLength(1);
   await db`update users set settings=${{social:{categories:{book:'private',comic:'private'}}}}::jsonb where id=${ids[0]}`;
   expect((await reactionSummary(ids[1],'work',[id]))[id]).toEqual([]);
   await expect(react(ids[1],{targetKind:'activity',targetId:activity.id,emoji:'❤️'})).rejects.toMatchObject({status:404});
   await db`update users set settings='{}'::jsonb where id=${ids[0]}`;
   expect(await addListItem(ids[0],listId,id)).toMatchObject({added:true});
   await expect(addListItem(ids[0],playlistId,id)).rejects.toThrow('playback playlist');
  }
  expect(await db`select id from list_items where list_id=${listId}`).toHaveLength(2);
  expect(await db`select id from list_items where list_id=${playlistId}`).toHaveLength(0);
  expect(await db`select id from notifications where data->>'workId' in ${db(readingIds)}`).toHaveLength(4);
  await db`update system_settings set value=value || ${ {experimentalBooks:false,experimentalComics:false} }::jsonb where key='coast'`;
  for(const id of readingIds){
   await expect(recommend(ids[0],{recipientId:ids[1],workId:id})).rejects.toMatchObject({status:404});
   await expect(react(ids[0],{targetKind:'work',targetId:id,emoji:'🔥'})).rejects.toMatchObject({status:404});
   expect((await reactionSummary(ids[0],'work',[id]))[id]).toEqual([]);
   expect((await recommendations(ids[0])).some(item=>item.workId===id)).toBe(false);
   const [pending]=await db`select id from social_recommendations where work_id=${id}`;
   await expect(respondRecommendation(ids[1],pending.id,{action:'save'})).rejects.toMatchObject({status:404});
  }
 }finally{
  await db`delete from lists where id in (${listId}::uuid,${playlistId}::uuid)`;
  await db`delete from notifications where data->>'workId' in ${db(readingIds)}`;
  await db`update users set settings='{}'::jsonb where id=${ids[0]}`;
  await db`delete from works where id in ${db(readingIds)}`;
  if(settings)await db`update system_settings set value=${settings.value}::jsonb where key='coast'`;
  else await db`delete from system_settings where key='coast'`;
 }
});
run('check-in cancellation and repeated completion cannot manufacture extra watches',async()=>{
 const c=await startCheckin(ids[2],{workId:work});await cancelCheckin(ids[2],c.id);await completeCheckin(ids[2],c.id);
 expect((await getSql()`select id from tracking_events where user_id=${ids[2]} and action='watch'`)).toHaveLength(0);
 const next=await startCheckin(ids[2],{workId:work});await getSql()`update social_checkins set expires_at=now()-interval '1 second' where id=${next.id}`;
 await Promise.all([completeCheckin(ids[2],next.id),completeCheckin(ids[2],next.id)]);
 expect((await getSql()`select id from tracking_events where user_id=${ids[2]} and action='watch'`)).toHaveLength(1);
});
run('check-in uses an accessible Jellyfin file duration before falling back to the show runtime',async()=>{
 const db=getSql(),show=crypto.randomUUID(),episode=crypto.randomUUID(),instance=crypto.randomUUID(),
  connection=crypto.randomUUID(),providerItem=crypto.randomUUID();
 await db`insert into media(id,kind,title,runtime_minutes) values(${show},'show','Runtime fixture',42),(${episode},'episode','Runtime episode',null)`;
 await db`insert into shows(media_id) values(${show})`;
 await db`insert into episodes(media_id,show_id,season_number,episode_number) values(${episode},${show},1,1)`;
 await db`insert into provider_instances(id,provider,name,base_url) values(${instance},'jellyfin','Runtime fixture','https://runtime.invalid')`;
 await db`insert into provider_connections(id,user_id,instance_id,status,external_user_id) values(${connection},${ids[2]},${instance},'connected','runtime-fixture')`;
 await db`insert into provider_items(id,instance_id,media_id,external_id,kind) values(${providerItem},${instance},${episode},'episode','episode')`;
 await db`insert into availability(user_id,connection_id,media_id,provider_item_id,duration_seconds) values(${ids[2]},${connection},${episode},${providerItem},1950)`;
 try {
  for(const [viewer,seconds] of [[ids[2],1950],[ids[1],2520]] as const){
   const before=Date.now();
   const checkin=await startCheckin(viewer,{workId:episode});
   expect(checkin.expiresAt.getTime()).toBeGreaterThanOrEqual(before+seconds*1000);
   expect(checkin.expiresAt.getTime()).toBeLessThanOrEqual(Date.now()+seconds*1000);
   await cancelCheckin(viewer,checkin.id);
  }
  await db`update media set runtime_minutes=null where id=${show}`;
  await db`update provider_connections set status='disconnected' where id=${connection}`;
  const manual=await startCheckin(ids[2],{workId:episode});
  expect(manual.mode).toBe('manual');
  await finishCheckin(ids[2],manual.id);
  expect(await db`select id from social_activity where user_id=${ids[2]} and work_id=${episode} and event_kind='checkin'`).toHaveLength(1);
  expect(await db`select id from tracking_events where user_id=${ids[2]} and media_id=${episode} and action='watch'`).toHaveLength(0);
 } finally {
  await db`delete from social_checkins where work_id=${episode}`;
  await db`delete from provider_instances where id=${instance}`;
  await db`delete from works where id=${episode}`;
  await db`delete from works where id=${show}`;
 }
});
run('imported watches remain ordinary dated activity without exposing private members',async()=>{
 const db=getSql(),batch='social-import-'+crypto.randomUUID();
 for(let i=0;i<21;i++)await db`insert into social_activity(user_id,work_id,source_key,event_kind,section,source,batch_key,occurred_at) values(${ids[0]},${work},${batch+':'+i},'watch','activity','trakt',${batch},now()-interval '2 years')`;
 try{
  const imports=(await activityFeed(ids[1])).events.filter(e=>e.workId===work && new Date(e.occurredAt).getFullYear()===new Date().getFullYear()-2);
  expect(imports).toHaveLength(21);expect(imports.every(e=>e.eventKind==='watch'&&e.count===1)).toBe(true);
  await db`update users set settings=${{social:{sections:{activity:'private'}}}}::jsonb where id=${ids[0]}`;
  expect((await activityFeed(ids[1])).events.filter(e=>e.workId===work && new Date(e.occurredAt).getFullYear()===new Date().getFullYear()-2)).toHaveLength(0);
 }finally{await db`delete from social_activity where batch_key=${batch}`;await db`update users set settings='{}'::jsonb where id=${ids[0]}`;}
});
run('private favourites do not erase an independently shared collection relationship',async()=>{
 const db=getSql();
 await track(ids[0],{mediaId:work,action:'collect',value:true});
 await track(ids[0],{mediaId:work,action:'favourite',value:true});
 await db`update users set settings=${{social:{sections:{favourites:'private',collection:'friends',activity:'private',ratings:'private',progress:'private'}}}}::jsonb where id=${ids[0]}`;
 try{expect((await workSocial(ids[1],[work]))[work].total).toBe(1);}
 finally{await db`update users set settings='{}'::jsonb where id=${ids[0]}`;}
});
run('taste and overlap respect privacy and reaction reads retain only one selection',async()=>{
 const result=await friendInsights(ids[1],ids[0]);
 const movie=result.media.find(m=>m.medium==='movies')!;
 expect(movie.overlap.shared).toContain(work);expect(movie.score).toBeNull();
 const summary=await reactionSummary(ids[0],'work',[work]);
 expect(summary[work].filter(r=>r.mine).map(r=>r.emoji)).toEqual(['🔥']);
 await getSql()`update users set settings=${{social:{sections:{insights:'private'}}}}::jsonb where id=${ids[0]}`;
 try{
  expect((await profileUser(prefix+'-0',ids[1])).canCompareTaste).toBe(false);
  await expect(friendInsights(ids[1],ids[0])).rejects.toThrow();
 }
 finally{await getSql()`update users set settings='{}'::jsonb where id=${ids[0]}`;}
});
run('shared episode ratings count once per series and retain granular overlap',async()=>{
 const db=getSql(),show=crypto.randomUUID(),episodes=Array.from({length:8},()=>crypto.randomUUID());
 try{
  await db`insert into media(id,kind,title) values(${show},'show','Series taste fixture')`;
  await db`insert into shows(media_id) values(${show})`;
  await db`insert into media(id,kind,title) select unnest(${db.array(episodes,'UUID')}),'episode','Episode taste fixture'`;
  await db`insert into episodes(media_id,show_id,season_number,episode_number)
   select id,${show},1,pos from unnest(${db.array(episodes,'UUID')}) with ordinality as e(id,pos)`;
  for(const user of ids.slice(0,2)){
   await db`insert into ratings(user_id,media_id,value) select ${user},unnest(${db.array(episodes,'UUID')}),5`;
  }
  const tv=(await friendInsights(ids[1],ids[0],{medium:'tv'})).media.find(row=>row.medium==='tv')!;
  expect(tv.overlap.shared).toEqual(expect.arrayContaining(episodes));
  expect(tv.signals.ratings).toMatchObject({shared:1,score:null});
  await db`update users set settings='{"social":{"sections":{"ratings":"private"}}}' where id=${ids[0]}`;
  const hidden=(await friendInsights(ids[1],ids[0],{medium:'tv'})).media.find(row=>row.medium==='tv')!;
  expect(hidden.signals.ratings.shared).toBe(0);
 }finally{
  await db`update users set settings='{}' where id=${ids[0]}`;
  await db`delete from works where id=any(${db.array([...episodes,show],'UUID')}::uuid[])`;
 }
});
run('a live response from a replaced account cannot write tracking or baselines',async()=>{
 const db=getSql(),instance=crypto.randomUUID(),connection=crypto.randomUUID();
 await db`insert into provider_instances(id,provider,name,base_url) values(${instance},'trakt','Social account generation fixture','https://fixture.invalid')`;
 await db`insert into provider_connections(id,user_id,instance_id,status) values(${connection},${ids[2]},${instance},'connected')`;
 try{
  await expect(reconcileProviderValue(ids[2],connection,work,'history',{value:true},{accountGeneration:crypto.randomUUID(),apply:()=>{throw Error('A stale response reached tracking.');}})).rejects.toThrow('connected account changed');
  expect(await db`select id from sync_values where connection_id=${connection}`).toHaveLength(0);
 }finally{await db`delete from provider_instances where id=${instance}`;}
});
run('collecting a parent carries its visible relationship to child indicators',async()=>{
 const db=getSql(),parent=crypto.randomUUID();
 await db`insert into works(id,category,kind) values(${parent},'screen','collection')`;
 await db`insert into media(id,kind,title) values(${parent},'collection','Social parent fixture')`;
 await db`insert into media_relationships(parent_id,child_id,kind) values(${parent},${work},'contains')`;
 try{
  await track(ids[2],{mediaId:parent,action:'collect',value:true});
  const request=await requestFriend(ids[1],{username:prefix+'-2'});await changeFriend(ids[2],request.id,{action:'accept'});
  expect((await workSocial(ids[1],[work]))[work].friends.some(f=>f.userId===ids[2])).toBe(true);
 }finally{await db`delete from media where id=${parent}`;await db`delete from works where id=${parent}`;}
});
run('private profile wins and friend removal revokes derived access',async()=>{
 await getSql()`update users set settings=${{social:{audience:'private',sections:{activity:'public'}}}}::jsonb where id=${ids[0]}`;
 expect(await canView(ids[0],ids[1],'activity')).toBe(false);expect(await canView(ids[0],ids[0],'activity')).toBe(true);
 await getSql()`update users set settings=${{social:{audience:'friends',sections:{activity:'public'}}}}::jsonb where id=${ids[0]}`;
 expect(await canView(ids[0],null,'activity')).toBe(true);expect(await canView(ids[0],null,'ratings')).toBe(false);
 await changeFriend(ids[1],friendId,{action:'remove'});expect(await canView(ids[0],ids[1],'ratings')).toBe(false);
 await expect(recommend(ids[1],{recipientId:ids[0],workId:work})).rejects.toThrow();
});

run('Next recommendations survive notification dismissal and obey recipient, kind, availability and response filters',async()=>{
 const db=getSql();const rec=await recommend(ids[1],{recipientId:ids[2],workId:work});
 await db`delete from notifications where user_id=${ids[2]} and source_key=${'recommendation:'+rec.id}`;
 const result=await progressData(ids[2],{view:'recommendations'});
 expect(result.total).toBe(1);expect(result.items[0].id).toBe(work);
 expect(result.items[0].captionSubtitle).toBe(`Recommended by ${prefix}-1`);
 expect(result.items[0].recommendationIds).toEqual([rec.id]);
 expect((await progressData(ids[1],{view:'recommendations'})).items.some(item=>item.recommendationIds?.includes(rec.id))).toBe(false);
 expect((await progressData(ids[2],{view:'recommendations',kind:'show'})).total).toBe(0);
 expect((await progressData(ids[2],{view:'recommendations',scope:'available'})).total).toBe(0);
 await expect(progressData(ids[2],{view:'recommendations'},ids[1])).rejects.toThrow('private');
 await respondRecommendation(ids[2],rec.id,{action:'dismiss'});
 expect((await progressData(ids[2],{view:'recommendations'})).total).toBe(0);
});

run('Activity audience and type filters apply before paging without widening friend privacy',async()=>{
 const db=getSql(),actors=Array.from({length:4},()=>crypto.randomUUID()),[viewer,friend,privateFriend,stranger]=actors;
 try{
  for(const id of actors)await db`insert into users(id,username) values(${id},${'audience-'+id})`;
  for(const id of [friend,privateFriend])await db`insert into friendships(user_a,user_b,requested_by,state) values(least(${viewer}::uuid,${id}::uuid),greatest(${viewer}::uuid,${id}::uuid),${viewer},'accepted')`;
  await db`update users set settings=${{social:{audience:'private'}}}::jsonb where id=${privateFriend}`;
  await db`update users set settings=${{social:{audience:'public'}}}::jsonb where id=${stranger}`;
  const now=Date.now();
  for(let index=0;index<65;index++)await db`insert into social_activity(user_id,work_id,event_kind,section,source,source_key,occurred_at) values(${viewer},${work},'watch','activity','coast',${'audience-own-'+index},${new Date(now-index*1000)})`;
  for(const [index,id] of [friend,privateFriend,stranger].entries())await db`insert into social_activity(user_id,work_id,event_kind,section,source,source_key,occurred_at) values(${id},${work},'watch','activity','coast',${'audience-other-'+id},${new Date(now-100_000-index*1000)})`;
  await db`insert into social_activity(user_id,work_id,event_kind,section,source,source_key,occurred_at) values(${viewer},${work},'rating','ratings','coast','audience-rating',${new Date(now-200_000)})`;
  const all=await activityFeed(viewer,{category:'screen'});expect(all.events).toHaveLength(60);expect(all.hasMore).toBe(true);expect(all.events.every(event=>event.userId===viewer)).toBe(true);
  const friendsOnly=await activityFeed(viewer,{category:'screen',audience:'friends'});expect(friendsOnly.events.map(event=>event.userId)).toEqual([friend]);
  const publicProfile=await activityFeed(viewer,{category:'screen',profileId:stranger});
  expect(publicProfile.events.map(event=>event.userId)).toEqual([stranger]);
  expect((await activityFeed(viewer,{category:'screen',profileId:privateFriend})).events).toHaveLength(0);
  const mine=await activityFeed(viewer,{category:'screen',audience:'you',activityType:'consumed',mediaKind:'movie'});expect(mine.events).toHaveLength(60);expect(mine.hasMore).toBe(true);expect(mine.events.every(event=>event.userId===viewer)).toBe(true);
  const next=await activityFeed(viewer,{category:'screen',audience:'you',activityType:'consumed',mediaKind:'movie',...mine.next!});expect(next.events).toHaveLength(5);expect(next.hasMore).toBe(false);
  const rated=await activityFeed(viewer,{category:'screen',audience:'you',activityType:'ratings'});expect(rated.events).toHaveLength(1);expect(rated.events[0].eventKind).toBe('rating');
  expect((await activityFeed(viewer,{category:'reading',audience:'friends'})).events).toHaveLength(0);
  await db`update users set settings=${{social:{audience:'private'}}}::jsonb where id=${friend}`;
  expect((await activityFeed(viewer,{category:'screen',audience:'friends'})).events).toHaveLength(0);
 }finally{await db`delete from users where id in ${db(actors)}`;}
});

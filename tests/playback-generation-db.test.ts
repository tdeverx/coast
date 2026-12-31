import type {PlaybackSegment,PlaybackChapter} from '../src/lib/playback/credits';
import {beforeAll,beforeEach,afterAll,test,expect,spyOn} from 'bun:test';
import {getDb,getSql} from '../src/lib/server/db';
import {ProviderQueueBusyError,providerRequestLimits,queueProviderRequest,requestPriority} from '../src/lib/server/security/request-priority';
import {handler} from '../src/lib/server/api/index.server';
import {getConfig,type CoastConfig} from '../src/lib/server/config';
import {encryptCredential} from '../src/lib/server/security/credentials';
import {startPlayback,playbackSegments,progressPlayback,streamPlayback} from '../src/lib/playback/service.server';
import {executeJellyfinScrobble} from '../src/lib/sync/jellyfin.server';
import {createRoom} from '../src/lib/playback/synced/service.server';
import * as connections from '../src/lib/providers/jellyfin/connection.server';
import * as queries from '../src/lib/server/queries/media';
import * as transport from '../src/lib/server/security/provider-fetch';
import type {MediaStream,PlaybackSource} from '../src/lib/providers/contracts';
const run=process.env.COAST_DB_TEST==='1'?test:test.skip;
const user=crypto.randomUUID(),instance=crypto.randomUUID(),connection=crypto.randomUUID(),movie=crypto.randomUUID(),track=crypto.randomUUID();
const browser={containers:['mp4','m4a'],videoCodecs:['h264'],audioCodecs:['aac'],nativeHls:false,hlsJs:true};
const deferred=()=>{let resolve!:()=>void;const promise=new Promise<void>(done=>resolve=done);return {promise,resolve};};
let config:CoastConfig,credential:string,onInfo:(signal?:AbortSignal)=>Promise<void>=async()=>{},onPresentation:()=>Promise<void>=async()=>{};
let onIdentity:(signal?:AbortSignal)=>Promise<void>=async()=>{};
let onCrop:(signal?:AbortSignal)=>Promise<void>=async()=>{};
let infos=0,relays=0,scrobbles:string[]=[],editionSources:PlaybackSource[]=[];
let markerSegments:PlaybackSegment[]=[],markerChapters:PlaybackChapter[]|undefined=[],onMarkers:()=>Promise<void>=async()=>{};
let alternateAudio:MediaStream[]=[], subtitleStreams:MediaStream[]=[], requestedAudio:{source?:string;index:number}[]=[];
let restore:()=>void=()=>{};
beforeAll(async()=>{
 if(process.env.COAST_DB_TEST!=='1')return;
 config=await getConfig();credential=await encryptCredential(JSON.stringify({accessToken:'synthetic-generation-token'}));
 const db=getSql();
 await db`INSERT INTO system_settings(key,value) VALUES('coast',${{...config,experimentalMusic:true,experimentalParties:true}}::jsonb) ON CONFLICT(key) DO UPDATE SET value=excluded.value`;
 await db`INSERT INTO users(id,username,role) VALUES(${user},${'generation-'+user},'admin')`;
 await db`INSERT INTO media(id,kind,title) VALUES(${movie},'movie','Generation fixture')`;
 await db`INSERT INTO works(id,category,kind) VALUES(${track},'music','track')`;
 await db`INSERT INTO music_works(id,kind,title,duration_seconds) VALUES(${track},'track','Generation audio',120)`;
 await db`INSERT INTO provider_instances(id,provider,name,base_url) VALUES(${instance},'jellyfin','Generation fixture','https://generation-fixture.invalid')`;
 await db`INSERT INTO provider_connections(id,user_id,instance_id,status,external_user_id,credentials) VALUES(${connection},${user},${instance},'connected','account-a',${credential})`;
 for(const [work,externalId,kind] of [[movie,'video-item','movie'],[track,'audio-item','track']]){
  const [item]=await db`INSERT INTO provider_items(instance_id,media_id,external_id,kind) VALUES(${instance},${work},${externalId},${kind}) RETURNING id`;
  await db`INSERT INTO availability(user_id,connection_id,media_id,provider_item_id,source_id,duration_seconds) VALUES(${user},${connection},${work},${item.id},'source',120)`;
 }
 const original=connections.getJellyfin,views=queries.mediaViews;
 const account=spyOn(connections,'getJellyfin').mockImplementation(async(uid,id)=>{
  const context=await original(uid,id);
  context.adapter.identity=async(_expected,signal)=>{await onIdentity(signal);return {id:'synthetic-server',name:'Fixture',version:'fixture'};};
  context.adapter.mediaSegments=async()=>{await onMarkers();return markerSegments;};
  context.adapter.playbackChapters=async()=>{if(!markerChapters)throw Error('Synthetic chapter outage');return markerChapters;};
  context.adapter.mediaCrop=async(_itemId,signal)=>{await onCrop(signal);return null;};
  context.adapter.playbackInfo=async(itemId,_userId,_capabilities,_maxBitrate,options)=>{
   infos++;await onInfo(options?.signal);
   if(options?.quality?.audioTrack!==undefined)requestedAudio.push({source:options.sourceId,index:options.quality.audioTrack});
   const audio=itemId==='audio-item';
   const source:PlaybackSource={id:'source',name:'Original',container:audio?'m4a':'mp4',bitrate:1_000_000,durationSeconds:120,directPlay:true,directStream:true,transcoding:true,transcodingUrl:`/${audio?'Audio':'Videos'}/${itemId}/master.m3u8`,raw:{},streams:audio?[{type:'Audio',codec:'aac',index:0}]:[{type:'Video',codec:'h264',index:0,width:1280,height:720},{type:'Audio',codec:'aac',index:1,isDefault:true,language:'eng'},...alternateAudio]};
   source.streams.push(...subtitleStreams);
   if(options?.quality?.audioTrack!==undefined){source.directPlay=false;source.defaultAudioStreamIndex=options.quality.audioTrack;}
   return {sources:[source,...editionSources],playSessionId:crypto.randomUUID()};
  };
  context.adapter.scrobble=async()=>{scrobbles.push(context.connection.externalUserId!);};
  return context;
 });
 const presentation=spyOn(queries,'mediaViews').mockImplementation(async(...args)=>{await onPresentation();return views(...args);});
 const relay=spyOn(transport,'secureProviderFetch').mockImplementation(async()=>{relays++;return new Response('synthetic',{headers:{'content-type':'video/mp4'}});});
 restore=()=>{account.mockRestore();presentation.mockRestore();relay.mockRestore();};
});
beforeEach(async()=>{
 if(process.env.COAST_DB_TEST!=='1')return;
 onIdentity=async()=>{};onInfo=async()=>{};onCrop=async()=>{};onPresentation=async()=>{};infos=0;relays=0;scrobbles=[];editionSources=[];
 alternateAudio=[];subtitleStreams=[];requestedAudio=[];markerSegments=[];markerChapters=[];onMarkers=async()=>{};
 const db=getSql();
 await db`DELETE FROM synced_rooms WHERE host_id=${user}`;
 await db`DELETE FROM playback_sessions WHERE user_id=${user}`;
 await db`DELETE FROM outbox_actions WHERE user_id=${user}`;
 await db`UPDATE provider_connections SET external_user_id='account-a',credentials=${credential},status='connected' WHERE id=${connection}`;
 await db`UPDATE availability SET state='available' WHERE connection_id=${connection}`;
});

run('Direct mode selects original audio without encoding and missing original audio enables preferred subtitles',async()=>{
 const db=getSql();
 alternateAudio=[{type:'Audio',codec:'aac',language:'jpn',index:3}];
 subtitleStreams=[{type:'Subtitle',codec:'srt',language:'fra',index:6},{type:'Subtitle',codec:'srt',language:'eng',index:7}];
 await db`INSERT INTO metadata_snapshots(media_id,provider,raw) VALUES(${movie},'tmdb',${{facts:{originalLanguage:'ja'}}}::jsonb)`;
 const [saved]=await db`select settings from users where id=${user}`;
 const [settings]=await db`select value from system_settings where key='coast'`;
 try{
  await db`update system_settings set value=value||'{"allowTranscoding":false,"subtitleDefault":"off"}'::jsonb where key='coast'`;
  await db`update users set settings=settings||'{"preferOriginalAudio":true,"subtitlesAlways":false,"subtitleLanguages":["en"]}'::jsonb where id=${user}`;
  const direct=await startPlayback(user,{mediaId:movie,browser,quality:{mode:'direct'}});
  expect(direct).toMatchObject({kind:'hls',quality:{mode:'relay',audioIndex:3,selection:{mode:'direct'}},defaultSubtitleIndex:null});
  expect(requestedAudio).toEqual([{source:'source',index:3}]);
  const manual=await startPlayback(user,{mediaId:movie,browser,quality:{mode:'direct',audioTrack:1}});
  expect(manual.quality).toMatchObject({audioIndex:1,mode:'relay'});
  expect(manual.defaultSubtitleIndex).toBeNull();
  alternateAudio=[{type:'Audio',codec:'opus',language:'jpn',index:3}];
  const incompatible=await startPlayback(user,{mediaId:movie,browser,quality:{mode:'direct'}});
  expect(incompatible).toMatchObject({kind:'direct',quality:{audioIndex:1},defaultSubtitleIndex:7});
  alternateAudio=[];
  const fallback=await startPlayback(user,{mediaId:movie,browser,quality:{mode:'direct'}});
  expect(fallback).toMatchObject({kind:'direct',quality:{audioIndex:1},defaultSubtitleIndex:7});
  const off=await startPlayback(user,{mediaId:movie,browser,quality:{mode:'direct'},subtitleIndex:-1});
  expect(off.defaultSubtitleIndex).toBeNull();
  const selected=await startPlayback(user,{mediaId:movie,browser,subtitleIndex:6});
  expect(selected.defaultSubtitleIndex).toBe(6);
  await db`update users set settings=settings||'{"preferOriginalAudio":false}'::jsonb where id=${user}`;
  expect((await startPlayback(user,{mediaId:movie,browser})).defaultSubtitleIndex).toBeNull();
  await db`update users set settings=settings||'{"preferOriginalAudio":true}'::jsonb where id=${user}`;
  await db`delete from metadata_snapshots where media_id=${movie} and provider='tmdb'`;
  expect((await startPlayback(user,{mediaId:movie,browser})).defaultSubtitleIndex).toBeNull();
 }finally{
  await db`delete from metadata_snapshots where media_id=${movie} and provider='tmdb'`;
  await db`update users set settings=${saved.settings}::jsonb where id=${user}`;
  await db`update system_settings set value=${settings.value}::jsonb where key='coast'`;
 }
});
afterAll(async()=>{
 if(process.env.COAST_DB_TEST!=='1')return;restore();const db=getSql();
 await db`DELETE FROM users WHERE id=${user}`;await db`DELETE FROM works WHERE id IN (${movie},${track})`;await db`DELETE FROM provider_instances WHERE id=${instance}`;
 await db`UPDATE system_settings SET value=${config}::jsonb WHERE key='coast'`;
});
const sessionRows=async():Promise<{id:string;state:string;account_generation:string|null}[]>=>getSql()<{id:string;state:string;account_generation:string|null}[]>`SELECT id,state,account_generation FROM playback_sessions WHERE user_id=${user}`;
async function replaceAccount(){await getSql()`UPDATE provider_connections SET external_user_id='account-b',credentials=${credential} WHERE id=${connection}`;}

run('original audio is preferred with targeted negotiation and an explicit track or opt-out overrides it',async()=>{
 const db=getSql();
 alternateAudio=[{type:'Audio',codec:'aac',language:'jpn',index:3},{type:'Audio',codec:'aac',language:'ja',index:4,title:'Japanese commentary'}];
 await db`INSERT INTO metadata_snapshots(media_id,provider,raw) VALUES(${movie},'tmdb',${{facts:{originalLanguage:'ja'}}}::jsonb)`;
 try{
  const automatic=await startPlayback(user,{mediaId:movie,browser});
  expect(automatic).toMatchObject({kind:'hls',quality:{audioIndex:3,selection:{}}});
  expect(requestedAudio).toEqual([{source:'source',index:3}]);
  const manual=await startPlayback(user,{mediaId:movie,browser,quality:{audioTrack:1}});
  expect(manual.quality).toMatchObject({audioIndex:1,selection:{audioTrack:1}});
  expect(requestedAudio.map(track=>track.index)).toEqual([3,1]);
  await db`update users set settings=settings||'{"preferOriginalAudio":false}'::jsonb where id=${user}`;
  const defaulted=await startPlayback(user,{mediaId:movie,browser});
  expect(defaulted).toMatchObject({kind:'direct',quality:{audioIndex:1,selection:{}}});
  expect(requestedAudio).toHaveLength(2);
 }finally{
  await db`delete from metadata_snapshots where media_id=${movie} and provider='tmdb'`;
  await db`update users set settings=settings-'preferOriginalAudio' where id=${user}`;
 }
});

for(const operation of ['identity','playbackInfo'] as const) {
 run(`saturated ${operation} preserves retryable 503 for video, music and shared playback`,async()=>{
  const origin=crypto.randomUUID(),abort=new AbortController(),release=deferred();
  const active=queueProviderRequest(origin,0,()=>release.promise);
  const waiting=Array.from({length:providerRequestLimits.perOrigin},()=>
   requestPriority.run(0,()=>queueProviderRequest(origin,0,async()=>{},abort.signal)).catch(error=>error));
  const contact=async()=>{await queueProviderRequest(origin,0,async()=>{});};
  if(operation==='identity')onIdentity=contact;else onInfo=contact;
  try {
   for(const mediaId of [movie,track]) {
    const request=new Request('https://coast.invalid/api/v1/playback',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mediaId,browser})});
    const response=await handler({request,url:new URL(request.url),params:{path:'playback'},locals:{user:{id:user,username:'fixture',email:null,role:'admin',settings:{}}}} as Parameters<typeof handler>[0]);
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({code:'provider_queue_busy'});
   }
   await expect(startPlayback(user,{mediaId:movie,browser},{id:crypto.randomUUID(),viewerId:user,connectionId:connection,linkEnds:new Date(Date.now()+60000),maxBitrate:2_000_000})).rejects.toBeInstanceOf(ProviderQueueBusyError);
   expect(await sessionRows()).toEqual([]);
  } finally {
   abort.abort();release.resolve();await Promise.all([active,...waiting]);
  }
 });
 for(const failingAttempt of [1,2]) run(`busy ${operation} on candidate ${failingAttempt} still permits another candidate to start`,async()=>{
  const db=getSql(),externalId='fallback-'+crypto.randomUUID();
  const [item]=await db`INSERT INTO provider_items(instance_id,media_id,external_id,kind) VALUES(${instance},${movie},${externalId},'movie') RETURNING id`;
  await db`INSERT INTO availability(user_id,connection_id,media_id,provider_item_id,source_id,duration_seconds) VALUES(${user},${connection},${movie},${item.id},'source',120)`;
  let attempts=0;
  const contact=async()=>{if(++attempts===failingAttempt)throw new ProviderQueueBusyError();};
  if(operation==='identity')onIdentity=contact;else onInfo=contact;
  try {
   const session=await startPlayback(user,{mediaId:movie,browser});
   expect(attempts).toBe(2);expect(session.kind).toBe('direct');
   expect((await sessionRows()).map(row=>row.id)).toEqual([session.id]);
  } finally {
   await db`DELETE FROM availability WHERE provider_item_id=${item.id}`;
   await db`DELETE FROM provider_items WHERE id=${item.id}`;
  }
 });
}
run('busy preparation preserves existing playback and cancellation takes precedence',async()=>{
 const active=await startPlayback(user,{mediaId:movie,browser});
 await progressPlayback(user,active.id,{event:'start',positionSeconds:0});
 const busy=new ProviderQueueBusyError();onInfo=async()=>{throw busy;};
 await expect(startPlayback(user,{mediaId:movie,browser})).rejects.toBe(busy);
 const abort=new AbortController(),reason=new DOMException('Closed','AbortError');
 onInfo=async()=>{abort.abort(reason);throw busy;};
 await expect(startPlayback(user,{mediaId:movie,browser},undefined,abort.signal)).rejects.toBe(reason);
 expect((await sessionRows()).map(({id,state})=>({id,state}))).toEqual([{id:active.id,state:'active'}]);
});
run('ordinary provider failure retains the existing no-playable-version result',async()=>{
 onInfo=async()=>{throw new Error('Synthetic provider failure');};
 await expect(startPlayback(user,{mediaId:movie,browser})).rejects.toThrow('No available version can play');
 expect(await sessionRows()).toEqual([]);
});
run('a network interruption returns a retryable response and creates no session',async()=>{
 onInfo=async()=>{throw Object.assign(new Error('Synthetic network interruption'),{code:'ECONNRESET'});};
 await expect(startPlayback(user,{mediaId:movie,browser})).rejects.toMatchObject({status:503});
 expect(await sessionRows()).toEqual([]);
});

run('already-aborted preparation does no provider work or session publication',async()=>{
 const abort=new AbortController(),reason=new DOMException('Closed','AbortError');abort.abort(reason);
 await expect(startPlayback(user,{mediaId:movie,browser},undefined,abort.signal)).rejects.toBe(reason);
 expect(infos).toBe(0);expect(await sessionRows()).toEqual([]);
});
run('cancelling PlaybackInfo reaches the provider boundary and publishes no session',async()=>{
 const entered=deferred(),abort=new AbortController(),reason=new DOMException('Closed','AbortError');
 let received:AbortSignal|undefined;
 onInfo=signal=>{received=signal;entered.resolve();return new Promise((_resolve,reject)=>signal?.addEventListener('abort',()=>reject(signal.reason),{once:true}));};
 const pending=startPlayback(user,{mediaId:movie,browser},undefined,abort.signal);await entered.promise;
 expect(received).toBe(abort.signal);abort.abort(reason);
 await expect(pending).rejects.toBe(reason);expect(infos).toBe(1);expect(await sessionRows()).toEqual([]);
});
run('cancelling companion crop preparation reaches the provider and publishes no session or stream',async()=>{
 const entered=deferred(),abort=new AbortController(),reason=new DOMException('Closed','AbortError');
 let received:AbortSignal|undefined;
 onCrop=signal=>{received=signal;entered.resolve();return new Promise((_resolve,reject)=>signal?.addEventListener('abort',()=>reject(signal.reason),{once:true}));};
 const pending=startPlayback(user,{mediaId:movie,browser},undefined,abort.signal);await entered.promise;
 expect(received?.aborted).toBe(false);abort.abort(reason);
 await expect(pending).rejects.toBe(reason);expect(received?.aborted).toBe(true);
 expect(await sessionRows()).toEqual([]);expect(relays).toBe(0);
});
run('account replacement during companion crop preparation cannot publish the old candidate',async()=>{
 const entered=deferred(),release=deferred();onCrop=async()=>{entered.resolve();await release.promise;};
 const pending=startPlayback(user,{mediaId:movie,browser});await entered.promise;await replaceAccount();release.resolve();
 await expect(pending).rejects.toThrow('account changed');expect(await sessionRows()).toEqual([]);expect(relays).toBe(0);
});
run('abort during final presentation leaves no new session and preserves existing active playback',async()=>{
 const active=await startPlayback(user,{mediaId:movie,browser});await progressPlayback(user,active.id,{event:'start',positionSeconds:0});
 const entered=deferred(),release=deferred(),abort=new AbortController(),reason=new DOMException('Closed','AbortError');
 onPresentation=async()=>{entered.resolve();await release.promise;};
 const pending=startPlayback(user,{mediaId:movie,browser},undefined,abort.signal);await entered.promise;
 expect(await sessionRows()).toHaveLength(1);abort.abort(reason);release.resolve();
 await expect(pending).rejects.toBe(reason);expect((await sessionRows()).map(({id,state})=>({id,state}))).toEqual([{id:active.id,state:'active'}]);
});
run('account replacement during PlaybackInfo cannot publish its old candidate',async()=>{
 const entered=deferred(),release=deferred();onInfo=async()=>{entered.resolve();await release.promise;};
 const pending=startPlayback(user,{mediaId:movie,browser});await entered.promise;await replaceAccount();release.resolve();
 await expect(pending).rejects.toThrow('account changed');expect(await sessionRows()).toEqual([]);
});
run('account replacement during final presentation cannot publish a stale prepared session',async()=>{
 const entered=deferred(),release=deferred();onPresentation=async()=>{entered.resolve();await release.promise;};
 const pending=startPlayback(user,{mediaId:movie,browser});await entered.promise;
 expect(await sessionRows()).toEqual([]);await replaceAccount();release.resolve();
 await expect(pending).rejects.toThrow('account changed');expect(await sessionRows()).toEqual([]);
});
run('a cancellation observed immediately after commit retires the prepared row',async()=>{
 const db=getDb(),transaction=db.transaction.bind(db),abort=new AbortController(),reason=new DOMException('Closed','AbortError');
 const boundary=spyOn(db,'transaction').mockImplementation((async(callback,options)=>{const result=await transaction(callback,options);abort.abort(reason);return result;}) as typeof db.transaction);
 try{await expect(startPlayback(user,{mediaId:movie,browser},undefined,abort.signal)).rejects.toBe(reason);}
 finally{boundary.mockRestore();}
 expect((await sessionRows()).map(row=>row.state)).toEqual(['stopped']);expect(relays).toBe(0);expect(scrobbles).toEqual([]);
});
run('replaced personal video and music sessions cannot progress, relay, join parties or scrobble as the new account',async()=>{
 for(const options of [{mediaId:movie,browser},{mediaId:movie,browser:{...browser,containers:[]}},{mediaId:track,browser}]){
  const session=await startPlayback(user,options);
  expect(session.kind).toBe(options.browser.containers.length?'direct':'hls');
  const [account]=await getSql()`SELECT account_generation FROM provider_connections WHERE id=${connection}`;
  expect((await sessionRows()).find(row=>row.id===session.id)?.account_generation).toBe(account.account_generation);
  await progressPlayback(user,session.id,{event:'start',positionSeconds:1});
  await executeJellyfinScrobble(user,connection,{sessionId:session.id,event:'start',positionSeconds:1});
  expect(scrobbles.at(-1)).toBe('account-a');
  const before=scrobbles.length;
  await replaceAccount();
  await expect(progressPlayback(user,session.id,{event:'progress',positionSeconds:100,playedSeconds:100})).rejects.toThrow(/expired|account changed/);
  const response=await streamPlayback(user,session.id,new Request('https://coast.invalid'+session.url));expect(response.status).toBe(410);expect(relays).toBe(0);
  await executeJellyfinScrobble(user,connection,{sessionId:session.id,event:'stop',positionSeconds:100});expect(scrobbles).toHaveLength(before);
  await expect(createRoom(user,{playbackId:session.id})).rejects.toMatchObject({status:409});
  const remaining=await getSql()<{id:string}[]>`SELECT id FROM outbox_actions WHERE user_id=${user} AND kind='jellyfin.scrobble' AND state<>'cancelled'`;expect(remaining).toHaveLength(0);
  await getSql()`UPDATE availability SET state='available' WHERE connection_id=${connection}`;
  const fresh=await startPlayback(user,options);await progressPlayback(user,fresh.id,{event:'start',positionSeconds:1});
  await executeJellyfinScrobble(user,connection,{sessionId:fresh.id,event:'start',positionSeconds:1});expect(scrobbles.at(-1)).toBe('account-b');
  // Return to A for the second medium without granting old sessions its new generation.
  await getSql()`UPDATE provider_connections SET external_user_id='account-a' WHERE id=${connection}`;
  await getSql()`UPDATE availability SET state='available' WHERE connection_id=${connection}`;
 }
});

run('fallback skips the failed copy and different cuts and resumes saved progress',async()=>{
 const db=getSql();
 const [original]=await db`SELECT provider_item_id FROM availability WHERE user_id=${user} AND media_id=${movie}`;
 const copy=(id:string,durationSeconds:number,bitrate:number):PlaybackSource=>({
  id,name:id,container:'mp4',bitrate,durationSeconds,directPlay:true,directStream:true,transcoding:false,raw:{},
  streams:[{type:'Video',codec:'h264',index:0},{type:'Audio',codec:'aac',index:1}],
 });
 editionSources=[copy('alternate-cut',120,950_000),copy('alternate-runtime',180,900_000),copy('alternate-copy',120,800_000)];
 try{
  await db`INSERT INTO availability(user_id,connection_id,media_id,provider_item_id,source_id,duration_seconds) VALUES(${user},${connection},${movie},${original.provider_item_id},'default',120)`;
  for(const source of editionSources)await db`INSERT INTO availability(user_id,connection_id,media_id,provider_item_id,source_id,edition,duration_seconds) VALUES(${user},${connection},${movie},${original.provider_item_id},${source.id},${source.name},${source.durationSeconds})`;
  const first=await startPlayback(user,{mediaId:movie,browser,fromStart:true});
  expect(first.canFallback).toBe(true);
  await progressPlayback(user,first.id,{event:'start',positionSeconds:0});
  await progressPlayback(user,first.id,{event:'stop',positionSeconds:47});
  const input={mediaId:movie,browser,fallbackSessionId:first.id};
  const fallback=await startPlayback(user,input);
  expect(fallback).toMatchObject({startSeconds:47,canFallback:false});
  const [saved]=await db`SELECT source_id FROM playback_sessions WHERE id=${fallback.id}`;
  expect(saved.source_id).toBe('alternate-copy');
  await expect(startPlayback(user,input)).rejects.toMatchObject({status:409});
  await progressPlayback(user,fallback.id,{event:'stop',positionSeconds:47});
  await db`UPDATE availability SET state='unavailable' WHERE provider_item_id=${original.provider_item_id} AND source_id IN ('default','alternate-copy')`;
  await expect(startPlayback(user,input)).rejects.toMatchObject({status:404,code:'playback_source_unavailable'});
 }finally{
  await db`DELETE FROM availability WHERE provider_item_id=${original.provider_item_id} AND source_id IN ('default','alternate-cut','alternate-runtime','alternate-copy')`;
 }
});

run('quality handoffs preserve one viewing and one Trakt history export', async () => {
 const db = getSql(), trakt = crypto.randomUUID();
 await db`INSERT INTO provider_instances(id,provider,name,base_url)
  VALUES(${trakt},'trakt','History fixture','https://history-fixture.invalid')`;
 try {
  await db`INSERT INTO external_ids(media_id,provider,external_id,media_kind) VALUES(${movie},'tmdb','123','movie')`;
  await db`INSERT INTO provider_connections(user_id,instance_id,status,external_user_id,settings)
   VALUES(${user},${trakt},'connected','trakt-account',${{ sync: { history: true },traktAccess:{import:true,export:true} }}::jsonb)`;
  const options = { mediaId: movie, browser };
  const first = await startPlayback(user, { ...options, fromStart: true });
  await progressPlayback(user, first.id, { event: 'start', positionSeconds: 0 });
  await db`UPDATE playback_sessions SET updated_at=now()-interval '110 seconds' WHERE id=${first.id}`;
  await progressPlayback(user, first.id, { positionSeconds: 110, playedSeconds: 110 });
  const lower = await startPlayback(user, {
   ...options, quality: { maxHeight: 720 }, reconfigureSessionId: first.id, reconfigurePosition: 110,
  });
  expect(lower).toMatchObject({ kind: 'hls', startSeconds: 110 });
  await progressPlayback(user, lower.id, { event: 'start', positionSeconds: 110 });
  const automatic = await startPlayback(user, { ...options, quality: {}, reconfigureSessionId: lower.id });
  expect(automatic).toMatchObject({ kind: 'direct', startSeconds: 110, playedBeforeRefresh: 110 });
  await progressPlayback(user, automatic.id, { event: 'start', positionSeconds: 110 });
  await db`UPDATE playback_sessions SET updated_at=now()-interval '10 seconds' WHERE id=${automatic.id}`;
  await progressPlayback(user, automatic.id, { event: 'ended', positionSeconds: 120, playedSeconds: 120 });
  const replay = await startPlayback(user, { ...options, fromStart: true });
  await progressPlayback(user, replay.id, { event: 'start', positionSeconds: 0 });
  await db`UPDATE playback_sessions SET updated_at=now()-interval '120 seconds' WHERE id=${replay.id}`;
  await progressPlayback(user, replay.id, { event: 'ended', positionSeconds: 120, playedSeconds: 120 });
  const watches = await db<{ source_event_id: string; id: string }[]>`SELECT source_event_id, id FROM tracking_events
   WHERE user_id=${user} AND media_id=${movie} AND action='watch' AND source='playback'`;
  expect(watches.map(watch => watch.source_event_id).sort()).toEqual([`playback:${first.id}`, `playback:${replay.id}`].sort());
  const exports = await db<{ event_id: string }[]>`SELECT payload->>'eventId' AS event_id FROM outbox_actions
   WHERE user_id=${user} AND kind='trakt.export' AND payload->>'category'='history'`;
  expect(exports.map(row => row.event_id).sort()).toEqual(watches.map(watch => watch.id).sort());
 } finally {
  await db`DELETE FROM external_ids WHERE media_id=${movie} AND provider='tmdb'`;
  await db`DELETE FROM provider_instances WHERE id=${trakt}`;
 }
});

run('video grace period preserves the old resume point and completion clears every edition',async()=>{
 const db=getSql();
 await db`INSERT INTO tracking_state(user_id,media_id,position_seconds,duration_seconds)
   VALUES(${user},${movie},23,300) ON CONFLICT(user_id,media_id)
   DO UPDATE SET position_seconds=23,duration_seconds=300,watched=false`;
 const readState=async()=>(await db`SELECT watched,play_count,position_seconds FROM tracking_state WHERE user_id=${user} AND media_id=${movie}`)[0];
 const watchStartCount=(await readState()).play_count;
 const short=await startPlayback(user,{mediaId:movie,browser,fromStart:true});
 await progressPlayback(user,short.id,{event:'start',positionSeconds:0});
 await db`UPDATE playback_sessions SET duration_seconds=300,updated_at=now()-interval '15 seconds' WHERE id=${short.id}`;
 expect(await progressPlayback(user,short.id,{event:'stop',positionSeconds:298,playedSeconds:15})).toMatchObject({complete:false});
 expect(await readState()).toMatchObject({watched:false,play_count:watchStartCount,position_seconds:23});
 expect(await db`SELECT id FROM outbox_actions WHERE user_id=${user} AND payload->>'sessionId'=${short.id}`).toEqual([]);

 const active=await startPlayback(user,{mediaId:movie,browser,fromStart:true});
 await progressPlayback(user,active.id,{event:'start',positionSeconds:0});
 await db`UPDATE playback_sessions SET duration_seconds=300,updated_at=now()-interval '74 seconds' WHERE id=${active.id}`;
 await progressPlayback(user,active.id,{positionSeconds:259,playedSeconds:74});
 expect(await readState()).toMatchObject({position_seconds:23});
 await db`UPDATE playback_sessions SET updated_at=now()-interval '1 second' WHERE id=${active.id}`;
 expect(await progressPlayback(user,active.id,{positionSeconds:269,playedSeconds:75})).toMatchObject({complete:false});
 expect(await readState()).toMatchObject({watched:false,position_seconds:269});
 await db`INSERT INTO edition_progress(user_id,media_id,edition_id,position_seconds,duration_seconds)
   VALUES(${user},${movie},'old-edition',44,300)`;
 expect(await progressPlayback(user,active.id,{positionSeconds:270,playedSeconds:75})).toMatchObject({complete:false,qualified:true});
 expect(await readState()).toMatchObject({watched:false,position_seconds:270});
 await progressPlayback(user,active.id,{positionSeconds:70,playedSeconds:75});
 await progressPlayback(user,active.id,{event:'stop',positionSeconds:70,playedSeconds:75});
 expect(await readState()).toMatchObject({watched:true,play_count:watchStartCount+1,position_seconds:0});
 const positions: { position_seconds: number }[] = await db`SELECT position_seconds FROM edition_progress WHERE user_id=${user} AND media_id=${movie}`;
 expect(positions.map(row=>row.position_seconds)).toEqual([0]);
});

run('early outro cancellation saves partial progress and a qualifying handoff completes exactly once',async()=>{
 const db=getSql();
 await db`UPDATE tracking_state SET watched=false,position_seconds=0 WHERE user_id=${user} AND media_id=${movie}`;
 const count=async()=>Number((await db`SELECT count(*) AS n FROM tracking_events WHERE user_id=${user} AND media_id=${movie} AND action='watch'`)[0].n);
 const before=await count();
 const early=await startPlayback(user,{mediaId:movie,browser,fromStart:true});
 await progressPlayback(user,early.id,{event:'start',positionSeconds:0});
 await db`UPDATE playback_sessions SET duration_seconds=180,updated_at=now()-interval '135 seconds' WHERE id=${early.id}`;
 expect(await progressPlayback(user,early.id,{positionSeconds:135,playedSeconds:135})).toMatchObject({complete:false});
 expect(await progressPlayback(user,early.id,{event:'stop',positionSeconds:135,playedSeconds:135})).toMatchObject({complete:false});
 expect((await db`SELECT watched,position_seconds FROM tracking_state WHERE user_id=${user} AND media_id=${movie}`)[0]).toMatchObject({watched:false,position_seconds:135});
 expect(await count()).toBe(before);
 const next=await startPlayback(user,{mediaId:movie,browser,fromStart:true});
 await progressPlayback(user,next.id,{event:'start',positionSeconds:0});
 await db`UPDATE playback_sessions SET duration_seconds=180,updated_at=now()-interval '44 seconds' WHERE id=${next.id}`;
 expect(await progressPlayback(user,next.id,{positionSeconds:162,playedSeconds:44})).toMatchObject({complete:false});
 await db`UPDATE playback_sessions SET updated_at=now()-interval '2 seconds' WHERE id=${next.id}`;
 expect(await progressPlayback(user,next.id,{event:'stop',positionSeconds:162,playedSeconds:45})).toMatchObject({complete:true});
 expect(await progressPlayback(user,next.id,{event:'stop',positionSeconds:162,playedSeconds:45})).toMatchObject({complete:true});
 expect(await count()).toBe(before+1);
});

run('named edition selection retains quality policy and stores the exact selected source for sync',async()=>{
 const db=getSql();const [original]=await db`SELECT provider_item_id FROM availability WHERE user_id=${user} AND media_id=${movie}`;
 const source=(id:string,width:number):PlaybackSource=>({id,name:`Director's Cut ${width===1920?'1080p':'720p'}`,container:'mp4',bitrate:width===1920?2_000_000:1_000_000,durationSeconds:120,directPlay:true,directStream:true,transcoding:true,raw:{},streams:[{type:'Video',codec:'h264',index:0,width,height:width===1920?1080:720},{type:'Audio',codec:'aac',index:1}]});
 editionSources=[source('cut-low',1280),source('cut-high',1920)];
 try{
  await db`UPDATE availability SET edition='1080p' WHERE provider_item_id=${original.provider_item_id}`;
  for(const source of editionSources)await db`INSERT INTO availability(user_id,connection_id,media_id,provider_item_id,source_id,edition,duration_seconds) VALUES(${user},${connection},${movie},${original.provider_item_id},${source.id},${source.name},120)`;
  const session=await startPlayback(user,{mediaId:movie,browser,editionName:'directors cut'});
  const [saved]=await db`SELECT source_id,edition FROM playback_sessions WHERE id=${session.id}`;
  expect(saved.source_id).toBe('cut-high');expect(saved.edition).toBe("Director's Cut 1080p");expect(infos).toBe(1);
  await expect(startPlayback(user,{mediaId:movie,browser,editionName:'extended edition'})).rejects.toThrow('no longer available');
 }finally{
  await db`DELETE FROM availability WHERE provider_item_id=${original.provider_item_id} AND source_id in ('cut-low','cut-high')`;
  await db`UPDATE availability SET edition=null WHERE provider_item_id=${original.provider_item_id}`;
 }
});

run('edition presentation uses only permitted Jellyfin items, source runtime and existing override precedence',async()=>{
 const db=getSql(),extended=crypto.randomUUID();
 const [original]=await db`SELECT id FROM provider_items WHERE instance_id=${instance} AND external_id='video-item'`;
 await db`UPDATE provider_items SET snapshot=${{title:'Theatrical title',overview:'Original synopsis',artwork:{primary:'/theatrical.jpg'},posterPath:'/theatrical.jpg'}}::jsonb WHERE id=${original.id}`;
 await db`INSERT INTO provider_items(id,instance_id,media_id,external_id,kind,snapshot) VALUES(${extended},${instance},${movie},${'extended-'+extended},'movie',${{title:'Extended title',overview:'Longer synopsis',backdropPath:'/extended.jpg',artwork:{backdrop:'/extended.jpg'},runtimeMinutes:120}}::jsonb)`;
 await db`INSERT INTO availability(user_id,connection_id,media_id,provider_item_id,source_id,edition,duration_seconds) VALUES(${user},${connection},${movie},${extended},'extended','Extended Edition',12540)`;
 try{
  const [theatrical]=await queries.mediaViews(user,{ids:[movie],editionName:'theatrical'});
  const [cut]=await queries.mediaViews(user,{ids:[movie],editionName:'extended edition'});
  expect(theatrical).toMatchObject({title:'Theatrical title',overview:'Original synopsis',poster:'/theatrical.jpg',runtimeMinutes:2});
  expect(cut).toMatchObject({title:'Extended title',overview:'Longer synopsis',backdrop:'/extended.jpg',runtimeMinutes:209});
  await db`INSERT INTO user_metadata_preferences(user_id,media_id,title,backdrop_path) VALUES(${user},${movie},'My title','/personal.jpg')`;
  await db`INSERT INTO metadata_overrides(media_id,overview) VALUES(${movie},'Curated synopsis')`;
  const [personal]=await queries.mediaViews(user,{ids:[movie],editionName:'extended edition'});
  expect(personal).toMatchObject({title:'My title',overview:'Curated synopsis',backdrop:'/personal.jpg',runtimeMinutes:209});
  await db`UPDATE availability SET state='unavailable' WHERE provider_item_id=${extended}`;
  await expect(queries.mediaViews(user,{ids:[movie],editionName:'extended edition'})).rejects.toThrow('This edition is no longer available.');
 }finally{
  await db`DELETE FROM user_metadata_preferences WHERE user_id=${user} AND media_id=${movie}`;
  await db`DELETE FROM metadata_overrides WHERE media_id=${movie}`;
  await db`DELETE FROM provider_items WHERE id=${extended}`;
  await db`UPDATE provider_items SET snapshot='{}'::jsonb WHERE id=${original.id}`;
 }
});

run('a one-minute video qualifies after fifteen real seconds and clears resume at ninety percent',async()=>{
 const db=getSql();
 await db`update tracking_state set watched=false,position_seconds=23 where user_id=${user} and media_id=${movie}`;
 const [before]=await db`select play_count from tracking_state where user_id=${user} and media_id=${movie}`;
 const session=await startPlayback(user,{mediaId:movie,browser,fromStart:true});
 await progressPlayback(user,session.id,{event:'start',positionSeconds:0});
 await db`update playback_sessions set duration_seconds=60,updated_at=now()-interval '1 second' where id=${session.id}`;
 expect(await progressPlayback(user,session.id,{positionSeconds:59,playedSeconds:60})).toMatchObject({complete:false});
 expect((await db`select position_seconds from tracking_state where user_id=${user} and media_id=${movie}`)[0].position_seconds).toBe(23);
 await db`update playback_sessions set updated_at=now()-interval '14 seconds' where id=${session.id}`;
 expect(await progressPlayback(user,session.id,{positionSeconds:30,playedSeconds:15})).toMatchObject({complete:false});
 expect((await db`select position_seconds from tracking_state where user_id=${user} and media_id=${movie}`)[0].position_seconds).toBe(30);
 await db`update playback_sessions set updated_at=now()-interval '1 second' where id=${session.id}`;
 expect(await progressPlayback(user,session.id,{event:'stop',positionSeconds:54,playedSeconds:16})).toMatchObject({complete:true});
 expect((await db`select watched,position_seconds,play_count from tracking_state where user_id=${user} and media_id=${movie}`)[0])
  .toMatchObject({watched:true,position_seconds:0,play_count:before.play_count+1});
});

run('trusted credits qualify before later content but only stop marks watched once, with queued history and lock-free metadata',async()=>{
 const db=getSql(),trakt=crypto.randomUUID();
 await db`UPDATE tracking_state SET watched=false,position_seconds=0 WHERE user_id=${user} AND media_id=${movie}`;
 await db`INSERT INTO external_ids(media_id,media_kind,provider,external_id) VALUES(${movie},'movie','tmdb','990001') ON CONFLICT DO NOTHING`;
 await db`INSERT INTO provider_instances(id,provider,name,base_url) VALUES(${trakt},'trakt','Synthetic credits','https://api.trakt.tv')`;
 await db`INSERT INTO provider_connections(user_id,instance_id,status,external_user_id,settings) VALUES(${user},${trakt},'connected','credits-fixture',${{sync:{history:true},traktAccess:{import:true,export:true}}}::jsonb)`;
 try{
  markerSegments=[{type:'Outro',start:120,end:140},{type:'Outro',start:145,end:160},{type:'Preview',start:160,end:180}];
  onMarkers=async()=>{
   const reserved=await db.reserve();try{const [lock]=await reserved`select pg_try_advisory_lock(hashtextextended(${user},0)) as acquired`;expect(lock.acquired).toBe(true);await reserved`select pg_advisory_unlock(hashtextextended(${user},0))`;}finally{await reserved.release();}
  };
  const session=await startPlayback(user,{mediaId:movie,browser,fromStart:true});
  await progressPlayback(user,session.id,{event:'start',positionSeconds:0});
  await db`UPDATE playback_sessions SET duration_seconds=180,updated_at=now()-interval '44 seconds' WHERE id=${session.id}`;
  expect(await progressPlayback(user,session.id,{positionSeconds:120,playedSeconds:44,creditsThreshold:0})).toMatchObject({complete:false});
  await db`UPDATE playback_sessions SET updated_at=now()-interval '2 seconds' WHERE id=${session.id}`;
  expect(await progressPlayback(user,session.id,{positionSeconds:120,playedSeconds:45})).toMatchObject({complete:false,qualified:true});
  expect(await db`SELECT id FROM tracking_events WHERE user_id=${user} AND source_event_id=${'playback:'+session.id}`).toHaveLength(0);
  const [pending]=await db`SELECT position_seconds FROM tracking_state WHERE user_id=${user} AND media_id=${movie}`;expect(pending.position_seconds).toBe(120);
  expect((await db`SELECT watched FROM tracking_state WHERE user_id=${user} AND media_id=${movie}`)[0].watched).toBe(false);
  expect(await progressPlayback(user,session.id,{event:'pause',positionSeconds:125,playedSeconds:45})).toMatchObject({complete:false,qualified:true});
  await progressPlayback(user,session.id,{positionSeconds:162,playedSeconds:45});
  await progressPlayback(user,session.id,{event:'stop',positionSeconds:180,playedSeconds:45});
  await progressPlayback(user,session.id,{event:'stop',positionSeconds:180,playedSeconds:45});
  const watches=await db`SELECT id FROM tracking_events WHERE user_id=${user} AND source_event_id=${'playback:'+session.id}`;
  expect(watches).toHaveLength(1);
  const exports=await db`SELECT id FROM outbox_actions WHERE user_id=${user} AND kind='trakt.export' AND payload->>'eventId'=${watches[0].id} AND payload->>'category'='history'`;expect(exports).toHaveLength(1);
 }finally{await db`DELETE FROM external_ids WHERE media_id=${movie} AND provider='tmdb'`;await db`DELETE FROM provider_instances WHERE id=${trakt}`;}
});
run('unusable provider markers cannot accept a client threshold and marker failures preserve ordinary completion',async()=>{
 const db=getSql();markerSegments=[{type:'Outro',start:170,end:160}];markerChapters=undefined;
 const session=await startPlayback(user,{mediaId:movie,browser,fromStart:true});await progressPlayback(user,session.id,{event:'start',positionSeconds:0});
 await db`UPDATE playback_sessions SET duration_seconds=180,updated_at=now()-interval '60 seconds' WHERE id=${session.id}`;
 expect(await progressPlayback(user,session.id,{positionSeconds:120,playedSeconds:60,creditsThreshold:120})).toMatchObject({complete:false});
 expect(await progressPlayback(user,session.id,{positionSeconds:162,playedSeconds:60})).toMatchObject({complete:false,qualified:true});
 expect(await progressPlayback(user,session.id,{event:'stop',positionSeconds:5,playedSeconds:60})).toMatchObject({complete:true});
});

run('a busy server still says where the credits are, a progress save never waits for it, and no answer is asked again',async()=>{
 const db=getSql();markerSegments=[{type:'Outro',start:80,end:120}];onMarkers=()=>Bun.sleep(1500);
 const session=await startPlayback(user,{mediaId:movie,browser,fromStart:true});await progressPlayback(user,session.id,{event:'start',positionSeconds:0});
 await db`UPDATE playback_sessions SET updated_at=now()-interval '30 seconds' WHERE id=${session.id}`;
 const began=performance.now(),markers=playbackSegments(user,session.id);
 await progressPlayback(user,session.id,{positionSeconds:20,playedSeconds:20});
 expect(performance.now()-began).toBeLessThan(1400);
 expect(await markers).toEqual({segments:markerSegments,chapters:[],complete:true});
 onMarkers=async()=>{throw Error('Synthetic marker outage');};
 const other=await startPlayback(user,{mediaId:movie,browser,fromStart:true});
 expect(await playbackSegments(user,other.id)).toMatchObject({segments:[],complete:false});
 onMarkers=async()=>{};
 expect(await playbackSegments(user,other.id)).toMatchObject({segments:markerSegments,complete:true});
});

run('a chapter named after the credits counts as them only when the server answers that it marked none',async()=>{
 markerSegments=[];markerChapters=[{start:0},{start:100,credits:true}];
 const first=await startPlayback(user,{mediaId:movie,browser,fromStart:true});
 expect(await playbackSegments(user,first.id)).toMatchObject({segments:[{type:'Outro',start:100,end:first.durationSeconds}],complete:true});
 markerSegments=[{type:'Outro',start:95,end:120}];
 const other=await startPlayback(user,{mediaId:movie,browser,fromStart:true});
 expect(await playbackSegments(user,other.id)).toMatchObject({segments:markerSegments,complete:true});
 onMarkers=async()=>{throw Error('Synthetic outage');};
 const third=await startPlayback(user,{mediaId:movie,browser,fromStart:true});
 expect(await playbackSegments(user,third.id)).toMatchObject({segments:[],complete:false});
});

run('credits qualification survives pause, rewind and same-viewing source handoff without finalizing the old session',async()=>{
 const db=getSql();markerSegments=[{type:'Outro',start:80,end:120}];
 await db`UPDATE tracking_state SET watched=false,position_seconds=0 WHERE user_id=${user} AND media_id=${movie}`;
 const first=await startPlayback(user,{mediaId:movie,browser,fromStart:true});await progressPlayback(user,first.id,{event:'start',positionSeconds:0});
 await db`UPDATE playback_sessions SET updated_at=now()-interval '30 seconds' WHERE id=${first.id}`;
 expect(await progressPlayback(user,first.id,{positionSeconds:80,playedSeconds:30})).toMatchObject({complete:false,qualified:true});
 await progressPlayback(user,first.id,{event:'pause',positionSeconds:20,playedSeconds:30});
 const next=await startPlayback(user,{mediaId:movie,browser,reconfigureSessionId:first.id,reconfigurePosition:20,quality:{maxHeight:720}});
 expect(await db`SELECT id FROM tracking_events WHERE user_id=${user} AND source_event_id=${'playback:'+first.id}`).toHaveLength(0);
 const [carried]=await db`SELECT listen_recorded,viewing_id FROM playback_sessions WHERE id=${next.id}`;expect(carried).toMatchObject({listen_recorded:true,viewing_id:first.id});
 await progressPlayback(user,next.id,{event:'start',positionSeconds:20,playedSeconds:30});
 expect(await progressPlayback(user,next.id,{event:'stop',positionSeconds:20,playedSeconds:30})).toMatchObject({complete:true});
 await progressPlayback(user,next.id,{event:'stop',positionSeconds:20,playedSeconds:30});
 expect(await db`SELECT id FROM tracking_events WHERE user_id=${user} AND source_event_id=${'playback:'+first.id}`).toHaveLength(1);
});

async function abandonedVideo(played=30){
 const db=getSql();markerSegments=[{type:'Outro',start:80,end:120}];
 const first=await startPlayback(user,{mediaId:movie,browser,fromStart:true});
 await progressPlayback(user,first.id,{event:'start',positionSeconds:0});
 await db`UPDATE playback_sessions SET updated_at=now()-interval '30 seconds' WHERE id=${first.id}`;
 expect(await progressPlayback(user,first.id,{positionSeconds:80,playedSeconds:played})).toMatchObject({complete:false,qualified:played>=30});
 return first.id;
}
const viewingWatches=(id:string)=>getSql()`SELECT id FROM tracking_events WHERE user_id=${user} AND source_event_id=${'playback:'+id} AND action='watch'`;
run('fresh Play finalizes the abandoned viewing and exports history once despite a late Stop and retry',async()=>{
 const db=getSql(),trakt=crypto.randomUUID();
 await db`INSERT INTO provider_instances(id,provider,name,base_url) VALUES(${trakt},'trakt','Synthetic history','https://history-fixture.invalid')`;
 try{
  await db`INSERT INTO external_ids(media_id,media_kind,provider,external_id) VALUES(${movie},'movie','tmdb','990001')`;
  await db`INSERT INTO provider_connections(user_id,instance_id,status,external_user_id,settings)
   VALUES(${user},${trakt},'connected','history-fixture',${{sync:{history:true},traktAccess:{import:true,export:true}}}::jsonb)`;
  const id=await abandonedVideo();
  await progressPlayback(user,id,{event:'pause',positionSeconds:20,playedSeconds:30});
  expect(await viewingWatches(id)).toHaveLength(0);
  const play=()=>startPlayback(user,{mediaId:movie,browser,fromStart:true});
  const next=await play();
  expect(next.playedBeforeRefresh).toBe(0);
  expect(await viewingWatches(id)).toHaveLength(1);
  await play();
  await progressPlayback(user,id,{event:'stop',positionSeconds:20,playedSeconds:30});
  const watches=await viewingWatches(id);expect(watches).toHaveLength(1);
  expect(await db`SELECT id FROM outbox_actions WHERE user_id=${user} AND kind='trakt.export'
    AND payload->>'eventId'=${watches[0].id} AND payload->>'category'='history'`).toHaveLength(1);
  expect((await db`SELECT watched,position_seconds FROM tracking_state WHERE user_id=${user} AND media_id=${movie}`)[0]).toMatchObject({watched:true,position_seconds:0});
 }finally{await db`DELETE FROM external_ids WHERE media_id=${movie} AND provider='tmdb'`;await db`DELETE FROM provider_instances WHERE id=${trakt}`;}
});
run('concurrent Stop and fresh Play emit one watch and one terminal provider action',async()=>{
 const db=getSql(),id=await abandonedVideo();
 await Promise.all([
  startPlayback(user,{mediaId:movie,browser,fromStart:true}),
  progressPlayback(user,id,{event:'stop',positionSeconds:80,playedSeconds:30})
 ]);
 expect(await viewingWatches(id)).toHaveLength(1);
 expect(await db`SELECT id FROM outbox_actions WHERE user_id=${user} AND kind='jellyfin.scrobble'
   AND payload->>'sessionId'=${id} AND payload->>'event'='stop'`).toHaveLength(1);
});
run('resuming a saved position carries the qualified viewing until the resumed session stops',async()=>{
 const db=getSql(),id=await abandonedVideo();
 await progressPlayback(user,id,{event:'pause',positionSeconds:20,playedSeconds:30});
 const resumed=await startPlayback(user,{mediaId:movie,browser});
 expect(resumed).toMatchObject({startSeconds:20,playedBeforeRefresh:30});
 expect((await db`SELECT viewing_id,listen_recorded FROM playback_sessions WHERE id=${resumed.id}`)[0]).toMatchObject({viewing_id:id,listen_recorded:true});
 await progressPlayback(user,resumed.id,{event:'start',positionSeconds:20});
 await progressPlayback(user,id,{event:'stop',positionSeconds:20});
 expect(await viewingWatches(id)).toHaveLength(0);
 await progressPlayback(user,resumed.id,{event:'stop',positionSeconds:21});
 expect(await viewingWatches(id)).toHaveLength(1);
});
run('replacement cannot complete below the viewing minimum or after a provider account change',async()=>{
 const early=await abandonedVideo(29);
 const qualified=await abandonedVideo();
 expect(await viewingWatches(early)).toHaveLength(0);
 await replaceAccount();
 await getSql()`UPDATE availability SET state='available' WHERE connection_id=${connection}`;
 await startPlayback(user,{mediaId:movie,browser,fromStart:true});
 expect(await viewingWatches(qualified)).toHaveLength(0);
});
run('another profile starting the same title cannot take over or finish a qualified viewing',async()=>{
 const db=getSql(),id=await abandonedVideo(),other=crypto.randomUUID(),otherConnection=crypto.randomUUID();
 await db`INSERT INTO users(id,username,role) VALUES(${other},${'other-'+other},'admin')`;
 try{
  await db`INSERT INTO provider_connections(id,user_id,instance_id,status,external_user_id,credentials)
   VALUES(${otherConnection},${other},${instance},'connected','other-profile',${credential})`;
  await db`INSERT INTO availability(user_id,connection_id,media_id,provider_item_id,source_id,duration_seconds)
   SELECT ${other},${otherConnection},media_id,provider_item_id,source_id,duration_seconds FROM availability
   WHERE user_id=${user} AND connection_id=${connection} AND media_id=${movie}`;
  const next=await startPlayback(other,{mediaId:movie,browser});
  expect(next.playedBeforeRefresh).toBe(0);
  expect(await viewingWatches(id)).toHaveLength(0);
  expect((await db`SELECT state,listen_recorded FROM playback_sessions WHERE id=${id}`)[0]).toMatchObject({state:'active',listen_recorded:true});
 }finally{await db`DELETE FROM users WHERE id=${other}`;}
});

run('natural end queues a single Trakt stop without a terminal pause, even for older players',async()=>{
 const db=getSql(),trakt=crypto.randomUUID();
 await db`INSERT INTO provider_instances(id,provider,name,base_url) VALUES(${trakt},'trakt','Playback','https://playback.invalid')`;
 try {
  await db`INSERT INTO external_ids(media_id,provider,external_id,media_kind) VALUES(${movie},'tmdb','123','movie')`;
  await db`INSERT INTO provider_connections(user_id,instance_id,status,external_user_id,settings)
   VALUES(${user},${trakt},'connected','playback',${{traktSync:{export:{scrobble:true}}}}::jsonb)`;
  const {id}=await startPlayback(user,{mediaId:movie,browser,fromStart:true});
  const path='playback/'+id+'/progress';
  async function report(event:string,positionSeconds:number,paused=false){
   const request=new Request('https://coast.invalid/api/v1/'+path,{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({event,positionSeconds,paused,playedSeconds:Math.min(positionSeconds,60)})});
   const response=await handler({request,url:new URL(request.url),params:{path},locals:{user:{id:user,username:'fixture',email:null,role:'admin',settings:{}}}} as Parameters<typeof handler>[0]);
   expect(response.status).toBe(200);
  }
  await report('start',0);
  await db`UPDATE playback_sessions SET updated_at=now()-interval '60 seconds' WHERE id=${id}`;
  await report('progress',60);
  await report('pause',60,true);
  await report('start',60);
  await report('progress',120,true);
  await report('pause',120,true);
  expect(await viewingWatches(id)).toHaveLength(0);
  await report('ended',120,true);
  await report('pause',119,true);
  await report('ended',120,true);
  expect(await viewingWatches(id)).toHaveLength(1);
  const actions=await db<{event:string,progress:number}[]>`SELECT payload->>'event' AS event,(payload->>'progress')::float AS progress
   FROM outbox_actions WHERE user_id=${user} AND kind='trakt.scrobble' AND payload->>'sessionId'=${id} ORDER BY created_at,id`;
  expect(actions.map(a=>[a.event,a.progress])).toEqual([['start',50],['pause',50],['start',50],['stop',100]]);
 }finally{
  await db`DELETE FROM external_ids WHERE media_id=${movie} AND provider='tmdb'`;
  await db`DELETE FROM provider_instances WHERE id=${trakt}`;
 }
});

import {sharedHero,sharedHeroStream,sharedInsights} from '../src/lib/sharing/details.server';
import {sharedPresentation,sharedTrailer,sharedDetailsState} from '../src/lib/sharing/presentation.server';
import {test,expect,beforeAll,afterAll,beforeEach} from 'bun:test';
import {networkInterfaces} from 'node:os';
import {getSql,closeDb} from '../src/lib/server/db';
import {encryptCredential} from '../src/lib/server/security/credentials';
import {defaultConfig} from '../src/lib/server/config';
import {updateConfig} from '../src/lib/application/configuration.server';
import {changeAnalyticsPolicy} from '../src/lib/analytics/policy.server';
import {createShare,claimShare,startShared,sharedStream,sharedProgress,revokeShare,shareViewer,sharedState,prepareShared} from '../src/lib/sharing/service.server';
import {openPublicShare,externalStream} from '../src/lib/sharing/external.server';
import {publicSharePath} from '../src/lib/sharing/policy';
import {releaseViewer,expireSharedViewers} from '../src/lib/sharing/leases.server';
import {answerShare,guestState,meetGuest,senderPicture} from '../src/lib/sharing/guests.server';
import {streamCover} from '../src/lib/sharing/cover.server';
import {feltSigns} from '../src/lib/sharing/guest-policy';
import {avatarPacks} from '../src/lib/auth/home-profile';
import {activeShareExpiry,copySharePath,listActiveShares} from '../src/lib/sharing/links.server';
import {sharedStreamRows} from '../src/lib/sharing/streams.server';
import {activeStreams,streamCount} from '../src/lib/application/streams.server';
import {POST as shareApiPost,GET as shareApiGet} from '../src/routes/api/share/[...path]/+server';
import {handler as apiHandler} from '../src/lib/server/api/index.server';
import {updateUser,updateUserSettings} from '../src/lib/server/auth';
import {presence} from '../src/lib/social/presence.server';
const run=process.env.COAST_DB_TEST==='1'?test:test.skip;
const owner=crypto.randomUUID(),other=crypto.randomUUID(),work=crypto.randomUUID(),instance=crypto.randomUUID(),connection=crypto.randomUUID(),providerItem=crypto.randomUUID(),generation=crypto.randomUUID();
const actor={id:owner,username:'sharing-admin',role:'admin' as const,email:null,settings:{}};
const browser={containers:['mp4'],videoCodecs:['h264'],audioCodecs:['aac'],nativeHls:false,hlsJs:true};
let failStop=false;
let directSource=false;
let virtualSource=false;
let noPlayableStream=false;
let nativeTimeline=false;
// Lists this many segments, each line as long as Jellyfin writes it.
let longTimeline=0;
let playbackRequests:any[]=[];
let playbackInfoBarrier:{entered:()=>void;ready:Promise<void>}|undefined;
let manifestBarrier:{entered:()=>void;ready:Promise<void>}|undefined;
let server:ReturnType<typeof Bun.serve>,stops:{device:string|null;session:string|null}[]=[],segments:{session:string|null;rate:string|null}[]=[];
beforeAll(async()=>{
 if(process.env.COAST_DB_TEST!=='1')return;
 const address=Object.values(networkInterfaces()).flat().find(i=>i&&!i.internal&&i.family==='IPv4'&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address))?.address;
 if(!address)throw new Error('Sharing HTTP fixtures require a private IPv4 interface.');
 server=Bun.serve({hostname:'0.0.0.0',port:0,fetch:async request=>{
  const url=new URL(request.url),p=url.pathname;
  if(p==='/System/Info/Public')return Response.json({Id:'fixture',ServerName:'Fixture',ProductName:'Jellyfin Server',Version:'12.2.0'});
  if(p==='/Users/fixture-user/Items/item')return Response.json({Id:'item',Name:'Fixture',Type:'Movie',LocationType:virtualSource?'Virtual':'FileSystem'});
  if(p==='/Items/item/LocalTrailers')return Response.json([{Id:'trailer',Name:'Trailer'}]);
  if(p==='/Items/trailer/PlaybackInfo')return Response.json({MediaSources:[{Id:'promo',Container:'mp4',SupportsDirectPlay:true,MediaStreams:[{Index:0,Type:'Video',Codec:'h264',Width:640,Height:360}]}]});
  if(p==='/Videos/trailer/stream')return new Response('trailer bytes',{headers:{'content-type':'video/mp4'}});
  if(p==='/Items/item/PlaybackInfo') {
   const input=await request.json();playbackRequests.push(input);if(input.DeviceProfile.Name.startsWith('Coast VRChat')){expect(input.EnableDirectPlay).toBe(false);expect(input.AllowVideoStreamCopy).toBe(false);}
   const barrier=playbackInfoBarrier;playbackInfoBarrier=undefined;if(barrier){barrier.entered();await barrier.ready;}
   if(noPlayableStream)return Response.json({ErrorCode:'NoCompatibleStream',MediaSources:[]});
   return Response.json({PlaySessionId:crypto.randomUUID(),MediaSources:[{Id:'source',Container:directSource?'mp4':'mkv',Bitrate:directSource?500000:10000000,RunTimeTicks:6000000000,SupportsTranscoding:true,SupportsDirectPlay:directSource,TranscodingUrl:'/Videos/item/master.m3u8?api_key=fixture-upstream-secret',MediaStreams:[{Index:0,Type:'Video',Codec:'h264',Width:1920,Height:1080,RealFrameRate:59.94},{Index:1,Type:'Audio',Codec:'aac'}]}]});
  }
  if(p==='/Videos/ActiveEncodings') {if(failStop)return new Response('Synthetic stop failure',{status:400});stops.push({device:url.searchParams.get('DeviceId'),session:url.searchParams.get('PlaySessionId')});return new Response(null,{status:204});}
  if(p.endsWith('master.m3u8')){const barrier=manifestBarrier;manifestBarrier=undefined;if(barrier){barrier.entered();await barrier.ready;}return new Response('#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1000000\nmain.m3u8?api_key=fixture-upstream-secret\n',{headers:{'content-type':'application/vnd.apple.mpegurl'}});}
  if(p.endsWith('main.m3u8')){
   if(longTimeline){
    const query=`api_key=fixture-upstream-secret&TranscodeReasons=${'x'.repeat(640)}`;
    const lines=Array.from({length:longTimeline},(_,index)=>`#EXTINF:3.000000, nodesc\nsegment.ts?runtimeTicks=${index*30_000_000}&actualSegmentLengthTicks=30000000&${query}`);
    return new Response(['#EXTM3U','#EXT-X-TARGETDURATION:3',...lines,'#EXT-X-ENDLIST',''].join('\n'),{headers:{'content-type':'application/vnd.apple.mpegurl'}});
   }
   const entries=nativeTimeline?Array.from({length:10},(_,index)=>`#EXTINF:60,\nsegment.ts?runtimeTicks=${index*600_000_000}&actualSegmentLengthTicks=600000000`):['#EXTINF:3,\nsegment.ts?runtimeTicks=300000000&api_key=fixture-upstream-secret'];
   return new Response(['#EXTM3U',`#EXT-X-TARGETDURATION:${nativeTimeline?60:3}`,...entries,'#EXT-X-ENDLIST',''].join('\n'),{headers:{'content-type':'application/vnd.apple.mpegurl'}});
  }
  if(p.endsWith('segment.ts')) {
   const data={session:url.searchParams.get('PlaySessionId'),rate:url.searchParams.get('VideoBitrate')};segments.push(data);
   const body=JSON.stringify(data),headers=new Headers({'content-type':'video/mp2t'});
   const range=request.headers.get('range');
   if(nativeTimeline&&range)headers.set('content-range',`bytes 0-${range==='bytes=0-0'?0:body.length-1}/${body.length}`);
   return new Response(range==='bytes=0-0'?body.slice(0,1):body,{headers,status:headers.has('content-range')?206:200});
  }
  if(p==='/Videos/item/stream')return new Response('authored direct media fixture',{headers:{'content-type':'video/mp4'}});
  return new Response('Fixture route unavailable',{status:404});
 }});
 const db=getSql();
 await db`insert into users(id,username,role,settings) values(${owner},'sharing-admin','admin',${{sharedBitrateMbps:2}}),(${other},'sharing-user','user',${{}})`;
 await db`insert into media(id,kind,title) values(${work},'movie','Sharing fixture')`;
 await db`insert into provider_instances(id,provider,name,base_url,server_identity,settings) values(${instance},'jellyfin','Fixture',${'http://'+address+':'+server.port},'fixture',${{approved:true,allowPrivateNetwork:true}})`;
 await db`insert into provider_connections(id,user_id,instance_id,status,account_generation,external_user_id,credentials) values(${connection},${owner},${instance},'connected',${generation},'fixture-user',${await encryptCredential(JSON.stringify({accessToken:'fixture-upstream-secret'}))})`;
 await db`insert into provider_items(id,instance_id,media_id,external_id,kind) values(${providerItem},${instance},${work},'item','movie')`;
 await db`insert into availability(user_id,connection_id,media_id,provider_item_id,source_id) values(${owner},${connection},${work},${providerItem},'source')`;
 await db`insert into system_settings(key,value) values('coast',${{...defaultConfig,allowPlaybackSharing:true,allowedProviderPorts:[server.port!],maxBitrateMbps:10}}) on conflict(key) do update set value=excluded.value`;
});
beforeEach(async()=>{
 if(process.env.COAST_DB_TEST!=='1')return;
 const db=getSql();await db`delete from share_viewers`;await db`delete from playback_sessions`;await db`delete from playback_shares`;stops=[];segments=[];failStop=false;directSource=false;playbackRequests=[];playbackInfoBarrier=undefined;
 virtualSource=false;noPlayableStream=false;nativeTimeline=false;
 await db`update users set settings=${{sharedBitrateMbps:2}} where id=${owner}`;
 await db`update system_settings set value=${{...defaultConfig,allowPlaybackSharing:true,allowedProviderPorts:[server.port!],maxBitrateMbps:10}} where key='coast'`;
});
afterAll(async()=>{if(process.env.COAST_DB_TEST==='1'){server?.stop(true);await closeDb();}});
const make=()=>createShare(actor,{workId:work,connectionId:connection,hours:1,target:'vrchat'});
const request=(url:string,ua='fixture-a')=>new Request(new URL(url,'http://coast.test'),{headers:{accept:'*/*','user-agent':ua}});
const child=async(response:Response)=>{const body=await response.text();expect(body).not.toContain('fixture-upstream-secret');return body.split('\n').find(line=>line&&!line.startsWith('#'))!;};
run('a website invitation previews only the granted title without allocating a viewer',async()=>{
 const db=getSql(),link=await createShare(actor,{workId:work,connectionId:connection});
 const poster='https://image.tmdb.org/t/p/w342/Poster.jpg';
 await db`update media set poster_path=${poster},backdrop_path='/api/v1/artwork/private' where id=${work}`;
 try{
  const card=await sharedPresentation({token:link.token},null);
  expect(card).toEqual({id:link.id,kind:'movie',title:'Sharing fixture',overview:null,year:null,minutes:null,
   season:null,episode:null,genres:[],logo:undefined,showTitle:undefined,poster,backdrop:undefined,certificate:undefined,hasTrailer:false,serverTime:expect.any(String),expiresAt:link.expiresAt.toISOString()});
  expect(await sharedPresentation({id:link.id},actor)).toEqual({...card,serverTime:expect.any(String)});
  await expect(sharedPresentation({id:link.id},null)).rejects.toMatchObject({status:404});
  expect(await db`select id from share_viewers where share_id=${link.id}`).toHaveLength(0);
  await revokeShare(actor,link.id);
  await expect(sharedPresentation({token:link.token},null)).rejects.toMatchObject({status:410});
 }finally{await db`update media set poster_path=null,backdrop_path=null where id=${work}`;}
});

run('native trailer and public review reads require the current viewer and exact active grant',async()=>{
 const link=await createShare(actor,{workId:work,connectionId:connection});
 const grant=await claimShare({token:link.token},null);
 const second=await claimShare({token:link.token},null);
 const wrong=crypto.randomUUID(),signal=new AbortController().signal;
 await expect(sharedHero(link.id,undefined,signal)).rejects.toMatchObject({status:401});
 await expect(sharedInsights(link.id,undefined,'tmdb',1)).rejects.toMatchObject({status:401});
 await expect(sharedHero(wrong,grant.token,signal)).rejects.toMatchObject({status:404});
 await expect(sharedInsights(wrong,grant.token,'tmdb',1)).rejects.toMatchObject({status:404});
 const result=await sharedHero(link.id,grant.token,signal);
 expect(result.url).toStartWith('/api/share/hero-stream/'+link.id+'?resource=');
 const request=()=>new Request(new URL(result.url!,'http://coast.test'));
 expect((await sharedHeroStream(link.id,second.token,request())).status).toBe(403);
 expect(await (await sharedHeroStream(link.id,grant.token,request())).text()).toBe('trailer bytes');
 await revokeShare(actor,link.id);
 await expect(sharedHeroStream(link.id,grant.token,request())).rejects.toThrow();
 await expect(sharedInsights(link.id,grant.token,'tmdb',1)).rejects.toThrow();
});

run('only opening the granted title returns public, inert TMDB credits',async()=>{
 const db=getSql(),link=await createShare(actor,{workId:work,connectionId:connection});
 const grant=await claimShare({token:link.token},null);
 const portrait='https://image.tmdb.org/t/p/original/face.jpg';
 const cast=[{id:123,name:'First',character:'Role',portrait,private:'hidden'},
  {name:'Second',portrait:'https://image.tmdb.org.evil.invalid/t/p/original/file.jpg'},null,{name:42}];
 const [row]=await db`insert into metadata_snapshots(media_id,provider,raw) values(${work},'tmdb',${{cast}}) returning id`;
 try {
  expect(await sharedPresentation({token:link.token},null)).not.toHaveProperty('cast');
  await expect(sharedDetailsState(link.id)).rejects.toMatchObject({status:401});
  await expect(sharedDetailsState(crypto.randomUUID(),grant.token)).rejects.toMatchObject({status:410});
  const details=await sharedDetailsState(link.id,grant.token);
  expect(details.cast).toEqual([{name:'First',character:'Role',portrait:portrait.replace('original','w185')},
   {name:'Second',character:'',portrait:undefined}]);
  await db`update metadata_snapshots set raw=${{cast:[]}} where id=${row.id}`;
  expect((await sharedDetailsState(link.id,grant.token)).cast).toEqual([]);
  await revokeShare(actor,link.id);
  await expect(sharedDetailsState(link.id,grant.token)).rejects.toThrow();
 }finally{await db`delete from metadata_snapshots where id=${row.id}`;}
});

run('trailers are restricted to the current viewer, exact grant and validated TMDB key',async()=>{
 const db=getSql(),link=await createShare(actor,{workId:work,connectionId:connection});
 const grant=await claimShare({token:link.token},null);
 const [row]=await db`insert into metadata_snapshots(media_id,provider,raw) values(${work},'tmdb',${{artwork:{logo:'https://image.tmdb.org.evil.invalid/t/p/original/private.png'},trailerKey:'https://example.invalid'}}) returning id`;
 try {
  await expect(sharedTrailer(link.id,grant.token)).rejects.toMatchObject({status:404});
  expect((await sharedPresentation({token:link.token},null)).logo).toBeUndefined();
  const logo='https://image.tmdb.org/t/p/original/logo.png';
  await db`update metadata_snapshots set raw=${{artwork:{logo},trailerKey:'aB1_cD-1234'}} where id=${row.id}`;
  const preview=await sharedPresentation({token:link.token},null);
  expect(preview.logo).toBe(logo);
  expect(preview.hasTrailer).toBe(true);
  expect(JSON.stringify(preview)).not.toContain('aB1_cD-1234');
  await expect(sharedTrailer(link.id)).rejects.toMatchObject({status:401});
  await expect(sharedTrailer(crypto.randomUUID(),grant.token)).rejects.toMatchObject({status:404});
  expect(await sharedTrailer(link.id,grant.token)).toBe('https://www.youtube.com/watch?v=aB1_cD-1234');
  await revokeShare(actor,link.id);
  await expect(sharedTrailer(link.id,grant.token)).rejects.toThrow();
 }finally{await db`delete from metadata_snapshots where id=${row.id}`;}
});

run('Links lists only the signed-in owner’s unexpired, unrevoked shares even before they have viewers',async()=>{
 const db=getSql(),active=await make(),expired=await make(),revoked=await make();
 await db`update playback_shares set expires_at=now()-interval '1 second' where id=${expired.id}`;
 await revokeShare(actor,revoked.id);
 const user={...actor,id:other,username:'sharing-user',role:'user' as const};
 const otherLink=crypto.randomUUID();
 await db`insert into playback_shares (id,owner_id,work_id,connection_id,account_generation,token_hash,expires_at)
   values (${otherLink},${other},${work},${connection},${generation},${crypto.randomUUID()},now()+interval '2 hours')`;
 const get=(path:string,session:typeof actor|typeof user|null)=>{
  const request=new Request(new URL('/api/v1/'+path,'https://coast.test'));
  return apiHandler({request,url:new URL(request.url),locals:{user:session},params:{path:path.split('?')[0]}} as Parameters<typeof apiHandler>[0]);
 };
 const own=await get('sharing?active=true&ownerId='+owner,user);
 expect(own.status).toBe(200);
 expect(await own.json()).toEqual([expect.objectContaining({id:otherLink,target:'website',title:'Sharing fixture',expiresAt:expect.any(String),viewers:0,card:expect.objectContaining({title:'Sharing fixture'})})]);
 const entries=await (await get('sharing?active=true',actor)).text();
 expect(entries).not.toContain(active.token);
 expect(JSON.parse(entries)).toEqual([expect.objectContaining({id:active.id,target:'vrchat',title:'Sharing fixture',expiresAt:active.expiresAt.toISOString(),viewers:0,canCopy:true,card:expect.objectContaining({title:'Sharing fixture'})})]);
 const copy=(id:string,session:typeof actor|typeof user|null)=>get(`sharing/${id}/copy`,session);
 const copied=await copy(active.id,actor);
 expect(copied.status).toBe(200);
 expect(copied.headers.get('cache-control')).toBe('private, no-store');
 expect(await copied.json()).toEqual({path:publicSharePath(active.token,'vrchat')});
 const website=await createShare(actor,{workId:work,connectionId:connection});
 expect(await (await copy(website.id,actor)).json()).toEqual({path:publicSharePath(website.token)});
 await revokeShare(actor,website.id);
 expect((await db`select encrypted_token from playback_shares where id=${website.id}`)[0].encrypted_token).toBeNull();
 for(const id of [active.id,expired.id,revoked.id])expect((await copy(id,user)).status).toBe(404);
 for(const id of [expired.id,revoked.id,otherLink])expect((await copy(id,actor)).status).toBe(404);
 expect((await copy(otherLink,user)).status).toBe(409);
 expect((await copy(active.id,null)).status).toBe(401);
 expect(await (await get('sharing/status',actor)).json()).toEqual({expiresAt:active.expiresAt.toISOString()});
 await db`update playback_shares set revoked_at=now() where id=${otherLink}`;
 expect(await (await get('sharing/status',user)).json()).toEqual({expiresAt:null});
 expect((await get('sharing?active=true',null)).status).toBe(401);
 expect((await get('providers/streams?view=history',user)).status).toBe(403);
});
run('an admin can stop viewers of one shared link without revoking it',async()=>{
 const link=await make(),otherLink=await make();
 const open=async (token:string,agent:string)=>{
  const variant=await child(await openPublicShare(token,request(publicSharePath(token,'vrchat'),agent),'fixture-address'));
  return child(await externalStream(variant.split('/')[4],request(variant)));
 };
 const a=await open(link.token,'first'), b=await open(link.token,'second');
 const unaffected=await open(otherLink.token,'first');
 const stop=(session:Omit<typeof actor,'role'>&{role:'admin'|'user'})=>{
  const path=`sharing/${link.id}/stop`;
  const request=new Request('https://coast.test/api/v1/'+path,{method:'POST'});
  return apiHandler({request,url:new URL(request.url),locals:{user:session},params:{path}} as Parameters<typeof apiHandler>[0]);
 };
 expect((await stop({...actor,id:other,role:'user'})).status).toBe(403);
 failStop=true;
 expect(await (await stop(actor)).json()).toEqual({stopped:2});
 expect(await (await stop(actor)).json()).toEqual({stopped:0});
 for(const segment of [a,b])
  await expect(externalStream(segment.split('/')[4],request(segment))).rejects.toMatchObject({status:410});
 expect(await getSql()`select id from playback_sessions where share_id=${link.id} and cleanup_pending`).toHaveLength(2);
 expect((await externalStream(unaffected.split('/')[4],request(unaffected))).status).toBe(200);
 failStop=false;
 await expireSharedViewers();
 expect(await getSql()`select id from playback_sessions where share_id=${link.id} and cleanup_pending`).toHaveLength(0);
 expect(await open(link.token,'first')).not.toBe(a);
});
run('stale availability cannot share a virtual item, and an existing link reports missing media',async()=>{
 const link=await make();
 virtualSource=true;
 await expect(make()).rejects.toMatchObject({status:404,code:'playback_source_unavailable'});
 noPlayableStream=true;
 await expect(openPublicShare(link.token,request(publicSharePath(link.token,'vrchat')),'fixture-address'))
  .rejects.toMatchObject({status:404,code:'playback_source_unavailable'});
 expect(await getSql()`select id from playback_sessions`).toHaveLength(0);
});
run('website invitations always open Coast and use its ordinary direct/relay policy without transcoding',async()=>{
 directSource=true;
 await updateConfig(actor,{allowTranscoding:false});
 await getSql()`update users set settings=${{sharedBitrateMbps:2,personalBitrateMbps:1}} where id=${owner}`;
 const link=await createShare(actor,{workId:work,connectionId:connection,hours:1});
 expect(link.target).toBe('website');expect(publicSharePath(link.token)).not.toContain('.m3u8');
 for(const suffix of ['', '.m3u8']){
  const response=await openPublicShare(link.token+suffix,request(publicSharePath(link.token)+suffix+'?play=1','AVProMobileVideo'),'fixture-address');
  expect(response.status).toBe(302);expect(response.headers.get('location')).toBe('/share#invite='+link.token);
 }
 expect((await getSql()`select count(*)::int as n from share_viewers`)[0].n).toBe(0);
 const grant=await claimShare({token:link.token},null),session=await startShared(grant.token,{mediaId:work,browser});
 expect(playbackRequests.at(-1).EnableDirectPlay).toBe(true);expect(playbackRequests.at(-1).DeviceProfile.Name).toBe('Coast browser');
 const [saved]=await getSql()`select delivery,stream_path,max_bitrate from playback_sessions where id=${session.id}`;
 expect(saved.delivery).toBe('direct');expect(saved.stream_path).not.toContain('SegmentLength');expect(saved.max_bitrate).toBe(1_000_000);
 const response=await sharedStream(grant.token,session.id,request(session.url));expect(response.headers.get('content-type')).toBe('video/mp4');await response.text();
 await getSql()`update users set settings=${{sharedBitrateMbps:2,personalBitrateMbps:0.5}} where id=${owner}`;
 const replay=await startShared(grant.token,{mediaId:work,browser});
 await (await sharedStream(grant.token,replay.id,request(replay.url))).text();
 const [limited]=await getSql()`select max_bitrate,bitrate_ceiling from playback_sessions where id=${replay.id}`;
 expect(limited.max_bitrate).toBe(500_000);expect(limited.bitrate_ceiling).toBe(500_000);
});
run('guest website opens and starts follow server collection policy across client versions',async()=>{
 const db=getSql(),link=await createShare(actor,{workId:work,connectionId:connection,hours:1});
 const kinds=async()=>(await db<{kind:string}[]>`select kind from analytics_events where share_id=${link.id} order by kind`).map(row=>row.kind);
 await claimShare({token:link.token,analyticsDisclosed:true},null);
 try {
  await changeAnalyticsPolicy({enabled:true});
  await claimShare({token:link.token},actor);
  await expect(claimShare({token:link.token,unexpected:true},null)).rejects.toThrow();
  for(const fields of [{},{analyticsDisclosed:false}]){
   const grant=await claimShare({token:link.token,...fields},null);
   await claimShare({token:link.token,...fields},null,grant.token);
   const session=await startShared(grant.token,{mediaId:work,browser});
   const progress={positionSeconds:0,event:'start',...fields};
   await expect(sharedProgress(grant.token,session.id,{...progress,unexpected:true})).rejects.toThrow();
   await sharedProgress(grant.token,session.id,progress);
   await sharedProgress(grant.token,session.id,progress);
   await sharedProgress(grant.token,session.id,{event:'stop',positionSeconds:0});
  }
  const deadline=Date.now()+2000;
  while((await kinds()).length<4 && Date.now()<deadline)await Bun.sleep(10);
  expect(await kinds()).toEqual(['share_open','share_open','share_start','share_start']);
 }finally{await changeAnalyticsPolicy({enabled:false});}
});
run('H.265 is an admin-enabled VRChat option and withdrawing it rejects existing media capabilities',async()=>{
 await expect(createShare(actor,{workId:work,connectionId:connection,target:'vrchat',videoCodec:'hevc'})).rejects.toThrow('disabled');
 await expect(updateConfig({...actor,id:other,role:'user'},{allowVrchatHevc:true})).rejects.toThrow('Administrator');
 await updateConfig(actor,{allowVrchatHevc:true});
 await expect(createShare(actor,{workId:work,connectionId:connection,target:'website',videoCodec:'hevc'})).rejects.toThrow('valid sharing');
 const link=await createShare(actor,{workId:work,connectionId:connection,target:'vrchat',videoCodec:'hevc'});
 const variant=await child(await openPublicShare(link.token,request(publicSharePath(link.token,'vrchat')),'fixture-address'));
 const body=playbackRequests.at(-1);expect(body.DeviceProfile.TranscodingProfiles[0]).toMatchObject({VideoCodec:'hevc',Container:'mp4',SegmentLength:4});
 const [saved]=await getSql()`select stream_path from playback_sessions where share_id=${link.id}`;const path=new URL(saved.stream_path,'http://fixture');
 expect(path.searchParams.get('SegmentContainer')).toBe('mp4');expect(path.searchParams.get('aac-profile')).toBe('lc');
 expect(path.searchParams.get('hevc-level')).toBe('123');
 expect(path.searchParams.has('Framerate')).toBe(false);expect(path.searchParams.has('MaxFramerate')).toBe(false);
 await updateConfig(actor,{allowVrchatHevc:false});
 await expect(externalStream(variant.split('/')[4],request(variant))).rejects.toThrow('disabled');
});
run('VRChat uses native cadence and an H.264 level sufficient for the selected 1080p59.94 source',async()=>{
 const link=await make(),grant=await claimShare({token:link.token},null),session=await startShared(grant.token,{mediaId:work,browser});
 const [saved]=await getSql()`select stream_path from playback_sessions where id=${session.id}`;const path=new URL(saved.stream_path,'http://fixture');
 expect(path.searchParams.get('h264-level')).toBe('42');expect(path.searchParams.get('SegmentLength')).toBe('4');
 expect(path.searchParams.get('AudioBitrate')).toBe('192000');expect(path.searchParams.get('AudioSampleRate')).toBe('48000');
 expect(path.searchParams.get('MaxWidth')).toBe('1920');expect(path.searchParams.has('Framerate')).toBe(false);
});
run('reusable links create separate browser viewers without changing the owner history',async()=>{
 const link=await make(),[a,b]=await Promise.all([claimShare({token:link.token},null),claimShare({token:link.token},null)]);
 expect(a.token).not.toBe(b.token);
 const first=await startShared(a.token,{mediaId:work,browser}),second=await startShared(b.token,{mediaId:work,browser});expect(first.id).not.toBe(second.id);
 const rows=await getSql()`select id,provider_device_id,max_bitrate from playback_sessions order by created_at`;
 expect(rows[0].provider_device_id).not.toBe(rows[1].provider_device_id);expect(rows[1].max_bitrate).toBe(850000);
 expect((await getSql()`select count(*)::int as n from tracking_events where user_id=${owner}`)[0].n).toBe(0);
 await expect(startShared(a.token,{mediaId:other,browser})).rejects.toThrow('only its selected item');
});
run('native link probes do not allocate viewers; media URLs are cookie-free and viewer-bound',async()=>{
 const link=await make(),url='http://coast.test'+publicSharePath(link.token,'vrchat'),entry=new URL(url).pathname.split('/').at(-1)!;
 const head=await openPublicShare(entry,new Request(url,{method:'HEAD'}),'fixture-address');expect(head.status).toBe(200);expect(head.headers.get('content-type')).toContain('mpegurl');
 const web=await createShare(actor,{workId:work,connectionId:connection,hours:1});const webUrl='http://coast.test'+publicSharePath(web.token);const html=await openPublicShare(web.token,new Request(webUrl,{headers:{accept:'text/html'}}),'fixture-address');expect(html.status).toBe(302);expect(html.headers.get('location')).toBe('/share#invite='+web.token);
 expect((await getSql()`select count(*)::int as n from share_viewers`)[0].n).toBe(0);
 const master=await openPublicShare(entry,request(url,'AVProMobileVideo (Linux;Android 14) ExoPlayerLib/1.8.0'),'fixture-address'),variant=await child(master);
 expect(new URL(variant,'http://coast.test').pathname).toEndWith('/stream.m3u8');
 const variantRequest=request(variant);
 const leaf=await child(await shareApiGet({request:variantRequest,params:{path:`external/${variant.split('/')[4]}/stream.m3u8`},cookies:{get:()=>undefined},locals:{user:null},url:new URL(variantRequest.url)} as any));
 expect(new URL(leaf,'http://coast.test').pathname).toEndWith('/stream');
 const id=leaf.split('/')[4],response=await externalStream(id,request(leaf));expect(response.status).toBe(200);await response.text();
 await openPublicShare(entry,request(url,'AVProMobileVideo (Linux;Android 14) ExoPlayerLib/1.8.0'),'fixture-address');expect((await getSql()`select count(*)::int as n from share_viewers`)[0].n).toBe(1);
 await expect(externalStream(id,request(leaf.replace(/access=[^&]+/,'access=invalid')))).rejects.toThrow('Invalid viewer');
 await revokeShare(actor,link.id);await expect(externalStream(id,request(leaf))).rejects.toThrow('revoked');
});
run('a five-hour film that needs converting gets its whole playlist, and one no film needs is refused',async()=>{
 const link=await make(),grant=await claimShare({token:link.token},null),session=await startShared(grant.token,{mediaId:work,browser});
 const variant=await child(await sharedStream(grant.token,session.id,request(session.url)));
 try{
  longTimeline=5*3600/3;
  const response=await sharedStream(grant.token,session.id,request(variant));
  expect(response.status).toBe(200);
  const playlist=await response.text();
  expect(playlist).not.toContain('fixture-upstream-secret');
  const parts=playlist.split('\n').filter(line=>line&&!line.startsWith('#'));
  expect(parts).toHaveLength(longTimeline);
  const last=await sharedStream(grant.token,session.id,request(parts.at(-1)!));
  expect(last.status).toBe(200);
  await last.text();
  longTimeline=30_000;
  await expect(sharedStream(grant.token,session.id,request(variant))).rejects.toThrow('too large');
 }finally{longTimeline=0;}
});
run('VRChat viewers use the normal personal target inside an independently larger sharing budget',async()=>{
 await getSql()`update users set settings=${{personalBitrateMbps:1,sharedBitrateMbps:40}} where id=${owner}`;
 const link=await make(),grants=await Promise.all([claimShare({token:link.token},null),claimShare({token:link.token},null)]);
 for(const grant of grants)await startShared(grant.token,{mediaId:work,browser});
 const rows=await getSql()`select v.desired_bitrate,p.max_bitrate,p.bitrate_ceiling from share_viewers v join playback_sessions p on p.id=v.playback_id`;
 expect(rows).toHaveLength(2);
 for(const row of rows)expect(row).toMatchObject({desired_bitrate:1_000_000,max_bitrate:1_000_000,bitrate_ceiling:1_000_000});
});
run('a larger shared pool restores normal targets and a smaller pool reduces the same viewer again',async()=>{
 await getSql()`update system_settings set value=jsonb_set(value,'{maxBitrateMbps}','4') where key='coast'`;
 await getSql()`update users set settings=${{personalBitrateMbps:4,sharedBitrateMbps:4}} where id=${owner}`;
 const link=await make(),grants=await Promise.all(Array.from({length:3},()=>claimShare({token:link.token},null)));
 const sessions=[];for(const grant of grants)sessions.push(await startShared(grant.token,{mediaId:work,browser}));
 const last=sessions[2];expect((await getSql()`select max_bitrate from playback_sessions where id=${last.id}`)[0].max_bitrate).toBe(1_100_000);
 for(const [budget,expected]of [[40,4_000_000],[4,1_100_000]]){
  await getSql()`update users set settings=${{personalBitrateMbps:4,sharedBitrateMbps:budget}} where id=${owner}`;
  await getSql()`update share_viewers set last_seen_at=now()-interval '11 seconds'`;
  const response=await sharedStream(grants[2].token,last.id,request(last.url));expect(response.status).toBe(200);await response.text();
  const [row]=await getSql()`select v.desired_bitrate,p.max_bitrate,p.bitrate_ceiling from share_viewers v join playback_sessions p on p.id=v.playback_id where p.id=${last.id}`;
  expect(row).toMatchObject({desired_bitrate:expected,max_bitrate:expected,bitrate_ceiling:4_000_000});
 }
});
run('a saved stable segment URL moves to a new provider generation after another viewer joins',async()=>{
 const link=await make(),a=await claimShare({token:link.token},null),b=await claimShare({token:link.token},null);
 const first=await startShared(a.token,{mediaId:work,browser});
 const variant=await child(await sharedStream(a.token,first.id,request(first.url)));
 const segment=await child(await sharedStream(a.token,first.id,request(variant)));
 const before=await (await sharedStream(a.token,first.id,request(segment))).json();
 const second=await startShared(b.token,{mediaId:work,browser});
 const [otherBefore]=await getSql()`select provider_session_id from playback_sessions where id=${second.id}`;
 const results=await Promise.all([sharedStream(a.token,first.id,request(segment)),sharedStream(a.token,first.id,request(segment))]);
 const after=await results[0].json();await results[1].text();expect(after.session).not.toBe(before.session);expect(Number(after.rate)).toBeLessThan(Number(before.rate));expect(stops).toHaveLength(1);
 expect(stops[0].device).not.toBe(owner);expect((await getSql()`select provider_session_id from playback_sessions where id=${second.id}`)[0].provider_session_id).toBe(otherBefore.provider_session_id);
});
run('admission respects the aggregate budget, and idle viewers release their slot',async()=>{
 await getSql()`update users set settings=${{sharedBitrateMbps:2,personalBitrateMbps:0.5}} where id=${owner}`;
 const link=await website(),otherLink=await website(),grants=await Promise.all(Array.from({length:4},(_,i)=>claimShare({token:i%2?otherLink.token:link.token},null)));
 for(let i=0;i<3;i++)await startShared(grants[i].token,{mediaId:work,browser});
 await expect(startShared(grants[3].token,{mediaId:work,browser})).rejects.toThrow('bandwidth is full');
 const unadmitted=await shareViewer(grants[3].token);
 await getSql()`update share_viewers set created_at=now()-interval '1 hour' where id=${unadmitted.viewer_id}`;
 // Claims are concurrent: the oldest claim may be the fourth, unadmitted viewer.
 // Expire a known admitted viewer rather than relying on insertion order.
 const admitted=await shareViewer(grants[0].token);
 const [old]=await getSql()`update share_viewers set last_seen_at=now()-interval '3 minutes' where id=${admitted.viewer_id} and playback_id is not null returning id`;
 expect(old.id).toBe(admitted.viewer_id);
 await expireSharedViewers();expect(stops).toHaveLength(1);
 expect((await getSql()`select ended_at from share_viewers where id=${old.id}`)[0].ended_at).toBeTruthy();
 await startShared(grants[3].token,{mediaId:work,browser});
 expect((await sharedStreamRows('now')).length).toBe(3);expect((await sharedStreamRows('history')).length).toBe(1);
});
run('a paused VRChat viewer retains its HLS URLs and bandwidth slot until the idle timeout',async()=>{
 const db=getSql(),link=await make(),other=await make();
 await db`update system_settings set value=value-'vrchatViewerIdleMinutes' where key='coast'`;
 await db`update users set settings=${{sharedBitrateMbps:1}} where id=${owner}`;
 const open=(token:string)=>openPublicShare(token,request(publicSharePath(token,'vrchat')),'fixture-address');
 const variant=await child(await open(link.token));
 const id=variant.split('/')[4];
 const segment=await child(await externalStream(id,request(variant)));
 const initial=await (await externalStream(id,request(segment))).json();
 expect(initial.session).toBeTruthy();

 await db`update share_viewers set last_seen_at=now()-interval '29 minutes' where playback_id=${id}`;
 await expireSharedViewers();
 expect(stops).toHaveLength(0);
 expect(await sharedStreamRows('now')).toHaveLength(0);
 await expect(open(other.token)).rejects.toMatchObject({status:429});
 const resumed=await externalStream(id,request(segment));
 expect(resumed.status).toBe(200);
 expect((await resumed.json()).session).toBe(initial.session);
 expect(playbackRequests).toHaveLength(1);

 await db`update share_viewers set last_seen_at=now()-interval '31 minutes' where playback_id=${id}`;
 await expireSharedViewers();
 expect(stops.map(stop=>stop.session)).toEqual([initial.session]);
 await expect(externalStream(id,request(segment))).rejects.toMatchObject({status:410});
 expect((await open(other.token)).status).toBe(200);
});
run('administrators can change the VRChat idle timeout for existing viewers',async()=>{
 const db=getSql(),link=await make();
 const variant=await child(await openPublicShare(link.token,request(publicSharePath(link.token,'vrchat')),'fixture-address'));
 const id=variant.split('/')[4];
 await db`update share_viewers set last_seen_at=now()-interval '6 minutes' where playback_id=${id}`;
 await expect(updateConfig({...actor,id:other,role:'user'},{vrchatViewerIdleMinutes:5})).rejects.toThrow('Administrator');
 await expect(updateConfig(actor,{vrchatViewerIdleMinutes:0})).rejects.toThrow();
 await expireSharedViewers();
 expect(stops).toHaveLength(0);
 await updateConfig(actor,{vrchatViewerIdleMinutes:5});
 await expireSharedViewers();
 expect(stops).toHaveLength(1);
 await expect(externalStream(id,request(variant))).rejects.toMatchObject({status:410});
});
run('only an administrator can set independent personal and shared bandwidth limits',async()=>{
 const user={...actor,id:other,role:'user' as const};
 await updateUserSettings(user,{personalBitrateMbps:999,sharedBitrateMbps:999});
 expect((await getSql()`select settings from users where id=${other}`)[0].settings.personalBitrateMbps).toBeUndefined();
 await expect(updateUser(user,owner,{sharedBitrateMbps:999})).rejects.toThrow('Administrator');
 await updateUser(actor,other,{personalBitrateMbps:4,sharedBitrateMbps:8});expect((await getSql()`select settings from users where id=${other}`)[0].settings).toMatchObject({personalBitrateMbps:4,sharedBitrateMbps:8});
});

run('expiry and account replacement invalidate existing cookie-free resource grants',async()=>{
 const link=await make(),url='http://coast.test/share/'+link.token;
 const variant=await child(await openPublicShare(link.token,request(url),'fixture-address'));
 const id=variant.split('/')[4];
 await getSql()`update playback_shares set expires_at=now()-interval '1 second' where id=${link.id}`;
 // Whoever watches goes on until the limit of that one playback. Opening the link again does not work any more.
 expect((await externalStream(id,request(variant))).status).toBe(200);
 await expect(openPublicShare(link.token,request(url),'fixture-address')).rejects.toMatchObject({status:410});
 await getSql()`update playback_sessions set expires_at=now()-interval '1 second' where id=${id}`;
 await expect(externalStream(id,request(variant))).rejects.toThrow('expired');
 await getSql()`update playback_sessions set expires_at=now()+interval '1 hour' where id=${id}`;
 await getSql()`update playback_shares set expires_at=now()+interval '1 hour' where id=${link.id}`;
 await getSql()`update provider_connections set account_generation=${crypto.randomUUID()} where id=${connection}`;
 await expect(externalStream(id,request(variant))).rejects.toThrow('no longer accessible');
 await getSql()`update provider_connections set account_generation=${generation} where id=${connection}`;
});
run('failed encoder cleanup remains durable and retries without resurrecting playback',async()=>{
 const link=await make(),grant=await claimShare({token:link.token},null);
 const session=await startShared(grant.token,{mediaId:work,browser});
 const [viewer]=await getSql()`select id from share_viewers where playback_id=${session.id}`;
 failStop=true;await expect(releaseViewer(owner,viewer.id)).rejects.toThrow('HTTP 400');
 expect((await getSql()`select state,cleanup_pending from playback_sessions where id=${session.id}`)[0]).toMatchObject({state:'stopped',cleanup_pending:true});
 failStop=false;await expireSharedViewers();
 expect((await getSql()`select state,cleanup_pending from playback_sessions where id=${session.id}`)[0]).toMatchObject({state:'stopped',cleanup_pending:false});
 await expect(sharedStream(grant.token,session.id,request(session.url))).rejects.toThrow('expired');
});

run('Active streams attributes shared viewers and excludes matching Jellyfin observations',async()=>{
 const link=await make(),grant=await claimShare({token:link.token},null),session=await startShared(grant.token,{mediaId:work,browser});
 const [playback]=await getSql()`select provider_device_id from playback_sessions where id=${session.id}`;
 await getSql()`insert into server_stream_scans(instance_id,connection_id,account_generation) values(${instance},${connection},${generation}) on conflict(instance_id) do update set checked_at=now()`;
 await getSql()`insert into server_stream_sessions(instance_id,session_id,external_item_id,snapshot) values(${instance},'duplicated-server-observation','item',${{id:'provider',deviceId:playback.provider_device_id,externalId:'item',username:'Fixture',title:'Sharing fixture'}})`;
 const now=await activeStreams(actor);expect(now.streams).toHaveLength(1);expect(now.streams[0].sharing).toMatchObject({creator:'sharing-admin',viewers:1,estimated:true});expect((await streamCount(actor)).active).toBe(1);
 expect(JSON.stringify(now)).not.toContain('fixture-upstream-secret');
 const [viewer]=await getSql()`select id from share_viewers where playback_id=${session.id}`;await releaseViewer(owner,viewer.id);
 expect((await activeStreams(actor,{view:'history'})).streams.some(stream=>stream.sharing?.creator==='sharing-admin')).toBe(true);
});

run('reopening the same viewer retains the previous playback in shared history',async()=>{
 const link=await make(),grant=await claimShare({token:link.token},null),first=await startShared(grant.token,{mediaId:work,browser});
 const [viewer]=await getSql()`select id from share_viewers where playback_id=${first.id}`;await releaseViewer(owner,viewer.id);
 const second=await startShared(grant.token,{mediaId:work,browser});expect(second.id).not.toBe(first.id);
 expect((await sharedStreamRows('history')).map(row=>row.id)).toContain(first.id);
 expect((await sharedStreamRows('now')).map(row=>row.id)).toEqual([second.id]);
});

run('rebalancing never raises a viewer above its selected lower bitrate ceiling',async()=>{
 const link=await make(),grant=await claimShare({token:link.token},null);
 const session=await startShared(grant.token,{mediaId:work,browser:{...browser,maxBitrate:600000}});
 const response=await sharedStream(grant.token,session.id,request(session.url));await response.text();
 expect((await getSql()`select max_bitrate from playback_sessions where id=${session.id}`)[0].max_bitrate).toBe(600000);expect(stops).toHaveLength(0);
});

run('replay stops retired encoders before preparing another independent session',async()=>{
 const link=await make(),grant=await claimShare({token:link.token},null);
 for(let index=0;index<6;index++){
  const session=await startShared(grant.token,{mediaId:work,browser});
  await (await sharedStream(grant.token,session.id,request(session.url))).text();
 }
 expect(stops).toHaveLength(5);
 expect((await getSql()`select count(*)::int as n from playback_sessions where cleanup_pending`)[0].n).toBe(0);
 expect((await getSql()`select count(*)::int as n from playback_sessions where state<>'stopped'`)[0].n).toBe(1);
});

run('failed cleanup blocks replacements and other viewer starts until the stop succeeds',async()=>{
 const link=await make(),a=await claimShare({token:link.token},null),b=await claimShare({token:link.token},null);
 await startShared(a.token,{mediaId:work,browser});failStop=true;
 await expect(startShared(a.token,{mediaId:work,browser})).rejects.toThrow('HTTP 400');
 await expect(startShared(b.token,{mediaId:work,browser})).rejects.toThrow('HTTP 400');
 expect((await getSql()`select count(*)::int as n from playback_sessions`)[0].n).toBe(1);
 failStop=false;await startShared(a.token,{mediaId:work,browser});
 expect(stops).toHaveLength(1);
 expect((await getSql()`select count(*)::int as n from playback_sessions where cleanup_pending`)[0].n).toBe(0);
});

run('a preparation snapshot cannot leave a newer attached encoder running',async()=>{
 const link=await make(),grant=await claimShare({token:link.token},null),stale=await shareViewer(grant.token);
 const first=await startShared(grant.token,{mediaId:work,browser});
 const [old]=await getSql()`select provider_session_id from playback_sessions where id=${first.id}`;
 const second=await prepareShared(stale,{mediaId:work,browser});
 expect(second.id).not.toBe(first.id);expect(stops.map(stop=>stop.session)).toEqual([old.provider_session_id]);
});

run('lowering a budget retains the earliest admitted viewers and durably stops the excess',async()=>{
 const link=await make(),grants=await Promise.all(Array.from({length:3},()=>claimShare({token:link.token},null)));
 for(const grant of grants)await startShared(grant.token,{mediaId:work,browser});
 const [retained]=await getSql()`select v.id,v.playback_id,v.token_hash from share_viewers v order by created_at,id limit 1`;
 await getSql()`update users set settings=${{sharedBitrateMbps:1}} where id=${owner}`;
 await getSql()`update share_viewers set last_seen_at=now()-interval '11 seconds'`;
 // Make the evicted viewer encounter the new budget first: its 429 must not roll back reconciliation.
 const {hashToken}=await import('../src/lib/server/auth');
 const survivor=(await Promise.all(grants.map(async grant=>({...grant,hash:await hashToken(grant.token)})))).find(grant=>grant.hash===retained.token_hash)!;
 const rejected=grants.find(grant=>grant.token!==survivor.token)!;
 const rejectedViewer=await shareViewer(rejected.token);
 await expect(sharedStream(rejected.token,rejectedViewer.playback_id,request('/stream'))).rejects.toMatchObject({status:429});
 expect((await getSql()<{id:string}[]>`select id from share_viewers where ended_at is null`).map(row=>row.id)).toEqual([retained.id]);
 expect(stops).toHaveLength(2);
 const response=await sharedStream(survivor.token,retained.playback_id,request('/stream'));expect(response.status).toBe(200);await response.text();
 expect((await getSql()`select max_bitrate from playback_sessions where id=${retained.playback_id}`)[0].max_bitrate).toBe(850000);
});

run('in-flight shared dispatches finish before replay retires their encoder',async()=>{
 const link=await make(),grant=await claimShare({token:link.token},null),first=await startShared(grant.token,{mediaId:work,browser});
 let entered!:()=>void,release!:()=>void;
 const entering=new Promise<void>(resolve=>{entered=resolve;});
 manifestBarrier={entered,ready:new Promise(resolve=>{release=resolve;})};
 const resource=sharedStream(grant.token,first.id,request(first.url));await entering;
 const replay=startShared(grant.token,{mediaId:work,browser});
 try{
  for(let i=0;i<100;i++){if((await getSql()`select preparation_token from share_viewers where playback_id=${first.id}`)[0]?.preparation_token)break;await new Promise(resolve=>setTimeout(resolve,10));}
  expect((await getSql()`select count(*)::int as n from share_request_leases where playback_id=${first.id}`)[0].n).toBe(1);
  expect(stops).toHaveLength(0);
 }finally{release();}
 await (await resource).text();const second=await replay;
 expect(second.id).not.toBe(first.id);expect(stops).toHaveLength(1);
 expect((await getSql()`select count(*)::int as n from share_request_leases`)[0].n).toBe(0);
});

run('quality handoffs drain parallel dispatches and crashed request leases expire',async()=>{
 const link=await make(),a=await claimShare({token:link.token},null),first=await startShared(a.token,{mediaId:work,browser});
 let entered!:()=>void,release!:()=>void;
 const entering=new Promise<void>(resolve=>{entered=resolve;});
 manifestBarrier={entered,ready:new Promise(resolve=>{release=resolve;})};
 const resource=sharedStream(a.token,first.id,request(first.url));await entering;
 const b=await claimShare({token:link.token},null);await startShared(b.token,{mediaId:work,browser});
 const changing=sharedStream(a.token,first.id,request(first.url));
 try{
  for(let i=0;i<100;i++){if((await getSql()`select preparation_token from share_viewers where playback_id=${first.id}`)[0]?.preparation_token)break;await new Promise(resolve=>setTimeout(resolve,10));}
  expect(stops).toHaveLength(0);
 }finally{release();}
 await (await resource).text();await (await changing).text();expect(stops).toHaveLength(1);
 const [viewer]=await getSql()`select id from share_viewers where playback_id=${first.id}`;
 await getSql()`insert into share_request_leases(id,viewer_id,playback_id,expires_at) values(${crypto.randomUUID()},${viewer.id},${first.id},now()-interval '1 second')`;
 await startShared(a.token,{mediaId:work,browser});expect(stops).toHaveLength(2);
 expect((await getSql()`select count(*)::int as n from share_request_leases`)[0].n).toBe(0);
});


run('aborting shared preparation through the API retires its reservation and cannot publish a session',async()=>{
 const link=await make(),grant=await claimShare({token:link.token},null),abort=new AbortController();
 let enter!:()=>void,release!:()=>void;
 const entered=new Promise<void>(resolve=>enter=resolve),released=new Promise<void>(resolve=>release=resolve);
 playbackInfoBarrier={entered:enter,ready:released};
 const url=new URL('http://coast.test/api/share/playback');
 const pending=shareApiPost({url,params:{path:'playback'},locals:{user:null},cookies:{get:()=>grant.token},request:new Request(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mediaId:work,browser}),signal:abort.signal})} as unknown as Parameters<typeof shareApiPost>[0]);
 await entered;
 try{abort.abort(new DOMException('Viewer closed','AbortError'));}finally{release();}
 const response=await pending;expect(response.ok).toBe(false);
 const [viewer]=await getSql()<{ended_at:Date|null;preparing_until:Date|null;preparation_token:string|null;playback_id:string|null}[]>`select ended_at,preparing_until,preparation_token,playback_id from share_viewers where share_id=${link.id}`;
 expect(viewer.ended_at).not.toBeNull();expect(viewer.preparing_until).toBeNull();expect(viewer.preparation_token).toBeNull();expect(viewer.playback_id).toBeNull();
 expect((await getSql()<{id:string}[]>`select id from playback_sessions where share_id=${link.id} and state<>'stopped'`)).toHaveLength(0);
 expect((await getSql()<{id:string}[]>`select id from tracking_events where user_id=${owner}`)).toHaveLength(0);
 const retry=await startShared(grant.token,{mediaId:work,browser});expect(retry.shareId).toBe(link.id);
});

run('withdrawn quality handoffs leave the encoder generation intact and release their preparation fence',async()=>{
 const link=await make(),a=await claimShare({token:link.token},null),first=await startShared(a.token,{mediaId:work,browser});
 const [before]=await getSql()`select provider_session_id,max_bitrate from playback_sessions where id=${first.id}`;
 let entered!:()=>void,release!:()=>void;
 const entering=new Promise<void>(resolve=>{entered=resolve;});manifestBarrier={entered,ready:new Promise(resolve=>{release=resolve;})};
 const resource=sharedStream(a.token,first.id,request(first.url));await entering;
 const b=await claimShare({token:link.token},null);await startShared(b.token,{mediaId:work,browser});
 const abort=new AbortController();
 const changing=sharedStream(a.token,first.id,new Request(request(first.url),{signal:abort.signal}));
 try{
  for(let i=0;i<100;i++){if((await getSql()`select preparation_token from share_viewers where playback_id=${first.id}`)[0]?.preparation_token)break;await new Promise(resolve=>setTimeout(resolve,10));}
  expect((await getSql()`select preparation_token from share_viewers where playback_id=${first.id}`)[0]?.preparation_token).not.toBeNull();
  abort.abort(new DOMException('Viewer closed','AbortError'));await expect(changing).rejects.toThrow('Viewer closed');
  expect(stops).toHaveLength(0);
  const [after]=await getSql()`select provider_session_id,max_bitrate from playback_sessions where id=${first.id}`;
  expect(after.provider_session_id).toBe(before.provider_session_id);expect(after.max_bitrate).toBe(before.max_bitrate);
  expect((await getSql()`select preparation_token from share_viewers where playback_id=${first.id}`)[0].preparation_token).toBeNull();
 }finally{release();await (await resource).text();}
 const retry=await sharedStream(a.token,first.id,request(first.url));await retry.text();expect(stops).toHaveLength(1);
 expect((await getSql()`select count(*)::int as n from share_request_leases`)[0].n).toBe(0);
});

const website=async(options:{autoRevoke?:boolean;trackProgress?:boolean}={})=>createShare(actor,{workId:work,connectionId:connection,hours:1,...options});
const joinWebsite=async(token:string)=>{
 const grant=await claimShare({token},null),playback=await startShared(grant.token,{mediaId:work,browser});
 return {playback,report:(event:string,positionSeconds:number,playedSeconds:number)=>sharedProgress(grant.token,playback.id,{event,positionSeconds,playedSeconds})};
};
const watchCount=async(id:string)=>(await getSql()`select count(*)::int as total from tracking_events where user_id=${owner} and source_event_id=${`share:${id}`}`)[0].total;

run('share auto-revocation is opt-in, starts after use, and protects a second active viewer',async()=>{
 const db=getSql();
 await db`update users set settings=${{sharedBitrateMbps:5,personalBitrateMbps:1}} where id=${owner}`;
 const [unused,regular,automatic]=await Promise.all([website({autoRevoke:true}),website(),website({autoRevoke:true})]);
 await claimShare({token:unused.token},null);
 const untracked=await joinWebsite(regular.token);
 expect(untracked.playback.measureSharePlayback).toBe(false);
 await untracked.report('start',0,0);
 await untracked.report('progress',595,595);
 expect(await watchCount(regular.id)).toBe(0);
 expect(await presence(owner)).toHaveLength(0);
 const first=await joinWebsite(automatic.token),second=await joinWebsite(automatic.token);
 await first.report('start',0,0);
 await second.report('start',0,0);
 await db`update share_viewers set last_seen_at=now()-interval '11 minutes' where share_id=${regular.id} or playback_id=${first.playback.id}`;
 await expireSharedViewers();
 expect(await db`select id from playback_shares where revoked_at is not null`).toHaveLength(0);
 await db`update share_viewers set last_seen_at=now()-interval '11 minutes' where playback_id=${second.playback.id}`;
 await expireSharedViewers();
 expect(await db`select id from playback_shares where revoked_at is not null`).toEqual([{id:automatic.id}]);
 await expect(claimShare({token:automatic.token},null)).rejects.toMatchObject({status:410});
});

run('browser coverage records one watch per opted-in link and starts the completion grace after viewers leave',async()=>{
 const db=getSql();
 await db`update users set settings=${{sharedBitrateMbps:5,personalBitrateMbps:1}} where id=${owner}`;
 const link=await website({trackProgress:true,autoRevoke:true});
 const a=await joinWebsite(link.token),b=await joinWebsite(link.token);
 expect(a.playback.measureSharePlayback).toBe(true);
 await db`update playback_sessions set created_at=now()-interval '10 minutes' where share_id=${link.id}`;
 await a.report('start',0,0);
 await b.report('start',0,0);
 await a.report('progress',595,5);
 expect(await watchCount(link.id)).toBe(0);
 expect((await presence(owner)).filter(row=>row.source==='share')).toHaveLength(1);
 await Promise.all([a.report('ended',600,550),b.report('ended',600,545)]);
 expect(await watchCount(link.id)).toBe(1);
 expect((await presence(owner)).filter(row=>row.source==='share')).toHaveLength(0);
 await expireSharedViewers();
 expect((await db`select revoked_at from playback_shares where id=${link.id}`)[0].revoked_at).toBeNull();
 await db`update playback_shares set completed_at=now()-interval '3 minutes' where id=${link.id}`;
 await db`update share_viewers set ended_at=now()-interval '3 minutes' where share_id=${link.id}`;
 await expireSharedViewers();
 expect((await db`select revoked_at from playback_shares where id=${link.id}`)[0].revoked_at).toBeInstanceOf(Date);
});

run('VRChat estimates coverage from complete segment responses without counting repeats or pooling viewers',async()=>{
 nativeTimeline=true;
 const link=await createShare(actor,{workId:work,connectionId:connection,target:'vrchat',trackProgress:true});
 async function resources(agent:string){
  const variant=await child(await openPublicShare(link.token,request(publicSharePath(link.token,'vrchat'),agent),'fixture-address'));
  const manifest=await (await externalStream(variant.split('/')[4],request(variant,agent))).text();
  return manifest.split('\n').filter(line=>line&&!line.startsWith('#'));
 }
 const a=await resources('vrchat-a'),b=await resources('vrchat-b');
 const probe=await externalStream(a[9].split('/')[4],new Request(new URL(a[9],'http://coast.test'),{headers:{Range:'bytes=0-0'}}));
 expect(await probe.text()).toHaveLength(1);
 expect(await presence(owner)).toHaveLength(0);
 async function download(path:string){
  const response=await externalStream(path.split('/')[4],new Request(new URL(path,'http://coast.test'),{headers:{Range:'bytes=0-'}}));
  expect(response.status).toBe(206);
  await response.arrayBuffer();
 }
 await Promise.all([download(a[9]),download(a[9])]);
 expect((await presence(owner)).find(row=>row.source==='vrchat-share')?.progress).toBeCloseTo(0.1);
 for(let index=0;index<8;index++)await download(b[index]);
 expect(await watchCount(link.id)).toBe(0);
 await download(b[8]);
 expect(await watchCount(link.id)).toBe(1);
 await download(b[9]);
 expect(await watchCount(link.id)).toBe(1);
});

const picture=avatarPacks[0]!.artwork[0]!.image,news=(user=owner)=>getSql()`select kind,title,body,data from notifications where user_id=${user} order by created_at,id`;
const allow=()=>getSql()`update system_settings set value=value||'{"experimentalParties":true,"allowSocial":true}'::jsonb where key='coast'`;
run('a guest of the new page says who they are and answers once, and the sender hears both',async()=>{
 const db=getSql();await db`delete from notifications`;await allow();
 await db`insert into ratings(user_id,media_id,value) values(${owner},${work},4.5) on conflict do nothing`;
 const at=new Date(Date.now()+3600000).toISOString();
 const link=await createShare(actor,{workId:work,connectionId:connection,page:'next',signed:true,together:true,startsAt:at});
 const grant=await claimShare({token:link.token},null),second=await claimShare({token:link.token},null);
 const viewer=()=>shareViewer(grant.token);
 let guest=await guestState(await viewer());
 expect(guest.sender).toEqual({name:'sharing-admin',picture:undefined});
 expect(guest.party).toMatchObject({startsAt:at});
 // Someone who only looked is seen by nobody else.
 expect(guest.party!.people.map(({you,host})=>[you,host])).toEqual([[false,true],[true,false]]);
 await expect(meetGuest(await viewer(),{coming:true})).rejects.toMatchObject({status:400});
 await expect(meetGuest(await viewer(),{picture:'https://evil.invalid/a.png'})).rejects.toThrow();
 guest=await meetGuest(await viewer(),{name:' Ro\u202Ewan ',picture,coming:true});
 expect(guest.you).toEqual({name:'Ro wan',picture});
 await meetGuest(await viewer(),{coming:false});await meetGuest(await viewer(),{coming:true});
 expect((await guestState(await shareViewer(second.token))).party!.people.map(({name})=>name)).toEqual(['sharing-admin','Ro wan','']);
 expect((await guestState(await viewer())).theirs).toBeUndefined();
 await expect(answerShare(await viewer(),{})).rejects.toMatchObject({status:400});
 guest=await answerShare(await viewer(),{stars:4,felt:feltSigns[5],words:'So good'});
 expect(guest).toMatchObject({answer:{stars:4,felt:feltSigns[5],words:'So good'},theirs:4.5});
 await expect(answerShare(await viewer(),{stars:1})).rejects.toMatchObject({status:409});
 const told=await news();
 expect(told.map((one:any)=>[one.kind,one.title,one.body])).toEqual([['shared-link','Ro wan will be there',null],['shared-link',`Ro wan gave it 4 stars ${feltSigns[5]}`,'So good']]);
 expect(told[0].data.destination).toBe('/next/share?id='+link.id);
 await revokeShare(actor,link.id);
 // Taken back is closed, also for an answer.
 await expect(shareViewer(grant.token,'answer')).rejects.toMatchObject({status:410});
});
run('an answer still arrives for an hour after a link ran out, and nothing else opens',async()=>{
 const link=await createShare(actor,{workId:work,connectionId:connection,page:'next',signed:false}),grant=await claimShare({token:link.token},null);
 expect((await guestState(await shareViewer(grant.token))).sender).toBeUndefined();
 await expect(senderPicture(await shareViewer(grant.token))).rejects.toMatchObject({status:404});
 await expect(streamCover(await shareViewer(grant.token),new Request('http://coast.test'))).rejects.toMatchObject({status:404});
 await getSql()`update playback_shares set expires_at=now()-interval '20 minutes' where id=${link.id}`;
 await expect(shareViewer(grant.token)).rejects.toMatchObject({status:410});
 expect((await answerShare(await shareViewer(grant.token,'answer'),{stars:3})).theirs).toBeUndefined();
 await getSql()`update playback_shares set expires_at=now()-interval '61 minutes' where id=${link.id}`;
 await expect(shareViewer(grant.token,'answer')).rejects.toMatchObject({status:410});
});
run('a friend who opens it signed in, or signs in after, hears of it once, and a stranger never',async()=>{
 const db=getSql();await db`delete from notifications`;await allow();
 const them={id:other,username:'sharing-user',role:'user' as const,email:null,settings:{}};
 const create=(signed=true)=>createShare(actor,{workId:work,connectionId:connection,page:'next',signed});
 const strange=await create();await claimShare({token:strange.token},them);
 expect(await news(other)).toHaveLength(0);
 const [a,b]=[owner,other].sort();
 await db`insert into friendships(user_a,user_b,requested_by,state) values(${a},${b},${owner},'accepted')`;
 try{
  const hidden=await create(false);await claimShare({token:hidden.token},them);
  expect(await news(other)).toHaveLength(0);
  const link=await create(),before=await claimShare({token:link.token},null);
  expect((await guestState(await shareViewer(before.token))).yours).toBeUndefined();
  await expect(claimShare({},null,before.token)).rejects.toMatchObject({status:400});
  await expect(claimShare({},them)).rejects.toMatchObject({status:400});
  const after=await claimShare({},them,before.token);
  expect(after.token).toBe(before.token);
  await claimShare({},them,before.token);await claimShare({token:link.token},them);
  const told=await news(other);
  expect(told).toHaveLength(1);expect(told[0].kind).toBe('recommendation');
  expect(await guestState(await shareViewer(after.token))).toMatchObject({you:{name:'sharing-user'},yours:undefined});
 }finally{await db`delete from friendships where user_a=${a} and user_b=${b}`;}
});
run('only the new page takes what is new, and a time needs everyone together',async()=>{
 const create=(more:object)=>createShare(actor,{workId:work,connectionId:connection,...more}),soon=new Date(Date.now()+3600000).toISOString();
 await allow();
 await expect(create({signed:true})).rejects.toMatchObject({status:400});
 await expect(create({page:'next',startsAt:soon})).rejects.toMatchObject({status:400});
 await expect(create({page:'next',together:true,startsAt:new Date(Date.now()-1000).toISOString()})).rejects.toMatchObject({status:400});
 await expect(create({page:'next',target:'vrchat'})).rejects.toMatchObject({status:400});
 const classic=await create({}),grant=await claimShare({token:classic.token},null);
 await expect(meetGuest(await shareViewer(grant.token),{name:'Rowan'})).rejects.toMatchObject({status:404});
 expect((await openPublicShare(classic.token,request('/share/x'),'1.1.1.1')).headers.get('location')).toStartWith('/share#invite=');
 const next=await create({page:'next'});
 expect((await openPublicShare(next.token,request('/share/x'),'1.1.1.1')).headers.get('location')).toStartWith('/next/share#invite=');
});
const runOut=(id:string,ago='1 second')=>getSql()`update playback_shares set expires_at=now()-${ago}::interval where id=${id}`;
run('whoever is watching when a link runs out gets to finish, and nobody starts after it',async()=>{
 const db=getSql(),link=await createShare(actor,{workId:work,connectionId:connection,page:'next',trackProgress:true});
 const watching=await claimShare({token:link.token},null),looking=await claimShare({token:link.token},null);
 const playback=await startShared(watching.token,{mediaId:work,browser});
 const variant=await child(await sharedStream(watching.token,playback.id,request(playback.url)));
 await sharedProgress(watching.token,playback.id,{event:'start',positionSeconds:0});
 // The movie is ten minutes long: that, and an hour for pauses, is the most it goes on.
 const [{limit}]=await db`select extract(epoch from p.expires_at-s.expires_at)::int as limit from playback_sessions p join playback_shares s on s.id=p.share_id where p.id=${playback.id}`;
 expect(limit).toBe(70*60);
 await runOut(link.id);
 await expireSharedViewers();
 expect(stops).toHaveLength(0);
 // It goes on: the page, the picture, the place, and the note of who watches.
 expect(await sharedState(watching.token)).toMatchObject({id:link.id});
 const segment=await child(await sharedStream(watching.token,playback.id,request(variant)));
 expect((await sharedStream(watching.token,playback.id,request(segment))).status).toBe(200);
 await db`update share_viewers set last_seen_at=now()-interval '30 seconds' where playback_id=${playback.id}`;
 expect((await sharedStream(watching.token,playback.id,request(segment))).status).toBe(200);
 await sharedProgress(watching.token,playback.id,{event:'progress',positionSeconds:300});
 expect(await sharedStreamRows('now')).toHaveLength(1);
 expect((await presence(owner)).map(row=>row.source)).toEqual(['share']);
 // Nothing begins any more, for them or for anyone else.
 for(const again of [()=>startShared(watching.token,{mediaId:work,browser}),()=>startShared(looking.token,{mediaId:work,browser}),
  ()=>sharedState(looking.token),()=>claimShare({token:link.token},null),()=>claimShare({token:link.token},null,watching.token),
  ()=>sharedPresentation({token:link.token},null),()=>sharedPresentation({},null,watching.token),
  ()=>sharedHero(link.id,watching.token,new AbortController().signal),()=>sharedInsights(link.id,watching.token,'tmdb',1)])
  await expect(again()).rejects.toMatchObject({status:410});
 await expect(sharedStream(looking.token,playback.id,request(segment))).rejects.toMatchObject({status:410});
 expect((await sharedStream(watching.token,playback.id,request(segment))).status).toBe(200);
 // The end counts for the owner, what they thought still arrives, and it does not play again.
 await db`update playback_sessions set created_at=now()-interval '11 minutes' where id=${playback.id}`;
 await sharedProgress(watching.token,playback.id,{event:'ended',positionSeconds:600,playedSeconds:600});
 expect((await db`select completed_at from playback_shares where id=${link.id}`)[0].completed_at).toBeInstanceOf(Date);
 await expect(sharedStream(watching.token,playback.id,request(segment))).rejects.toMatchObject({status:410});
 await expect(startShared(watching.token,{mediaId:work,browser})).rejects.toMatchObject({status:410});
 // The page stays for the moment it needs to show the end.
 expect(await sharedState(watching.token)).toMatchObject({id:link.id});
 await db`update share_viewers set ended_at=now()-interval '31 seconds' where playback_id=${playback.id}`;
 await expect(sharedState(watching.token)).rejects.toMatchObject({status:410});
 await runOut(link.id,'2 hours');
 expect((await answerShare(await shareViewer(watching.token,'answer'),{stars:4})).answer).toMatchObject({stars:4});
 await expect(shareViewer(looking.token,'answer')).rejects.toMatchObject({status:410});
});
run('after a link ran out its owner still sees who is watching and can stop them right away',async()=>{
 const link=await createShare(actor,{workId:work,connectionId:connection}),grant=await claimShare({token:link.token},null);
 const playback=await startShared(grant.token,{mediaId:work,browser});
 await runOut(link.id);
 expect(await listActiveShares(actor)).toEqual([expect.objectContaining({id:link.id,ended:true,viewers:1,canCopy:false})]);
 expect(Date.parse((await activeShareExpiry(actor))!)).toBeGreaterThan(Date.now());
 await expect(copySharePath(actor,link.id)).rejects.toMatchObject({status:410});
 await revokeShare(actor,link.id);
 expect(stops).toHaveLength(1);
 await expect(sharedStream(grant.token,playback.id,request(playback.url))).rejects.toMatchObject({status:410});
 await expect(sharedState(grant.token)).rejects.toMatchObject({status:410});
 expect(await listActiveShares(actor)).toHaveLength(0);
 expect(await activeShareExpiry(actor)).toBeNull();
});
run('a paused page does not keep a link that ran out open for good, and neither does one that went away',async()=>{
 const db=getSql(),link=await createShare(actor,{workId:work,connectionId:connection});
 await db`update users set settings=${{sharedBitrateMbps:20}} where id=${owner}`;
 const open=async()=>{const grant=await claimShare({token:link.token},null);return {token:grant.token,...await startShared(grant.token,{mediaId:work,browser})};};
 const paused=await open(),gone=await open();
 await sharedProgress(paused.token,paused.id,{event:'pause',positionSeconds:60});
 await runOut(link.id);
 await db`update share_viewers set last_seen_at=now()-interval '2 minutes' where playback_id=${gone.id}`;
 await expireSharedViewers();
 await expect(sharedStream(gone.token,gone.id,request(gone.url))).rejects.toMatchObject({status:410});
 await expect(startShared(gone.token,{mediaId:work,browser})).rejects.toMatchObject({status:410});
 expect(await sharedState(paused.token)).toMatchObject({id:link.id});
 await db`update playback_sessions set expires_at=now()-interval '1 second' where id=${paused.id}`;
 await expect(sharedState(paused.token)).rejects.toMatchObject({status:410});
 await expireSharedViewers();
 expect(stops).toHaveLength(2);
 expect(await db`select id from playback_sessions where state<>'stopped'`).toHaveLength(0);
});

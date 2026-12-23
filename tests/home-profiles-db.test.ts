import { afterAll, beforeAll, expect, spyOn, test } from 'bun:test';
import { closeDb, getDb, getSql } from '../src/lib/server/db';
import { authenticateSession, createFirstAdmin, createUser, newSession, updateMemberFeatures, updatePassword, updateUser, updateUserSettings } from '../src/lib/server/auth';
import {
  forgetOwnHomeDevices, listOwnHomeProfiles, rememberOnDevice, opensHomePicker, saveOwnHomeProfile,
  beginHomePicker, chooseHomeProfile, claimHomeProfile, homeProfilePicker, linkHomeMember,
  offerHomePromotion, saveHomeProfile, syncManagedHomeProfile, unlinkHomeMember, verifyHomeMember, listHomeLibraries,
} from '../src/lib/server/auth/home-profiles.server';
import { managedLibrary, managedDetails } from '../src/lib/server/auth/managed-library.server';
import { streamArtwork } from '../src/lib/providers/artwork.server';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import { getFeatureConfig } from '../src/lib/server/features';
import { avatarPacks, initialManagedAccess } from '../src/lib/auth/home-profile';
import { encryptCredential } from '../src/lib/server/security/credentials';
import { startPlayback, progressPlayback, streamPlayback } from '../src/lib/playback/service.server';
import { homePlaybackBudget } from '../src/lib/sharing/home-budget.server';
import { homeBandwidth } from '../src/lib/sharing/policy';
import { SeerrPermission } from '../src/lib/providers/seerr/adapter.server';
import { executeSeerrRequest, requestMedia, requestOptions } from '../src/lib/providers/seerr/requests.server';
import { outboxActions } from '../src/lib/server/db/schema';
import { and, eq } from 'drizzle-orm';
import { executeJellyfinScrobble } from '../src/lib/sync/jellyfin.server';
import * as provider from '../src/lib/providers/instances.server';
import * as transport from '../src/lib/server/security/provider-fetch';

const enabled = process.env.COAST_DB_TEST === '1';
let owner: Awaited<ReturnType<typeof createFirstAdmin>>['user'];
const password = 'Home-profile-fixture!';
beforeAll(async () => {
  if (!enabled) return;
  owner = (await createFirstAdmin({username:'profile-owner',password})).user;
  await updateMemberFeatures(owner,owner.id,{permissions:{homeProfiles:true},preferences:{homeProfiles:true}});
});
afterAll(closeDb);

async function ownerSession() {
  const session = await newSession(owner);
  const identity = await authenticateSession(session.token);
  if (!identity?.sessionId) throw new Error('No owner session');
  return { token:session.token, home:{sessionId:identity.sessionId,ownerId:owner.id,profileId:null,choosing:false,ownerVerified:true} };
}

test.skipIf(!enabled)('managed identities have independent activity, an owner re-entry check and a one-time claim', async () => {
  const profile = await saveHomeProfile(owner,{name:'Jamie',locked:true,pin:'1234'});
  const original = await ownerSession();
  await beginHomePicker(owner.id,original.token);
  expect((await authenticateSession(original.token))?.home?.choosing).toBe(true);
  await expect(chooseHomeProfile(original.home,original.token,profile.id,'4321')).rejects.toMatchObject({status:403});
  const selected = await chooseHomeProfile(original.home,original.token,profile.id,'1234');
  expect(await authenticateSession(original.token)).toBeNull();
  const active = await authenticateSession(selected.token);
  expect(active?.user.id).not.toBe(owner.id);
  expect(active?.user.access?.libraryOnly).toBe(true);
  expect(active?.home?.ownerVerified).toBe(false);
  if (!active?.home) throw new Error('Profile did not open');
  const [aged] = await getSql()<{expires_at: Date}[]>`
    UPDATE sessions SET last_seen_at=now()-interval '2 hours', expires_at=now()+interval '5 minutes'
    WHERE id=${active.home.sessionId} RETURNING expires_at`;
  const renewed = await authenticateSession(selected.token);
  if (!renewed?.token || !renewed.home) throw new Error('Profile did not renew its session');
  expect(renewed.token).not.toBe(selected.token);
  expect(renewed.expiresAt.getTime()).toBeGreaterThan(new Date(aged.expires_at).getTime());
  expect(renewed.user).toEqual(active.user);
  expect(renewed.home).toEqual(active.home);
  const grace = await authenticateSession(selected.token);
  expect(grace?.user.id).toBe(active.user.id);
  expect(grace?.home).toEqual(active.home);
  expect(grace?.token).toBeUndefined();
  await expect(chooseHomeProfile(renewed.home,renewed.token,'owner',null)).rejects.toMatchObject({status:403});
  const ownerAgain = await chooseHomeProfile(renewed.home,renewed.token,'owner',null,password);
  expect((await authenticateSession(ownerAgain.token))?.user.id).toBe(owner.id);
  expect(await authenticateSession(renewed.token)).toBeNull();
  expect(await authenticateSession(selected.token)).toBeNull();

  const title = await ingestMetadata({kind:'movie',title:'Jamie’s movie',provider:'tmdb',externalId:'500001',runtimeMinutes:90});
  await getSql()`INSERT INTO tracking_state (user_id,media_id,position_seconds) VALUES (${active.user.id},${title.id},90)`;
  const code = await offerHomePromotion(owner,profile.id);
  const claimed = await claimHomeProfile({code,username:'promoted-jamie',password});
  expect(claimed.user.id).toBe(active.user.id);
  expect(claimed.user.access?.libraryOnly).toBeUndefined();
  expect(await getSql()`SELECT position_seconds FROM tracking_state WHERE user_id=${claimed.user.id} AND media_id=${title.id}`)
    .toEqual([{position_seconds:90}]);
  await expect(claimHomeProfile({code,username:'duplicate-jamie',password})).rejects.toMatchObject({status:404});
});

test.skipIf(!enabled)('linked homes require member credentials, restrict PIN attempts and revoke linked sessions', async () => {
  const member = await createUser(owner,{username:'linked-member',password});
  const origin = await ownerSession();
  const direct = await newSession(member);
  expect((await authenticateSession(direct.token))?.linkedHomes).toBe(false);
  await expect(verifyHomeMember(owner,origin.home.sessionId,{username:member.username,password:'Wrong'},'profile-fixture'))
    .rejects.toMatchObject({status:401});
  const verified = await verifyHomeMember(owner,origin.home.sessionId,{username:member.username,password},'profile-fixture');
  await linkHomeMember(owner,origin.home.sessionId,{proof:verified.proof,pin:'5942'});
  expect((await authenticateSession(direct.token))?.linkedHomes).toBe(true);
  await expect(linkHomeMember(owner,origin.home.sessionId,{proof:verified.proof,pin:'5942'}))
    .rejects.toMatchObject({status:403});
  const profile = (await homeProfilePicker(owner.id,true)).find(item => item.linkedAccount?.username === member.username);
  if (!profile) throw new Error('Linked member not shown');
  const active = await chooseHomeProfile(origin.home,origin.token,profile.id,'5942');
  expect((await authenticateSession(active.token))?.user.id).toBe(member.id);
  const alternate = await ownerSession();
  for (let attempt=0;attempt<5;attempt++)
    await expect(chooseHomeProfile(alternate.home,alternate.token,profile.id,'0000')).rejects.toMatchObject({status:attempt===4 ? 429 : 403});
  await expect(chooseHomeProfile(alternate.home,alternate.token,profile.id,'5942')).rejects.toMatchObject({status:429});
  await unlinkHomeMember(member,profile.id,true);
  expect(await authenticateSession(active.token)).toBeNull();
  expect((await authenticateSession(direct.token))?.linkedHomes).toBe(false);
});

test.skipIf(!enabled)('household access windows and administrator suspension cannot be bypassed by a household owner', async () => {
  const memberOwner=await createUser(owner,{username:'weekday-owner',password});
  await updateMemberFeatures(owner,memberOwner.id,{permissions:{homeProfiles:true},preferences:{homeProfiles:true}});
  const access=initialManagedAccess();
  const start=(new Date().getUTCHours()+2)%24;
  access.jellyfin.AccessSchedules=[{DayOfWeek:'Everyday',StartHour:start,EndHour:start+.5}];
  access.jellyfinTimeZone='UTC';
  const profile=await saveHomeProfile(memberOwner,{name:'Quiet hours',access});
  const [member]=await getSql()`SELECT member_id FROM home_profiles WHERE id=${profile.id}`;
  const root=await newSession(memberOwner);
  const session=await authenticateSession(root.token);
  if (!session?.sessionId) throw new Error('Missing household session');
  const context={sessionId:session.sessionId,ownerId:memberOwner.id,profileId:null,choosing:false,ownerVerified:true};
  await expect(chooseHomeProfile(context,root.token,profile.id,null)).rejects.toMatchObject({status:404});
  expect((await getFeatureConfig(member.member_id)).features.playback).toBe(false);
  await saveHomeProfile(owner,{id:profile.id,name:'Quiet hours',access:{...initialManagedAccess(),suspended:true}},memberOwner.id);
  await saveHomeProfile(memberOwner,{id:profile.id,name:'Quiet hours',access:initialManagedAccess()});
  const [suspended]=await getSql()`SELECT disabled FROM users WHERE id=${member.member_id}`;
  expect(suspended.disabled).toBe(true);
  await saveHomeProfile(owner,{id:profile.id,name:'Quiet hours',access:initialManagedAccess()},memberOwner.id);
  expect((await getFeatureConfig(member.member_id)).features.playback).toBe(true);
});

test.skipIf(!enabled)('managed profiles stay within the owner’s Jellyfin, Seerr and playback limits', async () => {
  const db = getSql();
  const folder = 'a'.repeat(32), scanId = crypto.randomUUID(), ownerExternalId='b'.repeat(32),childExternalId='d'.repeat(32);
  let childName='',childPolicy:Record<string,unknown>={IsAdministrator:false},childConfiguration:Record<string,unknown>={};
  let verificationFailure=0;
  let ownerIdentityRead:(()=>Promise<void>)|undefined;
  const seerrCalls:{path:string; actor:string|null; data:Record<string,unknown>}[]=[];
  let seerrChildExists=false,memberPermissions=SeerrPermission.REQUEST | SeerrPermission.REQUEST_4K,
    childMovieLimit=8,childMovieDays=7,ownerMovieRemaining=2,ownerSeerrPermissions:number=SeerrPermission.REQUEST_MOVIE;
  const key=await encryptCredential(JSON.stringify({apiKey:'home-fixture-key'}));
  const credentials=await encryptCredential(JSON.stringify({accessToken:'home-owner-token'}));
  const recorded: {path:string;auth:string;data?:Record<string,unknown>}[] = [];
  const mock = spyOn(provider,'instanceTransport').mockImplementation(() => async (path,init) => {
    recorded.push({path,auth:new Headers(init?.headers).get('authorization') ?? '',
      data:typeof init?.body==='string' ? JSON.parse(init.body) : undefined});
    if (path==='/System/Info/Public') return {Id:'fixture-server',ServerName:'Fixture',Version:'10.11.0',ProductName:'Jellyfin Server'};
    const data=typeof init?.body==='string' ? JSON.parse(init.body) : {};
    if (path.startsWith('/api/v1/')) {
      const actor=new Headers(init?.headers).get('x-api-user');
      seerrCalls.push({path,actor,data});
      const parentAccount={id:21,permissions:ownerSeerrPermissions,username:'owner'};
      const memberAccount={id:22,permissions:memberPermissions,username:'managed'};
      if (path==='/api/v1/user/jellyfin/'+ownerExternalId) return parentAccount;
      if (path==='/api/v1/user/jellyfin/'+childExternalId) {
        if (!seerrChildExists) throw new transport.ProviderHttpError(404);
        return memberAccount;
      }
      if (path==='/api/v1/settings/main') return {defaultPermissions:memberPermissions};
      if (path==='/api/v1/user/import-from-jellyfin') {
        expect(data).toEqual({jellyfinUserIds:[childExternalId]});
        seerrChildExists=true;
        return [memberAccount];
      }
      if (path==='/api/v1/user/22/settings/permissions') { memberPermissions=Number(data.permissions); return {permissions:memberPermissions}; }
      if (path==='/api/v1/user/22/settings/main') {
        if (init?.method==='POST') {
          childMovieLimit=Number(data.movieQuotaLimit);childMovieDays=Number(data.movieQuotaDays);
          expect(data.username).toBe('managed');
        }
        return {username:'managed'};
      }
      if (path==='/api/v1/user/21/quota') return {movie:{days:30,limit:2,remaining:ownerMovieRemaining,restricted:ownerMovieRemaining===0},
        tv:{limit:0,restricted:false}};
      if (path==='/api/v1/user/22/quota') return {movie:{days:childMovieDays,limit:childMovieLimit,remaining:childMovieLimit,restricted:false},
        tv:{limit:0,restricted:false}};
      if (path==='/api/v1/auth/me') return actor==='21' ? parentAccount : memberAccount;
      if (path==='/api/v1/service/radarr') return [{id:0,name:'Main',isDefault:true},{id:1,name:'4K',is4k:true}];
      if (path==='/api/v1/movie/510000') return {id:510000};
      if (path==='/api/v1/request' && init?.method==='POST') return {id:435,status:1,serverId:0,requestedBy:{id:22},
        media:{id:12,tmdbId:510000,mediaType:'movie',status:2}};
      throw new Error('Unexpected Seerr fixture call: '+path);
    }
    if (path==='/Users/Me' && verificationFailure) throw new transport.ProviderHttpError(verificationFailure);
    if (path==='/Users/Me') {
      await ownerIdentityRead?.();
      return {Id:ownerExternalId,ServerId:'fixture-server',Policy:{EnableMediaPlayback:true,EnableContentDownloading:true,EnableLiveTvAccess:false,EnableAllDevices:false,
        EnabledDevices:['approved-device'],IsDisabled:false}};
    }
    if (path==='/Library/VirtualFolders') return [{ItemId:folder,Name:'Movies'}];
    if (path==='/Users/New') { childName=data.Name; return {Id:childExternalId}; }
    if (path==='/Users/'+childExternalId) return {Id:childExternalId,Name:childName,Policy:childPolicy,Configuration:childConfiguration};
    if (path==='/Users/'+childExternalId+'/Configuration') { childConfiguration=data; return {}; }
    if (path==='/Users/'+childExternalId+'/Policy') { childPolicy=data; return {}; }
    if (path==='/Users/AuthenticateByName') return {AccessToken:'fixture-child-playback-token',ServerId:'fixture-server',
      User:{Id:childExternalId,Name:childName}};
    if (path.startsWith('/UserViews/GroupingOptions?')) return [{Id:folder,Name:'Movies'}];
    if (path.startsWith('/Users/') && path.includes('/Items/')) return {Id:'0'.repeat(32),Name:'In library',Type:'Movie'};
    if (path.endsWith('/PlaybackInfo')) return {PlaySessionId:crypto.randomUUID(),MediaSources:[{
      Id:'fixture-source',Container:'mp4',SupportsDirectPlay:true,SupportsDirectStream:true,SupportsTranscoding:true,
      TranscodingUrl:'/Videos/'+('0'.repeat(32))+'/master.m3u8?UserId='+childExternalId,RunTimeTicks:9_000_000_000,
      MediaStreams:[{Index:0,Type:'Video',Codec:'h264',Width:1280,Height:720},{Index:1,Type:'Audio',Codec:'aac'}],
    }]};
    if (path==='/Coast/TrailerCrop') return {Crop:null};
    return {};
  });
  const relay = spyOn(transport,'secureProviderFetch').mockImplementation(async (_config,path,init) => {
    recorded.push({path,auth:new Headers(init?.headers).get('authorization') ?? ''});
    if (path.includes('/Images/Primary/')) return new Response('RIFF1234WEBPposter',{headers:{'content-type':'image/webp'}});
    return new Response(path.includes('master.m3u8') ? '#EXTM3U\n' : 'fixture video');
  });
  try {
  const [instance] = await db`INSERT INTO provider_instances (provider,name,base_url,server_identity,credentials,settings)
    VALUES ('jellyfin','Fixture','https://provider-fixture.invalid','fixture-server',${key},
      ${{managementKeyGeneration:crypto.randomUUID()}}::jsonb) RETURNING id`;
  const [connection] = await db`INSERT INTO provider_connections (user_id,instance_id,external_user_id,credentials,status)
    VALUES (${owner.id},${instance.id},${ownerExternalId},${credentials},'connected') RETURNING id,account_generation`;
  const censusTitle=await ingestMetadata({kind:'movie',title:'Census evidence',provider:'tmdb',externalId:'519999'});
  await db`INSERT INTO provider_items(instance_id,external_id,kind,media_id,snapshot)
    VALUES(${instance.id},${'e'.repeat(32)},'movie',${censusTitle.id},
      ${{screenAccess:{libraries:{[folder]:{scanId,sourceType:'Library'}}}}}::jsonb)`;
  await db`UPDATE provider_instances SET settings=settings || ${{screenLibraryCensus:{[folder]:{serverIdentity:'fixture-server',serverVersion:'10.11.0',
    sourceConnectionId:connection.id,accountGeneration:connection.account_generation,externalUserId:ownerExternalId,
    scanId,total:1,completedAt:new Date().toISOString(),expiresAt:new Date(Date.now()+600_000).toISOString()}}}}::jsonb WHERE id=${instance.id}`;
  expect((await listHomeLibraries(owner.id)).map(library=>library.id)).toEqual([connection.id+':'+folder]);
  verificationFailure=401;
  await expect(listHomeLibraries(owner.id)).rejects.toMatchObject({status:409,message:expect.stringContaining('Jellyfin rejected library verification')});
  verificationFailure=503;
  await expect(listHomeLibraries(owner.id)).rejects.toMatchObject({status:502});
  verificationFailure=0;
  const draft=initialManagedAccess();
  draft.defaults.theme='dark';
  draft.jellyfin.BlockedTags=['Violence'];
  draft.jellyfin.RemoteClientBitrateLimit=7_000_000;
  draft.jellyfin.EnableContentDownloading=true;
  draft.jellyfin.EnableLiveTvAccess=true;
  draft.jellyfin.EnableAllDevices=false;
  draft.jellyfin.EnabledDevices=['approved-device','out-of-scope-device'];
  draft.jellyfinConfiguration={AudioLanguagePreference:'eng',RememberAudioSelections:true};
  const profile = await saveHomeProfile(owner,{name:'Restricted library',maximumRating:'7',hideUnrated:true,
    libraries:[connection.id+':'+folder],access:draft});
  await db`UPDATE home_profiles SET libraries=libraries || to_jsonb(${connection.id+':'+('c'.repeat(32))}::text) WHERE id=${profile.id}`;
  await expect(syncManagedHomeProfile(owner,profile.id)).rejects.toMatchObject({status:409});
  expect(recorded.some(call=>call.path==='/Users/New')).toBe(false);
  await db`UPDATE home_profiles SET libraries=${{libraries:[connection.id+':'+folder]}}::jsonb->'libraries' WHERE id=${profile.id}`;
  // Start a census after setup's remote verification, so both reach their
  // committing fences concurrently. Census locks instance before connection.
  let identityReads=0,censusPid=0;
  let releaseCensus!:()=>void,reportCensusLocked!:()=>void;
  const censusMayContinue=new Promise<void>(resolve=>{releaseCensus=resolve;});
  const censusLocked=new Promise<void>(resolve=>{reportCensusLocked=resolve;});
  let census:Promise<unknown>|undefined;
  ownerIdentityRead=async()=>{
    if(++identityReads!==2)return;
    census=db.begin(async tx=>{
      censusPid=(await tx`SELECT pg_backend_pid() AS id`)[0].id;
      await tx`SELECT id FROM provider_instances WHERE id=${instance.id} FOR UPDATE`;
      reportCensusLocked();
      await censusMayContinue;
      await tx`SELECT id FROM provider_connections WHERE id=${connection.id} FOR UPDATE`;
    });
    void census.catch(()=>{});
    await censusLocked;
  };
  const setup=syncManagedHomeProfile(owner,profile.id);
  void setup.catch(()=>{});
  try {
    await censusLocked;
    let blocked=false;
    for(let attempt=0;attempt<100&&!blocked;attempt++) {
      const [waiting]=await db`SELECT EXISTS(SELECT 1 FROM pg_stat_activity
        WHERE datname=current_database() AND ${censusPid}=ANY(pg_blocking_pids(pid))) AS blocked`;
      blocked=waiting.blocked;
      if(!blocked)await Bun.sleep(5);
    }
    expect(blocked).toBe(true);
  } finally {
    releaseCensus();
    ownerIdentityRead=undefined;
  }
  const concurrent=await Promise.allSettled([setup,census!]);
  expect(concurrent.map(result=>result.status)).toEqual(['fulfilled','fulfilled']);
  expect(childPolicy).toMatchObject({IsAdministrator:false,EnableAllFolders:false,EnabledFolders:[folder],
    RemoteClientBitrateLimit:7_000_000,BlockedTags:['Violence'],EnableContentDownloading:true,EnableLiveTvAccess:false});
  expect(childConfiguration).toMatchObject({AudioLanguagePreference:'eng',RememberAudioSelections:true});
  const [subject] = await db`SELECT member_id FROM home_profiles WHERE id=${profile.id}`;
  const [child]=await db`SELECT id,account_generation FROM provider_connections WHERE user_id=${subject.member_id} AND instance_id=${instance.id}`;
  expect(child.id).not.toBe(connection.id);
  expect(childPolicy.EnabledDevices).toEqual(['approved-device',subject.member_id]);
  await db`UPDATE users SET settings=settings || '{"sharedBitrateMbps":6}'::jsonb WHERE id=${owner.id}`;
  expect(await homePlaybackBudget(owner.id,100)).toEqual({profile:5_100_000,links:0});
  await db`INSERT INTO sync_checkpoints (connection_id,kind,cursor,completed_at)
    VALUES (${child.id},'jellyfin-seed',${child.account_generation},now())`;
  expect((await getFeatureConfig(subject.member_id)).managedBitrate).toBe(7_000_000);
  const [prefs]=await db`SELECT settings FROM users WHERE id=${subject.member_id}`;
  expect(prefs.settings.theme).toBe('dark');
  const titles = [
    {name:'In library', rating:'PG', folder, available:true},
    {name:'Mature', rating:'TV-MA', folder, available:true},
    {name:'Unknown rating', rating:null, folder, available:true},
    {name:'Blocked tag', rating:'PG', folder, available:true,tags:['violence']},
    {name:'Outside folder', rating:'U', folder:'c'.repeat(32), available:true},
    {name:'Owner has no access', rating:'U', folder, available:false},
  ];
  for (const [index,title] of titles.entries()) {
    const work = await ingestMetadata({kind:'movie',title:title.name,provider:'tmdb',externalId:String(510000+index)});
    const [item] = await db`INSERT INTO provider_items (instance_id,external_id,kind,media_id,snapshot)
      VALUES (${instance.id},${String(index).repeat(32)},'movie',${work.id},
        ${{screenAccess:{libraries:{[title.folder]:{scanId,sourceType:'Library',officialRating:title.rating,tags:title.tags ?? []}}}}}::jsonb) RETURNING id`;
    if (title.available) await db`INSERT INTO availability (user_id,connection_id,provider_item_id,media_id,source_id,state,verified_at)
      VALUES (${owner.id},${connection.id},${item.id},${work.id},'default','available',now())`;
    await db`INSERT INTO availability (user_id,connection_id,provider_item_id,media_id,source_id,state,verified_at)
      VALUES (${subject.member_id},${child.id},${item.id},${work.id},'default','available',now())`;
    if (index===0) {
      // This other copy sorts first for artwork, but has no owner or folder proof.
      const ungranted='00000000-0000-0000-0000-000000000001';
      await db`insert into provider_items(id,instance_id,external_id,kind,media_id)
        values(${ungranted},${instance.id},${'f'.repeat(32)},'movie',${work.id})`;
      await db`insert into availability(user_id,connection_id,provider_item_id,media_id,verified_at)
        values(${subject.member_id},${child.id},${ungranted},${work.id},now())`;
    } else await expect(managedDetails(subject.member_id,work.id,null)).rejects.toMatchObject({status:404});
  }
  const library = await managedLibrary(subject.member_id,new URLSearchParams());
  expect(library.items.map(item => item.title)).toEqual(['In library']);
  expect(library.items[0].poster).toBe(`/api/v1/artwork/${instance.id}/${'0'.repeat(32)}/primary`);
  const mediaId = library.items[0].id;
  const poster = (digit:string) => streamArtwork(subject.member_id,instance.id,digit.repeat(32),'primary',new Request('http://coast.local/artwork'),true);
  expect(await (await poster('0')).text()).toBe('RIFF1234WEBPposter');
  for (const digit of ['1','2','3','4','5','f']) expect((await poster(digit)).status).toBe(404);
  await db`update availability set state='unavailable' where user_id=${owner.id} and media_id=${mediaId}`;
  expect((await poster('0')).status).toBe(404);
  expect(recorded.filter(call => call.path.includes('/Images/Primary/'))).toHaveLength(1);
  await db`update availability set state='available' where user_id=${owner.id} and media_id=${mediaId}`;
  const browser = {containers:['mp4'],videoCodecs:['h264'],audioCodecs:['aac'],nativeHls:false,hlsJs:true};
  const playback = await startPlayback(subject.member_id,{mediaId,browser});
  expect(playback.kind).toBe('direct');
  expect(await (await streamPlayback(subject.member_id,playback.id,new Request('http://coast.local/stream'))).text()).toBe('fixture video');
  await progressPlayback(subject.member_id,playback.id,{event:'start',positionSeconds:0});
  await executeJellyfinScrobble(subject.member_id,child.id,{sessionId:playback.id,event:'start',positionSeconds:0});
  const transcode = await startPlayback(subject.member_id,{mediaId,browser:{...browser,containers:[]}});
  expect(transcode.kind).toBe('hls');
  await streamPlayback(subject.member_id,transcode.id,new Request('http://coast.local/stream'));
  const playbackCalls = recorded.filter(call => call.path.endsWith('/PlaybackInfo'));
  expect(playbackCalls).toHaveLength(2);
  expect(playbackCalls.every(call=>call.data?.MaxStreamingBitrate===5_100_000)).toBe(true);
  expect(playbackCalls.every(call => call.auth.includes('fixture-child-playback-token') && call.data?.UserId===childExternalId)).toBe(true);
  expect(recorded.filter(call => call.path.startsWith('/Videos/')).every(call =>
    call.auth.includes('fixture-child-playback-token') && !call.path.includes(ownerExternalId))).toBe(true);
  expect(recorded.find(call => call.path==='/Sessions/Playing')).toMatchObject({
    auth:expect.stringContaining('fixture-child-playback-token'),data:{PositionTicks:0},
  });
  expect(recorded.find(call => call.path==='/Sessions/Playing')?.data).not.toHaveProperty('UserId');
  await updateMemberFeatures(owner,owner.id,{preferences:{playback:false}});
  expect((await getFeatureConfig(subject.member_id)).features.playback).toBe(false);
  await expect(startPlayback(subject.member_id,{mediaId,browser})).rejects.toMatchObject({status:403});
  await updateMemberFeatures(owner,owner.id,{preferences:{playback:true}});
  await updateMemberFeatures(owner,owner.id,{preferences:{requests:false}});
  await expect(saveHomeProfile(owner,{id:profile.id,name:'Restricted library',
    access:{...draft,permissions:{requests:true}}})).rejects.toMatchObject({status:403});
  await updateMemberFeatures(owner,owner.id,{preferences:{requests:true}});
  const [seerr]=await db`INSERT INTO provider_instances (provider,name,base_url,credentials,linked_media_instance_id)
    VALUES ('seerr','Fixture requests','https://requests-fixture.invalid',${key},${instance.id}) RETURNING id`;
  expect(await requestOptions(subject.member_id,mediaId)).toEqual([]);
  await saveHomeProfile(owner,{id:profile.id,name:'Restricted library',access:{...draft,permissions:{requests:true}}});
  expect((await getFeatureConfig(subject.member_id)).features.requests).toBe(true);
  const [hidden]=await db`SELECT id FROM media WHERE title='Mature'`;
  expect(await requestOptions(subject.member_id,hidden.id)).toEqual([]);
  expect(seerrCalls).toHaveLength(0);
  const [options]=await requestOptions(subject.member_id,mediaId);
  expect(options.variants.standard).toMatchObject({requestable:true,quotaRemaining:2});
  expect(options.variants.fourK).toBeNull();
  expect(childMovieLimit).toBe(2);
  expect(childMovieDays).toBe(30);
  const importIndex=seerrCalls.findIndex(call=>call.path.endsWith('/import-from-jellyfin'));
  const authIndex=seerrCalls.findIndex(call=>call.path.endsWith('/auth/me') && call.actor==='22');
  expect(importIndex).toBeGreaterThanOrEqual(0);
  expect(authIndex).toBeGreaterThan(importIndex);
  const requested=await requestMedia(subject.member_id,{mediaId,instanceId:seerr.id});
  const [action]=await getDb().select().from(outboxActions).where(and(
    eq(outboxActions.userId,subject.member_id),eq(outboxActions.kind,'seerr.request')));
  ownerMovieRemaining=0;
  await expect(executeSeerrRequest(action)).rejects.toThrow('quota');
  expect(seerrCalls.find(call=>call.path==='/api/v1/request')).toBeUndefined();
  ownerMovieRemaining=2;
  await executeSeerrRequest(action);
  expect(seerrCalls.find(call=>call.path==='/api/v1/request')).toMatchObject({
    actor:'22',data:{mediaType:'movie',mediaId:510000,serverId:0},
  });
  ownerSeerrPermissions=0;
  expect(await requestOptions(subject.member_id,mediaId)).toEqual([]);
  expect(seerrCalls.filter(call=>call.path==='/api/v1/request')).toHaveLength(1);
  const [createdRequest]=await db`SELECT external_id,state FROM media_requests WHERE id=${requested.id}`;
  expect(createdRequest).toEqual({external_id:'435',state:'pending'});
  const switcher=await ownerSession();
  const selected=await chooseHomeProfile(switcher.home,switcher.token,profile.id,null);
  await updateMemberFeatures(owner,owner.id,{permissions:{homeProfiles:false}});
  expect((await managedLibrary(subject.member_id,new URLSearchParams())).items).toEqual([]);
  expect(await authenticateSession(selected.token)).toBeNull();
  expect((await streamPlayback(subject.member_id,transcode.id,new Request('http://coast.local/stream'))).status).toBe(410);
  await updateMemberFeatures(owner,owner.id,{permissions:{homeProfiles:true},preferences:{homeProfiles:true}});
  expect(await authenticateSession(selected.token)).toBeNull();
  } finally {
    mock.mockRestore();
    relay.mockRestore();
  }
});

test('the shared bitrate divides even slots and reserves only one slot for link viewers', () => {
  expect(homeBandwidth(24_000_000,2,true)).toEqual({profile:6_800_000,links:8_000_000});
  expect(homeBandwidth(24_000_000,2,false)).toEqual({profile:10_200_000,links:0});
  expect(homeBandwidth(24_000_000,0,true)).toEqual({profile:0,links:24_000_000});
});

const homeOf = async (token:string) => {
  const session = await authenticateSession(token);
  if (!session?.home) throw new Error('Missing home session');
  return {user:session.user,home:session.home,token};
};
async function openRemembered(home:Parameters<typeof chooseHomeProfile>[0],token:string,id:string,secret:string) {
  const session = await chooseHomeProfile(home,token,id,null,secret), opened = await authenticateSession(session.token);
  if (!opened) throw new Error('Profile did not open');
  await rememberOnDevice(opened.user,{...home,profileId:id === 'owner' ? null : id},true);
  return session;
}
async function linkMember(username:string, pin?:string) {
  const member = await createUser(owner,{username,password}), origin = await ownerSession();
  const verified = await verifyHomeMember(owner,origin.home.sessionId,{username,password},'link-'+username);
  await linkHomeMember(owner,origin.home.sessionId,{proof:verified.proof,...(pin ? {pin} : {})});
  const [profile] = await listOwnHomeProfiles(member);
  return {member,origin,profile};
}

test.skipIf(!enabled)('a linked account without a PIN needs its password unless this device remembers it', async () => {
  const {member,origin,profile} = await linkMember('no-pin-member');
  expect(profile).toMatchObject({locked:false,managed:false,rememberedDevices:0});
  await expect(chooseHomeProfile(origin.home,origin.token,profile.id,null)).rejects.toMatchObject({status:403});
  await expect(chooseHomeProfile(origin.home,origin.token,profile.id,null,'Wrong-password1!')).rejects.toMatchObject({status:401});
  const picker = async (home:NonNullable<Parameters<typeof homeProfilePicker>[2]>) => (await homeProfilePicker(owner.id,false,home)).find(item => item.id===profile.id);
  expect(await picker(origin.home)).toMatchObject({passwordRequired:true,hasPassword:true});

  const once = await chooseHomeProfile(origin.home,origin.token,profile.id,null,password);
  const opened = await homeOf(once.token);
  expect(opened.user.id).toBe(member.id);
  await expect(chooseHomeProfile(opened.home,once.token,profile.id,null)).rejects.toMatchObject({status:403});
  const kept = await openRemembered(opened.home,once.token,profile.id,password);
  const again = await chooseHomeProfile(opened.home,kept.token,profile.id,null);
  expect((await authenticateSession(again.token))?.user.id).toBe(member.id);
  expect(await picker(opened.home)).toMatchObject({passwordRequired:false});
  expect((await listOwnHomeProfiles(member))[0].rememberedDevices).toBe(1);

  // The panel on this device shows its own choice, and can turn it off without touching others.
  const shared = await homeOf(again.token);
  expect(await listOwnHomeProfiles(shared.user,shared.home)).toMatchObject([{remembered:true,rememberedDevices:0}]);
  await rememberOnDevice(shared.user,shared.home,false);
  expect(await listOwnHomeProfiles(shared.user,shared.home)).toMatchObject([{remembered:false}]);
  // Only the account open on the device can be remembered there.
  await rememberOnDevice(owner,shared.home,true);
  expect(await getSql()`SELECT 1 FROM home_remembered_accounts WHERE session_id=${shared.home.sessionId}`).toHaveLength(0);
  await rememberOnDevice(shared.user,shared.home,true);

  // Another signed-in device never inherits it.
  const other = await ownerSession();
  await expect(chooseHomeProfile(other.home,other.token,profile.id,null)).rejects.toMatchObject({status:403});
  // A PIN takes over, and removing it does not revive the remembered password.
  await saveOwnHomeProfile(member,{id:profile.id,name:'Member',locked:true,pin:'2468'});
  await expect(chooseHomeProfile(opened.home,again.token,profile.id,null)).rejects.toMatchObject({status:403});
  await saveOwnHomeProfile(member,{id:profile.id,name:'Member',locked:false});
  await expect(chooseHomeProfile(opened.home,again.token,profile.id,null)).rejects.toMatchObject({status:403});
  const restored = await openRemembered(opened.home,again.token,profile.id,password);
  await forgetOwnHomeDevices(member,profile.id);
  await expect(chooseHomeProfile(opened.home,restored.token,profile.id,null)).rejects.toMatchObject({status:403});
  await openRemembered(opened.home,restored.token,profile.id,password);
  await updatePassword(member,password,'Another-password1!');
  const rememberedRows = () => getSql()`SELECT 1 FROM home_remembered_accounts WHERE user_id=${member.id}`;
  expect(await rememberedRows()).toHaveLength(0);

  // An administrator's reset also ends it. The device itself belongs to the home owner and stays signed in.
  const device = await ownerSession();
  await openRemembered(device.home,device.token,profile.id,'Another-password1!');
  await openRemembered(other.home,other.token,profile.id,'Another-password1!');
  expect(await rememberedRows()).toHaveLength(2);
  await updateUser(owner,member.id,{password:'Reset-password1!'});
  expect(await rememberedRows()).toHaveLength(0);
});

test.skipIf(!enabled)('an account belongs to one home and takes its name, image and PIN to the next', async () => {
  const {member,profile} = await linkMember('one-home-member');
  const image = avatarPacks[0].artwork[1].image;
  await saveOwnHomeProfile(member,{id:profile.id,name:'Sam',locked:true,pin:'6420',artwork:image});
  expect((await authenticateSession((await newSession(member)).token))?.user.settings.profile).toMatchObject({displayName:'Sam',avatar:image});

  const neighbour = await createUser(owner,{username:'next-home-owner',password});
  await updateMemberFeatures(owner,neighbour.id,{permissions:{homeProfiles:true},preferences:{homeProfiles:true}});
  const token = (await newSession(neighbour)).token, sessionId = (await authenticateSession(token))!.sessionId!;
  const verify = () => verifyHomeMember(neighbour,sessionId,{username:member.username,password},'one-home');
  await expect(verify()).rejects.toMatchObject({status:409});
  await expect((async () => { await getSql()`INSERT INTO home_profiles(owner_id,member_id) VALUES(${neighbour.id},${member.id})`; })()).rejects.toThrow();

  // Someone in a home cannot also start their own.
  await updateMemberFeatures(owner,member.id,{permissions:{homeProfiles:true},preferences:{homeProfiles:true}});
  await expect(saveHomeProfile(member,{name:'Second home'})).rejects.toMatchObject({status:409});

  await unlinkHomeMember(member,profile.id,true);
  const verified = await verify();
  expect(verified).toMatchObject({name:'Sam',locked:true,artwork:{image}});
  await linkHomeMember(neighbour,sessionId,{proof:verified.proof});
  expect(await listOwnHomeProfiles(member)).toMatchObject([{name:'Sam',locked:true,artwork:{image}}]);
  const [,moved] = await homeProfilePicker(neighbour.id);
  const home = {sessionId,ownerId:neighbour.id,profileId:null,choosing:false,ownerVerified:true};
  await expect(chooseHomeProfile(home,token,moved.id,null)).rejects.toMatchObject({status:403});
  await chooseHomeProfile(home,token,moved.id,'6420');

  // Someone with their own home cannot join another.
  const device = await ownerSession();
  await expect(verifyHomeMember(owner,device.home.sessionId,{username:neighbour.username,password},'one-home')).rejects.toMatchObject({status:409});
});

test.skipIf(!enabled)('an account can change only its own open profile and can leave from a shared device', async () => {
  const first = await linkMember('self-member','1357'), second = await linkMember('other-member','8642');
  const active = await chooseHomeProfile(first.origin.home,first.origin.token,first.profile.id,'1357');
  const opened = await homeOf(active.token);
  for (const id of [second.profile.id,(await saveHomeProfile(owner,{name:'Someone else'})).id])
    await expect(saveOwnHomeProfile(opened.user,{id,name:'Taken',locked:false})).rejects.toMatchObject({status:404});
  await expect(forgetOwnHomeDevices(opened.user,second.profile.id)).rejects.toMatchObject({status:404});
  await expect(saveHomeProfile(owner,{id:first.profile.id,name:'Renamed by owner'})).rejects.toMatchObject({status:404});
  await saveOwnHomeProfile(opened.user,{id:first.profile.id,name:'My name',locked:true,pin:'9753'});
  expect(await listOwnHomeProfiles(opened.user)).toMatchObject([{name:'My name',locked:true}]);

  await expect(unlinkHomeMember(opened.user,second.profile.id,true,opened.home.sessionId)).rejects.toMatchObject({status:404});
  await unlinkHomeMember(opened.user,first.profile.id,true,opened.home.sessionId);
  const device = await authenticateSession(active.token);
  expect(device?.home).toMatchObject({choosing:true,profileId:null,ownerVerified:false});
  await expect(chooseHomeProfile(device!.home!,active.token,'owner',null)).rejects.toMatchObject({status:403});
});

test.skipIf(!enabled)('managed profiles manage their identity, and the owner can reset their PIN', async () => {
  const origin = await ownerSession(), profile = await saveHomeProfile(owner,{name:'Robin'});
  const chosen = await chooseHomeProfile(origin.home,origin.token,profile.id,null), opened = await homeOf(chosen.token);
  const image = avatarPacks[0].artwork[0].image;
  await saveOwnHomeProfile(opened.user,{id:profile.id,name:'Rob',locked:true,pin:'1122',artwork:image,
    libraries:['x'],maximumRating:'none'});
  expect(await listOwnHomeProfiles(opened.user)).toMatchObject([{name:'Rob',locked:true,managed:true,artwork:{image}}]);
  await expect(unlinkHomeMember(opened.user,profile.id,true,opened.home.sessionId)).rejects.toMatchObject({status:404});
  await saveHomeProfile(owner,{id:profile.id,name:'Rob',locked:true,pin:'3344'});
  await expect(chooseHomeProfile(opened.home,chosen.token,profile.id,'1122')).rejects.toMatchObject({status:403});
  await chooseHomeProfile(opened.home,chosen.token,profile.id,'3344');
  await expect(saveHomeProfile(owner,{id:profile.id,name:'Rob',artwork:'https://example.com/a.png'})).rejects.toMatchObject({status:400});
  const code = await offerHomePromotion(owner,profile.id);
  expect((await claimHomeProfile({code,username:'robin-own',password})).user.settings.profile?.avatar).toBe(image);
});

test.skipIf(!enabled)('the owner password opens a profile whose PIN is forgotten, and one profile skips the picker', async () => {
  const solo = await createUser(owner,{username:'solo-owner',password});
  await updateMemberFeatures(owner,solo.id,{permissions:{homeProfiles:true},preferences:{homeProfiles:true}});
  expect(await opensHomePicker(solo.id)).toBe(false);
  await updateUserSettings(solo,{skipSingleProfilePicker:false});
  expect(await opensHomePicker(solo.id)).toBe(true);
  await updateUserSettings(solo,{skipSingleProfilePicker:true});
  await saveHomeProfile(solo,{id:'owner',name:'Solo',locked:true,pin:'4321'});
  await saveHomeProfile(solo,{name:'Kid'});
  expect(await opensHomePicker(solo.id)).toBe(true);

  const root = await newSession(solo);
  await beginHomePicker(solo.id,root.token);
  const {home} = await homeOf(root.token);
  await expect(chooseHomeProfile(home,root.token,'owner',null)).rejects.toMatchObject({status:403});
  const opened = await openRemembered(home,root.token,'owner',password);
  expect((await authenticateSession(opened.token))?.home).toBeUndefined();
  // Remembering never replaces a PIN.
  await expect(chooseHomeProfile(home,opened.token,'owner',null)).rejects.toMatchObject({status:403});
});

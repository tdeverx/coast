import {cameIn} from '../src/lib/playback/synced/gathering.server';
import {presence} from '../src/lib/social/presence.server';
import {enqueueAction,runQueueOnce,registerActionHandler} from '../src/lib/server/queue';
import {encryptCredential} from '../src/lib/server/security/credentials';
import {beforeAll,afterAll,expect,test} from 'bun:test';
import {getSql} from '../src/lib/server/db';
import { getConfig, type CoastConfig } from '../src/lib/server/config';
import { updateConfig } from '../src/lib/application/configuration.server';
import {createInvite,revokeInvite} from '../src/lib/server/auth/invites.server';
import {registerAccount,onboardingPending,onboardingStatus,retryOnboarding,beginOnboardingImports} from '../src/lib/server/auth/onboarding';
import {createRoom,inviteParticipant,joinRoom,roomState,commandRoom,leaveRoom,declineInvitation,listRooms} from '../src/lib/playback/synced/service.server';
const run=process.env.COAST_DB_TEST==='1'?test:test.skip;
const ids=Array.from({length:3},()=>crypto.randomUUID()),instance=crypto.randomUUID(),work=crypto.randomUUID();
const musicIds=[crypto.randomUUID(),crypto.randomUUID()];
const conn=ids.map(()=>crypto.randomUUID()),play=ids.map(()=>crypto.randomUUID());
const admin={id:ids[0],username:'sync-host',role:'admin' as const,email:null,settings:{}};
let config:CoastConfig;const extra:string[]=[];
beforeAll(async()=>{
 if(process.env.COAST_DB_TEST!=='1')return;config=await getConfig();
 for(const [i,id]of ids.entries())await getSql()`INSERT INTO users (id,username,role) VALUES (${id},${`sync-${id}`},${i===0?'admin':'user'})`;
 await updateConfig(admin,{experimentalMusic:true,experimentalGaming:true,experimentalParties:true});
 await getSql()`INSERT INTO works (id,category,kind) VALUES (${work},'screen','movie')`;
 await getSql()`INSERT INTO provider_instances (id,provider,name,base_url,server_identity) VALUES (${instance},'jellyfin','Sync fixture','https://fixture.invalid','fixture')`;
 for(const [i,id] of conn.entries()){
  await getSql()`INSERT INTO provider_connections (id,user_id,instance_id,status,external_user_id,credentials) VALUES (${id},${ids[i]},${instance},'connected',${ids[i]},${await encryptCredential(JSON.stringify({accessToken:'fixture'}))})`;
  const [p]=await getSql()`INSERT INTO provider_items (instance_id,external_id,media_id,kind) VALUES (${instance},${ids[i]},${work},'movie') RETURNING id`;
  await getSql()`INSERT INTO playback_sessions (id,user_id,media_id,connection_id,account_generation,provider_item_id,source_id,delivery,stream_path,duration_seconds,expires_at) VALUES (${play[i]},${ids[i]},${work},${id},(SELECT account_generation FROM provider_connections WHERE id=${id}),${p.id},'source','direct','/stream',120,NOW()+INTERVAL '1 hour')`;
 }
 await getSql()`INSERT INTO friendships (user_a,user_b,requested_by,state) VALUES (least(${ids[0]}::uuid,${ids[1]}::uuid),greatest(${ids[0]}::uuid,${ids[1]}::uuid),${ids[0]},'accepted')`;
});
afterAll(async()=>{if(process.env.COAST_DB_TEST!=='1')return;await updateConfig(admin,config);for(const id of [work,...musicIds])await getSql()`DELETE FROM works WHERE id=${id}`;await getSql()`DELETE FROM provider_instances WHERE id=${instance}`;for(const id of [...extra,...ids])await getSql()`DELETE FROM users WHERE id=${id}`;});
run('invites are hashed, single-use under concurrency, and create restricted normal accounts',async()=>{
 const invite=await createInvite(admin,{days:7});
 const [stored]=await getSql()`SELECT token_hash FROM registration_invites WHERE id=${invite.id}`;expect(stored.token_hash).not.toBe(invite.code);
 const attempts=await Promise.allSettled([0,1].map(i=>registerAccount({code:invite.code,username:`invite-${crypto.randomUUID()}`.slice(0,32),displayName:'Fixture user',passwordConfirmation:'A strong fixture password!',password:'A strong fixture password!'},`fixture-${i}`)));
 const accepted=attempts.filter(x=>x.status==='fulfilled');expect(accepted).toHaveLength(1);
 const user=(accepted[0] as PromiseFulfilledResult<Awaited<ReturnType<typeof registerAccount>>>).value.user;extra.push(user.id);expect(user.role).toBe('user');expect(await onboardingPending(user.id)).toBe(true);
 const revoked=await createInvite(admin,{days:1});await revokeInvite(admin,revoked.id);await expect(registerAccount({code:revoked.code,username:'revoked-fixture',displayName:'Fixture user',passwordConfirmation:'A strong fixture password!',password:'A strong fixture password!'},'fixture-revoked')).rejects.toThrow('invalid');
 const expired=await createInvite(admin,{days:1});await getSql()`UPDATE registration_invites SET expires_at=NOW()-INTERVAL '1 second' WHERE id=${expired.id}`;
 await expect(registerAccount({code:expired.code,username:'expired-fixture',displayName:'Fixture user',passwordConfirmation:'A strong fixture password!',password:'A strong fixture password!'},'fixture-expired')).rejects.toThrow('invalid');
});
run('open registration captures policy, validates confirmation, and requires explicit completion',async()=>{
 await updateConfig(admin,{registrationMode:'open',registrationProvider:'none'});
 const input={username:'Open.Fixture',displayName:'Open Fixture',password:'A strong fixture password!',passwordConfirmation:'wrong confirmation'};
 await expect(registerAccount(input,'open-mismatch')).rejects.toThrow('Passwords must match');
 const session=await registerAccount({...input,passwordConfirmation:input.password},'open-success');extra.push(session.user.id);
 expect(session.user.username).toBe('open.fixture');expect(session.user.settings.profile?.displayName).toBe('Open Fixture');
 await updateConfig(admin,{registrationMode:'invite',registrationProvider:'jellyfin'});
 expect((await onboardingStatus(session.user.id)).requiredProvider).toBe('none');
 expect((await onboardingStatus(session.user.id)).complete).toBe(false);
 expect((await beginOnboardingImports(session.user.id)).complete).toBe(true);
 await expect(registerAccount({...input,username:'invite-required',passwordConfirmation:input.password},'open-rejected')).rejects.toThrow('invite');
});
run('an invitation that says only a Coast account asks for no Jellyfin, and still for Trakt where the server does',async()=>{
 const join=async(name:string)=>{const invite=await createInvite(admin,{days:1});const session=await registerAccount({code:invite.code,username:name,displayName:'Coast Only',password:'A strong fixture password!',passwordConfirmation:'A strong fixture password!'},name);extra.push(session.user.id);return (await onboardingStatus(session.user.id)).requiredProvider;};
 expect(await join('coast-only-fixture')).toBe('none');
 await updateConfig(admin,{registrationProvider:'trakt'});
 try{expect(await join('coast-trakt-fixture')).toBe('trakt');}finally{await updateConfig(admin,{registrationProvider:'jellyfin'});}
});
run('required connections cannot be bypassed and a deleted selected account cannot complete',async()=>{
 await updateConfig(admin,{registrationMode:'open',registrationProvider:'jellyfin'});const session=await registerAccount({username:'required-fixture',displayName:'Required Fixture',password:'A strong fixture password!',passwordConfirmation:'A strong fixture password!'},'required');extra.push(session.user.id);await updateConfig(admin,{registrationMode:'invite'});
 await expect(beginOnboardingImports(session.user.id)).rejects.toThrow('required');
 await getSql()`update user_onboarding set required_provider='none',imports_started_at=now(),account_generation=gen_random_uuid() where user_id=${session.user.id}`;
 const status=await onboardingStatus(session.user.id);expect(status.complete).toBe(false);expect(status.reconnect).toBe(true);
});
run('Trakt onboarding requires both pinned import outcomes and leaves export preferences untouched',async()=>{
 await updateConfig(admin,{registrationMode:'open',registrationProvider:'trakt'});
 const session=await registerAccount({username:'trakt-fixture',displayName:'Trakt Fixture',password:'A strong fixture password!',passwordConfirmation:'A strong fixture password!'},'trakt-onboarding');extra.push(session.user.id);
 const service=crypto.randomUUID(),connection=crypto.randomUUID();
 try{
  await getSql()`insert into provider_instances(id,provider,name,base_url) values(${service},'trakt','Onboarding fixture','https://api.trakt.tv')`;
  const [c]=await getSql()`insert into provider_connections(id,user_id,instance_id,status,external_user_id,settings) values(${connection},${session.user.id},${service},'connected','fixture-account',${{sync:{history:false,lists:false}}}::jsonb) returning account_generation`;
  const jobs:Record<string,string>={};for(const kind of ['trakt.import','trakt.lists-import']){const [job]=await getSql()`insert into outbox_actions(user_id,connection_id,kind,payload,state) values(${session.user.id},${connection},${kind},${{initialImport:true}}::jsonb,'pending') returning id`;jobs[kind]=job.id;}
  await getSql()`update user_onboarding set trakt_connection_id=${connection},trakt_account_generation=${c.account_generation},import_jobs=${jobs}::jsonb where user_id=${session.user.id}`;
  expect((await beginOnboardingImports(session.user.id)).complete).toBe(false);
  await getSql()`update outbox_actions set state='succeeded' where id=${jobs['trakt.import']}`;
  expect((await onboardingStatus(session.user.id)).complete).toBe(false);
  await getSql()`update outbox_actions set state='failed' where id=${jobs['trakt.lists-import']}`;
  expect((await onboardingStatus(session.user.id)).imports.some(i=>i.state==='failed')).toBe(true);
  await getSql()`update outbox_actions set payload=payload||${{_jobFailure:{code:'provider.authentication'}}}::jsonb where id=${jobs['trakt.lists-import']}`;
  const rejected=await onboardingStatus(session.user.id);expect(rejected.reconnect).toBe(true);expect(rejected.traktLinked).toBe(false);
  await getSql()`update outbox_actions set state='succeeded' where id=${jobs['trakt.lists-import']}`;
  const [preferences]=await getSql()`select settings from provider_connections where id=${connection}`;expect(preferences.settings.sync).toEqual({history:false,lists:false});
  await getSql()`update provider_connections set account_generation=gen_random_uuid() where id=${connection}`;
  expect((await onboardingStatus(session.user.id)).complete).toBe(false);
  await getSql()`update user_onboarding set trakt_account_generation=${c.account_generation} where user_id=${session.user.id}`;
  await getSql()`update provider_connections set account_generation=${c.account_generation} where id=${connection}`;
  expect((await onboardingStatus(session.user.id)).complete).toBe(true);
 }finally{await getSql()`delete from provider_instances where id=${service}`;await updateConfig(admin,{registrationMode:'invite',registrationProvider:'jellyfin'});}
});
run('a required Trakt connection with import turned off completes onboarding without any sync jobs',async()=>{
 const db=getSql(),service=crypto.randomUUID(),user=crypto.randomUUID();
 try{
  await db`insert into users(id,username) values(${user},'trakt-export-only')`;
  await db`insert into provider_instances(id,provider,name,base_url) values(${service},'trakt','Fixture Trakt','https://api.trakt.tv')`;
  const [c]=await db`insert into provider_connections(user_id,instance_id,external_user_id,settings)
    values(${user},${service},'fixture-account','{"traktAccess":{"import":false,"export":true}}'::jsonb) returning id,account_generation`;
  await db`insert into user_onboarding(user_id,required_provider,trakt_connection_id,trakt_account_generation)
    values(${user},'trakt',${c.id},${c.account_generation})`;
  expect((await beginOnboardingImports(user)).complete).toBe(true);
  expect(await db`select id from outbox_actions where connection_id=${c.id}`).toHaveLength(0);
 }finally{await db`delete from users where id=${user}`;await db`delete from provider_instances where id=${service}`;}
});
run('shared and full availability scans cannot complete onboarding; fresh personal bootstrap can',async()=>{
 await getSql()`INSERT INTO user_onboarding (user_id,connection_id,account_generation,imports_started_at,requested_at) SELECT ${ids[1]},id,account_generation,NOW(),NOW()-INTERVAL '1 minute' FROM provider_connections WHERE id=${conn[1]}`;
 await getSql()`INSERT INTO sync_checkpoints (connection_id,kind,completed_at) VALUES (${conn[1]},'jellyfin-full',NOW())`;
 expect((await onboardingStatus(ids[1])).complete).toBe(false);
 await getSql()`INSERT INTO sync_checkpoints (connection_id,kind,completed_at) VALUES (${conn[1]},'jellyfin-personal',NOW()-INTERVAL '1 hour')`;
 expect((await onboardingStatus(ids[1])).complete).toBe(false);
 await getSql()`UPDATE sync_checkpoints SET completed_at=NOW(),scan_id=gen_random_uuid() WHERE connection_id=${conn[1]} AND kind='jellyfin-personal'`;
 expect((await onboardingStatus(ids[1])).complete).toBe(false);
 await getSql()`UPDATE sync_checkpoints SET scan_id=NULL WHERE connection_id=${conn[1]} AND kind='jellyfin-personal'`;
 await getSql()`UPDATE user_onboarding SET account_generation=gen_random_uuid() WHERE user_id=${ids[1]}`;
 const switched=await onboardingStatus(ids[1]);expect(switched.complete).toBe(false);expect(switched.reconnect).toBe(true);
 await getSql()`UPDATE user_onboarding o SET account_generation=c.account_generation FROM provider_connections c WHERE o.user_id=${ids[1]} AND c.id=o.connection_id`;
 expect((await onboardingStatus(ids[1])).complete).toBe(false);
 await getSql()`update outbox_actions set state='failed' where connection_id=${conn[1]} and kind='jellyfin.bootstrap'`;
 expect((await onboardingStatus(ids[1])).complete).toBe(false);
 await getSql()`update outbox_actions set state='succeeded' where connection_id=${conn[1]} and kind='jellyfin.bootstrap'`;
 expect((await onboardingStatus(ids[1])).complete).toBe(true);
});
run('a newly created empty Jellyfin account stays pending until its fast bootstrap succeeds',async()=>{
 const db=getSql(),user=crypto.randomUUID();extra.push(user);
 await db`insert into users(id,username) values(${user},${'empty-'+user})`;
 const [c]=await db`insert into provider_connections(user_id,instance_id,status,external_user_id,credentials)
   values(${user},${instance},'connected',${user},'opaque-fixture') returning id,account_generation`;
 const requested=new Date(Date.now()-60000);
 await db`insert into user_onboarding(user_id,connection_id,account_generation,imports_started_at,requested_at)
   values(${user},${c.id},${c.account_generation},now(),${requested})`;
 await db`insert into sync_checkpoints(connection_id,kind,cursor,completed_at)
   values(${c.id},'jellyfin-created',${c.account_generation},${requested})`;
 expect((await onboardingStatus(user)).complete).toBe(false);
 const [job]=await db`select id from outbox_actions where connection_id=${c.id} and kind='jellyfin.bootstrap'`;
 expect(job).toBeDefined();
 await db`update outbox_actions set state='failed' where id=${job.id}`;
 expect((await onboardingStatus(user)).complete).toBe(false);
 await db`update outbox_actions set state='succeeded' where id=${job.id}`;
 expect((await onboardingStatus(user)).complete).toBe(true);
});
run('private friend membership, own source, revision control, buffering and revocation',async()=>{
 let r=await createRoom(ids[0],{playbackId:play[0],positionSeconds:20});
 await expect(inviteParticipant(ids[0],r.id,{friendId:ids[2]})).rejects.toThrow('friends');
 await expect(roomState(ids[2],r.id)).rejects.toThrow('not found');
 await getSql()`UPDATE users SET settings=${{social:{audience:'private'}}}::jsonb WHERE id=${ids[0]}`;
 await inviteParticipant(ids[0],r.id,{friendId:ids[1]});
 const [notice]=await getSql()`SELECT social_notification_visible(user_id,kind,data) AS visible,data->>'workId' AS work_id FROM notifications WHERE source_key=${`synced:${r.id}`} AND user_id=${ids[1]}`;expect(notice.visible).toBe(true);expect(notice.work_id).toBe(work);
 await getSql()`UPDATE users SET settings='{}'::jsonb WHERE id=${ids[0]}`;
 await expect(joinRoom(ids[1],r.id,{playbackId:play[0],revision:r.revision})).rejects.toThrow('own');
 await getSql()`UPDATE playback_sessions SET duration_seconds=130 WHERE id=${play[1]}`;
 await expect(joinRoom(ids[1],r.id,{playbackId:play[1],revision:r.revision})).rejects.toThrow('different');
 await getSql()`UPDATE playback_sessions SET duration_seconds=120 WHERE id=${play[1]}`;
 r=await joinRoom(ids[1],r.id,{playbackId:play[1],revision:r.revision});
 await expect(commandRoom(ids[1],r.id,{action:'play',revision:r.revision})).rejects.toThrow('host');
 const old=r.revision;r=await commandRoom(ids[0],r.id,{action:'play',revision:r.revision});
 await expect(commandRoom(ids[0],r.id,{action:'pause',revision:old})).rejects.toThrow('changed');
 r=await roomState(ids[1],r.id,{buffering:true});expect(r.bufferingPaused).toBe(true);expect(r.participants.map(p=>p.awaited)).toEqual([false,true]);
 r=await roomState(ids[1],r.id,{buffering:false});expect(r.bufferingPaused).toBe(false);
 r=await commandRoom(ids[0],r.id,{action:'policy',policy:'catch-up',revision:r.revision});
 r=await roomState(ids[1],r.id,{buffering:true});expect(r.bufferingPaused).toBe(false);
 await getSql()`UPDATE synced_participants SET heartbeat_at=NOW()-INTERVAL '30 seconds' WHERE room_id=${r.id} AND user_id=${ids[0]}`;
 r=await roomState(ids[1],r.id,{buffering:false});expect(r.bufferingPaused).toBe(false);expect(r.hostId).toBe(ids[1]);
 r=await roomState(ids[0],r.id,{buffering:false});expect(r.bufferingPaused).toBe(false);
 r=await commandRoom(ids[1],r.id,{action:'promote',userId:ids[0],revision:r.revision});
 await getSql()`UPDATE provider_connections SET external_user_id='replacement-account' WHERE id=${conn[1]}`;
 r=await roomState(ids[0],r.id);expect(r.participants.find(p=>p.userId===ids[1])?.joined).toBe(false);
 await leaveRoom(ids[0],r.id);expect((await roomState(ids[0],r.id)).ended).toBe(true);
 await updateConfig(admin,{experimentalMusic:false,experimentalGaming:false,experimentalParties:false});await expect(createRoom(ids[0],{playbackId:play[0],positionSeconds:0})).rejects.toThrow('disabled');await updateConfig(admin,{experimentalMusic:true,experimentalGaming:true,experimentalParties:true});
});

run('music queue keeps gaps, order and repeated track positions',async()=>{
 const playbackIds:string[]=[];
 for(const [i,id]of musicIds.entries()){
  await getSql()`INSERT INTO works (id,category,kind) VALUES (${id},'music','track')`;
  await getSql()`INSERT INTO music_works (id,title,kind,duration_seconds) VALUES (${id},${`Track ${i}`},'track',12)`;
  const [item]=await getSql()`INSERT INTO provider_items (instance_id,external_id,media_id,kind) VALUES (${instance},${id},${id},'track') RETURNING id`;
  const [p]=await getSql()`INSERT INTO playback_sessions (user_id,media_id,media_type,connection_id,account_generation,provider_item_id,source_id,delivery,stream_path,duration_seconds,expires_at) VALUES (${ids[0]},${id},'audio',${conn[0]},(SELECT account_generation FROM provider_connections WHERE id=${conn[0]}),${item.id},'source','direct','/audio',12,NOW()+INTERVAL '1 hour') RETURNING id`;
  playbackIds.push(p.id);
 }
 let r=await createRoom(ids[0],{playbackId:playbackIds[0],positionSeconds:0,queue:[musicIds[0],musicIds[1],musicIds[0]],queueIndex:2});
 expect(r.queueItems.map(i=>i.id)).toEqual([musicIds[0],musicIds[1],musicIds[0]]);expect(r.queueIndex).toBe(2);expect(r.queueItems[1].availability).toBe('unknown');
 r=await commandRoom(ids[0],r.id,{action:'item',revision:r.revision,playbackId:playbackIds[1],queueIndex:1});expect(r.mediaId).toBe(musicIds[1]);expect(r.queueIndex).toBe(1);
 await leaveRoom(ids[0],r.id);
});

run('onboarding ignores obsolete jobs and owner retries respect the service lane',async()=>{
 await getSql()`UPDATE outbox_actions SET state='cancelled' WHERE connection_id=ANY(${getSql().array(conn,'TEXT')}::uuid[]) AND state IN ('pending','running')`;
 await getSql()`INSERT INTO user_onboarding (user_id,connection_id,account_generation,imports_started_at) SELECT ${ids[2]},id,account_generation,NOW() FROM provider_connections WHERE id=${conn[2]}`;
 await getSql()`INSERT INTO outbox_actions (user_id,connection_id,kind,payload,state,created_at) VALUES (${ids[2]},${conn[2]},'jellyfin.bootstrap','{}'::jsonb,'cancelled',NOW()-INTERVAL '2 hours')`;
 const busy=await enqueueAction({userId:ids[0],connectionId:conn[0],kind:'jellyfin.bootstrap',payload:{}});
 const waiting=await onboardingStatus(ids[2]);expect(waiting.complete).toBe(false);expect(waiting.progress?.state).toBe('pending');
 await expect(retryOnboarding(ids[2])).rejects.toThrow('already queued or running');
 await getSql()`UPDATE outbox_actions SET state='cancelled' WHERE id=${busy}`;
 await getSql()`UPDATE outbox_actions SET state='failed' WHERE user_id=${ids[2]} and kind='jellyfin.bootstrap' and state='pending'`;
 await retryOnboarding(ids[2]);expect((await onboardingStatus(ids[2])).progress?.state).toBe('pending');
 const [count]=await getSql()`SELECT count(*)::int AS total FROM outbox_actions WHERE user_id=${ids[2]} AND kind='jellyfin.bootstrap' AND state IN ('pending','running')`;expect(count.total).toBe(1);
 await getSql()`update outbox_actions set state='failed',payload=payload||${{_jobFailure:{code:'provider.authentication'}}}::jsonb where user_id=${ids[2]} and kind='jellyfin.bootstrap' and state='pending'`;
 const authentication=await onboardingStatus(ids[2]);expect(authentication.reconnect).toBe(true);expect(authentication.linked).toBe(false);expect(authentication.complete).toBe(false);
});

run('declining a session removes invitation access without starting playback',async()=>{
 const room=await createRoom(ids[0],{playbackId:play[0],positionSeconds:0});
 await inviteParticipant(ids[0],room.id,{friendId:ids[1]});
 await expect(declineInvitation(ids[2],room.id)).rejects.toThrow('not found');
 expect(await declineInvitation(ids[1],room.id)).toEqual({declined:true});
 await expect(roomState(ids[1],room.id)).rejects.toThrow('not found');
 const [notice]=await getSql()`select dismissed_at from notifications where user_id=${ids[1]} and source_key=${'synced:'+room.id}`;
 expect(notice.dismissed_at).not.toBeNull();
 await inviteParticipant(ids[0],room.id,{friendId:ids[1]});
 const [renewed]=await getSql()`select read_at,dismissed_at from notifications where user_id=${ids[1]} and source_key=${'synced:'+room.id}`;
 expect(renewed.read_at).toBeNull();expect(renewed.dismissed_at).toBeNull();
 await getSql()`update synced_rooms set created_at=now()-interval '25 hours' where id=${room.id}`;
 await expect(inviteParticipant(ids[0],room.id,{friendId:ids[1]})).rejects.toThrow('ended');
});

run('idle parties invite and join before playback, then retain membership through video/music switches',async()=>{
 let r=await createRoom(ids[0],{});
 expect(r.mediaId).toBeNull();
 await inviteParticipant(ids[0],r.id,{friendId:ids[1]});
 const [notice]=await getSql()`SELECT social_notification_visible(user_id,kind,data) AS visible FROM notifications WHERE source_key=${'synced:'+r.id} AND user_id=${ids[1]}`;expect(notice.visible).toBe(true);
 const invitation=(await listRooms(ids[1])).find(p=>p.id===r.id);expect(invitation?.mediaId).toBeNull();expect(invitation?.progress).toBeNull();expect(invitation?.participants.map(p=>p.userId)).toEqual([ids[0],ids[1]]);expect(invitation?.participants.find(p=>p.userId===ids[1])?.joined).toBe(false);
 expect((await listRooms(ids[2])).some(p=>p.id===r.id)).toBe(false);
 r=await joinRoom(ids[1],r.id,{revision:r.revision});
 expect(r.participants.find(p=>p.userId===ids[1])?.joined).toBe(true);
 expect((await listRooms(ids[1])).find(p=>p.id===r.id)?.participants).toHaveLength(2);
 await expect(commandRoom(ids[1],r.id,{action:'item',playbackId:play[1],revision:r.revision})).rejects.toThrow('host');
 r=await commandRoom(ids[0],r.id,{action:'item',playbackId:play[0],revision:r.revision});
 expect(r.mediaId).toBe(work);
 const [audio]=await getSql()`SELECT id FROM playback_sessions WHERE user_id=${ids[0]} AND media_type='audio' LIMIT 1`;
 r=await commandRoom(ids[0],r.id,{action:'item',playbackId:audio.id,queue:[musicIds[0],musicIds[1]],queueIndex:0,revision:r.revision});
 expect(r.mediaType).toBe('audio');
 expect(r.participants.find(p=>p.userId===ids[1])?.joined).toBe(true);
 r=await commandRoom(ids[0],r.id,{action:'item',playbackId:play[0],revision:r.revision});
 expect(r.mediaType).toBe('video');expect(r.queue).toEqual([]);
 r=await commandRoom(ids[0],r.id,{action:'stop',revision:r.revision});
 expect(r.mediaId).toBeNull();expect(r.ended).toBe(false);
 expect(r.participants.find(p=>p.userId===ids[1])?.joined).toBe(true);
 await leaveRoom(ids[0],r.id);
 expect((await roomState(ids[1],r.id)).hostId).toBe(ids[1]);
 await leaveRoom(ids[1],r.id);
 expect((await listRooms(ids[1])).some(p=>p.id===r.id)).toBe(false);
});

run('live friend progress uses playback evidence and respects progress privacy',async()=>{
 await getSql()`UPDATE playback_sessions SET account_generation=(SELECT account_generation FROM provider_connections WHERE id=playback_sessions.connection_id),state='active',position_seconds=25,duration_seconds=100,updated_at=NOW(),expires_at=NOW()+INTERVAL '1 hour' WHERE id=${play[0]}`;
 const own=(await presence(ids[0])).find((row:{workId:string;progress:number|null})=>row.workId===work);
 expect(own?.progress).toBe(0.25);
 await getSql()`UPDATE users SET settings=jsonb_set(settings,'{social}', '{"audience":"friends","sections":{"progress":"private"}}'::jsonb) WHERE id=${ids[0]}`;
 const friend=(await presence(ids[1])).find((row:{userId:string;progress:number|null})=>row.userId===ids[0]);
 expect(friend).toBeDefined();
 expect(friend?.progress).toBeNull();
});

run('party creation preserves playing and paused state; idle parties remain paused',async()=>{
 const playing=await createRoom(ids[0],{playbackId:play[0],positionSeconds:25,paused:false});
 expect(playing.paused).toBe(false);expect(playing.bufferingPaused).toBe(false);
 const paused=await createRoom(ids[0],{playbackId:play[0],positionSeconds:25,paused:true});
 expect(paused.paused).toBe(true);
 const idle=await createRoom(ids[0],{paused:false});
 expect(idle.mediaId).toBeNull();expect(idle.paused).toBe(true);
});
run('party owner can remove pending members and transfer ownership without changing playback',async()=>{
 // Reused fixture rows represent newly prepared sources after the earlier account switch.
 await getSql()`UPDATE playback_sessions SET account_generation=(SELECT account_generation FROM provider_connections WHERE id=playback_sessions.connection_id),state='active',duration_seconds=120,expires_at=NOW()+INTERVAL '1 hour' WHERE id IN (${play[0]},${play[1]})`;
 await getSql()`INSERT INTO friendships (user_a,user_b,requested_by,state) VALUES (least(${ids[0]}::uuid,${ids[1]}::uuid),greatest(${ids[0]}::uuid,${ids[1]}::uuid),${ids[0]},'accepted') ON CONFLICT (user_a,user_b) DO UPDATE SET state='accepted'`;
 let r=await createRoom(ids[0],{playbackId:play[0],positionSeconds:20,paused:false});
 await inviteParticipant(ids[0],r.id,{friendId:ids[1]});
 expect((await listRooms(ids[1])).find(room=>room.id===r.id)?.participants.find(member=>member.userId===ids[1])?.joined).toBe(false);
 await expect(commandRoom(ids[1],r.id,{action:'kick',userId:ids[0],revision:r.revision})).rejects.toThrow('host');
 await expect(commandRoom(ids[0],r.id,{action:'promote',userId:ids[1],revision:r.revision})).rejects.toThrow('joined');
 r=await commandRoom(ids[0],r.id,{action:'kick',userId:ids[1],revision:r.revision});
 await expect(roomState(ids[1],r.id)).rejects.toThrow('not found');
 await inviteParticipant(ids[0],r.id,{friendId:ids[1]});
 r=await joinRoom(ids[1],r.id,{playbackId:play[1],revision:r.revision});
 r=await commandRoom(ids[0],r.id,{action:'promote',userId:ids[1],revision:r.revision});
 expect(r.hostId).toBe(ids[1]);expect(r.mediaId).toBe(work);expect(r.paused).toBe(false);
 await expect(commandRoom(ids[0],r.id,{action:'pause',revision:r.revision})).rejects.toThrow('host');
 await expect(commandRoom(ids[1],r.id,{action:'kick',userId:ids[1],revision:r.revision})).rejects.toThrow('another');
 r=await commandRoom(ids[1],r.id,{action:'kick',userId:ids[0],revision:r.revision});
 expect(r.participants.some(member=>member.userId===ids[0])).toBe(false);
});

async function settingsParty(){
 await getSql()`UPDATE provider_connections SET status='connected' WHERE id IN (${conn[0]},${conn[1]})`;
 await getSql()`UPDATE playback_sessions SET account_generation=(SELECT account_generation FROM provider_connections WHERE id=playback_sessions.connection_id),state='active',duration_seconds=120,expires_at=NOW()+INTERVAL '1 hour' WHERE id IN (${play[0]},${play[1]})`;
 for(const [a,b] of [[ids[0],ids[1]],[ids[0],ids[2]],[ids[1],ids[2]]])await getSql()`INSERT INTO friendships (user_a,user_b,requested_by,state) VALUES (least(${a}::uuid,${b}::uuid),greatest(${a}::uuid,${b}::uuid),${a},'accepted') ON CONFLICT (user_a,user_b) DO UPDATE SET state='accepted'`;
 let r=await createRoom(ids[0],{playbackId:play[0],positionSeconds:20,paused:false});
 await inviteParticipant(ids[0],r.id,{friendId:ids[1]});
 return joinRoom(ids[1],r.id,{playbackId:play[1],revision:r.revision});
}
run('party settings authorize joined controllers without granting owner powers',async()=>{
 let r=await settingsParty();
 await expect(commandRoom(ids[1],r.id,{action:'pause',revision:r.revision})).rejects.toThrow('host');
 r=await commandRoom(ids[0],r.id,{action:'settings',settings:{...r.settings,playback:'selected',controllers:[ids[1]],invitations:'everyone'},revision:r.revision});
 r=await commandRoom(ids[1],r.id,{action:'pause',revision:r.revision});expect(r.paused).toBe(true);
 await expect(commandRoom(ids[1],r.id,{action:'settings',settings:{...r.settings,playback:'everyone'},revision:r.revision})).rejects.toThrow('host');
 await expect(commandRoom(ids[1],r.id,{action:'play',policy:'catch-up',revision:r.revision})).rejects.toThrow('matching');
 await inviteParticipant(ids[1],r.id,{friendId:ids[2]});
 await expect(commandRoom(ids[2],r.id,{action:'play',revision:r.revision})).rejects.toThrow('host');
 r=await commandRoom(ids[0],r.id,{action:'settings',settings:{...r.settings,acceptInvites:false},revision:r.revision});
 await expect(inviteParticipant(ids[1],r.id,{friendId:ids[2]})).rejects.toThrow('closed');
 r=await commandRoom(ids[1],r.id,{action:'stop',revision:r.revision});
 await expect(joinRoom(ids[2],r.id,{revision:r.revision})).rejects.toThrow('closed');
});
run('ready checks wait for each joined member and report unavailable playback',async()=>{
 let r=await settingsParty();
 r=await commandRoom(ids[0],r.id,{action:'settings',settings:{...r.settings,readyCheck:true},revision:r.revision});expect(r.bufferingPaused).toBe(true);expect(r.participants.map(p=>p.awaited)).toEqual([true,true]);
 r=await commandRoom(ids[0],r.id,{action:'ready',ready:true,revision:r.revision});expect(r.bufferingPaused).toBe(true);expect(r.participants.map(p=>p.awaited)).toEqual([false,true]);
 r=await commandRoom(ids[1],r.id,{action:'ready',ready:true,revision:r.revision});expect(r.bufferingPaused).toBe(false);
 r=await roomState(ids[1],r.id,{buffering:false,unavailable:true});expect(r.bufferingPaused).toBe(false);expect(r.participants.find(p=>p.userId===ids[1])?.unavailable).toBe(true);
 r=await roomState(ids[0],r.id,{buffering:false,unavailable:true});expect(r.bufferingPaused).toBe(true);
 r=await roomState(ids[0],r.id,{buffering:true});expect(r.bufferingPaused).toBe(true);
 r=await roomState(ids[0],r.id,{buffering:false});expect(r.bufferingPaused).toBe(false);
 r=await roomState(ids[1],r.id,{buffering:false,unavailable:false});expect(r.bufferingPaused).toBe(false);
 r=await commandRoom(ids[0],r.id,{action:'item',playbackId:play[0],revision:r.revision});expect(r.participants.every(p=>!p.ready)).toBe(true);
});
run('host disconnect policy waits, gives bounded grace, or transfers to an eligible member',async()=>{
 let r=await settingsParty();
 expect(r.settings.hostDisconnect).toBe('transfer');
 r=await commandRoom(ids[0],r.id,{action:'settings',settings:{...r.settings,hostDisconnect:'wait'},revision:r.revision});
 await getSql()`UPDATE synced_participants SET heartbeat_at=NOW()-INTERVAL '20 seconds' WHERE room_id=${r.id} AND user_id=${ids[0]}`;
 r=await roomState(ids[1],r.id,{buffering:false});expect(r.bufferingPaused).toBe(true);expect(r.participants.map(p=>p.awaited)).toEqual([true,false]);
 r=await commandRoom(ids[0],r.id,{action:'settings',settings:{...r.settings,hostDisconnect:'continue'},revision:r.revision});expect(r.bufferingPaused).toBe(false);
 await getSql()`UPDATE synced_participants SET heartbeat_at=NOW()-INTERVAL '70 seconds' WHERE room_id=${r.id} AND user_id=${ids[0]}`;
 r=await roomState(ids[1],r.id,{buffering:false});expect(r.bufferingPaused).toBe(true);
 r=await commandRoom(ids[0],r.id,{action:'settings',settings:{...r.settings,hostDisconnect:'transfer'},revision:r.revision});expect(r.hostId).toBe(ids[1]);expect(r.bufferingPaused).toBe(false);
 await expect(commandRoom(ids[0],r.id,{action:'settings',settings:r.settings,revision:r.revision})).rejects.toThrow('host');
});
run('a host who leaves or goes elsewhere hands the party on, and it ends when nobody can have it',async()=>{
 let r=await settingsParty();
 await leaveRoom(ids[0],r.id);
 r=await roomState(ids[1],r.id,{buffering:false});expect(r.ended).toBe(false);expect(r.hostId).toBe(ids[1]);expect(r.paused).toBe(false);expect(r.bufferingPaused).toBe(false);
 expect(r.participants.find(p=>p.userId===ids[0])?.joined).toBe(false);
 // Starting another party leaves this one the same way.
 r=await joinRoom(ids[0],r.id,{playbackId:play[0],revision:r.revision});
 const next=await createRoom(ids[1],{playbackId:play[1]});
 r=await roomState(ids[0],r.id,{buffering:false});expect(r.hostId).toBe(ids[0]);expect(r.ended).toBe(false);
 await leaveRoom(ids[1],next.id);
 const [alone]=await getSql()`SELECT ended_at FROM synced_rooms WHERE id=${next.id}`;expect(alone.ended_at).not.toBeNull();
 // Nobody else is in it.
 await leaveRoom(ids[0],r.id);
 const [over]=await getSql()`SELECT ended_at FROM synced_rooms WHERE id=${r.id}`;expect(over.ended_at).not.toBeNull();
});
run('a party goes back to whoever loads, and does not stop for someone who joins',async()=>{
 await getSql()`UPDATE provider_connections SET status='connected' WHERE id IN (${conn[0]},${conn[1]})`;
 let r=await settingsParty();
 // Still loading where they came in: the host plays on.
 r=await roomState(ids[1],r.id,{buffering:true,positionSeconds:0,revision:r.revision});expect(r.bufferingPaused).toBe(false);expect(r.participants.find(p=>p.userId===ids[1])?.coming).toBe(true);
 const clock=()=>r.positionSeconds+(Date.parse(r.serverTime)-Date.parse(r.updatedAt))/1000;
 // They count once they have been there for a while.
 cameIn(r.id,ids[1],false);
 r=await roomState(ids[1],r.id,{buffering:false,positionSeconds:clock(),revision:r.revision});expect(r.participants.find(p=>p.userId===ids[1])?.coming).toBe(false);
 const place=clock()-3;
 r=await roomState(ids[1],r.id,{buffering:true,positionSeconds:place,revision:r.revision});expect(r.bufferingPaused).toBe(true);expect(r.positionSeconds).toBeCloseTo(place,3);
 r=await roomState(ids[1],r.id,{buffering:false,positionSeconds:place,revision:r.revision});expect(r.bufferingPaused).toBe(false);
 // The next title is loaded by everyone before it starts.
 r=await commandRoom(ids[0],r.id,{action:'item',playbackId:play[0],revision:r.revision});
 r=await joinRoom(ids[1],r.id,{playbackId:play[1],revision:r.revision});
 r=await roomState(ids[1],r.id,{buffering:true,positionSeconds:0,revision:r.revision});expect(r.bufferingPaused).toBe(true);
 await leaveRoom(ids[1],r.id);await leaveRoom(ids[0],r.id);
});
run('music queue edits preserve playback and enforce queue permissions',async()=>{
 let r=await settingsParty();
 const [audio]=await getSql()`SELECT id FROM playback_sessions WHERE user_id=${ids[0]} AND media_type='audio' LIMIT 1`;
 await getSql()`UPDATE playback_sessions SET account_generation=(SELECT account_generation FROM provider_connections WHERE id=playback_sessions.connection_id),state='active',expires_at=NOW()+INTERVAL '1 hour' WHERE id=${audio.id}`;
 r=await commandRoom(ids[0],r.id,{action:'item',playbackId:audio.id,queue:musicIds,queueIndex:0,revision:r.revision});
 await expect(commandRoom(ids[1],r.id,{action:'queue',queue:[...musicIds].reverse(),queueIndex:1,revision:r.revision})).rejects.toThrow('host');
 r=await commandRoom(ids[0],r.id,{action:'settings',settings:{...r.settings,queue:'everyone'},revision:r.revision});
 r=await commandRoom(ids[1],r.id,{action:'queue',queue:[...musicIds].reverse(),queueIndex:1,revision:r.revision});expect(r.queueIndex).toBe(1);expect(r.mediaId).toBe(musicIds[0]);
 await expect(commandRoom(ids[1],r.id,{action:'queue',queue:[musicIds[1]],queueIndex:0,revision:r.revision})).rejects.toThrow('playing track');
});
run('a party has a queue of movies and episodes that only who may change it changes',async()=>{
 let r=await settingsParty();
 const others=[crypto.randomUUID(),crypto.randomUUID()];
 for(const id of others)await getSql()`INSERT INTO works (id,category,kind) VALUES (${id},'screen','movie')`;
 try{
  const queue=[work,...others],change=(by:number,to:string[],queueIndex=0)=>commandRoom(ids[by],r.id,{action:'queue',queue:to,queueIndex,revision:r.revision});
  await expect(change(1,queue)).rejects.toThrow('host');
  await expect(change(0,others)).rejects.toThrow('what plays');
  await expect(change(0,[work,musicIds[0]])).rejects.toThrow('movies and episodes');
  await expect(change(0,[work,work])).rejects.toThrow('already');
  r=await change(0,queue);expect(r.queue).toEqual(queue);expect(r.mediaId).toBe(work);
  // What plays next from it keeps it, and its place is worked out.
  r=await change(0,[others[0],work,others[1]],1);
  r=await commandRoom(ids[0],r.id,{action:'item',playbackId:play[0],revision:r.revision});
  expect(r.queue).toEqual([others[0],work,others[1]]);expect(r.queueIndex).toBe(1);
  r=await commandRoom(ids[0],r.id,{action:'settings',settings:{...r.settings,queue:'everyone'},revision:r.revision});
  r=await change(1,[work]);expect(r.queue).toEqual([work]);
 }finally{for(const id of others)await getSql()`DELETE FROM works WHERE id=${id}`;}
});

run('initial imports take priority without overlapping service work',async()=>{
 await getSql()`update outbox_actions set state='cancelled' where state in ('pending','running','failed')`;
 const calls:string[]=[];registerActionHandler('fixture.normal',async()=>{calls.push('ordinary');});registerActionHandler('jellyfin.sync',async()=>{calls.push('initial');});
 await enqueueAction({userId:ids[0],kind:'fixture.normal',payload:{}});
 await enqueueAction({userId:ids[2],connectionId:conn[2],kind:'jellyfin.sync',payload:{}});
 expect(await runQueueOnce()).toBe(true);expect(calls).toEqual(['initial']);
 expect(await runQueueOnce()).toBe(true);expect(calls).toEqual(['initial','ordinary']);
});

run('direct item switches reset queues across video and audio and retain membership',async()=>{
 await getSql()`UPDATE playback_sessions SET account_generation=(SELECT account_generation FROM provider_connections WHERE id=playback_sessions.connection_id),state='active',expires_at=NOW()+INTERVAL '1 hour' WHERE id=${play[0]}`;
 const [audio]=await getSql()`SELECT id,media_id FROM playback_sessions WHERE user_id=${ids[0]} AND media_type='audio' LIMIT 1`;
 await getSql()`UPDATE playback_sessions SET account_generation=(SELECT account_generation FROM provider_connections WHERE id=playback_sessions.connection_id),state='active',expires_at=NOW()+INTERVAL '1 hour' WHERE id=${audio.id}`;
 let r=await createRoom(ids[0],{playbackId:play[0]});
 r=await commandRoom(ids[0],r.id,{action:'item',playbackId:audio.id,revision:r.revision});
 expect(r.mediaType).toBe('audio');expect(r.mediaId).toBe(audio.media_id);expect(r.queue).toEqual([audio.media_id]);expect(r.queueIndex).toBe(0);
 r=await commandRoom(ids[0],r.id,{action:'item',playbackId:play[0],revision:r.revision,queueIndex:1});
 expect(r.mediaType).toBe('video');expect(r.queue).toEqual([]);expect(r.queueItems).toEqual([]);expect(r.queueIndex).toBe(0);expect(r.participants.find(p=>p.userId===ids[0])?.joined).toBe(true);
 await leaveRoom(ids[0],r.id);
});

run('party authorization revokes joined membership once without rewriting revoked or pending participants',async()=>{
 const db=getSql();
 await db`INSERT INTO friendships(user_a,user_b,requested_by,state) VALUES(least(${ids[0]}::uuid,${ids[1]}::uuid),greatest(${ids[0]}::uuid,${ids[1]}::uuid),${ids[0]},'accepted') ON CONFLICT(user_a,user_b) DO UPDATE SET state='accepted'`;
 const room=await createRoom(ids[0],{});await inviteParticipant(ids[0],room.id,{friendId:ids[1]});
 const [pending]=await db`SELECT xmin::text AS version FROM synced_participants WHERE room_id=${room.id} AND user_id=${ids[1]}`;
 await roomState(ids[0],room.id);expect((await db`SELECT xmin::text AS version FROM synced_participants WHERE room_id=${room.id} AND user_id=${ids[1]}`)[0].version).toBe(pending.version);
 await joinRoom(ids[1],room.id,{revision:(await roomState(ids[0],room.id)).revision});
 await db`DELETE FROM friendships WHERE user_a=least(${ids[0]}::uuid,${ids[1]}::uuid) AND user_b=greatest(${ids[0]}::uuid,${ids[1]}::uuid)`;
 const revoked=await roomState(ids[0],room.id);expect(revoked.participants.find(member=>member.userId===ids[1])?.joined).toBe(false);
 const [first]=await db`SELECT xmin::text AS version FROM synced_participants WHERE room_id=${room.id} AND user_id=${ids[1]}`;
 await roomState(ids[0],room.id);await roomState(ids[0],room.id);
 expect((await db`SELECT xmin::text AS version FROM synced_participants WHERE room_id=${room.id} AND user_id=${ids[1]}`)[0].version).toBe(first.version);
 await db`INSERT INTO friendships(user_a,user_b,requested_by,state) VALUES(least(${ids[0]}::uuid,${ids[1]}::uuid),greatest(${ids[0]}::uuid,${ids[1]}::uuid),${ids[0]},'accepted')`;
 const joined=await joinRoom(ids[1],room.id,{revision:(await roomState(ids[0],room.id)).revision});expect(joined.participants.find(member=>member.userId===ids[1])?.joined).toBe(true);
});

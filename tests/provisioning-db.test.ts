import {test,beforeAll,afterAll,expect,mock,spyOn} from 'bun:test';
import {getSql,closeDb} from '../src/lib/server/db';
import * as connection from '../src/lib/providers/jellyfin/connection.server';
import {saveConnection,type ConnectionSaved} from '../src/lib/providers/connections.server';
import {provisionOnboarding,provisioningOffer,provisionPolicy,reconnectAssignedJellyfin} from '../src/lib/providers/jellyfin/provisioning.server';
import {JellyfinAdapter} from '../src/lib/providers/jellyfin/adapter.server';
import {encryptCredential,decryptCredential} from '../src/lib/server/security/credentials';
import {createInvite,inviteServers,issueMemberInvite,memberInviteGrant,saveInvitePreset} from '../src/lib/server/auth/invites.server';
import {registerAccount} from '../src/lib/server/auth/onboarding';
import {catchUp,person} from '../src/lib/server/auth/people.server';
import {accountDetails} from '../src/lib/server/auth/account-management.server';
import {listProviders} from '../src/lib/providers/instances.server';
test('a replacement preset resets former managed restrictions and retains independent policy',()=>{
 const previous={EnableVideoPlaybackTranscoding:false,RemoteClientBitrateLimit:1250000,AccessSchedules:[{DayOfWeek:'Monday' as const,StartHour:12,EndHour:15}]};
 expect(provisionPolicy({...previous,AuthenticationProviderId:'unchanged'},[],{},previous)).toMatchObject({
  EnableVideoPlaybackTranscoding:true,RemoteClientBitrateLimit:0,AccessSchedules:[],AuthenticationProviderId:'unchanged',
 });
 expect(provisionPolicy(previous,[],{EnableVideoPlaybackTranscoding:false},previous).EnableVideoPlaybackTranscoding).toBe(false);
});
const run=process.env.COAST_DB_TEST==='1'?test:test.skip;
const admin=crypto.randomUUID(),instance=crypto.randomUUID(),source=crypto.randomUUID(),generation=crypto.randomUUID(),folder='a'.repeat(32);
let mode='ok',creates=0,policies:Record<string,unknown>[]=[],remoteName='',remotePassword='';
let remoteId='',passwordResets=0,afterConnect:(()=>Promise<void>)|undefined;
if(process.env.COAST_DB_TEST==='1')mock.module('../src/lib/providers/jellyfin/connection.server',()=>({
 ...connection,
 getJellyfin:async()=>({
  connection:{externalUserId:admin,accountGeneration:mode==='replacement'?crypto.randomUUID():generation},
  instance:{id:instance,serverIdentity:'pinned'},adapter:{
   identity:async(id:string)=>{expect(id).toBe('pinned');},
   userPolicy:async()=>({administrator:mode!=='not-admin',disabled:false}),
   virtualFolders:async()=>[{ItemId:folder}],
   createUser:async(name:string,password:string)=>{
    creates++;remoteName=name;remotePassword=password;remoteId=crypto.randomUUID().replaceAll('-','');
    if(mode==='lost')throw new Error('Lost response');
    return {Id:remoteId};
   },
   userForProvisioning:async()=>({Name:remoteName,Policy:{EnableAllFolders:true,...(mode==='confirms'&&policies.at(-1)),IsAdministrator:mode==='promoted'}}),
   setProvisionPolicy:async(_:string,policy:Record<string,unknown>)=>{
    policies.push(policy);if(mode==='configure-failure')throw new Error('Policy unavailable');
   },
   setProvisionPassword:async(id:string,password:string)=>{expect(id).toBe(remoteId);passwordResets++;remotePassword=password;},
  },
 }),
 connectJellyfin:async(userId:string,input:{instanceId:string;username:string;password:string},pinned:string,onSaved?:ConnectionSaved)=>{
  expect(pinned).toBe(remoteId);
  expect(input).toEqual({instanceId:instance,username:remoteName,password:remotePassword});
  const saved=await saveConnection(userId,instance,remoteId,remoteName,{accessToken:'fixture-token'},{},true,onSaved);
  const pause=afterConnect;afterConnect=undefined;
  await pause?.();
  return saved;
 },
}));
beforeAll(async()=>{if(process.env.COAST_DB_TEST!=='1')return;await getSql()`insert into users(id,username,role) values(${admin},'provision-admin','admin')`;await getSql()`insert into provider_instances(id,provider,name,base_url) values(${instance},'jellyfin','Fixture','https://fixture.invalid')`;await getSql()`insert into provider_connections(id,user_id,instance_id,status,account_generation) values(${source},${admin},${instance},'connected',${generation})`;});
afterAll(async()=>{if(process.env.COAST_DB_TEST==='1'){await closeDb();mock.restore();}});
async function invited(){const id=crypto.randomUUID();await getSql()`insert into users(id,username,role) values(${id},${'provision-'+id.slice(0,8)},'user')`;await getSql()`insert into user_onboarding(user_id,required_provider) values(${id},'jellyfin')`;await getSql()`insert into onboarding_provisioning(user_id,connection_id,account_generation,folders) values(${id},${source},${generation},${JSON.stringify([folder])}::text::jsonb)`;return id;}
run('successful provisioning restricts libraries and binds the selected user connection',async()=>{
 mode='ok';
 const db=getSql(),id=await invited();
 const attempts=await Promise.allSettled([provisionOnboarding(id),provisionOnboarding(id)]);
 expect(attempts.filter(attempt=>attempt.status==='fulfilled')).toHaveLength(1);
 const [row]=await db`select p.state,p.managed_password,o.connection_id,o.account_generation from onboarding_provisioning p
   join user_onboarding o on o.user_id=p.user_id where p.user_id=${id}`;
 expect(row.state).toBe('complete');
 expect(row.connection_id).toBeTruthy();expect(row.account_generation).toBeTruthy();
 expect(policies.at(-1)?.EnabledFolders).toEqual([folder]);expect(policies.at(-1)?.EnableAllFolders).toBe(false);
 expect(remotePassword.length).toBeGreaterThan(40);
 expect(row.managed_password).not.toBe(remotePassword);
 expect(await decryptCredential(row.managed_password)).toBe(remotePassword);
 const memberInfo=await accountDetails({id:admin,username:'provision-admin',role:'admin',email:null,settings:{}},id);
 const providers=await listProviders(id),offer=await provisioningOffer(id);
 expect(providers.find(provider=>provider.id===instance)?.managedReconnect).toBe(true);
 expect(offer?.managedReconnect).toBe(true);
 const responses=JSON.stringify([providers,memberInfo,offer]);
 expect(responses).not.toContain(row.managed_password);
 expect(responses).not.toContain(remotePassword);
 await db`update provider_connections set status='disconnected',credentials=null where id=${row.connection_id}`;
 await expect(reconnectAssignedJellyfin(id,{instanceId:crypto.randomUUID()})).rejects.toThrow('unavailable');
 await expect(reconnectAssignedJellyfin(id,{instanceId:instance})).resolves.toMatchObject({id:row.connection_id});
 await db`update onboarding_provisioning set lifecycle='disabled-manual' where user_id=${id}`;
 await expect(reconnectAssignedJellyfin(id,{instanceId:instance})).rejects.toThrow('unavailable');
 await db`update onboarding_provisioning set lifecycle='active' where user_id=${id}`;
 await db`update onboarding_provisioning set managed_password=null where user_id=${id}`;
 await expect(reconnectAssignedJellyfin(id,{instanceId:instance})).rejects.toThrow('your Jellyfin password');
});
run('lost creation responses require review and never create a duplicate',async()=>{
 mode='lost';const id=await invited(),before=creates;await expect(provisionOnboarding(id)).rejects.toThrow('uncertain');expect(creates).toBe(before+1);mode='ok';await expect(provisionOnboarding(id)).rejects.toThrow('review');expect(creates).toBe(before+1);
});
run('known creations retry configuration without creating another account',async()=>{
 mode='configure-failure';const id=await invited(),before=creates,resets=passwordResets;
 await expect(provisionOnboarding(id)).rejects.toThrow('Retry setup');
 const password=remotePassword;mode='ok';await provisionOnboarding(id);
 expect(creates).toBe(before+1);expect(passwordResets).toBe(resets);expect(remotePassword).toBe(password);
});
run('a superseded seed cannot overwrite a completed retry or change its Jellyfin password',async()=>{
 const db=getSql();
 for(const firstSeedFails of [false,true]){
   const id=await invited(),before=creates,resets=passwordResets;
   const entered=Promise.withResolvers<void>(),release=Promise.withResolvers<void>();
   afterConnect=()=>{entered.resolve();return release.promise;};
   const first=provisionOnboarding(id).then(()=>null,error=>error);
   await entered.promise;
   const snapshot=async()=>(await db`select p.state,p.remote_id,p.managed_password,p.xmin::text as revision,o.requested_at
     from onboarding_provisioning p join user_onboarding o on o.user_id=p.user_id where p.user_id=${id}`)[0];
   const initial=await snapshot();
   expect(initial.state).toBe('creating');
   expect(await decryptCredential(initial.managed_password)).toBe(remotePassword);
   const clock=spyOn(Date,'now').mockReturnValue(Date.now()+121_000);
   try{await provisionOnboarding(id);}finally{clock.mockRestore();if(firstSeedFails)release.reject(new Error('Interrupted'));else release.resolve();}
   const winner=await snapshot();
   expect(winner).toMatchObject({state:'complete',remote_id:initial.remote_id,managed_password:initial.managed_password});
   expect(await first).toMatchObject({status:409});
   expect(await snapshot()).toEqual(winner);
   expect(creates).toBe(before+1);expect(passwordResets).toBe(resets);
 }
});
run('a reviewed Jellyfin ID without saved credentials receives one pinned password reset',async()=>{
 const db=getSql(),id=await invited(),before=creates,resets=passwordResets;
 const [member]=await db`select username from users where id=${id}`;
 remoteName=member.username;remoteId=crypto.randomUUID().replaceAll('-','');remotePassword='older-fixture-password';
 await db`update onboarding_provisioning set state='configuring',remote_id=${remoteId} where user_id=${id}`;
 await provisionOnboarding(id);
 const [result]=await db`select managed_password,state from onboarding_provisioning where user_id=${id}`;
 expect(result.state).toBe('complete');expect(await decryptCredential(result.managed_password)).toBe(remotePassword);
 expect(remotePassword).not.toBe('older-fixture-password');expect(passwordResets).toBe(resets+1);expect(creates).toBe(before);
});
run('replacement and loss of administrator rights reject creation before remote writes',async()=>{
 for(const failure of ['replacement','not-admin']){mode=failure;const id=await invited(),before=creates;await expect(provisionOnboarding(id)).rejects.toThrow();expect(creates).toBe(before);}mode='ok';
});

run('what an invite alone says about the Jellyfin account is theirs over the group, and the rest follows the group',async()=>{
  mode='confirms';
  const db=getSql(),actor={id:admin,username:'provision-admin',role:'admin' as const,owner:true,email:null,settings:{}},password='A long password!';
  await db`update provider_connections set credentials='fixture' where id=${source}`;
  await db`update users set owner=true where id=${admin}`;
  const defaults={account:'managed' as const,folders:[folder]};
  const {id:presetId}=await saveInvitePreset(actor,{serverId:instance,name:'Joining household',defaults});
  const join=async(username:string,code:string)=>{
    const {user}=await registerAccount({code,username,password,passwordConfirmation:password,displayName:username},username);
    await provisionOnboarding(user.id);
    return user.id;
  };
  const own=await createInvite(actor,{presetId,serverId:instance,defaults:{...defaults,jellyfin:{RemoteClientBitrateLimit:4_000_000}}}),plain=await createInvite(actor,{presetId});
  const theirs=await join('provision-own',own.code);
  expect(await person(actor,theirs)).toMatchObject({managed:true,groupId:presetId,exceptions:[{right:'bitrate',value:4}],now:{defaults:{jellyfin:{RemoteClientBitrateLimit:4_000_000}}}});
  await catchUp(theirs);
  const queued=(id:string)=>db`select payload from outbox_actions where kind='jellyfin.member-policy' and payload->>'userId'=${id}`;
  expect(await queued(theirs)).toHaveLength(0);
  // The group got a limit after this invite was sent.
  await db`update invite_presets set defaults=defaults||'{"jellyfin":{"RemoteClientBitrateLimit":8000000}}'::jsonb where id=${presetId}`;
  const later=await join('provision-plain',plain.code);
  expect((await person(actor,later)).exceptions).toEqual([]);
  await catchUp(later);
  expect((await queued(later))[0].payload).toMatchObject({operation:'apply',defaults:{folders:[folder],jellyfin:{RemoteClientBitrateLimit:8_000_000}}});
  mode='ok';
});
run('automatic presets follow the server management choice and pin each issued invite',async()=>{
  const db=getSql(), next=crypto.randomUUID(), second=crypto.randomUUID(), keyGeneration=crypto.randomUUID();
  const actor={id:admin,username:'provision-admin',role:'admin' as const,email:null,settings:{}};
  const member={...actor,id:crypto.randomUUID(),username:'preset-issuer',role:'user' as const};
  const identity=spyOn(JellyfinAdapter.prototype,'identity').mockResolvedValue({id:'pinned',name:'Fixture',version:'1'});
  const folders=spyOn(JellyfinAdapter.prototype,'virtualFolders').mockResolvedValue([{ItemId:folder,Name:'Movies'}]);
  const selected={schedule:{streamsConnectionId:next}};
  const snapshot=async(id:string)=>(await db`select provision_connection_id,provision_instance_id,provision_generation
    from registration_invites where id=${id}`)[0];
  try {
    await db`insert into users(id,username,role) values(${second},'second-preset-admin','admin'),(${member.id},${member.username},'user')`;
    await db`update provider_connections set credentials='fixture' where id=${source}`;
    await db`insert into provider_connections(id,user_id,instance_id,status,credentials) values(${next},${second},${instance},'connected','fixture')`;
    const {id:presetId}=await saveInvitePreset(actor,{serverId:instance,name:'Managed household',defaults:{account:'managed',folders:[folder]}});
    await memberInviteGrant(actor,member.id,{presetId,limit:5});
    const original=await createInvite(actor,{presetId});
    expect(await snapshot(original.id)).toMatchObject({provision_connection_id:source,provision_instance_id:null});
    await db`update provider_instances set settings=${selected}::jsonb where id=${instance}`;
    const switched=await issueMemberInvite(member,{});
    expect(await snapshot(switched.id)).toMatchObject({provision_connection_id:next,provision_instance_id:null});
    await db`update provider_instances set credentials=${await encryptCredential(JSON.stringify({apiKey:'test'}))},
      server_identity='pinned',settings=${{...selected,managementKeyGeneration:keyGeneration}}::jsonb where id=${instance}`;
    const keyed=await issueMemberInvite(member,{});
    expect(await snapshot(keyed.id)).toMatchObject({provision_connection_id:null,provision_instance_id:instance,provision_generation:keyGeneration});
    await db`update provider_instances set settings=${selected}::jsonb,credentials=null where id=${instance}`;
    expect(await snapshot((await createInvite(actor,{presetId})).id)).toMatchObject({provision_connection_id:next});
    mode='not-admin';
    await expect(createInvite(actor,{presetId})).rejects.toThrow('enabled Jellyfin administrator');
    mode='ok';
    await db`update users set disabled=true where id=${second}`;
    expect((await inviteServers(actor)).find(item=>item.id===instance)?.authorityId).toBeNull();
    await expect(issueMemberInvite(member,{})).rejects.toThrow('selected administrator');
    expect(await snapshot(original.id)).toMatchObject({provision_connection_id:source});
    expect(await snapshot(keyed.id)).toMatchObject({provision_instance_id:instance,provision_generation:keyGeneration});
  } finally {
    mode='ok';
    identity.mockRestore();
    folders.mockRestore();
  }
});

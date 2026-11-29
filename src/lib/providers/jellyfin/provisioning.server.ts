import * as v from 'valibot';
import { getSql } from '#lib/server/db/index.js';
import { jellyfinUserId, type InviteDefaults, type JellyfinSettings } from '#lib/auth/invites.js';
import { provisioningAccessWindows } from '#lib/auth/jellyfin-preset.js';
import { jellyfinItemKey } from './paging';
import type { JellyfinAdapter } from './adapter.server';
import { passwordSchema } from '#lib/auth/registration.js';
import { connectJellyfin, getJellyfin } from './connection.server';
import { AppError } from '#lib/server/security/errors.js';
import { checkLoginRate, randomToken } from '#lib/server/auth/index.js';
import { ProviderHttpError } from '#lib/server/security/provider-fetch.js';
import { getInstance, jellyfinManagement } from '#lib/providers/instances.server.js';

// Defaults for optional UserPolicy fields not already controlled by Coast's managed baseline.
const jellyfinPolicyDefaults: JellyfinSettings = {
  EnableAudioPlaybackTranscoding: true, EnableVideoPlaybackTranscoding: true, EnablePlaybackRemuxing: true,
  ForceRemoteSourceTranscoding: false, EnableSyncTranscoding: true, EnableRemoteAccess: true,
  PasswordResetProviderId: 'Jellyfin.Server.Implementations.Users.DefaultPasswordResetProvider',
  LoginAttemptsBeforeLockout: -1, MaxActiveSessions: 0, RemoteClientBitrateLimit: 0,
  MaxParentalRating: null, MaxParentalSubRating: null, AllowedTags: [], BlockedTags: [], BlockUnratedItems: [],
  AccessSchedules: [], SyncPlayAccess: 'CreateAndJoinGroups',
};

export function provisionPolicy(policy:Record<string,unknown>,folders:string[],settings:JellyfinSettings={},previous:JellyfinSettings={}){
 const released = Object.fromEntries(Object.entries(jellyfinPolicyDefaults)
   .filter(([key]) => Object.hasOwn(previous, key) && !Object.hasOwn(settings, key)));
 return {...policy,...released,IsAdministrator:false,IsDisabled:false,IsHidden:true,EnableAllFolders:false,EnabledFolders:folders,
  EnableContentDeletion:false,EnableContentDeletionFromFolders:[],EnableContentDownloading:false,EnablePublicSharing:false,
  EnableRemoteControlOfOtherUsers:false,EnableSharedDeviceControl:false,EnableLiveTvManagement:false,EnableLiveTvAccess:false,EnableAllChannels:false,EnabledChannels:[],EnableCollectionManagement:false,
  EnableSubtitleManagement:false,EnableLyricManagement:false,EnableMediaConversion:false,EnableUserPreferenceAccess:true,EnableMediaPlayback:true,
  BlockedMediaFolders:[],BlockedChannels:[],EnableAllDevices:true,EnabledDevices:[],...settings};
}
function confirmed(applied:Record<string,unknown>,expected:Record<string,unknown>,keys:string[]) {
  function normalize(key:string,value:unknown) {
    const normalized=key==='AccessSchedules' ? provisioningAccessWindows(value) : value;
    if (!Array.isArray(normalized)) {
      if(['AudioLanguagePreference','SubtitleLanguagePreference','CastReceiverId'].includes(key)&&normalized==='')return null;
      return normalized ?? null;
    }
    const values=normalized.map(item=>typeof item==='string' && /^[a-f0-9-]{32,36}$/i.test(item) ? jellyfinItemKey(item) : item);
    return key==='OrderedViews' ? values : values.map(item=>JSON.stringify(item)).sort();
  }
  return keys.every(key=>JSON.stringify(normalize(key,applied[key]))===JSON.stringify(normalize(key,expected[key])));
}

const jellyfinPreferenceDefaults = {
  DisplayMissingEpisodes:false, DisplayCollectionsView:false, EnableLocalPassword:false,
  AudioLanguagePreference:null, SubtitleLanguagePreference:null, CastReceiverId:null,
  SubtitleMode:'Default', PlayDefaultAudioTrack:true, HidePlayedInLatest:true, RememberAudioSelections:true,
  RememberSubtitleSelections:true, EnableNextEpisodeAutoPlay:true,
  GroupedFolders:[], OrderedViews:[], LatestItemsExcludes:[], MyMediaExcludes:[],
} satisfies Required<NonNullable<InviteDefaults['jellyfinConfiguration']>>;

export async function applyJellyfinPreset(adapter:JellyfinAdapter,id:string,remote:Awaited<ReturnType<JellyfinAdapter['userForProvisioning']>>,
  defaults:InviteDefaults,coastUserId:string,disabled=false,previous:JellyfinSettings={},
  previousConfiguration?: InviteDefaults['jellyfinConfiguration']) {
  const policy={...provisionPolicy(remote.Policy,defaults.folders,defaults.jellyfin,previous),IsDisabled:disabled};
  // Coast is the managed account's connection. Keep it in an explicit allowlist.
  if(!policy.EnableAllDevices)policy.EnabledDevices=[...new Set([...(defaults.jellyfin.EnabledDevices??[]),coastUserId])];
  const released=Object.fromEntries(Object.entries(jellyfinPreferenceDefaults)
    .filter(([key])=>previousConfiguration && Object.hasOwn(previousConfiguration,key) &&
      !Object.hasOwn(defaults.jellyfinConfiguration??{},key)));
  const preferences={...released,...defaults.jellyfinConfiguration};
  if(Object.keys(preferences).length){
    if(!remote.Configuration)throw new AppError(409,'Jellyfin did not provide this user’s configuration.');
    await adapter.setProvisionConfiguration(id,{...remote.Configuration,...preferences});
  }
  await adapter.setProvisionPolicy(id,policy);
  const applied=await adapter.userForProvisioning(id);
  const policyKeys=['IsAdministrator','IsDisabled','IsHidden','EnableAllFolders','EnabledFolders','EnableLiveTvAccess','EnableAllChannels',
    'EnableContentDeletion','EnableContentDeletionFromFolders','EnableAllDevices','EnabledDevices',...Object.keys(defaults.jellyfin),...Object.keys(previous)];
  if(!confirmed(applied.Policy,policy,policyKeys) || !confirmed(applied.Configuration??{},preferences,Object.keys(preferences)))
    throw new Error('Jellyfin did not confirm the requested settings.');
}

export async function validatePresetLibraries(adapter:JellyfinAdapter,folders:string[],settings:JellyfinSettings) {
  const available=new Set((await adapter.virtualFolders()).map(folder=>jellyfinItemKey(folder.ItemId)));
  const ids=[...folders,...settings.BlockedMediaFolders??[],...settings.EnableContentDeletionFromFolders??[]];
  if(ids.some(id=>!available.has(jellyfinItemKey(id))))throw new AppError(409,'A selected Jellyfin library no longer exists.');
}

export async function provisioningAuthority(userId:string,connectionId:string,generation?:string){
 const [admin]=await getSql()`select 1 from users where id=${userId} and role='admin' and not disabled`;
 if(!admin)throw new AppError(403,'Provisioning requires an active Coast administrator.');
 const context=await getJellyfin(userId,connectionId);
 if(generation&&context.connection.accountGeneration!==generation)throw new AppError(409,'The provisioning account changed. Ask an administrator for a new invitation.');
 await context.adapter.identity(context.instance.serverIdentity??undefined);
 const policy=await context.adapter.userPolicy(context.connection.externalUserId!);
 if(!policy.administrator||policy.disabled)throw new AppError(403,'Provisioning requires an enabled Jellyfin administrator account.');
 return context;
}

export async function provisioningKeyAuthority(instanceId:string) {
  const instance=await getInstance(instanceId,'jellyfin');
  return jellyfinManagement(instance);
}

export async function managedAccountAuthority(target:{
  authority_instance_id:string|null;connection_id:string|null;account_generation:string;admin_id:string|null
}) {
  if(target.authority_instance_id)
    return provisioningKeyAuthority(target.authority_instance_id);
  if(!target.admin_id||!target.connection_id)
    throw new AppError(409,'The Jellyfin administrator connection is unavailable.');
  return provisioningAuthority(target.admin_id,target.connection_id,target.account_generation);
}
export async function provisioningOffer(userId:string){
 const [offer]=await getSql()`select p.state,p.remote_id,p.updated_at,i.name,claim.setup_failed_at from onboarding_provisioning p
  left join provider_connections c on c.id=p.connection_id left join provider_instances i on i.id=coalesce(p.authority_instance_id,c.instance_id)
  left join invite_claims claim on claim.user_id=p.user_id where p.user_id=${userId}`;
 return offer ? {state:String(offer.state),name:String(offer.name??'Jellyfin'),
  failed:!!offer.setup_failed_at,canRetry:!!offer.remote_id && Date.now()-new Date(offer.updated_at).getTime()>120000} : null;
}
export async function provisionOnboarding(userId:string,input:unknown){
 checkLoginRate('provision:'+userId);
 const password=v.parse(passwordSchema,typeof input==='string'?input:v.parse(v.pipe(v.strictObject({password:passwordSchema,passwordConfirmation:v.string()}),v.check(data=>data.password===data.passwordConfirmation,'Passwords must match.')),input).password);
 return provisionMember(userId,password,false);
}

export async function provisionHouseholdJellyfin(userId:string) {
 return provisionMember(userId,'Coast-'+randomToken()+'!a',true);
}

async function provisionMember(userId:string,password:string,household:boolean) {
 const db=getSql();
 const [entry]=await db`select p.*,c.user_id as admin_id,u.username,u.password_hash,case when ${household} then p.active_defaults else i.defaults end as defaults from onboarding_provisioning p left join invite_claims claim on claim.user_id=p.user_id left join registration_invites i on i.id=claim.invite_id left join provider_connections c on c.id=p.connection_id join users u on u.id=p.user_id where p.user_id=${userId} and not u.disabled and coalesce(u.membership_expires_at>now(),true) and (case when ${household} then u.password_hash is null and exists(select 1 from home_profiles home where home.member_id=p.user_id)
   else exists(select 1 from user_onboarding o where o.user_id=p.user_id and o.completed_at is null) end)`;
 if(!entry)throw new AppError(403,'This invitation does not include Jellyfin provisioning.');
 if(!household && entry.defaults && (!entry.password_hash || !await Bun.password.verify(password,entry.password_hash))) throw new AppError(403,'Enter your Coast password to finish setting up Jellyfin.');
 if(['creating','uncertain'].includes(entry.state) && !(entry.remote_id && Date.now()-new Date(entry.updated_at).getTime()>120000))throw new AppError(409,'The previous creation needs administrator review. Connect again after an administrator reviews this claim.');
 if(entry.state==='complete')throw new AppError(409,'Jellyfin is already provisioned.');
 const defaults=entry.defaults as InviteDefaults|null;
 let authority:Awaited<ReturnType<typeof managedAccountAuthority>>;
 try {
   authority=await managedAccountAuthority(entry as Parameters<typeof managedAccountAuthority>[0]);
   if(!Array.isArray(entry.folders)||!entry.folders.length&&defaults?.jellyfin.EnableAllFolders!==true)
     throw new AppError(409,'This invitation has no permitted libraries.');
   await validatePresetLibraries(authority.adapter,entry.folders,defaults?.jellyfin??{});
 } catch(cause) {
   if(defaults&&!household)await recordProvisioningFailure(userId);
   throw cause;
 }
 const [lease]=await db`update onboarding_provisioning set state='creating',updated_at=now() where user_id=${userId} and state=${entry.state} and date_trunc('milliseconds',updated_at)=${entry.updated_at} returning user_id`;
 if(!lease)throw new AppError(409,'Provisioning is already in progress.');
 let id=entry.remote_id as string|null;
 try{
  if(!id){
   const [current]='generation' in authority
     ?await db`select 1 from provider_instances where id=${entry.authority_instance_id} and enabled and credentials is not null and settings->>'managementKeyGeneration'=${authority.generation}`
     :await db`select 1 from provider_connections c join users admin on admin.id=c.user_id
       where c.id=${entry.connection_id} and c.account_generation=${entry.account_generation} and c.status='connected' and not admin.disabled and admin.role='admin'`;
   if(!current)throw new AppError(409,'The Jellyfin management credential changed.');
   // The user never sees the initial random password. Access is restricted before their chosen password is set.
   const created=await authority.adapter.createUser(entry.username,randomToken());
   id=v.parse(jellyfinUserId,created.Id);
   await db`update onboarding_provisioning set remote_id=${id},updated_at=now() where user_id=${userId}`;
  }
  const remote=await authority.adapter.userForProvisioning(id);
  if(remote.Name.toLowerCase()!==entry.username.toLowerCase())throw new AppError(409,'Provisioned account identity changed. Administrator review is required.');
  if(defaults)await applyJellyfinPreset(authority.adapter,id,remote,defaults,userId);
  else await authority.adapter.setProvisionPolicy(id,provisionPolicy(remote.Policy,entry.folders));
  await authority.adapter.setProvisionPassword(id,password);
  const started=new Date();
  const connection=await connectJellyfin(userId,{instanceId:authority.instance.id,username:entry.username,password},entry.defaults ? id : undefined,
    household ? async (tx,connection) => {
      const { sql } = await import('drizzle-orm');
      await tx.execute(sql`UPDATE provider_connections SET settings=settings||'{"importPlayback":false,"reconcileTracking":false}'::jsonb WHERE id=${connection.id}`);
    } : undefined);
  await db.begin(async tx=>{
   await tx`update user_onboarding o set connection_id=c.id,account_generation=c.account_generation,requested_at=${started}
     from provider_connections c where o.user_id=${userId} and o.completed_at is null and c.id=${connection.id} and c.user_id=o.user_id`;
   await tx`update onboarding_provisioning set state='complete',active_defaults=${entry.defaults ?? null}::jsonb,updated_at=now() where user_id=${userId}`;
   await tx`update invite_claims set setup_failed_at=null where user_id=${userId} and setup_failed_at is not null`;
  });
 }catch(cause){
  // Lost create responses cannot safely be attributed to Coast. Never adopt an existing account by name.
  const state=id?'configuring':cause instanceof AppError || cause instanceof ProviderHttpError&&cause.status>=400&&cause.status<500?'pending':'uncertain';
  await db`update onboarding_provisioning set state=${state},updated_at=now() where user_id=${userId}`;
  if(defaults&&!household)await recordProvisioningFailure(userId);
  throw new AppError(502,id?(household?'Jellyfin was created. Retry setup to complete the connection.':'Jellyfin was created but setup is incomplete. Retry with your Coast password.'):'Jellyfin creation did not complete. If its outcome is uncertain, an administrator must review the server.');
 }
}


async function recordProvisioningFailure(userId:string) {
  await getSql()`
    with failed as (
      update invite_claims set setup_failed_at=now()
      where user_id=${userId} and ready_at is null returning user_id
    )
    insert into account_audit(event,subject_id)
    select 'invite.provisioning-failed',user_id from failed`;
}

import * as v from 'valibot';
import { getSql } from '#lib/server/db/index.js';
import { jellyfinUserId, type InviteDefaults, type JellyfinSettings } from '#lib/auth/invites.js';
import { provisioningAccessWindows } from '#lib/auth/jellyfin-preset.js';
import { jellyfinItemKey } from './paging';
import type { JellyfinAdapter } from './adapter.server';
import { connectJellyfin, getJellyfin } from './connection.server';
import { AppError } from '#lib/server/security/errors.js';
import { decryptCredential, encryptCredential } from '#lib/server/security/credentials.js';
import { sql } from 'drizzle-orm';
import { checkLoginRate, randomToken } from '#lib/server/auth/index.js';
import { keepOwnJellyfin } from '#lib/server/auth/joining.server.js';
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
  previousConfiguration?: InviteDefaults['jellyfinConfiguration'], enforce=true) {
  const policy={...provisionPolicy(remote.Policy,defaults.folders,defaults.jellyfin,previous),IsDisabled:disabled};
  // Coast is the managed account's connection. Keep it in an explicit allowlist.
  if(!policy.EnableAllDevices)policy.EnabledDevices=[...new Set([...(defaults.jellyfin.EnabledDevices??[]),coastUserId])];
  const released=Object.fromEntries(Object.entries(jellyfinPreferenceDefaults)
    .filter(([key])=>previousConfiguration && Object.hasOwn(previousConfiguration,key) &&
      !Object.hasOwn(defaults.jellyfinConfiguration??{},key)));
  // How someone starts out is theirs to change after, so unless it is enforced only what is said anew is written.
  const said=Object.fromEntries(Object.entries(defaults.jellyfinConfiguration??{})
    .filter(([key,value])=>enforce || JSON.stringify(previousConfiguration?.[key as keyof typeof previousConfiguration])!==JSON.stringify(value)));
  const preferences={...released,...said};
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
 const [offer]=await getSql()`select p.state,p.remote_id,p.updated_at,i.name,claim.setup_failed_at,p.managed_password is not null as managed_reconnect from onboarding_provisioning p
  left join provider_connections c on c.id=p.connection_id left join provider_instances i on i.id=coalesce(p.authority_instance_id,c.instance_id)
  left join invite_claims claim on claim.user_id=p.user_id where p.user_id=${userId}`;
 return offer ? {state:String(offer.state),name:String(offer.name??'Jellyfin'),
  managedReconnect:!!offer.managed_reconnect,failed:!!offer.setup_failed_at,canRetry:offer.state!=='uncertain' && !!offer.remote_id && Date.now()-new Date(offer.updated_at).getTime()>120000} : null;
}
export async function provisionOnboarding(userId:string){
 checkLoginRate('provision:'+userId);
 return provisionMember(userId,false);
}

export async function provisionHouseholdJellyfin(userId:string) {
 return provisionMember(userId,true);
}

export async function reconnectAssignedJellyfin(userId:string, options:{instanceId?:string;libraryOnly?:boolean;password?:unknown}={}) {
  checkLoginRate('managed-reconnect:'+userId);
  const [account]=await getSql()`select p.xmin::text as revision,p.remote_id,p.managed_password,coalesce(member.username,u.username) as username,
      coalesce(p.authority_instance_id,authority.instance_id) as instance_id
    from onboarding_provisioning p join users u on u.id=p.user_id
    left join provider_connections authority on authority.id=p.connection_id and authority.account_generation=p.account_generation
    left join provider_connections member on member.user_id=u.id and member.instance_id=coalesce(p.authority_instance_id,authority.instance_id)
      and replace(lower(member.external_user_id),'-','')=replace(lower(p.remote_id),'-','')
    where p.user_id=${userId} and p.state='complete' and p.lifecycle in ('','active') and not u.disabled
      and coalesce(u.membership_expires_at>now(),true) and coast_managed_schedule_open(p.active_defaults)
      and (${!!options.libraryOnly}=false or u.access_defaults->>'libraryOnly'='true')`;
  if(!account?.remote_id || !account.instance_id || options.instanceId && options.instanceId!==account.instance_id)
    throw new AppError(403,'Your assigned Jellyfin account is unavailable.');
  if(!account.managed_password && !options.libraryOnly)throw new AppError(409,'Sign in with your Jellyfin password.');
  const password=account.managed_password ? await decryptCredential(account.managed_password)
    : v.parse(v.pipe(v.string(),v.maxLength(4096)),options.password);
  return connectJellyfin(userId,{instanceId:account.instance_id,username:account.username,password},account.remote_id,
    async (tx,connection)=>{
      const [current]=await tx.execute(sql`select 1 from onboarding_provisioning where user_id=${userId} and xmin::text=${account.revision}
        and coast_managed_schedule_open(active_defaults) for share`);
      if(!current)throw new AppError(409,'Your assigned Jellyfin access changed. Reopen settings and try again.');
      await tx.execute(sql`update user_onboarding set connection_id=${connection.id},account_generation=${connection.accountGeneration},requested_at=now()
        where user_id=${userId} and completed_at is null`);
    });
}

async function provisionMember(userId:string,household:boolean) {
 const db=getSql();
 const [entry]=await db`select p.xmin::text as revision,p.state,p.remote_id,p.updated_at,p.connection_id,p.authority_instance_id,p.account_generation,p.folders,
   c.user_id as admin_id,u.username,case when ${household} then p.active_defaults else i.defaults end as defaults
   from onboarding_provisioning p left join invite_claims claim on claim.user_id=p.user_id left join registration_invites i on i.id=claim.invite_id
   left join provider_connections c on c.id=p.connection_id join users u on u.id=p.user_id
   where p.user_id=${userId} and not u.disabled and coalesce(u.membership_expires_at>now(),true) and (case when ${household} then u.password_hash is null and exists(select 1 from home_profiles home where home.member_id=p.user_id)
   else exists(select 1 from user_onboarding o where o.user_id=p.user_id and o.completed_at is null) end)`;
 if(!entry)throw new AppError(403,'This invitation does not include Jellyfin provisioning.');
 if(entry.state==='uncertain' || entry.state==='creating' && !(entry.remote_id && Date.now()-new Date(entry.updated_at).getTime()>120000))
   throw new AppError(409,'The previous creation needs administrator review. Connect again after an administrator reviews this claim.');
 if(entry.state==='complete')throw new AppError(409,'Jellyfin is already provisioned.');
 const defaults=entry.defaults as InviteDefaults|null;
 const [lease]=await db`update onboarding_provisioning set state='creating',updated_at=now()
   where user_id=${userId} and xmin::text=${entry.revision} returning xmin::text as revision,managed_password`;
 if(!lease)throw new AppError(409,'Provisioning is already in progress.');
 const superseded=()=>new AppError(409,'Another setup attempt has taken over. Reload to see its result.');
 let revision=String(lease.revision),id=entry.remote_id as string|null;
 let createSent=false;
 try{
  const authority=await managedAccountAuthority(entry as Parameters<typeof managedAccountAuthority>[0]);
  if(!Array.isArray(entry.folders)||!entry.folders.length&&defaults?.jellyfin.EnableAllFolders!==true)
    throw new AppError(409,'This invitation has no permitted libraries.');
  await validatePresetLibraries(authority.adapter,entry.folders,defaults?.jellyfin??{});
  const password=lease.managed_password ? await decryptCredential(lease.managed_password) : 'Coast-'+randomToken()+'!a';
  const secret=lease.managed_password ?? await encryptCredential(password);
  if(!id){
   const [current]='generation' in authority
     ?await db`select 1 from provider_instances where id=${entry.authority_instance_id} and enabled and credentials is not null and settings->>'managementKeyGeneration'=${authority.generation}`
     :await db`select 1 from provider_connections c join users admin on admin.id=c.user_id
       where c.id=${entry.connection_id} and c.account_generation=${entry.account_generation} and c.status='connected' and not admin.disabled and admin.role='admin'`;
   if(!current)throw new AppError(409,'The Jellyfin management credential changed.');
   const [creating]=await db`update onboarding_provisioning set updated_at=now()
     where user_id=${userId} and xmin::text=${revision} returning xmin::text as revision`;
   if(!creating)throw superseded();
   revision=creating.revision;
   createSent=true;
   const created=await authority.adapter.createUser(entry.username,password);
   id=v.parse(jellyfinUserId,created.Id);
   const [pinned]=await db`update onboarding_provisioning set remote_id=${id},managed_password=${secret},updated_at=now()
     where user_id=${userId} and xmin::text=${revision} returning xmin::text as revision`;
   if(!pinned)throw superseded();
   revision=pinned.revision;
  }
  const remote=await authority.adapter.userForProvisioning(id);
  if(remote.Name.toLowerCase()!==entry.username.toLowerCase())throw new AppError(409,'Provisioned account identity changed. Administrator review is required.');
  if(remote.Policy.IsAdministrator!==false)throw new AppError(403,'Managed accounts must be non-administrators.');
  if(defaults)await applyJellyfinPreset(authority.adapter,id,remote,defaults,userId);
  else await authority.adapter.setProvisionPolicy(id,provisionPolicy(remote.Policy,entry.folders));
  if(entry.remote_id && !lease.managed_password){
   // Older and manually reviewed creations can have a known ID without a saved password.
   // Serialize their one-time reset so a stale attempt cannot install a different password.
   await db.begin(async tx=>{
    const [owner]=await tx`select 1 from onboarding_provisioning where user_id=${userId} and xmin::text=${revision} for update`;
    if(!owner)throw superseded();
    await authority.adapter.setProvisionPassword(id!,password);
    const [saved]=await tx`update onboarding_provisioning set managed_password=${secret},updated_at=now()
      where user_id=${userId} returning xmin::text as revision`;
    revision=saved.revision;
   });
  }
  const started=new Date();
  const connection=await connectJellyfin(userId,{instanceId:authority.instance.id,username:entry.username,password},id,
    async (tx,connection)=>{
      const [owner]=await tx.execute(sql`select 1 from onboarding_provisioning where user_id=${userId} and xmin::text=${revision} for share`);
      if(!owner)throw superseded();
      if(household)await tx.execute(sql`update provider_connections set settings=settings||'{"importPlayback":false,"reconcileTracking":false}'::jsonb where id=${connection.id}`);
    }, !household && !entry.remote_id ? {at:started,libraryOnly:defaults?.access.libraryOnly===true} : undefined);
  await db.begin(async tx=>{
   const [completed]=await tx`update onboarding_provisioning set state='complete',managed_password=${household ? null : secret},
     active_defaults=${entry.defaults ?? null}::jsonb,updated_at=now()
     where user_id=${userId} and xmin::text=${revision} returning user_id`;
   if(!completed)throw superseded();
   await tx`update user_onboarding o set connection_id=c.id,account_generation=c.account_generation,requested_at=${started}
     from provider_connections c where o.user_id=${userId} and o.completed_at is null and c.id=${connection.id} and c.user_id=o.user_id`;
   if(!household)await keepOwnJellyfin(tx,userId);
   await tx`update invite_claims set setup_failed_at=null where user_id=${userId} and setup_failed_at is not null`;
  });
 }catch(cause){
  // An unconfirmed create can be retried only after a definite rejection or administrator review.
  const uncertain=createSent && !(cause instanceof ProviderHttpError && cause.status>=400 && cause.status<500);
  const failed=await db.begin(async tx=>{
   const [result]=await tx`update onboarding_provisioning set state=case when remote_id is not null then 'configuring'
       when ${uncertain} then 'uncertain' else 'pending' end,updated_at=now()
     where user_id=${userId} and xmin::text=${revision} returning state`;
   if(result && defaults && !household)await tx`with failed as (
     update invite_claims set setup_failed_at=now() where user_id=${userId} and ready_at is null returning user_id
   ) insert into account_audit(event,subject_id) select 'invite.provisioning-failed',user_id from failed`;
   return result;
  });
  if(!failed)throw superseded();
  if(!createSent && !id)throw cause;
  throw new AppError(502,failed.state==='configuring'?'Jellyfin was created. Retry setup to complete the connection.':'Jellyfin creation did not complete. If its outcome is uncertain, an administrator must review the server.');
 }
}

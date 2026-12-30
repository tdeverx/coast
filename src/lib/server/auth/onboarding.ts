import { sql } from 'drizzle-orm';
import type { SQL } from 'bun';
import { jellyfinItemKey } from '#lib/providers/jellyfin/paging.js';
import * as v from 'valibot';
import { getSql } from '../db';
import { inviteCode } from '#lib/auth/invites.js';
import { firstPicture } from '#lib/auth/home-profile.js';
import { registrationFields } from '#lib/auth/registration.js';
import { getConfig } from '../config';
import { startTraktAuthorization, type TraktAuthorizationContext } from '#lib/providers/trakt/connection.server.js';
import { initialTraktSync, traktPreferences, traktSyncSchema } from '#lib/providers/trakt/access.js';
import { hashPassword, newSession, checkLoginRate, randomToken, type SessionUser, type Visitor } from './index';
import { mailReady } from '../mail/index.server';
import { answer } from './challenges.server';
import { keepPasskey, madeAnswer, verifyMade, type Made } from './passkeys.server';
import { takeAddress } from './security.server';
import { AppError } from '../security/errors';
import { classifyFailure, logDiagnostic } from '../diagnostics';
import { connectJellyfin } from '#lib/providers/jellyfin/connection.server.js';
import { libraryScanProgress } from '#lib/sync/jellyfin.server.js';
import { jellyfinImportStage, jellyfinScanProgressSchema } from '#lib/sync/jellyfin-progress.js';
import { enqueueAction } from '../queue';
import { joiningGroup, keepOwn } from './joining.server';
import { findRedeemableInvite, inviteHash, recordAccountEvent } from './invites.server';
import { lockFeaturePolicyInTransaction } from '#lib/server/features.js';
import { addInviterFriend } from '#lib/social/service.server.js';

const joiningSchema = v.pipe(v.object({
  ...registrationFields, password: v.optional(registrationFields.password), passwordConfirmation: v.optional(registrationFields.passwordConfirmation),
  code: v.optional(v.pipe(v.string(), v.trim()), ''), addInviter: v.optional(v.union([v.literal('on'), v.pipe(v.literal(true), v.transform(() => 'on' as const))])), passkey: v.optional(madeAnswer),
}), v.forward(v.check((data) => data.password === data.passwordConfirmation, 'Passwords must match.'), ['passwordConfirmation']));
/** An invite without a Jellyfin account says that this person needs none, whatever the server asks of everyone else. */
const withoutJellyfin = (required: string) => (required === 'trakt' ? 'trakt' : 'none');
const badInvite = 'This invite code has expired, was used, or is invalid.';

/**
 * Makes an account. It needs a password, a passkey, or an invite that went to an address: whoever has the link out of
 * that letter reads the address, so it is theirs, and codes by email let them in.
 */
export async function registerAccount(input: unknown, client: string, inviteOnly = false, visitor?: Visitor, url?: URL) {
  checkLoginRate(`register:${client}`);
  const data = v.parse(joiningSchema, input), { passkey } = data;
  if (passkey && !(url && visitor)) throw new AppError(400, 'A passkey can’t be used here.');
  const config = await getConfig();
  if ((inviteOnly || config.registrationMode === 'invite' || data.code) && !v.safeParse(inviteCode,data.code).success)
    throw new AppError(400,'Enter a valid invite code.');
  const tokenHash = data.code ? await inviteHash(data.code,client) : '';
  const db = getSql(), found = data.code ? await findRedeemableInvite(db,tokenHash) : undefined;
  if (data.code && !found) throw new AppError(400,badInvite);
  const mail = await mailReady();
  if (!data.password && !passkey && !(found?.byMail && mail)) throw new AppError(400, 'Choose a password.', 'password_needed');
  // Without a password nobody knows this one, and the account still counts as one that signs in by itself.
  const passwordHash = await hashPassword(data.password ?? randomToken());
  const make = async (sql: SQL, joined?: { userId: string; made: Made }) => {
    const current = await getConfig(sql);
    const invite = data.code ? await findRedeemableInvite(sql,tokenHash,true) : undefined;
    if ((data.code || inviteOnly || current.registrationMode === 'invite') && !invite) throw new AppError(400,badInvite);
    const {defaults,access,permissions,shares,group,own} = await joiningGroup(sql,invite);
    const featurePermissions = {...permissions,...shares&&{sharing:true}};
    const [row] = await sql`insert into users (id,username,password_hash,role,settings,access_defaults,group_id,membership_expires_at)
      values (${joined?.userId ?? crypto.randomUUID()},${data.username},${passwordHash},'user',${{...defaults?.preferences,...shares&&{allowPlaybackSharing:true},...Object.keys(featurePermissions).length&&{featurePermissions},profile:{displayName:data.displayName,avatar:firstPicture()}}}::jsonb,
      ${access}::jsonb,${group},now()+${defaults?.membershipDays ?? null}::integer*interval '1 day')
      returning id,username,email,role,settings,access_defaults`;
    await sql`insert into user_onboarding(user_id,required_provider)
      values(${row.id},${invite?.provision_generation ? 'jellyfin' : defaults?.account === 'coast' ? withoutJellyfin(current.registrationProvider) : current.registrationProvider})`;
    if (invite?.provision_generation) {
      if (!invite?.provision_connection_id&&!invite?.provision_instance_id) throw new AppError(409,'This invitation’s Jellyfin authority is unavailable.');
      await sql`insert into onboarding_provisioning(user_id,connection_id,authority_instance_id,account_generation,folders)
        values(${row.id},${invite.provision_connection_id},${invite.provision_instance_id},${invite.provision_generation},${invite.provision_folders}::jsonb)`;
    }
    if (invite) {
      await sql`update registration_invites set claim_count=claim_count+1,used_at=coalesce(used_at,now()),used_by=coalesce(used_by,${row.id})
        where id=${invite.id}`;
      await sql`insert into invite_claims(invite_id,user_id,username,add_inviter)
        values(${invite.id},${row.id},${data.username},${data.addInviter==='on' && !!invite.inviter})`;
      await keepOwn(sql,row.id,own,invite.created_by);
      await recordAccountEvent(sql,'invite.claimed',row.id,invite.id);
    }
    await sql`insert into account_security(user_id,has_password,password_changed_at) values(${row.id},${!!data.password},${data.password ? new Date() : null})`;
    if (joined) await keepPasskey(sql,row.id,joined.made,visitor!);
    if (invite?.byMail && invite.email) await takeAddress(sql,row.id,invite.email);
    const {access_defaults,...user}=row;
    return {...user,access:access_defaults,...invite?.byMail&&{email:invite.email}} as SessionUser;
  };
  let registered: SessionUser;
  try {
    let made: Made;
    registered = passkey
      ? await answer('passkey-join', passkey.token, async (open) => { made = await verifyMade(url!, open, passkey.response); return true; }, (open, sql) => make(sql, { userId: String(open.data.userId), made }))
      : await db.begin((sql) => make(sql));
  } catch (cause) {
    if ((cause as { errno?: string }).errno === '23505') throw new AppError(409,'That username is already in use.','username_taken');
    throw cause;
  }
  return newSession(registered, visitor, 'invite');
}

export async function onboardingPending(userId: string) {
  const [row] = await getSql()`SELECT user_id FROM user_onboarding WHERE user_id=${userId} AND completed_at IS NULL`;
  return !!row;
}
export async function onboardingServices(userId: string) {
  return getSql()<{id:string;name:string}[]>`select p.id,p.name from provider_instances p where p.provider='jellyfin' and p.enabled
    and p.server_identity is not null and p.settings->>'approved'='true'
    and not exists(select 1 from onboarding_provisioning job where job.user_id=${userId} and job.state<>'complete'
      and not (job.remote_id is null and job.state='pending' and exists(select 1 from invite_claims c join registration_invites i on i.id=c.invite_id where c.user_id=job.user_id and i.defaults->>'account'='choice')))
    and not exists(select 1 from invite_claims c join registration_invites i on i.id=c.invite_id
      where c.user_id=${userId} and i.provision_generation is not null and i.provision_instance_id is distinct from p.id and not exists(
        select 1 from provider_connections a where a.id=i.provision_connection_id and a.instance_id=p.id and a.account_generation=i.provision_generation))
    order by p.name`;
}
export async function linkOnboarding(userId: string, input: unknown) {
  if (!await onboardingPending(userId)) throw new AppError(409, 'Onboarding is already complete.');
  checkLoginRate(`onboarding:${userId}`);
  const data = v.parse(v.object({
    instanceId:v.optional(v.pipe(v.string(),v.uuid())), serverUrl:v.optional(v.pipe(v.string(),v.url(),v.maxLength(2048))),
    username:v.pipe(v.string(),v.trim(),v.minLength(1),v.maxLength(250)), password:v.pipe(v.string(),v.maxLength(4096)),
  }),input);
  let instanceId = data.instanceId;
  if (data.serverUrl) {
    if (!(await getConfig()).allowArbitraryServers) throw new AppError(403,'Server URL entry is disabled.');
    // Resolve locally before sending credentials. Only an approved instance can receive them.
    const [server] = await getSql()`select id from provider_instances where provider='jellyfin' and enabled
      and rtrim(base_url,'/')=${data.serverUrl.replace(/\/+$/, '')} and settings->>'approved'='true' limit 1`;
    instanceId = server?.id;
  }
  const instance = (await onboardingServices(userId)).find(entry => entry.id === instanceId);
  if (!instance) throw new AppError(403,'Choose an enabled, approved Jellyfin server.');
  const started = new Date();
  await connectJellyfin(userId,{instanceId:instance.id,username:data.username,password:data.password},undefined,async (tx,connection) => {
    // Claim the choice and bind this generation in the same transaction as the verified identity.
    const [job] = await tx.execute<{state:string;remote_id:string|null;kind:string|null}>(sql`select p.state,p.remote_id,i.defaults->>'account' as kind
      from onboarding_provisioning p left join invite_claims c on c.user_id=p.user_id left join registration_invites i on i.id=c.invite_id
      where p.user_id=${userId} for update of p`);
    if (job?.state === 'complete') {
      if (!job.remote_id || jellyfinItemKey(job.remote_id) !== jellyfinItemKey(connection.externalUserId ?? ''))
        throw new AppError(409,'Connect the assigned Jellyfin account.');
    } else if (job) {
      if (job.kind !== 'choice' || job.remote_id || job.state !== 'pending') throw new AppError(409,'Finish the existing Jellyfin setup first.');
      await tx.execute(sql`delete from onboarding_provisioning where user_id=${userId}`);
    }
    const linked = await tx.execute(sql`update user_onboarding set connection_id=${connection.id},account_generation=${connection.accountGeneration},requested_at=${started.toISOString()}::timestamptz
      where user_id=${userId} and completed_at is null returning user_id`);
    if (!linked.length) throw new AppError(409,'Onboarding is already complete.');
  });
}
export async function retryOnboarding(userId: string) {
  if (!await onboardingPending(userId)) return;
  // Existing queue serialization/deduplication and service cooldowns still apply.
  await getSql().begin(async sql => {
    await sql`SELECT pg_advisory_xact_lock(hashtextextended('provider-maintenance',0))`;
    const [o] = await sql`SELECT o.connection_id,c.instance_id FROM user_onboarding o JOIN provider_connections c ON c.id=o.connection_id
      WHERE o.user_id=${userId} AND o.account_generation=c.account_generation AND c.status='connected' AND o.completed_at IS NULL`;
    if (!o) throw new AppError(409, 'Reconnect Jellyfin before retrying the import.');
    const [busy] = await sql`SELECT a.id FROM outbox_actions a JOIN provider_connections c ON c.id=a.connection_id WHERE a.connection_id=${o.connection_id} AND a.user_id=${userId} AND a.kind='jellyfin.bootstrap' AND a.state IN ('pending','running') LIMIT 1`;
    if (busy) throw new AppError(409,'Your Jellyfin import is already queued or running. Retry when it finishes.');
    await sql`UPDATE outbox_actions SET state='pending',next_attempt_at=NOW(),updated_at=NOW() WHERE id=(SELECT id FROM outbox_actions WHERE user_id=${userId} AND connection_id=${o.connection_id} AND kind='jellyfin.bootstrap' AND state='failed' AND account_generation=(SELECT account_generation FROM provider_connections WHERE id=${o.connection_id}) ORDER BY created_at DESC LIMIT 1)`;
  });
  const [o] = await getSql()`SELECT connection_id FROM user_onboarding WHERE user_id=${userId}`;
  if (o?.connection_id) await enqueueAction({userId,connectionId:o.connection_id,kind:'jellyfin.bootstrap',payload:{},compactionKey:'jellyfin.bootstrap'});
}

export async function onboardingTraktServices() {
 if(!(await getConfig()).enableTrakt)return [];
 return getSql()<{id:string;name:string}[]>`select id,name from provider_instances where provider='trakt' and enabled and credentials is not null order by name`;
}
async function pendingOnboarding(userId:string) {
 const [row]=await getSql()`select * from user_onboarding where user_id=${userId} and completed_at is null`;
 if(!row)throw new AppError(409,'Onboarding is already complete.');
 return row;
}
export async function startOnboardingTrakt(userId:string,input:unknown,context:Omit<TraktAuthorizationContext,'returnTo'>) {
 const onboarding=await pendingOnboarding(userId);
 const {instanceId,traktSync}=v.parse(v.object({instanceId:v.pipe(v.string(),v.uuid()),traktSync:v.optional(traktSyncSchema,initialTraktSync)}),input);
 if(!(await onboardingTraktServices()).some((entry:{id:string})=>entry.id===instanceId))throw new AppError(403,'Trakt is unavailable.');
 checkLoginRate(`onboarding-trakt:${userId}`);
 if(onboarding.trakt_connection_id){
  const [failed]=await getSql()`select c.id from provider_connections c where c.id=${onboarding.trakt_connection_id}
    and c.user_id=${userId} and c.instance_id=${instanceId} and c.account_generation=${onboarding.trakt_account_generation}
    and exists(select 1 from outbox_actions a where a.connection_id=c.id and a.account_generation=c.account_generation
      and a.user_id=${userId} and a.state='failed' and a.payload->'_jobFailure'->>'code'='provider.authentication')`;
  if(failed)await (await import('#lib/application/provider-sources.server.js')).disconnectProvider(userId,failed.id);
 }
 return startTraktAuthorization(userId,instanceId,{...context,returnTo:'/onboarding'},traktSync);
}
function requiredConnection(required:string,jellyfin:boolean,trakt:boolean) {
 return required==='none'||required==='jellyfin'&&jellyfin||required==='trakt'&&trakt||required==='either'&&(jellyfin||trakt);
}
async function onboardingRow(userId:string) {
 const [row]=await getSql()`select o.*,c.status as connection_status,c.account_generation as current_generation,
 t.status as trakt_status,t.account_generation as current_trakt_generation,
 coast_trakt_sync_allowed(t.settings,'import','tracking') as trakt_tracking,
 coast_trakt_sync_allowed(t.settings,'import','lists') as trakt_lists,
 coalesce(u.access_defaults->>'libraryOnly'='true',false) as library_only,
 exists(select 1 from sync_checkpoints created where created.connection_id=o.connection_id
   and created.kind='jellyfin-created' and created.cursor=o.account_generation::text
   and created.completed_at=o.requested_at) as new_jellyfin,
 claim.id is not null as invited, case when i.defaults is not null then claim.id end as claim_id from user_onboarding o
 join users u on u.id=o.user_id
 left join invite_claims claim on claim.user_id=o.user_id left join registration_invites i on i.id=claim.invite_id
 left join provider_connections c on c.id=o.connection_id and c.user_id=o.user_id
 left join provider_connections t on t.id=o.trakt_connection_id and t.user_id=o.user_id where o.user_id=${userId}`;
 return row;
}
export async function onboardingConnections(userId:string) {
 const [row] = await getSql()`select o.connection_id, o.trakt_connection_id, t.settings, t.account_generation,
    exists(select 1 from sync_checkpoints created where created.connection_id=c.id and created.kind='jellyfin-created' and created.cursor=c.account_generation::text) as jellyfin_made,
    nullif(trim(c.username),'') as jellyfin_name, t.username as trakt_name, i.defaults->>'account' as invite_account
    from user_onboarding o left join provider_connections c on c.id=o.connection_id and c.user_id=o.user_id
    left join provider_connections t on t.id=o.trakt_connection_id and t.user_id=o.user_id
    left join invite_claims claim on claim.user_id=o.user_id left join registration_invites i on i.id=claim.invite_id
    where o.user_id=${userId}`;
 return {jellyfinId:row?.connection_id as string|null, traktId:row?.trakt_connection_id as string|null,
   traktGeneration:row?.account_generation as string|null, sync:row?.settings ? traktPreferences(row.settings) : initialTraktSync(),
   jellyfinName:String(row?.jellyfin_name??''), jellyfinMade:row?.jellyfin_made===true, traktName:String(row?.trakt_name??''), inviteAccount:String(row?.invite_account??'coast')};
}
export async function beginOnboardingImports(userId:string) {
 const row=await onboardingRow(userId);
 if(!row||row.completed_at)throw new AppError(409,'Onboarding is already complete.');
 const jf=row.connection_status==='connected'&&row.current_generation===row.account_generation;
 const trakt=row.trakt_status==='connected'&&row.current_trakt_generation===row.trakt_account_generation;
 if(!requiredConnection(row.required_provider,jf,trakt))throw new AppError(400,'Connect the required service before continuing.');
 if(row.account_generation&&!jf||row.trakt_account_generation&&!trakt)throw new AppError(409,'Reconnect your selected services before continuing.');
 await getSql()`update user_onboarding set imports_started_at=coalesce(imports_started_at,now()) where user_id=${userId} and completed_at is null`;
 return onboardingStatus(userId);
}
function selectedTraktImports(row: {trakt_tracking?: boolean; trakt_lists?: boolean; import_jobs?: Record<string,string>}) {
 // An independently queued list import still owns its own completion fence.
 if (row.trakt_tracking && !row.import_jobs?.['trakt.lists-import']) return ['trakt.import'];
 return [...(row.trakt_tracking ? ['trakt.import'] : []), ...(row.trakt_lists ? ['trakt.lists-import'] : [])];
}
async function ensureTraktImports(userId:string,row:any) {
 const db=getSql();
 for(const kind of selectedTraktImports(row)) {
  if(row.import_jobs?.[kind])continue;
  const id=await enqueueAction({userId,connectionId:row.trakt_connection_id,kind,payload:{initialImport:true,includeLists:kind==='trakt.import' && row.trakt_lists===true},compactionKey:kind,purpose:'bootstrap'});
  // An integration-wide existing task may belong to another user. Never use its
  // outcome, or an ordinary import with unselected categories, as our evidence.
  const [job]=await db`select id,state,payload from outbox_actions where id=${id} and user_id=${userId} and connection_id=${row.trakt_connection_id} and account_generation=${row.trakt_account_generation}`;
  if(job?.payload?.initialImport===true)await db`update user_onboarding set import_jobs=import_jobs||${{[kind]:id}}::jsonb where user_id=${userId} and trakt_account_generation=${row.trakt_account_generation} and completed_at is null`;
 }
}
type OnboardingImport={kind:string;label:string;state:string;processed:number;total:number|null;error:string|null;stage:string};
type OnboardingStatus={invited:boolean;complete:boolean;phase:'complete'|'connections'|'importing';progress:Awaited<ReturnType<typeof libraryScanProgress>>|null;imports:OnboardingImport[];reconnect:boolean;linked:boolean;traktLinked:boolean;requiredProvider:string};
export async function onboardingStatus(userId:string):Promise<OnboardingStatus> {
 let row=await onboardingRow(userId);
 if(!row||row.completed_at)return {invited:!!row?.invited,complete:true,phase:'complete' as const,progress:null,imports:[],reconnect:false,linked:false,traktLinked:false,requiredProvider:'none'};
 const jf=row.connection_status==='connected'&&row.current_generation===row.account_generation;
 const trakt=row.trakt_status==='connected'&&row.current_trakt_generation===row.trakt_account_generation;
 let jfAuthFailed=false,traktAuthFailed=false;
 let reconnect=!!row.account_generation&&!jf || !!row.trakt_account_generation&&!trakt;
 const imports:OnboardingImport[]=[];
 let ready=true,progress=null;
 if(row.imports_started_at){
  if(row.account_generation){
   let done=jf&&await jellyfinReady(row);
   if(!done&&jf){
    const since=new Date(row.requested_at);
    progress=await libraryScanProgress(userId,row.connection_id,since,true);
    if(progress?.state==='succeeded')done=await jellyfinReady(row);
    if(!done&&!row.claim_id&&(!progress||progress.state==='cancelled'||progress.state==='succeeded')){
     await enqueueAction({userId,connectionId:row.connection_id,kind:'jellyfin.bootstrap',payload:{},compactionKey:'jellyfin.bootstrap'});
     progress=await libraryScanProgress(userId,row.connection_id,since,true);
    }
   }
   jfAuthFailed=!!progress?.authenticationFailed;reconnect||=jfAuthFailed;
   const jfReconnect=!jf||jfAuthFailed;
   imports.push({kind:'jellyfin.bootstrap',label:'Jellyfin',state:done?'succeeded':jfReconnect?'failed':progress?.state??'pending',processed:progress?.stageProcessed??0,total:progress?.stageTotal??null,stage:done?'Complete':jellyfinImportStage(progress?.phase??'scanning'),error:jfReconnect?'Reconnect Jellyfin to continue.':progress?.error??null});ready&&=done;
  }
  if(row.trakt_account_generation && selectedTraktImports(row).length){
   if(trakt)await ensureTraktImports(userId,row);
   const refreshed=await onboardingRow(userId);
   if(refreshed.account_generation!==row.account_generation||refreshed.trakt_account_generation!==row.trakt_account_generation||refreshed.trakt_tracking!==row.trakt_tracking||refreshed.trakt_lists!==row.trakt_lists||new Date(refreshed.requested_at).getTime()!==new Date(row.requested_at).getTime())return onboardingStatus(userId);
   row.import_jobs=refreshed.import_jobs;
   for(const kind of selectedTraktImports(row)){
    const id=row.import_jobs?.[kind];
    const [job]=id?await getSql()`select state,last_error,payload from outbox_actions where id=${id} and user_id=${userId} and connection_id=${row.trakt_connection_id} and account_generation=${row.trakt_account_generation}`:[];
    traktAuthFailed||=job?.payload?._jobFailure?.code==='provider.authentication';reconnect||=traktAuthFailed;
    const done=trakt&&job?.state==='succeeded';ready&&=done;
    imports.push({kind,label:kind==='trakt.import'?'Trakt tracking':'Trakt lists',state:trakt?job?.state??'pending':'failed',processed:0,total:null,stage:kind==='trakt.import'?(row.trakt_lists?'Importing tracking and lists':'Importing history, progress and favourites'):'Importing saved titles and lists',error:!trakt||job?.payload?._jobFailure?.code==='provider.authentication'?'Reconnect Trakt to continue.':job?.last_error??null});
   }
  }
  if(ready&&requiredConnection(row.required_provider,jf,trakt)){
   const outcome=await getSql().begin(async db=>{
     const [inviter]=await db`select i.created_by from invite_claims c join registration_invites i on i.id=c.invite_id
       where c.user_id=${userId} and c.add_inviter and c.ready_at is null`;
     if(inviter?.created_by)for(const id of [userId,String(inviter.created_by)].sort())await lockFeaturePolicyInTransaction(db,id);
     const completed=await db`update user_onboarding set completed_at=now() where user_id=${userId} and completed_at is null and date_trunc('milliseconds',requested_at)=${row.requested_at} and account_generation is not distinct from ${row.account_generation}::uuid and trakt_account_generation is not distinct from ${row.trakt_account_generation}::uuid and (account_generation is null or exists(select 1 from provider_connections c where c.id=user_onboarding.connection_id and c.account_generation=user_onboarding.account_generation and c.status='connected')) and (trakt_account_generation is null or exists(select 1 from provider_connections c where c.id=user_onboarding.trakt_connection_id and c.account_generation=user_onboarding.trakt_account_generation and c.status='connected')) returning user_id`;
     if(!completed.length)return false;
     const [claim]=await db`update invite_claims set ready_at=now() where user_id=${userId} and ready_at is null returning add_inviter,invite_id`;
     if(claim){
       await recordAccountEvent(db,'invite.ready',userId,claim.invite_id);
       if(inviter?.created_by)await addInviterFriend(db,userId,inviter.created_by);
     }
     return true;
   });
   if(outcome){
    // Nobody waits for it, and the next change to their group brings it too.
    if(row.claim_id)void import('./people.server').then(({catchUp})=>catchUp(userId)).catch(cause=>{void logDiagnostic('warn','job.failed',{stage:'joining-group',failure:classifyFailure(cause)});});
    return onboardingStatus(userId);
   }
  }
 }
 return {invited:!!row.invited,complete:false,phase:row.imports_started_at?'importing' as const:'connections' as const,progress,imports,reconnect,linked:jf&&!jfAuthFailed,traktLinked:trakt&&!traktAuthFailed,requiredProvider:row.required_provider};
}
async function jellyfinReady(row:Awaited<ReturnType<typeof onboardingRow>>) {
 const [completion]=await getSql()`select
   (select state from outbox_actions where user_id=${row.user_id} and connection_id=${row.connection_id}
     and account_generation=${row.account_generation} and kind='jellyfin.bootstrap' and created_at>=${row.requested_at}
     order by created_at desc,id desc limit 1) as state,
   exists(select 1 from sync_checkpoints where connection_id=${row.connection_id}
     and kind=${'initial:jellyfin.bootstrap:'+row.account_generation} and completed_at>=${row.requested_at}) as completed`;
 if(completion.state?completion.state!=='succeeded':!completion.completed)return false;
 if(row.new_jellyfin && !row.library_only)return true;
 const [checkpoint]=row.claim_id || row.library_only
   ? await getSql()`select completed_at from sync_checkpoints where connection_id=${row.connection_id}
     and kind='jellyfin-seed' and cursor=${row.account_generation} and completed_at is not null`
   : await getSql()`select completed_at from sync_checkpoints where connection_id=${row.connection_id}
     and kind='jellyfin-personal' and completed_at>=${row.requested_at} and scan_id is null`;
 return !!checkpoint;
}

export async function retryInitialImports(userId:string, kindFilter?:string) {
 const row=await onboardingRow(userId);
 if(!row||row.completed_at)throw new AppError(409,'Onboarding is already complete.');
 for(const kind of selectedTraktImports(row)){
 if(kindFilter && kind !== kindFilter)continue;
 const id = row.import_jobs?.[kind];
 if (id) await getSql()`update outbox_actions set state='pending',next_attempt_at=now(),last_error=null,updated_at=now() where id=${id} and user_id=${userId} and connection_id=${row.trakt_connection_id} and account_generation=${row.trakt_account_generation} and state in ('failed','cancelled')`;
 }
 if((!kindFilter || kindFilter==='jellyfin.bootstrap')&&row.connection_id&&!await jellyfinReady(row))await retryOnboarding(userId);
 return onboardingStatus(userId);
}

// Only a member explicitly viewing their initial imports reads these three task slots.
async function backgroundImportRows(db:ReturnType<typeof getSql>,userId:string) {
  return db<{id:string|null;kind:string;state:string;progress:unknown;startedAt:Date|null;canRetry:boolean}[]>`
    select j.id,j.kind,case when j.auth_failed then 'reconnect' else j.state end as state,
      j.progress,j."startedAt",j."canRetry" and not coalesce(j.auth_failed,false) as "canRetry"
    from user_onboarding o cross join lateral (
      select bootstrap.id,'jellyfin.bootstrap' as kind,case when c.status='connected' then coalesce(bootstrap.state,
        case when exists(select 1 from sync_checkpoints where connection_id=c.id and kind='initial:jellyfin.bootstrap:'||c.account_generation::text
          and completed_at>=o.requested_at) then 'succeeded' else 'pending' end) else 'reconnect' end as state,
        c.settings->'initialSync' as progress,bootstrap.created_at as "startedAt",
        c.status='connected' and bootstrap.state in ('failed','cancelled') as "canRetry",
        bootstrap.state='failed' and bootstrap.failure_code='provider.authentication' as auth_failed
      from provider_connections c left join lateral (
        select q.id,q.state,q.created_at,q.payload#>>'{_jobFailure,code}' as failure_code from outbox_actions q where q.user_id=o.user_id and q.connection_id=c.id
          and q.account_generation=o.account_generation and q.kind='jellyfin.bootstrap' and q.created_at>=o.requested_at
        order by q.created_at desc,q.id desc limit 1
      ) bootstrap on true
      where c.id=o.connection_id and c.user_id=o.user_id and c.account_generation=o.account_generation
      union all
      select job.id,requested.kind,case when c.status='connected' then coalesce(job.state,'pending') else 'reconnect' end,
        null::jsonb,null::timestamptz,c.status='connected' and job.state in ('failed','cancelled'),
        job.state='failed' and job.payload#>>'{_jobFailure,code}'='provider.authentication'
      from (values ('trakt.import'),('trakt.lists-import')) requested(kind)
      join provider_connections c on c.id=o.trakt_connection_id and c.user_id=o.user_id and c.account_generation=o.trakt_account_generation
      left join outbox_actions job on job.id=(o.import_jobs->>requested.kind)::uuid and job.account_generation=c.account_generation
        and job.user_id=o.user_id and job.connection_id=c.id and job.kind=requested.kind
      where o.import_jobs ? requested.kind and coast_trakt_sync_allowed(c.settings,'import',case when requested.kind='trakt.import' then 'tracking' else 'lists' end)
    ) j where o.user_id=${userId} and o.completed_at is not null`;
}

export async function backgroundOnboardingImports(userId:string) {
  const rows=await backgroundImportRows(getSql(),userId);
  return rows.map(row=>{
    const label=row.kind==='jellyfin.bootstrap'?'Jellyfin':row.kind==='trakt.import'?'Trakt tracking':'Trakt lists';
    const parsed=v.safeParse(jellyfinScanProgressSchema,row.progress);
    const current=parsed.success&&row.startedAt&&new Date(parsed.output.startedAt)>=row.startedAt?parsed.output:null;
    return {kind:row.kind,label,state:row.state,canRetry:row.canRetry===true,
      stage:current ? jellyfinImportStage(current.phase) : 'Importing',
      processed:current?.stageProcessed??current?.processed??0,total:current?.stageTotal===undefined?current?.total??null:current.stageTotal,error:null};
  });
}

export async function retryBackgroundOnboardingImports(userId:string, kindFilter?:string) {
  await getSql().begin(async db=>{
    await db`select pg_advisory_xact_lock(hashtextextended('provider-maintenance',0))`;
    const jobs=(await backgroundImportRows(db,userId)).flatMap(row=>row.canRetry&&row.id&&(!kindFilter||row.kind===kindFilter)?[row.id]:[]);
    if(!jobs.length)return;
    await db`update outbox_actions q set state='pending',next_attempt_at=now(),last_error=null,updated_at=now()
      from provider_connections c where q.id=any(${db.array(jobs,'UUID')}::uuid[]) and q.user_id=${userId}
      and q.connection_id=c.id and q.account_generation=c.account_generation and c.status='connected'
      and q.state in ('failed','cancelled') and not exists (
        select 1 from outbox_actions active where active.user_id=q.user_id and active.connection_id=q.connection_id
          and active.account_generation=q.account_generation and active.kind=q.kind and active.state in ('pending','running')
      )`;
  });
}

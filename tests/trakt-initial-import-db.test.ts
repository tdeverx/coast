import {expect,spyOn,test} from 'bun:test';
import {eq} from 'drizzle-orm';
import {getDb,getSql} from '../src/lib/server/db';
import {providerConnections} from '../src/lib/server/db/schema';
import {enqueueInitialTraktImports} from '../src/lib/providers/trakt/access.server';
import {initialTraktSync} from '../src/lib/providers/trakt/access';
import {enqueueAction,registerActionHandler,runQueueOnce} from '../src/lib/server/queue';
import {beginOnboardingImports,onboardingStatus} from '../src/lib/server/auth/onboarding';
import {registerProviderActions} from '../src/lib/providers/actions.server';
import * as jellyfinSync from '../src/lib/sync/jellyfin.server';

const run=process.env.COAST_DB_TEST==='1'?test:test.skip;
async function fixture(body:(f:{user:string;instance:string;connection:string;generation:string})=>Promise<void>){
 const db=getSql(),user=crypto.randomUUID(),instance=crypto.randomUUID();
 await db`insert into users(id,username) values(${user},${'initial-'+user})`;
 await db`insert into provider_instances(id,provider,name,base_url,settings) values(${instance},'trakt','Initial import fixture','https://api.trakt.tv','{"trackingEnabled":false,"listsEnabled":false}'::jsonb)`;
 const sync=initialTraktSync();sync.import.lists=true;
 const [c]=await db`insert into provider_connections(user_id,instance_id,external_user_id,credentials,settings) values(${user},${instance},'fixture','opaque-fixture-token',${{traktSync:sync}}::jsonb) returning id,account_generation`;
 try{await body({user,instance,connection:c.id,generation:c.account_generation});}
 finally{await db`delete from users where id=${user}`;await db`delete from provider_instances where id=${instance}`;}
}
async function initial(connection:string){
 return getDb().transaction(async tx=>{
  const [c]=await tx.select().from(providerConnections).where(eq(providerConnections.id,connection));
  return enqueueInitialTraktImports(tx,c);
 });
}
run('initial Trakt imports run once with recurring jobs disabled and wait for retries and all selected jobs',async()=>fixture(async f=>{
 const db=getSql(),jobs=await initial(f.connection);
 expect(Object.keys(jobs)).toEqual(['trakt.import','trakt.lists-import']);
 expect(await initial(f.connection)).toEqual(jobs);
 expect(await db`select id from outbox_actions where connection_id=${f.connection}`).toHaveLength(2);
 let deferred=true;registerActionHandler('trakt.import',async()=>({checked:3,deferred:deferred?1:0}));
 registerActionHandler('trakt.lists-import',async()=>({checked:1,review:1,reviewExamples:['Unmatched title requires review']}));
 const completion=async()=>(await db`select settings#>>'{initialTraktImport,completedAt}' as done from provider_connections where id=${f.connection}`)[0].done;
 await db`insert into user_onboarding(user_id,required_provider,trakt_connection_id,trakt_account_generation,import_jobs) values(${f.user},'trakt',${f.connection},${f.generation},${jobs}::jsonb)`;
 expect((await beginOnboardingImports(f.user)).complete).toBe(false);
 expect(await runQueueOnce()).toBe(true);
 const [retry]=await db`select state,payload from outbox_actions where id=${jobs['trakt.import']}`;
 expect(retry.state).toBe('pending');expect(retry.payload._jobFailure).toMatchObject({code:'sync.initial-incomplete',retryable:true});
 expect(await completion()).toBeNull();expect((await onboardingStatus(f.user)).complete).toBe(false);
 expect(await db`select kind from sync_checkpoints where connection_id=${f.connection} and kind like 'initial:%'`).toHaveLength(0);
 deferred=false;await db`update outbox_actions set next_attempt_at=now() where id=${jobs['trakt.import']}`;
 expect(await runQueueOnce()).toBe(true);expect(await completion()).toBeNull();
 expect((await onboardingStatus(f.user)).complete).toBe(false);
 expect(await runQueueOnce()).toBe(true);expect(await completion()).not.toBeNull();
 expect((await onboardingStatus(f.user)).complete).toBe(true);
 const [list]=await db`select state,payload from outbox_actions where id=${jobs['trakt.lists-import']}`;
 expect(list.state).toBe('succeeded');expect(list.payload._jobOutcome.review).toBe(1);
 expect((await db`select settings from provider_instances where id=${f.instance}`)[0].settings).toEqual({trackingEnabled:false,listsEnabled:false});
 expect(await db`select kind from sync_checkpoints where connection_id=${f.connection} and kind like 'initial:%'`).toHaveLength(2);
}));
run('initial Trakt imports respect feature permissions, generation ownership, and explicit relink retries',async()=>fixture(async f=>{
 const db=getSql();
 await db`update users set access_defaults='{"screen":false}'::jsonb where id=${f.user}`;
 await expect(initial(f.connection)).rejects.toThrow('disabled');
 expect(await db`select id from outbox_actions where connection_id=${f.connection}`).toHaveLength(0);
 await db`update users set access_defaults='{}'::jsonb where id=${f.user}`;
 const [stale]=await getDb().select().from(providerConnections).where(eq(providerConnections.id,f.connection));
 await db`update provider_connections set account_generation=gen_random_uuid() where id=${f.connection}`;
 await expect(getDb().transaction(tx=>enqueueInitialTraktImports(tx,stale))).rejects.toThrow('account changed');
 const jobs=await initial(f.connection);
 await db`update outbox_actions set state='failed',last_error='fixture failure',payload=payload||'{"_jobFailure":{"code":"fixture"}}'::jsonb where id=${jobs['trakt.import']}`;
 expect(await initial(f.connection)).toEqual(jobs);
 const [revived]=await db`select state,last_error,payload from outbox_actions where id=${jobs['trakt.import']}`;
 expect(revived.state).toBe('pending');expect(revived.last_error).toBeNull();expect(revived.payload._jobFailure).toBeUndefined();
}));
run('Jellyfin bootstrap also retains deferred initial work until a successful retry',async()=>fixture(async f=>{
 const db=getSql();await db`update provider_instances set provider='jellyfin' where id=${f.instance}`;
 let deferred=true;registerProviderActions({maintenance:false});
 const bootstrap=spyOn(jellyfinSync,'bootstrapJellyfinUser').mockImplementation(async()=>({checked:2,count:0,full:false,deferred:deferred?1:0}));
 try{
 const id=await enqueueAction({userId:f.user,connectionId:f.connection,kind:'jellyfin.bootstrap',payload:{}});
 expect(await runQueueOnce()).toBe(true);
 expect((await db`select state,payload from outbox_actions where id=${id}`)[0]).toMatchObject({state:'pending',payload:{_jobFailure:{code:'sync.initial-incomplete'}}});
 expect(await db`select kind from sync_checkpoints where connection_id=${f.connection} and kind like 'initial:%'`).toHaveLength(0);
 deferred=false;await db`update outbox_actions set next_attempt_at=now() where id=${id}`;
 expect(await runQueueOnce()).toBe(true);
 expect((await db`select state from outbox_actions where id=${id}`)[0].state).toBe('succeeded');
 expect(await db`select kind from sync_checkpoints where connection_id=${f.connection} and kind=${'initial:jellyfin.bootstrap:'+f.generation}`).toHaveLength(1);
 }finally{bootstrap.mockRestore();}
}));
run('Trakt reauth migration preserves watch history, provider links, identities and outbound intent, idempotently',async()=>fixture(async f=>{
 const db=getSql(),work=crypto.randomUUID(),account=crypto.randomUUID(),watch=crypto.randomUUID(),otherInstance=crypto.randomUUID();
 try{
  await db`insert into works(id,category,kind) values(${work},'screen','movie')`;
  await db`insert into sync_accounts(id,user_id,instance_id,provider,server_identity,external_user_id) values(${account},${f.user},${f.instance},'trakt','trakt','fixture')`;
  await db`update provider_connections set sync_account_id=${account} where id=${f.connection}`;
  await db`insert into tracking_events(id,user_id,media_id,action,source,source_event_id) values(${watch},${f.user},${work},'watch','trakt','fixture-watch')`;
  await db`insert into watch_provider_links(account_id,media_id,reference,watch_id) values(${account},${work},'12345',${watch})`;
  await db`insert into user_identities(instance_id,external_user_id,user_id) values(${f.instance},'fixture',${f.user})`;
  await db`insert into social_live_state(connection_id,account_generation,work_id,remote_id,expires_at) values(${f.connection},${f.generation},${work},'fixture',now()+interval '5 minutes')`;
  await db`insert into provider_instances(id,provider,name,base_url) values(${otherInstance},'jellyfin','Unaffected fixture','https://fixture.invalid')`;
  const [other]=await db`insert into provider_connections(user_id,instance_id,external_user_id,credentials) values(${f.user},${otherInstance},'fixture','opaque-jellyfin') returning id`;
  const [read]=await db`insert into outbox_actions(user_id,connection_id,kind,payload,state) values(${f.user},${f.connection},'trakt.import','{}'::jsonb,'running') returning id`;
  const [write]=await db`insert into outbox_actions(user_id,connection_id,kind,payload) values(${f.user},${f.connection},'trakt.export',${{category:'history',eventId:watch}}::jsonb) returning id`;
  const snapshot=async()=>({
   history:await db`select * from tracking_events where id=${watch}`,links:await db`select * from watch_provider_links where account_id=${account}`,
   identities:await db`select * from user_identities where user_id=${f.user}`,accounts:await db`select * from sync_accounts where id=${account}`,
   write:await db`select * from outbox_actions where id=${write.id}`,other:await db`select * from provider_connections where id=${other.id}`,
  });
  const before=await snapshot(),statements=(await Bun.file('drizzle/0113_trakt_pkce_reauth.sql').text()).split('--> statement-breakpoint');
  for(const statement of statements)await db.unsafe(statement);
  expect(await snapshot()).toEqual(before);
  const [connection]=await db`select credentials,status,account_generation,sync_account_id,settings,xmin::text as version from provider_connections where id=${f.connection}`;
  expect(connection).toMatchObject({credentials:null,status:'disconnected',account_generation:f.generation,sync_account_id:account});
  expect((await db`select state from outbox_actions where id=${read.id}`)[0].state).toBe('cancelled');
  expect((await db`select work_id,remote_id,expires_at from social_live_state where connection_id=${f.connection}`)[0]).toEqual({work_id:null,remote_id:null,expires_at:null});
  for(const statement of statements)await db.unsafe(statement);
  expect((await db`select xmin::text as version from provider_connections where id=${f.connection}`)[0].version).toBe(connection.version);
  expect(await snapshot()).toEqual(before);
 }finally{await db`delete from provider_instances where id=${otherInstance}`;await db`delete from works where id=${work}`;}
}));

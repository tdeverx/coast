import {expect,spyOn,test} from 'bun:test';
import {eq} from 'drizzle-orm';
import {getDb,getSql} from '../src/lib/server/db';
import {outboxActions,providerConnections} from '../src/lib/server/db/schema';
import {cancelDisabledTraktJobs,enqueueInitialTraktImports} from '../src/lib/providers/trakt/access.server';
import {connectionFor} from '../src/lib/providers/connections.server';
import * as traktConnection from '../src/lib/providers/trakt/connection.server';
import {TraktAdapter} from '../src/lib/providers/trakt/adapter.server';
import {ingestMetadata} from '../src/lib/catalogue/service.server';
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
run('ready Trakt history and playback precede an older list import, without blocking lists during backoff',async()=>fixture(async f=>{
 const db=getSql(),jobs=await initial(f.connection);
 const {queueSelectionSql}=await import('../src/lib/server/queue');
 jobs['trakt.lists-import']=await enqueueAction({userId:f.user,connectionId:f.connection,kind:'trakt.lists-import',payload:{},purpose:'manual'});
 const next=async()=>(await db.unsafe(queueSelectionSql()))[0]?.id;
 await db`update outbox_actions set next_attempt_at=now()-interval '20 seconds' where id=${jobs['trakt.lists-import']}`;
 expect(await next()).toBe(jobs['trakt.import']);
 await db`update outbox_actions set next_attempt_at=now()+interval '1 minute' where id=${jobs['trakt.import']}`;
 expect(await next()).toBe(jobs['trakt.lists-import']);
 await db`update outbox_actions set next_attempt_at=now(),payload=payload||'{"_checkpoint":{"categories":["history","progress"]}}'::jsonb where id=${jobs['trakt.import']}`;
 expect(await next()).toBe(jobs['trakt.lists-import']);
}));

run('initial Trakt tracking and lists share a retryable completion fence with recurring jobs disabled',async()=>fixture(async f=>{
 const db=getSql(),jobs=await initial(f.connection);
 expect(Object.keys(jobs)).toEqual(['trakt.import']);
 expect(await initial(f.connection)).toEqual(jobs);
 expect(await db`select payload->'includeLists' as combined from outbox_actions where connection_id=${f.connection}`).toEqual([{combined:true}]);
 let deferred=true;registerActionHandler('trakt.import',async()=>({checked:3,deferred:deferred?1:0}));
 const completion=async()=>(await db`select settings#>>'{initialTraktImport,completedAt}' as done from provider_connections where id=${f.connection}`)[0].done;
 await db`insert into user_onboarding(user_id,required_provider,trakt_connection_id,trakt_account_generation,import_jobs) values(${f.user},'trakt',${f.connection},${f.generation},${jobs}::jsonb)`;
 expect((await beginOnboardingImports(f.user)).complete).toBe(false);
 expect(await runQueueOnce()).toBe(true);
 const [retry]=await db`select state,payload from outbox_actions where id=${jobs['trakt.import']}`;
 expect(retry.state).toBe('pending');expect(retry.payload._jobFailure).toMatchObject({code:'sync.initial-incomplete',retryable:true});
 expect(await completion()).toBeNull();expect((await onboardingStatus(f.user)).complete).toBe(false);
 expect(await db`select kind from sync_checkpoints where connection_id=${f.connection} and kind like 'initial:%'`).toHaveLength(0);
 deferred=false;await db`update outbox_actions set next_attempt_at=now() where id=${jobs['trakt.import']}`;
 expect(await runQueueOnce()).toBe(true);expect(await completion()).not.toBeNull();
 expect((await onboardingStatus(f.user)).complete).toBe(true);
 expect((await db`select settings from provider_instances where id=${f.instance}`)[0].settings).toEqual({trackingEnabled:false,listsEnabled:false});
 const covered = await db<{ kind: string }[]>`select kind from sync_checkpoints where connection_id=${f.connection} and kind like 'initial:%' order by kind`;
 expect(covered.map(row => row.kind)).toEqual(['initial:trakt.import:'+f.generation, 'initial:trakt.lists-import:'+f.generation]);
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
run('revoking list access cancels a combined bootstrap but leaves an independent tracking job alone', async () => fixture(async f => {
  const db = getDb(), job = (await initial(f.connection))['trakt.import'];
  const [independent] = await db.insert(outboxActions).values({
    userId:f.user, connectionId:f.connection, accountGeneration:f.generation, kind:'trakt.import', payload:{},
  }).returning();
  await db.transaction(async tx => {
    const [previous] = await tx.select().from(providerConnections).where(eq(providerConnections.id,f.connection));
    const [current] = await tx.update(providerConnections).set({settings:{traktSync:initialTraktSync()}})
      .where(eq(providerConnections.id,f.connection)).returning();
    await cancelDisabledTraktJobs(tx,current,previous.settings);
  });
  const states = await getSql()<{ id: string; state: string }[]>`select id,state from outbox_actions where connection_id=${f.connection}`;
  expect(states.find(x => x.id === job)?.state).toBe('cancelled');
  expect(states.find(x => x.id === independent.id)?.state).toBe('pending');
}));

run('one queued bootstrap resumes a failed list read without replaying tracking or losing list order', async () => fixture(async f => {
  registerProviderActions({maintenance:false});
  const db = getSql(), sync = initialTraktSync().import;
  sync.lists = sync.collection = true;
  await db`update provider_connections set settings=${{traktSync:{import:sync,export:{}}}}::jsonb where id=${f.connection}`;
  const job = (await initial(f.connection))['trakt.import'];
  const movies = [1, 2].map(n => ({ title: 'Fixture ' + n, ids: { trakt: 7800010+n }, runtime: 100 }));
  const ids: string[] = [];
  for (const movie of movies) ids.push((await ingestMetadata({
    provider:'trakt', kind:'movie', title:movie.title, externalId:String(movie.ids.trakt), runtimeMinutes:100,
  })).id);
  const time = '2025-02-01T01:02:03.000Z';
  const pages: number[] = [];
  let interrupted = false;
  const adapter = new TraktAdapter(async path => {
    const url = new URL(path, 'https://fixture.invalid'), page = Number(url.searchParams.get('page'));
    if (page > 1 && url.pathname !== '/sync/history') return [];
    switch (url.pathname) {
      case '/sync/last_activities': return {all:'stable'};
      case '/sync/history':
        pages.push(page);
        return page > 2 ? [] : [{movie:movies[0], watched_at:time, id:page, action:'watch'}];
      case '/sync/collection/movies': return page===1 ? [{movie:movies[0],collected_at:time}] : [];
      case '/sync/collection/episodes': return [];
      case '/sync/playback': return [{movie:movies[0],progress:25,paused_at:time}];
      case '/sync/ratings': return [{movie:movies[0],rating:8,rated_at:time}];
      case '/sync/watchlist': return [{movie:movies[1],listed_at:time}];
      case '/users/me/lists': return [{name:'Saved',ids:{trakt:10,slug:'saved'}}];
      case '/users/me/lists/10/items/movie,show,season,episode':
        if (!interrupted) { interrupted = true; throw new Error('List interrupted'); }
        return [{movie:movies[1]}, {movie:movies[0]}];
      default: throw new Error('Unexpected import path ' + url.pathname);
    }
  }, 'fixture');
  const mock = spyOn(traktConnection, 'getTrakt').mockResolvedValue({
    ...await connectionFor(f.user, f.connection, 'trakt'), adapter, sync:{...sync,scrobble:false},
  });
  try {
    let done = false;
    for (let slice = 0; slice < 20; slice++) {
      await db`update outbox_actions set next_attempt_at=now() where id=${job}`;
      expect(await runQueueOnce()).toBe(true);
      const [status] = await db`select state,last_error,settings#>>'{initialTraktImport,completedAt}' as completed
        from outbox_actions a join provider_connections c on c.id=a.connection_id where a.id=${job}`;
      if (status.state === 'succeeded') { expect(status.completed).toBeTruthy(); done = true; break; }
      expect(status.completed).toBeNull();
      expect(status.state).toBe('pending');
    }
    expect(done && interrupted).toBe(true);
    const [completed] = await db`select payload->'_jobOutcome' as result from outbox_actions where id=${job}`;
    expect(completed.result).toMatchObject({listsAdded:1,membershipsAdded:2,unmatched:0});
    expect(pages).toEqual([1,2,3]);
    const state = await db<{ media_id:string; play_count:number; position_seconds:number; collected:boolean; watchlist:boolean }[]>
      `select media_id,play_count,position_seconds,collected,watchlist from tracking_state where user_id=${f.user}`;
    expect(state.find(x => x.media_id===ids[0])).toMatchObject({play_count:2,position_seconds:1500,collected:true});
    expect(state.find(x => x.media_id===ids[1])?.watchlist).toBe(true);
    expect(await db`select value from ratings where user_id=${f.user}`).toEqual([{value:4}]);
    expect(await db`select watch_id from watch_provider_links where media_id=${ids[0]}`).toHaveLength(2);
    expect((await db<{ media_id: string }[]>`select media_id from list_items i join lists l on i.list_id=l.id
      where l.user_id=${f.user} order by i.position`).map(x=>x.media_id)).toEqual([...ids].reverse());
  } finally { mock.mockRestore(); }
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

run('bootstrap defers show ratings until every catalogue window has resolved season aliases',async()=>fixture(async f=>{
  const { jobExecution, JobYield } = await import('../src/lib/server/queue/execution');
  const { stageInitialImport } = await import('../src/lib/sync/trakt-staging.server');
  const { importTraktFromAdapter } = await import('../src/lib/sync/trakt-import.server');
  const db=getSql(), job=crypto.randomUUID();
  await db`update provider_connections set settings='{"traktSync":{"import":{"ratings":true},"export":{}}}'::jsonb where id=${f.connection}`;
  await db`insert into outbox_actions(id,user_id,connection_id,account_generation,kind,payload,state,attempts)
    values(${job},${f.user},${f.connection},${f.generation},'trakt.import','{}','running',1)`;
  const parent=await ingestMetadata({provider:'tmdb',kind:'show',title:'Anthology',externalId:'7896121'});
  const season=await ingestMetadata({provider:'tmdb',kind:'season',title:'Story',externalId:'7896121:season:1',seasonNumber:1},{showId:parent.id});
  const adapter=new TraktAdapter(async path=>{
    if(path==='/sync/last_activities')return {all:'stable'};
    if (path.includes('page=2')) return [];
    return [{show:{title:'Story',ids:{trakt:7896121,tmdb:7896121}},rating:8}];
  },'fixture');
  async function finish(work:()=>Promise<unknown>) {
    for(let i=0;i<12;i++) {
      try {
        return await jobExecution.run({id:job,attempts:1,purpose:'bootstrap',started:performance.now(),checkpoints:0},work);
      } catch(error) { if(!(error instanceof JobYield)) throw error; }
    }
    throw new Error('Provisional ratings did not converge.');
  }
  try {
    await finish(()=>stageInitialImport(f.user,f.connection,adapter,async()=>parent,['ratings']));
    expect(await db`select media_id from ratings where user_id=${f.user}`).toHaveLength(0);
    await db`insert into external_ids(media_id,provider,media_kind,external_id)
      values (${season.id},'tmdb:anthology','season','7896121')`;
    await finish(()=>importTraktFromAdapter(f.user,f.connection,{adapter,sync:{
      history:false,progress:false,ratings:true,watchlist:false,collection:false,lists:false,scrobble:false,
    }}));
    const rows=await db`select media_id from ratings where user_id=${f.user}`;
    expect(rows.map((row: {media_id:string})=>row.media_id)).toEqual([season.id]);
  } finally {
    await db`delete from works where id in (${season.id},${parent.id})`;
  }
}));

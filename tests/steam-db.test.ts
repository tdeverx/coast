import { importCost } from './support/import-cost';
import { beforeAll, afterAll, describe, test, expect,spyOn } from 'bun:test';
import * as dns from 'node:dns/promises';
import { eq, sql as sq } from 'drizzle-orm';
import { libraryContent } from '../src/lib/server/queries/library-content';
import { diagnosticStore } from '../src/lib/server/diagnostics';
import { closeDb, getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { getConfig } from '../src/lib/server/config';
import { configureInstance } from '../src/lib/providers/instances.server';
import { saveConnection } from '../src/lib/providers/connections.server';
import { disconnectProvider } from '../src/lib/application/provider-sources.server';
import { syncSteam, syncSteamAchievements, syncSteamMetadata, syncSteamAppInfo } from '../src/lib/providers/steam/sync.server';
import { startSteam, finishSteam, updateSteamImports } from '../src/lib/providers/steam/connection.server';
import { listGames, gameDetails, importIgdbMetadata, createPlaythrough } from '../src/lib/core/games/service.server';
import { track } from '../src/lib/core/tracking/service.server';
import { workAssessments, collectionData } from '../src/lib/collection/query.server';
import { scheduleProviderMaintenance, updateProviderSchedule, runProviderJob } from '../src/lib/providers/maintenance.server';
import { enqueueAction, type OutboxAction } from '../src/lib/server/queue';
import { IgdbAdapter, mapIgdbGame } from '../src/lib/providers/igdb/adapter.server';
import { jobExecution, JobYield } from '../src/lib/server/queue/execution';
const suite=process.env.TEST_DATABASE_URL?describe:describe.skip;
suite('Steam account imports and ownership availability',()=>{
  const fetchBefore=globalThis.fetch, databaseBefore=process.env.DATABASE_URL;
  let dnsFixture:ReturnType<typeof spyOn>;
  const owner=crypto.randomUUID(),viewer=crypto.randomUUID(),steamId='76561198000000001';
  const key='0123456789abcdef0123456789abcdef';
  let instanceId:string,connectionId:string,gameId:string;
  let ownership:unknown={response:{game_count:1,games:[{appid:10,name:'Steam fixture',playtime_forever:125,playtime_2weeks:20,rtime_last_played:1700000000,has_community_visible_stats:true}]}};
  let privateStats=false,failOwned=false,remoteId=steamId;
  let ownedReads=0,igdbReads=0,failIgdb=false,matchedSteamId='777';
  let deniedAppId:string|null=null,privacyDenial=true;
  let remoteMinutes=125;
  const achievementAppIds:string[]=[],schemaAppIds:string[]=[];
  const appAchievements=new Map<string,{label:string;achieved:0|1;count?:number}>();
  const job=async(kind='steam.sync'):Promise<OutboxAction>=>{
    const [connection]=await getDb().select().from(s.providerConnections).where(eq(s.providerConnections.id,connectionId));
    return {id:crypto.randomUUID(),userId:owner,connectionId,kind,accountGeneration:connection.accountGeneration,payload:{},attempts:0,correlationId:crypto.randomUUID()};
  };
  beforeAll(async()=>{
    // Every provider response below is synthetic; do not depend on host NAT64 DNS.
    dnsFixture=spyOn(dns,'lookup').mockResolvedValue([{address:'93.184.216.34',family:4}] as never);
    await closeDb();process.env.DATABASE_URL=process.env.TEST_DATABASE_URL;
    await getDb().insert(s.users).values([{id:owner,username:`steam-${owner}`,role:'admin',passwordHash:'fixture'},{id:viewer,username:`steam-${viewer}`,passwordHash:'fixture'}]);
    const config=await getConfig();await getDb().insert(s.systemSettings).values({key:'coast',value:{...config,experimentalMusic:true,experimentalGaming:true,experimentalParties:true}}).onConflictDoUpdate({target:s.systemSettings.key,set:{value:{...config,experimentalMusic:true,experimentalGaming:true,experimentalParties:true}}});
    instanceId=(await configureInstance(owner,{provider:'steam',name:'Fixture Steam',apiKey:key})).id;
    globalThis.fetch=(async(input,init)=>{
      const url=new URL(input instanceof Request?input.url:String(input)),headers=new Headers(init?.headers);
      expect(init?.redirect).toBe('manual');expect(url.searchParams.has('key')).toBe(false);
      if(headers.get('host')==='id.twitch.tv')return Response.json({access_token:'fixture-token',expires_in:3600,token_type:'bearer'});
      if(headers.get('host')==='api.igdb.com'){igdbReads++;if(failIgdb)return Response.json({error:'offline'},{status:503});if(url.pathname==='/v4/external_games')return Response.json([{id:1,game:556,uid:matchedSteamId,external_game_source:1}]);return Response.json([{id:556,name:'Late enrichment fixture',external_games:[{uid:matchedSteamId,url:'https://store.steampowered.com/app/'+matchedSteamId+'/'}]}]);}
      if(headers.get('host')==='steamcommunity.com')return new Response('ns:http://specs.openid.net/auth/2.0\nis_valid:true\n');
      expect(headers.get('host')).toBe('api.steampowered.com');
      if(url.pathname.includes('GetAppReviews'))return Response.json({error:'private response'},{status:503});
      expect(headers.get('x-webapi-key')).toBe(key);
      if(url.pathname.includes('GetPlayerSummaries'))return Response.json({response:{players:[{steamid:remoteId,personaname:'Fixture Steam user'}]}});
      if(url.pathname.includes('GetOwnedGames')){ownedReads++;return Response.json(failOwned?{error:'offline'}:ownership,{status:failOwned?503:200});}
      if(url.pathname.includes('GetSchemaForGame')||url.pathname.includes('GetPlayerAchievements')){
        const appId=url.searchParams.get('appid')!;achievementAppIds.push(appId);
        if(appId==='11')return Response.json({error:'Unowned regional version'},{status:403});
      }
      if(url.pathname.includes('GetSchemaForGame')){
        schemaAppIds.push(url.searchParams.get('appid')!);
        const fixture=appAchievements.get(url.searchParams.get('appid')!);
        return Response.json({game:{availableGameStats:{achievements:fixture?.count?Array.from({length:fixture.count},(_,index)=>({name:`BULK_${index}`,displayName:`${fixture.label} ${index}`,hidden:0})):fixture?[{name:'FIRST',displayName:fixture.label,hidden:0}]:[{name:'FIRST',displayName:'First',hidden:0},{name:'SECOND',displayName:'Second',hidden:1}]}}});
      }
      if(url.pathname.includes('GetPlayerAchievements')){
        if(url.searchParams.get('appid')===deniedAppId)return Response.json(privacyDenial?{playerstats:{success:false,error:'Profile is not public'}}:{error:'Invalid Web API key'},{status:403});
        const fixture=appAchievements.get(url.searchParams.get('appid')!);
        return Response.json({playerstats:{success:!privateStats,steamID:remoteId,achievements:fixture?.count?Array.from({length:fixture.count},(_,index)=>({apiname:`BULK_${index}`,achieved:fixture.achieved,unlocktime:0})):fixture?[{apiname:'FIRST',achieved:fixture.achieved,unlocktime:0}]:[{apiname:'FIRST',achieved:1,unlocktime:0},{apiname:'SECOND',achieved:1,unlocktime:1700000000}]}});
      }
      throw new Error('Unexpected fixture endpoint');
    }) as typeof fetch;
  });
  afterAll(async()=>{globalThis.fetch=fetchBefore;dnsFixture?.mockRestore();await closeDb();if(databaseBefore===undefined)delete process.env.DATABASE_URL;else process.env.DATABASE_URL=databaseBefore;});
  test('OpenID callback consumes one challenge and preserves same-account preferences on reconnect',async()=>{
    const link=await startSteam(owner,instanceId,'http://coast.test');
    const callback=new URL(new URL(link.url).searchParams.get('openid.return_to')!);
    const ns='http://specs.openid.net/auth/2.0';
    for(const [key,value]of Object.entries({ns,mode:'id_res',op_endpoint:'https://steamcommunity.com/openid/login',return_to:callback.toString(),identity:`https://steamcommunity.com/openid/id/${steamId}`,claimed_id:`https://steamcommunity.com/openid/id/${steamId}`,response_nonce:new Date().toISOString().replace(/\.\d{3}Z$/,'Z')+'fixture',assoc_handle:'fixture',signed:'op_endpoint,claimed_id,identity,return_to,response_nonce,assoc_handle',sig:'fixture'}))callback.searchParams.set(`openid.${key}`,value);
    connectionId=(await finishSteam(owner,callback)).id;
    await expect(finishSteam(owner,callback)).rejects.toThrow('Start Steam');
    expect((await job()).accountGeneration).toBeTruthy();
    expect((await getDb().select().from(s.syncAccounts))[0].externalUserId).toBe(steamId);
    await updateSteamImports(owner,connectionId,{importOwned:true,importPlaytime:true,importAchievements:true});
    await expect(updateSteamImports(viewer,connectionId,{importOwned:true,importPlaytime:true,importAchievements:true})).rejects.toThrow();
  });
  test('owned-game imports are idempotent, personal and do not manufacture sessions',async()=>{
    expect((await syncSteam(await job())).added).toBe(1);
    gameId=(await listGames('',1,{userId:owner})).items[0].id;
    expect((await syncSteam(await job())).added).toBe(0);
    expect((await listGames('',1,{userId:owner,availableOnly:true})).items.map(g=>g.id)).toEqual([gameId]);
    expect((await listGames('',1,{userId:viewer,personal:false,availableOnly:true})).total).toBe(0);
    expect((await collectionData(owner,{category:'game',availability:'available'})).total).toBe(1);
    expect((await workAssessments(owner,owner,[gameId]))[0].availability).toBe('available');
    expect((await workAssessments(viewer,viewer,[gameId]))[0].availability).toBe('unknown');
    expect((await gameDetails(owner,gameId)).steam[0].minutes_played).toBe(125);
    expect((await gameDetails(viewer,gameId)).steam).toEqual([]);
    expect((await getDb().select().from(s.gameSessions))).toEqual([]);
    expect((await getDb().select().from(s.gamePlaythroughs))).toEqual([]);
    await track(owner,{mediaId:gameId,action:'collect',value:false});
    await syncSteam(await job());expect((await collectionData(owner,{category:'game'})).total).toBe(0);
  });
  test('verified IGDB links enrich a Steam record without changing UUID or playthroughs',async()=>{
    await createPlaythrough(owner,gameId,{status:'in-progress',platform:'PC'});
    const imported=await importIgdbMetadata(mapIgdbGame({id:555,name:'Enriched fixture',external_games:[{uid:'10',url:'https://store.steampowered.com/app/10/'}]}));
    expect(imported.id).toBe(gameId);expect((await gameDetails(owner,gameId)).playthroughs.length).toBe(1);
    expect((await gameDetails(owner,gameId)).catalogueFacts).toMatchObject({groupingVersion:1});
    expect((await getDb().select().from(s.gameExternalIds)).length).toBe(2);
  });
  test('private, incomplete and failed reads preserve previous ownership; complete absence does not remove Collection',async()=>{
    await track(owner,{mediaId:gameId,action:'collect',value:true});
    const good=ownership;
    for(const bad of [{response:{}},{response:{game_count:2,games:[]}}]){ownership=bad;await expect(syncSteam(await job())).rejects.toThrow();expect((await listGames('',1,{userId:owner,availableOnly:true})).total).toBe(1);}
    failOwned=true;ownership=good;await expect(syncSteam(await job())).rejects.toThrow();failOwned=false;
    ownership={response:{game_count:0}};await syncSteam(await job());
    expect((await listGames('',1,{userId:owner,availableOnly:true})).total).toBe(0);
    expect((await workAssessments(owner,owner,[gameId]))[0].availability).toBe('unavailable');
    expect((await collectionData(owner,{category:'game'})).total).toBe(1);
    ownership=good;await syncSteam(await job());
  });
  test('achievement retries retain unknown dates and isolate private responses',async()=>{
    await getDb().insert(s.gameExternalIds).values({gameId,provider:'steam',externalId:'11'});
    expect((await syncSteamAchievements(await job('steam.achievements'))).checked).toBe(1);
    expect(achievementAppIds).not.toContain('11');expect(achievementAppIds).toContain('10');
    const versionsBefore=Array.from(await getDb().execute<{id:string;version:string}>(sq`select achievement_id as id,xmin::text as version from game_achievement_progress order by achievement_id`));
    await syncSteamAchievements(await job('steam.achievements'));
    expect(Array.from(await getDb().execute(sq`select achievement_id as id,xmin::text as version from game_achievement_progress order by achievement_id`))).toEqual(versionsBefore);
    const progress=await getDb().select().from(s.gameAchievementProgress);
    expect(progress.length).toBe(2);expect(progress.filter(p=>p.unlockedAt===null).length).toBe(1);
    expect((await gameDetails(owner,gameId)).steam[0].unlocked).toBe(2);
    privateStats=true;expect((await syncSteamAchievements(await job('steam.achievements'))).deferred).toBe(1);privateStats=false;
    expect((await getDb().select().from(s.gameAchievementProgress))).toEqual(progress);
    await updateSteamImports(owner,connectionId,{importOwned:true,importPlaytime:false,importAchievements:false});
    ownership={response:{game_count:1,games:[{appid:10,name:'Steam fixture',playtime_forever:999,has_community_visible_stats:true}]}};
    await syncSteam(await job());expect((await gameDetails(owner,gameId)).steam[0].minutes_played).toBe(remoteMinutes);
    expect((await syncSteamAchievements(await job('steam.achievements'))).checked).toBe(0);
  });
  test('large achievement schemas batch safely and unchanged progress avoids tuple rewrites while schema freshness advances',async()=>{
    const previousOwnership=ownership,appId='903001';
    appAchievements.set(appId,{label:'Bulk fixture',achieved:1,count:205});
    try{
      await updateSteamImports(owner,connectionId,{importOwned:true,importPlaytime:true,importAchievements:true});
      ownership={response:{game_count:1,games:[{appid:Number(appId),name:'Bulk fixture',playtime_forever:0,has_community_visible_stats:true}]}};
      await syncSteam(await job());await syncSteamAchievements(await job('steam.achievements'));
      const versions=()=>getDb().execute<{id:string;unlocked:boolean;version:string}>(sq`select p.achievement_id as id,p.unlocked,p.xmin::text as version from game_achievement_progress p join game_achievements a on a.id=p.achievement_id where a.app_id=${appId} order by p.achievement_id`);
      const first=Array.from(await versions());expect(first).toHaveLength(205);expect(first.every(row=>row.unlocked)).toBe(true);
      const reads=schemaAppIds.filter(id=>id===appId).length;
      await syncSteamAchievements(await job('steam.achievements'));
      expect(Array.from(await versions())).toEqual(first);expect(schemaAppIds.filter(id=>id===appId)).toHaveLength(reads);
      appAchievements.set(appId,{label:'Bulk fixture',achieved:0,count:205});await syncSteamAchievements(await job('steam.achievements'));
      expect(Array.from(await versions()).every(row=>!row.unlocked)).toBe(true);
      await getDb().update(s.gameAchievements).set({updatedAt:new Date('2000-01-01')}).where(eq(s.gameAchievements.appId,appId));
      await syncSteamAchievements(await job('steam.achievements'));await syncSteamAchievements(await job('steam.achievements'));
      expect(schemaAppIds.filter(id=>id===appId)).toHaveLength(reads+1);
    }finally{
      appAchievements.delete(appId);ownership=previousOwnership;await syncSteam(await job());
      const [extra]=await getDb().select().from(s.gameExternalIds).where(eq(s.gameExternalIds.externalId,appId));
      if(extra)await getDb().delete(s.games).where(eq(s.games.id,extra.gameId));
    }
  });
  test('one private game retains progress and does not stop other games; invalid keys still fail',async()=>{
    const previousOwnership=ownership;
    await updateSteamImports(owner,connectionId,{importOwned:true,importPlaytime:false,importAchievements:true});
    ownership={response:{game_count:2,games:[{appid:10,name:'Steam fixture',playtime_forever:125,has_community_visible_stats:true},{appid:20,name:'Public achievements fixture',playtime_forever:5,has_community_visible_stats:true}]}};
    await syncSteam(await job());
    const [other]=await getDb().select().from(s.gameExternalIds).where(eq(s.gameExternalIds.externalId,'20'));
    const previousProgress=await getDb().select().from(s.gameAchievementProgress);
    try {
      await getDb().update(s.gameAccountState).set({achievementsAttemptedAt:null}).where(eq(s.gameAccountState.gameId,gameId));
      deniedAppId='10';
      expect(await syncSteamAchievements(await job('steam.achievements'))).toEqual({checked:1,refreshed:1,deferred:1});
      const progress=await getDb().select().from(s.gameAchievementProgress);
      expect(progress.filter(p=>previousProgress.some(old=>old.achievementId===p.achievementId))).toEqual(previousProgress);
      expect((await gameDetails(owner,other.gameId)).steam[0].unlocked).toBe(2);
      const [state]=await getDb().select().from(s.gameAccountState).where(eq(s.gameAccountState.gameId,gameId));
      expect(state.achievementsAttemptedAt).not.toBeNull();
      privacyDenial=false;
      await expect(syncSteamAchievements(await job('steam.achievements'))).rejects.toMatchObject({status:403});
    } finally {
      deniedAppId=null;privacyDenial=true;ownership=previousOwnership;
      await getDb().delete(s.games).where(eq(s.games.id,other.gameId));
      await updateSteamImports(owner,connectionId,{importOwned:true,importPlaytime:false,importAchievements:false});
    }
  });
  test('achievement chunks resume their original AppIDs and retain successful outcomes',async()=>{
    const previousOwnership=ownership;
    const action={...await job('steam.achievements'),attempts:1};
    try{
      await updateSteamImports(owner,connectionId,{importOwned:true,importPlaytime:false,importAchievements:true});
      ownership={response:{game_count:2,games:[{appid:10,name:'Steam fixture',playtime_forever:125,has_community_visible_stats:true},{appid:30,name:'Chunk achievements fixture',playtime_forever:0,has_community_visible_stats:true}]}};
      await syncSteam(await job());
      await getDb().insert(s.outboxActions).values({...action,state:'running'});
      const callsBefore=achievementAppIds.length;
      await expect(jobExecution.run({id:action.id,attempts:1,purpose:'scheduled',started:performance.now(),checkpoints:4},()=>syncSteamAchievements(action))).rejects.toBeInstanceOf(JobYield);
      const [paused]=await getDb().select().from(s.outboxActions).where(eq(s.outboxActions.id,action.id));
      expect(paused.payload._checkpoint).toMatchObject({task:'steam-achievements',next:1,checked:1,deferred:0});
      const firstCalls=achievementAppIds.slice(callsBefore);
      const firstAppId=firstCalls[0];
      expect(firstCalls).toContain(firstAppId);
      const resumeCalls=achievementAppIds.length;
      const result=await jobExecution.run({id:action.id,attempts:1,purpose:'scheduled',started:performance.now(),checkpoints:0},()=>syncSteamAchievements(action));
      expect(result).toEqual({checked:2,refreshed:2,deferred:0});
      expect(achievementAppIds.slice(resumeCalls)).not.toContain(firstAppId);
      expect((await getDb().select().from(s.outboxActions).where(eq(s.outboxActions.id,action.id)))[0].attempts).toBe(1);
    }finally{
      ownership=previousOwnership;
      await getDb().delete(s.outboxActions).where(eq(s.outboxActions.id,action.id));
      const [extra]=await getDb().select().from(s.gameExternalIds).where(eq(s.gameExternalIds.externalId,'30'));
      if(extra)await getDb().delete(s.games).where(eq(s.games.id,extra.gameId));
      await updateSteamImports(owner,connectionId,{importOwned:true,importPlaytime:false,importAchievements:false});
    }
  });
  test('scheduling respects pause, manual runs, one queued task and disabled achievement imports',async()=>{
    await getDb().delete(s.outboxActions);
    await updateProviderSchedule(owner,instanceId,{enabled:false});
    expect((await scheduleProviderMaintenance({instanceId})).queued).toBe(0);
    expect((await runProviderJob(owner,instanceId,'tracking')).queued).toBe(1);
    expect((await runProviderJob(owner,instanceId,'tracking')).queued).toBe(0);
    const first=await enqueueAction({userId:owner,connectionId,kind:'steam.sync',payload:{}});
    const second=await enqueueAction({userId:owner,connectionId,kind:'steam.sync',payload:{}});expect(first).toBe(second);
    expect((await runProviderJob(owner,instanceId,'users')).queued).toBe(0);
  });
  test('changed accounts reject old work and same-account reconnect keeps provenance and opt-outs',async()=>{
    const old=await job(),[before]=await getDb().select().from(s.providerConnections).where(eq(s.providerConnections.id,connectionId));
    await disconnectProvider(owner,connectionId);
    const failed=crypto.randomUUID(),outbound=crypto.randomUUID();
    await getDb().insert(s.outboxActions).values([
      {id:failed,userId:owner,connectionId,accountGeneration:before.accountGeneration,kind:'steam.sync',state:'failed',payload:{}},
      {id:outbound,userId:owner,connectionId,accountGeneration:before.accountGeneration,kind:'fixture.outbound',state:'failed',payload:{}}
    ]);
    await saveConnection(owner,instanceId,steamId,'Fixture',{});
    const [same]=await getDb().select().from(s.providerConnections).where(eq(s.providerConnections.id,connectionId));
    expect(same.syncAccountId).toBe(before.syncAccountId);expect(same.settings.importPlaytime).toBe(false);
    expect(same.accountGeneration).toBe(before.accountGeneration);
    const recovered=await getDb().select().from(s.outboxActions).where(eq(s.outboxActions.id,failed));
    expect(recovered[0].state).toBe('cancelled');
    expect((await getDb().select().from(s.outboxActions).where(eq(s.outboxActions.id,outbound)))[0].state).toBe('failed');
    await syncSteam(await job());
    await disconnectProvider(owner,connectionId);remoteId='76561198000000002';
    await saveConnection(owner,instanceId,remoteId,'Another',{});
    await expect(syncSteam(old)).rejects.toThrow('account changed');
    expect((await gameDetails(owner,gameId)).steam).toEqual([]);
    expect((await getDb().select().from(s.gameAccountState)).length).toBe(1);
  });
  test('unchanged ownership advances scan proof without rewriting payloads and still notices time and absence',async()=>{
    const previous=ownership;
    const game={appid:980001,name:'Stable',playtime_forever:7};
    const rows=()=>getDb().execute<{state:string;item:string;scan:string;owned:boolean;minutes:number}>(sq`
      select a.xmin::text state,p.xmin::text item,v.scan_id scan,a.owned,a.minutes_played minutes
      from game_account_state a join provider_items p on p.external_id=a.app_id
      join availability v on v.provider_item_id=p.id and v.media_id=a.game_id
      where a.app_id='980001' and v.connection_id=${connectionId}`);
    try {
      await updateSteamImports(owner,connectionId,{importOwned:true,importPlaytime:true,importAchievements:true});
      ownership={response:{game_count:1,games:[game]}};
      await syncSteam(await job());
      const [first]=await rows();
      await syncSteam(await job());
      const [again]=await rows();
      expect(again).toMatchObject({item:first.item,state:first.state,owned:true,minutes:7});
      expect(again.scan).not.toBe(first.scan);
      game.playtime_forever=15;
      await syncSteam(await job());
      expect((await rows())[0]).toMatchObject({item:first.item,owned:true,minutes:15});
      ownership={response:{game_count:0,games:[]}};
      await syncSteam(await job());
      expect((await rows())[0].owned).toBe(false);
      ownership={response:{game_count:1,games:[game]}};
      await syncSteam(await job());
      expect((await rows())[0].owned).toBe(true);
    }finally{ownership=previous;}
  });
  test('a later IGDB connection enriches an existing Steam-only record while another mapped game exists',async()=>{
    ownership={response:{game_count:1,games:[{appid:777,name:'Minimal Steam fixture',playtime_forever:30}]}};
    await syncSteam(await job());
    const [minimal]=await getDb().select().from(s.gameExternalIds).where(eq(s.gameExternalIds.externalId,'777'));
    await configureInstance(owner,{provider:'igdb',name:'Fixture IGDB',clientId:'fixture-client',clientSecret:'fixture-secret'});
    await syncSteam(await job());
    expect((await gameDetails(owner,minimal.gameId)).title).toBe('Minimal Steam fixture');
    const [metadataJob]=await getDb().select().from(s.outboxActions).where(eq(s.outboxActions.kind,'igdb.steam-metadata'));
    await syncSteamMetadata({id:metadataJob.id,userId:owner,connectionId:null,kind:metadataJob.kind,payload:metadataJob.payload,attempts:0,correlationId:crypto.randomUUID()});
    const skipped=(await diagnosticStore.recent()).find(row=>row.kind==='job.item-skipped'&&row.detail.actionId===metadataJob.id&&row.detail.stage==='game-reviews');
    expect(skipped?.detail).toMatchObject({provider:'steam',jobKind:'igdb.steam-metadata',failure:'http',status:503,retryable:true});
    expect((await gameDetails(owner,minimal.gameId)).title).toBe('Late enrichment fixture');
    expect((await getDb().select().from(s.gameExternalIds).where(eq(s.gameExternalIds.externalId,'556')))[0].gameId).toBe(minimal.gameId);
  });

  test('expired reviews alone do not refetch IGDB details',async()=>{
    const [metadataJob]=await getDb().select().from(s.outboxActions).where(eq(s.outboxActions.kind,'igdb.steam-metadata'));
    const [mapping]=await getDb().select().from(s.gameExternalIds).where(eq(s.gameExternalIds.externalId,'556'));
    await getDb().execute(sq`update games set catalogue_facts=(catalogue_facts-'metadataRetryAt'-'reviews') ||
      jsonb_build_object('groupingVersion',1,'detailsVersion',2,'detailsCheckedAt',now(),'enrichment',jsonb_build_object('checkedAt',now()))
      where id=${mapping.gameId}`);
    const before=igdbReads;
    const result=await syncSteamMetadata({id:metadataJob.id,userId:owner,connectionId:null,kind:metadataJob.kind,
      payload:metadataJob.payload,attempts:0,correlationId:crypto.randomUUID()});
    expect(result.catalogueRefreshed).toBeGreaterThan(0);
    expect(igdbReads).toBe(before);
  });
  test('ambiguous IGDB matches identify the skipped game and preserve both catalogue entries',async()=>{
    const prior=ownership;
    try{
      matchedSteamId='778';
      ownership={response:{game_count:1,games:[{appid:778,name:'Another Steam edition',playtime_forever:10}]}};
      await syncSteam(await job());
      const [metadataJob]=await getDb().select().from(s.outboxActions).where(eq(s.outboxActions.kind,'igdb.steam-metadata'));
      const outcome=await syncSteamMetadata({id:metadataJob.id,userId:owner,connectionId:null,kind:metadataJob.kind,payload:metadataJob.payload,attempts:0,correlationId:crypto.randomUUID()});
      expect(outcome.review).toBeGreaterThanOrEqual(1);
      expect(outcome.reviewExamples).toContain('Late enrichment fixture (Steam 778, IGDB 556)');
      const [conflicting]=await getDb().select().from(s.gameExternalIds).where(eq(s.gameExternalIds.externalId,'778'));
      const [original]=await getDb().select().from(s.gameExternalIds).where(eq(s.gameExternalIds.externalId,'556'));
      expect(conflicting.gameId).not.toBe(original.gameId);
      expect((await gameDetails(owner,conflicting.gameId)).title).toBe('Another Steam edition');
    }finally{matchedSteamId='777';ownership=prior;}
  });

  test('competing IGDB claims stay in review while unambiguous Steam ownership is enriched',async()=>{
    const prior=ownership;
    const igdb=await import('../src/lib/providers/igdb/service.server');
    const claims=[['982001',9901],['982001',9902],['982002',9903],['982002',9904],['982003',9905]] as const;
    const adapter=new IgdbAdapter({clientId:'fixture',clientSecret:'fixture'},async path=>
      path==='/v4/external_games'
        ? claims.map(([uid,game],i)=>({uid,game,id:i+1,external_game_source:1}))
        // The second conflict is still real when the game detail page omits a claimant.
        : [9901,9902,9903,9905].map(id=>({id,name:'IGDB '+id})),
    async()=>({access_token:'fixture',expires_in:3600,token_type:'bearer'}));
    const mappings=spyOn(igdb,'igdbSteamMatches').mockImplementation((_instance,ids)=>adapter.steamMatches(ids));
    const details=spyOn(igdb,'igdbDetails').mockImplementation(async(_instance,id)=>mapIgdbGame({id:Number(id),name:'IGDB '+id}));
    const accounts=async()=>Array.from(await getDb().execute(sq`
      select a.game_id,a.app_id,a.owned,a.minutes_played,g.title from game_account_state a
      join games g on g.id=a.game_id where a.app_id in ('982001','982002','982003') order by a.app_id`));
    try{
      ownership={response:{game_count:3,games:[982001,982002,982003].map(appid=>({appid,name:'Steam '+appid,playtime_forever:15}))}};
      await syncSteam(await job());
      const before=await accounts();
      expect(before).toHaveLength(3);
      await getDb().execute(sq`update games set catalogue_facts=jsonb_build_object(
        'enrichment',jsonb_build_object('checkedAt',now()),'reviews',jsonb_build_object('checkedAt',now()))
        where id=${before[2].game_id}`);
      const [metadataJob]=await getDb().select().from(s.outboxActions).where(eq(s.outboxActions.kind,'igdb.steam-metadata'));
      const result=await syncSteamMetadata({id:metadataJob.id,userId:owner,connectionId:null,kind:metadataJob.kind,
        payload:metadataJob.payload,attempts:0,correlationId:crypto.randomUUID()});
      expect(result).toMatchObject({review:2,refreshed:1});
      expect(result.reviewExamples).toEqual(['Steam 982001 has competing IGDB matches (9901, 9902)',
        'Steam 982002 has competing IGDB matches (9903, 9904)']);
      expect(await accounts()).toEqual([before[0],before[1],{...before[2],title:'IGDB 9905'}]);
      expect(Array.from(await getDb().execute(sq`select external_id from game_external_ids
        where provider='igdb' and external_id in ('9901','9902','9903','9904','9905')`))).toEqual([{external_id:'9905'}]);
    }finally{mappings.mockRestore();details.mockRestore();ownership=prior;}
  });
  test('a cancelled worker cannot apply an empty census or publish ownership removals',async()=>{
    const action={...await job(),attempts:1},original=ownership;
    const before=await getDb().select().from(s.availability).where(eq(s.availability.connectionId,connectionId));
    const reads=ownedReads;
    try{
      ownership={response:{game_count:0}};
      await getDb().insert(s.outboxActions).values({...action,state:'cancelled'});
      await expect(jobExecution.run({id:action.id,attempts:1,purpose:'bootstrap',started:performance.now(),checkpoints:0},()=>syncSteam(action))).rejects.toBeInstanceOf(JobYield);
      expect(ownedReads).toBe(reads);
      expect(await getDb().select().from(s.availability).where(eq(s.availability.connectionId,connectionId))).toEqual(before);
    }finally{ownership=original;await getDb().delete(s.outboxActions).where(eq(s.outboxActions.id,action.id));}
  });

  test('ownership resumes the retained census, publishes absence only at completion and ignores optional IGDB outages',async()=>{
    const original=ownership, action={...await job(),attempts:1};
    const beforeOwned=ownedReads,beforeIgdb=igdbReads;
    const originalAvailable=(await getDb().select().from(s.availability).where(eq(s.availability.connectionId,connectionId))).filter(row=>row.state==='available');
    ownership={response:{game_count:111,games:Array.from({length:111},(_,index)=>({appid:8000+index,name:`Chunk game ${index}`,playtime_forever:0}))}};
    failIgdb=true;
    try{
      await getDb().insert(s.outboxActions).values({...action,state:'running'});
      const cold=await importCost('Steam 100 new games',async()=>{
        await expect(jobExecution.run({id:action.id,attempts:1,purpose:'bootstrap',started:performance.now(),checkpoints:4},()=>syncSteam(action))).rejects.toBeInstanceOf(JobYield);
      });
      const [snapshot]=await getDb().select().from(s.providerJobSnapshots).where(eq(s.providerJobSnapshots.actionId,action.id));
      expect(snapshot.data.next).toBe(0);
      const [checkpoint]=await getDb().select().from(s.outboxActions).where(eq(s.outboxActions.id,action.id));
      expect(checkpoint.payload._checkpoint).toEqual({task:'steam-ownership',scanId:snapshot.data.scanId,next:100,added:100});
      const during=await getDb().select().from(s.availability).where(eq(s.availability.connectionId,connectionId));
      expect(originalAvailable.every(old=>during.some(row=>row.id===old.id&&row.state==='available'))).toBe(true);
      // A cursor from another census or outside this one cannot publish absence.
      for(const invalid of [{...(checkpoint.payload._checkpoint as object),scanId:crypto.randomUUID()},{...(checkpoint.payload._checkpoint as object),next:112}]){
        await getDb().update(s.outboxActions).set({payload:{...checkpoint.payload,_checkpoint:invalid}}).where(eq(s.outboxActions.id,action.id));
        await expect(jobExecution.run({id:action.id,attempts:1,purpose:'bootstrap',started:performance.now(),checkpoints:0},()=>syncSteam(action))).rejects.toThrow('checkpoint is invalid');
        expect(await getDb().select().from(s.availability).where(eq(s.availability.connectionId,connectionId))).toEqual(during);
      }
      await getDb().update(s.outboxActions).set({payload:{...checkpoint.payload,_manual:true,_jobPurpose:'manual'}}).where(eq(s.outboxActions.id,action.id));
      // A changing upstream result must not silently replace the retained census.
      ownership={response:{game_count:0}};
      const outcome=await jobExecution.run({id:action.id,attempts:1,purpose:'bootstrap',started:performance.now(),checkpoints:0},()=>syncSteam(action));
      expect(outcome.checked).toBe(111);expect(ownedReads-beforeOwned).toBe(1);expect(igdbReads).toBe(beforeIgdb);
      const [retained]=await getDb().select().from(s.providerJobSnapshots).where(eq(s.providerJobSnapshots.actionId,action.id));
      expect(retained.data).toEqual(snapshot.data);expect(retained.updatedAt).toEqual(snapshot.updatedAt);
      const [completed]=await getDb().select().from(s.outboxActions).where(eq(s.outboxActions.id,action.id));
      expect(completed.payload).toMatchObject({_manual:true,_jobPurpose:'manual',_checkpoint:{task:'steam-ownership',scanId:snapshot.data.scanId,next:111,added:111}});
      const complete=await getDb().select().from(s.availability).where(eq(s.availability.connectionId,connectionId));
      expect(complete.filter(row=>row.state==='available')).toHaveLength(111);
      ownership={response:{game_count:111,games:snapshot.data.items}};
      const repeat=await importCost("Steam 111 ownership repeat",async()=>{expect((await syncSteam(await job())).added).toBe(0);});
      expect(Math.max(cold,repeat)).toBeLessThan(80);
      await getDb().update(s.outboxActions).set({state:'succeeded'}).where(eq(s.outboxActions.id,action.id));
      expect(await getDb().select().from(s.providerJobSnapshots).where(eq(s.providerJobSnapshots.actionId,action.id))).toHaveLength(0);
    }finally{
      ownership=original;failIgdb=false;
      await getDb().delete(s.outboxActions).where(eq(s.outboxActions.id,action.id));
      await getDb().execute(sq`delete from games where id in(select game_id from game_external_ids where provider='steam' and external_id::integer between 8000 and 8110)`);
    }
  });

  test('two owned aliases retain exact totals, stat eligibility and achievement schemas independently of response order',async()=>{
    const previous=ownership;
    const imported=await importIgdbMetadata(mapIgdbGame({id:990555,name:'Two owned aliases',external_games:[
      {uid:'901001',url:'https://store.steampowered.com/app/901001/'},{uid:'901002',url:'https://store.steampowered.com/app/901002/'}]}));
    const games=[{appid:901001,name:'First alias',playtime_forever:100,playtime_2weeks:10,has_community_visible_stats:true},
      {appid:901002,name:'Second alias',playtime_forever:30,playtime_2weeks:5,has_community_visible_stats:false}];
    try{
      await updateSteamImports(owner,connectionId,{importOwned:true,importPlaytime:true,importAchievements:true});
      for(const ordered of [games,[...games].reverse()]){
        ownership={response:{game_count:2,games:ordered}};await syncSteam(await job());
        const states=await getDb().select().from(s.gameAccountState).where(eq(s.gameAccountState.gameId,imported.id));
        expect(states).toHaveLength(2);
        expect(states.find(row=>row.appId==='901001')).toMatchObject({minutesPlayed:100,hasStats:true});
        expect(states.find(row=>row.appId==='901002')).toMatchObject({minutesPlayed:30,hasStats:false});
        expect((await gameDetails(owner,imported.id)).steam[0]).toMatchObject({minutes_played:130,recent_minutes:15});
      }
      appAchievements.set('901001',{label:'First schema',achieved:1});appAchievements.set('901002',{label:'Second schema',achieved:0});
      ownership={response:{game_count:2,games:games.map(game=>({...game,has_community_visible_stats:true}))}};
      await syncSteam(await job());expect((await syncSteamAchievements(await job('steam.achievements'))).checked).toBe(2);
      const definitions=await getDb().select().from(s.gameAchievements).where(eq(s.gameAchievements.gameId,imported.id));
      expect(definitions.map(row=>[row.appId,row.name]).sort()).toEqual([['901001','First schema'],['901002','Second schema']]);
      expect((await gameDetails(owner,imported.id)).steam[0]).toMatchObject({unlocked:1,total:2});
    }finally{ownership=previous;appAchievements.clear();await getDb().delete(s.games).where(eq(s.games.id,imported.id));}
  });
  test('playtest parent evidence groups presentation, caches metadata and never creates parent ownership',async()=>{
    ownership={response:{game_count:1,games:[{appid:800001,name:'Fixture Playtest',playtime_forever:50}]}};
    await syncSteam(await job());
    let reads=0;
    const reader=async(ids:string[])=>{reads++;return ids.map(appId=>({appId,name:appId==='800001'?'Fixture Playtest':appId==='800002'?'Fixture base game':null,type:appId==='800001'?'Beta':appId==='800002'?'Game':null,parentAppId:appId==='800001'?'800002':null}));};
    const outcome=await syncSteamAppInfo(await job('steam.appinfo'),reader);
    expect(outcome.linked).toBe(1);
    const [child]=await getDb().select().from(s.gameExternalIds).where(eq(s.gameExternalIds.externalId,'800001'));
    const [parent]=await getDb().select().from(s.gameExternalIds).where(eq(s.gameExternalIds.externalId,'800002'));
    expect(parent.gameId).not.toBe(child.gameId);
    const detail=await gameDetails(owner,child.gameId);
    expect(detail.id).toBe(parent.gameId);expect(detail.selectedVersionId).toBe(child.gameId);
    expect(detail.playtestOnly).toBe(true);expect(detail.steam[0].minutes_played).toBe(50);
    expect(detail.versions.find(version=>version.id===parent.gameId)?.available).toBe(false);
    expect(detail.versions.find(version=>version.id===child.gameId)?.available).toBe(true);
    const before=reads;await syncSteamAppInfo(await job('steam.appinfo'),reader);expect(reads).toBe(before);
    expect((await gameDetails(viewer,parent.gameId)).available).toBe(false);
    // Only the child is owned. Its group qualifies, unrelated catalogue rows do not.
    const library=(user:string,scope='available')=>libraryContent(user,new URL(`https://fixture.invalid/api/v1/library?surface=play&scope=${scope}`));
    const all=await library(owner,'all');
    expect(all.total).toBeGreaterThan(1);
    expect(all.items.some(item=>item.id!==parent.gameId&&!item.available)).toBe(true);
    const owned=await library(owner);
    expect(owned.total).toBe(1);
    expect(owned.items).toMatchObject([{id:parent.gameId,available:true}]);
    await getDb().update(s.providerInstances).set({enabled:false}).where(eq(s.providerInstances.id,instanceId));
    try { expect((await library(owner)).total).toBe(0); }
    finally { await getDb().update(s.providerInstances).set({enabled:true}).where(eq(s.providerInstances.id,instanceId)); }
    expect((await library(viewer)).total).toBe(0);
    await syncSteam(await job());
    expect((await library(owner)).items.map(item=>item.id)).toEqual([parent.gameId]);
    await disconnectProvider(owner,connectionId);
    expect((await library(owner)).total).toBe(0);
  });

});

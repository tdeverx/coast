import { afterAll, beforeAll, expect, test } from 'bun:test';
import { asc, eq, sql } from 'drizzle-orm';
import { getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import { TraktAdapter } from '../src/lib/providers/trakt/adapter.server';
import { importTraktFromAdapter } from '../src/lib/sync/trakt-import.server';
import { reconcileProviderValue } from '../src/lib/sync/values.server';
import { jobExecution, JobYield } from '../src/lib/server/queue/execution';
import { pruneTransientRecords } from '../src/lib/server/storage/retention.server';
import type { SyncPreferences } from '../src/lib/providers/contracts';

const enabled=process.env.COAST_DB_TEST==='1',run=enabled?test:test.skip;
const sync:SyncPreferences={history:true,progress:false,ratings:false,watchlist:false,collection:false,lists:false,scrobble:false};
const tag=crypto.randomUUID(),numericId=1880000002;
let userId:string,connectionId:string,instanceId:string,mediaId:string,absentId:string,generation:string;
const date=(id:number)=>new Date(Date.UTC(2025,0,1)+Math.floor((id-1)/2)*60000).toISOString();
const movie={title:'Durable Trakt history fixture',runtime:90,ids:{trakt:numericId}};
const execute=(id:string,adapter:TraktAdapter,checkpoints=0,attempts=1)=>jobExecution.run({id,attempts,purpose:'scheduled',started:performance.now(),checkpoints},()=>importTraktFromAdapter(userId,connectionId,{adapter,sync}));
async function action(){
  const [row]=await getDb().insert(s.outboxActions).values({userId,connectionId,accountGeneration:generation,kind:'trakt.import',payload:{},state:'running',attempts:1}).returning();
  return row.id;
}
beforeAll(async()=>{
  if(!enabled)return;
  const db=getDb();
  [userId]=(await db.insert(s.users).values({username:`trakt-stage-${tag}`}).returning()).map(row=>row.id);
  [instanceId]=(await db.insert(s.providerInstances).values({provider:'trakt',name:tag,baseUrl:'https://fixture.invalid'}).returning()).map(row=>row.id);
  const [connection]=await db.insert(s.providerConnections).values({userId,instanceId,settings:{sync}}).returning();connectionId=connection.id;generation=connection.accountGeneration;
  mediaId=(await ingestMetadata({provider:'trakt',externalId:String(numericId),kind:'movie',title:movie.title,runtimeMinutes:90})).id;
  absentId=(await ingestMetadata({provider:'trakt',externalId:String(numericId+1),kind:'movie',title:'Absent Trakt history fixture'})).id;
});
afterAll(async()=>{
  if(!enabled)return;
  await getDb().delete(s.users).where(eq(s.users.id,userId));
  await getDb().delete(s.providerInstances).where(eq(s.providerInstances.id,instanceId));
  for(const id of [mediaId,absentId]){await getDb().delete(s.media).where(eq(s.media.id,id));await getDb().delete(s.works).where(eq(s.works.id,id));}
});

run('history pages survive interruption; stale leases roll back effects; apply resumes oldest-first without duplication',async()=>{
  const db=getDb(),id=await action(),all=Array.from({length:205},(_,index)=>({id:205-index,watched_at:date(205-index),movie}));
  const reads:number[]=[];let fail=false;
  const adapter=new TraktAdapter(async(path)=>{
    if(path==='/sync/last_activities')return{all:'stable'};
    const page=Number(new URL(path,'https://fixture.invalid').searchParams.get('page'));reads.push(page);
    if(page===2&&fail)throw new Error('Interrupted staged page');
    return all.slice((page-1)*100,page*100);
  },'client');
  await reconcileProviderValue(userId,connectionId,absentId,'history',{value:true},{source:'trakt'});
  await expect(execute(id,adapter,4)).rejects.toBeInstanceOf(JobYield);
  let [stage]=await db.select().from(s.traktImportStages).where(eq(s.traktImportStages.actionId,id));
  expect(stage).toMatchObject({nextPage:2,phase:'fetching'});
  expect(await db.select().from(s.traktImportRecords).where(eq(s.traktImportRecords.stageId,stage.id))).toHaveLength(100);
  fail=true;await expect(execute(id,adapter)).rejects.toThrow('Interrupted staged page');fail=false;
  expect((await db.select().from(s.trackingState).where(eq(s.trackingState.mediaId,absentId)))[0].watched).toBe(true);
  await expect(execute(id,adapter,4)).rejects.toBeInstanceOf(JobYield);
  await expect(execute(id,adapter,4)).rejects.toBeInstanceOf(JobYield);
  await expect(execute(id,adapter,4)).rejects.toBeInstanceOf(JobYield);
  expect((await db.select().from(s.traktImportStages).where(eq(s.traktImportStages.actionId,id)))[0].phase).toBe('applying');
  await expect(execute(id,adapter,0,2)).rejects.toBeInstanceOf(JobYield);
  expect(await db.select().from(s.trackingEvents).where(eq(s.trackingEvents.mediaId,mediaId))).toHaveLength(0);
  for(let chunks=0;chunks<20;chunks++){
    try{await execute(id,adapter);break;}catch(error){if(!(error instanceof JobYield))throw error;}
  }
  const events=await db.select().from(s.trackingEvents).where(eq(s.trackingEvents.mediaId,mediaId)).orderBy(asc(s.trackingEvents.createdAt));
  const sorted=[...all].sort((a,b)=>a.watched_at.localeCompare(b.watched_at));
  expect(events.map(event=>event.sourceEventId)).toEqual(sorted.map(record=>`${connectionId}:history:${record.id}:${record.watched_at}`));
  expect((await db.select().from(s.trackingState).where(eq(s.trackingState.mediaId,mediaId)))[0].playCount).toBe(205);
  expect((await db.select().from(s.trackingState).where(eq(s.trackingState.mediaId,absentId)))[0].watched).toBe(false);
  expect(reads.filter(page=>page===1)).toHaveLength(1);
  [stage]=await db.select().from(s.traktImportStages).where(eq(s.traktImportStages.actionId,id));
  expect(stage.phase).toBe('done');
  expect(await db.select().from(s.traktImportRecords).where(eq(s.traktImportRecords.stageId,stage.id))).toHaveLength(0);
  await execute(id,adapter);expect(await db.select().from(s.trackingEvents).where(eq(s.trackingEvents.mediaId,mediaId))).toHaveLength(205);
  await db.update(s.outboxActions).set({state:'succeeded'}).where(eq(s.outboxActions.id,id));
  expect(await db.select().from(s.traktImportStages).where(eq(s.traktImportStages.actionId,id))).toHaveLength(0);
},30_000);

run('history rechecks a legacy snapshot and keeps linked watches after a short page', async () => {
  const db = getDb();
  const [person] = await db.insert(s.users).values({ username: `trakt-short-page-${tag}` }).returning();
  try {
    const [account] = await db.insert(s.providerConnections).values({
      userId: person.id, instanceId, externalUserId: 'short-history-fixture', settings: { sync },
    }).returning();
    async function newAction() {
      const [job] = await db.insert(s.outboxActions).values({ userId: person.id,
        connectionId: account.id, accountGeneration: account.accountGeneration, kind: 'trakt.import',
        payload: {}, state: 'running', attempts: 1 }).returning();
      return job.id;
    }
    const record = (id: number) => ({ id, watched_at: date(id), movie });
    let pages = [[record(903), record(902), record(901)]];
    const reads: number[] = [];
    let interrupted = false;
    const adapter = new TraktAdapter(async path => {
      if (path === '/sync/last_activities') return { all: 'same-activity' };
      const page = Number(new URL(path, 'https://fixture.invalid').searchParams.get('page'));
      reads.push(page);
      if (page === 2 && interrupted) throw new Error('Next history page unavailable');
      return pages[page - 1] ?? [];
    }, 'client');
    const execute = (id: string) => jobExecution.run({ id, attempts: 1, purpose: 'scheduled',
      started: performance.now(), checkpoints: 0 }, () => importTraktFromAdapter(person.id, account.id, { adapter, sync }));
    async function finish(id: string) {
      for (let chunk = 0; chunk < 10; chunk++) {
        try { return await execute(id); }
        catch (error) { if (!(error instanceof JobYield)) throw error; }
      }
      throw new Error('The history fixture did not finish.');
    }
    const links = () => db.select({ reference: s.watchProviderLinks.reference, watchId: s.watchProviderLinks.watchId })
      .from(s.watchProviderLinks).where(eq(s.watchProviderLinks.accountId, account.syncAccountId!))
      .orderBy(asc(s.watchProviderLinks.reference));

    await db.insert(s.syncCheckpoints).values({ connectionId: account.id, kind: 'trakt-linked-history',
      scanId: account.accountGeneration, cursor: 'same-activity', completedAt: new Date() });
    await finish(await newAction());
    const original = await links();
    expect(original.map(link => link.reference)).toEqual(['901', '902', '903']);
    expect(original.every(link => link.watchId)).toBe(true);

    const id = await newAction();
    const [partial] = await db.insert(s.traktImportStages).values({ actionId: id,
      connectionId: account.id, accountGeneration: account.accountGeneration, category: 'history',
      activity: 'same-activity', phase: 'cleaning', nextPage: 2, observationStartedAt: new Date() }).returning();
    await db.insert(s.traktImportRecords).values({ stageId: partial.id, ordinal: 0, sortKey: date(903),
      record: record(903), applied: true, observedMediaId: mediaId });
    pages = [[record(903)], [record(901)]];
    reads.length = 0;
    interrupted = true;
    await expect(execute(id)).rejects.toThrow('Next history page unavailable');
    expect(reads).toEqual([1, 2]);
    expect(await links()).toEqual(original);

    interrupted = false;
    await finish(id);
    expect(reads).toEqual([1, 2, 2, 3]);
    expect(await links()).toEqual([original[0], { reference: '902', watchId: null }, original[2]]);
    const watches = await db.select().from(s.trackingEvents).where(eq(s.trackingEvents.userId, person.id));
    expect(watches.map(watch => watch.id).sort()).toEqual([original[0].watchId!, original[2].watchId!].sort());
  } finally {
    await db.delete(s.users).where(eq(s.users.id, person.id));
  }
}, 30_000);

for (const purpose of ['scheduled','manual'] as const)
run(`${purpose} history packs full pages but checkpoints a short page before reading further`,async()=>{
  const db=getDb(),id=await action(),reads:number[]=[];
  const adapter=new TraktAdapter(async path=>{
    if(path==='/sync/last_activities')return {all:'packed'};
    const page=Number(new URL(path,'https://fixture.invalid').searchParams.get('page'));
    reads.push(page);
    if(page>3)throw new Error('Later page interrupted');
    return Array.from({length:page===3?1:250},(_,i)=>({
      id:page*250+i, watched_at:date(page*250+i), movie,
    }));
  },'client');
  try {
    const resume = (checkpoints: number) => jobExecution.run({id,attempts:1,purpose,started:performance.now(),checkpoints},
      () => importTraktFromAdapter(userId,connectionId,{adapter,sync}));
    await expect(resume(4)).rejects.toBeInstanceOf(JobYield);
    expect(reads).toEqual([1,2,3]);
    await expect(resume(0)).rejects.toThrow('Later page interrupted');
    expect(reads).toEqual([1,2,3,4]);
    const [stage]=await db.select().from(s.traktImportStages).where(eq(s.traktImportStages.actionId,id));
    expect(stage).toMatchObject({nextPage:4,phase:'fetching'});
    const [count]=await db.select({n:sql<number>`count(*)::int`}).from(s.traktImportRecords)
      .where(eq(s.traktImportRecords.stageId,stage.id));
    expect(count.n).toBe(501);
  } finally {
    await db.update(s.outboxActions).set({state:'cancelled'}).where(eq(s.outboxActions.id,id));
  }
});

run('changed provider activity preserves a complete positive census before its required recheck',async()=>{
  const db=getDb(),id=await action();let activity='first',pages=0;
  const adapter=new TraktAdapter(async(path)=>{
    if(path==='/sync/last_activities')return{all:activity};
    const page=Number(new URL(path,'https://fixture.invalid').searchParams.get('page'));pages++;
    if(page===1)return Array.from({length:100},(_,index)=>({id:500+index,watched_at:date(500+index),movie}));
    activity='second';return[];
  },'client');
  await expect(execute(id,adapter,4)).rejects.toBeInstanceOf(JobYield);
  await expect(execute(id,adapter,4)).rejects.toBeInstanceOf(JobYield);
  const [stage]=await db.select().from(s.traktImportStages).where(eq(s.traktImportStages.actionId,id));
  expect(stage).toMatchObject({phase:'applying',nextPage:3,restarts:0,activity:expect.stringMatching(/^history-through-empty-page:250:recheck:/)});
  expect(await db.select().from(s.traktImportRecords).where(eq(s.traktImportRecords.stageId,stage.id))).toHaveLength(100);
  expect(pages).toBe(2);
  await db.update(s.outboxActions).set({state:'cancelled'}).where(eq(s.outboxActions.id,id));
  expect(await db.select().from(s.traktImportStages).where(eq(s.traktImportStages.actionId,id))).toHaveLength(0);
});

run('synthetic 2,000-event history completes in bounded chunks and retains every event',async()=>{
  const id=await action(),count=2000,all=Array.from({length:count},(_,index)=>({id:10_000+count-index,watched_at:date(10_000+count-index),movie}));
  let pages=0;
  const adapter=new TraktAdapter(async(path)=>{
    if(path==='/sync/last_activities')return{all:'benchmark-stable'};
    const page=Number(new URL(path,'https://fixture.invalid').searchParams.get('page'));pages++;
    return all.slice((page-1)*100,page*100);
  },'client');
  const durations:number[]=[],started=performance.now();let yields=0,maxPages=0,complete=false;
  for(let chunks=0;chunks<100;chunks++){
    const before=pages,start=performance.now();
    try{await execute(id,adapter);complete=true;}catch(error){if(!(error instanceof JobYield))throw error;yields++;}
    durations.push(performance.now()-start);maxPages=Math.max(maxPages,pages-before);
    if(complete)break;
  }
  expect(complete).toBe(true);expect(pages).toBe(21);expect(maxPages).toBeLessThanOrEqual(5);
  // Each worker slice checkpoints after at most five page reads or 100-record writes.
  expect(yields).toBeGreaterThanOrEqual(Math.floor((pages+Math.ceil(count/100))/5));
  const [events]=await getDb().execute<{count:number}>(sql`select count(*)::int as count from tracking_events where user_id=${userId} and source='trakt' and source_event_id like ${`${connectionId}:history:1____:%`}`);
  expect(events.count).toBe(count);
  const sorted=[...durations].sort((a,b)=>a-b);
  console.info(JSON.stringify({benchmark:'trakt-history-2000',elapsedMs:Math.round(performance.now()-started),chunks:durations.length,yields,historyPageCalls:pages,maxPageCallsPerChunk:maxPages,medianChunkMs:Math.round(sorted[Math.floor(sorted.length/2)]),maxChunkMs:Math.round(Math.max(...durations))}));
  await getDb().update(s.outboxActions).set({state:'succeeded'}).where(eq(s.outboxActions.id,id));
},90_000);

run('repeated activity changes back off with a fresh fence and a stable retry can converge',async()=>{
  const db=getDb(),id=await action();let version=0,changing=true;
  const adapter=new TraktAdapter(async(path)=>path==='/sync/last_activities'?{all:String(changing?++version:version)}:[],'client');
  let backedOff=false;
  for(let chunk=0;chunk<32&&!backedOff;chunk++){
    try{await execute(id,adapter,4);}
    catch(error){if(error instanceof JobYield)continue;expect(error).toMatchObject({message:expect.stringContaining('changed repeatedly')});backedOff=true;}
  }
  expect(backedOff).toBe(true);
  const [stage]=await db.select().from(s.traktImportStages).where(eq(s.traktImportStages.actionId,id));
  expect(stage).toMatchObject({phase:'fetching',nextPage:1,restarts:0,activity:expect.stringMatching(new RegExp(`:${version}$`))});
  expect((await db.select().from(s.trackingState).where(eq(s.trackingState.mediaId,mediaId)))[0].watched).toBe(true);
  changing=false;
  for(let chunk=0;chunk<10;chunk++){
    try{await execute(id,adapter);break;}catch(error){if(!(error instanceof JobYield))throw error;}
  }
  expect((await db.select().from(s.traktImportStages).where(eq(s.traktImportStages.actionId,id)))[0].phase).toBe('done');
  await db.update(s.outboxActions).set({state:'succeeded'}).where(eq(s.outboxActions.id,id));
});

run('staging is removed on reconnect, connection deletion and terminal-only retention',async()=>{
  const db=getDb();
  const seed=async(id:string)=>{
    const [stage]=await db.insert(s.traktImportStages).values({actionId:id,connectionId,accountGeneration:generation,category:'history',activity:'stable'}).returning();
    await db.insert(s.traktImportRecords).values({stageId:stage.id,ordinal:0,sortKey:'',record:{movie}});return stage;
  };
  let id=await action();await seed(id);
  await db.update(s.providerConnections).set({status:'disconnected'}).where(eq(s.providerConnections.id,connectionId));
  expect(await db.select().from(s.traktImportStages)).toHaveLength(0);expect(await db.select().from(s.traktImportRecords)).toHaveLength(0);
  await db.update(s.providerConnections).set({status:'connected'}).where(eq(s.providerConnections.id,connectionId));
  await db.update(s.outboxActions).set({state:'cancelled'}).where(eq(s.outboxActions.id,id));
  id=await action();await seed(id);
  generation=crypto.randomUUID();
  await db.update(s.providerConnections).set({accountGeneration:generation}).where(eq(s.providerConnections.id,connectionId));
  expect(await db.select().from(s.traktImportStages)).toHaveLength(0);
  const adapter=new TraktAdapter(async()=>({all:'stable'}),'client');
  await expect(execute(id,adapter)).rejects.toThrow('execution changed');
  await db.update(s.outboxActions).set({state:'cancelled'}).where(eq(s.outboxActions.id,id));
  id=await action();const stage=await seed(id);
  await db.update(s.traktImportStages).set({updatedAt:sql`now()-interval '31 days'`}).where(eq(s.traktImportStages.id,stage.id));
  await pruneTransientRecords();expect(await db.select().from(s.traktImportStages)).toHaveLength(1);
  for(const state of ['pending','failed'] as const){
    await db.update(s.outboxActions).set({state}).where(eq(s.outboxActions.id,id));
    await pruneTransientRecords();expect(await db.select().from(s.traktImportStages)).toHaveLength(1);
  }
  await db.update(s.outboxActions).set({state:'cancelled'}).where(eq(s.outboxActions.id,id));
  await pruneTransientRecords();expect(await db.select().from(s.traktImportStages)).toHaveLength(0);
  id=await action();await seed(id);
  await db.delete(s.providerConnections).where(eq(s.providerConnections.id,connectionId));
  expect(await db.select().from(s.traktImportStages)).toHaveLength(0);expect(await db.select().from(s.traktImportRecords)).toHaveLength(0);
});

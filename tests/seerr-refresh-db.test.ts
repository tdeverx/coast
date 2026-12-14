import { importCost } from './support/import-cost';
import {afterAll,afterEach,beforeAll,expect,spyOn,test} from 'bun:test';
import {and,eq,sql} from 'drizzle-orm';
import {getDb} from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import * as catalogue from '../src/lib/catalogue/service.server';
import {SeerrAdapter,SeerrPermission} from '../src/lib/providers/seerr/adapter.server';
import * as accountModule from '../src/lib/providers/seerr/connection.server';
import {type getSeerr,type SeerrAccountScope} from '../src/lib/providers/seerr/connection.server';
import {refreshRequests} from '../src/lib/providers/seerr/requests.server';
import {requestPlaybackCandidates} from '../src/lib/providers/seerr/playback-readiness.server';
import {jobExecution,JobYield} from '../src/lib/server/queue/execution';
import {ProviderHttpError} from '../src/lib/server/security/provider-fetch';
import * as providerFetch from '../src/lib/server/security/provider-fetch';
import * as jellyfinAccount from '../src/lib/providers/jellyfin/connection.server';
import {JellyfinAdapter} from '../src/lib/providers/jellyfin/adapter.server';
import {encryptCredential} from '../src/lib/server/security/credentials';
import {mediaViewsForIds,nextPlayable} from '../src/lib/server/queries/media';
import {requestList} from '../src/lib/server/queries/requests';

const enabled=process.env.COAST_DB_TEST==='1',run=enabled?test:test.skip;
let scope:SeerrAccountScope,instance:typeof s.providerInstances.$inferSelect,connection:typeof s.providerConnections.$inferSelect,mediaId:string;
let restoreAccount=()=>{};
afterEach(()=>restoreAccount());
const account={id:42,permissions:SeerrPermission.REQUEST},old=new Date('2000-01-01T00:00:00Z');
beforeAll(async()=>{
 if(!enabled)return;const db=getDb(),tag=crypto.randomUUID();
 const [user]=await db.insert(s.users).values({username:`seerr-refresh-${tag}`}).returning();
 const [linkedInstance]=await db.insert(s.providerInstances).values({provider:'jellyfin',name:tag,baseUrl:'https://fixture.invalid'}).returning();
 [instance]=await db.insert(s.providerInstances).values({provider:'seerr',name:tag,baseUrl:'https://fixture.invalid',linkedMediaInstanceId:linkedInstance.id}).returning();
 const [linked]=await db.insert(s.providerConnections).values({userId:user.id,instanceId:linkedInstance.id,externalUserId:tag}).returning();
 [connection]=await db.insert(s.providerConnections).values({userId:user.id,instanceId:instance.id,externalUserId:'42'}).returning();
 scope={userId:user.id,instanceId:instance.id,connectionId:connection.id,accountGeneration:connection.accountGeneration,externalUserId:'42',linkedInstanceId:linkedInstance.id,linkedConnectionId:linked.id,linkedGeneration:linked.accountGeneration,linkedExternalUserId:tag};
 mediaId=(await catalogue.ingestMetadata({provider:'tmdb',externalId:'1992000002',kind:'movie',title:'Seerr refresh fixture'})).id;
});
afterAll(async()=>{
 if(!enabled||!scope)return;const db=getDb();await db.delete(s.users).where(eq(s.users.id,scope.userId));await db.delete(s.providerInstances).where(eq(s.providerInstances.id,scope.instanceId));await db.delete(s.providerInstances).where(eq(s.providerInstances.id,scope.linkedInstanceId));await db.delete(s.works).where(eq(s.works.id,mediaId));
});
async function fixture(total:number,listed=total,options:{partial?:boolean;status?:number;mediaStatus?:number;createdAt?:Record<number,string>;details?:(id:number)=>Promise<void>}={}){
 const db=getDb();
 await db.delete(s.outboxActions).where(eq(s.outboxActions.userId,scope.userId));await db.delete(s.mediaRequests).where(eq(s.mediaRequests.userId,scope.userId));
 await db.update(s.providerConnections).set({settings:{}}).where(eq(s.providerConnections.id,connection.id));
 if(total)await db.insert(s.mediaRequests).values(Array.from({length:total},(_,index)=>({userId:scope.userId,instanceId:scope.instanceId,mediaId,externalId:String(index+1),state:'pending' as const,updatedAt:old})));
 const [action]=await db.insert(s.outboxActions).values({userId:scope.userId,connectionId:connection.id,kind:'seerr.sync',state:'running',attempts:1,payload:{}}).returning();
 const pages:number[]=[],details:number[]=[];
 let injectPartial=options.partial;
 const adapter=new SeerrAdapter(async path=>{
  const url=new URL(path,'https://fixture.invalid');
  if(url.pathname.endsWith('/request')){
   const offset=Number(url.searchParams.get('skip'));pages.push(offset);
   if(injectPartial){injectPartial=false;jobExecution.getStore()!.started=performance.now()-10001;}
   return {results:Array.from({length:Math.max(0,Math.min(100,listed-offset))},(_,index)=>({id:offset+index+1,status:options.status??1,requestedBy:{id:42},
    createdAt:options.createdAt?.[offset+index+1],
    ...(options.mediaStatus?{media:{id:1,tmdbId:1992000002,status:options.mediaStatus}}:{})}))};
  }
  const id=Number(url.pathname.split('/').at(-1));details.push(id);await options.details?.(id);return{id,status:1,requestedBy:{id:42}};
 },'fixture',42);
 const resolve:typeof getSeerr=async()=>({adapter,scope,instance,connection,account,linkedJellyfinUserId:scope.linkedExternalUserId});
 const accountSpy=spyOn(accountModule,'getSeerr').mockImplementation(resolve);restoreAccount=()=>accountSpy.mockRestore();
 const execute=()=>jobExecution.run({id:action.id,attempts:1,purpose:'scheduled',started:performance.now(),checkpoints:0},()=>refreshRequests(scope.userId,scope.instanceId,{connectionId:connection.id,accountGeneration:connection.accountGeneration}));
 const checkpoint=async()=>{const [row]=await db.select().from(s.outboxActions).where(eq(s.outboxActions.id,action.id));return row.payload._checkpoint as Record<string,unknown>;};
 return {action,pages,details,execute,checkpoint};
}
run('Seerr scan yields after five pages and resumes with constant-size cursor and unchanged visible timestamps',async()=>{
 const db=getDb(),f=await fixture(600);
 await expect(f.execute()).rejects.toBeInstanceOf(JobYield);
 expect(f.pages).toEqual([0,100,200,300,400]);const point=await f.checkpoint();expect(point.offset).toBe(500);expect(JSON.stringify(point).length).toBeLessThan(300);
 expect(await db.select().from(s.providerJobSnapshots).where(eq(s.providerJobSnapshots.actionId,f.action.id))).toHaveLength(0);
 const [before]=await db.select().from(s.providerConnections).where(eq(s.providerConnections.id,connection.id));expect(before.settings.requestsVerifiedAt).toBeUndefined();
 await f.execute();expect(f.pages).toEqual([0,100,200,300,400,500,600]);expect(f.details).toEqual([]);
 const requests=await db.select().from(s.mediaRequests).where(eq(s.mediaRequests.userId,scope.userId));expect(requests).toHaveLength(600);expect(requests.every(request=>request.updatedAt.getTime()===old.getTime())).toBe(true);
 expect(new Set(requests.map(request=>request.observedScanId))).toEqual(new Set([String(point.scanId)]));expect((await f.checkpoint()).phase).toBe('complete');
 const [after]=await db.select().from(s.providerConnections).where(eq(s.providerConnections.id,connection.id));expect(typeof after.settings.requestsVerifiedAt).toBe('string');
});

run('Seerr creation dates repair imported requests and order the pending segment without changing status timestamps',async()=>{
 const db=getDb();
 const imported=new Date('2026-01-06T12:00:00Z'), submitted=new Date('2023-01-06T12:00:00Z');
 const dates={1:'2020-01-06T12:00:00.000Z',2:'2023-01-07T12:00:00.000Z',3:'unknown',4:'2019-01-06T12:00:00.000Z'};
 const f=await fixture(3,4,{mediaStatus:1,createdAt:dates});
 const owner=eq(s.mediaRequests.userId,scope.userId);
 await db.update(s.mediaRequests).set({createdAt:imported}).where(owner);
 await db.update(s.mediaRequests).set({createdAt:submitted}).where(and(owner,eq(s.mediaRequests.externalId,'2')));
 const before=await db.select({id:s.notifications.id}).from(s.notifications).where(eq(s.notifications.userId,scope.userId));
 const [work]=await db.select().from(s.media).where(eq(s.media.id,mediaId));
 const resolve=spyOn(catalogue,'importTmdb').mockResolvedValue(work);
 try { await f.execute(); expect(resolve).not.toHaveBeenCalled(); } finally { resolve.mockRestore(); }
 const result=await requestList(scope.userId,1,undefined,{state:'pending',summarizeStates:true});
 expect(result.requests.map(request=>[request.externalId,request.createdAt])).toEqual([
  ['3',imported],['2',submitted],['1',new Date(dates[1])],['4',new Date(dates[4])],
 ]);
 expect(result.requests.slice(0,3).map(request=>request.updatedAt)).toEqual([old,old,old]);
 expect(result.availableStates).toEqual(['pending']);
 expect(await db.select({id:s.notifications.id}).from(s.notifications).where(eq(s.notifications.userId,scope.userId))).toEqual(before);
});

run('a catalogue-only request stays in progress until a mapped Jellyfin stream passes the playback probe',async()=>{
 const db=getDb(),f=await fixture(1,1,{status:2,mediaStatus:5});
 const [linkedInstance]=await db.select().from(s.providerInstances).where(eq(s.providerInstances.id,scope.linkedInstanceId));
 const [linked]=await db.select().from(s.providerConnections).where(eq(s.providerConnections.id,scope.linkedConnectionId));
 const externalId=crypto.randomUUID().replaceAll('-','');
 const [mapped]=await db.insert(s.providerItems).values({instanceId:linkedInstance.id,externalId,kind:'movie',mediaId}).returning();
 const [source]=await db.insert(s.availability).values({userId:scope.userId,connectionId:linked.id,providerItemId:mapped.id,mediaId,sourceId:'source',state:'available'}).returning();
 const credentials=await encryptCredential(JSON.stringify({accessToken:'fixture-jellyfin-token'}));
 let playbackReads=0,headReads=0,hasTrack=false,headStatus=404,replaceOnProbe=false;
 const adapter=new JellyfinAdapter(async (path,init)=>{
  if(path==='/System/Info/Public')return {Id:linkedInstance.id,ServerName:'Fixture',Version:'10.11',ProductName:'Jellyfin Server'};
  expect(path).toBe('/Items/'+externalId+'/PlaybackInfo');
  expect(JSON.parse(String(init?.body))).toMatchObject({UserId:linked.externalUserId,AutoOpenLiveStream:false});
  playbackReads++;
  return hasTrack?{MediaSources:[{Id:'source',Container:'mp4',SupportsDirectPlay:true,MediaStreams:[{Index:0,Type:'Video',Codec:'h264'}]}]}:{MediaSources:[]};
 },scope.userId);
 const jellyfin=spyOn(jellyfinAccount,'getJellyfin').mockResolvedValue({instance:linkedInstance,connection:{...linked,credentials},adapter});
 const relay=spyOn(providerFetch,'secureProviderFetch').mockImplementation(async (_config,path,options,transport)=>{
  headReads++;
  expect(options?.method).toBe('HEAD');
  expect(transport?.stream).toBeUndefined();
  expect(path).toBe('/Videos/'+externalId+'/stream?static=true&MediaSourceId=source');
  if (replaceOnProbe) {
   replaceOnProbe=false;
   await db.update(s.availability).set({verifiedAt:sql`${s.availability.verifiedAt} + interval '1 second'`}).where(eq(s.availability.id,source.id));
  }
  return new Response(null,{status:headStatus,headers:{'Content-Type':'video/mp4'}});
 });
 const read=async()=> (await db.select().from(s.mediaRequests).where(eq(s.mediaRequests.userId,scope.userId)))[0];
 const noticeCount=async()=> (await db.select().from(s.notifications).where(and(eq(s.notifications.userId,scope.userId),eq(s.notifications.sourceKey,`seerr:${scope.instanceId}:1:playable`)))).length;
 try{
  await f.execute();
  expect(await read()).toMatchObject({state:'processing',playbackVerifiedSourceId:null});
  expect(await noticeCount()).toBe(0);
  expect(headReads).toBe(0);
  const [pending]=await mediaViewsForIds(scope.userId,[mediaId]);
  expect(pending).toMatchObject({available:true,playbackPending:true});
  expect(await nextPlayable(scope.userId,pending)).toBeNull();

  hasTrack=true;
  await refreshRequests(scope.userId,scope.instanceId);
  expect(headReads).toBe(1);
  expect((await read()).state).toBe('processing');
  expect(await noticeCount()).toBe(0);
  headStatus=200;
  replaceOnProbe=true;
  await refreshRequests(scope.userId,scope.instanceId);
  expect(await read()).toMatchObject({state:'processing',playbackVerifiedSourceId:null});
  expect(await noticeCount()).toBe(0);
  expect((await mediaViewsForIds(scope.userId,[mediaId]))[0].playbackPending).toBe(true);

  await refreshRequests(scope.userId,scope.instanceId);
  expect(await read()).toMatchObject({state:'available',playbackVerifiedSourceId:source.id});
  expect(await noticeCount()).toBe(1);
  expect((await mediaViewsForIds(scope.userId,[mediaId]))[0].playbackPending).toBeUndefined();
  await db.insert(s.availability).values(['alternate-a','alternate-b','alternate-c'].map(sourceId => ({
   userId:scope.userId,connectionId:linked.id,providerItemId:mapped.id,mediaId,sourceId,state:'available' as const,
  })));
  await refreshRequests(scope.userId,scope.instanceId);
  expect(await read()).toMatchObject({state:'available',playbackVerifiedSourceId:source.id});
  expect(playbackReads).toBe(4);
  expect(headReads).toBe(3);
  expect(await noticeCount()).toBe(1);
  const localSources=await db.select().from(s.availability).where(eq(s.availability.providerItemId,mapped.id));
  expect(localSources.find(row=>row.id===source.id)?.source.coastPlaybackProbedAt).toEqual(expect.any(String));
  const nextRead=()=>requestPlaybackCandidates(scope,[{ requestId:1, mediaId, seasons:[], is4k:false, previousId:null }]);
  const unprobed=(await nextRead()).get(1)!;
  expect(unprobed.map(row=>row.id)).not.toContain(source.id);
  await db.update(s.availability).set({source:{coastPlaybackProbedAt:new Date(Date.now()+60000).toISOString()}})
   .where(and(eq(s.availability.providerItemId,mapped.id),sql`${s.availability.id}<>${source.id}`));
  expect((await nextRead()).get(1)?.[0].id).toBe(source.id);
 }finally{jellyfin.mockRestore();relay.mockRestore();}
});
run('a slow partial page retains only that bounded page and resumes without refetching it',async()=>{
 const db=getDb(),f=await fixture(100,100,{partial:true});
 await expect(f.execute()).rejects.toBeInstanceOf(JobYield);expect((await f.checkpoint()).next).toBe(1);expect(f.pages).toEqual([0]);
 const [snapshot]=await db.select().from(s.providerJobSnapshots).where(eq(s.providerJobSnapshots.actionId,f.action.id));expect((snapshot.data.results as unknown[]).length).toBe(100);
 await f.execute();expect(f.pages).toEqual([0,100]);expect(await db.select().from(s.providerJobSnapshots).where(eq(s.providerJobSnapshots.actionId,f.action.id))).toHaveLength(0);
 expect((await f.checkpoint()).phase).toBe('complete');
});
run('missing requests require individual 404 and a retryable failure cannot publish freshness',async()=>{
 const db=getDb();let fail=true;
 const f=await fixture(2,0,{details:async id=>{if(id===1)throw new ProviderHttpError(404);if(fail)throw new ProviderHttpError(429,30);}});
 await expect(f.execute()).rejects.toBeInstanceOf(ProviderHttpError);
 expect((await f.checkpoint()).phase).toBe('missing');
 const [accountBefore]=await db.select().from(s.providerConnections).where(eq(s.providerConnections.id,connection.id));expect(accountBefore.settings.requestsVerifiedAt).toBeUndefined();
 const [retained]=await db.select().from(s.mediaRequests).where(and(eq(s.mediaRequests.userId,scope.userId),eq(s.mediaRequests.externalId,'2')));expect(retained.state).toBe('pending');
 fail=false;await f.execute();
 const requests=await db.select().from(s.mediaRequests).where(eq(s.mediaRequests.userId,scope.userId));expect(requests.find(request=>request.externalId==='1')?.state).toBe('cancelled');expect(requests.find(request=>request.externalId==='2')?.state).toBe('pending');expect((await f.checkpoint()).phase).toBe('complete');
});
run('a replaced attempt cannot stamp a request page or its checkpoint',async()=>{
 const db=getDb(),f=await fixture(100,100,{partial:true});
 await expect(f.execute()).rejects.toBeInstanceOf(JobYield);
 await db.update(s.outboxActions).set({attempts:2}).where(eq(s.outboxActions.id,f.action.id));
 const [before]=await db.select({count:sql<number>`count(*)::int`}).from(s.mediaRequests).where(and(eq(s.mediaRequests.userId,scope.userId),sql`${s.mediaRequests.observedScanId} is not null`));
 await expect(f.execute()).rejects.toBeInstanceOf(JobYield);
 const [after]=await db.select({count:sql<number>`count(*)::int`}).from(s.mediaRequests).where(and(eq(s.mediaRequests.userId,scope.userId),sql`${s.mediaRequests.observedScanId} is not null`));
 expect(after.count).toBe(before.count);expect((await f.checkpoint()).next).toBe(1);
});

run('manual Seerr review refreshes a page of conflicts once and preserves unchanged evidence',async()=>{
 const db=getDb(),f=await fixture(80);
 const requests=await db.select().from(s.mediaRequests).where(eq(s.mediaRequests.userId,scope.userId));
 const [same]=await db.insert(s.syncValues).values(requests.map((request,index)=>({
  connectionId:connection.id,mediaId,category:'request:'+request.id,conflict:true,
  agreed:{value:'approved'},remote:{value:index===0?'pending':'approved'},updatedAt:old,
 }))).returning();
 try{
  const calls=await importCost('Seerr 80 manual reviews',f.execute);
  const pending=await db.select().from(s.syncValues).where(eq(s.syncValues.connectionId,connection.id));
  expect(pending).toHaveLength(80);
  expect(pending.every(row=>row.conflict&&row.remote.value==='pending'&&row.agreed?.value==='approved')).toBe(true);
  expect(pending.find(row=>row.id===same.id)?.updatedAt).toEqual(old);
  expect((await f.checkpoint()).phase).toBe('complete');
  expect(calls).toBeLessThan(100);
 }finally{await db.delete(s.syncValues).where(eq(s.syncValues.connectionId,connection.id));}
});

run('status notifications and the page checkpoint roll back and resume together',async()=>{
 const db=getDb(),f=await fixture(1,1,{status:2});
 await db.execute(sql`create function reject_fixture_notice() returns trigger language plpgsql as $$begin raise exception 'fixture notification failure'; end;$$`);
 await db.execute(sql`create trigger reject_fixture_notice before insert on notifications for each row execute function reject_fixture_notice()`);
 try {
  await expect(f.execute()).rejects.toThrow('Failed query: INSERT INTO notifications');
  const [request]=await db.select().from(s.mediaRequests).where(eq(s.mediaRequests.userId,scope.userId));
  expect(request.state).toBe('pending');expect(request.observedScanId).toBeNull();
  expect((await f.checkpoint()).offset).toBe(0);expect((await f.checkpoint()).next).toBe(0);
 } finally {
  await db.execute(sql`drop trigger reject_fixture_notice on notifications`);
  await db.execute(sql`drop function reject_fixture_notice()`);
 }
 await f.execute();
 const [request]=await db.select().from(s.mediaRequests).where(eq(s.mediaRequests.userId,scope.userId));
 expect(request.state).toBe('approved');expect((await f.checkpoint()).phase).toBe('complete');
 const notices=await db.select().from(s.notifications).where(and(eq(s.notifications.userId,scope.userId),eq(s.notifications.sourceKey,`seerr:${scope.instanceId}:1:approved`)));
 expect(notices).toHaveLength(1);expect(notices[0].data?.workId).toBe(mediaId);
});
run('a missing old request cannot cancel its replacement identity',async()=>{
 const db=getDb();
 const f=await fixture(1,0,{details:async()=>{
  await db.update(s.mediaRequests).set({externalId:'1001'}).where(eq(s.mediaRequests.userId,scope.userId));
  throw new ProviderHttpError(404);
 }});
 await f.execute();
 const [request]=await db.select().from(s.mediaRequests).where(eq(s.mediaRequests.userId,scope.userId));
 expect(request.externalId).toBe('1001');expect(request.state).toBe('pending');expect((await f.checkpoint()).phase).toBe('complete');
});

run('a page of changed requests commits in bulk with individual notifications', async () => {
 const f=await fixture(80,80,{status:2});
 const calls=await importCost('Seerr 80 approvals',f.execute);
 const rows=await getDb().select().from(s.mediaRequests).where(eq(s.mediaRequests.userId,scope.userId));
 expect(rows.filter(row=>row.state==='approved' && row.observedScanId)).toHaveLength(80);
 expect((await f.checkpoint()).phase).toBe('complete');
 const notices=await getDb().select({key:s.notifications.sourceKey}).from(s.notifications)
   .where(and(eq(s.notifications.userId,scope.userId),sql`${s.notifications.sourceKey} like ${'seerr:'+scope.instanceId+':%:approved'}`));
 expect(new Set(notices.map(n=>n.key))).toEqual(new Set(rows.map(row=>`seerr:${scope.instanceId}:${row.externalId}:approved`)));
 expect(calls).toBeLessThan(100);
});

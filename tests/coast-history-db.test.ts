import {expect,spyOn,test} from 'bun:test';
import {and,eq} from 'drizzle-orm';
import {getDb} from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import {ingestMetadata} from '../src/lib/catalogue/service.server';
import {track} from '../src/lib/core/tracking/service.server';
import {previewHistory} from '../src/lib/sync/history-preview.server';
import {executeJellyfinUserState} from '../src/lib/sync/jellyfin.server';
import {jellyfinCatalogueIdentity} from '../src/lib/catalogue/tmdb-match.server';
import {JellyfinAdapter} from '../src/lib/providers/jellyfin/adapter.server';
import {updateJellyfinReconciliation} from '../src/lib/providers/jellyfin/connection.server';
import {initialTraktSync} from '../src/lib/providers/trakt/access';
import * as trakt from '../src/lib/providers/trakt/connection.server';
import {TraktAdapter} from '../src/lib/providers/trakt/adapter.server';
import {executeTraktExport} from '../src/lib/sync/trakt-export.server';
import {enqueueJellyfinIntents,enqueueSyncValueInTransaction} from '../src/lib/sync/changes.server';

const run=process.env.COAST_DB_TEST==='1'?test:test.skip;
const day=(n:number)=>new Date(Date.UTC(2024,0,n)).toISOString();
const guid=()=>crypto.randomUUID().replaceAll('-','');
async function setup(provider:'jellyfin'|'trakt'){
 const db=getDb();
 const [user]=await db.insert(s.users).values({username:guid()}).returning();
 const [instance]=await db.insert(s.providerInstances).values({name:provider,provider,serverIdentity:guid(),baseUrl:'https://fixture.invalid'}).returning();
 const [connection]=await db.insert(s.providerConnections).values({userId:user.id,externalUserId:guid(),username:'QA',
  instanceId:instance.id,settings:provider==='jellyfin'?{reconcileTracking:false}:{traktSync:initialTraktSync()}}).returning();
 const movie=await ingestMetadata({provider:'trakt',kind:'movie',title:'One',externalId:'177'});
 const watch=(n:number)=>track(user.id,{mediaId:movie.id,action:'watch',occurredAt:day(n),rewatch:n>1,
   ...(n===1?{acknowledged:true}:{source:'jellyfin' as const})});
 await watch(1);
 const generation=connection.accountGeneration;
 const preview=()=>previewHistory(user.id,connection.id,generation);
 const current=async()=>(await db.select().from(s.providerConnections).where(eq(s.providerConnections.id,connection.id)))[0];
 return {db,user,instance,connection,movie,watch,preview,current,generation};
}

for(const scenario of ['lost reply','resume','existing','empty'] as const)run('Coast summary protects Jellyfin '+scenario,async()=>{
 const {db,user,instance,connection,movie,watch,preview,current,generation}=await setup('jellyfin');
 const externalId=guid();
 const data={ItemId:externalId,Key:guid(),Played:scenario==='existing',IsFavorite:true,PlayCount:scenario==='existing'?2:0,
   PlaybackPositionTicks:scenario==='resume'?10000000:0,LastPlayedDate:scenario==='existing'?day(2):undefined};
 let writes=0;
 const adapter=new JellyfinAdapter(async(path,init)=>{
  if(path==='/Users/Me')return {Id:connection.externalUserId,ServerId:instance.serverIdentity,Policy:{}};
  if(path.startsWith('/Items?'))return {Items:[{Id:externalId,Type:'Movie',Name:'One',UserData:data}],TotalRecordCount:1,StartIndex:0};
  if(init?.method==='POST'){
    writes++;
    Object.assign(data,JSON.parse(String(init.body)),{Key:externalId});
    if(scenario==='lost reply')throw new Error('response dropped');
    return {};
  }
  throw new Error('Unexpected request');
 },user.id,'fixture');
 const [item]=await adapter.items(connection.externalUserId!,[externalId]);
 await db.insert(s.externalIds).values({mediaId:movie.id,mediaKind:'movie',provider:'jellyfin:'+instance.id,externalId});
 const [mapping]=await db.insert(s.providerItems).values({instanceId:instance.id,mediaId:movie.id,externalId,kind:'movie',
   snapshot:{catalogueMatch:jellyfinCatalogueIdentity(item)}}).returning();
 await db.insert(s.availability).values({userId:user.id,connectionId:connection.id,providerItemId:mapping.id,mediaId:movie.id,state:'available'});
 await db.transaction(tx=>enqueueSyncValueInTransaction(tx,user.id,movie.id,'history',{value:true},crypto.randomUUID()));
 expect(await db.select().from(s.reconciliationIntents).where(eq(s.reconciliationIntents.connectionId,connection.id))).toHaveLength(0);
 const enable=(previewId:string)=>updateJellyfinReconciliation(user.id,connection.id,{enabled:true,accountGeneration:generation,previewId});
 const first=await preview();
 await watch(2);
 await expect(enable(first.id)).rejects.toThrow('history changed');
 const ready=await preview();
 expect(ready.eligible).toBe(1);
 await enable(ready.id);
 const [intent]=await db.insert(s.reconciliationIntents).values({connectionId:connection.id,workId:movie.id,category:'history',value:{value:true}}).returning();
 await db.transaction(tx=>enqueueJellyfinIntents(tx,user.id,connection.id,[intent]));
 const [job]=await db.select().from(s.outboxActions).where(and(eq(s.outboxActions.connectionId,connection.id),eq(s.outboxActions.kind,'jellyfin.reconcile')));
 expect(job.payload.previewId).toBe(ready.id);
 const deliver=async()=>executeJellyfinUserState(user.id,connection.id,job.payload,{adapter,instance,connection:await current()});
 if(scenario==='lost reply')await expect(deliver()).rejects.toThrow('response dropped');
 const result=await deliver();
 expect(result?.review).toBe(scenario==='resume'?1:0);
 await deliver();
 expect(writes).toBe(scenario==='lost reply'||scenario==='empty'?1:0);
 if(scenario!=='resume')expect(data).toMatchObject({Played:true,PlayCount:2,LastPlayedDate:day(2),IsFavorite:true});
 else expect(data.PlaybackPositionTicks).toBe(10000000);
 await updateJellyfinReconciliation(user.id,connection.id,{enabled:false,accountGeneration:generation});
 await expect(enable(ready.id)).rejects.toThrow('Preview');
 expect((await current()).settings.reconcileTracking).toBe(false);
});

for(const collision of [true,false])run('Coast Trakt preview across sources, unrelated history '+collision,async()=>{
 const {db,user,instance,connection,watch,preview,current,generation}=await setup('trakt');
 await db.insert(s.syncAccounts).values([1,2].map(()=>({userId:user.id,instanceId:instance.id,provider:'trakt',serverIdentity:instance.serverIdentity!,externalUserId:guid()})));
 await watch(2);
 const sync=initialTraktSync();
 sync.export.history=true;
 const save=(previewId?:string)=>trakt.updateSyncPreferences(user.id,connection.id,{traktSync:sync,accountGeneration:generation,previewId});
 await expect(save()).rejects.toThrow('Preview');
 const ready=await preview();
 expect(ready.eligible).toBe(2);
 await save(ready.id);
 const [job]=await db.select().from(s.outboxActions).where(and(eq(s.outboxActions.connectionId,connection.id),eq(s.outboxActions.compactionKey,'trakt-history-backfill')));
 const movie={title:'One',ids:{trakt:177}};
 const plays=collision?[{movie,id:1,watched_at:day(9)}]:[];
 let writes=0;
 const adapter=new TraktAdapter(async(path,init)=>{
   const url=new URL(path,'https://fixture.invalid');
   if(path==='/users/settings')return {user:{username:'QA',ids:{uuid:connection.externalUserId}}};
   if(url.pathname==='/search/trakt/177')return [{movie}];
   if(path==='/sync/last_activities')return {all:day(10)};
   if(init?.method==='POST'){
     const body=JSON.parse(String(init.body));
     plays.push({movie,id:++writes+10,watched_at:body.movies[0].watched_at});
     return {added:{movies:1},not_found:{}};
   }
   if(url.pathname.startsWith('/sync/history')){
    const start=url.searchParams.get('start_at');
    return url.searchParams.get('page')==='1'?plays.filter(p=>!start||p.watched_at===start):[];
   }
   throw new Error('Unexpected request');
 },'fixture');
 const mock=spyOn(trakt,'getTrakt').mockResolvedValue({adapter,instance,connection:await current(),sync:sync.export});
 try{
   await executeTraktExport(user.id,connection.id,job.payload);
   await executeTraktExport(user.id,connection.id,job.payload);
   expect(writes).toBe(collision?0:2);
   expect(plays.map(row=>row.watched_at)).toEqual(collision?[day(9)]:[day(1),day(2)]);
   const conflicts=await db.select().from(s.syncValues).where(and(eq(s.syncValues.connectionId,connection.id),eq(s.syncValues.conflict,true)));
   expect(conflicts).toHaveLength(collision?1:0);
 }finally{mock.mockRestore();}
});

run('preview replaces unapproved Trakt backfills without losing uncertain deliveries', async () => {
 const {db,user,connection,preview,generation}=await setup('trakt');
 const sync=initialTraktSync();
 sync.export.history=true;
 await db.update(s.providerConnections).set({settings:{traktSync:sync}}).where(eq(s.providerConnections.id,connection.id));
 const key='trakt-history-backfill';
 const scope={userId:user.id,connectionId:connection.id,accountGeneration:generation,kind:'trakt.export'};
 await db.insert(s.outboxActions).values((['pending','failed'] as const).map(state=>({
   ...scope,state,compactionKey:key,payload:{category:'history',backfill:true},
 })));
 const [marker]=await db.insert(s.syncCheckpoints).values({
   connectionId:connection.id,kind:'trakt-write:movie:177:1704067200000',cursor:'uncertain',
 }).returning();
 const ready=await preview();
 const save=()=>trakt.updateSyncPreferences(user.id,connection.id,{traktSync:sync,accountGeneration:generation,previewId:ready.id});
 await save();
 await expect(save()).rejects.toThrow('Preview');
 const jobs=await db.select().from(s.outboxActions).where(and(eq(s.outboxActions.connectionId,connection.id),eq(s.outboxActions.compactionKey,key)));
 expect(jobs.filter(job=>job.state==='cancelled')).toHaveLength(2);
 expect(jobs.filter(job=>job.state!=='cancelled').map(job=>[job.state,job.payload.previewId])).toEqual([['pending',ready.id]]);
 expect(await db.select().from(s.syncCheckpoints).where(and(eq(s.syncCheckpoints.connectionId,connection.id),eq(s.syncCheckpoints.kind,marker.kind)))).toEqual([marker]);
});

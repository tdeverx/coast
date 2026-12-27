import {afterAll,beforeAll,describe,expect,test} from 'bun:test';
import {eq,inArray} from 'drizzle-orm';
import {getDb,closeDb} from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import {getConfig} from '../src/lib/server/config';
import {libraryContent,libraryImportStatus} from '../src/lib/server/queries/library-content';
import {load as loadLibraryPage} from '../src/routes/(classic)/library/+page.server';

const target=process.env.TEST_DATABASE_URL;
describe.skipIf(!target)('action Library container counts and pagination',()=>{
 const owner=crypto.randomUUID(),other=crypto.randomUUID(),track=crypto.randomUUID(),issue=crypto.randomUUID();
 const lists=Array.from({length:75},(_,index)=>({id:crypto.randomUUID(),userId:owner,name:`Playlist ${String(index).padStart(3,'0')}`,playlist:true}));
 const groups=Array.from({length:75},(_,index)=>({id:crypto.randomUUID(),provider:'comic-vine' as const,kind:'comic' as const,externalId:`4050-${900000000+index}`,title:`Series ${String(index).padStart(3,'0')}`}));
 beforeAll(async()=>{
  await getDb().insert(s.users).values([{id:owner,username:`action-${owner}`},{id:other,username:`action-${other}`}]);
  const config={...await getConfig(),experimentalMusic:true,experimentalComics:true};
  await getDb().insert(s.systemSettings).values({key:'coast',value:config}).onConflictDoUpdate({target:s.systemSettings.key,set:{value:config}});
  await getDb().insert(s.works).values([{id:track,kind:'track',category:'music'},{id:issue,kind:'comic',category:'comic'}]);
  await getDb().insert(s.musicWorks).values({id:track,title:'Track',kind:'track'});
  await getDb().insert(s.readingWorks).values({id:issue,title:'Issue',kind:'comic',provider:'comic-vine',externalId:'4000-999000001',sourceUrl:'https://comicvine.gamespot.com/issue/4000-999000001/'});
  await getDb().insert(s.lists).values([...lists,{id:crypto.randomUUID(),userId:other,name:'Private playlist',playlist:true}]);
  await getDb().insert(s.listItems).values(lists.map(list=>({listId:list.id,mediaId:track,position:1})));
  await getDb().insert(s.readingGroups).values(groups);
  await getDb().insert(s.readingGroupMembers).values(groups.map(group=>({groupId:group.id,workId:issue,position:'1'})));
 });
 test('only cross-page Library handoffs defer the catalogue and its import guidance',async()=>{
  function load(search:string,from:string,isDataRequest=true,libraryOnly=false,signal?:AbortSignal){
   const url=new URL('/library'+search,'http://coast.test');
   const request=new Request(url,{headers:{referer:new URL(from,url).href},signal});
   const event={url,request,isDataRequest,locals:{user:{id:owner,settings:{},access:{libraryOnly}}},depends(){}};
   return loadLibraryPage(event as Parameters<typeof loadLibraryPage>[0]);
  }
  const direct=await load('?view=watch','/for-you',false);
  expect(direct.deferredLibrary).toBeNull();
  expect(direct.content).toMatchObject({page:1});
  const next=await load('?view=watch','/for-you');
  expect(next.content).toBeNull();
  expect(next.deferredLibrary).toBeInstanceOf(Promise);
  expect(await next.deferredLibrary).toEqual({content:direct.content,importStatus:direct.importStatus});
  const interrupted=await load('?view=watch','/for-you',true,false,AbortSignal.abort());
  expect(interrupted.deferredLibrary).toBeInstanceOf(Promise);
  expect(await interrupted.deferredLibrary).toBeNull();
  expect((await load('?view=watch','/library')).deferredLibrary).toBeNull();
  expect((await load('?view=watch&kind=movie','/discover')).deferredLibrary).toBeNull();
  const managed=await load('?view=watch','/for-you',true,true);
  expect(managed.deferredLibrary).toBeNull();
  expect(managed.scoped?.items).toEqual([]);
  await expect(load('?view=watch&kind=book','/discover')).rejects.toMatchObject({status:400});
 });
 afterAll(async()=>{
  await getDb().delete(s.readingGroups).where(inArray(s.readingGroups.id,groups.map(group=>group.id)));
  await getDb().delete(s.users).where(inArray(s.users.id,[owner,other]));
  await getDb().delete(s.works).where(inArray(s.works.id,[track,issue]));
  await closeDb();
 });
 const read=(parameters:string,user=owner)=>libraryContent(user,new URL(`http://fixture/library?${parameters}`));
 test('empty Library import status belongs to the current connection generation',async()=>{
  const db=getDb();
  const [instance]=await db.insert(s.providerInstances).values({provider:'jellyfin',name:'Library import',baseUrl:'http://127.0.0.1:9'}).returning();
  try {
   const [connection]=await db.insert(s.providerConnections).values({userId:owner,instanceId:instance.id}).returning();
   const job={userId:owner,connectionId:connection.id,kind:'jellyfin.bootstrap',payload:{}};
   const [stale]=await db.insert(s.outboxActions).values({...job,state:'failed'}).returning({id:s.outboxActions.id});
   // The insert trigger pins jobs to the live account. Age this fixture after insertion.
   await db.update(s.outboxActions).set({accountGeneration:crypto.randomUUID()}).where(eq(s.outboxActions.id,stale.id));
   expect(await libraryImportStatus(owner)).toBeNull();
   const [bootstrap]=await db.insert(s.outboxActions).values({...job,accountGeneration:connection.accountGeneration}).returning({id:s.outboxActions.id});
   expect(await libraryImportStatus(owner)).toContain('queued');
   expect(await libraryImportStatus(other)).toBeNull();
   await db.update(s.outboxActions).set({state:'succeeded'}).where(eq(s.outboxActions.id,bootstrap.id));
   const [background]=await db.insert(s.outboxActions).values({...job,kind:'jellyfin.sync',state:'running'}).returning();
   await db.update(s.providerConnections).set({settings:{userSync:{phase:'scanning',processed:2,total:10,startedAt:new Date(background.createdAt.getTime()+1000).toISOString()}}}).where(eq(s.providerConnections.id,connection.id));
   expect(await libraryImportStatus(owner)).toBe('Checking library access · 2 of 10');
   await db.update(s.outboxActions).set({state:'failed'}).where(eq(s.outboxActions.id,background.id));
   expect(await libraryImportStatus(owner)).toContain('needs attention');
  } finally {
   await db.delete(s.outboxActions).where(eq(s.outboxActions.userId,owner));
   await db.delete(s.providerInstances).where(eq(s.providerInstances.id,instance.id));
  }
 });
 test('playlist pages count containers, retain exact ordering and exclude another account',async()=>{
  const first=await read('surface=listen&selection=playlist&sort=title&scope=all');
  expect(first.total).toBe(75);expect(first.items).toHaveLength(60);expect(first.pages).toBe(2);
  expect(first.items[0].title).toBe('Playlist 000');expect(first.items[59].title).toBe('Playlist 059');
  const range=await read('surface=listen&selection=playlist&sort=title&scope=all&page=2&firstPage=1');
  expect(range.items).toHaveLength(75);expect(range.range?.counts).toEqual([60,15]);
  expect(range.items.every(item=>'href' in item&&item.href.startsWith('/lists?view='))).toBe(true);
  expect((await read('surface=listen&selection=playlist&scope=all',other)).items.map(item=>item.title)).toEqual(['Private playlist']);
  expect((await read('surface=listen&selection=playlist&scope=available')).total).toBe(0);
 });
 test('paused movies are selectable in Library and personal Collection without returning in-progress results',async()=>{
  const db=getDb();
  const mediaId=crypto.randomUUID();
  const [instance]=await db.insert(s.providerInstances).values({provider:'jellyfin',name:'Paused Library',baseUrl:'https://fixture.invalid'}).returning();
  try {
   await db.insert(s.media).values({id:mediaId,kind:'movie',title:'Paused movie'});
   const [connection]=await db.insert(s.providerConnections).values({userId:owner,instanceId:instance.id}).returning();
   const [item]=await db.insert(s.providerItems).values({instanceId:instance.id,mediaId,kind:'movie',externalId:mediaId}).returning();
   await db.insert(s.availability).values({userId:owner,connectionId:connection.id,providerItemId:item.id,mediaId,state:'available'});
   await db.insert(s.trackingState).values({userId:owner,mediaId,positionSeconds:60,durationSeconds:600,paused:true,collected:true});
   const paused=await read('surface=watch&selection=paused&scope=all');
   expect(paused.items.map(item=>item.id)).toContain(mediaId);
   expect((await read('surface=watch&selection=progress&scope=all')).items.map(item=>item.id)).not.toContain(mediaId);
   const {collectionData}=await import('../src/lib/collection/query.server');
   expect((await collectionData(owner,{category:'screen',activity:'paused'})).items.map(item=>item.id)).toContain(mediaId);
  } finally {
   await db.delete(s.providerInstances).where(eq(s.providerInstances.id,instance.id));
   await db.delete(s.media).where(eq(s.media.id,mediaId));
  }
 });
 test('series counts verified groups, not issues, and applies personal membership before counting',async()=>{
  const second=await read('surface=read&kind=series&sort=title&scope=all&page=2');
  expect(second.total).toBe(75);expect(second.items).toHaveLength(15);expect(second.items[0].title).toBe('Series 060');
  expect((await read('surface=read&kind=series&collection=true&scope=all')).total).toBe(0);
  await getDb().insert(s.trackingState).values({userId:owner,mediaId:issue,watchlist:true});
  expect((await read('surface=read&kind=series&collection=true&scope=all')).total).toBe(75);
  expect((await read('surface=read&kind=series&scope=available')).total).toBe(0);
  await getDb().delete(s.trackingState).where(eq(s.trackingState.userId,owner));
 });
});

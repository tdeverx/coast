import {queueProviderRequest} from '../src/lib/server/security/request-priority';
import {COMIC_VINE_BASE_URL} from '../src/lib/providers/comic-vine/adapter.server';
import { importCost } from './support/import-cost';
import {test,expect,spyOn} from 'bun:test';
import {eq} from 'drizzle-orm';
import {getDb,getSql} from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import {getConfig} from '../src/lib/server/config';
import {JellyfinAdapter} from '../src/lib/providers/jellyfin/adapter.server';
import type {JellyfinBook} from '../src/lib/providers/jellyfin/reading.server';
import {seedTmdbCatalogue} from './support/tmdb-catalogue';
import {configureInstance} from '../src/lib/providers/instances.server';
import * as transport from '../src/lib/server/security/provider-fetch';
import {scanJellyfinLibrary,syncJellyfinUser,syncJellyfinChanges} from '../src/lib/sync/jellyfin.server';
import {jobExecution,JobYield} from '../src/lib/server/queue/execution';
import {importReading} from '../src/lib/catalogue/reading.server';
import {importJellyfinReading} from '../src/lib/sync/jellyfin-reading.server';
import {libraryContent} from '../src/lib/server/queries/library-content';
import {OpenLibraryAdapter} from '../src/lib/providers/openlibrary/adapter.server';
import {registerProviderActions} from '../src/lib/providers/actions.server';
import {enqueueAction,runQueueOnce} from '../src/lib/server/queue';
import {encryptCredential} from '../src/lib/server/security/credentials';
import {epub} from './support/epub';
import * as jellyfin from '../src/lib/providers/jellyfin/connection.server';
import * as readingProviders from '../src/lib/providers/reading.server';
import {AppError} from '../src/lib/server/security/errors';
import {ProviderHttpError} from '../src/lib/server/security/provider-fetch';
import {ownedReadingSession,linkedReadingSources} from '../src/lib/reading/sessions.server';
const run=process.env.COAST_DB_TEST==='1'?test:test.skip;
async function outageFixture(work:string){
 const db=getDb(),config=await getConfig(),tag=crypto.randomUUID();
 const settings={...config,developerMode:false,experimentalMusic:false,experimentalBooks:true,experimentalComics:true};
 await db.insert(s.systemSettings).values({key:'coast',value:settings}).onConflictDoUpdate({target:s.systemSettings.key,set:{value:settings}});
 const [user]=await db.insert(s.users).values({username:`reading-outage-${tag}`}).returning();
 const [instance]=await db.insert(s.providerInstances).values({provider:'jellyfin',name:tag,baseUrl:'https://fixture.invalid',serverIdentity:tag}).returning();
 const [connection]=await db.insert(s.providerConnections).values({userId:user.id,instanceId:instance.id,externalUserId:tag,credentials:'synthetic',settings:{importPlayback:false}}).returning();
 const book:JellyfinBook={Id:crypto.randomUUID().replaceAll('-',''),Type:'Book',Name:'Exact PDF',Path:'/books/exact.pdf',Etag:'v1',ProviderIds:{OpenLibrary:work}};
 const stages:string[]=[],books=[book],screen:unknown[]=[];
 const adapter=new JellyfinAdapter(async path=>{
  const url=new URL(path,'https://fixture.invalid');
  if(url.pathname==='/System/Info/Public')return {Id:tag,ServerName:'Fixture',ProductName:'Jellyfin Server',Version:'10.11.0'};
  if(url.pathname==='/Users/Me')return {Id:tag,ServerId:tag,Policy:{MaxParentalRating:1}};
  if(url.pathname===`/Users/${tag}/Items/${book.Id}`)return book;
  if(url.pathname!=='/Items')throw Error(`Unexpected request: ${url.pathname}`);
  const reading=url.searchParams.get('IncludeItemTypes')==='Book';stages.push(reading?'reading':'screen');
  const items=reading?books:screen;
  const start=Number(url.searchParams.get('StartIndex')??0);
  return {Items:items.slice(start),TotalRecordCount:items.length,StartIndex:start};
 },user.id,'synthetic');
 return {db,user,instance,connection,book,adapter,stages,books,screen};
}
run('reading metadata outages do not block the screen census and retry only the affected file',async()=>{
 const {db,user,instance,connection,book,adapter,stages}=await outageFixture('OL9812390W');
 // Exercise the shared scan and its targeted retry through the worker, including the adapter's error boundary.
 registerProviderActions({maintenance:false});
 const context=spyOn(jellyfin,'getJellyfin').mockResolvedValue({adapter,connection,instance});
 let mode:'offline'|'invalid'|'ready'='offline';
 const library=new OpenLibraryAdapter(async path=>{
  if(mode==='offline')throw new TypeError('private request',{cause:{code:'EAI_AGAIN',hostname:'private host'}});
  if(mode==='invalid')return {key:'OL9812390W',title:42};
  return path.startsWith('/works/')?{key:'OL9812390W',title:'Recovered PDF'}:{docs:[],numFound:0};
 });
 const metadata=spyOn(readingProviders,'readingProviderDetails').mockImplementation((_,id)=>library.details(id));
 const sql=getSql();
 try{
  const scan=()=>enqueueAction({userId:user.id,connectionId:connection.id,kind:'jellyfin.library',payload:{full:true}});
  const id=await scan();
  expect(await runQueueOnce()).toBe(true);
  expect((await sql`select state,payload from outbox_actions where id=${id}`)[0]).toMatchObject({
   state:'succeeded',payload:{_checkpoint:{task:'jellyfin-reading-access',offset:1,done:true}},
  });
  expect(stages).toContain('screen');
  expect(await runQueueOnce()).toBe(true);
  const deltas=await sql`select id,state,payload from outbox_actions where connection_id=${connection.id} and kind='jellyfin.delta'`;
  expect(deltas).toHaveLength(1);
  expect(deltas[0]).toMatchObject({state:'pending',payload:{scope:'library',video:[],music:[],reading:[book.Id],
   _jobFailure:{code:'EAI_AGAIN',stage:'openlibrary-metadata',provider:'openlibrary',retryable:true}}});
  expect(JSON.stringify(deltas)).not.toContain('private');
  mode='ready';
  stages.length=0;
  await sql`update outbox_actions set next_attempt_at=now() where id=${deltas[0].id}`;
  expect(await runQueueOnce()).toBe(true);
  expect((await sql`select state from outbox_actions where id=${deltas[0].id}`)[0].state).toBe('succeeded');
  expect(stages).toEqual([]);
  expect(await db.select().from(s.workEditions).where(eq(s.workEditions.instanceId,instance.id))).toHaveLength(1);
  expect(await db.select().from(s.availability).where(eq(s.availability.connectionId,connection.id))).toHaveLength(0);
  book.Id=crypto.randomUUID().replaceAll('-','');
  book.ProviderIds={OpenLibrary:'OL9812389W'};
  mode='invalid';
  const invalid=await scan();
  expect(await runQueueOnce()).toBe(true);
  expect((await sql`select state,payload from outbox_actions where id=${invalid}`)[0]).toMatchObject({
   state:'failed',payload:{_jobFailure:{code:'provider.invalid-data',stage:'openlibrary-metadata',retryable:false}},
  });
  expect(await sql`select id from outbox_actions where connection_id=${connection.id} and kind='jellyfin.delta'`).toHaveLength(1);
 }finally{context.mockRestore();metadata.mockRestore();}
});
run('Comic Vine setup gates only new lookups while the Jellyfin census retains exact reading access',async()=>{
 const {db,user,instance,connection,book,adapter,books,screen}=await outageFixture('OL9812376W');
 const context={instance,connection,adapter},sql=getSql();
 const [admin]=await db.insert(s.users).values({username:crypto.randomUUID(),role:'admin'}).returning();
 const movie={id:crypto.randomUUID(),kind:'movie' as const,title:'Mixed census',runtimeMinutes:20};
 await db.insert(s.media).values(movie);await db.insert(s.movies).values({mediaId:movie.id});
 const [film]=await seedTmdbCatalogue([movie]);
 screen.push({Id:crypto.randomUUID().replaceAll('-',''),Type:'Movie',Name:movie.title,ProviderIds:{Tmdb:film.tmdbId},RunTimeTicks:12000000000});
 const comic=(id:number):JellyfinBook=>({...book,Id:crypto.randomUUID().replaceAll('-',''),Path:'/issue.cbz',ProviderIds:{ComicVine:'4000-'+id}});
 const known=comic(9812377);
 const original=await importReading({provider:'comic-vine',externalId:'4000-9812377',kind:'comic',title:'Known',sourceUrl:'https://comicvine.gamespot.com/known/4000-9812377/',authors:[],subjects:[]},user.id);
 await importReading({provider:'openlibrary',externalId:'OL9812376W',kind:'book',title:'Known book',sourceUrl:'https://openlibrary.org/works/OL9812376W',authors:[],subjects:[]},user.id);
 await importJellyfinReading(context,[known],{access:true});
 await db.insert(s.readingProgress).values({userId:user.id,workId:original.id,state:'reading',page:15,totalPages:100});
 books.unshift(comic(9812378),known,comic(9812379));
 const scan=()=>syncJellyfinUser(user.id,connection.id,undefined,context);
 const notices=()=>sql`select user_id,title from notifications where source_key='admin-attention:comic-vine:reading'`;
 const available=()=>sql<{media_id:string}[]>`select media_id from availability where connection_id=${connection.id} and state='available'`;
 let mode:'ready'|'rejected'|'offline'='ready',lookups=0;
 const wire=spyOn(transport,'createProviderTransport').mockReturnValue(async path=>{
  if(mode==='rejected'){lookups++;return {status_code:100};}
  if(mode==='offline')throw new TypeError('private request',{cause:{code:'EAI_AGAIN'}});
  const id=path.match(/issue\/(4000-(\d+))\//);
  return id?{status_code:1,results:{id:Number(id[2]),name:'New comic',site_detail_url:'https://comicvine.gamespot.com/new/'+id[1]+'/'}}:
   {status_code:1,results:[],number_of_total_results:0};
 });
 try{
  await scanJellyfinLibrary(user.id,connection.id,true,undefined,context);
  await scan();
  expect([...await notices()]).toEqual([{user_id:admin.id,title:'Comic Vine needs an API key'}]);
  expect(await available()).toHaveLength(3);
  const setup={provider:'comic-vine',name:instance.name,apiKey:'controlled'};
  const source=await configureInstance(admin.id,setup);
  expect(await notices()).toHaveLength(0);
  mode='rejected';await scan();
  expect(lookups).toBe(1);
  expect([...await notices()]).toEqual([{user_id:admin.id,title:'Comic Vine rejected access'}]);
  expect((await available()).map(row=>row.media_id)).toContain(original.id);
  expect(await sql`select id from outbox_actions where connection_id=${connection.id} and kind='jellyfin.delta'`).toHaveLength(0);
  mode='ready';await configureInstance(admin.id,{...setup,id:source.id,apiKey:'replacement'});
  mode='offline';await scan();
  expect(await notices()).toHaveLength(0);
  expect(await sql`select id from outbox_actions where connection_id=${connection.id} and kind='jellyfin.delta'`).toHaveLength(2);
  mode='ready';await scan();await scan();
  expect(await available()).toHaveLength(5);
  expect(await db.select().from(s.workEditions).where(eq(s.workEditions.instanceId,instance.id))).toHaveLength(4);
  expect((await sql`select page from reading_progress where user_id=${user.id} and work_id=${original.id}`)[0].page).toBe(15);
 }finally{
  wire.mockRestore();
  await sql`delete from provider_instances where provider='comic-vine' and name=${instance.name}`;
  await sql`delete from works where id in (select work_id from work_editions where instance_id=${instance.id})`;
 }
});
run('personal reading metadata outages keep uncertain access and resume without progress changes',async()=>{
 const {db,user,instance,connection,book,adapter,stages}=await outageFixture('OL9812388W');
 const metadata=spyOn(readingProviders,'readingProviderDetails').mockRejectedValue(new ProviderHttpError(503));
 try{
  for(let scan=0;scan<2;scan++)await syncJellyfinUser(user.id,connection.id,undefined,{adapter,connection,instance});
  expect(stages).toContain('screen');
  const jobs=await getSql()`select * from outbox_actions where connection_id=${connection.id} and kind='jellyfin.delta'`;
  expect(jobs).toHaveLength(1);expect(jobs[0].account_generation).toBe(connection.accountGeneration);
  expect(jobs[0].payload).toMatchObject({scope:'user',video:[],music:[],reading:[book.Id]});
  const [checkpoint]=await getSql()`select completed_at from sync_checkpoints where connection_id=${connection.id} and kind='jellyfin-user'`;
  expect(checkpoint.completed_at).toBeTruthy();
  expect(await db.select().from(s.workEditions).where(eq(s.workEditions.instanceId,instance.id))).toHaveLength(0);
  const failure=new ProviderHttpError(503);metadata.mockRejectedValue(failure);
  await expect(importJellyfinReading({adapter,connection,instance},[book],{access:true})).rejects.toBe(failure);
  expect((failure as ProviderHttpError&{diagnosticStage:string}).diagnosticStage).toBe('openlibrary-metadata');
  metadata.mockImplementation(async()=>({provider:'openlibrary',externalId:'OL9812388W',kind:'book',title:'Recovered PDF',sourceUrl:'https://openlibrary.org/works/OL9812388W',authors:[],subjects:[]}));
  const retry=await syncJellyfinChanges(user.id,connection.id,'user',jobs[0].payload,{adapter,connection,instance});
  expect(retry.checked).toBe(1);
  expect(await db.select().from(s.availability).where(eq(s.availability.connectionId,connection.id))).toHaveLength(1);
  expect((await getSql()`select count(*)::int as count from reading_progress where user_id=${user.id}`)[0].count).toBe(0);
  book.ProviderIds={OpenLibrary:'OL9812388M'};
  const editionLookup=spyOn(readingProviders,'readingWorkForEdition').mockRejectedValue(new ProviderHttpError(502));
  try{
   // A verified unchanged file needs no remote edition lookup.
   await syncJellyfinUser(user.id,connection.id,undefined,{adapter,connection,instance});
   expect(editionLookup).not.toHaveBeenCalled();
   book.Etag='v2';
   await syncJellyfinUser(user.id,connection.id,undefined,{adapter,connection,instance});
   const [held]=await db.select().from(s.availability).where(eq(s.availability.connectionId,connection.id));
   expect(held.state).toBe('unknown'); // Neither playable under an uncertain identity nor falsely removed.
   expect(await db.select().from(s.workEditions).where(eq(s.workEditions.instanceId,instance.id))).toHaveLength(1);
   expect((await getSql()`select count(*)::int as n from outbox_actions where connection_id=${connection.id} and kind='jellyfin.delta'`)[0].n).toBe(1);
   editionLookup.mockResolvedValue('OL9812388W');
   expect(await importJellyfinReading({adapter,connection,instance},[book],{access:true})).toBe(1);
   expect((await db.select().from(s.availability).where(eq(s.availability.connectionId,connection.id)))[0].state).toBe('available');
  }finally{editionLookup.mockRestore();}
 }finally{metadata.mockRestore();}
});
run('a paced issue lets screen inventory checkpoint without finishing the reading census',async()=>{
 const {db,user,instance,connection,book,books,screen,adapter}=await outageFixture('OL9812301W');
 const sql=getSql(),ctx={adapter,connection,instance};
 const previous=await importReading({provider:'openlibrary',externalId:'OL9812301W',kind:'book',title:'Previous',sourceUrl:'https://openlibrary.org/works/OL9812301W',authors:[],subjects:[]});
 await importJellyfinReading(ctx,[book],{access:true});
 const previousState=async()=>(await sql`select state from availability where connection_id=${connection.id} and media_id=${previous.id}`)[0].state;
 const movie={id:crypto.randomUUID(),kind:'movie' as const,title:'Paced scan',runtimeMinutes:20};
 await db.insert(s.media).values(movie);await db.insert(s.movies).values({mediaId:movie.id});
 const [film]=await seedTmdbCatalogue([movie]);
 screen.push({Id:crypto.randomUUID().replaceAll('-',''),Type:'Movie',Name:movie.title,ProviderIds:{Tmdb:film.tmdbId},RunTimeTicks:12000000000});
 books.splice(0,1,...[9812301,9812302].map(id=>({...book,Id:crypto.randomUUID().replaceAll('-',''),Path:'/issue.cbz',ProviderIds:{ComicVine:'4000-'+id}})));
 const [job]=await db.insert(s.outboxActions).values({userId:user.id,connectionId:connection.id,accountGeneration:connection.accountGeneration,kind:'jellyfin.sync',state:'running',attempts:1,payload:{}}).returning();
 const scan=(checkpoints=0)=>jobExecution.run({id:job.id,attempts:1,purpose:'manual',started:performance.now(),checkpoints},()=>syncJellyfinUser(user.id,connection.id,undefined,ctx));
 const events:string[]=[],original=adapter.library.bind(adapter);
 const listing=spyOn(adapter,'library').mockImplementation(async(...args)=>{
  events.push('screen');
  if(events.length===2)throw new ProviderHttpError(404);
  return original(...args);
 });
 const metadata=spyOn(readingProviders,'readingProviderDetails').mockImplementation(async(_,externalId)=>{
  events.push(externalId);
  if(events.length===1)await queueProviderRequest(COMIC_VINE_BASE_URL,5000,async()=>{});
  return {provider:'comic-vine',externalId,kind:'comic',title:'Paced issue',sourceUrl:'https://comicvine.gamespot.com/paced/'+externalId+'/',authors:[],subjects:[]};
 });
 try{
  // A screen error must never be classified as missing comic metadata.
  await expect(scan()).rejects.toMatchObject({status:404});
  expect(events).toEqual(['4000-9812301','screen']);
  await expect(scan(4)).rejects.toBeInstanceOf(JobYield);
  const [pending]=await sql`select payload->'_checkpoint' as point from outbox_actions where id=${job.id}`;
  expect(pending.point).toMatchObject({offset:1,total:2,done:false});
  expect(await previousState()).toBe('available');
  expect(await sql`select id from availability where connection_id=${connection.id} and media_id=${movie.id} and state='available'`).toHaveLength(1);
  await scan();
  expect(events).toEqual(['4000-9812301','screen','screen','4000-9812302']);
  expect(await previousState()).toBe('unavailable');
  expect(await sql`select id from availability where connection_id=${connection.id} and state='available'`).toHaveLength(3);
 }finally{
  listing.mockRestore();metadata.mockRestore();
  await sql`delete from works where id in (select work_id from work_editions where instance_id=${instance.id})`;
 }
});

run('Jellyfin reading imports commit their cursor before yielding, including skipped files',async()=>{
 const db=getDb(),config=await getConfig(),tag=crypto.randomUUID();
 await db.insert(s.systemSettings).values({key:'coast',value:{...config,developerMode:true,experimentalMusic:false,experimentalBooks:true,experimentalComics:true}}).onConflictDoUpdate({target:s.systemSettings.key,set:{value:{...config,developerMode:true,experimentalMusic:false,experimentalBooks:true,experimentalComics:true}}});
 const [user]=await db.insert(s.users).values({username:`reading-sync-${tag}`}).returning();
 const [instance]=await db.insert(s.providerInstances).values({provider:'jellyfin',name:tag,baseUrl:'https://fixture.invalid',serverIdentity:tag}).returning();
 const [connection]=await db.insert(s.providerConnections).values({userId:user.id,instanceId:instance.id,externalUserId:tag,credentials:'synthetic',settings:{importPlayback:false}}).returning();
 const books:JellyfinBook[]=[];
 for(let index=0;index<7;index++){
  const externalId=`OL981237${index}W`;
  await importReading({provider:'openlibrary',externalId,kind:'book',title:`Reading sync ${index}`,sourceUrl:`https://openlibrary.org/works/${externalId}`,authors:[],subjects:[]});
  books.push({Id:crypto.randomUUID().replaceAll('-',''),Type:'Book',Name:`Reading sync ${index}`,Path:`/books/${index}.pdf`,Etag:'v1',ProviderIds:{OpenLibrary:externalId}});
 }
 books.splice(2,0,{Id:crypto.randomUUID().replaceAll('-',''),Type:'Book',Name:'Not an issue identity',Path:'/books/ambiguous.pdf',Etag:'v1',ProviderIds:{ComicVine:'12345'}},{Id:crypto.randomUUID().replaceAll('-',''),Type:'Book',Name:'Unsupported format',Path:'/books/archive.mobi',Etag:'v1',ProviderIds:{}});
 const offsets:number[]=[];
 const adapter=new JellyfinAdapter(async path=>{
  const url=new URL(path,'https://fixture.invalid');
  if(url.pathname==='/System/Info/Public')return {Id:tag,ServerName:'Fixture',ProductName:'Jellyfin Server',Version:'10.11.0'};
  if(url.pathname==='/Users/Me')return {Id:tag,ServerId:tag,Policy:{MaxParentalRating:1}};
  if(url.pathname!=='/Items')throw new Error(`Unexpected reading request: ${url.pathname}`);
  const reading=url.searchParams.get('IncludeItemTypes')==='Book',offset=Number(url.searchParams.get('StartIndex')??url.searchParams.get('startIndex')??0);
  if(reading)offsets.push(offset);
  return {Items:reading?books.slice(offset,offset+60):[],TotalRecordCount:reading?books.length:0,StartIndex:offset};
 },user.id,'synthetic');
 // A known file beyond the first yield must not look like a duplicate on resume.
 await importJellyfinReading({adapter,connection,instance},books.slice(-1),{access:true});
 const [job]=await db.insert(s.outboxActions).values({userId:user.id,connectionId:connection.id,accountGeneration:connection.accountGeneration,kind:'jellyfin.sync',state:'running',attempts:1,payload:{}}).returning();
 let complete=false;const checkpoints:number[]=[];
 for(let attempt=0;attempt<12&&!complete;attempt++){
  const [fresh]=await db.select().from(s.providerConnections).where(eq(s.providerConnections.id,connection.id));
  try{await jobExecution.run({id:job.id,attempts:1,purpose:'manual',started:performance.now(),checkpoints:0},()=>syncJellyfinUser(user.id,connection.id,undefined,{adapter,connection:fresh,instance}));complete=true;}
  catch(cause){if(!(cause instanceof JobYield))throw cause;const [saved]=await db.select().from(s.outboxActions).where(eq(s.outboxActions.id,job.id));const progress=saved.payload._checkpoint as {task:string;offset:number};if(progress.task==='jellyfin-reading-access')checkpoints.push(progress.offset);}
 }
 expect(complete).toBe(true);expect(checkpoints.some(offset=>offset>0&&offset<books.length)).toBe(true);
 expect(offsets).toEqual([...offsets].sort((a,b)=>a-b));expect(offsets.at(-1)).toBeGreaterThan(0);
 const available=await db.select().from(s.availability).where(eq(s.availability.connectionId,connection.id));expect(available).toHaveLength(7);
 expect(new Set(available.map(row=>row.mediaId)).size).toBe(7);
 expect((await getSql()`SELECT count(*)::int AS count FROM reading_progress WHERE user_id=${user.id}`)[0].count).toBe(0);
});

run('Jellyfin comic permalinks populate Library without Collection and keep unsupported files out of reader availability',async()=>{
 const db=getDb(),config=await getConfig(),tag=crypto.randomUUID();
 await db.insert(s.systemSettings).values({key:'coast',value:{...config,experimentalBooks:true,experimentalComics:true}}).onConflictDoUpdate({target:s.systemSettings.key,set:{value:{...config,experimentalBooks:true,experimentalComics:true}}});
 const [user]=await db.insert(s.users).values({username:`comic-sync-${tag}`}).returning();
 const [instance]=await db.insert(s.providerInstances).values({provider:'jellyfin',name:tag,baseUrl:'https://fixture.invalid',serverIdentity:tag}).returning();
 const [connection]=await db.insert(s.providerConnections).values({userId:user.id,instanceId:instance.id,externalUserId:tag,credentials:'synthetic'}).returning();
 const adapter=new JellyfinAdapter(async()=>{throw new Error('Unexpected Jellyfin request');},user.id,'synthetic');
 const page:JellyfinBook[]=[
  {Id:crypto.randomUUID().replaceAll('-',''),Type:'Book',Path:'/comics/one.cbz',ProviderIds:{ComicVine:'fixture-comic/4000-987654321'}},
  {Id:crypto.randomUUID().replaceAll('-',''),Type:'Book',Path:'/comics/two.cbr',ProviderIds:{ComicVine:'https://comicvine.gamespot.com/fixture-comic/4000-987654322/'}},
  {Id:crypto.randomUUID().replaceAll('-',''),Type:'Book',Path:'/comics/three.cb7',ProviderIds:{ComicVine:'4000-987654324'}},
  {Id:crypto.randomUUID().replaceAll('-',''),Type:'Book',Path:'/comics/four.cbt',ProviderIds:{ComicVine:'4000-987654325'}},
  {Id:crypto.randomUUID().replaceAll('-',''),Type:'Book',Path:'/comics/five.mobi',ProviderIds:{ComicVine:'4000-987654326'}},
  {Id:crypto.randomUUID().replaceAll('-',''),Type:'Book',Path:'/comics/volume.cbz',ProviderIds:{ComicVine:'fixture-comic/4050-987654323'}},
 ];
 const metadata=spyOn(readingProviders,'readingProviderDetails').mockImplementation(async(kind,externalId)=>({provider:'comic-vine',externalId,kind,title:`Fixture ${externalId}`,sourceUrl:`https://comicvine.gamespot.com/fixture-comic/${externalId}/`,authors:[],subjects:[]}));
 const checkpoints:number[]=[];
 try {
  expect(await importJellyfinReading({adapter,connection,instance},page,{access:true,checkpoint:async processed=>{checkpoints.push(processed);}})).toBe(5);
  expect(metadata.mock.calls.map(call=>call[1])).toEqual(['4000-987654321','4000-987654322','4000-987654324','4000-987654325','4000-987654326']);
  expect(checkpoints).toEqual([1,2,3,4,5,6]);
  const scanId=crypto.randomUUID();
  const repeat=await importCost('Reading 4 known files',async()=>{
    expect(await importJellyfinReading({adapter,connection,instance},page.slice(0,4),{access:true,scanId})).toBe(4);
  });
  expect(await db.select().from(s.availability).where(eq(s.availability.scanId,scanId))).toHaveLength(4);
  expect(repeat).toBeLessThan(15);
  const all=await libraryContent(user.id,new URL('http://coast/library?surface=read&kind=comic&scope=all'));
  expect(all.items.map(item=>item.title)).toEqual(['Fixture 4000-987654321','Fixture 4000-987654322','Fixture 4000-987654324','Fixture 4000-987654325','Fixture 4000-987654326']);
  const available=await libraryContent(user.id,new URL('http://coast/library?surface=read&kind=comic&scope=available'));
  expect(available.items.map(item=>item.title)).toEqual(['Fixture 4000-987654321','Fixture 4000-987654322','Fixture 4000-987654324','Fixture 4000-987654325']);
  for(const item of available.items)expect(await linkedReadingSources(user.id,item.id)).toHaveLength(1);
  expect(await db.select().from(s.trackingState).where(eq(s.trackingState.userId,user.id))).toHaveLength(0);
  expect(await db.select().from(s.readingProgress).where(eq(s.readingProgress.userId,user.id))).toHaveLength(0);
  expect(await db.select().from(s.workEditions).where(eq(s.workEditions.instanceId,instance.id))).toHaveLength(4);
  const copies=page.slice(0,4).map(item=>({...item,Id:crypto.randomUUID().replaceAll('-','')}));
  const nextScan=crypto.randomUUID();
  const firstLinks=await importCost('Reading 4 new files for existing works',async()=>{
   expect(await importJellyfinReading({adapter,connection,instance},copies,{access:true,scanId:nextScan})).toBe(4);
  });
  const linked=await db.select().from(s.availability).where(eq(s.availability.scanId,nextScan));
  expect(linked).toHaveLength(4);
  expect(new Set(linked.map(row=>row.mediaId))).toEqual(new Set(available.items.map(item=>item.id)));
  expect(metadata).toHaveBeenCalledTimes(5);
  expect(firstLinks).toBeLessThan(12);
 } finally {metadata.mockRestore();}
});

run('reading matching normalizes file IDs, holds corrected identities, and advances past missing metadata only',async()=>{
 const db=getDb(),tag=crypto.randomUUID();
 const [user]=await db.insert(s.users).values({username:`matching-${tag}`}).returning();
 const [instance]=await db.insert(s.providerInstances).values({provider:'jellyfin',name:tag,baseUrl:'https://fixture.invalid'}).returning();
 const [connection]=await db.insert(s.providerConnections).values({userId:user.id,instanceId:instance.id,externalUserId:tag,credentials:'synthetic'}).returning();
 const adapter=new JellyfinAdapter(async()=>{throw new Error('Unexpected Jellyfin read');},user.id,'synthetic');
 const context={adapter,connection,instance};
 const file=(Id:string,ProviderIds:Record<string,string>):JellyfinBook=>({Id,Type:'Book',Path:'/fixture/file.cbz',ProviderIds});
 const key=crypto.randomUUID(),book=file(key,{OpenLibrary:'https://openlibrary.org/works/OL999000001W/'});
 const metadata=spyOn(readingProviders,'readingProviderDetails').mockImplementation(async(kind,externalId)=>{
  if(externalId==='4000-999000099')throw new AppError(404,'Missing issue','not_found');
  if(externalId==='4000-999000098')throw new ProviderHttpError(503);
  return {provider:externalId.startsWith('OL')?'openlibrary':'comic-vine',externalId,kind,title:externalId,sourceUrl:externalId.startsWith('OL')?`https://openlibrary.org/works/${externalId}`:`https://comicvine.gamespot.com/fixture/${externalId}/`,authors:[],subjects:[]};
 });
 try{
  expect(await importJellyfinReading(context,[book],{access:true})).toBe(1);
  const [original]=await db.select().from(s.workEditions).where(eq(s.workEditions.instanceId,instance.id));
  await db.insert(s.readingProgress).values({userId:user.id,workId:original.workId,state:'reading',page:15,totalPages:100});
  expect(await importJellyfinReading(context,[{...book,Id:key.replaceAll('-','').toUpperCase()}],{access:true})).toBe(1);
  expect(await db.select().from(s.workEditions).where(eq(s.workEditions.instanceId,instance.id))).toHaveLength(1);
  const [session]=await db.insert(s.readingSessions).values({userId:user.id,workId:original.workId,format:'cbz',edition:'fixture',connectionId:connection.id,accountGeneration:connection.accountGeneration,externalId:key,expiresAt:new Date(Date.now()+60000)}).returning();
  expect(await importJellyfinReading(context,[{...book,ProviderIds:{OpenLibrary:'OL999000002W'}}],{access:true})).toBe(0);
  const [held]=await db.select().from(s.workEditions).where(eq(s.workEditions.id,original.id));
  expect(held.workId).toBe(original.workId);expect(held.metadata.identityConflict).toBe(true);
  const [heldSource]=await db.select().from(s.availability).where(eq(s.availability.connectionId,connection.id));
  expect(heldSource.state).toBe('unknown');
  await expect(ownedReadingSession(user.id,session.id)).rejects.toMatchObject({status:410});
  expect((await db.select().from(s.readingProgress).where(eq(s.readingProgress.userId,user.id)))[0]).toMatchObject({workId:original.workId,page:15});
  expect(await importJellyfinReading(context,[{...book,ProviderIds:{}}],{access:true})).toBe(0);
  const [unchangedHold]=await db.select().from(s.availability).where(eq(s.availability.connectionId,connection.id));
  expect(unchangedHold).toEqual(heldSource);
  expect(await importJellyfinReading(context,[book],{access:true})).toBe(1);
  expect((await db.select().from(s.availability).where(eq(s.availability.connectionId,connection.id)))[0].state).toBe('available');
  const checkpoints:number[]=[];
  expect(await importJellyfinReading(context,[file(crypto.randomUUID(),{ComicVine:'4000-999000099'}),file(crypto.randomUUID(),{ComicVine:'4000-999000003'})],{access:true,checkpoint:async n=>{checkpoints.push(n);}})).toBe(1);
  expect(checkpoints).toEqual([1,2]);
  checkpoints.length=0;
  await expect(importJellyfinReading(context,[file(crypto.randomUUID(),{ComicVine:'4000-999000098'}),file(crypto.randomUUID(),{ComicVine:'4000-999000004'})],{access:true,checkpoint:async n=>{checkpoints.push(n);}})).rejects.toMatchObject({status:503});
  expect(checkpoints).toEqual([]);
  expect(metadata.mock.calls.some(call=>call[1]==='4000-999000004')).toBe(false);
  expect((await getSql()`select indexname from pg_indexes where indexname='provider_items_instance_guid_idx'`)).toHaveLength(1);
 }finally{metadata.mockRestore();}
});

run('an EPUB without identifiers is matched by the ISBN inside it, once per file version',async()=>{
 const {db,user,instance,connection,book}=await outageFixture('OL9812401W');
 const sql=getSql();
 const credentials=await encryptCredential(JSON.stringify({accessToken:'synthetic'}));
 const account={...connection,credentials};
 let allowed=true,policyReads=0;
 const adapter=new JellyfinAdapter(async path=>{
  expect(path).toBe('/Users/Me');
  policyReads++;
  return {Id:connection.externalUserId,ServerId:instance.serverIdentity,Policy:{IsDisabled:false,EnableContentDownloading:allowed}};
 },user.id,'synthetic');
 const context={adapter,connection:account,instance};
 const files=new Map<string,Uint8Array|number>();
 const ranges:string[]=[];
 const download=spyOn(transport,'secureProviderFetch').mockImplementation(async(_config,path,init)=>{
  const id=/^\/Items\/([a-f0-9]{32})\/Download$/.exec(path)![1],file=files.get(id)!;
  const range=new Headers(init?.headers).get('range')!;
  ranges.push(range);
  if(file===0)throw new TypeError('offline');
  if(typeof file==='number')return new Response(null,{status:file});
  const [,from,to]=/^bytes=(\d*)-(\d+)$/.exec(range)!;
  const start=from?Number(from):Math.max(0,file.length-Number(to));
  const body=file.slice(start,from?Number(to)+1:undefined);
  return new Response(body,{status:206,headers:{'content-range':`bytes ${start}-${start+body.length-1}/${file.length}`}});
 });
 const works:Record<string,string|null>={'9780000000002':'OL9812401W','9780000000064':null};
 const lookup=spyOn(readingProviders,'readingWorkForEdition').mockImplementation(async isbn=>works[isbn]);
 const details=spyOn(readingProviders,'readingProviderDetails').mockImplementation(async(_,externalId)=>({provider:'openlibrary',externalId,kind:'book',title:'Inside',sourceUrl:`https://openlibrary.org/works/${externalId}`,authors:[],subjects:[]}));
 const file=(content:Uint8Array|number,extra:Partial<JellyfinBook>={}):JellyfinBook=>{
  const Id=crypto.randomUUID().replaceAll('-','');
  files.set(Id,content);
  return {...book,Id,Path:'/books/inside.epub',ProviderIds:{GoogleBooks:'synthetic'},...extra};
 };
 const identifier=(isbn:string)=>`<dc:identifier>${isbn}</dc:identifier>`;
 const sync=(books:JellyfinBook[])=>importJellyfinReading(context,books,{access:true});
 try{
  const matched=file(epub(identifier('9780000000002'),200_000)),unknown=file(epub(identifier('9780000000064')));
  const empty=file(epub('')),damaged=file(new Uint8Array(500)),pdf=file(500,{Path:'/books/inside.pdf'});
  const books=[matched,unknown,empty,damaged,pdf];
  expect(await sync(books)).toBe(1);
  // Three parts of the large book and one of each small one; the PDF is never opened.
  expect(ranges).toHaveLength(6);
  expect(policyReads).toBe(1);
  expect(await db.select().from(s.workEditions).where(eq(s.workEditions.instanceId,instance.id))).toMatchObject([{externalId:matched.Id,format:'epub'}]);
  expect(await db.select().from(s.availability).where(eq(s.availability.connectionId,connection.id))).toMatchObject([{state:'available'}]);
  ranges.length=0;lookup.mockClear();
  expect(await sync(books)).toBe(1);
  expect(ranges).toEqual([]);
  expect(lookup).not.toHaveBeenCalled();
  expect(policyReads).toBe(1);
  // An unknown ISBN is asked about again after a month, without opening the file.
  await sql`update sync_checkpoints set updated_at=now()-interval '31 days' where connection_id=${connection.id} and kind=${`reading-isbn:${unknown.Id}`}`;
  works['9780000000064']='OL9812402W';
  expect(await sync(books)).toBe(2);
  expect(lookup).toHaveBeenCalledTimes(1);
  expect(ranges).toEqual([]);
  // A changed file is opened again, unless Coast already knows its work.
  files.set(empty.Id,epub(identifier('9780000000002')));
  expect(await sync([{...empty,Etag:'v2'},{...matched,Etag:'v2'}])).toBe(2);
  expect(ranges).toHaveLength(1);
  // An account that may not download skips quietly and remembers nothing.
  ranges.length=0;allowed=false;
  const later=file(epub(identifier('9780000000002')));
  expect(await sync([later,file(epub(''))])).toBe(0);
  expect(ranges).toEqual([]);
  expect(policyReads).toBe(3);
  allowed=true;
  // One missing file does not hide the next; an unreachable server stops the attempts.
  expect(await sync([file(404),later])).toBe(1);
  expect(ranges).toHaveLength(2);
  ranges.length=0;
  expect(await sync([file(0),file(0)])).toBe(0);
  expect(ranges).toHaveLength(1);
  // A metadata outage is still reported, and the file is not opened again for the retry.
  ranges.length=0;
  const failure=new ProviderHttpError(503),retried=file(epub(identifier('9780000000002')));
  lookup.mockRejectedValueOnce(failure);
  await expect(sync([retried])).rejects.toBe(failure);
  expect(await sync([retried])).toBe(1);
  expect(ranges).toHaveLength(1);
 }finally{
  download.mockRestore();
  lookup.mockRestore();
  details.mockRestore();
 }
});

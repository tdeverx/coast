import { seedTmdbCatalogue } from './support/tmdb-catalogue';
import {beforeAll,expect,test} from 'bun:test';
import {and,eq,sql,inArray} from 'drizzle-orm';
import {getDb} from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import {jobExecution,JobYield,jobCheckpointLimit} from '../src/lib/server/queue/execution';
import {JellyfinAdapter} from '../src/lib/providers/jellyfin/adapter.server';
import {bootstrapJellyfinUser,syncJellyfinUser,libraryScanProgress,scanJellyfinLibrary,type JellyfinSyncContext} from '../src/lib/sync/jellyfin.server';
import {captureScreenAccessProof,tryReuseScreenAccess,screenCensusMaxAgeMs,verifiedScreenLibraries} from '../src/lib/providers/jellyfin/access-proof.server';
import {providerSchedule} from '../src/lib/providers/schedule';
import {workAssessments} from '../src/lib/collection/query.server';

const run=process.env.COAST_DB_TEST==='1'?test:test.skip;
const movies='a'.repeat(32),shows='b'.repeat(32);
const unrestricted=()=>({IsDisabled:false,EnableMediaPlayback:true,EnableRemoteAccess:true,EnableAllDevices:true,
  EnableAllFolders:true,EnabledFolders:[],BlockedMediaFolders:[],
  BlockedTags:[],AllowedTags:[],BlockUnratedItems:[],AccessSchedules:[]});
type Remote={ProviderIds?:{Tmdb:string};Id:string;Type:string;Name:string;LocationType:string;SourceType?:string;RecursiveItemCount?:number;OfficialRating?:string;ParentId?:string;SeriesId?:string;IndexNumber?:number;ParentIndexNumber?:number;UserData:{Played:boolean;IsFavorite:boolean;PlayCount:number;PlaybackPositionTicks:number}};
beforeAll(async()=>{
  if(process.env.COAST_DB_TEST!=='1')return;
  await getDb().insert(s.systemSettings).values({key:'coast',value:{experimentalMusic:false,developerMode:true}})
    .onConflictDoUpdate({target:s.systemSettings.key,set:{value:{experimentalMusic:false,developerMode:true}}});
});
async function fixture(count=104,version='10.11.0') {
  const db=getDb(),tag=crypto.randomUUID();
  const [instance]=await db.insert(s.providerInstances).values({provider:'jellyfin',name:tag,baseUrl:'https://fixture.invalid',serverIdentity:tag}).returning();
  const titles=Array.from({length:count+2},(_,index)=>({id:crypto.randomUUID(),kind:'movie' as const,title:`Cached ${index}`}));
  await db.insert(s.media).values(titles);await db.insert(s.movies).values(titles.map(title=>({mediaId:title.id})));
  const mappings=titles.map(title=>({instanceId:instance.id,externalId:crypto.randomUUID().replaceAll('-',''),mediaId:title.id,kind:'movie' as const,snapshot:{title:title.title}}));
  await db.insert(s.providerItems).values(mappings);
  await db.insert(s.externalIds).values(mappings.map(mapping=>({provider:`jellyfin:${instance.id}`,externalId:mapping.externalId,mediaKind:mapping.kind,mediaId:mapping.mediaId})));
  const catalogue = await seedTmdbCatalogue(titles);
  const remote:Remote[]=mappings.map((item,index)=>({Id:item.externalId,Type:'Movie',Name:titles[index].title,ProviderIds:{Tmdb:catalogue[index].tmdbId},LocationType:'FileSystem',
    UserData:{Played:index===0,IsFavorite:index===0,PlayCount:index===0?7:0,PlaybackPositionTicks:index===0?90000000:0}}));
  const direct:Remote[]=[];
  const accounts:JellyfinSyncContext[]=[];
  async function account(folders=[movies,shows],policy:Record<string,unknown>=unrestricted()) {
    const [user]=await db.insert(s.users).values({username:`access-${crypto.randomUUID()}`}).returning();
    const [connection]=await db.insert(s.providerConnections).values({userId:user.id,instanceId:instance.id,externalUserId:crypto.randomUUID().replaceAll('-',''),credentials:'fixture-authenticated',settings:{importPlayback:true}}).returning();
    const requests:URL[]=[];let currentPolicy=policy,currentFolders=folders,failOffset:number|null=null;
    const adapter=new JellyfinAdapter(async path=>{
      const url=new URL(path,'https://fixture.invalid');requests.push(url);
      if(url.pathname==='/System/Info/Public')return {Id:tag,ServerName:'Fixture',ProductName:'Jellyfin Server',Version:version};
      if(url.pathname==='/Users/Me')return {Id:connection.externalUserId,ServerId:tag,Policy:currentPolicy};
      if(url.pathname==='/UserViews/GroupingOptions')return currentFolders.map(Id=>({Id}));
      if(url.pathname!=='/Items')throw new Error(`Unexpected fixture request ${url.pathname}`);
      const q=url.searchParams,parent=q.get('parentId'),filter=q.get('filters'),offset=Number(q.get('startIndex')??0);
      if(failOffset===offset&&!filter)throw new Error('Census interruption');
      const ids=q.get('ids')?.split(',');
      let items=ids?[...remote,...direct].filter(item=>ids.includes(item.Id)):parent===movies?remote.slice(0,count):parent===shows?remote.slice(count):remote;
      if(connection.id!==accounts[0]?.connection.id)items=items.map(item=>({...item,UserData:{Played:false,IsFavorite:false,PlayCount:0,PlaybackPositionTicks:0}}));
      if(filter)items=items.filter(item=>filter==='IsPlayed'?item.UserData.Played:filter==='IsFavorite'?item.UserData.IsFavorite:item.UserData.PlaybackPositionTicks>0);
      return {Items:items.slice(offset,offset+Math.min(100,Number(q.get('limit')??100))),StartIndex:offset,TotalRecordCount:items.length};
    },user.id,'fixture');
    const context={connection,instance,adapter};accounts.push(context);
    return {context,user,requests,policy:(next:Record<string,unknown>)=>{currentPolicy=next;},folders:(next:string[])=>{currentFolders=next;},fail:(offset:number|null)=>{failOffset=offset;}};
  }
  const a=await account();
  return {a,account,instance,titles,mappings,remote,direct};
}

run('a yield at the last folder retains the whole screen count through reconciliation',async()=>{
  const {a}=await fixture(3,'12.4.0'),db=getDb(),c=a.context.connection;
  const [job]=await db.insert(s.outboxActions).values({userId:c.userId,connectionId:c.id,accountGeneration:c.accountGeneration,kind:'jellyfin.sync',state:'running',attempts:1,payload:{}}).returning();
  const scan=()=>syncJellyfinUser(c.userId,c.id,undefined,a.context);
  const progress=()=>libraryScanProgress(c.userId,c.id);
  await expect(jobExecution.run({id:job.id,attempts:1,purpose:'manual',started:performance.now(),checkpoints:jobCheckpointLimit-2},scan)).rejects.toBeInstanceOf(JobYield);
  expect(await progress()).toMatchObject({phase:'reconciling',processed:5,total:5});
  await jobExecution.run({id:job.id,attempts:1,purpose:'manual',started:performance.now(),checkpoints:0},scan);
  expect(await progress()).toMatchObject({phase:'complete',processed:5,total:5});
  expect(a.requests.filter(url=>url.pathname==='/Items')).toHaveLength(2);
});

run('a second series found through an episode requires fresh viewer evidence on repeat',async()=>{
  const f=await fixture(1,'12.4.0'),db=getDb(),c=f.a.context.connection;
  const show={id:crypto.randomUUID(),kind:'show' as const,title:'Series'};
  const episode={id:crypto.randomUUID(),kind:'episode' as const,title:'Pilot'};
  await db.insert(s.media).values([show,episode]);
  await db.insert(s.shows).values({mediaId:show.id});
  await db.insert(s.episodes).values({mediaId:episode.id,showId:show.id,seasonNumber:1,episodeNumber:1});
  const [root,leaf]=await seedTmdbCatalogue([show,episode]);
  const key=()=>crypto.randomUUID().replaceAll('-','');
  const series={...f.remote[1],Id:key(),Name:show.title,Type:'Series',ProviderIds:{Tmdb:root.tmdbId}};
  const parent={...series,Id:key()};
  f.remote.push(series,{...series,Id:key(),Type:'Episode',Name:episode.title,ProviderIds:{Tmdb:leaf.tmdbId},SeriesId:parent.Id,IndexNumber:1,ParentIndexNumber:1});
  f.direct.push(parent);
  const scan=()=>syncJellyfinUser(c.userId,c.id,undefined,f.a.context);
  const sources=()=>db.execute(sql`select pi.external_id,a.state,a.source->'coastListed' listed,pi.snapshot ? 'screenAccess' census
    from availability a join provider_items pi on pi.id=a.provider_item_id where a.connection_id=${c.id} and a.media_id=${show.id} order by listed`);
  await scan();
  const cold=await sources();
  expect([...cold]).toEqual([{external_id:parent.Id,state:'available',listed:false,census:false},{external_id:series.Id,state:'available',listed:true,census:true}]);
  await scan();expect([...await sources()]).toEqual([...cold]);
  f.direct.length=0;await scan();
  expect((await sources()).map(row=>row.state)).toEqual(['unavailable','available']);
});

run('12.4 full inventory establishes grantable libraries and independent-account access with the same fences',async()=>{
  const f=await fixture(2,'12.4.0');
  expect(await verifiedScreenLibraries(f.a.context)).toEqual([]);
  await syncJellyfinUser(f.a.user.id,f.a.context.connection.id,undefined,f.a.context);
  expect((await verifiedScreenLibraries(f.a.context)).map(folder=>folder.id)).toEqual([movies,shows]);
  const b=await f.account([movies]);expect(await tryReuseScreenAccess(b.context)).toBe(2);
  f.a.folders([shows]);expect((await verifiedScreenLibraries(f.a.context)).map(folder=>folder.id)).toEqual([shows]);
  f.a.policy({...unrestricted(),IsDisabled:true});expect(await verifiedScreenLibraries(f.a.context)).toEqual([]);
});

run('grantable inventory rejects partial markers, missing membership, changed source and shortened freshness',async()=>{
  const f=await fixture(1,'12.4.0'),db=getDb();
  await syncJellyfinUser(f.a.user.id,f.a.context.connection.id,undefined,f.a.context);
  const [original]=await db.select().from(s.providerInstances).where(eq(s.providerInstances.id,f.instance.id));
  const reset=()=>db.update(s.providerInstances).set({settings:original.settings}).where(eq(s.providerInstances.id,f.instance.id));
  await db.update(s.providerInstances).set({settings:{screenLibraryCensus:{[movies]:{serverIdentity:f.instance.serverIdentity,total:1,expiresAt:new Date(Date.now()+600000).toISOString()}}}}).where(eq(s.providerInstances.id,f.instance.id));
  expect(await verifiedScreenLibraries(f.a.context)).toEqual([]);
  await reset();
  await db.update(s.providerConnections).set({accountGeneration:crypto.randomUUID()}).where(eq(s.providerConnections.id,f.a.context.connection.id));
  const b=await f.account();expect(await verifiedScreenLibraries(b.context)).toEqual([]);
  await db.update(s.providerConnections).set({accountGeneration:f.a.context.connection.accountGeneration}).where(eq(s.providerConnections.id,f.a.context.connection.id));
  await db.execute(sql`update provider_items set snapshot=snapshot-'screenAccess' where instance_id=${f.instance.id}`);
  expect(await verifiedScreenLibraries(b.context)).toEqual([]);
  await syncJellyfinUser(f.a.user.id,f.a.context.connection.id,undefined,f.a.context);
  const observed=new Date(Date.now()-2*3600000).toISOString();
  await db.execute(sql`update provider_instances set settings=jsonb_set(jsonb_set(settings,ARRAY['screenLibraryCensus',${movies},'completedAt'],to_jsonb(${observed}::text)),ARRAY['screenLibraryCensus',${shows},'completedAt'],to_jsonb(${observed}::text)) || jsonb_build_object('schedule',${{...providerSchedule('jellyfin'),fullIntervalHours:1}}::jsonb) where id=${f.instance.id}`);
  expect(await verifiedScreenLibraries(b.context)).toEqual([]);
});

run('explicit virtual leaf inventory completes a mixed library without projecting access to missing files',async()=>{
  const f=await fixture(2,'12.4.0'),db=getDb();
  f.remote[0].LocationType='Virtual';
  await syncJellyfinUser(f.a.user.id,f.a.context.connection.id,undefined,f.a.context);
  expect((await verifiedScreenLibraries(f.a.context)).map(folder=>folder.id)).toEqual([movies,shows]);
  const [missing]=await db.select().from(s.providerItems).where(and(eq(s.providerItems.instanceId,f.instance.id),eq(s.providerItems.externalId,f.mappings[0].externalId)));
  expect(missing.snapshot.screenAccess).toMatchObject({libraries:{[movies]:{sourceType:'Virtual',locationType:'Virtual'}}});
  const b=await f.account([movies]);expect(await tryReuseScreenAccess(b.context)).toBe(1);
  const grants=await db.select().from(s.availability).where(eq(s.availability.connectionId,b.context.connection.id));
  expect(grants.map(row=>row.mediaId)).toEqual([f.titles[1].id]);
  expect(grants.some(row=>row.providerItemId===missing.id)).toBe(false);
  f.remote[1].LocationType='Virtual';
  await syncJellyfinUser(f.a.user.id,f.a.context.connection.id,undefined,f.a.context);
  expect((await verifiedScreenLibraries(f.a.context)).map(folder=>folder.id)).toEqual([shows]);
  const c=await f.account([movies]);expect(await tryReuseScreenAccess(c.context)).toBe(0);
  expect(await db.select().from(s.availability).where(eq(s.availability.connectionId,c.context.connection.id))).toEqual([]);
});

run('an account Coast just made goes on from what is known instead of walking the whole library',async()=>{
  const f=await fixture(),db=getDb();await syncJellyfinUser(f.a.user.id,f.a.context.connection.id,undefined,f.a.context);
  const at=new Date(Date.now()-1000),walked=(b:Awaited<ReturnType<typeof f.account>>)=>b.requests.filter(url=>url.pathname==='/Items'&&url.searchParams.get('limit')!=='10').length;
  const join=async()=>{
    const b=await f.account(),c=b.context.connection;
    const [invite]=await db.insert(s.registrationInvites).values({tokenHash:crypto.randomUUID(),expiresAt:new Date(Date.now()+86400000),defaults:{account:'managed',access:{}} as never}).returning();
    await db.insert(s.inviteClaims).values({inviteId:invite.id,userId:b.user.id,username:b.user.username});
    await db.insert(s.syncCheckpoints).values({connectionId:c.id,kind:'jellyfin-created',cursor:c.accountGeneration,completedAt:at});
    await bootstrapJellyfinUser(b.user.id,c.id,undefined,b.context,at.toISOString());
    const [connection]=await db.select().from(s.providerConnections).where(eq(s.providerConnections.id,c.id));
    await syncJellyfinUser(b.user.id,c.id,undefined,{...b.context,connection});
    const open=await db.select().from(s.availability).where(and(eq(s.availability.connectionId,c.id),eq(s.availability.state,'available')));
    const [checkpoint]=await db.select().from(s.syncCheckpoints).where(and(eq(s.syncCheckpoints.connectionId,c.id),eq(s.syncCheckpoints.kind,'jellyfin-user')));
    expect(new Set(open.map(row=>row.mediaId)).size).toBe(f.titles.length);
    expect(checkpoint).toMatchObject({cursor:null,scanId:null,completedAt:expect.any(Date)});
    expect(await libraryScanProgress(b.user.id,c.id).catch(()=>null)).toBeNull();
    return {...b,connection};
  };
  const b=await join();expect(walked(b)).toBe(0);
  // The next one is everybody's ordinary walk.
  const [connection]=await db.select().from(s.providerConnections).where(eq(s.providerConnections.id,b.connection.id));
  await syncJellyfinUser(b.user.id,connection.id,undefined,{...b.context,connection});expect(walked(b)).toBe(3);
  // One library nobody walked is enough to walk them all.
  await db.execute(sql`update provider_instances set settings=settings #- ARRAY['screenLibraryCensus',${shows}] where id=${f.instance.id}`);
  expect(walked(await join())).toBe(3);
});

run('A full user import populates library inventory; B inherits every title without a full Items traversal or A personal state',async()=>{
  const f=await fixture();await syncJellyfinUser(f.a.user.id,f.a.context.connection.id,undefined,f.a.context);
  expect(f.a.requests.filter(url=>url.pathname==='/Items').map(url=>url.searchParams.get('parentId'))).toEqual([movies,movies,shows]);
  const [instance]=await getDb().select().from(s.providerInstances).where(eq(s.providerInstances.id,f.instance.id));
  expect(Object.keys(instance.settings.screenLibraryCensus as object)).toEqual([movies,shows]);
  const [direct]=await getDb().select({source:s.availability.source}).from(s.availability)
    .where(eq(s.availability.connectionId,f.a.context.connection.id)).limit(1);
  expect(direct.source.coastArtworkAccess).toEqual({generation:f.a.context.connection.accountGeneration,server:instance.serverIdentity});
  const b=await f.account();await bootstrapJellyfinUser(b.user.id,b.context.connection.id,undefined,b.context);
  const grants=await getDb().select().from(s.availability).where(and(eq(s.availability.connectionId,b.context.connection.id),eq(s.availability.state,'available')));
  expect(grants).toHaveLength(f.titles.length);
  expect(b.requests.filter(url=>url.pathname==='/Items'&&!url.searchParams.has('filters'))).toHaveLength(0);
  expect(b.requests.filter(url=>url.pathname==='/Items'&&url.searchParams.has('filters'))).toHaveLength(3);
  for(const grant of grants) {
    expect(grant.source.coastAccessKind).toBe('library-cache');
    for(const key of ['coastUserData','Path','UserData','TranscodingUrl'])expect(key in grant.source).toBe(false);
  }
  expect(await getDb().select().from(s.trackingState).where(eq(s.trackingState.userId,b.user.id))).toHaveLength(0);
  expect(await getDb().select().from(s.syncCheckpoints).where(and(eq(s.syncCheckpoints.connectionId,b.context.connection.id),eq(s.syncCheckpoints.kind,'jellyfin-user')))).toHaveLength(0);
  const requests=b.requests.length;await bootstrapJellyfinUser(b.user.id,b.context.connection.id,undefined,b.context);expect(b.requests.length).toBe(requests);
});

run('explicit subset and blocked-library grants reuse only their actual visible library',async()=>{
  const f=await fixture(2);await syncJellyfinUser(f.a.user.id,f.a.context.connection.id,undefined,f.a.context);
  for(const policy of [{...unrestricted(),EnableAllFolders:false,EnabledFolders:[movies]},{...unrestricted(),BlockedMediaFolders:[shows]}]) {
    const b=await f.account([movies],policy);expect(await tryReuseScreenAccess(b.context)).toBe(2);
    const grants=await getDb().select().from(s.availability).where(eq(s.availability.connectionId,b.context.connection.id));
    expect(new Set(grants.map(row=>row.mediaId))).toEqual(new Set(f.titles.slice(0,2).map(row=>row.id)));
  }
});

run('restrictions, unknown policy, stale inventory and changed source generation fall back without granting access',async()=>{
  const f=await fixture(1);await syncJellyfinUser(f.a.user.id,f.a.context.connection.id,undefined,f.a.context);
  for(const policy of [{...unrestricted(),MaxParentalRating:5},{...unrestricted(),BlockedTags:['private']},{...unrestricted(),AllowedTags:['public']},
    {...unrestricted(),BlockUnratedItems:['Movie']},{...unrestricted(),AccessSchedules:[{}]},{...unrestricted(),NewVisibilityRule:true}]) {
    const b=await f.account(undefined,policy);expect(await tryReuseScreenAccess(b.context)).toBeNull();
    expect(await getDb().select().from(s.availability).where(eq(s.availability.connectionId,b.context.connection.id))).toHaveLength(0);
  }
  const b=await f.account();await getDb().update(s.providerConnections).set({accountGeneration:crypto.randomUUID()}).where(eq(s.providerConnections.id,f.a.context.connection.id));
  expect(await tryReuseScreenAccess(b.context)).toBeNull();
  await getDb().update(s.providerConnections).set({accountGeneration:f.a.context.connection.accountGeneration}).where(eq(s.providerConnections.id,f.a.context.connection.id));
  const expired=new Date(Date.now()-screenCensusMaxAgeMs()-1000).toISOString();
  await getDb().execute(sql`update provider_instances set settings=jsonb_set(jsonb_set(settings,ARRAY['screenLibraryCensus',${movies},'completedAt'],to_jsonb(${expired}::text)),ARRAY['screenLibraryCensus',${shows},'completedAt'],to_jsonb(${expired}::text)) where id=${f.instance.id}`);
  expect(await tryReuseScreenAccess(b.context)).toBeNull();
});

run('inventory freshness follows full-refresh cadence while B permissions are always fresh',async()=>{
  const f=await fixture(1);await syncJellyfinUser(f.a.user.id,f.a.context.connection.id,undefined,f.a.context);
  const observed=new Date(Date.now()-12*3600000).toISOString();
  await getDb().execute(sql`update provider_instances set settings=jsonb_set(jsonb_set(settings,ARRAY['screenLibraryCensus',${movies},'completedAt'],to_jsonb(${observed}::text)),ARRAY['screenLibraryCensus',${shows},'completedAt'],to_jsonb(${observed}::text)) where id=${f.instance.id}`);
  const b=await f.account();expect(await tryReuseScreenAccess(b.context)).toBe(f.titles.length);
  b.policy({...unrestricted(),BlockedTags:['private']});expect(await tryReuseScreenAccess(b.context)).toBeNull();
  const c=await f.account();
  await getDb().update(s.providerInstances).set({settings:sql`${s.providerInstances.settings} || jsonb_build_object('schedule',${{...providerSchedule('jellyfin'),fullIntervalHours:1}}::jsonb)`}).where(eq(s.providerInstances.id,f.instance.id));
  expect(await tryReuseScreenAccess(c.context)).toBeNull();
});

run('recent ordinary metadata refresh retains completed library provenance',async()=>{
  const f=await fixture(1),db=getDb();
  const addedAt='2024-02-03T12:00:00.000Z';
  Object.assign(f.remote[0],{DateCreated:addedAt});
  await syncJellyfinUser(f.a.user.id,f.a.context.connection.id,undefined,f.a.context);
  const [before]=await db.select().from(s.providerItems).where(and(eq(s.providerItems.instanceId,f.instance.id),eq(s.providerItems.externalId,f.mappings[0].externalId)));
  expect(before.snapshot.addedAt).toBe(addedAt);
  f.remote[0].Name='Updated shared metadata';
  Reflect.deleteProperty(f.remote[0],'DateCreated');
  await scanJellyfinLibrary(f.a.user.id,f.a.context.connection.id,false,undefined,f.a.context);
  const [after]=await db.select().from(s.providerItems).where(eq(s.providerItems.id,before.id));
  expect(after.mediaId).toBe(before.mediaId);expect(after.snapshot.title).toBe('Updated shared metadata');expect(after.snapshot.screenAccess).toEqual(before.snapshot.screenAccess);
  expect(after.snapshot.addedAt).toBe(addedAt);
  const b=await f.account();expect(await tryReuseScreenAccess(b.context)).toBe(f.titles.length);
});

run('interrupted library census publishes no partial access; a resume commits each page once',async()=>{
  const f=await fixture();f.a.fail(100);
  await expect(syncJellyfinUser(f.a.user.id,f.a.context.connection.id,undefined,f.a.context)).rejects.toThrow('Census interruption');
  const b=await f.account();expect(await tryReuseScreenAccess(b.context)).toBeNull();
  const calls=f.a.requests.filter(url=>url.pathname==='/Items'&&url.searchParams.get('startIndex')==='0').length;
  f.a.fail(null);await syncJellyfinUser(f.a.user.id,f.a.context.connection.id,undefined,f.a.context);
  expect(f.a.requests.filter(url=>url.pathname==='/Items'&&url.searchParams.get('startIndex')==='0')).toHaveLength(calls+1); // The untouched second library only.
  expect(await tryReuseScreenAccess(b.context)).toBe(f.titles.length);
});

run('C inherits the last completed inventory while B full verification is interrupted; partial new coverage is never published',async()=>{
  const f=await fixture(),db=getDb();await syncJellyfinUser(f.a.user.id,f.a.context.connection.id,undefined,f.a.context);
  const [before]=await db.select().from(s.providerInstances).where(eq(s.providerInstances.id,f.instance.id));
  const old=(before.settings.screenLibraryCensus as Record<string,{scanId:string}>)[movies].scanId;
  const b=await f.account();expect(await tryReuseScreenAccess(b.context)).toBe(f.titles.length);
  b.fail(100);await expect(syncJellyfinUser(b.user.id,b.context.connection.id,undefined,b.context)).rejects.toThrow('Census interruption');
  const [during]=await db.select().from(s.providerInstances).where(eq(s.providerInstances.id,f.instance.id));
  expect(during.settings.screenLibraryCensus).toEqual(before.settings.screenLibraryCensus);
  const [item]=await db.select().from(s.providerItems).where(and(eq(s.providerItems.instanceId,f.instance.id),eq(s.providerItems.externalId,f.mappings[0].externalId)));
  const access=item.snapshot.screenAccess as {libraries:Record<string,{scanId:string}>;completedLibraries:Record<string,{scanId:string}>};
  expect(access.libraries[movies].scanId).not.toBe(old);expect(access.completedLibraries[movies].scanId).toBe(old);
  const c=await f.account();expect(await tryReuseScreenAccess(c.context)).toBe(f.titles.length);
  expect(c.requests.filter(url=>url.pathname==='/Items')).toHaveLength(0);
  const grants=await db.select().from(s.availability).where(eq(s.availability.connectionId,c.context.connection.id));
  expect(grants).toHaveLength(f.titles.length);expect(grants.filter(row=>row.source.coastLibraryId===movies).every(row=>row.source.coastLibraryScanId===old)).toBe(true);
  const assessments=await workAssessments(c.user.id,c.user.id,f.titles.map(item=>item.id));expect(assessments.every(item=>item.availability==='available'&&!item.stale)).toBe(true);
  b.fail(null);await syncJellyfinUser(b.user.id,b.context.connection.id,undefined,b.context);
  const [after]=await db.select().from(s.providerInstances).where(eq(s.providerInstances.id,f.instance.id));
  expect((after.settings.screenLibraryCensus as Record<string,{scanId:string}>)[movies].scanId).not.toBe(old);
  const d=await f.account();expect(await tryReuseScreenAccess(d.context)).toBe(f.titles.length);
});

run('a change on the first page counts the whole library anew, also when the scan stops in between',async()=>{
  for(const stops of [false,true]) {
    const f=await fixture(),db=getDb(),scan=()=>syncJellyfinUser(f.a.user.id,f.a.context.connection.id,undefined,f.a.context);
    const census=async()=>((await db.select().from(s.providerInstances).where(eq(s.providerInstances.id,f.instance.id)))[0].settings.screenLibraryCensus as Record<string,{scanId:string}>)[movies]?.scanId;
    await scan();const first=await census();
    await scan();expect(await census()).toBe(first); // Nothing changed, so the count stands.
    f.remote[0].OfficialRating='R';
    if(stops){f.a.fail(100);await expect(scan()).rejects.toThrow('Census interruption');f.a.fail(null);}
    await scan();
    const now=await census();expect(now).toBeString();expect(now).not.toBe(first);
    const filed=await db.select({snapshot:s.providerItems.snapshot}).from(s.providerItems).where(and(eq(s.providerItems.instanceId,f.instance.id),inArray(s.providerItems.externalId,[f.mappings[0].externalId,f.mappings[103].externalId])));
    expect(filed.map(({snapshot})=>(snapshot.screenAccess as {libraries:Record<string,{scanId:string}>}).libraries[movies].scanId)).toEqual([now,now]);
    const b=await f.account();expect(await tryReuseScreenAccess(b.context)).toBe(f.titles.length);
  }
});

run('new Channel, unknown source or unknown location invalidates the retained completed library slot',async()=>{
  for(const change of [{SourceType:'Channel'},{SourceType:'Unexpected'},{LocationType:'Unknown'}]) {
    const f=await fixture(101),db=getDb();await syncJellyfinUser(f.a.user.id,f.a.context.connection.id,undefined,f.a.context);
    Object.assign(f.remote[0],change);
    const b=await f.account();b.fail(100);await expect(syncJellyfinUser(b.user.id,b.context.connection.id,undefined,b.context)).rejects.toThrow('Census interruption');
    const [item]=await db.select().from(s.providerItems).where(and(eq(s.providerItems.instanceId,f.instance.id),eq(s.providerItems.externalId,f.mappings[0].externalId)));
    const access=item.snapshot.screenAccess as {libraries:Record<string,{sourceType:string}>;completedLibraries:Record<string,unknown>};
    expect(access.libraries[movies].sourceType).toBe('Unsupported');expect(access.completedLibraries[movies]).toBeUndefined();
    const c=await f.account([movies]);expect(await tryReuseScreenAccess(c.context)).toBeNull();
    expect(await db.select().from(s.availability).where(eq(s.availability.connectionId,c.context.connection.id))).toHaveLength(0);
  }
});

run('channel and unknown file evidence cannot publish a reusable authoritative library',async()=>{
  const f=await fixture(1);f.remote[0].SourceType='Channel';await syncJellyfinUser(f.a.user.id,f.a.context.connection.id,undefined,f.a.context);
  const b=await f.account([movies]);expect(await tryReuseScreenAccess(b.context)).toBeNull();
  const proof=await captureScreenAccessProof(b.context);expect(proof?.libraryIds).toEqual([movies]);
});

run('existing personal observations are never relabelled as a fresh inherited scan',async()=>{
  const f=await fixture(1);await syncJellyfinUser(f.a.user.id,f.a.context.connection.id,undefined,f.a.context);
  const b=await f.account(),scanId=crypto.randomUUID(),verifiedAt=new Date('2025-01-01T00:00:00Z');
  const [mapping]=await getDb().select().from(s.providerItems).where(and(eq(s.providerItems.instanceId,f.instance.id),eq(s.providerItems.externalId,f.mappings[0].externalId)));
  await getDb().insert(s.availability).values({userId:b.user.id,connectionId:b.context.connection.id,providerItemId:mapping.id,mediaId:mapping.mediaId,
    sourceId:'default',source:{coastUserData:{played:true}},scanId,verifiedAt});
  expect(await tryReuseScreenAccess(b.context)).toBe(f.titles.length-1);
  const [personal]=await getDb().select().from(s.availability).where(and(eq(s.availability.connectionId,b.context.connection.id),eq(s.availability.providerItemId,mapping.id)));
  expect(personal.scanId).toBe(scanId);expect(personal.verifiedAt).toEqual(verifiedAt);expect(personal.source).toEqual({coastUserData:{played:true}});
});

run('inherited show, season and leaf access is fresh and complete before B has full personal coverage',async()=>{
  const f=await fixture(1),db=getDb();
  const hierarchy=[{id:crypto.randomUUID(),kind:'show' as const,title:'Cached series'},{id:crypto.randomUUID(),kind:'season' as const,title:'Cached season'},
    {id:crypto.randomUUID(),kind:'episode' as const,title:'Cached first'},{id:crypto.randomUUID(),kind:'episode' as const,title:'Cached second'}];
  await db.insert(s.media).values(hierarchy);await db.insert(s.shows).values({mediaId:hierarchy[0].id});
  await db.insert(s.seasons).values({mediaId:hierarchy[1].id,showId:hierarchy[0].id,seasonNumber:1});
  await db.insert(s.episodes).values(hierarchy.slice(2).map((item,index)=>({mediaId:item.id,showId:hierarchy[0].id,seasonId:hierarchy[1].id,seasonNumber:1,episodeNumber:index+1})));
  const mappings=hierarchy.map(item=>({instanceId:f.instance.id,externalId:crypto.randomUUID().replaceAll('-',''),mediaId:item.id,kind:item.kind,snapshot:{title:item.title}}));
  await db.insert(s.providerItems).values(mappings);
  const [showMatch] = await seedTmdbCatalogue([hierarchy[0]]);
  const children = await seedTmdbCatalogue([{ ...hierarchy[1], tmdbId: showMatch.tmdbId + ':season:1' }, ...hierarchy.slice(2)]);
  const catalogue = [showMatch, ...children];
  for(const [index,mapping] of mappings.entries())f.remote.push({Id:mapping.externalId,Name:hierarchy[index].title,ProviderIds:{Tmdb:catalogue[index].tmdbId},Type:['Series','Season','Episode','Episode'][index],LocationType:'FileSystem',
    SeriesId:mappings[0].externalId,ParentId:index===1?mappings[0].externalId:mappings[1].externalId,IndexNumber:index===1?1:index-1,ParentIndexNumber:1,
    ...(index<2?{RecursiveItemCount:2}:{}),UserData:{Played:false,IsFavorite:false,PlayCount:0,PlaybackPositionTicks:0}});
  await syncJellyfinUser(f.a.user.id,f.a.context.connection.id,undefined,f.a.context);
  const b=await f.account();expect(await tryReuseScreenAccess(b.context)).toBe(f.titles.length+hierarchy.length);
  const assessments=await workAssessments(b.user.id,b.user.id,hierarchy.map(item=>item.id));
  expect(assessments).toHaveLength(hierarchy.length);
  for(const item of assessments){expect(item.availability).toBe('available');expect(item.stale).toBe(false);expect(item.completed).toBe(false);}
  expect(await db.select().from(s.syncCheckpoints).where(and(eq(s.syncCheckpoints.connectionId,b.context.connection.id),eq(s.syncCheckpoints.kind,'jellyfin-user')))).toHaveLength(0);
  f.remote.find(item=>item.Id===mappings[3].externalId)!.LocationType='Virtual';
  await syncJellyfinUser(f.a.user.id,f.a.context.connection.id,undefined,f.a.context);
  const c=await f.account([shows]);expect(await tryReuseScreenAccess(c.context)).toBe(f.titles.length-1+hierarchy.length-1);
  expect(await db.select().from(s.availability).where(and(eq(s.availability.connectionId,c.context.connection.id),eq(s.availability.mediaId,hierarchy[3].id)))).toEqual([]);
  expect((await verifiedScreenLibraries(f.a.context)).map(folder=>folder.id)).toContain(shows);
  f.remote.find(item=>item.Id===mappings[0].externalId)!.LocationType='Virtual';
  await syncJellyfinUser(f.a.user.id,f.a.context.connection.id,undefined,f.a.context);
  expect((await verifiedScreenLibraries(f.a.context)).map(folder=>folder.id)).not.toContain(shows);
});

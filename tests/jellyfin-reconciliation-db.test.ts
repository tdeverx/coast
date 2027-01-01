import { seedTmdbCatalogue } from './support/tmdb-catalogue';
import {beforeAll,afterAll,expect,test} from 'bun:test';
import {and,eq,inArray,sql} from 'drizzle-orm';
import {getDb} from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import {JellyfinAdapter} from '../src/lib/providers/jellyfin/adapter.server';
import {syncJellyfinUser,executeJellyfinUserState,type JellyfinSyncContext} from '../src/lib/sync/jellyfin.server';
import {persistMusic,logMusic} from '../src/lib/music/persistence.server';
import {workAssessments} from '../src/lib/collection/query.server';
import {trackWithExports} from '../src/lib/sync/changes.server';
import {musicHistory,removeMusicListen} from '../src/lib/music/history.server';
import {reconcileProviderValue,localSyncValue} from '../src/lib/sync/values.server';
import {importJellyfinPlayback} from '../src/lib/sync/jellyfin-playback.server';
import {progressExperimentData} from '../src/lib/server/queries/progress-experiment';
const enabled=process.env.COAST_DB_TEST==='1',run=enabled?test:test.skip;
const tag=crypto.randomUUID(),albumExternal='a'.repeat(32),trackExternal='b'.repeat(32);
const remote={Played:false,PlayCount:0,PlaybackPositionTicks:0,IsFavorite:false};
const writes:Record<string,unknown>[]=[],reads:string[]=[];
let screenCopies:Record<string,unknown>[]=[],musicReads=0;
let screenPageSize=1;
let failure=false,userId:string,trackId:string,albumId:string,connection:typeof s.providerConnections.$inferSelect,instance:typeof s.providerInstances.$inferSelect,oldConfig:Record<string,unknown>|null=null;
const album={Id:albumExternal,Type:'MusicAlbum',Name:'Reconciliation album',ChildCount:1,ProviderIds:{MusicBrainzReleaseGroup:crypto.randomUUID()}};
const track={Id:trackExternal,Type:'Audio',Name:'Reconciliation track',AlbumId:albumExternal,IndexNumber:1,RunTimeTicks:120000000,ProviderIds:{MusicBrainzTrack:crypto.randomUUID()},UserData:remote};
const adapter=new JellyfinAdapter(async(path,init)=>{
 const url=new URL(path,'https://fixture.invalid');
 if(url.pathname==='/System/Info/Public')return {Id:tag,ServerName:'Fixture',ProductName:'Jellyfin Server',Version:'10.11.0'};
 if(url.pathname==='/Users/Me')return {Id:tag,ServerId:tag,Policy:{MaxParentalRating:1}};
 if(url.pathname==='/Items'){
  if(failure)throw new Error('Interrupted first page');
  const type=url.searchParams.get('includeItemTypes')??'';
  reads.push(type);
  const items=type==='MusicAlbum'?[album]:type==='Audio'?[track]:screenCopies;
  const offset=Number(url.searchParams.get('startIndex')??0),ids=url.searchParams.get('ids')?.split(',');
  if(ids){const asked=items.filter(item=>ids.includes(String(item.Id)));return {Items:asked,TotalRecordCount:asked.length,StartIndex:0};}
  return {Items:items===screenCopies?items.slice(offset,offset+screenPageSize):items,TotalRecordCount:items.length,StartIndex:offset};
 }
 if(url.pathname===`/Users/${tag}/Items/${trackExternal}`){musicReads++;return track;}
 if(url.pathname.startsWith('/UserItems/')){const body=JSON.parse(String(init?.body));writes.push(body);Object.assign(remote,body);return remote;}
 if(url.pathname.startsWith('/UserFavoriteItems/')){remote.IsFavorite=init?.method==='POST';writes.push({IsFavorite:remote.IsFavorite});return remote;}
 throw new Error(`Unexpected fixture request ${path}`);
},tag,'synthetic');
const context=():JellyfinSyncContext=>({adapter,connection,instance});
async function settings(patch:Record<string,unknown>){[connection]=await getDb().update(s.providerConnections).set({settings:patch}).where(eq(s.providerConnections.id,connection.id)).returning();}
beforeAll(async()=>{
 if(!enabled)return;const db=getDb();
 const [config]=await db.select().from(s.systemSettings).where(eq(s.systemSettings.key,'coast'));oldConfig=(config?.value as Record<string,unknown>)??null;
 await db.insert(s.systemSettings).values({key:'coast',value:{...oldConfig,experimentalMusic:true,experimentalGaming:true,experimentalParties:true}}).onConflictDoUpdate({target:s.systemSettings.key,set:{value:{...oldConfig,experimentalMusic:true,experimentalGaming:true,experimentalParties:true}}});
 const [user]=await db.insert(s.users).values({username:`music-reconcile-${tag}`}).returning();userId=user.id;
 [instance]=await db.insert(s.providerInstances).values({provider:'jellyfin',name:tag,baseUrl:'https://fixture.invalid',serverIdentity:tag}).returning();
 [connection]=await db.insert(s.providerConnections).values({userId,instanceId:instance.id,externalUserId:tag,settings:{importPlayback:false,reconcileTracking:true}}).returning();
 // Local metadata and listening history exist before this account has any access mapping.
 const savedAlbum=await persistMusic(instance.id,{id:albumExternal,kind:'album',title:album.Name,artists:[],albumArtists:[],artistNames:[],genres:[],externalIds:{musicbrainzreleasegroup:album.ProviderIds.MusicBrainzReleaseGroup}});albumId=savedAlbum.workId!;
 const saved=await persistMusic(instance.id,{id:trackExternal,kind:'track',title:track.Name,albumId:albumExternal,artists:[],albumArtists:[],artistNames:[],genres:[],externalIds:{musicbrainztrack:track.ProviderIds.MusicBrainzTrack}});trackId=saved.workId!;
 await logMusic(userId,trackId,{batchId:crypto.randomUUID()});await logMusic(userId,trackId,{batchId:crypto.randomUUID()});
 await trackWithExports(userId,{mediaId:trackId,action:'favourite',value:true});
});
afterAll(async()=>{if(!enabled||!userId)return;const db=getDb();await db.delete(s.users).where(eq(s.users.id,userId));await db.delete(s.providerInstances).where(eq(s.providerInstances.id,instance.id));await db.delete(s.works).where(inArray(s.works.id,[trackId,albumId]));if(oldConfig)await db.update(s.systemSettings).set({value:oldConfig}).where(eq(s.systemSettings.key,'coast'));else await db.delete(s.systemSettings).where(eq(s.systemSettings.key,'coast'));});
run('late mappings deliver retained music intent independently of import opt-out, without dated remote events',async()=>{
 const db=getDb();expect(await db.select().from(s.availability).where(eq(s.availability.connectionId,connection.id))).toHaveLength(0);
 expect((await db.select().from(s.reconciliationIntents).where(eq(s.reconciliationIntents.connectionId,connection.id))).length).toBeGreaterThan(0);
 await syncJellyfinUser(userId,connection.id,undefined,context());expect(writes).toHaveLength(0);
 const actions=await db.select().from(s.outboxActions).where(and(eq(s.outboxActions.connectionId,connection.id),eq(s.outboxActions.kind,'jellyfin.reconcile')));
 for(const action of actions)await executeJellyfinUserState(userId,connection.id,action.payload,context());
 expect(remote.PlayCount).toBe(2);expect(remote.IsFavorite).toBe(true);expect(writes.some(w=>'LastPlayedDate' in w)).toBe(false);
 const before={writes:writes.length,reads:musicReads};
 for(const action of actions)await executeJellyfinUserState(userId,connection.id,action.payload,context());
 expect(writes).toHaveLength(before.writes);
 expect(musicReads-before.reads).toBe(actions.length);
 // An inconsistent Played flag still needs repair even with the right count.
 remote.Played=false;
 await executeJellyfinUserState(userId,connection.id,{mediaId:trackId,field:'watched',value:true,playCount:2},context());
 expect(writes.slice(before.writes)).toEqual([{Played:true,PlayCount:2}]);
 expect(await db.select().from(s.reconciliationIntents).where(eq(s.reconciliationIntents.connectionId,connection.id))).toHaveLength(0);
 expect((await db.select().from(s.musicListens).where(eq(s.musicListens.userId,userId)))).toHaveLength(2);
});

run('reading favourites reconcile through user data without parsing a screen item', async () => {
 const db=getDb(),externalId=crypto.randomUUID().replaceAll('-','');
 const [comic]=await db.insert(s.works).values({category:'comic',kind:'comic'}).returning();
 try{
  const [item]=await db.insert(s.providerItems).values({instanceId:instance.id,mediaId:comic.id,externalId,kind:'comic'}).returning();
  await db.insert(s.availability).values({userId,connectionId:connection.id,providerItemId:item.id,mediaId:comic.id,sourceId:'default',state:'available'});
  await db.insert(s.trackingState).values({userId,mediaId:comic.id,favourite:true});
  let favourite=false,reads=0,writes=0;
  const reader=new JellyfinAdapter(async (path,init)=>{
   const url=new URL(path,'https://fixture.invalid');
   if(url.pathname==='/System/Info/Public')return {Id:tag,ServerName:'Fixture',ProductName:'Jellyfin Server',Version:'10.11.0'};
   expect(url.searchParams.get('userId')).toBe(tag);
   if(url.pathname===`/UserItems/${externalId}/UserData`){reads++;return {IsFavorite:favourite};}
   expect(url.pathname).toBe(`/UserFavoriteItems/${externalId}`);
   expect(init?.method).toBe('POST');
   writes++;favourite=true;return {IsFavorite:true};
  },tag,'synthetic');
  const payload={mediaId:comic.id,field:'favourite',value:true};
  await executeJellyfinUserState(userId,connection.id,payload,{adapter:reader,connection,instance});
  await executeJellyfinUserState(userId,connection.id,payload,{adapter:reader,connection,instance});
  expect({reads,writes,favourite}).toEqual({reads:2,writes:1,favourite:true});
 }finally{await db.delete(s.works).where(eq(s.works.id,comic.id));}
});
run('resuming a traversal preserves its original observation watermark',async()=>{
 const scanId=crypto.randomUUID(),startedAt=new Date(Date.now()-120000).toISOString(),db=getDb();
 await db.update(s.syncCheckpoints).set({cursor:'0',scanId}).where(and(eq(s.syncCheckpoints.connectionId,connection.id),eq(s.syncCheckpoints.kind,'jellyfin-user')));
 await settings({...connection.settings,userSync:{featureSignature:'1100',scanId,startedAt,processed:0,total:null,phase:'scanning'}});
 await syncJellyfinUser(userId,connection.id,undefined,context());
 const [checkpoint]=await db.select().from(s.syncCheckpoints).where(and(eq(s.syncCheckpoints.connectionId,connection.id),eq(s.syncCheckpoints.kind,'jellyfin-user')));
 expect(checkpoint.completedAt?.toISOString()).toBe(startedAt);expect(checkpoint.scanId).toBeNull();
});
run('acknowledged listening counts do not reimport Coast plays; new remote counts import once and remain undated',async()=>{
 await settings({importPlayback:true,reconcileTracking:true});await syncJellyfinUser(userId,connection.id,undefined,context());
 expect(await getDb().select().from(s.musicListens).where(eq(s.musicListens.userId,userId))).toHaveLength(2);
 remote.PlayCount=3;await syncJellyfinUser(userId,connection.id,undefined,context());await syncJellyfinUser(userId,connection.id,undefined,context());
 const rows=await getDb().select().from(s.musicListens).where(eq(s.musicListens.userId,userId));expect(rows).toHaveLength(3);expect(rows.filter(r=>r.source==='jellyfin')[0].occurredAtKnown).toBe(false);
});
run('fractional music progress uses consistent baselines and delivers without changing listen counts',async()=>{
 await settings({importPlayback:false,reconcileTracking:true});
 await getDb().update(s.musicProgress).set({positionSeconds:1.125,durationSeconds:12.045}).where(and(eq(s.musicProgress.userId,userId),eq(s.musicProgress.trackId,trackId)));
 await executeJellyfinUserState(userId,connection.id,{mediaId:trackId,field:'progress',value:1.125,durationSeconds:12.045,backfill:true},context());
 expect(remote.PlaybackPositionTicks).toBe(11250000);expect(remote.PlayCount).toBe(3);
});
run('nonempty divergent music state requires Manual review, and disabling reconciliation prevents queued backfill',async()=>{
 const db=getDb();await settings({importPlayback:false,reconcileTracking:true});await logMusic(userId,trackId,{batchId:crypto.randomUUID()});
 const before=writes.length;await executeJellyfinUserState(userId,connection.id,{mediaId:trackId,field:'watched',value:true,playCount:4,backfill:true},context());
 const [value]=await db.select().from(s.syncValues).where(and(eq(s.syncValues.connectionId,connection.id),eq(s.syncValues.mediaId,trackId),eq(s.syncValues.category,'history')));
 // Remote divergence since the agreed baseline, rather than ordinary local advancement.
 remote.PlayCount=8;await executeJellyfinUserState(userId,connection.id,{mediaId:trackId,field:'watched',value:true,playCount:4,backfill:true},context());
 const [conflict]=await db.select().from(s.syncValues).where(eq(s.syncValues.id,value.id));expect(conflict.conflict).toBe(true);
 const after=writes.length;expect(after).toBeGreaterThanOrEqual(before);
 await settings({importPlayback:false,reconcileTracking:false});remote.PlayCount=0;await executeJellyfinUserState(userId,connection.id,{mediaId:trackId,field:'watched',value:true,playCount:4,backfill:true},context());expect(writes).toHaveLength(after);
});
run('an interrupted first page invalidates old negative coverage and never removes positive observations',async()=>{
 const db=getDb();const [missing]=await db.insert(s.media).values({kind:'movie',title:`missing-${tag}`}).returning();
 try{const [before]=await workAssessments(userId,userId,[missing.id]);expect(before.availability).toBe('unavailable');failure=true;
  await expect(syncJellyfinUser(userId,connection.id,undefined,context())).rejects.toThrow('Interrupted first page');
  const [after]=await workAssessments(userId,userId,[missing.id]);expect(after.availability).toBe('unknown');const [positive]=await workAssessments(userId,userId,[trackId]);expect(positive.availability).toBe('available');expect(positive.stale).toBe(true);
  expect((await db.execute(sql`select scan_id from sync_checkpoints where connection_id=${connection.id} and kind='jellyfin-user'`))[0].scan_id).not.toBeNull();
 }finally{failure=false;await db.delete(s.media).where(eq(s.media.id,missing.id));}
});
run('an explicit mapped music favourite can fill an empty server field with imports and automatic reconciliation both disabled',async()=>{
 await settings({importPlayback:false,reconcileTracking:false});const db=getDb();
 await trackWithExports(userId,{mediaId:trackId,action:'favourite',value:false});
 await db.delete(s.syncValues).where(and(eq(s.syncValues.connectionId,connection.id),eq(s.syncValues.mediaId,trackId),eq(s.syncValues.category,'favourite')));
 remote.IsFavorite=false;await trackWithExports(userId,{mediaId:trackId,action:'favourite',value:true});
 await executeJellyfinUserState(userId,connection.id,{mediaId:trackId,field:'favourite',value:true,backfill:false},context());
 expect(remote.IsFavorite).toBe(true);expect(connection.settings.importPlayback).toBe(false);expect(connection.settings.reconcileTracking).toBe(false);
});

for (const scenario of [
  { show:'American Housewife', season:4, number:10, title:'The Bromance Before Christmas',
    alreadyWatched:9, next:11, nextTitle:'One Step Forward, Three Steps Back', source:'trakt', observeBeforeDelivery:false },
  { show:'The Simpsons', season:38, number:5, title:'The Kosmic Kruiser',
    alreadyWatched:8, next:9, nextTitle:'Jersey Score', source:'coast-review', observeBeforeDelivery:true },
]) {
  run(`${scenario.show} keeps its watched update through Jellyfin delivery and advances Continue`, async () => {
    await settings({importPlayback:true,reconcileTracking:true});
    const db = getDb(), externalId = crypto.randomUUID().replaceAll('-', '');
    const [show] = await db.insert(s.media).values({kind:'show',title:scenario.show}).returning();
    await db.insert(s.shows).values({mediaId:show.id});
    const [target, watched, next] = await db.insert(s.media).values(
      [scenario.title, 'Already watched episode', scenario.nextTitle].map(title => ({
        kind:'episode' as const, title, releaseDate:'2025-01-01', runtimeMinutes:22,
      })),
    ).returning();
    const episodes = [target, watched, next].map((row, index) => ({
      mediaId:row.id, showId:show.id, seasonNumber:scenario.season,
      episodeNumber:[scenario.number, scenario.alreadyWatched, scenario.next][index],
    }));
    const itemState = { Played:false, PlayCount:0, PlaybackPositionTicks:0 };
    const writes: string[] = [];
    const reader = new JellyfinAdapter(async (path, init) => {
      const url = new URL(path, 'https://fixture.invalid');
      if (url.pathname === '/System/Info/Public')
        return {Id:tag,ServerName:'Fixture',ProductName:'Jellyfin Server',Version:'10.11.0'};
      if (url.pathname === `/Users/${tag}/Items/${externalId}`)
        return {Id:externalId,Type:'Episode',Name:scenario.title,UserData:itemState};
      if (url.pathname === `/UserPlayedItems/${externalId}` && init?.method === 'POST') {
        writes.push(url.pathname);
        itemState.Played = true;
        return {};
      }
      throw new Error(`Unexpected fixture request ${path}`);
    }, tag, 'synthetic');
    try {
      await db.insert(s.episodes).values(episodes);
      const [item] = await db.insert(s.providerItems).values({
        instanceId:instance.id, mediaId:target.id, externalId, kind:'episode',
      }).returning();
      await db.insert(s.availability).values({
        userId, connectionId:connection.id, providerItemId:item.id,
        mediaId:target.id, sourceId:'default', state:'available',
      });
      await db.insert(s.trackingState).values({userId, mediaId:watched.id, watched:true, playCount:1});
      await db.insert(s.syncValues).values({
        connectionId:connection.id, mediaId:target.id, category:'history', remote:{value:true}, agreed:{value:true},
      });
      const result = await trackWithExports(userId, {
        mediaId:target.id, action:'watch', source:scenario.source, acknowledged:true,
      });
      expect(result.state.watched).toBe(true);
      const [job] = await db.select().from(s.outboxActions).where(and(eq(s.outboxActions.connectionId,connection.id),
        eq(s.outboxActions.kind,'jellyfin.user-state'),sql`${s.outboxActions.payload}->>'mediaId'=${target.id}`));
      async function observeUnwatched() {
        await importJellyfinPlayback(userId, connection.id, target.id, {
          kind:'episode', userData:{played:false,playCount:0,positionSeconds:0},
          sources:[], metadata:{runtimeMinutes:22},
        }, connection.accountGeneration);
      }
      const local = async () => (await db.select().from(s.trackingState)
        .where(and(eq(s.trackingState.userId,userId), eq(s.trackingState.mediaId,target.id))))[0];
      if (scenario.observeBeforeDelivery) {
        await observeUnwatched();
        expect((await local()).watched).toBe(true);
      }
      await executeJellyfinUserState(userId, connection.id, job.payload, {adapter:reader,connection,instance});
      expect(writes).toEqual([`/UserPlayedItems/${externalId}`]);
      expect(await local()).toMatchObject({watched:true,playCount:1});
      const progress = await progressExperimentData(userId, {category:'screen',view:'continue'});
      expect(progress.items.find(item => item.id === next.id)?.title).toBe(scenario.nextTitle);
      expect(progress.items.some(item => item.id === target.id)).toBe(false);

      await db.update(s.outboxActions).set({state:'succeeded'}).where(eq(s.outboxActions.id,job.id));
      await observeUnwatched();
      expect(await local()).toMatchObject({watched:false,playCount:1});
    } finally {
      await db.delete(s.works).where(inArray(s.works.id, [show.id, target.id, watched.id, next.id]));
    }
  });
}

run('duplicate accessible copies reconcile once after a complete, paginated user traversal',async()=>{
 const db=getDb(),movie=crypto.randomUUID(),external=['c'.repeat(32),'d'.repeat(32)];
 await db.insert(s.media).values({id:movie,kind:'movie',title:'Two editions'});await db.insert(s.movies).values({mediaId:movie});
 for(const id of external)await db.insert(s.providerItems).values({instanceId:instance.id,mediaId:movie,externalId:id,kind:'movie'});
 const [catalogue] = await seedTmdbCatalogue([{ id: movie, kind: 'movie', title: 'Two editions' }]);
 screenCopies=external.map((Id,index)=>({Id,Type:'Movie',Name:'Two editions',ProviderIds:{Tmdb:catalogue.tmdbId},RunTimeTicks:1200000000,UserData:{Played:index===1,IsFavorite:index===1,PlayCount:index,PlaybackPositionTicks:0,...(index===1?{LastPlayedDate:'2025-01-01T00:00:00Z'}:{})}}));
 try{
  await settings({importPlayback:true,reconcileTracking:false});
  await syncJellyfinUser(userId,connection.id,undefined,context());await syncJellyfinUser(userId,connection.id,undefined,context());
  const events=await db.select().from(s.trackingEvents).where(and(eq(s.trackingEvents.userId,userId),eq(s.trackingEvents.mediaId,movie),eq(s.trackingEvents.action,'watch')));
  expect(events).toHaveLength(1);expect((await db.select().from(s.trackingState).where(and(eq(s.trackingState.userId,userId),eq(s.trackingState.mediaId,movie))))[0].watched).toBe(true);
  expect((await db.select().from(s.trackingState).where(and(eq(s.trackingState.userId,userId),eq(s.trackingState.mediaId,movie))))[0].favourite).toBe(true);
  screenCopies.forEach(item=>Object.assign(item.UserData as object,{Played:false,IsFavorite:false}));
  await syncJellyfinUser(userId,connection.id,undefined,context());
  expect((await db.select().from(s.trackingState).where(and(eq(s.trackingState.userId,userId),eq(s.trackingState.mediaId,movie))))[0].watched).toBe(false);
 }finally{screenCopies=[];await db.delete(s.media).where(eq(s.media.id,movie));await db.delete(s.works).where(eq(s.works.id,movie));}
});

run('screen reconciliation crosses its 100-title boundary without skipping or repeating history',async()=>{
 const db=getDb(),titles=Array.from({length:101},(_,index)=>({id:crypto.randomUUID(),kind:'movie' as const,title:`Paged observation ${index}`}));
 await db.insert(s.media).values(titles);await db.insert(s.movies).values(titles.map(title=>({mediaId:title.id})));
 const copies=titles.map(title=>({externalId:crypto.randomUUID().replaceAll('-',''),mediaId:title.id}));
 copies.push({externalId:crypto.randomUUID().replaceAll('-',''),mediaId:titles[100].id});
 await db.insert(s.providerItems).values(copies.map(copy=>({...copy,instanceId:instance.id,kind:'movie' as const})));
 const catalogue = new Map((await seedTmdbCatalogue(titles)).map(item => [item.id, item.tmdbId]));
 screenCopies=copies.map(copy=>({Id:copy.externalId,Type:'Movie',Name:'Paged observation',ProviderIds:{Tmdb:catalogue.get(copy.mediaId)!},UserData:{Played:true,IsFavorite:false,PlayCount:1,PlaybackPositionTicks:0,LastPlayedDate:'2025-01-01T00:00:00Z'}}));
 screenPageSize=100;
 try{
  await settings({importPlayback:true,reconcileTracking:false});
  await syncJellyfinUser(userId,connection.id,undefined,context());
  await syncJellyfinUser(userId,connection.id,undefined,context());
  const events=await db.select().from(s.trackingEvents).where(and(eq(s.trackingEvents.userId,userId),inArray(s.trackingEvents.mediaId,titles.map(title=>title.id)),eq(s.trackingEvents.action,'watch')));
  expect(events).toHaveLength(101);expect(new Set(events.map(event=>event.mediaId)).size).toBe(101);
 }finally{
  screenCopies=[];screenPageSize=1;
  await db.delete(s.media).where(inArray(s.media.id,titles.map(title=>title.id)));
  await db.delete(s.works).where(inArray(s.works.id,titles.map(title=>title.id)));
 }
});

run('a music-only account resumes its retained track stage without restarting albums',async()=>{
 const db=getDb(),scanId=crypto.randomUUID(),startedAt=new Date(Date.now()-120000).toISOString();
 await db.update(s.users).set({settings:{features:{screen:false}}}).where(eq(s.users.id,userId));
 await db.insert(s.syncCheckpoints).values({connectionId:connection.id,kind:'jellyfin-user',cursor:'0',scanId}).onConflictDoUpdate({target:[s.syncCheckpoints.connectionId,s.syncCheckpoints.kind],set:{cursor:'0',scanId,completedAt:null}});
 await settings({...connection.settings,userSync:{featureSignature:'0100',scanId,startedAt,accountGeneration:connection.accountGeneration,processed:0,total:null,phase:'music-tracks',musicOffset:0,musicFilter:0,traversalTotal:null}});
 reads.length=0;
 try{
  await syncJellyfinUser(userId,connection.id,undefined,context());
  expect(reads).toContain('Audio');expect(reads).not.toContain('MusicAlbum');
  expect(reads.every(type=>type==='Audio')).toBe(true);
 }finally{await db.update(s.users).set({settings:{}}).where(eq(s.users.id,userId));}
});

run('local-only music removals survive raw provider observations and future imports without counter loss or false conflicts',async()=>{
 const db=getDb(),savedRemote={...remote},viewer=crypto.randomUUID();
 await db.insert(s.users).values({id:viewer,username:`removed-music-${viewer}`});
 const [source]=await db.insert(s.providerConnections).values({userId:viewer,instanceId:instance.id,externalUserId:tag,settings:{importPlayback:true,reconcileTracking:false}}).returning();
 const sync=()=>syncJellyfinUser(viewer,source.id,undefined,{adapter,connection:source,instance});
 const state=async()=>{
  const [progress]=await db.select().from(s.musicProgress).where(and(eq(s.musicProgress.userId,viewer),eq(s.musicProgress.trackId,trackId)));
  const [value]=await db.select().from(s.syncValues).where(and(eq(s.syncValues.connectionId,source.id),eq(s.syncValues.mediaId,trackId),eq(s.syncValues.category,'history')));
  return {progress,value,total:(await musicHistory(viewer,trackId)).total};
 };
 try{
  Object.assign(remote,{Played:true,PlayCount:2,PlaybackPositionTicks:0,IsFavorite:false});
  await sync();expect((await state()).total).toBe(2);
  const removed=(await musicHistory(viewer,trackId)).items[0];
  await db.update(s.musicProgress).set({positionSeconds:42,durationSeconds:120}).where(and(eq(s.musicProgress.userId,viewer),eq(s.musicProgress.trackId,trackId)));
  await removeMusicListen(viewer,trackId,removed.id);
  expect(await db.transaction(tx=>localSyncValue(tx,viewer,trackId.toUpperCase(),'history'))).toEqual({value:true,playCount:2});
  await sync();await sync();
  let current=await state();
  expect(current).toMatchObject({total:1,progress:{playCount:1,positionSeconds:42},value:{conflict:false,remote:{playCount:2,importedPlayCount:2}}});
  remote.PlayCount=3;await sync();await sync();
  expect(await state()).toMatchObject({total:2,progress:{playCount:2},value:{conflict:false,remote:{playCount:3,importedPlayCount:3}}});
  const coastBatch=crypto.randomUUID();await logMusic(viewer,trackId,{batchId:coastBatch});
  await sync();expect(await state()).toMatchObject({total:3,progress:{playCount:3},value:{conflict:false}});
  remote.PlayCount=4;await sync();
  expect(await state()).toMatchObject({total:4,progress:{playCount:4},value:{conflict:false,remote:{playCount:4,importedPlayCount:4}}});
  await db.update(s.users).set({settings:{syncConflictWinner:source.id}}).where(eq(s.users.id,viewer));
  const otherCoastBatch=crypto.randomUUID();await logMusic(viewer,trackId,{batchId:otherCoastBatch});
  remote.PlayCount=7;await sync();
  expect(await state()).toMatchObject({total:8,progress:{playCount:8},value:{conflict:false,remote:{playCount:7,importedPlayCount:7}}});
  // Outbound observations can accept an aggregate before the traversal imports its occurrences.
  await reconcileProviderValue(viewer,source.id,trackId,'history',{value:true,playCount:10},{source:'jellyfin',accountGeneration:source.accountGeneration});
  expect(await state()).toMatchObject({total:8,progress:{playCount:8},value:{remote:{playCount:10,importedPlayCount:7}}});
  remote.PlayCount=10;await sync();await sync();
  expect(await state()).toMatchObject({total:11,progress:{playCount:11},value:{conflict:false,remote:{playCount:10,importedPlayCount:10}}});
  remote.PlayCount=11;await sync();
  current=await state();expect(current).toMatchObject({total:12,progress:{playCount:12},value:{conflict:false,remote:{playCount:11,importedPlayCount:11}}});
  const retained=await db.select().from(s.musicListens).where(and(eq(s.musicListens.userId,viewer),eq(s.musicListens.trackId,trackId)));
  expect(retained.filter(entry=>entry.source==='coast').map(entry=>entry.batchId).sort()).toEqual([coastBatch,otherCoastBatch].sort());
  expect(retained.some(entry=>entry.id===removed.id)).toBe(false);
 }finally{Object.assign(remote,savedRemote);await db.delete(s.users).where(eq(s.users.id,viewer));}
});

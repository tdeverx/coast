import {afterAll,expect,test} from 'bun:test';
import {eq,inArray} from 'drizzle-orm';
import {closeDb,getDb,getSql} from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import {mediaViewsForIds} from '../src/lib/server/queries/media';
import {continuationIds} from '../src/lib/server/queries/continuations';
import {handler} from '../src/lib/server/api/index.server';
import {progressExperimentData} from '../src/lib/server/queries/progress-experiment';
import {playbackContinuation,playbackQueue} from '../src/lib/playback/continuation.server';
import {setRewatch} from '../src/lib/core/tracking/rewatch.server';
const run=process.env.COAST_DB_TEST==='1'?test:test.skip;
afterAll(async()=>{if(process.env.COAST_DB_TEST==='1')await closeDb();});
async function fixture(body:(f:{user:string;show:string;ids:string[];season:string;followingSeason:string;available:(id:string)=>Promise<void>;item:(id:string)=>ReturnType<typeof mediaViewsForIds>})=>Promise<void>,extraEpisodes=0){
 const db=getDb(),user=crypto.randomUUID(),instance=crypto.randomUUID(),connection=crypto.randomUUID();
 const [show,season,followingSeason,specialSeason,...ids]=Array.from({length:9+extraEpisodes},()=>crypto.randomUUID());
 const all=[show,season,followingSeason,specialSeason,...ids];
 await db.insert(s.users).values({id:user,username:`postplay-${user}`});
 await db.insert(s.providerInstances).values({id:instance,provider:'jellyfin',name:'Post-play fixture',baseUrl:'https://fixture.invalid'});
 await db.insert(s.providerConnections).values({id:connection,userId:user,instanceId:instance,status:'connected',externalUserId:'fixture'});
 await db.insert(s.media).values([{id:show,kind:'show',title:'Post-play series'},
  ...[season,followingSeason,specialSeason].map(id=>({id,kind:'season' as const,title:'Season'})),
  ...ids.map((id,index)=>({id,kind:'episode' as const,title:`Episode ${index+1}`,releaseDate:'2018-01-01',runtimeMinutes:30}))]);
 await db.insert(s.shows).values({mediaId:show});
 await db.insert(s.seasons).values([{mediaId:season,showId:show,seasonNumber:1},{mediaId:followingSeason,showId:show,seasonNumber:2},{mediaId:specialSeason,showId:show,seasonNumber:0}]);
 await db.insert(s.episodes).values(ids.map((mediaId,index)=>({mediaId,showId:show,seasonId:index===3?followingSeason:index===4?specialSeason:season,
  seasonNumber:index===3?2:index===4?0:1,episodeNumber:index<3?index+1:index>=5?index-1:1,isSpecial:index===4})));
 const available=async(id:string)=>{const [item]=await db.insert(s.providerItems).values({instanceId:instance,externalId:id,mediaId:id,kind:'episode'}).returning();
  await db.insert(s.availability).values({userId:user,connectionId:connection,mediaId:id,providerItemId:item.id,state:'available'});};
 try{await body({user,show,ids,season,followingSeason,available,item:id=>mediaViewsForIds(user,[id])});}
 finally{await db.delete(s.users).where(eq(s.users.id,user));await db.delete(s.providerInstances).where(eq(s.providerInstances.id,instance));await db.delete(s.works).where(inArray(s.works.id,all));}
}
const snapshot=async(user:string)=>({state:await getSql()`select * from tracking_state where user_id=${user} order by media_id`,
 history:await getSql()`select * from tracking_events where user_id=${user} order by id`,rewatches:await getSql()`select * from rewatches where user_id=${user} order by media_id`});
run('post-play projects only the finishing episode and does not save watches or alter resume state',async()=>fixture(async f=>{
 const db=getDb(),[current,next]=f.ids;
 await db.insert(s.trackingState).values({userId:f.user,mediaId:current,positionSeconds:120,durationSeconds:1800});
 await f.available(next);const [item]=await f.item(current),before=await snapshot(f.user);
 expect((await continuationIds(f.user,[current],false)).nextIds).toEqual([]);
 const plan=await continuationIds(f.user,[current],false,false,true,undefined,current);
 expect(plan.resumeIds).not.toContain(current);expect(plan.nextIds).toEqual([next]);
 expect(await playbackContinuation(f.user,item)).toMatchObject({id:next,kind:'episode',available:true});
 expect(await snapshot(f.user)).toEqual(before);
}));
run('rewatching E2 offers watched E3 at the playback endpoint while Progress stays on E7',async()=>fixture(async f=>{
 const db=getDb(),[first,current,next,,,four,five,six,seven]=f.ids;
 await db.insert(s.trackingState).values([first,current,next,four,five,six].map(mediaId=>({
  userId:f.user,mediaId,watched:true,lastWatchedAt:new Date('2020-01-01'),
 })));
 for(const id of [current,next,seven])await f.available(id);
 const [access]=await db.select().from(s.availability).where(eq(s.availability.mediaId,current));
 const [connection]=await db.select().from(s.providerConnections).where(eq(s.providerConnections.id,access.connectionId));
 const [session]=await db.insert(s.playbackSessions).values({
  userId:f.user,mediaId:current,connectionId:connection.id,accountGeneration:connection.accountGeneration,
  providerItemId:access.providerItemId,sourceId:'original',delivery:'direct',streamPath:'/',state:'stopped',expiresAt:new Date(Date.now()+60000),
 }).returning();
 const progress=async()=> (await progressExperimentData(f.user,{category:'screen',view:'continue'},{preview:true})).items.map(item=>item.id);
 const before=await snapshot(f.user);
 expect(await progress()).toEqual([seven]);
 const path=`playback/${session.id}/continuation`,url=new URL('/api/v1/'+path,'https://fixture.invalid');
 const response=await handler({url,request:new Request(url),params:{path},locals:{user:{id:f.user,username:'viewer',role:'user',settings:{}}}} as Parameters<typeof handler>[0]);
 expect(response.status).toBe(200);
 expect(await response.json()).toMatchObject({item:{id:current},next:{id:next,available:true}});
 expect(await progress()).toEqual([seven]);
 expect(await snapshot(f.user)).toEqual(before);
},4));
run('the queue of an episode is its whole show in order, without specials, what has not aired and what someone dropped',async()=>fixture(async f=>{
 const db=getDb(),[first,second,last,nextSeason,special]=f.ids;
 await db.insert(s.trackingState).values({userId:f.user,mediaId:first,watched:true,lastWatchedAt:new Date('2020-01-01')});
 const before=await snapshot(f.user),order=async(id:string)=>(await playbackQueue(f.user,(await f.item(id))[0])).map(item=>item.id);
 expect(await order(second)).toEqual([first,second,last,nextSeason]);
 expect(await order(special)).toEqual([special]);
 expect(await snapshot(f.user)).toEqual(before);
 await db.insert(s.trackingState).values({userId:f.user,mediaId:last,dropped:true});
 await db.update(s.media).set({releaseDate:'2999-01-01'}).where(eq(s.media.id,nextSeason));
 expect(await order(second)).toEqual([first,second]);
}));
run('post-play never skips an unavailable next episode for a later playable episode',async()=>fixture(async f=>{
 const [current,missing,later]=f.ids;await f.available(later);
 const [item]=await f.item(current),before=await snapshot(f.user);
 expect(await playbackContinuation(f.user,item)).toMatchObject({id:missing,available:false});
 expect(await snapshot(f.user)).toEqual(before);
}));
run('season handoff selects the first regular episode without substituting a special or inventing a later episode',async()=>fixture(async f=>{
 const db=getDb(),[first,second,last,nextSeason,special]=f.ids;
 await db.insert(s.trackingState).values([first,second].map(mediaId=>({userId:f.user,mediaId,watched:true,lastWatchedAt:new Date('2020-01-01')})));
 await f.available(special);const before=await snapshot(f.user),[item]=await f.item(last);
 expect(await playbackContinuation(f.user,item)).toMatchObject({id:nextSeason,available:false});
 const [specialItem]=await f.item(special);expect(await playbackContinuation(f.user,specialItem)).toBeNull();
 expect(await snapshot(f.user)).toEqual(before);
 await db.insert(s.trackingState).values({userId:f.user,mediaId:nextSeason,watched:true,lastWatchedAt:new Date('2020-01-01')});
 const [final]=await f.item(nextSeason);expect(await playbackContinuation(f.user,final)).toBeNull();
 const [series]=await f.item(f.show);expect(await playbackContinuation(f.user,series)).toBeNull();
}));
run('post-play respects the current user’s rewatch boundary without changing existing history',async()=>fixture(async f=>{
 const db=getDb(),[current,next]=f.ids;
 await db.insert(s.trackingState).values(f.ids.slice(0,4).map(mediaId=>({userId:f.user,mediaId,watched:true,lastWatchedAt:new Date('2020-01-01')})));
 await setRewatch(f.user,{mediaId:f.show,startedAt:'2021-01-01T00:00:00Z'});
 const before=await snapshot(f.user),[item]=await f.item(current);
 expect(await playbackContinuation(f.user,item)).toMatchObject({id:next});
 expect(await snapshot(f.user)).toEqual(before);
}));
run('upcoming post-play episodes require the viewer’s Planning permission and do not enter normal Progress',async()=>fixture(async f=>{
 const db=getDb(),[current,next,later,following]=f.ids;
 await db.update(s.media).set({releaseDate:'2100-01-01'}).where(inArray(s.media.id,[next,later,following]));
 const [item]=await f.item(current),before=await snapshot(f.user);
 await db.update(s.users).set({settings:{featurePermissions:{planning:false}}}).where(eq(s.users.id,f.user));
 expect(await playbackContinuation(f.user,item)).toBeNull();
 await db.update(s.users).set({settings:{featurePermissions:{planning:true},features:{planning:true}}}).where(eq(s.users.id,f.user));
 await db.insert(s.metadataSnapshots).values({mediaId:next,provider:'trakt',releaseDate:'2100-01-01',raw:{firstAiredAt:'2100-01-01T18:00:00Z'}});
 expect(await playbackContinuation(f.user,item)).toMatchObject({id:next,releaseDate:'2100-01-01',available:false,firstAiredAt:'2100-01-01T18:00:00.000Z'});
 await db.insert(s.metadataOverrides).values({mediaId:next,releaseDate:'2100-01-02'});
 const overridden=await playbackContinuation(f.user,item);
 expect(overridden?.releaseDate).toBe('2100-01-02');expect(overridden?.firstAiredAt).toBeUndefined();
 const normal=await continuationIds(f.user,[current],false,false,true,undefined,current);
 expect([...normal.nextIds,...normal.newSeasonIds]).toEqual([]);
 await db.update(s.users).set({settings:{featurePermissions:{planning:true},features:{planning:false}}}).where(eq(s.users.id,f.user));
 expect(await playbackContinuation(f.user,item)).toBeNull();
 expect(await snapshot(f.user)).toEqual(before);
}));
run('Planning does not skip an earlier unavailable episode for an upcoming one',async()=>fixture(async f=>{
 const db=getDb(),[current,missing,later,following]=f.ids;
 await db.update(s.users).set({settings:{featurePermissions:{planning:true}}}).where(eq(s.users.id,f.user));
 await db.update(s.media).set({releaseDate:'2100-01-01'}).where(inArray(s.media.id,[later,following]));
 const [item]=await f.item(current),before=await snapshot(f.user);
 expect(await playbackContinuation(f.user,item)).toMatchObject({id:missing,available:false});
 expect(await snapshot(f.user)).toEqual(before);
}));

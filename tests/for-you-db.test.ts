import {beforeAll,afterAll,expect,test} from 'bun:test';
import {and,eq,sql} from 'drizzle-orm';
import {getDb,getSql,closeDb} from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import {getConfig} from '../src/lib/server/config';
import {progressData,tabbedProgressData} from '../src/lib/server/queries/progress';
import {friendDiscovery} from '../src/lib/social/insights.server';
import {activityFeed} from '../src/lib/social/queries.server';
import {progressExperimentData} from '../src/lib/server/queries/progress-experiment';
import {mediaActionData,mediaHistory} from '../src/lib/server/queries/media-actions';
import {trackWithExports} from '../src/lib/sync/changes.server';
import {setRewatch} from '../src/lib/core/tracking/rewatch.server';
import {createPlaythrough,updatePlaythrough} from '../src/lib/core/games/service.server';
import {updateReading} from '../src/lib/core/reading/service.server';
import {importReading} from '../src/lib/catalogue/reading.server';
import {cardArtwork} from '../src/lib/media/artwork';
import {progressCardStyle} from '../src/lib/ui/progress-card-style';
import {TraktAdapter} from '../src/lib/providers/trakt/adapter.server';
import {saveTraktAirSchedule} from '../src/lib/catalogue/air-schedule.server';
import {continuationIds} from '../src/lib/server/queries/continuations';
import {librarySegmentCondition} from '../src/lib/server/queries/library-segments';
const run=process.env.COAST_DB_TEST==='1'?test:test.skip;
const user=crypto.randomUUID(),friend=crypto.randomUUID();
const show=crypto.randomUUID(),season=crypto.randomUUID(),episodes=[crypto.randomUUID(),crypto.randomUUID()],game=crypto.randomUUID(),track=crypto.randomUUID();
beforeAll(async()=>{
 if(process.env.COAST_DB_TEST!=='1')return;
 const db=getDb(),config=await getConfig();
 await db.insert(s.systemSettings).values({key:'coast',value:{...config,experimentalMusic:true,experimentalGaming:true,experimentalParties:true}}).onConflictDoUpdate({target:s.systemSettings.key,set:{value:{...config,experimentalMusic:true,experimentalGaming:true,experimentalParties:true}}});
 await db.insert(s.users).values([{id:user,username:`for-you-${user}`},{id:friend,username:`for-you-${friend}`,settings:{profile:{avatar:'/fixture-avatar.gif'}}}]);
 await db.insert(s.friendships).values({userA:[user,friend].sort()[0],userB:[user,friend].sort()[1],state:'accepted',requestedBy:user});
 await db.insert(s.media).values([{id:show,kind:'show',title:'Friend show'},{id:season,kind:'season',title:'Season one'},...episodes.map((id,index)=>({id,kind:'episode' as const,title:`Episode ${index+1}`, releaseDate: '2020-01-01',runtimeMinutes:30}))]);
 await db.insert(s.shows).values({mediaId:show});await db.insert(s.seasons).values({mediaId:season,showId:show,seasonNumber:1});
 await db.insert(s.episodes).values(episodes.map((id,index)=>({mediaId:id,showId:show,seasonId:season,seasonNumber:1,episodeNumber:index+1})));
 await db.insert(s.games).values({id:game,title:'Active game'});
 await db.insert(s.works).values({id:track,category:'music',kind:'track'});
 await db.insert(s.musicWorks).values({id:track,kind:'track',title:'Resumable track'});
});
afterAll(async()=>{if(process.env.COAST_DB_TEST==='1')await closeDb();});
run('Next combines saved and queued titles once, filters before 60-item pagination',async()=>{
 const db=getDb(),movies=Array.from({length:61},()=>crypto.randomUUID());
 await db.insert(s.media).values(movies.map((id,index)=>({id,kind:'movie' as const,title:`Saved ${index}`})));
 await db.insert(s.trackingState).values(movies.map(mediaId=>({mediaId,userId:user,watchlist:true})));
 await db.insert(s.upNext).values({userId:user,mediaId:movies[0]});
 const first=await progressData(user,{view:'next'}),second=await progressData(user,{view:'next',page:2});
 expect(first.total).toBe(61);expect(first.pages).toBe(2);expect(first.items).toHaveLength(60);expect(second.items).toHaveLength(1);
 expect(new Set([...first.items,...second.items].map(i=>i.id)).size).toBe(61);
 expect((await progressData(user,{view:'next',scope:'available'})).total).toBe(0);
});
run('Playing and Listening use concrete activity and retain feature/privacy gates',async()=>{
 const db=getDb();await db.insert(s.gamePlaythroughs).values({userId:user,gameId:game,status:'in-progress'});
 await db.insert(s.musicProgress).values({userId:user,trackId:track,positionSeconds:50,durationSeconds:200});
 expect((await progressData(user,{category:'screen'})).emptyAllMedia).toBe(false);
 expect((await progressData(user,{category:'game'})).items.map(i=>i.id)).toEqual([game]);
 expect((await progressData(user,{category:'music'})).items.map(i=>'workId' in i?i.workId:i.id)).toEqual([track]);
 expect((await progressData(user,{category:'music',scope:'available'})).items).toHaveLength(0);
 await getSql()`update users set settings=${{social:{sections:{progress:'private'}}}}::jsonb where id=${user}`;
 await expect(progressData(user,{category:'game'},friend)).rejects.toThrow();
 await getSql()`update users set settings='{}'::jsonb where id=${user}`;
 await db.insert(s.trackingState).values({userId:user,mediaId:game,favourite:true,watchlist:true});
 expect((await progressData(user,{category:'game',view:'favourites'})).items.map(i=>i.id)).toEqual([game]);
 expect((await progressData(user,{category:'game',view:'next'})).items).toHaveLength(0);
 await getSql()`update game_playthroughs set status='completed',completed_at=now() where user_id=${user}`;
 expect((await progressData(user,{category:'game'})).items).toHaveLength(0);
 expect((await progressData(user,{category:'game',view:'next'})).items).toEqual([]);
 expect((await progressData(user,{category:'game',view:'finished'})).items.map(i=>i.id)).toEqual([game]);
});
run('grouped episode activity uses the show and a concise count with a privacy-safe actor',async()=>{
 const db=getSql();for(let i=0;i<episodes.length;i++)await db`insert into social_activity(user_id,work_id,source_key,event_kind,section,source,occurred_at) values(${friend},${episodes[i]},${'for-you:'+episodes[i]},'watch','activity','coast',now()+${i}*interval '1 minute')`;
 const feed=await activityFeed(user),item=feed.items.find(i=>i.id===show)!;
 expect(item.kind).toBe('show');expect(item.captionSubtitle).toBe('Watched 2 episodes');expect(item.captionActor?.avatar).toBe('/fixture-avatar.gif');
 await db`update users set settings=${{social:{sections:{details:'private'}},profile:{avatar:'/fixture-avatar.gif'}}}::jsonb where id=${friend}`;
 expect((await activityFeed(user)).items.find(i=>i.id===show)?.captionActor?.avatar).toBeNull();
});

run('repeated dated Jellyfin snapshots appear once as ordinary watches without deleting history',async()=>{
 const db=getDb(),raw=getSql(),ids:string[]=Array.from({length:21},()=>crypto.randomUUID());
 await db.insert(s.media).values(ids.map(id=>({id,kind:'movie' as const,title:'Imported movie'})));
 for(const batch of ['first','repeat'])for(const id of ids)await raw`insert into social_activity(user_id,work_id,source_key,event_kind,section,source,batch_key,occurred_at,date_known) values(${friend},${id},${'repeat:'+batch+':'+id},'watch','activity','jellyfin',${'repeat:'+batch},'2020-01-01T00:00:00Z',true)`;
 const watches=(await activityFeed(user,{friendId:friend})).events.filter(event=>ids.includes(event.workId));
 expect(watches).toHaveLength(21);expect(watches.every(e=>e.eventKind==='watch'&&e.count===1)).toBe(true);
 expect((await raw`select count(*)::int n from social_activity where source_key like 'repeat:%'`)[0].n).toBe(42);
});

run('an actively watched saved show remains in Continue rather than duplicating Next',async()=>{
 const db=getDb();await db.insert(s.trackingState).values([{userId:user,mediaId:show,watchlist:true},{userId:user,mediaId:episodes[0],positionSeconds:30,durationSeconds:1800}]);
 expect((await progressData(user,{view:'watching',kind:'show'})).items.map(item=>item.id)).toContain(episodes[0]);
 expect((await progressData(user,{view:'next',kind:'show'})).items).toHaveLength(0);
});

run('Progress and Next omit today’s, future and undated episodes before counts',async()=>{
 const db=getDb(),owner=crypto.randomUUID(),series=crypto.randomUUID(),seasonId=crypto.randomUUID();
 const [aired,future,undated]=Array.from({length:3},()=>crypto.randomUUID());
 await db.insert(s.users).values({id:owner,username:`aired-${owner}`});
 await db.insert(s.media).values([
  {id:series,kind:'show',title:'Airing show'}, {id:seasonId,kind:'season',title:'Season 1'},
  {id:aired,kind:'episode',title:'Aired',releaseDate:'2020-01-01'},
  {id:future,kind:'episode',title:'Future',releaseDate:'2099-01-01'},
  {id:undated,kind:'episode',title:'Unknown'},
 ]);
 await db.insert(s.shows).values({mediaId:series});
 await db.insert(s.seasons).values({mediaId:seasonId,showId:series,seasonNumber:1});
 await db.insert(s.episodes).values([aired,future,undated].map((mediaId,index)=>({mediaId,showId:series,seasonId,seasonNumber:1,episodeNumber:index+1})));
 await db.insert(s.trackingState).values([{userId:owner,mediaId:aired,watched:true},{userId:owner,mediaId:undated,positionSeconds:30,durationSeconds:300}]);
 await db.insert(s.upNext).values([future,undated].map(mediaId=>({userId:owner,mediaId})));
 for(const view of ['watching','next','up-next'] as const){
  expect(await progressData(owner,{view})).toMatchObject({items:[],total:0});
 }
 expect(await progressExperimentData(owner,{category:'screen',view:'next'},{preview:true})).toMatchObject({items:[],total:0});
 const {detailsData}=await import('../src/lib/server/queries/media');
 const season=await detailsData(owner,seasonId);
 expect(season.item.trackingProgress).toEqual({unit:'episodes',value:1,total:1});
 expect(season.episodes.map(item=>item.id)).toEqual([aired,future,undated]);
 const date=(daysAgo:number)=>new Date(Date.now()-daysAgo*86_400_000).toISOString().slice(0,10);
 await db.insert(s.metadataOverrides).values({mediaId:future,releaseDate:date(0)});
 for(const view of ['watching','next','up-next'] as const){
  expect(await progressData(owner,{view})).toMatchObject({items:[],total:0});
 }
 expect(await progressExperimentData(owner,{category:'screen',view:'continue'},{preview:true})).toMatchObject({items:[],total:0});
 expect(await progressExperimentData(owner,{category:'screen',view:'next'},{preview:true})).toMatchObject({items:[],total:0});
 expect((await detailsData(owner,seasonId)).item.trackingProgress).toEqual({unit:'episodes',value:1,total:2});
 await db.update(s.metadataOverrides).set({releaseDate:date(1)}).where(eq(s.metadataOverrides.mediaId,future));
 expect((await progressData(owner,{view:'watching'})).items.map(item=>item.id)).toEqual([future]);
 expect((await progressData(owner,{view:'next'})).items.map(item=>item.id)).toEqual([future]);
 expect((await progressExperimentData(owner,{category:'screen',view:'next'},{preview:true})).items.map(item=>item.id)).toEqual([future]);
 expect(await progressExperimentData(owner,{category:'screen',view:'next',scope:'available'},{preview:true})).toMatchObject({items:[],total:0});
});

run('Progress prefers the episode airtime and falls back to a time-zoned series schedule',async()=>{
 const db=getDb(),owner=crypto.randomUUID(),series=crypto.randomUUID(),seasonId=crypto.randomUUID(),next=crypto.randomUUID();
 const today=new Date().toISOString().slice(0,10);
 await db.insert(s.users).values({id:owner,username:`schedule-${owner}`});
 await db.insert(s.media).values([{id:series,kind:'show',title:'Scheduled show'},{id:seasonId,kind:'season',title:'Season 1'},
   {id:next,kind:'episode',title:'Scheduled episode',releaseDate:today}]);
 await db.insert(s.shows).values({mediaId:series});
 await db.insert(s.seasons).values({mediaId:seasonId,showId:series,seasonNumber:1});
 await db.insert(s.episodes).values({mediaId:next,showId:series,seasonId,seasonNumber:1,episodeNumber:1});
 await db.insert(s.externalIds).values({mediaId:series,mediaKind:'show',provider:'tmdb',externalId:'987654309'});
 await db.insert(s.upNext).values({userId:owner,mediaId:next});
 const [instance]=await db.insert(s.providerInstances).values({provider:'trakt',name:'Schedule fixture',baseUrl:'https://fixture.invalid'}).returning({id:s.providerInstances.id});
 const store=async(firstAiredAt:string|null,time:string,timezone:string)=>{
   const adapter=new TraktAdapter(async path=>{
     expect(path).toBe(`/calendars/all/shows/${today}/8?extended=full`);
     return [{first_aired:firstAiredAt,show:{ids:{tmdb:987654309,trakt:987654308},airs:{time,timezone}},
       episode:{season:1,number:1,ids:{trakt:987654307}}}];
   },'fixture');
   const schedule=await adapter.airSchedule(today);
   await db.transaction(tx=>saveTraktAirSchedule(tx,instance.id,schedule));
 };
 const progress=()=>progressExperimentData(owner,{view:'next'},{preview:true});
 await store(new Date(Date.now()+3_600_000).toISOString(),'00:00','Pacific/Kiritimati');
 expect(await progress()).toMatchObject({items:[],total:0});
 await db.update(s.media).set({releaseDate:'2020-01-01'}).where(eq(s.media.id,next));
 expect(await progress()).toMatchObject({items:[],total:0});
 await db.update(s.media).set({releaseDate:today}).where(eq(s.media.id,next));
 await store(new Date(Date.now()-3_600_000).toISOString(),'23:59','Pacific/Honolulu');
 expect(await progress()).toMatchObject({items:[{id:next,available:false}],total:1});
 await db.delete(s.metadataSnapshots).where(eq(s.metadataSnapshots.mediaId,next));
 expect(await progress()).toMatchObject({items:[],total:0});
 await store(null,'00:00','Pacific/Kiritimati');
 expect(await progress()).toMatchObject({items:[{id:next,available:false}],total:1});
});

run('continuations and the Library Next segment use only the episode’s own series airtime',async()=>{
 const db=getDb(),owner=crypto.randomUUID();
 const [series,rival,chapter,pilot,next,rivalEpisode]=Array.from({length:6},()=>crypto.randomUUID());
 const today=new Date().toISOString().slice(0,10);
 await db.insert(s.users).values({id:owner,username:`own-schedule-${owner}`});
 await db.insert(s.media).values([
  {id:series,kind:'show',title:'Series'}, {id:rival,kind:'show',title:'Unrelated series'},
  {id:chapter,kind:'season',title:'Season 1'}, {id:pilot,kind:'episode',title:'Pilot',releaseDate:'2020-01-01'},
  {id:next,kind:'episode',title:'Next episode',releaseDate:today}, {id:rivalEpisode,kind:'episode',title:'Unrelated episode',releaseDate:today},
 ]);
 await db.insert(s.shows).values([{mediaId:series},{mediaId:rival}]);
 await db.insert(s.seasons).values({mediaId:chapter,showId:series,seasonNumber:1});
 await db.insert(s.episodes).values([
  {mediaId:pilot,showId:series,seasonId:chapter,seasonNumber:1,episodeNumber:1},
  {mediaId:next,showId:series,seasonId:chapter,seasonNumber:1,episodeNumber:2},
  {mediaId:rivalEpisode,showId:rival,seasonNumber:1,episodeNumber:1},
 ]);
 await db.insert(s.trackingState).values({userId:owner,mediaId:pilot,watched:true});
 const [scheduled]=await db.insert(s.metadataSnapshots).values([
  {mediaId:series,provider:'jellyfin',raw:{airSchedule:{time:'00:00',timeZone:'Pacific/Kiritimati'}},updatedAt:new Date('2001-01-01')},
  {mediaId:rival,provider:'jellyfin',raw:{airSchedule:{time:'23:59',timeZone:'Pacific/Honolulu'}},updatedAt:new Date('2099-01-01')},
 ]).returning({id:s.metadataSnapshots.id});
 expect((await continuationIds(owner,[pilot],false)).nextIds).toEqual([next]);
 await db.insert(s.upNext).values({userId:owner,mediaId:next});
 const selection=await librarySegmentCondition(owner,owner,'next',s.media.id,'screen');
 const rows=await db.select({id:s.media.id}).from(s.media).where(sql`${s.media.kind}='show' and ${selection}`);
 expect(rows).toEqual([{id:series}]);
 await db.update(s.metadataSnapshots).set({raw:{airSchedule:{time:'23:59',timeZone:'Pacific/Honolulu'}}})
  .where(eq(s.metadataSnapshots.id,scheduled.id));
 expect((await continuationIds(owner,[pilot],false)).nextIds).toEqual([]);
});

run('continuation pruning retains earlier resumes and falls back when a later watch cannot establish the season', async () => {
 const db = getDb(), owner = crypto.randomUUID();
 const [series, firstSeason, laterSeason, first, earlierGap, recent, next] =
  Array.from({length:7}, () => crypto.randomUUID());
 await db.insert(s.users).values({id:owner,username:`continuation-floor-${owner}`});
 await db.insert(s.media).values([
  {id:series,kind:'show',title:'Two seasons'},
  ...[firstSeason,laterSeason].map(id => ({id,kind:'season' as const,title:'Season'})),
  ...[first,earlierGap,recent,next].map(id => ({id,kind:'episode' as const,title:'Episode',releaseDate:'2020-01-01'})),
 ]);
 await db.insert(s.shows).values({mediaId:series});
 await db.insert(s.seasons).values([
  {mediaId:firstSeason,showId:series,seasonNumber:1},
  {mediaId:laterSeason,showId:series,seasonNumber:2},
 ]);
 await db.insert(s.episodes).values([
  {mediaId:first,showId:series,seasonId:firstSeason,seasonNumber:1,episodeNumber:1},
  {mediaId:earlierGap,showId:series,seasonId:firstSeason,seasonNumber:1,episodeNumber:2},
  {mediaId:recent,showId:series,seasonId:laterSeason,seasonNumber:2,episodeNumber:1},
  {mediaId:next,showId:series,seasonId:laterSeason,seasonNumber:2,episodeNumber:2},
 ]);
 await db.insert(s.trackingState).values([first,recent].map(mediaId => ({
  userId:owner,mediaId,watched:true,lastWatchedAt:new Date('2020-02-01T00:00:00Z'),
 })));
 const plan = () => continuationIds(owner,[first,recent],false);
 expect((await plan()).nextIds).toEqual([next]);
 const gapState = and(eq(s.trackingState.userId,owner),eq(s.trackingState.mediaId,earlierGap));
 await db.insert(s.trackingState).values({userId:owner,mediaId:earlierGap,positionSeconds:100,durationSeconds:1200});
 expect((await plan()).nextIds).toEqual([]);
 await db.delete(s.trackingState).where(gapState);

 await db.insert(s.metadataOverrides).values({mediaId:recent,releaseDate:'2999-01-01'});
 expect((await plan()).nextIds).toEqual([earlierGap]);
 await db.delete(s.metadataOverrides).where(eq(s.metadataOverrides.mediaId,recent));

 await setRewatch(owner,{mediaId:laterSeason,startedAt:'2021-01-01T00:00:00Z'});
 expect((await plan()).nextIds).toEqual([earlierGap]);
});

run('a show rewatch affects its own episode continuations without resetting another show',async()=>{
 const db=getDb(),owner=crypto.randomUUID();
 const [firstShow,secondShow,firstPilot,firstNext,secondPilot,secondNext]=Array.from({length:6},()=>crypto.randomUUID());
 await db.insert(s.users).values({id:owner,username:`rewatch-isolation-${owner}`});
 await db.insert(s.media).values([
  {id:firstShow,kind:'show',title:'Rewatched show'}, {id:secondShow,kind:'show',title:'Other show'},
  ...[firstPilot,firstNext,secondPilot,secondNext].map(id=>({id,kind:'episode' as const,title:'Episode',releaseDate:'2019-01-01'})),
 ]);
 await db.insert(s.shows).values([{mediaId:firstShow},{mediaId:secondShow}]);
 await db.insert(s.episodes).values([
  {mediaId:firstPilot,showId:firstShow,seasonNumber:1,episodeNumber:1},
  {mediaId:firstNext,showId:firstShow,seasonNumber:1,episodeNumber:2},
  {mediaId:secondPilot,showId:secondShow,seasonNumber:1,episodeNumber:1},
  {mediaId:secondNext,showId:secondShow,seasonNumber:1,episodeNumber:2},
 ]);
 await db.insert(s.trackingState).values([firstPilot,secondPilot].map(mediaId=>({
  userId:owner,mediaId,watched:true,lastWatchedAt:new Date('2020-01-01T00:00:00Z'),
 })));
 await setRewatch(owner,{mediaId:firstShow,startedAt:'2021-01-01T00:00:00Z'});
 const plan=await continuationIds(owner,[secondPilot],false);
 expect(new Set(plan.nextIds)).toEqual(new Set([firstPilot,secondNext]));
});

run('pausing a movie or whole show hides each progress entry and preserves the position, queue and rewatch history',async()=>{
 const db=getDb(),owner=crypto.randomUUID(),movie=crypto.randomUUID(),queued=crypto.randomUUID();
 await db.insert(s.users).values({id:owner,username:`paused-${owner}`});
 await db.insert(s.media).values([{id:movie,kind:'movie',title:'Partly watched'},{id:queued,kind:'movie',title:'Waiting in Next'}]);
 await trackWithExports(owner,{mediaId:episodes[0],action:'watch',acknowledged:true,occurredAt:'2020-01-02T15:00:00Z'});
 await setRewatch(owner,{mediaId:show,startedAt:'2020-01-03T15:00:00Z'});
 await trackWithExports(owner,{mediaId:episodes[0],action:'progress',positionSeconds:420,durationSeconds:1800});
 await trackWithExports(owner,{mediaId:movie,action:'progress',positionSeconds:200,durationSeconds:1000,editionId:'fixture'});
 await db.insert(s.upNext).values([{userId:owner,mediaId:season},{userId:owner,mediaId:queued}]);
 const ids=(result:{items:{id:string}[]})=>result.items.map(item=>item.id);
 const watching=async()=>ids(await progressData(owner,{view:'watching'}));
 const next=async()=>ids(await progressData(owner,{view:'up-next'}));
 const watchBefore=await watching(),nextBefore=await next(),history=await mediaHistory(owner,show);
 expect(watchBefore).toEqual(expect.arrayContaining([movie,episodes[0]]));
 expect(nextBefore).toEqual(expect.arrayContaining([queued,season]));

 for(const id of [movie,queued,show]) {
  expect(await trackWithExports(owner,{mediaId:id,action:'pause'})).toMatchObject({state:{paused:true},progressChanged:false});
 }
 expect(await trackWithExports(owner,{mediaId:show,action:'pause'})).toMatchObject({changed:false,eventId:null});
 expect(await watching()).toEqual([]);
 expect(await next()).toEqual([]);
 expect((await progressExperimentData(owner,{view:'next'})).total).toBe(0);
 expect((await progressExperimentData(owner,{view:'continue'})).total).toBe(0);
 const paused=await progressExperimentData(owner,{view:'paused'},{preview:true});
 expect(new Set(ids(paused))).toEqual(new Set([movie,queued,show]));
 expect(paused.items.find(item=>item.id===show)).toMatchObject({title:'Friend show',captionSubtitle:'Episode 1',captionSubtitleHref:`/media/${episodes[0]}`});
 expect(paused.items.find(item=>item.id===movie)).toMatchObject({status:'paused',progress:200,duration:1000});
 expect((await mediaActionData(owner,episodes[0])).wholeWork).toMatchObject({id:show,status:'paused'});
 expect(await mediaHistory(owner,show)).toEqual(history);
 expect((await getSql()`select position_seconds from edition_progress where user_id=${owner} and media_id=${movie}`)[0].position_seconds).toBe(200);

 for(const id of [movie,queued,show]) {
  expect(await trackWithExports(owner,{mediaId:id,action:'resume'})).toMatchObject({state:{paused:false},progressChanged:false});
 }
 expect(new Set(await watching())).toEqual(new Set(watchBefore));
 expect(await next()).toEqual(nextBefore);
 expect((await progressData(owner,{view:'watching'})).items.find(item=>item.id===episodes[0])).toMatchObject({progress:420,rewatchStartedAt:'2020-01-03T15:00:00.000Z'});
 expect(await mediaHistory(owner,show)).toEqual(history);
 expect((await progressExperimentData(owner,{view:'paused'})).total).toBe(0);
});

run('Progress presents episode and season captions with the correct artwork hierarchy for each tab',async()=>{
 const db=getDb(),owner=crypto.randomUUID();
 const [series,chapter,pilot,other,collection,film]=Array.from({length:6},()=>crypto.randomUUID());
 await db.insert(s.users).values({id:owner,username:`progress-cards-${owner}`});
 await db.insert(s.media).values([
  {id:series,kind:'show',title:'Caption series',releaseDate:'2020-01-01'},
  {id:chapter,kind:'season',title:'An authored season title'},
  {id:pilot,kind:'episode',title:'Pilot',releaseDate:'2020-01-01'},
  {id:other,kind:'episode',title:'The next episode',releaseDate:'2020-01-02'},
  {id:collection,kind:'collection',title:'A named collection'},
  {id:film,kind:'movie',title:'Standalone film',year:2022},
 ]);
 await db.insert(s.shows).values({mediaId:series});
 await db.insert(s.seasons).values({mediaId:chapter,showId:series,seasonNumber:1});
 await db.insert(s.episodes).values([pilot,other].map((mediaId,index)=>({mediaId,showId:series,seasonId:chapter,seasonNumber:1,episodeNumber:index+1})));
 await db.insert(s.mediaRelationships).values({parentId:collection,childId:series,kind:'collection'});
 await db.insert(s.metadataSnapshots).values([[series,'show'],[chapter,'season'],[pilot,'episode'],[other,'next']].map(([mediaId,key])=>({
  mediaId,provider:'tmdb',raw:{artwork:{primary:`/${key}-poster`,thumb:`/${key}-thumb`}},
 })));
 await trackWithExports(owner,{mediaId:series,action:'watchlist'});
 await trackWithExports(owner,{mediaId:series,action:'favourite'});
 await trackWithExports(owner,{mediaId:film,action:'favourite'});
 await db.insert(s.upNext).values({userId:owner,mediaId:pilot});
 async function check(view:'continue'|'next'|'paused'|'watchlist'|'favourites'|'finished',id:string,expected:object,art:string[]) {
  const result=await progressExperimentData(owner,{category:'screen',view},{preview:true});
  const item=result.items.find(item=>item.id===id)!;
  expect(item).toMatchObject(expected);
  const {artworkStyle,artworkPriority,shape}=progressCardStyle(view)!;
  expect(cardArtwork(item,artworkStyle==='auto'?'primary':artworkStyle,shape,artworkPriority).candidates.slice(0,3)).toEqual(art);
 }
 await check('next',pilot,{captionTitle:'Caption series',captionSubtitle:'An authored season title'},['/season-poster','/show-poster','/episode-poster']);
 await check('watchlist',series,{title:'Caption series',captionSubtitle:'A named collection'},['/show-thumb','/season-thumb','/episode-thumb']);
 expect(progressCardStyle('favourites')).toMatchObject({shape:'poster',artworkStyle:'primary'});
 await check('favourites',series,{title:'Caption series',captionSubtitle:'A named collection'},['/show-poster','/season-poster','/episode-poster']);
 expect((await progressExperimentData(owner,{view:'favourites'})).items.find(item=>item.id===film)?.captionSubtitle).toBe('2022');
 await trackWithExports(owner,{mediaId:pilot,action:'watch'});
 await trackWithExports(owner,{mediaId:other,action:'progress',positionSeconds:60,durationSeconds:1800});
 await check('continue',other,{
  captionTitle:'Caption series',captionTitleHref:`/media/${series}`,
  captionSubtitle:'The next episode',captionSubtitleHref:`/media/${other}`,
 },['/next-thumb','/season-thumb','/show-thumb']);
 await trackWithExports(owner,{mediaId:series,action:'pause'});
 await check('paused',series,{title:'Caption series',captionSubtitle:'The next episode'},['/show-thumb','/season-thumb','/next-thumb']);
 await trackWithExports(owner,{mediaId:series,action:'resume'});
 await trackWithExports(owner,{mediaId:other,action:'watch'});
 await check('finished',series,{title:'Caption series',captionSubtitle:'A named collection'},['/show-poster','/season-poster','/episode-poster']);
});

run('Progress reports which segments have content and falls forward without hydrating an empty tab',async()=>{
 const db=getDb(),owner=crypto.randomUUID(),film=crypto.randomUUID();
 await db.insert(s.users).values({id:owner,username:`progress-segments-${owner}`});
 await db.insert(s.media).values({id:film,kind:'movie',title:'Favourite only'});
 const overview=(view='continue')=>progressExperimentData(owner,{category:'screen',view},{preview:true,segments:'overview'});
 expect(await overview()).toMatchObject({availableViews:[],view:'continue',items:[]});
 await trackWithExports(owner,{mediaId:film,action:'favourite'});
 const fallback=await overview();
 expect(fallback).toMatchObject({availableViews:['favourites'],view:'favourites',total:1});
 expect(fallback.items.map(item=>item.id)).toEqual([film]);
 expect(await progressExperimentData(owner,{category:'screen',view:'favourites',kind:'show'},{segments:'overview'}))
  .toMatchObject({availableViews:['favourites'],view:'favourites',items:[]});
 expect(await progressExperimentData(owner,{category:'screen'},{segments:'overview',viewerId:friend}))
  .toMatchObject({availableViews:[],items:[]});
 expect(await tabbedProgressData(owner,{},owner,'profile')).toMatchObject({availableViews:[],items:[]});
 await db.insert(s.upNext).values({userId:owner,mediaId:film});
 expect(await tabbedProgressData(owner,{},owner,'profile'))
  .toMatchObject({availableViews:['up-next'],view:'up-next',items:[{id:film}]});
 await trackWithExports(owner,{mediaId:film,action:'pause'});
 expect(await tabbedProgressData(owner,{view:'up-next'},owner,'profile'))
  .toMatchObject({availableViews:['paused'],view:'paused',items:[{id:film}]});
 await trackWithExports(owner,{mediaId:film,action:'resume'});
 await trackWithExports(owner,{mediaId:film,action:'watch'});
 expect(await progressExperimentData(owner,{category:'screen',view:'paused'},{segments:'profile'}))
  .toMatchObject({availableViews:['finished'],view:'finished',items:[{id:film}]});
 expect(await tabbedProgressData(owner,{view:'finished'},owner,'profile'))
  .toMatchObject({availableViews:['finished'],view:'finished',items:[{id:film}]});
});

run('Continue sorts current positions and excludes cleared reading bookmarks without erasing tracking or history',async()=>{
 const db=getDb(),raw=getSql(),owner=crypto.randomUUID();
 const date=(day:number)=>new Date(Date.UTC(2024,0,day));
 await raw`update system_settings set value=value||'{"experimentalBooks":true,"experimentalComics":true}'::jsonb where key='coast'`;
 await db.insert(s.users).values({id:owner,username:`positions-${owner}`});
 const {id:comic}=await importReading({provider:'comic-vine',externalId:'4000-987654320',kind:'comic',title:'Comic at page one',authors:[],subjects:[],sourceUrl:'https://comicvine.gamespot.com/issue/4000-987654320/'});
 const {id:book}=await importReading({provider:'openlibrary',externalId:'OL987654320W',kind:'book',title:'Book with an EPUB bookmark',authors:[],subjects:[],sourceUrl:'https://openlibrary.org/works/OL987654320W'});
 const comicProgress=await updateReading(owner,comic,{page:1,totalPages:24});
 const bookProgress=await updateReading(owner,book,{state:'reading'});
 await db.update(s.readingProgress).set({updatedAt:date(2)}).where(eq(s.readingProgress.userId,owner));
 const expiresAt=new Date(Date.now()+60_000);
 await db.insert(s.readingSessions).values([
  {userId:owner,workId:comic,bookmarkCycle:comicProgress.bookmarkCycle,format:'cbz',edition:'comic',location:{format:'cbz',page:1,total:24},positionUpdatedAt:date(2),updatedAt:date(2),expiresAt},
  {userId:owner,workId:book,bookmarkCycle:bookProgress.bookmarkCycle,format:'epub',edition:'epub',location:{format:'epub',cfi:'epubcfi(/6/2!/4/2/1:0)',fraction:0},positionUpdatedAt:date(4),updatedAt:date(4),expiresAt},
 ]);
 const history=()=>raw`select id,page from reading_history where user_id=${owner} and work_id=${comic} order by id`;
 const before=await history();
 expect(before).toHaveLength(1);
 await db.insert(s.trackingState).values({userId:owner,mediaId:comic,collected:true,updatedAt:date(6)});
 await db.insert(s.gamePlaythroughs).values([
  {userId:owner,gameId:game,status:'completed',completedAt:date(1),createdAt:date(1),updatedAt:date(5)},
  {userId:owner,gameId:game,status:'in-progress',createdAt:date(2),updatedAt:date(1)},
 ]);
 const ids=({items}:{items:{id:string}[]})=>items.map(item=>item.id);
 expect(ids(await progressExperimentData(owner,{}))).toEqual([book,comic,game]);
 expect(ids(await progressData(owner,{category:'reading'}))).toEqual([book,comic]);
 await db.update(s.readingSessions).set({updatedAt:date(7)}).where(eq(s.readingSessions.workId,comic));
 expect(ids(await progressExperimentData(owner,{}))).toEqual([book,comic,game]);
 expect(ids(await progressData(owner,{category:'reading'}))).toEqual([book,comic]);
 expect(await updateReading(owner,comic,{reset:'position'})).toMatchObject({page:0,state:'reading'});
 expect(await updateReading(owner,book,{reset:'position'})).toMatchObject({page:0,state:'reading'});
 expect(await progressExperimentData(owner,{category:'reading'},{segments:'overview'})).toMatchObject({availableViews:[],items:[]});
 expect(ids(await progressExperimentData(owner,{}))).toEqual([game]);
 expect(ids(await progressData(owner,{category:'reading'}))).toEqual([]);
 expect(await history()).toEqual(before);
});

run('Paused reuses the current playthrough and reading states with progress privacy',async()=>{
 const db=getDb(),raw=getSql(),owner=crypto.randomUUID();
 await raw`update system_settings set value=jsonb_set(value,'{experimentalBooks}','true'::jsonb) where key='coast'`;
 await db.insert(s.users).values({id:owner,username:`paused-${owner}`,settings:{social:{sections:{progress:'private'}}}});
 const [userA,userB]=[owner,friend].sort();
 await db.insert(s.friendships).values({userA,userB,state:'accepted',requestedBy:owner});
 const {id:book}=await importReading({provider:'openlibrary',externalId:'OL987654321W',kind:'book',title:'Book on hold',authors:[],subjects:[],sourceUrl:'https://openlibrary.org/works/OL987654321W'});
 const playthrough=await createPlaythrough(owner,game,{status:'in-progress'});
 await updatePlaythrough(owner,playthrough.id,{progressPercent:35});
 await updateReading(owner,book,{state:'reading',page:12,totalPages:230});
 await db.insert(s.upNext).values([{userId:owner,mediaId:game},{userId:owner,mediaId:book}]);

 expect(await updatePlaythrough(owner,playthrough.id,{status:'paused'})).toMatchObject({status:'paused',progressPercent:35});
 expect(await updateReading(owner,book,{state:'paused'})).toMatchObject({state:'paused',page:12,totalPages:230});
 expect((await progressExperimentData(owner,{view:'continue'})).items).toEqual([]);
 expect((await progressExperimentData(owner,{view:'next'})).items).toEqual([]);
 expect(new Set((await progressExperimentData(owner,{view:'paused'})).items.map(item=>item.id))).toEqual(new Set([game,book]));
 expect((await progressData(owner,{view:'paused',category:'reading',kind:'book'})).items.map(item=>item.id)).toEqual([book]);
 expect((await progressExperimentData(owner,{view:'paused'},{viewerId:friend})).items).toEqual([]);
 expect((await progressExperimentData(owner,{view:'paused',scope:'available'})).items).toEqual([]);
 expect(await updatePlaythrough(owner,playthrough.id,{status:'in-progress'})).toMatchObject({progressPercent:35});
 expect(await updateReading(owner,book,{state:'reading'})).toMatchObject({page:12,totalPages:230});
 expect((await progressExperimentData(owner,{view:'paused'})).items).toEqual([]);
 expect(new Set((await progressExperimentData(owner,{view:'continue'})).items.map(item=>item.id))).toEqual(new Set([game,book]));
 expect(await progressExperimentData(owner,{category:'reading'},{segments:'overview'}))
  .toMatchObject({availableViews:['continue'],items:[{id:book}]});
});

run('imported activity joins the ordinary date-sorted feed with privacy and stable pagination',async()=>{
 const db=getDb(),raw=getSql(),owner=crypto.randomUUID(),ids=Array.from({length:63},()=>crypto.randomUUID());
 await db.insert(s.users).values({id:owner,username:`import-${owner}`});
 await db.insert(s.friendships).values({userA:[user,owner].sort()[0],userB:[user,owner].sort()[1],requestedBy:user,state:'accepted'});
 await db.insert(s.media).values(ids.map((id,index)=>({id,kind:'movie' as const,title:`Import ${index}`})));
 for(let i=0;i<ids.length;i++)await raw`insert into social_activity(user_id,work_id,source_key,event_kind,section,source,batch_key,occurred_at,date_known) values(${owner},${ids[i]},${'expanded:'+ids[i]},'watch','activity','trakt','expanded-fixture',${i===62?'2026-10-01T00:00:00Z':new Date(Date.UTC(2020,0,i+1)).toISOString()},${i!==62})`;
 const local=crypto.randomUUID();
 await db.insert(s.media).values({id:local,kind:'movie',title:'Local watch between imported watches'});
 await raw`insert into social_activity(user_id,work_id,source_key,event_kind,section,source,occurred_at) values(${owner},${local},${'local:'+local},'watch','activity','coast','2020-01-31T12:00:00Z')`;
 const first=await activityFeed(user,{friendId:owner});
 expect(first.items).toHaveLength(60);expect(first.hasMore).toBe(true);expect(first.events[0].workId).toBe(ids[61]);
 expect(first.events.every(e=>e.eventKind==='watch'&&e.dateKnown)).toBe(true);
 const localIndex=first.events.findIndex(e=>e.workId===local);expect(localIndex).toBeGreaterThan(0);expect(localIndex).toBeLessThan(59);
 expect(new Date(first.events[localIndex-1].occurredAt).getTime()).toBeGreaterThan(new Date(first.events[localIndex].occurredAt).getTime());
 expect(new Date(first.events[localIndex+1].occurredAt).getTime()).toBeLessThan(new Date(first.events[localIndex].occurredAt).getTime());
 const second=await activityFeed(user,{friendId:owner,...first.next});
 expect(second.items).toHaveLength(4);expect(second.hasMore).toBe(false);expect(second.events.at(-1)?.workId).toBe(ids[62]);expect(second.items.at(-1)?.captionActivity?.dateKnown).toBe(false);
 expect(new Set([...first.events,...second.events].map(e=>e.id)).size).toBe(64);
 await raw`update users set settings=${{social:{sections:{activity:'private'}}}}::jsonb where id=${owner}`;
 expect((await activityFeed(user,{friendId:owner})).items).toHaveLength(0);
});

run('activity details use the actor rating, session duration and repeat listens without private notes',async()=>{
 const db=getDb(),raw=getSql(),playthrough=crypto.randomUUID();
 await db.insert(s.ratings).values({userId:friend,mediaId:game,value:4.5});
 await db.insert(s.gamePlaythroughs).values({id:playthrough,userId:friend,gameId:game,status:'in-progress'});
 await db.insert(s.gameSessions).values({id:crypto.randomUUID(),playthroughId:playthrough,minutesPlayed:45,playedAt:new Date(),note:'OWNER ONLY SECRET'});
 for(let i=0;i<2;i++)await db.insert(s.musicListens).values({userId:friend,trackId:track,batchId:crypto.randomUUID(),occurredAt:new Date(Date.now()+i*1000)});
 const feed=await activityFeed(user);
 expect(feed.items.some(i=>i.captionSubtitle==='Rated · 4.5/5')).toBe(true);
 expect(feed.items.some(i=>i.captionSubtitle==='Played · 45 minutes')).toBe(true);
 expect(feed.items.some(i=>i.captionSubtitle?.includes('Listen 2'))).toBe(true);
 expect(JSON.stringify(feed)).not.toContain('OWNER ONLY SECRET');
 expect((await activityFeed(user,{category:'music'})).events.every(e=>e.eventKind==='listen')).toBe(true);
 expect((await activityFeed(user,{category:'game'})).events.every(e=>e.workId===game)).toBe(true);
 await raw`update users set settings=${{social:{sections:{ratings:'private'}}}}::jsonb where id=${friend}`;
 expect((await activityFeed(user)).items.some(i=>i.captionSubtitle?.startsWith('Rated'))).toBe(false);
});

run('episode groups allow three-hour gaps but split beyond that',async()=>{
 const db=getSql(),events:string[]=[crypto.randomUUID(),crypto.randomUUID(),crypto.randomUUID()];
 const dates=['2018-01-01T00:00:00Z','2018-01-01T03:00:00Z','2018-01-01T06:01:00Z'];
 for(let i=0;i<events.length;i++)await db`insert into social_activity(id,user_id,work_id,source_key,event_kind,section,source,occurred_at) values(${events[i]},${friend},${episodes[i%episodes.length]},${'group-gap:'+events[i]},'watch','activity','coast',${dates[i]})`;
 const feed=await activityFeed(user,{friendId:friend}),groups=feed.events.filter(e=>events.includes(e.id));
 expect(groups).toHaveLength(2);expect(groups.map(e=>e.count)).toEqual([1,2]);
 expect(groups[1].id).toBe(events[1]);
 const single=feed.items.find(i=>i.entryId===groups[0].id)!;
 expect(single.id).toBe(episodes[0]);expect(single.kind).toBe('episode');expect(single.title).toBe('Episode 1');expect(single.captionSubtitle).toBe('Watched 1 episode');expect(single.captionTitle).toBe('Friend show');expect(single.captionActivity?.action).toBe('Watched');expect(single.captionActivity?.detail).toBe('1 episode');
 const captions=feed.items.filter(i=>i.entryId===groups[1].id);
 expect(captions[0].id).toBe(show);expect(captions[0].kind).toBe('show');
 expect(captions[0].captionSubtitle).toBe('Watched 2 episodes');
});

run('the feed includes private own activity alongside visible friends but never unrelated users',async()=>{
 const db=getDb(),raw=getSql(),owner=crypto.randomUUID(),peer=crypto.randomUUID(),stranger=crypto.randomUUID(),movie=crypto.randomUUID();
 await db.insert(s.users).values([{id:owner,username:`self-${owner}`,settings:{social:{audience:'private'}}},{id:peer,username:`peer-${peer}`},{id:stranger,username:`stranger-${stranger}`,settings:{social:{audience:'public'}}}]);
 await db.insert(s.friendships).values({userA:[owner,peer].sort()[0],userB:[owner,peer].sort()[1],state:'accepted',requestedBy:owner});
 await db.insert(s.media).values({id:movie,kind:'movie',title:'Own-feed fixture movie'});
 for(let i=0;i<2;i++)await raw`insert into social_activity(user_id,work_id,source_key,event_kind,section,source,occurred_at) values(${owner},${episodes[i]},${'own:'+owner+':'+i},'watch','activity','coast',${i?'2020-02-01T00:03:00Z':'2020-02-01T00:00:00Z'})`;
 for(const actor of [peer,stranger])await raw`insert into social_activity(user_id,work_id,source_key,event_kind,section,source,occurred_at) values(${actor},${movie},${'peer:'+actor},'watch','activity','coast','2020-02-01T00:02:00Z')`;
 const feed=await activityFeed(owner,{category:'screen'});
 expect(feed.events.map(e=>e.userId)).toEqual([owner,peer]);
 expect(feed.items[0].captionSubtitle).toBe('Watched 2 episodes');expect(feed.items[0].id).toBe(show);
 expect((await activityFeed(owner,{friendId:owner})).events).toHaveLength(1);
 expect((await activityFeed(peer,{friendId:owner})).events).toHaveLength(0);
 await raw`update users set settings=${{social:{audience:'private'}}}::jsonb where id=${peer}`;
 expect((await activityFeed(owner)).events.map(e=>e.userId)).toEqual([owner]);
});

run('popular with friends ranks root works once per friend and respects privacy and medium',async()=>{
 const db=getSql(),viewer=crypto.randomUUID(),a=crypto.randomUUID(),b=crypto.randomUUID(),stranger=crypto.randomUUID();
 for(const id of [viewer,a,b,stranger])await db`insert into users(id,username) values(${id},${'popular-'+id})`;
 for(const id of [a,b])await db`insert into friendships(user_a,user_b,state,requested_by) values(${[viewer,id].sort()[0]},${[viewer,id].sort()[1]},'accepted',${viewer})`;
 for(const [actor,work] of [[a,episodes[0]],[a,episodes[1]],[b,season],[stranger,game],[viewer,game],[a,game]])await db`insert into social_activity(user_id,work_id,source_key,event_kind,section,source,occurred_at) values(${actor},${work},${crypto.randomUUID()},'watch','activity','coast',now())`;
 const screen=await friendDiscovery(viewer,'screen');
 expect(screen).toHaveLength(1);expect(screen[0].workId).toBe(show);expect(screen[0].friends).toBe(2);
 const playing=await friendDiscovery(viewer,'game');expect(playing).toHaveLength(1);expect(playing[0].friends).toBe(1);
 await db`update users set settings=${{social:{sections:{activity:'private'}}}}::jsonb where id=${b}`;
 expect((await friendDiscovery(viewer,'screen'))[0].friends).toBe(1);
 await db`delete from friendships where user_a=${[viewer,a].sort()[0]} and user_b=${[viewer,a].sort()[1]}`;
 expect(await friendDiscovery(viewer,'screen')).toHaveLength(0);
 expect(await friendDiscovery(viewer,'music')).toHaveLength(0);
 const album=crypto.randomUUID();
 await db`insert into works(id,category,kind) values(${album},'music','album')`;
 await db`insert into media_relationships(parent_id,child_id,kind,position) values(${album},${track},'contains',1)`;
 await db`insert into social_activity(user_id,work_id,source_key,event_kind,section,source,occurred_at) values(${b},${track},${crypto.randomUUID()},'listen','activity','coast',now())`;
 await db`update users set settings='{}'::jsonb where id=${b}`;
 const music=await friendDiscovery(viewer,'music');expect(music).toHaveLength(1);expect(music[0].workId).toBe(album);

});

run('item activity filters before pagination and retains reading detail, privacy and reactions',async()=>{
 const db=getDb(),raw=getSql(),config=await getConfig(),reader=crypto.randomUUID(),visible=crypto.randomUUID(),hidden=crypto.randomUUID(),stranger=crypto.randomUUID(),book=crypto.randomUUID(),comic=crypto.randomUUID(),history=crypto.randomUUID();
 await db.insert(s.systemSettings).values({key:'coast',value:{...config,experimentalBooks:true,experimentalComics:true}}).onConflictDoUpdate({target:s.systemSettings.key,set:{value:{...config,experimentalBooks:true,experimentalComics:true}}});
 try{
  await db.insert(s.users).values([{id:reader,username:`reader-${reader}`},{id:visible,username:`visible-${visible}`},{id:hidden,username:`hidden-${hidden}`,settings:{social:{sections:{activity:'private'}}}},{id:stranger,username:`stranger-${stranger}`}]);
  for(const id of [visible,hidden])await db.insert(s.friendships).values({userA:[reader,id].sort()[0],userB:[reader,id].sort()[1],state:'accepted',requestedBy:reader});
  await db.insert(s.works).values([{id:book,kind:'book',category:'book'},{id:comic,kind:'comic',category:'comic'}]);
  await db.insert(s.readingWorks).values([{id:book,kind:'book',provider:'openlibrary',externalId:book,title:'Scoped book',sourceUrl:'https://openlibrary.org/'},{id:comic,kind:'comic',provider:'comic-vine',externalId:comic,title:'Other comic',sourceUrl:'https://comicvine.gamespot.com/'}]);
  await db.insert(s.readingHistory).values({id:history,userId:reader,workId:book,state:'reading',page:80,totalPages:320});
  const progress=crypto.randomUUID();
  await db.insert(s.socialActivity).values({id:progress,userId:reader,workId:book,eventKind:'reading-reading',section:'activity',source:'coast',sourceKey:`reading:${history}`,occurredAt:new Date('2030-01-01')});
  await db.insert(s.socialActivity).values(Array.from({length:61},(_,i)=>({userId:reader,workId:book,eventKind:'reading-reading',section:'activity',source:'coast',sourceKey:`scoped:${i}`,occurredAt:new Date(Date.UTC(2029,0,i+1))})));
  for(const id of [visible,hidden,stranger])await db.insert(s.socialActivity).values({userId:id,workId:book,eventKind:'reading-completed',section:'activity',source:'coast',sourceKey:`scoped:${id}`});
  await db.insert(s.socialActivity).values({userId:reader,workId:comic,eventKind:'reading-completed',section:'activity',source:'coast',sourceKey:'other-work'});
  await db.insert(s.socialReactions).values({userId:reader,targetKind:'activity',targetId:progress,emoji:'❤️'});
  const first=await activityFeed(reader,{workId:book,category:'reading'}),next=await activityFeed(reader,{workId:book,category:'reading',...first.next!});
  expect(first.items).toHaveLength(60);expect(first.hasMore).toBe(true);expect(next.items).toHaveLength(3);expect(next.hasMore).toBe(false);
  const items=[...first.items,...next.items];expect(new Set(items.map(item=>item.entryId)).size).toBe(63);expect(items.every(item=>item.id===book)).toBe(true);
  expect(items.some(item=>item.captionActor?.username===`visible-${visible}`)).toBe(true);
  expect(items.some(item=>[hidden,stranger].some(id=>item.captionActor?.username?.endsWith(id)))).toBe(false);
  expect(first.items.find(item=>item.entryId===progress)?.captionActivity?.detail).toBe('80 of 320 pages');
  expect(first.items.find(item=>item.entryId===progress)?.captionActivity?.id).toBe(progress);
  expect(first.items.find(item=>item.entryId===progress)?.captionActivity?.myReaction).toBe('❤️');
  await expect(activityFeed(reader,{workId:'invalid'})).rejects.toThrow();
 }finally{await raw`update system_settings set value=${config}::jsonb where key='coast'`;}
});

run('item Activity includes verified episode and album membership without leaking unrelated titles',async()=>{
 const db=getDb(),viewer=crypto.randomUUID(),series=crypto.randomUUID(),seasonA=crypto.randomUUID(),seasonB=crypto.randomUUID(),epA=crypto.randomUUID(),epB=crypto.randomUUID(),albumA=crypto.randomUUID(),albumB=crypto.randomUUID(),recording=crypto.randomUUID(),unrelated=crypto.randomUUID(),gameId=crypto.randomUUID();
 await db.insert(s.users).values({id:viewer,username:`scope-${viewer}`});
 await db.insert(s.media).values([{id:series,kind:'show',title:'Scoped show'},{id:seasonA,kind:'season',title:'One'},{id:seasonB,kind:'season',title:'Two'},{id:epA,kind:'episode',title:'A', releaseDate: '2020-01-01'},{id:epB,kind:'episode',title:'B', releaseDate: '2020-01-01'}]);
 await db.insert(s.shows).values({mediaId:series});await db.insert(s.seasons).values([{mediaId:seasonA,showId:series,seasonNumber:1},{mediaId:seasonB,showId:series,seasonNumber:2}]);
 await db.insert(s.episodes).values([{mediaId:epA,showId:series,seasonId:seasonA,seasonNumber:1,episodeNumber:1},{mediaId:epB,showId:series,seasonId:seasonB,seasonNumber:2,episodeNumber:1}]);
 await db.insert(s.works).values([albumA,albumB,recording,unrelated].map(id=>({id,category:'music' as const,kind:[albumA,albumB].includes(id)?'album' as const:'track' as const})));
 await db.insert(s.musicWorks).values([albumA,albumB,recording,unrelated].map(id=>({id,title:id,kind:[albumA,albumB].includes(id)?'album' as const:'track' as const})));
 await db.insert(s.mediaRelationships).values([{parentId:albumA,childId:recording,kind:'contains',position:1},{parentId:albumB,childId:recording,kind:'contains',position:1},{parentId:albumA,childId:unrelated,kind:'contains',position:2}]);
 await db.insert(s.games).values({id:gameId,title:'Scoped game'});
 await db.insert(s.socialActivity).values([epA,epB,recording,unrelated,gameId].map(workId=>({userId:viewer,workId,eventKind:[epA,epB].includes(workId)?'watch':workId===gameId?'session':'listen',section:'activity',source:'coast',sourceKey:`container:${workId}`})));
 const showFeed=await activityFeed(viewer,{workId:series});expect(showFeed.events).toHaveLength(1);expect(showFeed.events[0].count).toBe(2);
 const seasonFeed=await activityFeed(viewer,{workId:seasonA});expect(seasonFeed.events.map(event=>event.workId)).toEqual([epA]);
 const episodeFeed=await activityFeed(viewer,{workId:epB});expect(episodeFeed.events.map(event=>event.workId)).toEqual([epB]);
 const albumFeed=await activityFeed(viewer,{workId:albumB});expect(albumFeed.events.map(event=>event.workId)).toEqual([recording]);expect(albumFeed.events[0].rootId).toBe(albumB);
 const trackFeed=await activityFeed(viewer,{workId:recording});expect(trackFeed.events.map(event=>event.workId)).toEqual([recording]);
 const gameFeed=await activityFeed(viewer,{workId:gameId});expect(gameFeed.events.map(event=>event.workId)).toEqual([gameId]);
});
run('artist and comic-volume Activity use verified credit and issue membership',async()=>{
 const db=getDb(),raw=getSql(),config=await getConfig(),viewer=crypto.randomUUID(),artist=crypto.randomUUID(),recording=crypto.randomUUID(),other=crypto.randomUUID(),issue=crypto.randomUUID(),volume=crypto.randomUUID();
 await db.insert(s.systemSettings).values({key:'coast',value:{...config,experimentalComics:true}}).onConflictDoUpdate({target:s.systemSettings.key,set:{value:{...config,experimentalComics:true}}});
 try{
  await db.insert(s.users).values({id:viewer,username:`membership-${viewer}`});
  const [server]=await db.insert(s.providerInstances).values({provider:'jellyfin',name:'Activity credits fixture',baseUrl:'https://fixture.invalid'}).returning();
  await db.insert(s.works).values({id:artist,category:'music',kind:'artist'});await db.insert(s.musicWorks).values({id:artist,kind:'artist',title:'Scoped artist'});await db.insert(s.musicArtists).values({id:artist,workId:artist,instanceId:server.id,externalId:artist,name:'Scoped artist'});
  await db.insert(s.works).values([{id:recording,category:'music',kind:'track'},{id:other,category:'music',kind:'track'},{id:issue,category:'comic',kind:'comic'}]);
  await db.insert(s.musicWorks).values([{id:recording,kind:'track',title:'Artist recording'},{id:other,kind:'track',title:'Other recording'}]);
  await db.insert(s.musicCredits).values({artistId:artist,workId:recording,role:'artist'});
  await db.insert(s.readingWorks).values({id:issue,kind:'comic',provider:'comic-vine',externalId:issue,title:'Volume issue',sourceUrl:'https://comicvine.gamespot.com/'});
  await db.insert(s.readingGroups).values({id:volume,kind:'comic',provider:'comic-vine',externalId:'4050-9000001',title:'Scoped volume'});
  await db.insert(s.readingGroupMembers).values({groupId:volume,workId:issue,position:'1'});
  await db.insert(s.socialActivity).values([recording,other,issue].map(workId=>({userId:viewer,workId,eventKind:workId===issue?'reading-completed':'listen',section:'activity',source:'coast',sourceKey:`membership:${workId}`})));
  expect((await activityFeed(viewer,{artistId:artist})).events.map(event=>event.workId)).toEqual([recording]);
  expect((await activityFeed(viewer,{readingGroupId:volume})).events.map(event=>event.workId)).toEqual([issue]);
 }finally{await raw`update system_settings set value=${config}::jsonb where key='coast'`;}
});
run('merged item Activity preserves undated relationships, private fields and stable event/state pagination',async()=>{
 const db=getDb(),raw=getSql(),viewer=crypto.randomUUID(),movie=crypto.randomUUID(),people=Array.from({length:69},()=>crypto.randomUUID());
 await db.insert(s.users).values([{id:viewer,username:`merged-${viewer}`},...people.map((id,index)=>({id,username:`merged-peer-${index}-${id}`,disabled:index===65,settings:index===66?{features:{social:false}}:index===67?{social:{sections:{favourites:'private' as const,collection:'private' as const}}}:index===0?{profile:{avatar:'https://private.invalid'},social:{sections:{details:'private' as const,ratings:'private' as const}}}:{}}))]);
 await db.insert(s.media).values({id:movie,kind:'movie',title:'Merged Activity'});
 await db.insert(s.friendships).values(people.slice(0,-1).map(id=>({userA:[viewer,id].sort()[0],userB:[viewer,id].sort()[1],state:'accepted' as const,requestedBy:viewer})));
 await db.insert(s.trackingState).values(people.map((userId,index)=>({userId,mediaId:movie,favourite:true,watched:index!==67})));
 await db.insert(s.ratings).values({userId:people[0],mediaId:movie,value:4});
 // Deliberately leave current state with no history: it must still be represented.
 await raw`delete from social_activity where work_id=${movie}::uuid`;
 const real=crypto.randomUUID();await db.insert(s.socialActivity).values({id:real,userId:viewer,workId:movie,eventKind:'watch',section:'activity',source:'coast',sourceKey:`merged:${real}`,dateKnown:false,occurredAt:new Date('1960-01-01')});
 const first=await activityFeed(viewer,{workId:movie,relationship:'all'});
 expect(first.items).toHaveLength(60);expect(first.items[0].captionActivity?.id).toBe(real);expect(first.next?.beforeRelationship).toBe('true');
 const second=await activityFeed(viewer,{workId:movie,relationship:'all',...first.next!});
 const cards=[...first.items,...second.items];expect(cards).toHaveLength(66);expect(new Set(cards.map(item=>item.entryId)).size).toBe(66);expect(second.hasMore).toBe(false);
 const undated=cards.filter(item=>!item.captionActivity);expect(undated).toHaveLength(65);expect(undated.every(item=>item.captionSubtitle?.includes('Favourited'))).toBe(true);
 const privateActor=cards.find(item=>item.captionActor?.username.endsWith(people[0]));expect(privateActor?.captionActor?.avatar).toBeNull();expect(privateActor?.captionSubtitle).not.toContain('/ 5');
 for(const id of people.slice(65))expect(cards.some(item=>item.captionActor?.username.endsWith(id))).toBe(false);
 const favourites=await activityFeed(viewer,{workId:movie,relationship:'favourites'});expect(favourites.items).toHaveLength(60);expect(favourites.items.every(item=>!item.captionActivity)).toBe(true);
 const list=crypto.randomUUID();await db.insert(s.lists).values({id:list,userId:people[1],name:'Current list'});await db.insert(s.listItems).values({listId:list,mediaId:movie,position:0});
 const listed=await activityFeed(viewer,{workId:movie,relationship:'lists'});expect(listed.items).toHaveLength(1);expect(listed.items[0].captionSubtitle).toBe('In a list');expect(listed.items[0].captionActivity).toBeUndefined();
 await raw`update users set settings=${{social:{sections:{collection:'private'}}}}::jsonb where id=${people[1]}::uuid`;
 expect((await activityFeed(viewer,{workId:movie,relationship:'lists'})).items).toEqual([]);
 await expect(activityFeed(viewer,{relationship:'all'})).rejects.toThrow();
});
run('merged relationship segments cover reading, games, music and their verified containers',async()=>{
 const db=getDb(),raw=getSql(),config=await getConfig(),viewer=crypto.randomUUID(),peer=crypto.randomUUID(),book=crypto.randomUUID(),comic=crypto.randomUUID(),game=crypto.randomUUID(),album=crypto.randomUUID(),track=crypto.randomUUID(),artist=crypto.randomUUID(),group=crypto.randomUUID();
 await db.insert(s.systemSettings).values({key:'coast',value:{...config,experimentalBooks:true,experimentalComics:true}}).onConflictDoUpdate({target:s.systemSettings.key,set:{value:{...config,experimentalBooks:true,experimentalComics:true}}});
 try{
  await db.insert(s.users).values([{id:viewer,username:`relationship-viewer-${viewer}`},{id:peer,username:`relationship-peer-${peer}`}]);
  await db.insert(s.friendships).values({userA:[viewer,peer].sort()[0],userB:[viewer,peer].sort()[1],state:'accepted',requestedBy:viewer});
  await db.insert(s.works).values([{id:book,category:'book',kind:'book'},{id:comic,category:'comic',kind:'comic'},{id:album,category:'music',kind:'album'},{id:track,category:'music',kind:'track'}]);
  await db.insert(s.readingWorks).values([{id:book,kind:'book',provider:'openlibrary',externalId:book,title:'Saved book',sourceUrl:'https://openlibrary.org/'},{id:comic,kind:'comic',provider:'comic-vine',externalId:comic,title:'Read issue',sourceUrl:'https://comicvine.gamespot.com/'}]);
  await db.insert(s.readingProgress).values([{userId:peer,workId:book,state:'planned'},{userId:peer,workId:comic,state:'completed',page:24,totalPages:24,completedAt:new Date()}]);
  await db.insert(s.readingGroups).values({id:group,kind:'comic',provider:'comic-vine',externalId:'4050-9000002',title:'Read volume'});await db.insert(s.readingGroupMembers).values({groupId:group,workId:comic,position:'1'});
  await db.insert(s.games).values({id:game,title:'Playing game'});const [playthrough]=await db.insert(s.gamePlaythroughs).values({userId:peer,gameId:game,status:'in-progress'}).returning();
  await db.insert(s.gameSessions).values({id:crypto.randomUUID(),playthroughId:playthrough.id,minutesPlayed:12,playedAt:new Date()});
  await db.insert(s.musicWorks).values([{id:album,kind:'album',title:'Saved album'},{id:track,kind:'track',title:'Active track'}]);await db.insert(s.mediaRelationships).values({parentId:album,childId:track,kind:'contains',position:1});
  await db.insert(s.musicProgress).values({userId:peer,trackId:track,positionSeconds:40,durationSeconds:200,playCount:1});
  const [server]=await db.insert(s.providerInstances).values({provider:'jellyfin',name:'Merged Activity artist',baseUrl:'https://fixture.invalid'}).returning();await db.insert(s.works).values({id:artist,category:'music',kind:'artist'});await db.insert(s.musicWorks).values({id:artist,kind:'artist',title:'Merged artist'});await db.insert(s.musicArtists).values({id:artist,workId:artist,instanceId:server.id,externalId:artist,name:'Merged artist'});await db.insert(s.musicCredits).values([{workId:album,artistId:artist,role:'album-artist'},{workId:track,artistId:artist,role:'artist'}]);
  await db.insert(s.trackingState).values([{userId:peer,mediaId:album,watchlist:true},{userId:peer,mediaId:episodes[0],watched:true}]);
  for(const scope of [{workId:book,relationship:'watchlist'},{workId:comic,relationship:'consumed'},{readingGroupId:group,relationship:'consumed'},{workId:game,relationship:'progress'},{workId:game,relationship:'consumed'},{workId:track,relationship:'progress'},{workId:album,relationship:'consumed'},{artistId:artist,relationship:'watchlist'},{workId:show,relationship:'consumed'},{workId:season,relationship:'consumed'}]){
   const result=await activityFeed(viewer,scope);expect(result.items.length).toBeGreaterThan(0);expect(result.items.every(item=>item.captionActor?.username===`relationship-peer-${peer}`)).toBe(true);
  }
  await raw`update users set settings=${{social:{sections:{progress:'private'}}}}::jsonb where id=${peer}::uuid`;
  expect((await activityFeed(viewer,{workId:comic,relationship:'consumed'})).items).toEqual([]);expect((await activityFeed(viewer,{workId:game,relationship:'progress'})).items).toEqual([]);
 }finally{await raw`update system_settings set value=${config}::jsonb where key='coast'`;}
});


run('queue-only reading and dropped games have the same native and profile Progress membership',async()=>{
 const owner=crypto.randomUUID();
 const sql=getSql(),db=getDb();
 await db.insert(s.users).values({id:owner,username:`progress-parity-${owner}`});
 await sql`update system_settings set value=jsonb_set(value,'{experimentalBooks}','true'::jsonb) where key='coast'`;
 const book=await importReading({provider:'openlibrary',externalId:'OL9874126W',title:'Planned book fixture',kind:'book',authors:[],subjects:[],sourceUrl:'https://openlibrary.org/works/OL9874126W'});
 try {
  await db.insert(s.upNext).values([{userId:owner,mediaId:book.id},{userId:owner,mediaId:game}]);
  await db.insert(s.gamePlaythroughs).values({userId:owner,gameId:game,status:'dropped'});
  expect((await progressData(owner,{category:'reading',view:'up-next'})).items.map(item=>item.id)).toEqual([book.id]);
  expect((await progressData(owner,{category:'game',view:'up-next'})).items).toEqual([]);
  expect((await progressExperimentData(owner,{view:'next'})).items.map(item=>item.id)).toEqual([book.id]);
  expect(await progressExperimentData(owner,{category:'game',view:'dropped'},{preview:true,segments:'profile'}))
    .toMatchObject({availableViews:['dropped'],items:[{id:game}]});
 } finally {
  await sql`delete from users where id=${owner}`;
  await sql`delete from works where id=${book.id}`;
 }
});

run('Progress can go by what is left and by name, a series by its episode and its own name',async()=>{
 const db=getDb(),owner=crypto.randomUUID(),[long,short,series,season,part,seen]=Array.from({length:6},()=>crypto.randomUUID());
 await db.insert(s.users).values({id:owner,username:`progress-order-${owner}`});
 await db.insert(s.media).values([
  {id:long,kind:'movie',title:'The Amber Road',runtimeMinutes:150},{id:short,kind:'movie',title:'Zephyr',runtimeMinutes:90},
  {id:series,kind:'show',title:'A Middle Show'},{id:season,kind:'season',title:'Season 1'},
  {id:seen,kind:'episode',title:'Zero',runtimeMinutes:50,releaseDate:'2020-01-01'},{id:part,kind:'episode',title:'Zz',runtimeMinutes:50,releaseDate:'2020-01-02'},
 ]);
 await db.insert(s.shows).values({mediaId:series});await db.insert(s.seasons).values({mediaId:season,showId:series,seasonNumber:1});
 await db.insert(s.episodes).values([seen,part].map((mediaId,index)=>({mediaId,showId:series,seasonId:season,seasonNumber:1,episodeNumber:index+1})));
 // 140, 80 and 20 minutes to go, the last one touched first.
 await trackWithExports(owner,{mediaId:long,action:'progress',positionSeconds:600,durationSeconds:9000});
 await trackWithExports(owner,{mediaId:short,action:'progress',positionSeconds:600,durationSeconds:5400});
 await trackWithExports(owner,{mediaId:seen,action:'watch',occurredAt:'2020-01-03T12:00:00.000Z'});
 await trackWithExports(owner,{mediaId:part,action:'progress',positionSeconds:1800,durationSeconds:3000});
 const ids=async(view:string,order?:string,more={})=>(await progressExperimentData(owner,{category:'screen',view,order,...more})).items.map(item=>item.id);
 expect(new Set(await ids('continue'))).toEqual(new Set([long,short,part]));
 expect(await ids('continue','left')).toEqual([part,short,long]);
 expect(await ids('continue','title')).toEqual([long,part,short]);
 for(const mediaId of [long,short,series])await trackWithExports(owner,{mediaId,action:'pause'});
 expect(await ids('paused','left')).toEqual([series,short,long]);
 expect(await ids('paused','title')).toEqual([long,series,short]);
 expect(await ids('paused','left',{kind:'movie'})).toEqual([short,long]);
 for(const mediaId of [long,short,series])await trackWithExports(owner,{mediaId,action:'favourite'});
 expect(await ids('favourites','title')).toEqual([long,series,short]);
 expect(await ids('favourites','left')).toEqual([series,short,long]);
 await expect(progressExperimentData(owner,{order:'random'})).rejects.toThrow();
 // A game goes by its own name, and nobody knows how much of it is left.
 const games=Array.from({length:3},()=>crypto.randomUUID());
 await db.insert(s.works).values(games.map(id=>({id,category:'game',kind:'game' as const})));
 await db.insert(s.games).values(games.map((id,index)=>({id,title:['Cinder','The Alder','Birch'][index]!})));
 await db.insert(s.gamePlaythroughs).values(games.map(gameId=>({userId:owner,gameId,status:'paused' as const})));
 expect((await progressExperimentData(owner,{category:'game',view:'paused',order:'title'})).items.map(item=>item.id)).toEqual([games[1]!,games[2]!,games[0]!]);
 expect((await progressExperimentData(owner,{category:'game',view:'paused',order:'left'})).total).toBe(3);
});

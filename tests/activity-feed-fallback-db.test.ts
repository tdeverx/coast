import {expect,test} from 'bun:test';
import {and,eq,inArray,sql} from 'drizzle-orm';
import {getDb} from '../src/lib/server/db';
import {episodes,media,mediaRelationships,seasons,shows,socialActivity,socialReactions,users,works} from '../src/lib/server/db/schema';
import {activityFeed} from '../src/lib/social/queries.server';

const run=process.env.COAST_DB_TEST==='1'?test:test.skip;

run('activity roots retain episode/season precedence and fresh scoped parent fallback',async()=>{
 if(process.env.COAST_AUDIT_REAL_DATA_CLONE==='1')throw Error('Authored correctness setup must not run on the actual-data clone.');
 const db=getDb(),ids:string[]=Array.from({length:8},()=>crypto.randomUUID());
 const [show,otherShow,season,firstEpisode,secondEpisode,movie,parentA,parentB]=ids;let owner:string|undefined;
 try{
  const [user]=await db.insert(users).values({username:`activity-root-${crypto.randomUUID()}`}).returning();owner=user.id;
  await db.insert(media).values(ids.map(id=>({id,kind:[show,otherShow].includes(id)?'show' as const:id===season?'season' as const:[firstEpisode,secondEpisode].includes(id)?'episode' as const:id===movie?'movie' as const:'collection' as const,title:`Activity root ${ids.indexOf(id)}`})));
  await db.insert(shows).values([{mediaId:show},{mediaId:otherShow}]);
  await db.insert(seasons).values({mediaId:season,showId:show,seasonNumber:1});
  await db.insert(episodes).values([firstEpisode,secondEpisode].map((mediaId,index)=>({mediaId,showId:show,seasonId:season,seasonNumber:1,episodeNumber:index+1})));
  await db.insert(mediaRelationships).values([
   {parentId:otherShow,childId:firstEpisode,kind:'contains',position:0},
   {parentId:otherShow,childId:season,kind:'contains',position:0},
   {parentId:parentA,childId:movie,kind:'contains',position:0},
   {parentId:parentB,childId:movie,kind:'contains',position:1},
  ]);
  const events=await db.insert(socialActivity).values([firstEpisode,secondEpisode,season,movie].map((workId,index)=>({userId:user.id,workId,eventKind:'watch',section:'activity',source:'coast',sourceKey:`root:${workId}`,occurredAt:new Date(Date.UTC(2026,8,1,12,index))}))).returning();
  const [episodeEvent,secondEvent,seasonEvent,movieEvent]=events;
  expect((await activityFeed(user.id,{workId:firstEpisode},[episodeEvent.id])).events[0].rootId).toBe(show);
  expect((await activityFeed(user.id,{workId:season},[seasonEvent.id])).events[0].rootId).toBe(show);
  expect((await activityFeed(user.id,{workId:movie},[movieEvent.id])).events[0].rootId).toBe(parentA);
  expect((await activityFeed(user.id,{workId:parentB},[movieEvent.id])).events[0].rootId).toBe(parentB);
  await db.delete(mediaRelationships).where(and(eq(mediaRelationships.parentId,parentA),eq(mediaRelationships.childId,movie),eq(mediaRelationships.kind,'contains')));
  expect((await activityFeed(user.id,{workId:movie},[movieEvent.id])).events[0].rootId).toBe(parentB);
  await db.insert(socialReactions).values({userId:user.id,targetKind:'activity',targetId:secondEvent.id,emoji:'❤️'});
  const feed=await activityFeed(user.id,{workId:show}),group=feed.events.find(event=>event.count===2)!;
  // Keep the driver's native UUID-array representation; verify exact members/order
  // against an independent selection of the two persisted event identities.
  const [memberOracle]=await db.execute<{members:unknown}>(sql`select array_agg(id order by occurred_at,id) as members from social_activity where id in (${episodeEvent.id}::uuid,${secondEvent.id}::uuid)`);
  expect(group.rootId).toBe(show);expect(group.members).toEqual(memberOracle.members);
  const showsOnly=await activityFeed(user.id,{workId:show,mediaKind:'show',activityType:'consumed',audience:'you'});
  expect(showsOnly.events.some(event=>event.id===group.id)).toBe(true);
  expect((await activityFeed(user.id,{workId:show,mediaKind:'movie',audience:'you'})).events).toHaveLength(0);
  const card=feed.items.find(item=>item.entryId===group.id)!;
  expect(card.captionSubtitle).toBe('Watched 2 episodes');expect(card.captionActivity?.myReaction).toBe('❤️');
 }finally{
  if(owner)await db.delete(users).where(eq(users.id,owner));
  await db.delete(media).where(inArray(media.id,ids));await db.delete(works).where(inArray(works.id,ids));
 }
});

run('a long run of episodes and an earlier listen stay whole when only the newest events are read',async()=>{
 const db=getDb(),count=460,name=`activity-newest-${crypto.randomUUID()}`;
 const [show,track,old]=Array.from({length:3},():string=>crypto.randomUUID());
 const parts=Array.from({length:count},():string=>crypto.randomUUID()),films=Array.from({length:130},():string=>crypto.randomUUID());
 const ids:string[]=[show,old,...parts,...films];let owner:string|undefined;
 try{
  const [user]=await db.insert(users).values({username:name,settings:{featurePermissions:{music:true}}}).returning();owner=user.id;
  await db.insert(media).values(ids.map(id=>({id,kind:id===show?'show' as const:parts.includes(id)?'episode' as const:'movie' as const,title:id})));
  await db.insert(works).values({id:track,category:'music',kind:'track'}).onConflictDoNothing();
  await db.insert(shows).values({mediaId:show});
  await db.insert(episodes).values(parts.map((mediaId,index)=>({mediaId,showId:show,seasonNumber:1,episodeNumber:index+1})));
  const start=Date.parse('2026-10-01T00:00:00Z'),hour=3600000;
  const event=(workId:string,at:number,eventKind='watch',known=true)=>({userId:user.id,workId,eventKind,section:'activity',source:'coast',sourceKey:`${workId}:${at}`,dateKnown:known,occurredAt:new Date(start+at)});
  await db.insert(socialActivity).values([
   ...parts.map((id,index)=>event(id,index*hour)),
   // Seventy films between the newest episodes, sixty before the whole run.
   ...films.map((id,index)=>event(id,index<70?(count-1-index)*hour-60000:-(index+10)*hour)),
   event(track,-900*hour,'listen'),event(track,(count-2)*hour+1000,'listen'),event(old,0,'watch',false),
  ]);
  const seen:{id:string;count:number;workId:string;listenNumber:number}[]=[];
  let next:Record<string,unknown>={},pages=0;
  do{
   const page=await activityFeed(user.id,next);
   seen.push(...page.events);next={...page.next};pages++;
   if(pages===1)expect(page.events[0]).toMatchObject({count,workId:parts.at(-1)});
   if(!page.hasMore)break;
  }while(pages<9);
  expect(pages).toBe(3);
  expect(seen).toHaveLength(1+films.length+3);
  expect(new Set(seen.map(entry=>entry.id)).size).toBe(seen.length);
  expect(seen.filter(entry=>entry.workId===track).map(entry=>entry.listenNumber)).toEqual([2,1]);
  expect(seen.at(-1)?.workId).toBe(old);
  expect((await activityFeed(user.id,{mediaKind:'movie'})).events).toHaveLength(60);
 }finally{
  if(owner)await db.delete(users).where(eq(users.id,owner));
  await db.delete(media).where(inArray(media.id,ids));await db.delete(works).where(inArray(works.id,[...ids,track]));
 }
});

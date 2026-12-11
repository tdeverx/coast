import {test,expect,describe,beforeAll,afterAll} from 'bun:test';
import {eq,inArray,sql} from 'drizzle-orm';
import {getDb,closeDb} from '../src/lib/server/db';
import {games,gamePeople,gameCredits,users,systemSettings,providerInstances,outboxActions,gameAchievements as achievementDefinitions,gameAchievementStates} from '../src/lib/server/db/schema';
import {getConfig} from '../src/lib/server/config';
import {storedGameCredits,gamePersonCredits} from '../src/lib/games/credits.server';
import {gameInsights,gameReviews,gameAchievements,setGameAchievement} from '../src/lib/games/insights.server';
import {scheduleGameMetadata} from '../src/lib/games/maintenance.server';
import {personCredits,personDetailData} from '../src/lib/catalogue/details.server';
const suite=process.env.TEST_DATABASE_URL?describe:describe.skip;
suite('stored IMDb game credits',()=>{
 const actor='nm999991234',other='nm999991235',viewer=crypto.randomUUID(),ids=[crypto.randomUUID(),crypto.randomUUID()];
 beforeAll(async()=>{await closeDb();process.env.DATABASE_URL=process.env.TEST_DATABASE_URL;const config=await getConfig();await getDb().insert(systemSettings).values({key:'coast',value:{...config,experimentalGaming:true}}).onConflictDoUpdate({target:systemSettings.key,set:{value:{...config,experimentalGaming:true}}});
  await getDb().insert(users).values({id:viewer,username:`credits-${viewer}`,passwordHash:'fixture',role:'admin',settings:{features:{screen:false,game:true}}});
  await getDb().insert(games).values([{id:ids[0],title:'Base game',genres:['Adventure'],catalogueFacts:{reviews:{checkedAt:new Date().toISOString(),language:'english',items:Array.from({length:23},(_,i)=>({id:String(i),author:'Steam user',text:'Stored English review',spoiler:false,url:'https://steamcommunity.com/review/'+i})),summary:{positive:20,negative:3,total:23}}}},{id:ids[1],title:'Edition',genres:['Adventure'],groupRootId:ids[0]}]);
  await getDb().insert(gamePeople).values([{imdbId:actor,name:'Verified actor',tmdbId:987654321},{imdbId:other,name:'Unmatched actor'}]);
  await getDb().insert(gameCredits).values([{gameId:ids[0],personImdbId:actor,characters:['Hero']},{gameId:ids[1],personImdbId:actor,characters:['Other role']},{gameId:ids[0],personImdbId:other,characters:[]}]);
 });
 afterAll(async()=>{await getDb().delete(games).where(inArray(games.id,ids));await getDb().delete(gamePeople).where(inArray(gamePeople.imdbId,[actor,other]));await getDb().delete(users).where(eq(users.id,viewer));await closeDb();});
 test('edition credits collapse by stable person identity without losing roles',async()=>{
  const rows=await storedGameCredits(ids);expect(rows).toHaveLength(2);const found=rows.find(p=>p.imdbId===actor)!;expect(found.href).toBe('/people/987654321');expect(found.captionSubtitle).toContain('Hero');expect(found.captionSubtitle).toContain('Other role');
  expect(rows.find(p=>p.imdbId===other)?.href).toBe(`https://www.imdb.com/name/${other}/`);
 });
 test('actor game credits deduplicate editions into their parent presentation',async()=>{
  const rows=await gamePersonCredits(viewer,987654321,false);expect(rows).toHaveLength(1);expect(rows[0].id).toBe(ids[0]);expect(rows[0].creditRoles.full).toContain('Other role');
 });
 test('game-only accounts receive game credits without fetching screen filmographies',async()=>{
  const result=await personCredits(viewer,987654321,{type:'game'});expect(result.total).toBe(1);expect(result.items[0].id).toBe(ids[0]);
 });
 test('manual achievements work without Steam, remain private and retain hidden-state counts',async()=>{
  const otherViewer=crypto.randomUUID();await getDb().insert(users).values({id:otherViewer,username:`achievement-${otherViewer}`,passwordHash:'fixture',role:'admin'});
  const rows=await getDb().insert(achievementDefinitions).values([{gameId:ids[0],provider:'steam',appId:'42',externalId:'OPEN',name:'Visible achievement',icon:'https://example.com/icon.jpg',lockedIcon:'https://example.com/locked.jpg'},{gameId:ids[0],provider:'steam',appId:'42',externalId:'SECRET',name:'Spoiler name',hidden:true}]).returning();
  try{
   let list=await gameAchievements(viewer,ids[0],null);expect(list.counts).toEqual({all:2,unlocked:0,locked:1,hidden:1});expect(list.items.every(item=>item.unlocked===false)).toBe(true);expect(list.items.some(item=>item.name==='Spoiler name')).toBe(false);
   await setGameAchievement(viewer,ids[0],rows[0].id,{unlocked:true});list=await gameAchievements(viewer,ids[0],null,1,'unlocked');expect(list.total).toBe(1);expect(list.items[0].manual).toBe(true);expect(list.items[0].unlockedAt).toBeTruthy();
   const unlockedAt=list.items[0].unlockedAt;await setGameAchievement(viewer,ids[0],rows[0].id,{unlocked:true});expect((await gameAchievements(viewer,ids[0],null,1,'unlocked')).items[0].unlockedAt).toBe(unlockedAt);
   expect((await gameAchievements(otherViewer,ids[0],null)).counts?.unlocked).toBe(0);
   await expect(setGameAchievement(viewer,crypto.randomUUID(),rows[0].id,{unlocked:false})).rejects.toThrow('not found');
   await setGameAchievement(viewer,ids[0],rows[0].id,{unlocked:false});expect((await gameAchievements(viewer,ids[0],null,1,'locked')).items[0].icon).toBe('https://example.com/locked.jpg');
   await setGameAchievement(viewer,ids[0],rows[1].id,{unlocked:true});expect((await gameAchievements(viewer,ids[0],null,1,'hidden')).total).toBe(0);
   await setGameAchievement(viewer,ids[0],rows[0].id,{unlocked:null});expect((await gameAchievements(viewer,ids[0],null)).items.find(item=>item.achievementId===rows[0].id)?.unlocked).toBe(false);
   expect(await getDb().select().from(gameAchievementStates).where(eq(gameAchievementStates.userId,otherViewer))).toEqual([]);
  }finally{await getDb().delete(achievementDefinitions).where(inArray(achievementDefinitions.id,rows.map(row=>row.id)));await getDb().delete(users).where(eq(users.id,otherViewer));}
 });
 test('detail reads serve saved cast and reviews without contacting a provider',async()=>{
  const signal=new AbortController().signal;const info=await gameInsights(viewer,ids[0],null,signal);expect(info.credits).toHaveLength(2);expect(info.facts.reviews).toBeUndefined();
  const first=await gameReviews(viewer,ids[0],null,'*',signal);expect(first.items).toHaveLength(20);expect(first.summary?.total).toBe(23);expect(first.cursor).toBe('20');
  const edition=await gameReviews(viewer,ids[0],ids[1],'*',signal);expect(edition.items).toHaveLength(20);
  const second=await gameReviews(viewer,ids[0],null,first.cursor!,signal);expect(second.items).toHaveLength(3);expect(second.cursor).toBeUndefined();expect(second.summary).toBeUndefined();
 });
 test('stored people open without a live TMDB request and all-credit reads use saved data',async()=>{
  await getDb().update(users).set({settings:{features:{screen:true,game:true}}}).where(eq(users.id,viewer));
  try{
   const detail=await personDetailData(viewer,987654321);expect(detail.person.name).toBe('Verified actor');expect(detail.statistics).toEqual({totals:{movie:0,show:0,game:1},genres:[{label:'Adventure',value:1}]});
   const credits=await personCredits(viewer,987654321,{type:'all'});expect(credits.items.map(item=>item.id)).toEqual([ids[0]]);
   await getDb().update(gamePeople).set({profile:{id:987654321,name:'Verified actor',biography:'Stored public biography',credits:[]}}).where(eq(gamePeople.imdbId,actor));
   expect((await personDetailData(viewer,987654321)).person.biography).toBe('Stored public biography');
  }finally{await getDb().update(users).set({settings:{features:{screen:false,game:true}}}).where(eq(users.id,viewer));await getDb().update(gamePeople).set({profile:null}).where(eq(gamePeople.imdbId,actor));}
 });
 test('credit background job respects the existing gaming permission policy',async()=>{
  const [allowed]=await getDb().execute<{allowed:boolean}>(sql`select coast_job_allowed(${viewer}::uuid,'igdb.game-credits','{}'::jsonb) as allowed`);expect(allowed.allowed).toBe(true);
 });
 test('configured IGDB services schedule one shared credits job without account connections',async()=>{
  const instance=crypto.randomUUID();await getDb().insert(providerInstances).values({id:instance,provider:'igdb',name:'Credits fixture',baseUrl:'https://api.igdb.com',credentials:'fixture',settings:{schedule:{enabled:true}}});
  try{const first=await getDb().transaction(tx=>scheduleGameMetadata(tx,{instanceId:instance,kind:'igdb.game-credits',force:true,adminId:viewer}));expect(first.queued).toBe(1);
   const second=await getDb().transaction(tx=>scheduleGameMetadata(tx,{instanceId:instance,kind:'igdb.game-credits',force:true,adminId:viewer}));expect(second.queued).toBe(0);expect(second.active).toBe(1);
  }finally{await getDb().delete(outboxActions).where(sql`${outboxActions.payload}->>'instanceId'=${instance}`);await getDb().delete(providerInstances).where(eq(providerInstances.id,instance));}
 });
 test('credit publication batches catalogue writes and preserves identities changed during download',async()=>{
  const {publishGameCast}=await import('../src/lib/providers/imdb/enrichment.server');
  const batch=Array.from({length:501},()=>({id:crypto.randomUUID(),imdbId:'tt999991234'}));
  await getDb().insert(games).values(batch.map((row,i)=>({id:row.id,title:`Batch ${i}`,catalogueFacts:{creditIdentity:{imdbId:i===500?'tt999991235':row.imdbId,checkedAt:new Date().toISOString()}}})));
  await getDb().insert(gameCredits).values({gameId:batch[500].id,personImdbId:other,characters:['Keep this role']});
  let calls=0;const started=performance.now();
  try{
   const published=await getDb().transaction(tx=>publishGameCast(new Proxy(tx,{get(target,key){const value=Reflect.get(target,key);return typeof value==='function'?(...args:unknown[])=>{if(['select','insert','delete','update'].includes(String(key)))calls++;return value.apply(target,args);}:value;}}),batch,new Map([['tt999991234',[{imdbId:actor,characters:['Hero']},{imdbId:other,characters:['Guide']}]]]),new Date()));
   expect(published).toBe(500);expect(calls).toBeLessThanOrEqual(8);
   const [counts]=await getDb().execute<{total:number}>(sql`select count(*)::int as total from game_credits where game_id in (${sql.join(batch.map(row=>sql`${row.id}::uuid`),sql`,`)})`);expect(counts.total).toBe(1001);
   const [stale]=await getDb().select().from(gameCredits).where(eq(gameCredits.gameId,batch[500].id));expect(stale.characters).toEqual(['Keep this role']);
   console.log(`Batched cast publication: ${published} titles, ${calls} statements, ${Math.round(performance.now()-started)}ms including verification.`);
  }finally{await getDb().delete(games).where(inArray(games.id,batch.map(row=>row.id)));}
 });

});

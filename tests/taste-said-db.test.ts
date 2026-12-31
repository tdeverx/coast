import {afterAll,beforeAll,beforeEach,expect,test} from 'bun:test';
import {sql as query} from 'drizzle-orm';
import {getDb,getSql} from '../src/lib/server/db';
import {tasteRevisionSql} from '../src/lib/social/taste-cache.server';
import {recommendationRows} from '../src/lib/recommendations/query.server';
import {dynamicFeed} from '../src/lib/recommendations/feed.server';
import {yourRows} from '../src/lib/recommendations/your-rows.server';
import {findTaste,keepTaste,personTaste,refusals,refuse,sayTaste,suggested,tasteFor,tasteOffers,tastePage,withSaid,workTraits} from '../src/lib/social/taste-said.server';
import {selectedItemMatches} from '../src/lib/social/taste-personal-match.server';
import {handleProfile} from '../src/lib/server/api/profile.server';
import type {ApiContext} from '../src/lib/server/api/context.server';

const run=process.env.COAST_DB_TEST==='1'?test:test.skip;
const user=crypto.randomUUID(),other=crypto.randomUUID();
const titles={spirited:['Spirited Away','Studio Ghibli','anime',['Animation','Fantasy']],totoro:['My Neighbor Totoro','Studio Ghibli','anime',['Animation','Fantasy']],ponyo:['Ponyo','Studio Ghibli','anime',['Animation','Fantasy']],
 name:['Your Name','CoMix Wave Films','anime',['Animation','Fantasy']],suzume:['Suzume','CoMix Wave Films','anime',['Animation','Fantasy']],saw:['Saw','Lionsgate','torture',['Horror']],
 arrival:['Arrival','Paramount','alien',['Drama']],shape:['The Shape','Universal','slasher',['Horror']],space:['Far Out','Universal','space',['Drama']]} as const;
type Name=keyof typeof titles;
const ids=Object.fromEntries(Object.keys(titles).map(name=>[name,crypto.randomUUID()])) as Record<Name,string>;
beforeAll(async()=>{
 if(process.env.COAST_DB_TEST!=='1')return;
 const sql=getSql();
 for(const id of [user,other])await sql`insert into users(id,username) values(${id},${'said-'+id})`;
 await sql`insert into system_settings(key,value) values('coast','{"experimentalCardTasteScores":true}') on conflict(key) do update set value=excluded.value`;
 for(const [name,[title,studio,tag,genres]] of Object.entries(titles)){
  const id=ids[name as Name];
  await sql`insert into media(id,kind,title,genres,poster_path) values(${id},'movie',${title},${sql.array([...genres],'TEXT')}::text[],'/poster.jpg')`;
  await sql`insert into work_features(work_id,provider,features) values(${id},'tmdb',${JSON.stringify({tags:[{id:tag,name:tag}]})}::text::jsonb)`;
  await sql`insert into metadata_snapshots(media_id,provider,raw) values(${id},'tmdb',${JSON.stringify({facts:{studios:[{name:studio}],credits:[{id:String(Object.values(titles).findIndex(v => v[1] === studio)+1),name:'Head of '+studio,role:'Director'}]}})}::text::jsonb)`;
 }
});
afterAll(async()=>{
 if(process.env.COAST_DB_TEST!=='1')return;
 const sql=getSql();
 await sql`delete from users where id=any(${sql.array([user,other],'UUID')}::uuid[])`;
 await sql`delete from media where id=any(${sql.array(Object.values(ids),'UUID')}::uuid[])`;
});
beforeEach(async()=>{
 if(process.env.COAST_DB_TEST!=='1')return;
 const sql=getSql();
 for(const table of ['taste_statements','not_interested','ratings'])await sql.unsafe(`delete from ${table}`);
});
const rate=async(name:Name,value:number)=>{await getSql()`insert into ratings(user_id,media_id,value) values(${user},${ids[name]},${value})`;};
const at=(query:Record<string,string>)=>new URL(`coast:/?${new URLSearchParams(query)}`);
const shown=async(query:Record<string,string>={},feature='recommendations')=>(await recommendationRows(user,feature,at({category:'screen',...query}))).items.map(item=>item.title);

run('a title is about its genres, themes, studio and director, by one word each',async()=>{
 expect((await workTraits([ids.saw])).get(ids.saw)?.traits).toEqual(['genre:horror','tag:torture','studio:lionsgate','person:6']);
});
run('confirming a newer spelling keeps its direction and leaves each original answer editable', async () => {
 const sql=getSql(), films=Array.from({length:3},()=>crypto.randomUUID());
 const canonical='genre:science fiction';
 try {
  await sql`insert into media(id,kind,title,genres,poster_path)
   select id,'movie','Clock Garden '||n,array['Sci-Fi'],'/fiction'
   from unnest(${sql.array(films,'UUID')}::uuid[]) with ordinality f(id,n)`;
  await sql`insert into ratings(user_id,media_id,value) select ${user},unnest(${sql.array(films,'UUID')}::uuid[]),5`;
  await sql`insert into taste_statements(user_id,trait,name,how,updated_at) values
    (${user},'genre:science fiction','Science fiction',1,now()-interval '1 day'),
    (${user},'genre:scifi','SciFi',-1,now()),(${other},'genre:scifi','SciFi',2,now())`;
  const [doubt]=(await tastePage(user)).doubts;
  expect(doubt.how).toBe(-1);
  await keepTaste(user,doubt.trait);
  const confirmed=await tastePage(user);
  expect(confirmed.doubts).toEqual([]);
  const score=async ()=>(await withSaid(user,[{id:films[0],root:films[0],score:70}])).get(films[0])!.score!;
  expect(await score()).toBeLessThan(70);
  expect(confirmed.said.map(({trait,how})=>[trait,how])).toEqual([['genre:scifi',-1],[canonical,1]]);
  expect(await tasteOffers(user,films[0])).toEqual([]);
  await sayTaste(user,doubt.trait,2);
  expect(await score()).toBeGreaterThan(70);
  expect((await tasteOffers(user,films[0])).map(item=>item.trait)).toContain('genre:scifi');
  await sayTaste(user,doubt.trait,null);
  expect((await tastePage(user)).said).toMatchObject([{trait:canonical,how:1}]);
  expect((await tastePage(other)).said).toMatchObject([{trait:'genre:scifi',how:2}]);
 } finally {
  await sql`delete from media where id=any(${sql.array(films,'UUID')}::uuid[])`;
 }
});
run('disliking anime takes it out of For You, but not what someone rates high in it',async()=>{
 await rate('spirited',5);await rate('totoro',5);
 expect(await shown()).toEqual(expect.arrayContaining(['Ponyo','Your Name','Suzume']));
 const prior=(await selectedItemMatches(user,[ids.ponyo])).get(ids.ponyo)!;
 expect(prior.score!).toBeGreaterThan(50);
 expect(prior.reason).not.toBe('From what you said');
 await sayTaste(user,'tag:anime',-1);
 expect(await shown()).toEqual(['Ponyo']);
 // Whoever asks for what is like one title gets it.
 expect(await shown({work:ids.spirited},'row')).toEqual(expect.arrayContaining(['Ponyo','Your Name']));
 const matches=await selectedItemMatches(user,[ids.ponyo,ids.name]);
 expect(matches.get(ids.ponyo)!.score!).toBeGreaterThan(50);
 expect(matches.get(ids.ponyo)!.score!).toBeLessThanOrEqual(prior.score!);
 expect(matches.get(ids.ponyo)!.reasons![0]).toMatchObject({short:'Animation + Studio Ghibli',source:'learned',good:true});
 expect(matches.get(ids.name)!).toMatchObject({learned:null});
 expect(matches.get(ids.name)!.score!).toBeLessThan(50);
 expect((await selectedItemMatches(other,[ids.name])).get(ids.name)!.score).toBeNull();
});
run('a like cannot supply a low number while the learned profile is pending',async()=>{
 await rate('spirited',1);await rate('totoro',1);
 await sayTaste(user,'tag:anime',1);
 const pending=(await selectedItemMatches(user,[ids.ponyo])).get(ids.ponyo)!;
 expect(pending.reason).toBe('From what you said');
 expect(pending.score!).toBeGreaterThanOrEqual(50);
});
run('what someone hates is never suggested, also not in a row for everyone, and a row about it still has it',async()=>{
 await sayTaste(user,'genre:horror',-2);
 const items=[{id:ids.saw},{id:ids.arrival},{href:'/x',workId:ids.shape},{href:'/y'}];
 expect(await suggested(user,items)).toEqual([{id:ids.arrival},{href:'/y'}]);
 expect(await suggested(user,items,'Horror')).toEqual(items);
 expect(await suggested(other,items)).toEqual(items);
 expect(await suggested(null,items)).toEqual(items);
 expect(await shown({genre:'Horror'},'row')).toEqual([]);
 await rate('arrival',5);
 expect(await shown()).toEqual(['Far Out']);
});
run('one love is enough for suggestions, a row and the plan',async()=>{
 expect(await shown()).toEqual([]);
 await sayTaste(user,'genre:fantasy',2);
 expect((await shown()).sort()).toEqual(['My Neighbor Totoro','Ponyo','Spirited Away','Suzume','Your Name']);
 const rows=(await dynamicFeed(user,at({category:'screen'}))).rows;
 expect(rows.some(row=>row.surface==='genre'&&row.genre==='Fantasy')).toBe(true);
 expect((await yourRows(user,'plan',at({}),new AbortController().signal) as {genres:string[]}).genres).toContain('Fantasy');
 await sayTaste(user,'genre:fantasy',-1);
 expect((await dynamicFeed(user,at({category:'screen'}))).rows.some(row=>row.surface==='genre'&&row.genre==='Fantasy')).toBe(false);
});
run('turning one title down only takes that one out, and it can come back',async()=>{
 await rate('spirited',5);
 await refuse(user,ids.ponyo,true);await refuse(user,ids.ponyo,true);
 expect(await shown()).toEqual(expect.arrayContaining(['Your Name','Suzume','My Neighbor Totoro']));
 expect(await shown()).not.toContain('Ponyo');
 expect((await personTaste(user)).statements).toEqual([]);
 expect((await withSaid(user,[{id:ids.ponyo,root:ids.ponyo,score:80}])).get(ids.ponyo)!.score).toBe(80);
 const no=await refusals(user);
 expect([no.ids,no.items.map(item=>item.id)]).toEqual([[ids.ponyo],[ids.ponyo]]);
 expect(await refusals(other)).toEqual({ids:[],items:[]});
 await refuse(user,ids.ponyo,false);
 expect((await refusals(user)).ids).toEqual([]);
 expect(await shown()).toContain('Ponyo');
 await expect(refuse(user,crypto.randomUUID(),true)).rejects.toThrow('not found');
});
run('it says how many others would go before anything is said',async()=>{
 const sql=getSql();
 const [{revision}]=await getDb().execute<{revision:string}>(query`select ${tasteRevisionSql} as revision from users u where u.id=${user}::uuid`);
 for(const name of ['name','suzume','saw','arrival'] as const)await sql`insert into user_taste_scores(user_id,work_id,score,confidence,revision,breakdown) values(${user},${ids[name]},70,80,${revision},'{}')`;
 const offers=await tasteOffers(user,ids.ponyo);
 expect(offers.find(({trait})=>trait==='tag:anime')).toEqual({trait:'tag:anime',name:'Anime',word:'anime',gone:2});
 expect(offers.find(({trait})=>trait==='studio:studio ghibli')).toMatchObject({word:'Studio Ghibli',gone:0});
 expect((await personTaste(user)).statements).toEqual([]);
 await sql`update user_taste_scores set revision='retired' where user_id=${user}`;
 expect((await tasteOffers(user,ids.ponyo)).every(offer=>offer.gone===0)).toBe(true);
 await sql`delete from user_taste_scores where user_id=${user}`;
});
run('the page has what was said, its exceptions, what to ask about and a title for each',async()=>{
 await rate('spirited',5);await rate('totoro',4);
 await sayTaste(user,'tag:anime',-1);await sayTaste(user,'studio:studio ghibli',2);
 const page=await tastePage(user);
 expect(page.said.map(({name,how})=>[name,how]).sort()).toEqual([['Anime',-1],['Studio Ghibli',2]]);
 expect(page.said.find(({name})=>name==='Anime')!.except).toMatchObject({word:'Studio Ghibli'});
 expect(page.groups.map(({name})=>name)).toEqual(expect.arrayContaining(['Genres','Themes','Studios']));
 expect(page.groups.flatMap(({all})=>all).every(({face})=>!!face)).toBe(true);
 expect((await findTaste(user,'studio g')).map(({name})=>name)).toEqual(['Studio Ghibli','Head of Studio Ghibli']);
 // Isekai is a specific subject. No title in this sample carries that label.
 expect(await findTaste(user,'isekai')).toEqual([]);
 expect((await findTaste(user,'alien')).map(({name})=>name)).toEqual(['Aliens']);
 await sayTaste(user,'studio:studio ghibli',null);
 await rate('name',5);await rate('ponyo',5);
 await getSql()`update metadata_snapshots set raw=jsonb_set(raw,'{facts,studios}','[{"name":"Third"}]') where media_id=${ids.suzume}`;
 await keepTaste(user,'tag:anime');
 expect((await personTaste(user)).statements[0]).toMatchObject({trait:'tag:anime',sure:true});
});
run('the addresses are only ever about whoever is signed in',async()=>{
 const call=(method:string,path:string,body:object={},query='')=>handleProfile({uid:user,subjectId:user,path:path.split('/'),method,url:new URL(`http://x/api/${path}?${query}`),request:new Request('http://x'),body} as unknown as ApiContext);
 expect((await call('POST','profile/taste',{trait:'genre:horror',how:-2}))!.status).toBe(200);
 expect((await (await call('GET','profile/taste'))!.json()).said).toMatchObject([{trait:'genre:horror',how:-2}]);
 expect((await personTaste(other)).statements).toEqual([]);
 await call('POST','profile/taste/not',{workId:ids.saw,on:true});
 expect((await personTaste(user)).refused.has(ids.saw)).toBe(true);
 expect((await (await call('GET','profile/taste/less',{},`workId=${ids.name}`))!.json()).offers.length).toBeGreaterThan(0);
 await call('POST','profile/taste',{trait:'genre:horror',how:null});
 expect((await personTaste(user)).statements).toEqual([]);
 for(const body of [{trait:'horror',how:1},{trait:'genre:Horror',how:1},{trait:'genre:horror',how:3}])await expect(call('POST','profile/taste',body)).rejects.toThrow();
});
run('a studio says what its viewer said and gave it, and nobody else hears of it',async()=>{
 await getSql()`delete from ratings where user_id=${user}`;
 await getSql()`delete from taste_statements where user_id=${user}`;
 await rate('spirited',5);await rate('totoro',4);
 await sayTaste(user,'studio:studio ghibli',2);
 expect(await tasteFor(user,'studio:studio ghibli')).toMatchObject({how:2,ratings:{many:2,stars:4.5,best:{title:'Spirited Away',stars:5},worst:{title:'My Neighbor Totoro',stars:4}}});
 expect(await tasteFor(other,'studio:studio ghibli')).toEqual({how:undefined,ratings:undefined});
 await expect(tasteFor(user,'nothing')).rejects.toThrow();
});

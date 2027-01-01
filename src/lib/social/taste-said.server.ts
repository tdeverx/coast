import { wholesOf } from '#lib/server/queries/whole-show.js';
import {createHash} from 'node:crypto';
import {sql as query, type SQL} from 'drizzle-orm';
import {getConfig} from '#lib/server/config.js';
import {topicInputs} from '#lib/catalogue/topics.server.js';
import {getDb,getSql} from '#lib/server/db/index.js';
import {trackReadQuery} from '#lib/server/db/read-cancellation.js';
import {AppError} from '#lib/server/security/errors.js';
import {requireFeature,getFeatureConfig} from '#lib/server/features.js';
import {categoryEnabled} from '#lib/experimental.js';
import {homeLimit,visibleTitles} from '#lib/server/auth/home-limits.server.js';
import {workCardsById} from '#lib/collection/query.server.js';
import type {ShelfItem} from '#lib/ui/shelves/types.js';
import {tmdbCastFeatures} from '#lib/providers/tmdb/taste-credits.js';
import type {CastMember, CatalogueFacts} from '#lib/providers/contracts.js';
import {localPeople} from '#lib/catalogue/screen-credits.server.js';
import {answerTitle,titleAnswers} from './title-taste.server';
import {cardReason,type Because,type MatchReason} from './taste-reasons';
import {personStatements, statementTarget} from './taste-people.server';
import {isPerson, personKey, screenRoles} from './taste-people';
import {BoundedStore} from './taste-store';
import {publishedScoreRevisionSql,scoreRevision,scheduleTasteRefresh} from './taste-cache.server';
import {isTrait,ofOf,statementRatingMinimum,statementSources,tasteOf,traitsOf,wordOf,type Rated,type Ratings,type Reason,type Said,type Statement,type Taste,type Trait,type TasteWork} from './taste-said';
import type {TasteFeature,TasteMedium} from './taste-profile';
import {canonicalTrait,searchWords,topicOf} from '../topics';
import {buildFamilyAliases} from './taste-personal-evidence.server';
import type {TasteAnswer,TasteChoice,TasteGroup,TasteFor,TasteOffer,TasteRefused} from './taste-page';

/** by hand: how long what a title is about is held before it is read again, and how many titles stand for what there is to pick from. */
const FRESH=30*60_000,SAMPLE=6000,RATED=5000,BATCH=1000;
/** by hand: as many of a kind as one can look through, and in how many titles something is before it is worth picking. */
const MOST={genre:30,tag:48,studio:18,by:18} as const,WORTH=3;

type Held = TasteWork & {at:number; bytes:number; revision:string};
type WorkRow = {
  id:string;
  genres:string[] | null;
  manual:boolean;
  tags:string[] | null;
  studios:string[] | null;
  by:string[] | null;
  credits:CatalogueFacts['credits'];
  actors:TasteFeature[] | null;
  directors:TasteFeature[] | null;
  cast:CastMember[] | null;
};
const works=new BoundedStore<Held>(24*1024*1024,10*60_000);
/** What each is called. Shared by everyone, as it is the catalogue's. */
const names=new Map<Trait,string>();
const nameOf=(trait:Trait)=>topicOf.get(trait)?.name??names.get(trait)??trait.slice(trait.indexOf(':')+1);
const list=(ids:readonly string[])=>getSql().array([...ids],'UUID');

/** What titles are about, in the words people pick from. Only what Coast has already: nothing is asked for outside. */
export async function workTraits(ids:readonly string[], includePeople = true){
 const key = (id:string) => includePeople ? id : 'topics:' + id;
 const result = new Map<string, TasteWork>(), missing:string[] = [], now = Date.now();
 if (!ids.length) return result;
 const sql = getSql();
 const [{metadataSource}, [catalogue]] = await Promise.all([getConfig(),trackReadQuery(() => sql<{revision:string}[]>`
   select revision::text from content_revisions where scope='global' and domain='tracking'`)]);
 const revision = JSON.stringify([catalogue?.revision,metadataSource]);
 for (const id of new Set(ids)) {
   const held = works.get(key(id));
   if (held && held.revision === revision && now - held.at < FRESH) result.set(id, held);
   else missing.push(id);
 }
 const {fields,tables}=topicInputs(metadataSource);
 for(let from=0;from<missing.length;from+=BATCH){
  const rows=await trackReadQuery(()=>sql<WorkRow[]>`
   select w.id,${fields},
    case when m.id is not null then facts.studios when g.id is not null then coalesce(nullif(g.developers,'{}'::text[]),pg.developers) end as studios,
    case when a.id is not null then case when a.kind='artist' then array[a.title] else a.artist_names end else b.authors end as by,
    ${includePeople ? sql`facts.credits, facts.cast, tmdb.features->'cast' as actors, tmdb.features->'directors' as directors` : sql`null as credits, null as cast, null as actors, null as directors`}
   ${tables}
   left join work_features tmdb on tmdb.work_id=m.id and tmdb.provider='tmdb'
   left join lateral (
    select array(select one->>'name' from jsonb_array_elements(coalesce(nullif(s.raw->'facts'->'studios','null'::jsonb),'[]'::jsonb)||coalesce(nullif(s.raw->'facts'->'networks','null'::jsonb),'[]'::jsonb)) one where one->>'name' is not null) as studios,
     case when s.provider='tmdb' then s.raw->'facts'->'credits' end as credits,
     case when s.provider='tmdb' and tmdb.features->'cast'->0 is null then s.raw->'cast' end as cast
    from metadata_snapshots s where s.media_id=m.id and s.raw ?| array['facts','cast'] order by (s.provider='tmdb') desc,s.updated_at desc,s.id limit 1
   ) facts on true
   where w.id=any(${list(missing.slice(from,from+BATCH))}::uuid[])`);
  // by hand: more names than any catalogue has, so a shared list can't grow for ever
  if(names.size>100_000)names.clear();
  for (const {id,manual,genres,tags,studios,by,credits,actors,directors,cast} of rows) {
    const unsure:Trait[] = [];
    const traits = traitsOf({genres,tags,manual,studios:(studios??[]).slice(0,6),by:(by??[]).slice(0,4)},names,unsure);
    const makers = (credits ?? []).filter(c => c.role === 'Director' || c.role === 'Creator')
      .map(c => ({id:'tmdb:' + c.id, name:c.name}));
    const roles = screenRoles({directors:directors ?? [], creators:makers,
      cast:actors?.length ? actors : tmdbCastFeatures(cast ?? [])}, names);
    for (const trait of roles.keys()) traits.push(trait);
    const work = {id, traits, roles, ...(unsure.length && {unsure}), at:now, revision, bytes:240 + (traits.length+unsure.length) * 128};
    result.set(id, work);
    works.set(key(id), work);
  }
 }
 return result;
}

type Person={stamp:string;at:number;bytes:number;statements:Statement[];picks:Map<Trait,TasteChoice['picks']>;refused:ReadonlySet<string>;rated:Rated[];taste:Taste;
  mature:ReadonlySet<TasteMedium>};
const people=new BoundedStore<Person>(32*1024*1024,10*60_000);
export async function savedStatements(userId: string) {
  return (await personStatements(userId)).map(({trait,name,how,sure}) => ({trait,name,how,sure}));
}
/** Only the signed-in viewer's choices, without the cards from Your taste. */
export async function tasteAnswers(userId:string) {
  await requireFeature(userId,'personalisation');
  const [statements,titles] = await Promise.all([savedStatements(userId),titleAnswers(userId)]);
  const traits = Object.fromEntries(statements.map(({trait,how}) => [trait,how]));
  return {traits,titles};
}
/** What someone thinks of a studio, a network, a genre, a theme or someone, for the page of that. */
export async function tasteFor(userId:string,asked:string):Promise<TasteFor>{
 await requireFeature(userId,'personalisation');
 if(!isTrait(asked))throw new AppError(400,'Choose something from the list.');
 const trait=canonicalTrait(asked),{taste,statements}=await personTaste(userId);
 const how=statements.find(one=>canonicalTrait(one.trait)===trait)?.how;
 return {how,ratings:taste.ratingsOf(trait)};
}
/** What someone said, turned down and rated, ready to weigh. It is read again as soon as any of that changes. */
export async function personTaste(userId:string):Promise<Person>{
 const sql=getSql();
 const [mark]=await trackReadQuery(()=>sql<{stamp:string}[]>`select concat_ws(':',
  (select coast_home_limits(${userId}::uuid)),
  coalesce((select revision::text from content_revisions where scope='global' and domain='tracking'),'0'),
  coalesce((select revision::text from content_revisions where scope=${userId}::text and domain='tracking'),'0'),
  coalesce((select revision::text from content_revisions where scope=${userId}::text and domain='taste'),'0'),
  (select concat(count(*),max(updated_at)) from ratings where user_id=${userId})) as stamp`);
 // What a managed profile rated before its limits changed counts for nothing while it is out of its sight, and no reason names it.
 const config=await getFeatureConfig(userId),seen=config.homeOwnerId?await visibleTitles(userId,Array.from(await trackReadQuery(()=>sql<{id:string}[]>`select media_id as id from ratings where user_id=${userId} order by media_id`),({id})=>id)):undefined;
 const allowed=['screen','music','game','book','comic'].filter(category=>categoryEnabled(config,category));
 const stamp=mark!.stamp+':'+allowed.join()+(seen?':'+createHash('sha256').update(seen.join()).digest('hex'):'');
 const had=people.get(userId);
 if(had?.stamp===stamp&&Date.now()-had.at<FRESH)return had;
 const [statements,refused,rated]=await Promise.all([
  personStatements(userId),
  trackReadQuery(()=>sql<{id:string}[]>`select work_id as id from not_interested where user_id=${userId} union all select work_id from title_taste where user_id=${userId} and how=-2`),
  trackReadQuery(()=>sql<{id:string;title:string;stars:number;medium:TasteMedium;keys:string[]}[]>`select w.id,coalesce(m.title,g.title,a.title,b.title) as title,r.value as stars,
   array[w.id::text] || array(select 'collection:'||parent_id from media_relationships where child_id=w.id and kind in ('collection','franchise'))
    || array(select 'feature:'||(item->>'id') from work_features f cross join lateral jsonb_array_elements(nullif(f.features->'franchises','null'::jsonb)) item
      where f.work_id=w.id and item->>'id' is not null) as keys,
   case when w.category='music' then 'music' else w.kind end as medium from ratings r join works w on w.id=r.media_id
   left join media m on m.id=w.id left join games g on g.id=w.id left join music_works a on a.id=w.id left join reading_works b on b.id=w.id
   where r.user_id=${userId} and w.category=any(${sql.array(allowed,'TEXT')}::text[]) and w.kind in ('movie','show','album','artist','game','book','comic') and coalesce(m.title,g.title,a.title,b.title) is not null and (${!seen} or r.media_id=any(${list(seen??[])}::uuid[])) order by r.updated_at desc limit ${RATED}`),
 ]);
 const families=buildFamilyAliases(rated);
 const traits=await workTraits(rated.map(({id})=>id)),all=Array.from(rated,({id,title,stars,medium}):Rated=>({id,title,medium,stars:Number(stars),traits:traits.get(id)?.traits??[],family:families[id]}));
 const said=Array.from(statements,one=>({trait:one.trait,name:topicOf.get(canonicalTrait(one.trait))?.name??one.name,how:Number(one.how) as Said,sure:one.sure})),called=new Map(said.map(({trait,name})=>[trait,name]));
 // Only used while the job is pending. A published fold knows its own eligible count.
 const mature = new Set<TasteMedium>();
 for (const [medium, rows] of Map.groupBy(rated, row => row.medium)) {
   if (rows.length >= statementRatingMinimum) mature.add(medium);
 }
 const picks = new Map(statements.filter(s => s.picks).map(s => [s.trait,s.picks]));
 const person:Person={picks,stamp,at:Date.now(),bytes:2000+all.reduce((sum,{traits})=>sum+250+traits.length*140,0),statements:said,refused:new Set(Array.from(refused,({id})=>id)),rated:all,mature,
  taste:tasteOf(said,all,trait=>topicOf.get(trait)?.name??called.get(trait)??nameOf(trait))};
 people.set(userId,person);
 return person;
}

type Told={score:number|null;reasons:Reason[];prior?:number;pattern?:string;exception?:Because;ratings?:(trait:Trait)=>Ratings|undefined};
/** Explanations always use the viewer's words. Only cold models need a numeric adjustment. */
export async function withSaid(userId:string,targets:readonly {id:string;root:string;score:number|null;trained?:boolean;medium?:TasteMedium;trace?:Map<Trait,number>}[]){
 const {taste,statements,rated,mature}=await personTaste(userId);
 if(!targets.length||(!statements.length&&!rated.length))return new Map<string,Told>();
 const traits=await workTraits(targets.map(({root})=>root));
 const saidNames = new Map(statements.map(({trait,name}) => [canonicalTrait(trait),name]));
 const called = (trait:Trait) => topicOf.get(trait)?.name ?? saidNames.get(trait) ?? nameOf(trait);
 return new Map(targets.map(({id,root,score,trained,medium,trace}):[string,Told]=>{
   const work = traits.get(root) ?? {id:root, traits:[]};
   const fitted = trained ?? (!!medium && mature.has(medium));
   const prior = !fitted && score === null ? taste.pendingRating(work) : undefined;
   const match = taste.matchOf(work, prior ?? score, undefined, fitted, trace);
   const pattern = prior === undefined ? undefined : taste.patternName(work);
   const reasons = match.score === null ? [] : taste.reasonsOf(work,match,true);
   const {exception:but} = match;
   return [id, {score:match.score, prior, pattern, reasons, ratings:trait => taste.ratingsOf(trait,medium,root),
     exception:but && {from:but.from, trait:but.because, name:called(but.because)}}];
 }));
}
/** The one reason that fits under a card or beside a score: what speaks for it, or for a low score what speaks against it. */
export const shortReason=(score:number,reasons:readonly MatchReason[])=>cardReason(reasons.find(({good,points,minor})=>!minor&&points!==0&&good===(score>=50)));

const workOf=(item:unknown)=>{const one=item as {id?:string;workId?:string|null;href?:string};return one.href===undefined?one.id:one.workId??undefined;};
/** Takes out what someone turned down or hates, wherever Coast suggests something by itself. `genre`: what the row is about, so that alone hides nothing. */
export async function suggested<T>(userId:string|null,items:T[],genre?:string|null):Promise<T[]>{
 if(!userId||!items.length)return items;
 const {homeOwnerId,homeParts}=await getFeatureConfig(userId);
 // Where a home took taste away, there is no way left to take anything back, so it holds nothing back either.
 if(homeOwnerId&&!homeParts?.taste)return items;
 const {statements,refused,taste}=await personTaste(userId);
 if(!statements.length&&!refused.size)return items;
 const counts=statements.length>0&&(await getFeatureConfig(userId)).features.personalisation;
 const ids=items.flatMap(item=>workOf(item)??[]).filter(id=>/^[0-9a-f-]{36}$/.test(id)),traits=counts?await workTraits(ids):new Map<string,TasteWork>(),leave=about(genre);
 return items.filter(item=>{const id=workOf(item);return !id||(!refused.has(id)&&!(counts&&taste.matchOf(traits.get(id) ?? {id,traits:[]},null,leave).hidden));});
}
/** What a row about one genre is about. */
export const about=(genre?:string|null)=>new Set(genre?traitsOf({genres:[genre],manual:true}):[]);

/** Titles that stand for what there is to pick from: what they have first, then whatever Coast knows. For a managed profile only what it may see, so no genre, studio or person is there because of another title. */
async function sampleOf(userId:string){
 const config=await getFeatureConfig(userId),limit=await homeLimit(userId,query`w.id`),kinds=['movie','show','album','game','book','comic'].filter(kind=>categoryEnabled(config,kind==='movie'||kind==='show'?'screen':kind==='album'?'music':kind as 'game'|'book'|'comic'));
 const rows=await getDb().execute<{id:string;here:boolean}>(query`with mine as (select distinct whole.id from availability av ${query.raw(wholesOf('av'))} where av.user_id=${userId} and av.state='available')
  select w.id,mine.id is not null as here from works w left join mine on mine.id=w.id
  left join media m on m.id=w.id left join games g on g.id=w.id left join music_works a on a.id=w.id left join reading_works b on b.id=w.id
  where w.kind=any(${`{${kinds.join(',')}}`}::text[]) and not coalesce(m.catalogue_excluded,false) and (a.id is not null or coalesce(m.poster_path,g.poster_path,b.cover_url) is not null)
  ${limit?query`and ${limit}`:query``}
  order by here desc,w.id limit ${SAMPLE}`);
 return Array.from(rows,({id})=>id);
}
type Pick={trait:Trait;name:string;of:string;many:number};
async function picksOf(userId:string, text?:string){
 const ids = await sampleOf(userId);
 const [traits, people] = await Promise.all([workTraits(ids, false), localPeople(userId, {text, sample:text ? undefined : ids, limit:MOST.by})]);
 const inside = new Map<Trait,string[]>();
 for(const id of ids)for(const trait of traits.get(id)?.traits??[]){const all=inside.get(trait);if(all)all.push(id);else inside.set(trait,[id]);}
 const popularity = new Map<Trait,number>();
 for (const item of people) {
   const trait = personKey(Number(item.id));
   names.set(trait,item.name);
   inside.set(trait,[item.work]);
   popularity.set(trait,item.many);
 }
 return {traits,inside,popularity};
}
/** One title for each, and never one for two as long as there is another. The fewer things a title is about, the better it stands for one of them. */
async function withFaces(userId:string,wanted:readonly {trait:Trait;name:string}[],{traits,inside}:Awaited<ReturnType<typeof picksOf>>):Promise<TasteChoice[]>{
 const used=new Set<string>(),faces=new Map<Trait,string>();
 // What only a few titles are about chooses first, as it has the least to choose from.
 for(const {trait} of [...wanted].sort((a,b)=>(inside.get(a.trait)?.length??0)-(inside.get(b.trait)?.length??0))){
  const all=(inside.get(trait)??[]).slice(0,300),best=all.reduce<{id:string;cost:number}|undefined>((had,id)=>{const cost=(traits.get(id)?.traits.length??0)+(used.has(id)?1000:0);return !had||cost<had.cost?{id,cost}:had;},undefined);
  if(best){faces.set(trait,best.id);used.add(best.id);}
 }
 const cards=await workCardsById(userId,userId,[...new Set(faces.values())]);
 return wanted.map(({trait,name})=>({trait,name,word:wordOf(trait,name),face:cards.get(faces.get(trait)??'') as ShelfItem|undefined}));
}

/** Everything the page and the list about someone's taste say. */
export async function tastePage(userId:string):Promise<TasteAnswer>{
 await requireFeature(userId,'personalisation');
 const [{taste,statements,rated,picks},found]=await Promise.all([personTaste(userId),picksOf(userId)]);
 const rates=new Map<Trait,number>();
 for(const {traits} of rated)for(const trait of traits)rates.set(trait,(rates.get(trait)??0)+1);
 const all=[...found.inside].map(([trait,ids]):Pick=>({trait,name:nameOf(trait),of:ofOf(trait),many:found.popularity.get(trait)??ids.length+4*(rates.get(trait)??0)})).filter(({many,trait})=>many>=WORTH||isPerson(trait)).sort((a,b)=>b.many-a.many||a.name.localeCompare(b.name));
 const some=(of:keyof typeof MOST)=>{const own=statements.filter(({trait})=>ofOf(trait)===of),rest=all.filter(one=>one.of===of&&!own.some(({trait})=>trait===one.trait)).slice(0,Math.max(0,MOST[of]-own.length));const kept=new Set([...own,...rest].map(({trait})=>trait));return [...all.filter(({trait})=>kept.has(trait)),...own.filter(({trait})=>!all.some(one=>one.trait===trait))];};
 const parts=[{name:'Genres',all:some('genre')},{name:'Themes',all:some('tag')},{name:'Studios',all:some('studio')},{name:'People',all:some('by')}];
 const choices=new Map((await withFaces(userId,parts.flatMap(({all})=>all),found)).map(one=>[one.trait,one]));
 for (const [trait, options] of picks) {
   const choice = choices.get(trait);
   if (choice) choice.picks = options;
 }
 // The scorer uses the common subject. A confirmation or edit must refer
 // to the exact saved answer that supplied it, even if another spelling exists.
 const sources=statementSources(statements);
 const original=(trait:Trait)=>sources.get(trait)?.trait??trait;
 const word=(trait:Trait)=>wordOf(trait,nameOf(trait)),but=new Map(taste.exceptions().map(one=>[original(one.from),one]));
 return {
  said:statements.map(({trait,name,how})=>{const one=but.get(trait);return {...(choices.get(trait)??{trait,name,word:wordOf(trait,name)}),how,except:one&&{word:word(one.because),many:one.many,stars:one.stars}};}),
  doubts:taste.doubts.map(one=>({...one,trait:original(one.trait),word:word(one.trait)})),
  groups:parts.map(({name,all}):TasteGroup=>({name,all:all.map(({trait})=>choices.get(trait)!)})).filter(({all})=>all.length),
 };
}
/** Whatever is called something like it, also what the page has no room for. */
export async function findTaste(userId:string,query:string):Promise<TasteChoice[]>{
 await requireFeature(userId,'personalisation');
 const wanted=query.trim().toLowerCase();
 if(!wanted)return [];
 const found=await picksOf(userId,wanted);
 const rank=({name}:Pick)=>{const at=name.toLowerCase().indexOf(wanted);return name.toLowerCase()===wanted?-1:at===0?0:at>0&&/\W/.test(name[at-1]!)?1:at>0?2:3;};
 const also=(trait:Trait)=>topicOf.has(trait)&&searchWords(nameOf(trait)).some(word=>word.startsWith(wanted));
 const all=[...found.inside].map(([trait,ids]):Pick=>({trait,name:nameOf(trait),of:ofOf(trait),many:found.popularity.get(trait)??ids.length})).filter(one=>rank(one)<3||also(one.trait)).sort((a,b)=>rank(a)-rank(b)||b.many-a.many||a.name.localeCompare(b.name)).slice(0,12);
 return withFaces(userId,all,found);
}

/** The new evidence and the request for publication commit together. The regular
 * maintenance lock coalesces clicks with an already scheduled publication. */
async function changeFeedback(userId: string, mutation: SQL) {
  return getDb().transaction(async tx => {
    const [change] = await tx.execute(query`${mutation} returning user_id`);
    if (!change) return false;
    await tx.execute(query`select pg_advisory_xact_lock(hashtextextended('provider-maintenance',0))`);
    await scheduleTasteRefresh(tx, false, userId);
    return true;
  });
}

/** Move the owner's saved opinion only after an explicit, still-visible
 * choice. A newer ID-specific answer can never be overwritten by a pick. */
export async function pickTastePerson(userId:string, from:string, person:string) {
  await requireFeature(userId,'personalisation');
  const old = (await personStatements(userId)).find(one => one.trait === from);
  if (!old?.picks?.some(p => p.trait === person)) throw new AppError(400,'Choose a person from the list.');
  const changed = await changeFeedback(userId, query`update taste_statements set trait=${person},updated_at=now()
    where user_id=${userId} and trait=${from}
      and not exists(select 1 from taste_statements where user_id=${userId} and trait=${person})`);
  if (!changed) throw new AppError(409,'Check your existing answer for this person first.');
}

/** Love, like, dislike or hate something, or say nothing about it again. */
export async function sayTaste(userId:string,asked:string,how:Said|null,name?:string){
 await requireFeature(userId,'personalisation');
 if(!isTrait(asked))throw new AppError(400,'Choose something from the list.');
 const {trait, keys, name:personName} = await statementTarget(userId, asked, name);
 const stored = query.join([...new Set([trait,...keys])].map(key => query`${key}`), query`,`);
 const sql=getSql();
 if(how===null){
   await changeFeedback(userId, query`delete from taste_statements where user_id=${userId} and trait in (${stored})`);
   return;
 }
 const [{many}]=await sql<{many:number}[]>`select count(*)::int as many from taste_statements where user_id=${userId} and not trait=any(${sql.array([...keys,trait],'TEXT')}::text[])`;
 // by hand: more than anybody says, and few enough to weigh for every title
 if(many>=500)throw new AppError(400,'That is as much as Coast can keep. Take something back first.');
 const called=personName??topicOf.get(trait)?.name??names.get(trait)??(name?.trim().toLowerCase()===trait.slice(trait.indexOf(':')+1)?name.trim():trait.slice(trait.indexOf(':')+1));
 await changeFeedback(userId, query`with removed as (delete from taste_statements where user_id=${userId} and trait in (${stored}) and trait<>${trait})
  insert into taste_statements(user_id,trait,name,how) values(${userId},${trait},${called},${how})
  on conflict(user_id,trait) do update set how=excluded.how,name=excluded.name,sure=false,updated_at=now()
  where (taste_statements.how,taste_statements.name,taste_statements.sure) is distinct from (excluded.how,excluded.name,false)`);
}
/** Their ratings say otherwise, and what they said is still true. */
export async function keepTaste(userId:string,trait:string){
 await requireFeature(userId,'personalisation');
 if (!isTrait(trait)) throw new AppError(400, 'Choose something from the list.');
 const {keys} = await statementTarget(userId, trait);
 await changeFeedback(userId, query`update taste_statements set sure=true,updated_at=now() where user_id=${userId} and trait=${keys[0]} and not sure`);
}
/** One title is never suggested again, or may be again. */
export async function refuse(userId:string,workId:string,on:boolean) {
  await answerTitle(userId,workId,on ? 'not' : null,on ? undefined : 'not');
}

/** Everything someone turned down, the latest first. */
export async function refusals(userId:string):Promise<TasteRefused>{
 await requireFeature(userId,'personalisation');
 const rows=await trackReadQuery(()=>getSql()<{id:string}[]>`select work_id as id from not_interested where user_id=${userId} order by created_at desc,work_id`),ids=await visibleTitles(userId,Array.from(rows,({id})=>id));
 // by hand: as many as one looks through to take one back
 const latest=ids.slice(0,40),cards=await workCardsById(userId,userId,latest);
 return {ids,items:latest.flatMap(id=>(cards.get(id) as ShelfItem|undefined)??[])};
}

/** What someone could want less of after turning one title down, and how many other suggestions would go with it. Nothing is said for them. */
export async function tasteOffers(userId:string,workId:string):Promise<TasteOffer[]>{
 await requireFeature(userId,'personalisation');
 if (!(await visibleTitles(userId, [workId])).length) return [];
 const {statements,rated,refused,taste:now}=await personTaste(userId),sources=statementSources(statements);
 const target = (await workTraits([workId])).get(workId);
 const own = (target?.traits ?? []).filter(trait => (sources.get(trait)?.how ?? 0) >= 0
   && (!isPerson(trait) || (target?.roles?.get(trait) ?? 0) > .5)).slice(0, 24);
 if(!own.length)return [];
 const [published]=await getDb().execute<{revision:string}>(query`select ${publishedScoreRevisionSql} as revision from users u where u.id=${userId}::uuid`);
 const scored=await getDb().execute<{id:string;score:number;trained:boolean}>(query`select s.work_id as id,s.score,coalesce(s.breakdown->>'trained'='true',false) as trained
  from user_taste_scores s where s.user_id=${userId} and concat_ws(':',split_part(s.revision,':',1),split_part(s.revision,':',2),split_part(s.revision,':',-1))=${scoreRevision(published?.revision??'')} and s.score>50 and s.work_id<>${workId}
  and not exists(select 1 from tracking_state t where t.media_id=s.work_id and t.user_id=${userId} and (t.watched or t.dropped)) order by s.score desc,s.work_id limit 2000`);
 const seen=new Set(await visibleTitles(userId,Array.from(scored,({id})=>id))),traits=await workTraits([...seen]);
 const open = Array.from(scored.filter(({id}) => seen.has(id)), ({id,score,trained}) => ({...(traits.get(id) ?? {id, traits:[] as Trait[]}), score:Number(score), trained}))
   .filter(one => !refused.has(one.id) && now.suggests(now.matchOf(one, one.score, undefined, one.trained)));
 return own.map(trait=>{
  const then=tasteOf([{trait,name:nameOf(trait),how:-1,sure:false},...statements],rated,nameOf);
  const existing = new Set(sources.keys());
  existing.delete(trait);
  return {trait:sources.get(trait)?.trait??trait,name:nameOf(trait),word:wordOf(trait,nameOf(trait)),gone:open.filter(one=>one.traits.includes(trait)&&!then.suggests(then.matchOf(one,one.score,one.trained ? existing : undefined))).length};
 }).sort((a,b)=>Number(!a.gone)-Number(!b.gone)||a.gone-b.gone||a.word.localeCompare(b.word)).slice(0,6);
}

import {and,eq,sql,inArray} from 'drizzle-orm';
import {getDb} from '#lib/server/db/index.js';
import {games,gameExternalIds,gamePeople,gameCredits,systemSettings} from '#lib/server/db/schema.js';
import {createProviderTransport} from '#lib/server/security/provider-fetch.js';
import {assertJobLease,jobCheckpoint} from '#lib/server/queue/execution.js';
import {getTmdb} from '#lib/providers/tmdb/connection.server.js';
import {principalCast,datasetPerson,uniqueIdentity,verifiedPersonProfile,type ImdbCast} from './dataset';
import {readImdbDataset} from './stream.server';
const key='imdb-game-credits',week=7*86400000;
const wikidata=createProviderTransport({baseUrl:'https://query.wikidata.org',approved:true,allowedPorts:[443],timeoutMs:45000,maxResponseBytes:512000});
/** Resolve the exact IGDB identifier statement, never a title or a person's name. */
async function gameIdentities(signal:AbortSignal){
 const candidates=await getDb().select({id:games.id,externalId:gameExternalIds.externalId}).from(games).innerJoin(gameExternalIds,and(eq(gameExternalIds.gameId,games.id),eq(gameExternalIds.provider,'igdb')))
  .where(sql`coalesce((${games.catalogueFacts}->'creditIdentity'->>'checkedAt')::timestamptz,'epoch') < now()-interval '7 days'`).orderBy(games.id).limit(25);
 if(!candidates.length)return 0;
 const ids=candidates.map(c=>c.externalId).filter(id=>/^[0-9]+$/.test(id));
 if(!ids.length)return 0;
 const query=`SELECT ?id ?imdb WHERE { VALUES ?id { ${ids.map(id=>JSON.stringify(id)).join(' ')} } ?statement pq:P9043 ?id . ?game p:P5794 ?statement; wdt:P345 ?imdb . FILTER(STRSTARTS(?imdb,"tt")) }`;
 const raw=await wikidata('/sparql?'+new URLSearchParams({query,format:'json'}),{signal}) as {results?:{bindings?:{id?:{value?:string};imdb?:{value?:string}}[]}};
 if(!Array.isArray(raw.results?.bindings))throw new Error('Invalid Wikidata game identity response.');
 await getDb().transaction(async tx=>{
  await assertJobLease(tx,true);
  for(const candidate of candidates){const matches=raw.results!.bindings!.flatMap(row=>row.id?.value===candidate.externalId&&/^tt[0-9]+$/.test(row.imdb?.value??'')?[{id:row.imdb!.value!}]:[]),match=uniqueIdentity(matches);
   const creditIdentity={checkedAt:new Date().toISOString(),...match?{imdbId:match.id}:{}};
   // Do not publish against a replaced IGDB identity.
   await tx.update(games).set({catalogueFacts:sql`${games.catalogueFacts} || ${{creditIdentity}}::jsonb`}).where(and(eq(games.id,candidate.id),sql`exists(select 1 from game_external_ids where game_id=${candidate.id} and provider='igdb' and external_id=${candidate.externalId})`));
  }
 });
 return candidates.length;
}
/** Weekly dataset pass: public source rows are filtered, joined and stored in Coast's DB. */
async function importCast(signal:AbortSignal){
 const db=getDb(),[receipt]=await db.select().from(systemSettings).where(eq(systemSettings.key,key));
 const state=(receipt?.value??{}) as {completedAt?:string;addedAt?:string;retryAfter?:string};
 if(state.retryAfter&&Date.parse(state.retryAfter)>Date.now())return;
 // Between two weekly passes only games without a cast yet are looked up, at most once a day.
 const added=!!state.completedAt&&Date.parse(state.completedAt)>Date.now()-week;
 if(added){
  const [pending]=await db.execute<{pending:boolean}>(sql`select exists(select 1 from games where catalogue_facts->'creditIdentity'->>'imdbId' is not null and catalogue_facts->>'creditsCheckedAt' is null) as pending`);
  if(!pending.pending||Math.max(Date.parse(state.completedAt!),Date.parse(state.addedAt??'')||0)>Date.now()-86400000)return;
 }
 const lease=crypto.randomUUID();
 const acquired=await db.execute(sql`insert into system_settings(key,value) values(${key},${{lease,leaseUntil:new Date(Date.now()+20*60000).toISOString()}}::jsonb)
  on conflict(key) do update set value=system_settings.value || excluded.value where coalesce((system_settings.value->>'leaseUntil')::timestamptz,'epoch')<now() returning key`);
 if(!acquired.length)return;
 try{
  const known=await db.select({id:games.id,imdbId:sql<string>`${games.catalogueFacts}->'creditIdentity'->>'imdbId'`}).from(games).where(sql`${games.catalogueFacts}->'creditIdentity'->>'imdbId' ~ '^tt[0-9]+$' ${added?sql`and ${games.catalogueFacts}->>'creditsCheckedAt' is null`:sql``}`);
  if(!known.length)return;
  const wanted=new Set(known.map(g=>g.imdbId));
  const source=await readImdbDataset('title.principals',wanted,signal),cast=principalCast(source.rows,wanted);
  const personIds=new Set([...cast.values()].flatMap(rows=>rows.map(row=>row.imdbId)));
  const sourceNames=await readImdbDataset('name.basics',personIds,signal),people=sourceNames.rows.flatMap(line=>{const p=datasetPerson(line,personIds);return p?[p]:[];});
  if(new Set(people.map(p=>p.imdbId)).size!==personIds.size)throw new Error('IMDb name data is incomplete. Keeping saved credits.');
  signal.throwIfAborted();const now=new Date();
  await db.transaction(async tx=>{
   await assertJobLease(tx,true);
   const [current]=await tx.select().from(systemSettings).where(and(eq(systemSettings.key,key),sql`${systemSettings.value}->>'lease'=${lease}`)).for('update');
   if(!current)throw new Error('IMDb refresh lease expired.');
   for(let i=0;i<people.length;i+=500)await tx.insert(gamePeople).values(people.slice(i,i+500)).onConflictDoUpdate({target:gamePeople.imdbId,set:{name:sql`excluded.name`,updatedAt:now},setWhere:sql`${gamePeople.tmdbId} is null and ${gamePeople.name} is distinct from excluded.name`});
   // All source scans reached EOF before any previously saved credit is replaced.
   const published=await publishGameCast(tx,known,cast,now);
   await tx.update(systemSettings).set({value:{completedAt:added?state.completedAt:now.toISOString(),...added?{addedAt:now.toISOString()}:{},principalsModified:source.modified,namesModified:sourceNames.modified,games:published,people:people.length}}).where(eq(systemSettings.key,key));
  });
 }catch(error){await db.execute(sql`update system_settings set value=(value-'lease'-'leaseUntil') || jsonb_build_object('retryAfter',(now()+interval '1 hour')::text) where key=${key} and value->>'lease'=${lease}`);throw error;}
 finally{await db.execute(sql`update system_settings set value=value-'lease'-'leaseUntil' where key=${key} and value->>'lease'=${lease}`);}
}
/** Only stable IMDb IDs are sent to TMDB; profiles/filmographies are stored by this worker. */
async function matchPeople(signal:AbortSignal){
 const tmdb=await getTmdb();if(!tmdb)return;
 const pending=await getDb().select({imdbId:gamePeople.imdbId}).from(gamePeople).where(sql`coalesce(${gamePeople.matchCheckedAt},'epoch')<now()-case when ${gamePeople.tmdbId} is null then interval '7 days' else interval '30 days' end or (${gamePeople.tmdbId} is not null and ${gamePeople.profile} is null)`).orderBy(gamePeople.matchCheckedAt,gamePeople.imdbId).limit(40);
 for(const person of pending){
  const match=uniqueIdentity(await tmdb.findPersonByImdb(person.imdbId,signal));
  const profile=verifiedPersonProfile(person.imdbId,match?.id,match?await tmdb.person(match.id):null);signal.throwIfAborted();
  await getDb().transaction(async tx=>{await assertJobLease(tx,true);await tx.update(gamePeople).set({matchCheckedAt:new Date(),tmdbId:profile?.id??null,portrait:profile?.portrait??(profile?match?.portrait:null)??null,profile,...profile?{name:profile.name}:{}}).where(eq(gamePeople.imdbId,person.imdbId));});
  await jobCheckpoint();
 }
}
export async function enrichGameCredits(){
 const signal=AbortSignal.timeout(12*60000);
 for(let batch=0;batch<5;batch++){const count=await gameIdentities(signal);if(count<25)break;await jobCheckpoint();if(batch===4)return;}
 await importCast(signal);
 await matchPeople(signal);
}

/** The caller holds the refresh lease; publication is batched and preserves changed identities. */
export async function publishGameCast(tx:Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0],known:readonly {id:string;imdbId:string}[],cast:ReadonlyMap<string,ImdbCast[]>,now:Date){
 let published=0;
   for(let offset=0;offset<known.length;offset+=500){
    const batch=known.slice(offset,offset+500),expected=new Map(batch.map(game=>[game.id,game.imdbId]));
    const live=await tx.select({id:games.id,imdbId:sql<string>`${games.catalogueFacts}->'creditIdentity'->>'imdbId'`}).from(games).where(inArray(games.id,batch.map(game=>game.id))).orderBy(games.id).for('update');
    const valid=live.filter(game=>expected.get(game.id)===game.imdbId);if(!valid.length)continue;published+=valid.length;
    // A cast that reads the same keeps its rows.
    const print=(rows:readonly {personImdbId:string;characters:string[]}[])=>JSON.stringify(rows.map(row=>[row.personImdbId,row.characters]).sort((a,b)=>a[0]<b[0]?-1:1));
    const saved=Map.groupBy(await tx.select({gameId:gameCredits.gameId,personImdbId:gameCredits.personImdbId,characters:gameCredits.characters}).from(gameCredits).where(inArray(gameCredits.gameId,valid.map(game=>game.id))),row=>row.gameId);
    const changed=valid.filter(game=>print(saved.get(game.id)??[])!==print((cast.get(game.imdbId)??[]).map(person=>({personImdbId:person.imdbId,characters:person.characters}))));
    if(changed.length)await tx.delete(gameCredits).where(inArray(gameCredits.gameId,changed.map(game=>game.id)));
    const rows=changed.flatMap(game=>(cast.get(game.imdbId)??[]).map(person=>({gameId:game.id,personImdbId:person.imdbId,characters:person.characters})));
    for(let i=0;i<rows.length;i+=500)await tx.insert(gameCredits).values(rows.slice(i,i+500));
    await tx.update(games).set({catalogueFacts:sql`${games.catalogueFacts} || ${{creditsCheckedAt:now.toISOString()}}::jsonb`}).where(inArray(games.id,valid.map(game=>game.id)));
   }
 return published;
}

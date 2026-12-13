import { afterAll, beforeAll, expect, spyOn, test } from 'bun:test';
import { and, asc, eq, sql } from 'drizzle-orm';
import { getDb, getSql } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import { TraktAdapter } from '../src/lib/providers/trakt/adapter.server';
import { TmdbAdapter } from '../src/lib/providers/tmdb/adapter.server';
import * as tmdbConnection from '../src/lib/providers/tmdb/connection.server';
import { ProviderHttpError } from '../src/lib/server/security/provider-fetch';
import { importTraktFromAdapter } from '../src/lib/sync/trakt-import.server';
import { reconcileProviderValue } from '../src/lib/sync/values.server';
import { reconcileProviderList } from '../src/lib/sync/list-values.server';
import { jobExecution, JobYield } from '../src/lib/server/queue/execution';
import type { SyncPreferences } from '../src/lib/providers/contracts';
import { seedTmdbCatalogue } from './support/tmdb-catalogue';
import {jobFailureDetail,jobFailureMessage} from '../src/lib/server/queue';

const enabled=process.env.COAST_DB_TEST==='1',run=enabled?test:test.skip,tag=crypto.randomUUID(),base=1890000000;
let userId:string,instanceId:string,connection:typeof s.providerConnections.$inferSelect,movieId:string,absentId:string;
const sync:SyncPreferences={history:false,progress:false,ratings:false,watchlist:false,collection:false,lists:false,scrobble:false};
const movie={title:'Paged collection movie',ids:{trakt:base}},show={title:'Paged collection show',ids:{trakt:base+1,tmdb:base+1}};
const execute=(id:string,adapter:TraktAdapter,preferences:SyncPreferences,checkpoints=0)=>jobExecution.run({id,attempts:1,purpose:'scheduled',started:performance.now(),checkpoints},()=>importTraktFromAdapter(userId,connection.id,{adapter,sync:preferences}));
const action=async(kind='trakt.import')=>(await getDb().insert(s.outboxActions).values({userId,connectionId:connection.id,accountGeneration:connection.accountGeneration,kind,payload:{},state:'running',attempts:1}).returning())[0].id;
async function finish(id:string,adapter:TraktAdapter,preferences:SyncPreferences){
  for(let chunk=0;chunk<100;chunk++){
    try{return await execute(id,adapter,preferences);}catch(error){if(!(error instanceof JobYield))throw error;}
  }
  throw new Error('Fixture import did not finish in bounded chunks.');
}
beforeAll(async()=>{
  if(!enabled)return;
  [userId]=(await getDb().insert(s.users).values({username:`trakt-pages-${tag}`}).returning()).map(row=>row.id);
  [instanceId]=(await getDb().insert(s.providerInstances).values({provider:'trakt',name:tag,baseUrl:'https://fixture.invalid'}).returning()).map(row=>row.id);
  [connection]=await getDb().insert(s.providerConnections).values({userId,instanceId,externalUserId:tag,settings:{sync}}).returning();
  movieId=(await ingestMetadata({provider:'trakt',externalId:String(base),kind:'movie',title:movie.title})).id;
  absentId=(await ingestMetadata({provider:'trakt',externalId:String(base+2),kind:'movie',title:'Absent collection movie'})).id;
  const listMovies = Array.from({length:1005},(_,index)=>({
    id:crypto.randomUUID(),kind:'movie' as const,title:`List movie ${index}`,tmdbId:String(base+10000+index),
  }));
  await getDb().insert(s.media).values(listMovies);
  await getDb().insert(s.movies).values(listMovies.map(item=>({mediaId:item.id})));
  await seedTmdbCatalogue(listMovies);
  await getDb().insert(s.externalIds).values(listMovies.map(item=>({
    provider:'trakt',externalId:item.tmdbId,mediaId:item.id,mediaKind:item.kind,
  })));
});
afterAll(async()=>{
  if(!enabled)return;
  await getDb().delete(s.users).where(eq(s.users.id,userId));await getDb().delete(s.providerInstances).where(eq(s.providerInstances.id,instanceId));
  const roots=await getDb().execute<{id:string}>(sql`select distinct media_id as id from external_ids where provider='trakt' and external_id like '18900%'`);
  for(const {id} of roots){await getDb().delete(s.media).where(eq(s.media.id,id));await getDb().delete(s.works).where(eq(s.works.id,id));}
});

run('missing catalogue matches preserve collection observations and allow later items to import', async () => {
  const db = getDb();
  const id = await action();
  const missing = { title: 'Unmatched collection movie', ids: { trakt: base + 901 } };
  await reconcileProviderValue(userId, connection.id, absentId, 'collection', { value: true }, { source: 'trakt' });
  const adapter = new TraktAdapter(async path => {
    const url = new URL(path, 'https://fixture.invalid');
    if (url.pathname === '/sync/last_activities') return { all: 'stable' };
    if (url.pathname === '/sync/collection/movies') return url.searchParams.get('page') === '1' ? [{ movie: missing }, { movie }] : [];
    if (url.pathname === '/sync/collection/episodes') return [];
    throw new Error(`Unexpected fixture Trakt path: ${path}`);
  }, 'client');
  expect(await finish(id, adapter, { ...sync, collection: true })).toMatchObject({ unmatched: 1 });
  const state = await db.select().from(s.trackingState).where(eq(s.trackingState.userId, userId));
  expect(state.filter(row => row.collected).map(row => row.mediaId)).toEqual(expect.arrayContaining([movieId, absentId]));
  expect(await db.select().from(s.traktCatalogueIssues).where(eq(s.traktCatalogueIssues.externalId, String(missing.ids.trakt))))
    .toEqual([expect.objectContaining({ kind: 'movie', reason: 'no-verified-match' })]);
  await db.update(s.outboxActions).set({ state: 'succeeded' }).where(eq(s.outboxActions.id, id));
  // Later fixtures establish their own observations for the same titles.
  await db.delete(s.syncValues).where(eq(s.syncValues.connectionId, connection.id));
  await db.delete(s.trackingState).where(eq(s.trackingState.userId, userId));
});

run('TMDB metadata denial preserves staged observations and directs repair to TMDB',async()=>{
  const db=getDb(),id=await action(),preferences={...sync,collection:true};
  const unknown={title:'Metadata denial fixture',ids:{trakt:base+999999,tmdb:base+999999}};
  const adapter=new TraktAdapter(async path=>{
    const url=new URL(path,'https://fixture.invalid');
    if(url.pathname==='/sync/last_activities')return {all:'metadata-denial-stable'};
    if(url.pathname==='/sync/collection/movies')return url.searchParams.get('page') === '1' ? [{movie:unknown}] : [];
    if(url.pathname==='/sync/collection/episodes')return [];
    throw Error('Unexpected fixture Trakt read.');
  },'client');
  const tmdb=spyOn(tmdbConnection,'getTmdb').mockResolvedValue(new TmdbAdapter(async()=>{throw new ProviderHttpError(401);}));
  try{
    await reconcileProviderValue(userId,connection.id,absentId,'collection',{value:true},{source:'trakt'});
    const error=await execute(id,adapter,preferences).catch(error=>error);
    expect(error).toMatchObject({status:401,diagnosticStage:'tmdb-metadata'});
    expect(jobFailureDetail(error,true)).toEqual({code:'tmdb.authentication',remedy:'metadata',retryable:false});
    expect(jobFailureMessage(error,true)).toContain('TMDB integration');
    const [stage]=await db.select().from(s.traktImportStages).where(eq(s.traktImportStages.actionId,id));
    expect(stage.phase).toBe('applying');
    expect(await db.select().from(s.traktImportRecords).where(eq(s.traktImportRecords.stageId,stage.id))).toHaveLength(1);
    expect((await db.select().from(s.trackingState).where(and(eq(s.trackingState.userId,userId),eq(s.trackingState.mediaId,absentId))))[0].collected).toBe(true);
  }finally{
    tmdb.mockRestore();
    await db.delete(s.outboxActions).where(eq(s.outboxActions.id,id));
    await db.delete(s.syncValues).where(eq(s.syncValues.connectionId,connection.id));
    await db.delete(s.trackingState).where(eq(s.trackingState.userId,userId));
  }
});

run('movie and episode pages resume; incomplete episode pages cannot publish absence',async()=>{
  const id=await action(),preferences={...sync,collection:true};let fail=false,incomplete=false;
  const root = await ingestMetadata({provider:'tmdb',externalId:String(show.ids.tmdb),externalIds:{trakt:String(show.ids.trakt)},kind:'show',title:show.title});
  const leaves = Array.from({length:250},(_,index)=>({
    id:crypto.randomUUID(),kind:'episode' as const,title:`Episode ${index+1}`,tmdbId:String(base+1000+index+1),
  }));
  await getDb().insert(s.media).values(leaves);
  await getDb().insert(s.episodes).values(leaves.map((item,index)=>({mediaId:item.id,showId:root.id,seasonNumber:1,episodeNumber:index+1})));
  await seedTmdbCatalogue(leaves);
  const reads:string[]=[];
  const adapter=new TraktAdapter(async(path)=>{
    const url=new URL(path,'https://fixture.invalid'),page=Number(url.searchParams.get('page')??1);
    if(url.pathname==='/sync/last_activities')return{all:'stable'};
    reads.push(`${url.pathname}:${page}`);
    if(url.pathname==='/sync/collection/movies'){
      if(page===2&&fail)throw new Error('Interrupted collection page');
      return page===1?Array.from({length:100},()=>({movie})):[];
    }
    if(url.pathname==='/sync/collection/episodes'){
      expect(url.searchParams.get('limit')).toBe('100');
      if(incomplete&&page===2)return [{show,episode:null}];
      return Array.from({length:Math.max(0,Math.min(100,250-(page-1)*100))},(_,i)=>{
        const number=(page-1)*100+i+1;
        return {show,episode:{season:1,number,ids:{trakt:base+1000+number,tmdb:base+1000+number}},collected_at:'2026-01-01T00:00:00.000Z'};
      });
    }
    throw new Error(`Unexpected endpoint ${path}`);
  },'client');
  await reconcileProviderValue(userId,connection.id,absentId,'collection',{value:true},{source:'trakt'});
  await getDb().insert(s.collectionProjectionEntries).values({accountId:connection.syncAccountId!,workId:movieId,attribution:'coast-added',remote:{}});
  await expect(execute(id,adapter,preferences,4)).rejects.toBeInstanceOf(JobYield);
  fail=true;await expect(execute(id,adapter,preferences)).rejects.toThrow('Interrupted collection page');fail=false;
  expect((await getDb().select().from(s.trackingState).where(eq(s.trackingState.mediaId,absentId)))[0].collected).toBe(true);
  await expect(execute(id,adapter,preferences,4)).rejects.toBeInstanceOf(JobYield);
  const [mid]=await getDb().select().from(s.traktImportStages).where(eq(s.traktImportStages.actionId,id));expect(mid.nextPage).toBe(-1);
  await expect(execute(id,adapter,preferences,4)).rejects.toBeInstanceOf(JobYield);
  incomplete=true;await expect(execute(id,adapter,preferences)).rejects.toThrow();incomplete=false;
  const [unchanged]=await getDb().select().from(s.traktImportStages).where(eq(s.traktImportStages.actionId,id));
  expect(unchanged).toMatchObject({phase:'fetching',nextPage:-2});
  expect((await getDb().select().from(s.trackingState).where(eq(s.trackingState.mediaId,absentId)))[0].collected).toBe(true);
  await finish(id,adapter,preferences);
  const states=await getDb().select().from(s.trackingState).where(eq(s.trackingState.userId,userId));
  expect(states.filter(state=>state.collected)).toHaveLength(250);
  expect(states.some(state=>state.mediaId===movieId)).toBe(false);
  expect(states.find(state=>state.mediaId===absentId)?.collected).toBe(false);
  expect(reads.filter(read=>read==='/sync/collection/movies:1')).toHaveLength(1);
  expect(reads.filter(read=>read==='/sync/collection/episodes:1')).toHaveLength(1);
  expect(reads.filter(read=>read==='/sync/collection/episodes:2')).toHaveLength(2);
  expect(reads.filter(read=>read==='/sync/collection/episodes:3')).toHaveLength(1);
  expect(reads.filter(read=>read==='/sync/collection/episodes:4')).toHaveLength(1);
  const events=await getDb().select().from(s.trackingEvents).where(eq(s.trackingEvents.userId,userId));
  await execute(id,adapter,preferences);expect(await getDb().select().from(s.trackingEvents).where(eq(s.trackingEvents.userId,userId))).toHaveLength(events.length);
  await getDb().update(s.outboxActions).set({state:'succeeded'}).where(eq(s.outboxActions.id,id));
},30_000);

run('grouped-to-flat migration retains committed movie evidence and resets only the episode catalogue stage',async()=>{
  const db=getSql(), importId=await action(), first=await action('catalogue.user-scan'), later=await action('catalogue.user-scan');
  const [stage]=await db`insert into trakt_import_stages(action_id,connection_id,account_generation,category,phase,next_page,cleaned_through,imported,activity)
    values(${importId},${connection.id},${connection.accountGeneration},'collection','cleaning',-6,${movieId},8,'previous fence') returning id`;
  await db`insert into trakt_import_records(stage_id,ordinal,sort_key,record,applied,observed_media_id) values
    (${stage.id},0,'',${{movie}},true,${movieId}),(${stage.id},1,'','{"type":"coast-collection-episode","seasons":[]}',false,null)`;
  for(const [id,phase] of [[first,5],[later,6]] as const){
    await db`update outbox_actions set payload=${{_checkpoint:{task:'user-catalogue',provider:'trakt',added:17,cursor:{stage:phase,page:4}}}} where id=${id}`;
  }
  const migration=await Bun.file(new URL('../drizzle/0083_trakt_sync_controls.sql',import.meta.url)).text();
  await db.begin(async tx=>{for(const statement of migration.split('--> statement-breakpoint'))await tx.unsafe(statement);});
  expect(await db`select phase,next_page,cleaned_through,imported,activity from trakt_import_stages where id=${stage.id}`).toEqual([
    {phase:'fetching',next_page:-1,cleaned_through:null,imported:8,activity:'previous fence'}
  ]);
  expect(await db`select ordinal,observed_media_id,applied from trakt_import_records where stage_id=${stage.id}`).toEqual([{ordinal:0,observed_media_id:movieId,applied:true}]);
  expect((await db`select payload from outbox_actions where id=${first}`)[0].payload._checkpoint).toMatchObject({added:17,cursor:{stage:5,page:1}});
  expect((await db`select payload from outbox_actions where id=${later}`)[0].payload._checkpoint).toMatchObject({added:17,cursor:{stage:6,page:4}});
});

run('list header and member pages survive interruption without partial replacement or false list deletion',async()=>{
  const db=getDb(),id=await action('trakt.lists-import'),preferences={...sync,lists:true};let fail=false;
  const remoteId=base+100,headers=Array.from({length:101},(_,index)=>({name:`Paged list ${index}`,ids:{trakt:remoteId+index,slug:`list-${index}`}}));
  const records=Array.from({length:1005},(_,index)=>({movie:{title:`List movie ${index}`,ids:{trakt:base+10000+index}}}));
  const [target]=await db.insert(s.lists).values({userId,name:headers[0].name,source:'trakt',sourceAccountId:connection.syncAccountId,sourceConnectionId:connection.id,externalId:String(remoteId)}).returning();
  const [absent]=await db.insert(s.lists).values({userId,name:'Absent remote list',source:'trakt',sourceAccountId:connection.syncAccountId,sourceConnectionId:connection.id,externalId:String(remoteId-1)}).returning();
  await db.insert(s.lists).values(headers.slice(1).map(remote=>({userId,name:remote.name,playlist:true,source:'trakt',sourceAccountId:connection.syncAccountId,sourceConnectionId:connection.id,externalId:String(remote.ids.trakt)})));
  await reconcileProviderList(userId,connection.id,target.id,{name:target.name,description:'',items:[absentId]},true);
  await reconcileProviderList(userId,connection.id,absent.id,{name:absent.name,description:'',items:[movieId]},true);
  const reads:string[]=[];
  const adapter=new TraktAdapter(async(path)=>{
    const url=new URL(path,'https://fixture.invalid'),page=Number(url.searchParams.get('page')??1);
    if(url.pathname==='/sync/last_activities')return{all:'stable'};
    reads.push(`${url.pathname}:${page}`);
    if(url.pathname==='/users/me/lists')return headers.slice((page-1)*100,page*100);
    if(url.pathname.includes(`/lists/${remoteId}/items/`)){
      if(page===2&&fail)throw new Error('Interrupted list member page');
      return records.slice((page-1)*100,page*100);
    }
    throw new Error(`Unexpected endpoint ${path}`);
  },'client');
  for(let page=0;page<3;page++)await expect(execute(id,adapter,preferences,4)).rejects.toBeInstanceOf(JobYield);
  fail=true;await expect(execute(id,adapter,preferences)).rejects.toThrow('Interrupted list member page');fail=false;
  expect((await db.select().from(s.listItems).where(eq(s.listItems.listId,target.id))).map(row=>row.mediaId)).toEqual([absentId]);
  expect((await db.select().from(s.syncListValues).where(eq(s.syncListValues.listId,absent.id)))[0].remote.deleted).toBeUndefined();
  const result = await finish(id,adapter,preferences);
  expect(result).toMatchObject({listsAdded:0,membershipsAdded:1005,imported:1006});
  const members=await db.select({externalId:s.externalIds.externalId}).from(s.listItems).innerJoin(s.externalIds,and(eq(s.externalIds.mediaId,s.listItems.mediaId),eq(s.externalIds.provider,'trakt'))).where(eq(s.listItems.listId,target.id)).orderBy(asc(s.listItems.position));
  expect(members.map(member=>member.externalId)).toEqual(records.map(record=>String(record.movie.ids.trakt)));
  expect((await db.select().from(s.syncListValues).where(eq(s.syncListValues.listId,absent.id)))[0].remote.deleted).toBe(true);
  expect(reads.filter(read=>read==='/users/me/lists:1')).toHaveLength(1);expect(reads.filter(read=>read==='/users/me/lists:2')).toHaveLength(1);
  expect(reads.filter(read=>read.includes(`/lists/${remoteId}/items/`)&&read.endsWith(':1'))).toHaveLength(1);
  const before=reads.length;await execute(id,adapter,preferences);expect(reads.length).toBe(before);
  await db.update(s.outboxActions).set({state:'succeeded'}).where(eq(s.outboxActions.id,id));
  expect(await db.select().from(s.traktImportStages).where(eq(s.traktImportStages.actionId,id))).toHaveLength(0);
},30_000);

run('a local edit to a newly imported list between member pages remains on the conflict path',async()=>{
  const db=getDb(),id=await action('trakt.lists-import'),preferences={...sync,lists:true},remoteId=base+999;
  const records=Array.from({length:205},(_,index)=>({movie:{title:`List movie ${index}`,ids:{trakt:base+10000+index}}}));
  const adapter=new TraktAdapter(async(path)=>{
    const url=new URL(path,'https://fixture.invalid'),page=Number(url.searchParams.get('page')??1);
    if(url.pathname==='/sync/last_activities')return{all:'changed-list-stable'};
    if(url.pathname==='/users/me/lists')return page>1?[]:[{name:'Newly imported fixture',ids:{trakt:remoteId,slug:'fixture'}}];
    if(url.pathname.includes(`/lists/${remoteId}/items/`))return records.slice((page-1)*100,page*100);
    throw new Error(`Unexpected endpoint ${path}`);
  },'client');
  await expect(execute(id,adapter,preferences,4)).rejects.toBeInstanceOf(JobYield);
  await expect(execute(id,adapter,preferences,4)).rejects.toBeInstanceOf(JobYield);
  // The header census now includes the terminal empty page before members.
  await expect(execute(id,adapter,preferences,4)).rejects.toBeInstanceOf(JobYield);
  const [target]=await db.select().from(s.lists).where(and(eq(s.lists.sourceConnectionId,connection.id),eq(s.lists.externalId,String(remoteId))));
  await db.insert(s.listItems).values({listId:target.id,mediaId:absentId,position:0});
  await finish(id,adapter,preferences);
  const local=await db.select().from(s.listItems).where(eq(s.listItems.listId,target.id));
  expect(local).toHaveLength(1);expect(local.some(item=>item.mediaId===absentId)).toBe(true);
  expect((await db.select().from(s.syncListValues).where(eq(s.syncListValues.listId,target.id)))[0].conflict).toBe(true);
  await db.update(s.outboxActions).set({state:'succeeded'}).where(eq(s.outboxActions.id,id));
},30_000);

run('Trakt lists continue after a missing season and clear its admin flag after a verified match', async () => {
  const db = getDb();
  const id = await action('trakt.lists-import');
  const listId = base + 700;
  const missing = { title: 'Unavailable series', ids: { trakt: base + 701, tmdb: base + 702 } };
  const season = { number: 1, ids: { trakt: base + 703 } };
  const [target] = await db.insert(s.lists).values({ userId, name: 'Partial list fixture', source: 'trakt',
    sourceAccountId: connection.syncAccountId, sourceConnectionId: connection.id, externalId: String(listId) }).returning();
  await reconcileProviderList(userId, connection.id, target.id, { name: target.name, description: '', items: [absentId] }, true);
  const members = async () => (await db.select().from(s.listItems).where(eq(s.listItems.listId, target.id))
    .orderBy(asc(s.listItems.position))).map(row => row.mediaId);
  const flags = () => db.select().from(s.traktCatalogueIssues).where(and(eq(s.traktCatalogueIssues.instanceId, instanceId),
    eq(s.traktCatalogueIssues.externalId, String(season.ids.trakt))));
  const adapter = new TraktAdapter(async path => {
    const url = new URL(path, 'https://fixture.invalid');
    if (url.pathname === '/sync/last_activities') return { all: 'partial-list-fixture' };
    if (url.searchParams.get('page') === '2') return [];
    if (url.pathname === '/users/me/lists') return [{ name: target.name, ids: { trakt: listId, slug: 'partial-fixture' } }];
    if (url.pathname.includes(`/lists/${listId}/items/`)) return [{ show: missing, season }, { movie }];
    throw new Error(`Unexpected fixture Trakt path: ${path}`);
  }, 'client');
  let status = 503;
  const tmdb = spyOn(tmdbConnection, 'getTmdb').mockResolvedValue(new TmdbAdapter(async path => {
    expect(path).toStartWith(`/3/tv/${missing.ids.tmdb}?`);
    throw new ProviderHttpError(status);
  }));
  const preferences = { ...sync, lists: true };
  try {
    await expect(finish(id, adapter, preferences)).rejects.toMatchObject({ status: 503 });
    expect(await flags()).toEqual([]);
    expect(await members()).toEqual([absentId]);

    status = 404;
    expect(await finish(id, adapter, preferences)).toMatchObject({ unmatched: 1 });
    expect(await members()).toEqual([absentId, movieId]);
    expect(await flags()).toEqual([expect.objectContaining({ kind: 'season', showTitle: missing.title,
      seasonNumber: 1, reason: 'missing-tmdb-item', providerIds: { 'Show tmdb': String(missing.ids.tmdb) } })]);
    await db.update(s.outboxActions).set({ state: 'succeeded' }).where(eq(s.outboxActions.id, id));

    const retry = await action('trakt.lists-import');
    expect(await finish(retry, adapter, preferences)).toMatchObject({ unmatched: 1 });
    expect(await flags()).toHaveLength(1);
    await db.update(s.outboxActions).set({ state: 'succeeded' }).where(eq(s.outboxActions.id, retry));

    const matchedShow = await ingestMetadata({ provider: 'tmdb', externalId: String(missing.ids.tmdb), kind: 'show', title: missing.title });
    const matchedSeason = await ingestMetadata({ provider: 'tmdb', externalId: `${missing.ids.tmdb}:season:1`, kind: 'season',
      title: 'Season 1', seasonNumber: 1, externalIds: { trakt: String(season.ids.trakt) } }, { showId: matchedShow.id });
    const corrected = await action('trakt.lists-import');
    expect(await finish(corrected, adapter, preferences)).toMatchObject({ unmatched: 0 });
    expect(await flags()).toEqual([]);
    expect(await members()).toEqual([matchedSeason.id, movieId]);
    await db.update(s.outboxActions).set({ state: 'succeeded' }).where(eq(s.outboxActions.id, corrected));
  } finally {
    tmdb.mockRestore();
  }
});

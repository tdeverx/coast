import { expect, spyOn, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import { getTracking, track } from '../src/lib/core/tracking/service.server';
import { importJellyfinPlayback } from '../src/lib/sync/jellyfin-playback.server';
import { importTraktFromAdapter } from '../src/lib/sync/trakt-import.server';
import { executeTraktExport } from '../src/lib/sync/trakt-export.server';
import { executeHistoryRemoval } from '../src/lib/sync/history-removal.server';
import { trackWithExports } from '../src/lib/sync/changes.server';
import { defaultSyncPreferences } from '../src/lib/providers/contracts';
import { initialTraktSync } from '../src/lib/providers/trakt/access';
import { enqueueExistingTraktShowTracking } from '../src/lib/providers/trakt/access.server';
import { TraktAdapter } from '../src/lib/providers/trakt/adapter.server';
import * as traktConnection from '../src/lib/providers/trakt/connection.server';
import * as jellyfinConnection from '../src/lib/providers/jellyfin/connection.server';
import { JellyfinAdapter } from '../src/lib/providers/jellyfin/adapter.server';
import { jobExecution, JobYield } from '../src/lib/server/queue/execution';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const preferences = { ...defaultSyncPreferences, history: true };
const date = (day: number, seconds = 0) => new Date(Date.UTC(2025, 0, day, 0, 0, seconds)).toISOString();

async function fixture() {
  const db = getDb();
  const key = crypto.randomUUID();
  const [user] = await db.insert(s.users).values({ username: key }).returning();
  const [traktSource, jellyfinSource] = await db.insert(s.providerInstances).values([
    { provider:'trakt', name:'Trakt', baseUrl:'https://trakt.fixture.invalid' },
    { provider:'jellyfin', name:'Jellyfin', baseUrl:'https://jellyfin.fixture.invalid' },
  ]).returning();
  const sync = initialTraktSync();
  sync.export.history = true;
  const [trakt, jellyfin] = await db.insert(s.providerConnections).values([
    { userId:user.id, instanceId:traktSource.id, externalUserId:key, settings:{traktSync:sync} },
    { userId:user.id, instanceId:jellyfinSource.id, externalUserId:key, settings:{syncWatchRemovals:true} },
  ]).returning();
  const movie = await ingestMetadata({ provider:'trakt', externalId:'77', kind:'movie', title:'Movie' });
  const show = await ingestMetadata({ provider:'tmdb', externalId:'100', kind:'show', title:'Show' });
  const episode = await ingestMetadata({ provider:'trakt', externalId:'78', kind:'episode',
    title:'Episode', seasonNumber:1, episodeNumber:1 }, {showId:show.id});
  const [providerItem] = await db.insert(s.providerItems).values({ instanceId:jellyfinSource.id, mediaId:movie.id,
    externalId:key, kind:'movie' }).returning();
  await db.insert(s.availability).values({ userId:user.id, connectionId:jellyfin.id, mediaId:movie.id, providerItemId:providerItem.id });
  const observeJellyfin = (played: boolean, lastPlayedAt?: string) => importJellyfinPlayback(user.id,jellyfin.id,movie.id,{
    kind:'movie', sources:[], metadata:{}, userData:{played,lastPlayedAt,playCount:played?1:0,positionSeconds:0},
  },jellyfin.accountGeneration);
  return {db,user,trakt,jellyfin,traktSource,jellyfinSource,movie,episode,observeJellyfin};
}

async function finish(id: string, purpose: 'manual'|'scheduled', runJob: () => Promise<unknown>) {
  for (let chunk = 0; chunk < 30; chunk++) {
    try { return await jobExecution.run({id,attempts:1,started:performance.now(),purpose,checkpoints:0},runJob); }
    catch (error) { if (!(error instanceof JobYield)) throw error; }
  }
  throw new Error('Fixture job did not complete');
}

run('a nearby Trakt play links the Jellyfin watch, and exact removal preserves the rewatch', async () => {
  const {db,user,trakt,jellyfin,traktSource,jellyfinSource,movie,observeJellyfin} = await fixture();
  await observeJellyfin(true,date(1));
  let activity = date(3);
  let historyReads = 0;
  const records = [
    { id:101, action:'watch', watched_at:date(1,2*3600+15*60), movie:{title:'Movie',ids:{trakt:77}} },
    { id:102, watched_at:date(2), movie:{title:'Movie',ids:{trakt:77}} },
  ];
  const adapter = new TraktAdapter(async path => {
    if (path === '/sync/last_activities') return {
      all: activity, movies: { watched_at: activity }, episodes: { watched_at: activity },
    };
    const url = new URL(path, 'https://trakt.fixture.invalid');
    if (url.pathname === '/sync/history') {
      historyReads++;
      return url.searchParams.get('page') === '1' ? records : [];
    }
    throw new Error(`Unexpected Trakt call ${path}`);
  },'fixture');
  const importHistory = async () => {
    const [job] = await db.insert(s.outboxActions).values({userId:user.id,connectionId:trakt.id,
      accountGeneration:trakt.accountGeneration,kind:'trakt.import',state:'running',attempts:1,payload:{}}).returning();
    await finish(job.id,'scheduled',()=>importTraktFromAdapter(user.id,trakt.id,{adapter,sync:preferences}));
    await db.update(s.outboxActions).set({state:'succeeded'}).where(eq(s.outboxActions.id,job.id));
  };
  const links = () => db.select().from(s.watchProviderLinks).where(eq(s.watchProviderLinks.mediaId,movie.id));

  await importHistory();
  let receipts = await links();
  const first = receipts.find(link=>link.reference === '101')!;
  expect(first.watchId).toBeTruthy();
  expect(first.traktObservation).toBeNull();
  const exact = receipts.find(link=>link.reference === '102')!;
  expect(exact.traktObservation).toEqual({eventHash:expect.stringMatching(/^[a-f0-9]{64}$/),
    kind:'movie',ids:{trakt:77},checkedAt:expect.any(String)});
  expect(receipts.find(link=>link.accountId===jellyfin.syncAccountId)?.watchId).toBe(first.watchId);
  expect((await getTracking(user.id,movie.id)).playCount).toBe(2);
  await importHistory();
  expect(historyReads).toBe(2);

  activity = date(4);
  const [removed] = records.splice(0,1);
  await importHistory();
  receipts = await links();
  expect(receipts.find(link=>link.reference === '101')?.watchId).toBeNull();
  expect(receipts.find(link=>link.reference === '102')?.watchId).toBeTruthy();
  expect(await getTracking(user.id,movie.id)).toMatchObject({ watched:true, playCount:1 });
  const [correction] = await db.select().from(s.outboxActions).where(and(eq(s.outboxActions.connectionId,jellyfin.id),
    eq(s.outboxActions.kind,'history.remove')));
  expect(correction.payload).toMatchObject({ automatic:true, accountId:jellyfin.syncAccountId,
    after:{ watched:false, playCount:0 }, expectedCoast:{ watched:true, playCount:1 } });

  let remoteDate = date(3);
  const corrections: unknown[] = [];
  const jellyfinMock = spyOn(jellyfinConnection,'getJellyfin').mockResolvedValue({instance:jellyfinSource,connection:jellyfin,
    adapter:new JellyfinAdapter(async (path,init)=>{
      if(path==='/System/Info/Public')return {Id:'fixture-jellyfin',ServerName:'Fixture',ProductName:'Jellyfin Server',Version:'12.1.0'};
      if(path.startsWith('/Users/'))return { Id:user.username,Type:'Movie',Name:'Movie',
        UserData:{Played:true,PlayCount:1,LastPlayedDate:remoteDate,PlaybackPositionTicks:0} };
      if(path.startsWith('/UserItems/') && init?.method==='POST') {
        corrections.push(JSON.parse(String(init.body)));
        return {};
      }
      throw new Error(`Unexpected Jellyfin call ${path}`);
    },user.id,'fixture') });
  try {
    await expect(executeHistoryRemoval(user.id,jellyfin.id,correction.payload)).rejects.toThrow('different viewing history');
    expect(corrections).toHaveLength(0);
    remoteDate = date(1);
    await executeHistoryRemoval(user.id,jellyfin.id,correction.payload);
    expect(corrections).toEqual([{Played:false,PlayCount:0,PlaybackPositionTicks:0,LastPlayedDate:null}]);
  } finally { jellyfinMock.mockRestore(); }

  await db.update(s.providerConnections).set({settings:{syncWatchRemovals:false}}).where(eq(s.providerConnections.id,jellyfin.id));
  const denied = spyOn(jellyfinConnection,'getJellyfin').mockResolvedValue({ instance:jellyfinSource,
    connection:{...jellyfin,settings:{syncWatchRemovals:false}},
    adapter:new JellyfinAdapter(async()=>{throw new Error('A revoked removal must avoid provider requests');},user.id,'fixture') });
  try { await executeHistoryRemoval(user.id,jellyfin.id,correction.payload); }
  finally { denied.mockRestore(); }

  activity = date(5);
  records.unshift(removed);
  await importHistory();
  expect((await getTracking(user.id,movie.id)).playCount).toBe(1);

  await trackWithExports(user.id,{mediaId:movie.id,action:'unwatch',acknowledged:true});
  expect(await getTracking(user.id,movie.id)).toMatchObject({ watched:false, playCount:1 });
  expect(await db.select().from(s.outboxActions).where(and(eq(s.outboxActions.connectionId,trakt.id),eq(s.outboxActions.kind,'history.remove')))).toHaveLength(0);

  await track(user.id,{mediaId:movie.id,action:'watch',occurredAt:date(3),acknowledged:true});
  await db.update(s.users).set({settings:{clearPlaysOnUnwatch:true}}).where(eq(s.users.id,user.id));
  await trackWithExports(user.id,{mediaId:movie.id,action:'unwatch',acknowledged:true});
  expect(await getTracking(user.id,movie.id)).toMatchObject({ watched:false, playCount:0 });
  const [queued] = await db.select().from(s.outboxActions).where(and(eq(s.outboxActions.connectionId,trakt.id),eq(s.outboxActions.kind,'history.remove')));
  expect(queued.payload).toMatchObject({automatic:true,clearTitle:true,events:[{sourceEventId:`${trakt.id}:history:102`}]});
  const removals: unknown[] = [];
  const traktMock = spyOn(traktConnection,'getTrakt').mockResolvedValue({instance:traktSource,connection:trakt,sync:preferences,
    adapter:new TraktAdapter(async(path,init)=>{
      expect(path).toBe('/sync/history/remove');
      expect(init?.method).toBe('POST');
      removals.push(JSON.parse(String(init?.body)));
      return {deleted:{movies:1},not_found:{}};
    },'fixture')});
  try { await executeHistoryRemoval(user.id,trakt.id,queued.payload); }
  finally { traktMock.mockRestore(); }
  expect(removals).toEqual([{ ids:[102] }]);
});

run('check-ins before playback link in reverse order and ambiguous rewatches stay separate', async () => {
  const {db,user,trakt,jellyfin,movie,episode,observeJellyfin} = await fixture();
  await track(user.id,{mediaId:episode.id,action:'watch',occurredAt:date(7),acknowledged:true});
  await track(user.id,{mediaId:episode.id,action:'watch',occurredAt:date(7,30*60),rewatch:true,acknowledged:true});
  const adapter = new TraktAdapter(async path=>{
    const url = new URL(path, 'https://trakt.fixture.invalid');
    if (url.pathname === '/sync/history') return url.searchParams.get('page') === '1' ? [
      { id:610, action:'checkin', watched_at:date(6,-4*60), movie:{title:'Movie',ids:{trakt:77}} },
      { id:611, action:'watch', watched_at:date(7,3600), show:{title:'Show',ids:{trakt:79,tmdb:100}},
        episode:{title:'Episode',season:1,number:1,ids:{trakt:78}} },
    ] : [];
    throw new Error(`Unexpected Trakt call ${path}`);
  },'fixture');
  await importTraktFromAdapter(user.id,trakt.id,{adapter,sync:preferences});
  await observeJellyfin(true,date(6,2*3600));
  const links=await db.select().from(s.watchProviderLinks).where(eq(s.watchProviderLinks.mediaId,movie.id));
  expect(links.find(link=>link.accountId===jellyfin.syncAccountId)?.watchId).toBe(links.find(link=>link.reference==='610')?.watchId);
  expect((await getTracking(user.id,movie.id)).playCount).toBe(1);
  expect((await getTracking(user.id,episode.id)).playCount).toBe(3);
});

run('an in-flight Trakt history scan cannot remove a newly linked play', async () => {
  const {db,user,trakt,movie} = await fixture();
  const { eventId } = await track(user.id,{mediaId:movie.id,action:'watch',occurredAt:date(4),acknowledged:true});
  const [job] = await db.insert(s.outboxActions).values({userId:user.id,connectionId:trakt.id,
    accountGeneration:trakt.accountGeneration,kind:'trakt.import',state:'running',attempts:1,payload:{}}).returning();
  const adapter = new TraktAdapter(async path => {
    if (path === '/sync/last_activities') return { all:'unchanged' };
    if (path.startsWith('/sync/history?')) {
      await db.insert(s.watchProviderLinks).values({accountId:trakt.syncAccountId!,mediaId:movie.id,reference:'710',watchId:eventId});
      return [];
    }
    throw new Error(`Unexpected Trakt call ${path}`);
  },'fixture');
  await finish(job.id,'scheduled',()=>importTraktFromAdapter(user.id,trakt.id,{adapter,sync:preferences}));
  const [receipt] = await db.select().from(s.watchProviderLinks).where(eq(s.watchProviderLinks.accountId,trakt.syncAccountId!));
  expect(receipt.watchId).toBeTruthy();
  expect((await getTracking(user.id,movie.id)).playCount).toBe(1);
});

run('removing the last Trakt play refreshes its baseline and the next Coast watch exports', async () => {
  const {db,user,trakt,traktSource,movie} = await fixture();
  const title = {title:'Movie',ids:{trakt:77}};
  let history = [{id:800,watched_at:date(4),movie:title}];
  let activity = 'old play';
  let exports = 0;
  const adapter = new TraktAdapter(async (path,init)=>{
    if (path === '/sync/last_activities') return {all:activity};
    if (path.startsWith('/search/trakt/')) return [{movie:title}];
    if (path.startsWith('/sync/history?'))
      return new URL(path, 'https://trakt.fixture.invalid').searchParams.get('page') === '1' ? history : [];
    if (path.startsWith('/sync/history/movies/77?')) return path.includes('page=2') ? [] : history;
    if (path === '/sync/history' && init?.method === 'POST') {
      const {movies:[play]} = JSON.parse(String(init.body));
      history = [{id:801,watched_at:play.watched_at,movie:title}];
      exports++;
      return {added:{movies:1},not_found:{}};
    }
    throw new Error(`Unexpected Trakt call ${path}`);
  },'fixture');
  const importHistory = async () => {
    const [job] = await db.insert(s.outboxActions).values({userId:user.id,connectionId:trakt.id,
      accountGeneration:trakt.accountGeneration,kind:'trakt.import',state:'running',attempts:1,payload:{}}).returning();
    await finish(job.id,'scheduled',()=>importTraktFromAdapter(user.id,trakt.id,{adapter,sync:preferences}));
    await db.update(s.outboxActions).set({state:'succeeded'}).where(eq(s.outboxActions.id,job.id));
  };
  await importHistory();
  expect(await getTracking(user.id,movie.id)).toMatchObject({watched:true,playCount:1});
  history = [];
  activity = 'play removed';
  await importHistory();
  expect(await getTracking(user.id,movie.id)).toMatchObject({watched:false,playCount:0});
  const [baseline] = await db.select().from(s.syncValues).where(and(eq(s.syncValues.connectionId,trakt.id),
    eq(s.syncValues.mediaId,movie.id),eq(s.syncValues.category,'history')));
  expect(baseline).toMatchObject({remote:{value:false},agreed:{value:false},conflict:false});

  const {eventId} = await trackWithExports(user.id,{mediaId:movie.id,action:'watch',occurredAt:date(5),acknowledged:true});
  const mock = spyOn(traktConnection,'getTrakt').mockResolvedValue({adapter,connection:trakt,instance:traktSource,sync:preferences});
  try { await executeTraktExport(user.id,trakt.id,{category:'history',mediaId:movie.id,eventId}); }
  finally { mock.mockRestore(); }
  expect(exports).toBe(1);
  expect(await getTracking(user.id,movie.id)).toMatchObject({watched:true,playCount:1});
  const [receipt] = await db.select().from(s.watchProviderLinks).where(and(eq(s.watchProviderLinks.accountId,trakt.syncAccountId!),
    eq(s.watchProviderLinks.reference,'801')));
  expect(receipt.watchId).toBe(eventId);
});

run('enabling Trakt history export backfills dated movie and episode plays once', async () => {
  const {db,user,trakt,traktSource,movie,episode} = await fixture();
  await track(user.id,{mediaId:movie.id,action:'watch',occurredAt:date(4),acknowledged:true});
  await track(user.id,{mediaId:episode.id,action:'watch',occurredAt:date(5),acknowledged:true});
  await track(user.id,{mediaId:movie.id,action:'watch',source:'jellyfin',occurredAtKnown:false,rewatch:true});
  await db.transaction(tx=>enqueueExistingTraktShowTracking(tx,trakt));
  const [job] = await db.select().from(s.outboxActions).where(eq(s.outboxActions.compactionKey,'trakt-history-backfill'));
  expect(job.payload).toMatchObject({category:'history',backfill:true});
  const remote = new Map<string, {id:number; watched_at:string}>();
  const adapter = new TraktAdapter(async (path,init) => {
    const url = new URL(path,'https://trakt.fixture.invalid');
    const type = url.pathname.endsWith('/77') ? 'movie' : 'episode';
    const identity = { title:type, ids:{trakt:type==='movie'?77:78}, ...(type==='episode'?{season:1,number:1}:{}) };
    if(url.pathname.startsWith('/search/trakt/'))return [{[type]:identity}];
    if(url.pathname.startsWith('/sync/history/'))return url.searchParams.get('page')!=='2' && remote.has(type)?[{...remote.get(type),[type]:identity}]:[];
    if(url.pathname==='/sync/history' && init?.method==='POST') {
      const payload=JSON.parse(String(init.body));
      const mediaType = payload.movies ? 'movie' : 'episode';
      expect(remote.has(mediaType)).toBe(false);
      remote.set(mediaType,{id:remote.size+500,watched_at:(payload.movies ?? payload.episodes)[0].watched_at});
      return {added:{[`${mediaType}s`]:1},not_found:{}};
    }
    throw new Error(`Unexpected Trakt call ${path}`);
  },'fixture');
  const traktMock = spyOn(traktConnection,'getTrakt').mockResolvedValue({adapter,connection:trakt,instance:traktSource,sync:preferences});
  try {
    await executeTraktExport(user.id,trakt.id,job.payload);
    await executeTraktExport(user.id,trakt.id,job.payload);
    expect(remote.get('movie')?.watched_at).toBe(date(4));
    expect(remote.get('episode')?.watched_at).toBe(date(5));
    expect(await db.select().from(s.watchProviderLinks).where(eq(s.watchProviderLinks.accountId,trakt.syncAccountId!))).toHaveLength(2);
  } finally { traktMock.mockRestore(); }
});

run('a switched destination backfills only verified source plays and checks a lost reply without another write', async () => {
  const {db,user,trakt,traktSource,movie,episode} = await fixture();
  const [source] = await db.insert(s.syncAccounts).values({userId:user.id,instanceId:traktSource.id,
    provider:'trakt',serverIdentity:traktSource.id,externalUserId:crypto.randomUUID()}).returning();
  const occurredAt = date(6,37);
  const play = await track(user.id,{mediaId:movie.id,action:'watch',source:'trakt',
    sourceEventId:`${trakt.id}:history:881:${occurredAt}`,occurredAt});
  await db.insert(s.watchProviderLinks).values({accountId:source.id,mediaId:movie.id,watchId:play.eventId,reference:'881'});
  await track(user.id,{mediaId:episode.id,action:'watch',occurredAt:date(7),acknowledged:true});
  await track(user.id,{mediaId:movie.id,action:'watch',source:'jellyfin',rewatch:true,occurredAt:date(8)});
  await db.transaction(tx=>enqueueExistingTraktShowTracking(tx,trakt));
  const [job] = await db.update(s.outboxActions).set({state:'running',attempts:1}).where(and(
    eq(s.outboxActions.connectionId,trakt.id),eq(s.outboxActions.compactionKey,'trakt-history-backfill'))).returning();
  expect(job.payload).toMatchObject({sourceAccountId:source.id,destinationAccountId:trakt.syncAccountId});
  const title={title:'Movie',ids:{trakt:77}};
  let writes=0, visible=false;
  const adapter=new TraktAdapter(async(path,init)=>{
    const url=new URL(path,'https://fixture.invalid');
    if(url.pathname==='/search/trakt/77') return [{movie:title}];
    if(url.pathname==='/sync/history/movies/77')return visible && url.searchParams.get('page')==='1'
      ? [{movie:title,id:882,watched_at:date(6)}] : [];
    if(path==='/sync/history' && init?.method==='POST'){
      writes++;
      expect(JSON.parse(String(init.body)).movies[0].watched_at).toBe(occurredAt);
      throw new Error('Lost reply');
    }
    throw new Error('Unexpected request');
  },'fixture');
  const mock=spyOn(traktConnection,'getTrakt').mockResolvedValue({adapter,connection:trakt,instance:traktSource,sync:preferences});
  const runJob = () => jobExecution.run({id:job.id,attempts:1,purpose:'scheduled',started:performance.now(),checkpoints:0},
    ()=>executeTraktExport(user.id,trakt.id,job.payload));
  const checkpoint = async () => (await db.select().from(s.outboxActions).where(eq(s.outboxActions.id,job.id)))[0].payload._checkpoint;
  try {
    await expect(runJob()).rejects.toThrow('Lost reply');
    await expect(runJob()).rejects.toThrow('Waiting for a confirmed');
    expect(await checkpoint()).toBeUndefined();
    visible=true;
    await runJob();
    expect(await checkpoint()).toMatchObject({after:play.eventId,source:source.id,destination:trakt.syncAccountId});
    await runJob();
    expect(writes).toBe(1);
    expect(await db.select().from(s.watchProviderLinks).where(eq(s.watchProviderLinks.accountId,trakt.syncAccountId!)))
      .toEqual([expect.objectContaining({watchId:play.eventId,reference:'882'})]);
    await db.insert(s.syncAccounts).values({userId:user.id,instanceId:traktSource.id,provider:'trakt',
      serverIdentity:traktSource.id,externalUserId:crypto.randomUUID()});
    await expect(runJob()).rejects.toThrow('single verified source');
  } finally { mock.mockRestore(); }
});

run('unresolved titles and ambiguous minute or exact matches cannot advance backfill',async()=>{
  const {db,user,trakt,traktSource,movie}=await fixture();
  const occurredAt=date(9,37);
  await track(user.id,{mediaId:movie.id,action:'watch',occurredAt,acknowledged:true});
  await db.transaction(tx=>enqueueExistingTraktShowTracking(tx,trakt));
  const [job]=await db.update(s.outboxActions).set({state:'running',attempts:1}).where(and(
    eq(s.outboxActions.connectionId,trakt.id),eq(s.outboxActions.compactionKey,'trakt-history-backfill'))).returning();
  const title={title:'Movie',ids:{trakt:77}};
  let resolved=false, rounded=false;
  const adapter=new TraktAdapter(async(path,init)=>{
    if(init?.method==='POST')throw new Error('Unexpected write');
    if(path.startsWith('/search/trakt/77')) return resolved?[{movie:title}]:[];
    if(path.startsWith('/sync/history/movies/77?'))return path.includes('page=2')?[]:rounded
      ? [{id:912,watched_at:date(9),movie:title}] : [912,913].map(id=>({id,watched_at:occurredAt,movie:title}));
    throw new Error('Unexpected request');
  },'fixture');
  const mock=spyOn(traktConnection,'getTrakt').mockResolvedValue({adapter,connection:trakt,instance:traktSource,sync:preferences});
  const runJob=()=>jobExecution.run({id:job.id,attempts:1,purpose:'scheduled',started:performance.now(),checkpoints:0},
    ()=>executeTraktExport(user.id,trakt.id,job.payload));
  try {
    await expect(runJob()).rejects.toThrow('could not identify');
    resolved=true;
    await expect(runJob()).rejects.toThrow('ambiguous');
    rounded=true;
    await expect(runJob()).rejects.toThrow('ambiguous');
    expect((await db.select().from(s.outboxActions).where(eq(s.outboxActions.id,job.id)))[0].payload._checkpoint).toBeUndefined();
    expect(await db.select().from(s.watchProviderLinks).where(eq(s.watchProviderLinks.accountId,trakt.syncAccountId!))).toHaveLength(0);
  }finally{mock.mockRestore();}
});

async function transferFixture(count: number, sameMinute = false, approved=false) {
  const f = await fixture();
  const {db,user,trakt,traktSource,movie,episode} = f;
  const [source] = await db.insert(s.syncAccounts).values({userId:user.id,instanceId:traktSource.id,
    provider:'trakt',serverIdentity:traktSource.id,externalUserId:crypto.randomUUID()}).returning();
  const events = await db.insert(s.trackingEvents).values(Array.from({length:count},(_,index)=>{
    const occurredAt = new Date(Date.UTC(2025,2,3,6,sameMinute && index===8 ? 0 : index,sameMinute && index===8 ? 45 : 35,123));
    return {userId:user.id,mediaId:index%2?episode.id:movie.id,action:'watch' as const,source:'trakt',
      sourceEventId:`${trakt.id}:history:${index+1000}:${occurredAt.toISOString()}`,occurredAt};
  })).returning();
  await db.insert(s.watchProviderLinks).values(events.map((event,index)=>({
    accountId:source.id,mediaId:event.mediaId,watchId:event.id,reference:String(index+1000),
    traktObservation:{eventHash:createHash('sha256').update([event.id,event.mediaId,event.sourceEventId,event.occurredAt.toISOString()].join(':')).digest('hex'),
      kind:event.mediaId===movie.id?'movie' as const:'episode' as const, ids:{trakt:event.mediaId===movie.id?77:78},
      checkedAt:new Date().toISOString()},
  })));
  let previewId:string|undefined;
  if(approved){
    const {previewHistory,approveHistory}=await import('../src/lib/sync/history-preview.server');
    const preview=await previewHistory(user.id,trakt.id,trakt.accountGeneration);
    previewId=preview.id;
    await db.transaction(tx=>approveHistory(tx,trakt,'trakt',preview.id));
  }
  await db.transaction(tx=>enqueueExistingTraktShowTracking(tx,trakt,undefined,previewId));
  const [job]=await db.update(s.outboxActions).set({state:'running',attempts:1}).where(and(
    eq(s.outboxActions.connectionId,trakt.id),eq(s.outboxActions.compactionKey,'trakt-history-backfill'))).returning();
  const row = (kind:'movie'|'episode', watched_at:string, id:number) => ({
    id, watched_at, action:'watch', [kind]: kind==='movie' ? {title:'Movie',ids:{trakt:77}} : {season:1,number:1,ids:{trakt:78}},
  });
  const state = {lost:false,visible:true,omit:'',beforeWrite:undefined as (()=>Promise<void>)|undefined};
  const remote: ReturnType<typeof row>[] = [], writes:number[] = [];
  const paths: string[] = [];
  const adapter = new TraktAdapter(async(path,init)=>{
    const url = new URL(path,'https://trakt.fixture.invalid');
    paths.push(url.pathname);
    if (url.pathname==='/users/settings')return {user:{username:'QA',ids:{uuid:trakt.externalUserId}}};
    if (url.pathname==='/sync/last_activities') return {all:date(3)};
    if (path==='/sync/history' && init?.method==='POST') {
      const payload=JSON.parse(String(init.body));
      writes.push((payload.movies?.length ?? 0)+(payload.episodes?.length ?? 0));
      for (const kind of ['movie','episode'] as const) {
        for (const entry of payload[kind+'s']??[]) {
          expect(entry.ids).toEqual({trakt:kind==='movie'?77:78});
          if (entry.watched_at!==state.omit) remote.push(row(kind,entry.watched_at,remote.length+2000));
        }
      }
      if(state.lost)throw new Error('Lost history batch reply');
      return {added:{movies:payload.movies?.length??0,episodes:payload.episodes?.length??0},not_found:{}};
    }
    if (url.pathname==='/search/trakt/77') return [row('movie',date(3),101)];
    if (url.pathname==='/search/trakt/78') return [row('episode',date(3),102)];
    const individual = url.pathname==='/sync/history/movies/77' ? 'movie'
      : url.pathname==='/sync/history/episodes/78' ? 'episode' : null;
    if (url.pathname==='/sync/history' || individual) {
      const start=url.searchParams.has('start_at')?Date.parse(url.searchParams.get('start_at')!):-Infinity;
      const end=url.searchParams.has('end_at')?Date.parse(url.searchParams.get('end_at')!):Infinity;
      const page=Number(url.searchParams.get('page'));
      if (state.beforeWrite) await state.beforeWrite();
      // Simulate a server returning short pages despite the requested limit.
      return state.visible ? remote.filter(play=>(!individual || individual in play)
        && Date.parse(play.watched_at)>=start && Date.parse(play.watched_at)<=end)
        .slice((page-1)*37,page*37) : [];
    }
    throw new Error(`Unexpected history transfer call ${path}`);
  },'fixture');
  const mock = spyOn(traktConnection,'getTrakt').mockResolvedValue({adapter,connection:trakt,instance:traktSource,sync:preferences});
  const execute = () => finish(job.id,'scheduled',()=>executeTraktExport(user.id,trakt.id,job.payload));
  const receipts = () => db.select().from(s.watchProviderLinks).where(eq(s.watchProviderLinks.accountId,trakt.syncAccountId!));
  const intents = () => db.select().from(s.syncCheckpoints).where(eq(s.syncCheckpoints.connectionId,trakt.id));
  const changeProof = async (index:number, patch: Partial<s.TraktWatchObservation> | null) => {
    const match = and(eq(s.watchProviderLinks.accountId,source.id),eq(s.watchProviderLinks.watchId,events[index].id));
    const [link] = await db.select().from(s.watchProviderLinks).where(match);
    await db.update(s.watchProviderLinks).set({traktObservation:patch ? {...link.traktObservation!,...patch} : null}).where(match);
  };
  return {...f,events,remote,writes,paths,state,execute,receipts,intents,row,changeProof,restore:()=>mock.mockRestore()};
}

run('stale and unproven history identities require live individual resolution outside the proven batch',async()=>{
  const f = await transferFixture(8);
  try {
    await f.changeProof(0,{checkedAt:new Date(Date.now()-25*3600_000).toISOString()});
    await f.changeProof(1,null);
    await f.execute();
    expect(f.writes).toEqual([6,1,1]);
    expect(f.paths.filter(p=>p.startsWith('/search/'))).toEqual(['/search/trakt/77','/search/trakt/78']);
    expect(await f.receipts()).toHaveLength(8);
  } finally { f.restore(); }
});

run('contradictory source and live catalogue identities block history delivery',async()=>{
  const f = await transferFixture(7);
  try {
    await f.changeProof(1,{ids:{trakt:777}});
    await expect(f.execute()).rejects.toThrow('ambiguous');
    expect(f.writes).toHaveLength(0);
    expect(await f.intents()).toHaveLength(0);
  } finally { f.restore(); }
});

run('a corrected local date cannot reuse the original Trakt timestamp proof',async()=>{
  const f = await transferFixture(7);
  try {
    const event = f.events[0];
    await f.db.update(s.trackingEvents).set({occurredAt:new Date(event.occurredAt.getTime()+5000)})
      .where(eq(s.trackingEvents.id,event.id));
    await expect(f.execute()).rejects.toThrow('source play changed');
    expect(f.writes).toHaveLength(0);
    expect(await f.intents()).toHaveLength(0);
  } finally { f.restore(); }
});

run('recheck the same identity proof on both sides of a bulk Trakt POST',async()=>{
  for (const after of [false,true]) {
    const f = await transferFixture(7);
    try {
      f.state.beforeWrite=async()=>{
        if (Boolean(f.writes.length)===after) await f.changeProof(1,null);
      };
      await expect(f.execute()).rejects.toThrow('source play changed');
      expect(f.writes).toEqual(after ? [7] : []);
      expect(await f.receipts()).toHaveLength(0);
      expect(await f.intents()).toHaveLength(after ? 7 : 0);
    } finally { f.restore(); }
  }
});

run('switched history batches chronological windows and confirms capped pages, rewatches and already-present plays',async()=>{
  const f = await transferFixture(261);
  try {
    f.remote.push(f.row('movie',f.events[0].occurredAt.toISOString(),999));
    await f.execute();
    expect(f.writes).toEqual([249,11]);
    const receipts = await f.receipts();
    expect(receipts).toHaveLength(261);
    const ids = new Map(receipts.map(link=>[link.watchId,link.reference]));
    const received = new Map(f.remote.map(play=>[String(play.id),play.watched_at]));
    expect(f.events.map(event=>received.get(ids.get(event.id)!))).toEqual(f.events.map(event=>event.occurredAt.toISOString()));
    expect(await f.intents()).toHaveLength(0);
    // 23 transfer requests plus 8 capped pages, an empty page and two activity checks.
    expect(f.paths).toHaveLength(34);
    await f.execute();
    expect(f.writes).toEqual([249,11]);
  } finally { f.restore(); }
});

run('a later play replacing a confirmed Trakt rewatch blocks success and never resends it',async()=>{
  const f=await transferFixture(9);
  try {
    await f.execute();
    const earlier=f.remote.shift()!;
    await expect(f.execute()).rejects.toThrow('multiple plays');
    expect(f.writes).toEqual([9]);
    expect(await f.receipts()).toHaveLength(9);
    f.remote.push(earlier);
    await f.execute();
    expect(f.writes).toEqual([9]);
  } finally { f.restore(); }
});

run('lost history batch replies leave durable per-play intents and only reread until visible',async()=>{
  const f = await transferFixture(9);
  try {
    f.state.lost=true;
    await expect(f.execute()).rejects.toThrow('Lost history batch reply');
    expect(await f.intents()).toHaveLength(9);
    f.state.visible=false;
    await expect(f.execute()).rejects.toThrow('Waiting for a confirmed');
    f.state.visible=true;
    await f.execute();
    expect(await f.receipts()).toHaveLength(9);
    expect(await f.intents()).toHaveLength(0);
    expect(f.writes).toEqual([9]);
  } finally { f.restore(); }
});

run('a delayed receipt is rechecked on its own without a second delivery',async()=>{
  const f=await transferFixture(8);
  try {
    const late=f.events[3].occurredAt.toISOString();
    f.state.omit=late;
    let reads=0;
    f.state.beforeWrite=async()=>{
      // The first page after the POST sees seven plays. The eighth
      // appears after that page, and is visible on its own window.
      if (f.writes.length && ++reads===2) f.remote.push(f.row('episode',late,999));
    };
    await f.execute();
    expect(f.writes).toEqual([8]);
    expect(await f.receipts()).toHaveLength(8);
    expect(await f.intents()).toHaveLength(0);
  } finally { f.restore(); }
});

run('a partial history receipt cannot acknowledge an absent play',async()=>{
  const f = await transferFixture(8);
  try {
    f.state.omit=f.events[3].occurredAt.toISOString();
    await expect(f.execute()).rejects.toThrow('Waiting for a confirmed');
    const receipts = await f.receipts();
    expect(receipts).toHaveLength(7);
    expect(receipts.some(link=>link.watchId===f.events[3].id)).toBe(false);
    expect(await f.intents()).toHaveLength(1);
    await expect(f.execute()).rejects.toThrow('Waiting for a confirmed');
    f.remote.push(f.row('episode',f.state.omit,999));
    await f.execute();
    expect(await f.receipts()).toHaveLength(8);
    expect(await f.intents()).toHaveLength(0);
    expect(f.writes).toEqual([8]);
  } finally { f.restore(); }
});

run('same-title same-minute rewatches retain exact individual checks outside a bulk transfer',async()=>{
  const f = await transferFixture(9,true);
  try {
    await f.execute();
    expect(f.writes).toEqual([7,1,1]);
    expect(f.paths.filter(path=>path==='/search/trakt/77')).toHaveLength(2);
    expect(f.remote.map(play=>play.watched_at).sort()).toEqual(f.events.map(event=>event.occurredAt.toISOString()).sort());
    expect(await f.receipts()).toHaveLength(9);
    expect(await f.intents()).toHaveLength(0);
  } finally { f.restore(); }
});

run('a changed Trakt target cannot bypass a pending delivery for the same watch',async()=>{
  const f = await transferFixture(7);
  try {
    f.state.lost=true;
    await expect(f.execute()).rejects.toThrow('Lost history batch reply');
    const [intent] = await f.intents();
    const prior = intent.kind.replace(/:(77|78):/,':79:');
    await f.db.update(s.syncCheckpoints).set({kind:prior}).where(and(
      eq(s.syncCheckpoints.connectionId,f.trakt.id),eq(s.syncCheckpoints.kind,intent.kind)));
    f.state.visible=false;
    await expect(f.execute()).rejects.toThrow('ambiguous');
    expect(f.writes).toEqual([7]);
    expect(await f.intents()).toHaveLength(7);
  } finally { f.restore(); }
});

run('withdrawing history export during a census stops the batch before any intent or delivery',async()=>{
  const f = await transferFixture(8);
  try {
    f.state.beforeWrite=async()=>{
      await f.db.update(s.providerConnections).set({settings:{traktSync:initialTraktSync()}})
        .where(eq(s.providerConnections.id,f.trakt.id));
    };
    await expect(f.execute()).rejects.toThrow('history export settings changed');
    expect(await f.intents()).toHaveLength(0);
    expect(f.writes).toEqual([]);
  } finally { f.restore(); }
});

run('approved Coast backfill batches only first plays and verifies every subsequent play',async()=>{
 const f=await transferFixture(8,false,true);
 try{
  await f.execute();
  expect(f.writes).toEqual([2,1,1,1,1,1,1]);
  expect(await f.receipts()).toHaveLength(8);
  await f.execute();
  expect(f.writes).toHaveLength(7);
 }finally{f.restore();}
});

run('a disappearing prior play stops the approved backfill before a third write',async()=>{
 const f=await transferFixture(8,false,true);
 try{
  f.state.beforeWrite=async()=>{if(f.writes.length===2)f.remote.splice(0,1);};
  await expect(f.execute()).rejects.toThrow('previous play');
  expect(f.writes).toEqual([2,1]);
 }finally{f.restore();}
});

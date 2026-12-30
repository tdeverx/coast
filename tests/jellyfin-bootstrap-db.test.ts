import { createTmdbCatalogueMatcher } from '../src/lib/catalogue/tmdb-match.server';
import { instanceTransport } from '../src/lib/providers/instances.server';
import * as providerFetch from '../src/lib/server/security/provider-fetch';
import { tmdbReadConcurrency } from '../src/lib/server/security/request-priority';
import { TmdbAdapter } from '../src/lib/providers/tmdb/adapter.server';
import * as tmdbConnection from '../src/lib/providers/tmdb/connection.server';
import {lockJellyfinItem,pageParentLookup} from '../src/lib/sync/jellyfin-catalogue.server';
import { importCost } from './support/import-cost';
import { seedTmdbCatalogue } from './support/tmdb-catalogue';
import {beforeAll, expect, spyOn, test} from 'bun:test';
import {and, eq, inArray} from 'drizzle-orm';
import {getDb, getSql} from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import {encryptCredential} from '../src/lib/server/security/credentials';
import {JellyfinAdapter} from '../src/lib/providers/jellyfin/adapter.server';
import {connectJellyfin} from '../src/lib/providers/jellyfin/connection.server';
import {syncJellyfinChanges, bootstrapJellyfinUser, libraryScanProgress, syncJellyfinUser, type JellyfinSyncContext} from '../src/lib/sync/jellyfin.server';
import {applyJellyfinPlaybackBatch, seedEmptyJellyfinPlayback, type JellyfinPlaybackObservation} from '../src/lib/sync/jellyfin-playback.server';
import {onboardingStatus,retryOnboarding} from '../src/lib/server/auth/onboarding';
import {managedLibrary} from '../src/lib/server/auth/managed-library.server';
import {enqueueAction, runQueueOnce, registerActionHandler} from '../src/lib/server/queue';
import {jobExecution,JobYield} from '../src/lib/server/queue/execution';
import {track} from '../src/lib/core/tracking/service.server';
import {persistMusic} from '../src/lib/music/persistence.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
run('a cancelled Jellyfin worker cannot revoke existing access or apply tracking',async()=>{
  const f=await fixture(1),id=crypto.randomUUID();
  await syncJellyfinUser(f.user.id,f.connection.id,undefined,f.context);
  const before=await getDb().select().from(s.availability).where(eq(s.availability.connectionId,f.connection.id));
  f.visible([]);
  await getDb().insert(s.outboxActions).values({id,userId:f.user.id,connectionId:f.connection.id,accountGeneration:f.connection.accountGeneration,kind:'jellyfin.sync',state:'cancelled',attempts:1,payload:{}});
  await expect(jobExecution.run({id,attempts:1,purpose:'manual',started:performance.now(),checkpoints:0},()=>syncJellyfinUser(f.user.id,f.connection.id,undefined,f.context))).rejects.toBeInstanceOf(JobYield);
  expect(await getDb().select().from(s.availability).where(eq(s.availability.connectionId,f.connection.id))).toEqual(before);
  expect(await getDb().select().from(s.trackingEvents).where(eq(s.trackingEvents.userId,f.user.id))).toHaveLength(0);
});
beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  await getDb().insert(s.systemSettings).values({key: 'coast', value: {experimentalMusic: true, developerMode: true}})
    .onConflictDoUpdate({target: s.systemSettings.key, set: {value: {experimentalMusic: true, developerMode: true}}});
});
type RemoteItem = {ProviderIds?:{Tmdb:string}|{Tvdb:string};Id: string; Type: string; Name: string; UserData: {Played: boolean; IsFavorite: boolean; PlaybackPositionTicks: number; PlayCount: number}; RunTimeTicks: number; MediaSources?: object[]};
async function fixture(count = 1) {
  const db = getDb(), tag = crypto.randomUUID();
  const [user] = await db.insert(s.users).values({username: `bootstrap-${tag}`}).returning();
  const [instance] = await db.insert(s.providerInstances).values({provider: 'jellyfin', name: tag, baseUrl: 'https://fixture.invalid', serverIdentity: tag}).returning();
  const [connection] = await db.insert(s.providerConnections).values({userId: user.id, instanceId: instance.id, externalUserId: tag, credentials: await encryptCredential(JSON.stringify({accessToken: 'synthetic'})), settings: {importPlayback: true}}).returning();
  const titles = Array.from({length: count}, (_, index) => ({id: crypto.randomUUID(), kind: 'movie' as const, title: `Shared title ${index}`, runtimeMinutes: 20}));
  await db.insert(s.media).values(titles); await db.insert(s.movies).values(titles.map(title => ({mediaId: title.id})));
  const mappings = titles.map(title => ({instanceId: instance.id, externalId: crypto.randomUUID().replaceAll('-', ''), kind: 'movie' as const, mediaId: title.id, snapshot: {sharedMetadata: true}}));
  await db.insert(s.providerItems).values(mappings);
  const catalogue = await seedTmdbCatalogue(titles);
  const items: RemoteItem[] = mappings.map((mapping, index) => ({Id: mapping.externalId, Type: 'Movie', Name: titles[index].title, ProviderIds:{Tmdb:catalogue[index].tmdbId}, RunTimeTicks: 12000000000, UserData: {Played: false, IsFavorite: false, PlaybackPositionTicks: 0, PlayCount: 0}}));
  let visible = items, music: Record<string, any>[] = [], failure: string | null = null;
  const requests: URL[] = [];
  const adapter = new JellyfinAdapter(async path => {
    const url = new URL(path, 'https://fixture.invalid'); requests.push(url);
    if (url.pathname === '/System/Info/Public') return {Id: tag, ServerName: 'Fixture', ProductName: 'Jellyfin Server', Version: '10.11.0'};
    if (url.pathname === '/Users/Me') return {Id: tag, ServerId: tag, Policy: {MaxParentalRating: 1}}; // Restricted/unsupported policy uses authenticated global traversal.
    if (url.pathname !== '/Items') throw new Error(`Unexpected metadata fetch: ${url.pathname}`);
    const filter = url.searchParams.get('filters');
    if (failure === filter && failure !== null) throw new Error('Fixture interruption');
    const kind = url.searchParams.get('includeItemTypes') ?? '';
    let rows: any[] = kind === 'MusicAlbum' ? music.filter(item => item.Type === 'MusicAlbum') : kind === 'Audio' ? music.filter(item => item.Type === 'Audio') : visible;
    const ids = url.searchParams.get('ids')?.split(',');
    if (ids) rows = rows.filter(item => ids.includes(item.Id));
    rows = rows.filter(item => !filter || filter === 'IsPlayed' && item.UserData?.Played || filter === 'IsFavorite' && item.UserData?.IsFavorite || filter === 'IsResumable' && item.UserData?.PlaybackPositionTicks > 0);
    const offset = Number(url.searchParams.get('startIndex') ?? 0);
    return {Items: rows.slice(offset, offset + Number(url.searchParams.get('limit') ?? 100)), StartIndex: offset, TotalRecordCount: rows.length};
  }, user.id, 'synthetic');
  const context: JellyfinSyncContext = {adapter, connection, instance};
  await getSql()`insert into user_onboarding(user_id,connection_id,account_generation,imports_started_at,requested_at) values(${user.id},${connection.id},${connection.accountGeneration},now(),now()-interval '1 second')`;
  return {user, instance, connection, context, titles, mappings, items, requests,
    visible: (rows: RemoteItem[]) => {visible = rows;}, music: (rows: Record<string, any>[]) => {music = rows;}, fail: (filter: string | null) => {failure = filter;}};
}

// Direct scanner calls do not acknowledge their queue job. Model that separate
// worker commit only after the caller has verified the complete scan succeeded.
async function acknowledgeBootstrap(connectionId:string,generation:string) {
  const jobs=await getSql()`update outbox_actions set state='succeeded',updated_at=now()
    where connection_id=${connectionId} and account_generation=${generation} and kind='jellyfin.bootstrap'
      and state in ('pending','running') returning id`;
  expect(jobs.length).toBeGreaterThan(0);
}

run('only a confirmed new Jellyfin account can enter without importing existing history', async () => {
  const f=await fixture(), db=getSql();
  // Bootstrap job creation is dated by PostgreSQL, which may be in a VM.
  const [{at}]=await db<{at:Date}[]>`select date_trunc('milliseconds',clock_timestamp()) as at`;
  const [invite]=await db`insert into registration_invites(token_hash,expires_at,defaults)
    values(${crypto.randomUUID()},now()+interval '1 day','{"account":"managed","access":{}}') returning id`;
  await db`insert into invite_claims(invite_id,user_id,username) values(${invite.id},${f.user.id},${f.user.username})`;
  await db`update user_onboarding set requested_at=${at} where user_id=${f.user.id}`;
  const remoteId=f.connection.externalUserId!;
  const authenticate=spyOn(JellyfinAdapter.prototype,'authenticate').mockResolvedValue({
    id:remoteId,username:f.user.username,serverId:f.instance.serverIdentity!,accessToken:'fixture-only',
  });
  try {
    await connectJellyfin(f.user.id,{instanceId:f.instance.id,username:f.user.username,password:'synthetic'},
      remoteId,undefined,{at,libraryOnly:false});
  } finally {authenticate.mockRestore();}
  const [queued]=await db`select payload from outbox_actions where connection_id=${f.connection.id} and kind='jellyfin.bootstrap' and state='pending'`;
  expect(queued.payload.createdAt).toBe(at.toISOString());
  const [proof]=await db`select cursor,completed_at from sync_checkpoints where connection_id=${f.connection.id} and kind='jellyfin-created'`;
  expect(proof.cursor).toBe(f.connection.accountGeneration);
  expect(proof.completed_at.toISOString()).toBe(at.toISOString());
  await db`update sync_checkpoints set cursor=${crypto.randomUUID()} where connection_id=${f.connection.id} and kind='jellyfin-created'`;
  expect((await onboardingStatus(f.user.id)).complete).toBe(false);
  await db`update sync_checkpoints set cursor=${proof.cursor} where connection_id=${f.connection.id} and kind='jellyfin-created'`;
  expect((await onboardingStatus(f.user.id)).complete).toBe(false);
  await bootstrapJellyfinUser(f.user.id,f.connection.id,undefined,f.context,queued.payload.createdAt);
  expect(f.requests.filter(request=>request.searchParams.has('filters'))).toHaveLength(0);
  await acknowledgeBootstrap(f.connection.id,f.connection.accountGeneration);
  expect((await onboardingStatus(f.user.id)).complete).toBe(true);

  // Reconnecting this identity later must import the watches made since creation.
  f.items[0].UserData.Played=true;
  f.items[0].UserData.PlayCount=1;
  const reconnect=spyOn(JellyfinAdapter.prototype,'authenticate').mockResolvedValue({
    id:remoteId,username:f.user.username,serverId:f.instance.serverIdentity!,accessToken:'reconnected',
  });
  try {await connectJellyfin(f.user.id,{instanceId:f.instance.id,username:f.user.username,password:'synthetic'});}
  finally {reconnect.mockRestore();}
  await bootstrapJellyfinUser(f.user.id,f.connection.id,undefined,f.context,queued.payload.createdAt);
  expect(f.requests.some(request=>request.searchParams.get('filters')==='IsPlayed')).toBe(true);
  const [state]=await db`select watched from tracking_state where user_id=${f.user.id} and media_id=${f.titles[0].id}`;
  expect(state.watched).toBe(true);
});

run('a fresh library-only account opens after one bounded page of its own accessible titles', async () => {
  const f=await fixture(18), db=getSql();
  // Bootstrap job creation is dated by PostgreSQL, which may be in a VM.
  const [{at}]=await db<{at:Date}[]>`select date_trunc('milliseconds',clock_timestamp()) as at`;
  const remoteId=f.connection.externalUserId!;
  await db`insert into onboarding_provisioning(user_id,authority_instance_id,account_generation,remote_id,folders,state)
    values(${f.user.id},${f.instance.id},${crypto.randomUUID()},${remoteId},'[]','configuring')`;
  await db`update users set access_defaults='{"libraryOnly":true}' where id=${f.user.id}`;
  await db`update user_onboarding set requested_at=${at} where user_id=${f.user.id}`;
  await db`insert into sync_checkpoints(connection_id,kind,cursor,completed_at)
    values(${f.connection.id},'jellyfin-created',${f.connection.accountGeneration},${at})`;
  f.visible(f.items.slice(2));
  expect((await onboardingStatus(f.user.id)).complete).toBe(false);
  const fixtureIdentity=f.context.adapter.identity.bind(f.context.adapter);
  const fixturePage=f.context.adapter.library.bind(f.context.adapter);
  const authenticate=spyOn(JellyfinAdapter.prototype,'authenticate').mockResolvedValue({
    id:remoteId,username:f.user.username,serverId:f.instance.serverIdentity!,accessToken:'fixture-only',
  });
  const identity=spyOn(JellyfinAdapter.prototype,'identity').mockImplementation(fixtureIdentity);
  const library=spyOn(JellyfinAdapter.prototype,'library').mockImplementation(fixturePage);
  try {
    await connectJellyfin(f.user.id,{instanceId:f.instance.id,username:f.user.username,password:'synthetic'},
      remoteId,undefined,{at,libraryOnly:true});
  } finally {authenticate.mockRestore();identity.mockRestore();library.mockRestore();}
  await db`update onboarding_provisioning set state='complete' where user_id=${f.user.id}`;
  expect((await onboardingStatus(f.user.id)).complete).toBe(false);
  // Running the background bootstrap afterwards must not fetch the same page twice.
  await bootstrapJellyfinUser(f.user.id,f.connection.id,undefined,f.context,at.toISOString());
  await acknowledgeBootstrap(f.connection.id,f.connection.accountGeneration);
  expect((await onboardingStatus(f.user.id)).complete).toBe(true);
  const pages=f.requests.filter(request=>request.pathname==='/Items');
  expect(pages.map(page=>[page.searchParams.get('limit'),page.searchParams.get('filters')])).toEqual([['10',null]]);
  expect(new Set((await db<{media_id:string}[]>`select media_id from availability where user_id=${f.user.id}`).map(row=>row.media_id)))
    .toEqual(new Set(f.titles.slice(2,12).map(title=>title.id)));
  const result=await managedLibrary(f.user.id,new URLSearchParams());
  expect(new Set(result.items.map(item=>item.id))).toEqual(new Set(f.titles.slice(2,12).map(title=>title.id)));
});

run('progress polls ignore a newer job from an old Jellyfin account generation',async()=>{
  const f=await fixture();
  const [job]=await getDb().insert(s.outboxActions).values({userId:f.user.id,connectionId:f.connection.id,kind:'jellyfin.bootstrap',state:'running',payload:{}}).returning();
  const [obsolete]=await getDb().insert(s.outboxActions).values({userId:f.user.id,connectionId:f.connection.id,kind:'jellyfin.bootstrap',state:'failed',payload:{_jobFailure:{code:'provider.authentication'}},createdAt:new Date(Date.now()+1000)}).returning();
  await getSql()`update outbox_actions set account_generation=${crypto.randomUUID()} where id=${obsolete.id}`;
  await getSql()`update provider_connections set credentials='unreadable test credential' where id=${f.connection.id}`;
  expect(await libraryScanProgress(f.user.id,f.connection.id,job.createdAt,true)).toMatchObject({state:'running',authenticationFailed:false});
});

run('personal bootstrap opens onboarding without a full inventory and grants no unseen titles', async () => {
  const f = await fixture(130);
  f.items[0].UserData = {Played: true, IsFavorite: true, PlayCount: 2, PlaybackPositionTicks: 0};
  f.items[1].UserData.PlaybackPositionTicks = 150000000;
  f.visible(f.items.slice(0, 100)); // Remaining server catalogue is inaccessible to this account.
  expect((await onboardingStatus(f.user.id)).complete).toBe(false);
  await bootstrapJellyfinUser(f.user.id, f.connection.id, undefined, f.context);
  expect(f.requests.filter(url => url.pathname === '/Items').every(url => url.searchParams.has('filters'))).toBe(true);
  const states = await getDb().select().from(s.trackingState).where(eq(s.trackingState.userId, f.user.id));
  expect(states.find(row => row.mediaId === f.titles[0].id)).toMatchObject({watched: true, favourite: true, playCount: 2});
  expect(states.find(row => row.mediaId === f.titles[1].id)?.positionSeconds).toBe(15);
  const access = await getDb().select().from(s.availability).where(eq(s.availability.userId, f.user.id));
  expect(new Set(access.map(row => row.mediaId))).toEqual(new Set(f.titles.slice(0, 2).map(title => title.id)));
  expect((await onboardingStatus(f.user.id)).complete).toBe(false);
  await acknowledgeBootstrap(f.connection.id,f.connection.accountGeneration);
  expect((await onboardingStatus(f.user.id)).complete).toBe(true);
  expect(await getDb().select().from(s.syncCheckpoints).where(and(eq(s.syncCheckpoints.connectionId, f.connection.id), eq(s.syncCheckpoints.kind, 'jellyfin-user')))).toHaveLength(0);
  const before = f.requests.length;
  await bootstrapJellyfinUser(f.user.id, f.connection.id, undefined, f.context);
  expect(f.requests.length).toBe(before); // Background retries reuse the completed bootstrap.
  await syncJellyfinUser(f.user.id, f.connection.id, undefined, f.context);
  const allAccess = await getDb().select().from(s.availability).where(and(eq(s.availability.userId, f.user.id), eq(s.availability.state, 'available')));
  expect(new Set(allAccess.map(row => row.mediaId)).size).toBe(100);
  expect(allAccess.some(row => f.titles.slice(100).some(title => title.id === row.mediaId))).toBe(false);
});

run('a full account scan settles titles with two editions on every page of playback', async () => {
  const f=await fixture(205), order=[...f.titles.keys()].sort((a,b)=>f.titles[a].id<f.titles[b].id?-1:1);
  // One title on the first page of 200 and one on the second each get another edition with the newer facts.
  const chosen=[order[3],order[203]];
  const editions=chosen.map(index=>({...f.items[index],Id:crypto.randomUUID().replaceAll('-',''),
    UserData:{Played:false,IsFavorite:true,PlayCount:0,PlaybackPositionTicks:4200000000}}));
  await getDb().insert(s.providerItems).values(editions.map((item,at)=>({...f.mappings[chosen[at]],externalId:item.Id})));
  for(const index of [order[0],order[204]])Object.assign(f.items[index].UserData,{Played:true,PlayCount:1});
  f.visible([...f.items,...editions]);
  await syncJellyfinUser(f.user.id,f.connection.id,undefined,f.context);
  const states=await getDb().select().from(s.trackingState).where(eq(s.trackingState.userId,f.user.id));
  const named=(where:(row:typeof states[number])=>boolean)=>new Set(states.filter(where).map(row=>row.mediaId));
  expect(named(row=>row.favourite)).toEqual(new Set(chosen.map(index=>f.titles[index].id)));
  expect(named(row=>row.positionSeconds===420)).toEqual(new Set(chosen.map(index=>f.titles[index].id)));
  expect(named(row=>row.watched)).toEqual(new Set([f.titles[order[0]].id,f.titles[order[204]].id]));
});

run('targeted bootstrap resumes between filters without repeating committed history pages', async () => {
  const f = await fixture(251); f.items.forEach(item => {item.UserData.Played = true; item.UserData.PlayCount = 1;});
  f.fail('IsResumable');
  await expect(bootstrapJellyfinUser(f.user.id, f.connection.id, undefined, f.context)).rejects.toThrow('Fixture interruption');
  expect((await onboardingStatus(f.user.id)).complete).toBe(false);
  const historyCalls = f.requests.filter(url => url.searchParams.get('filters') === 'IsPlayed').length;
  expect(historyCalls).toBe(2);
  f.fail(null);
  await bootstrapJellyfinUser(f.user.id, f.connection.id, undefined, f.context);
  expect(f.requests.filter(url => url.searchParams.get('filters') === 'IsPlayed' && url.searchParams.get('includeItemTypes') === 'Movie,Series,Season,Episode')).toHaveLength(2);
  const watches = await getDb().select().from(s.trackingEvents).where(and(eq(s.trackingEvents.userId, f.user.id), eq(s.trackingEvents.action, 'watch')));
  expect(watches).toHaveLength(251);
  expect((await onboardingStatus(f.user.id)).complete).toBe(false);
  await acknowledgeBootstrap(f.connection.id,f.connection.accountGeneration);
  expect((await onboardingStatus(f.user.id)).complete).toBe(true);
});

run('music bootstrap imports played, resumable and favourite tracks without rewriting shared metadata', async () => {
  const f = await fixture();
  const album = {Id: crypto.randomUUID().replaceAll('-', ''), Type: 'MusicAlbum', Name: 'Shared album', UserData: {IsFavorite: true}};
  const track = {Id: crypto.randomUUID().replaceAll('-', ''), Type: 'Audio', AlbumId: album.Id, Name: 'Shared track', RunTimeTicks: 900000000, UserData: {Played: true, PlayCount: 2, IsFavorite: true, PlaybackPositionTicks: 20000000}};
  const savedAlbum = await persistMusic(f.instance.id, {id: album.Id, kind: 'album', title: album.Name, artists: [], albumArtists: [], artistNames: [], genres: [], externalIds: {}});
  const savedTrack = await persistMusic(f.instance.id, {id: track.Id, kind: 'track', title: track.Name, albumId: album.Id, artists: [], albumArtists: [], artistNames: [], genres: [], externalIds: {}});
  const [before] = await getDb().select().from(s.musicWorks).where(eq(s.musicWorks.id, savedTrack.workId!));
  f.music([album, track]);
  await bootstrapJellyfinUser(f.user.id, f.connection.id, undefined, f.context);
  const listens = await getDb().select().from(s.musicListens).where(eq(s.musicListens.userId, f.user.id));
  expect(listens).toHaveLength(2);
  const [progress] = await getDb().select().from(s.musicProgress).where(and(eq(s.musicProgress.userId, f.user.id), eq(s.musicProgress.trackId, savedTrack.workId!)));
  expect(progress).toMatchObject({playCount: 2, positionSeconds: 2});
  const [after] = await getDb().select().from(s.musicWorks).where(eq(s.musicWorks.id, savedTrack.workId!));
  expect(after.updatedAt.toISOString()).toBe(before.updatedAt.toISOString());
  expect(f.requests.filter(url => url.searchParams.get('includeItemTypes') === 'Audio').map(url => url.searchParams.get('filters'))).toEqual(['IsPlayed', 'IsResumable', 'IsFavorite']);
  expect(savedAlbum.workId).toBeDefined();
});

run('batch seeding does not bypass local intent, provider conflicts or account generation checks', async () => {
  const f = await fixture(3), db = getDb();
  await track(f.user.id, {mediaId: f.titles[1].id, action: 'favourite', value: true});
  await db.insert(s.syncValues).values({connectionId: f.connection.id, mediaId: f.titles[2].id, category: 'history', remote: {value: true}, agreed: null, conflict: true});
  const observations: JellyfinPlaybackObservation[] = f.titles.map(title => ({id: title.id, kind: 'movie', played: false, favourite: false, position: 0, playCount: 0, lastPlayedAt: null, duration: 1200}));
  expect(await seedEmptyJellyfinPlayback(f.user.id, f.connection.id, f.connection.accountGeneration, observations)).toEqual(new Set([f.titles[0].id]));
  expect(await db.select().from(s.trackingState).where(and(eq(s.trackingState.userId, f.user.id), eq(s.trackingState.mediaId, f.titles[0].id)))).toHaveLength(0);
  const [conflict] = await db.select().from(s.syncValues).where(and(eq(s.syncValues.connectionId, f.connection.id), eq(s.syncValues.mediaId, f.titles[2].id)));
  expect(conflict.conflict).toBe(true);
  await expect(seedEmptyJellyfinPlayback(f.user.id, f.connection.id, crypto.randomUUID(), observations)).rejects.toThrow('account changed');
});

run('joining accounts keep separate jobs and full availability yields the urgent worker after bootstrap', async () => {
  const f = await fixture(), db = getDb();
  await db.update(s.outboxActions).set({state: 'cancelled'}).where(inArray(s.outboxActions.state, ['pending', 'running']));
  const [other] = await db.insert(s.users).values({username: `second-${crypto.randomUUID()}`}).returning();
  const [connection] = await db.insert(s.providerConnections).values({userId: other.id, instanceId: f.instance.id, externalUserId: crypto.randomUUID(), credentials: 'synthetic'}).returning();
  const first = await enqueueAction({userId: f.user.id, connectionId: f.connection.id, kind: 'jellyfin.bootstrap', payload: {}});
  const second = await enqueueAction({userId: other.id, connectionId: connection.id, kind: 'jellyfin.bootstrap', payload: {}});
  expect(second).not.toBe(first);
  expect(await enqueueAction({userId: other.id, connectionId: connection.id, kind: 'jellyfin.bootstrap', payload: {}})).toBe(second);
  await bootstrapJellyfinUser(f.user.id, f.connection.id, undefined, f.context);
  await db.update(s.outboxActions).set({state: 'succeeded'}).where(inArray(s.outboxActions.id, [first, second]));
  await db.update(s.outboxActions).set({state: 'cancelled'}).where(eq(s.outboxActions.state, 'pending'));
  await db.update(s.outboxActions).set({state:'succeeded'}).where(eq(s.outboxActions.state,'running'));
  const full = await enqueueAction({userId: f.user.id, connectionId: f.connection.id, kind: 'jellyfin.sync', purpose: 'scheduled', payload: {}});
  registerActionHandler('jellyfin.sync', async () => {});
  await getSql()`update system_settings set value=jsonb_set(value,'{developerMode}','false'::jsonb) where key='coast'`;
  expect(await runQueueOnce(true)).toBe(false);
  expect((await db.select().from(s.outboxActions).where(eq(s.outboxActions.id, full)))[0].state).toBe('pending');
  expect(await runQueueOnce()).toBe(true);
});

run('unchanged batches skip only clean agreed values and retain local edits and duration changes',async()=>{
  const f=await fixture(2);
  const observations=f.titles.map(title=>({id:title.id,kind:'movie' as const,played:false,favourite:false,position:0,playCount:0,lastPlayedAt:null,duration:1200}));
  await seedEmptyJellyfinPlayback(f.user.id,f.connection.id,f.connection.accountGeneration,observations);
  expect((await applyJellyfinPlaybackBatch(f.user.id,f.connection.id,f.connection.accountGeneration,observations)).handled).toEqual(new Set(f.titles.map(title=>title.id)));
  await track(f.user.id,{mediaId:f.titles[0].id,action:'favourite',value:true});
  expect(await applyJellyfinPlaybackBatch(f.user.id,f.connection.id,f.connection.accountGeneration,observations)).toEqual({ handled:new Set([f.titles[1].id]), favouriteOnly:new Set([f.titles[0].id]) });
  observations[1].duration=1201;
  expect((await applyJellyfinPlaybackBatch(f.user.id,f.connection.id,f.connection.accountGeneration,observations)).handled.size).toBe(0);
  await expect(applyJellyfinPlaybackBatch(f.user.id,f.connection.id,crypto.randomUUID(),observations)).rejects.toThrow('changed');
});

run('onboarding waits for successful worker completion even after all personal scan checkpoints were committed',async()=>{
  const f=await fixture(),db=getSql();
  await db`update outbox_actions set state='cancelled' where state='pending'`;
  await db`update system_settings set value=jsonb_set(value,'{developerMode}','true'::jsonb) where key='coast'`;
  f.items[0].UserData.Played=true;f.items[0].UserData.PlayCount=1;
  let failAfterScan=true,failedAfterScan=false;
  registerActionHandler('jellyfin.bootstrap',async()=>{
    const result=await bootstrapJellyfinUser(f.user.id,f.connection.id,undefined,f.context);
    if(failAfterScan){failedAfterScan=true;throw new Error('Fixture failure after personal scan commit');}
    return result;
  });
  const job=await enqueueAction({userId:f.user.id,connectionId:f.connection.id,kind:'jellyfin.bootstrap',payload:{}});
  // The real worker may yield between its bounded screen/music stages.
  for(let chunks=0;chunks<10&&!failedAfterScan;chunks++) {
    await db`update outbox_actions set next_attempt_at=now() where id=${job}`;
    expect(await runQueueOnce()).toBe(true);
    expect((await onboardingStatus(f.user.id)).complete).toBe(false);
  }
  expect(failedAfterScan).toBe(true);
  expect(await db`select completed_at from sync_checkpoints where connection_id=${f.connection.id}
    and kind='jellyfin-personal' and completed_at is not null and scan_id is null`).toHaveLength(1);
  expect((await db`select state from outbox_actions where id=${job}`)[0].state).toBe('failed');
  expect(await db`select kind from sync_checkpoints where connection_id=${f.connection.id}
    and kind=${'initial:jellyfin.bootstrap:'+f.connection.accountGeneration}`).toHaveLength(0);
  expect((await onboardingStatus(f.user.id)).complete).toBe(false);
  const requests=f.requests.length;
  failAfterScan=false;
  await retryOnboarding(f.user.id);
  expect(await runQueueOnce()).toBe(true);
  expect((await db`select state from outbox_actions where id=${job}`)[0].state).toBe('succeeded');
  expect((await onboardingStatus(f.user.id)).complete).toBe(true);
  expect(f.requests.length).toBe(requests);
  expect(await db`select id from tracking_events where user_id=${f.user.id} and action='watch'`).toHaveLength(1);
});

run('Jellyfin groups verified mappings and clean playback in targeted pages', async () => {
  const f = await fixture(40);
  expect(f.connection.syncAccountId).toBeTruthy();
  const ids = { video: f.items.map(item => item.Id), music: [] };
  const sync = (scope: 'user' | 'library') => syncJellyfinChanges(f.user.id, f.connection.id, scope, ids, f.context);
  const cold=await importCost('Jellyfin 40 first library mappings',()=>sync('library'));
  const library = await importCost('Jellyfin 40 library repeat', () => sync('library'));
  const seed = await importCost('Jellyfin 40 empty playback', () => sync('user'));
  const repeat = await importCost('Jellyfin 40 user repeat', () => sync('user'));
  expect(await getDb().select().from(s.syncValues).where(eq(s.syncValues.connectionId, f.connection.id))).toHaveLength(120);
  for (const item of f.items) Object.assign(item.UserData, {Played:true,PlayCount:1,LastPlayedDate:'2025-03-21T10:00:00Z'});
  const watches = await importCost('Jellyfin 40 new watches', () => sync('user'));
  for (const item of f.items) item.UserData.IsFavorite = true;
  const favourites = await importCost('Jellyfin 40 favourites', () => sync('user'));
  for (const item of f.items) item.UserData.IsFavorite = false;
  const removed = await importCost('Jellyfin 40 removed favourites', () => sync('user'));
  await sync('user');
  const events = await getDb().select().from(s.trackingEvents).where(eq(s.trackingEvents.userId,f.user.id));
  expect(events.filter(e=>e.action==='watch')).toHaveLength(40);
  expect(events.filter(e=>e.action==='favourite')).toHaveLength(80);
  const links=await getDb().select().from(s.watchProviderLinks).where(eq(s.watchProviderLinks.accountId,f.connection.syncAccountId!));
  expect(new Set(links.map(row=>row.watchId))).toEqual(new Set(events.filter(e=>e.action==='watch').map(e=>e.id)));
  f.items[0].RunTimeTicks=18000000000;
  const metadata=await importCost('Jellyfin 1 changed runtime',()=>sync('library'));
  const changed=await getDb().select().from(s.metadataSnapshots).where(and(eq(s.metadataSnapshots.instanceId,f.instance.id),
    eq(s.metadataSnapshots.mediaId,f.titles[0].id)));
  expect(changed[0].runtimeMinutes).toBe(30);
  expect(Math.max(cold, library, seed, repeat, watches, favourites, removed, metadata)).toBeLessThan(50);
});

run('Jellyfin resume changes preserve unrelated personal flags',async()=>{
  const f=await fixture(40);
  const sync=()=>syncJellyfinChanges(f.user.id,f.connection.id,'user',{video:f.items.map(t=>t.Id),music:[]},f.context);
  await sync();
  await track(f.user.id,{mediaId:f.titles[0].id,action:'collect',value:true});
  for (const seconds of [121,242,0]) {
    for(const item of f.items)item.UserData.PlaybackPositionTicks=seconds*10000000;
    expect(await importCost('Jellyfin 40 resume '+seconds,sync)).toBeLessThan(50);
    const states=await getDb().select().from(s.trackingState).where(eq(s.trackingState.userId,f.user.id));
    expect(states.filter(t=>t.positionSeconds===seconds)).toHaveLength(40);
    expect(states.filter(t=>t.collected).map(t=>t.mediaId)).toEqual([f.titles[0].id]);
  }
});


run('a Jellyfin season links by placement, projects both ancestors once and skips repeated observations',async()=>{
  const f=await fixture(),db=getDb();
  const show={id:crypto.randomUUID(),kind:'show' as const,title:'Season fixture'};
  const season={id:crypto.randomUUID(),kind:'season' as const,title:'Season 1'};
  const episodes=Array.from({length:40},(_,i)=>({id:crypto.randomUUID(),title:'Episode '+(i+1),kind:'episode' as const}));
  await db.insert(s.media).values([show,season,...episodes]);
  await db.insert(s.shows).values({mediaId:show.id});
  await db.insert(s.seasons).values({mediaId:season.id,showId:show.id,seasonNumber:1});
  await db.insert(s.episodes).values(episodes.map((e,i)=>({
    mediaId:e.id,showId:show.id,seasonId:season.id,seasonNumber:1,episodeNumber:i+1,
  })));
  const [root,...titles]=await seedTmdbCatalogue([show,...episodes]);
  const parentId=crypto.randomUUID().replaceAll('-','');
  await db.insert(s.providerItems).values({instanceId:f.instance.id,externalId:parentId,mediaId:show.id,kind:'show',
    snapshot:{catalogueMatch:'matched',externalIds:{tmdb:root.tmdbId}}});
  const page=titles.map((e,i)=>({...f.items[0],Id:crypto.randomUUID().replaceAll('-',''),Type:'Episode',
    SeriesId:parentId,ParentIndexNumber:1,IndexNumber:i+1,Name:e.title,ProviderIds:{Tmdb:e.tmdbId},
    UserData:{Played:true,PlayCount:1,IsFavorite:false,PlaybackPositionTicks:0,LastPlayedDate:'2025-01-01T00:00:00Z'}}));
  f.visible(page);
  const sync=()=>syncJellyfinChanges(f.user.id,f.connection.id,'user',{video:page.map(row=>row.Id),music:[]},f.context);
  const first=await importCost('Jellyfin 40 first episode watches and mappings',sync);
  const repeat=await importCost('Jellyfin 40 episode repeat',sync);
  const parents=await db.select().from(s.trackingState).where(and(eq(s.trackingState.userId,f.user.id),
    inArray(s.trackingState.mediaId,[show.id,season.id])));
  expect(parents).toHaveLength(2);
  for (const row of parents) expect(row).toMatchObject({playCount:1,completedEpisodes:40,totalEpisodes:40,watched:true});
  expect(await db.select().from(s.trackingEvents).where(eq(s.trackingEvents.userId,f.user.id))).toHaveLength(40);
  expect(Math.max(first,repeat)).toBeLessThan(60);
});

run('cold member bootstrap batches siblings only after the guide is linked and preserves conflict evidence', async () => {
  const f = await fixture(), db = getDb();
  const id = () => crypto.randomUUID().replaceAll('-', '');
  const show = {...f.items[0], Id:id(), Name:'Cold guide', Type:'Series', ProviderIds:{Tmdb:'982000'}};
  const episodes = Array.from({length:24}, (_, i) => ({
    id:982100+i, name:'Episode '+i, season_number:2, episode_number:i+1, air_date:'2024-03-01',
  }));
  const page = episodes.map((episode, i) => ({
    ...f.items[0], Id:id(), Name:i===5?'Translated episode':episode.name, Type:'Episode', SeriesId:show.Id,
    ParentIndexNumber:2, IndexNumber:i===7?1:i+1, ProviderIds:i===9?undefined:{Tmdb:String(episode.id)},
    UserData:{...f.items[0].UserData, Played:true, PlayCount:1, LastPlayedDate:'2025-01-01T00:00:00Z'},
  }));
  f.visible([show,...page]);
  let seasons=0;
  const tmdb = new TmdbAdapter(async path => {
    if (path.startsWith('/3/tv/982000?')) return {id:982000,name:show.Name,
      seasons:[{id:982010,season_number:2,episode_count:episodes.length}]};
    if (path.startsWith('/3/tv/982000/season/2?')) {
      seasons++;
      return {id:982010,name:'Season 2',season_number:2,episodes};
    }
    throw new Error('Unexpected metadata request');
  },'en-US','GB',id());
  const configured=spyOn(tmdbConnection,'getTmdb').mockResolvedValue(tmdb);
  try {
    const calls = await importCost('Jellyfin cold member sibling page', () =>
      bootstrapJellyfinUser(f.user.id,f.connection.id,undefined,f.context));
    expect(seasons).toBe(1);
    const issues = await db.select().from(s.jellyfinCatalogueIssues).where(eq(s.jellyfinCatalogueIssues.instanceId,f.instance.id));
    expect(issues).toContainEqual(expect.objectContaining({externalId:page[5].Id,reason:'episode-title',tmdbTitle:episodes[5].name}));
    expect(issues).toContainEqual(expect.objectContaining({externalId:page[7].Id,reason:'episode-order'}));
    const accessible = () => getSql()<{external_id:string}[]>`select pi.external_id from availability a join provider_items pi on pi.id=a.provider_item_id
      where a.connection_id=${f.connection.id} and a.state='available' and pi.kind='episode'`;
    expect(new Set((await accessible()).map(row=>row.external_id))).toEqual(new Set(page.filter((_,i)=>i!==7).map(item=>item.Id)));
    expect(await db.select().from(s.trackingEvents).where(eq(s.trackingEvents.userId,f.user.id))).toHaveLength(23);
    page[7].IndexNumber=8;
    await syncJellyfinUser(f.user.id,f.connection.id,undefined,f.context);
    expect(await accessible()).toHaveLength(24);
    expect(await db.select().from(s.trackingEvents).where(eq(s.trackingEvents.userId,f.user.id))).toHaveLength(24);
    expect(calls).toBeLessThan(240);
  } finally { configured.mockRestore(); }
});

run('a screen page shares verified show aliases, keeps title warnings and retries conflicting placements',async()=>{
  const f=await fixture(),db=getDb();
  const show={id:crypto.randomUUID(),kind:'show' as const,title:'Page parent'};
  const episodes=Array.from({length:48},(_,i)=>({id:crypto.randomUUID(),title:'Canonical '+i,kind:'episode' as const}));
  await db.insert(s.media).values([show,...episodes]);
  await db.insert(s.shows).values({mediaId:show.id});
  await db.insert(s.episodes).values(episodes.map((episode,i)=>({
    mediaId:episode.id,showId:show.id,seasonNumber:2,episodeNumber:i+1,
  })));
  const [root,...titles]=await seedTmdbCatalogue([show,...episodes]);
  const parent=crypto.randomUUID().replaceAll('-','');
  const [mapping]=await db.insert(s.providerItems).values({instanceId:f.instance.id,externalId:parent,mediaId:show.id,kind:'show',
    snapshot:{catalogueMatch:'matched',externalIds:{tmdb:root.tmdbId}}}).returning();
  const page=titles.map((episode,i)=>({...f.items[0],Id:crypto.randomUUID().replaceAll('-',''),Type:'Episode',
    SeriesId:parent,SeriesName:show.title,ParentIndexNumber:2,IndexNumber:i<24?i+1:i,Name:'Localized '+i,
    ProviderIds:{Tmdb:episode.tmdbId}}));
  f.visible(page);
  const scan=()=>syncJellyfinUser(f.user.id,f.connection.id,undefined,f.context);
  const cold=await importCost('Jellyfin 48 mixed episode matches',scan);
  const issues=()=>db.select().from(s.jellyfinCatalogueIssues).where(eq(s.jellyfinCatalogueIssues.instanceId,f.instance.id));
  const active=()=>db.select().from(s.availability).where(and(eq(s.availability.connectionId,f.connection.id),
    eq(s.availability.state,'available')));
  const first=await issues();
  expect(first.filter(issue=>issue.reason==='episode-order')).toHaveLength(24);
  expect(first.filter(issue=>issue.reason==='episode-title')).toHaveLength(24);
  expect(first.find(issue=>issue.externalId===page[0].Id)).toMatchObject({title:page[0].Name,tmdbTitle:titles[0].title});
  expect(new Set((await active()).map(row=>row.mediaId))).toEqual(new Set(episodes.slice(0,24).map(e=>e.id)));
  page[0].Name=titles[0].title;
  page[24].IndexNumber=25;
  await scan();
  expect(await issues()).toHaveLength(47);
  expect(await active()).toHaveLength(25);
  expect(cold).toBeLessThan(100);

  const children=await f.context.adapter.items(f.connection.externalUserId!,page.map(item=>item.Id));
  const lookup=pageParentLookup(f.instance.id,children);
  const evidence=await lookup(parent);
  expect(evidence).toMatchObject({showId:show.id,tmdbId:root.tmdbId});
  await db.update(s.providerItems).set({snapshot:{catalogueMatch:'changed',externalIds:{tmdb:'123'}}})
    .where(eq(s.providerItems.id,mapping.id));
  await expect(db.transaction(tx=>lockJellyfinItem(tx,f.instance.id,page[0].Id,evidence))).rejects.toThrow('parent mapping changed');
  expect(await pageParentLookup(f.instance.id,children)(parent)).toBeUndefined();
});

run('unmapped Jellyfin episodes share one page write and retry matching without granting access',async()=>{
  const f=await fixture(),db=getDb();
  const page=Array.from({length:40},(_,index)=>({...f.items[0],Id:crypto.randomUUID().replaceAll('-',''),
    Type:'Episode',Name:'Unplaced '+index,ParentIndexNumber:1,IndexNumber:index+1}));
  f.visible(page);
  const scan=async()=>{
    const result=await syncJellyfinChanges(f.user.id,f.connection.id,'user',{video:page.map(item=>item.Id),music:[]},f.context);
    expect(result).toMatchObject({review:40,count:0});
  };
  const first=await importCost('Jellyfin 40 missing parents',scan);
  page[0].Name='Corrected title';
  const repeat=await importCost('Jellyfin 40 missing parents on repeat',scan);
  const issues=await db.select().from(s.jellyfinCatalogueIssues).where(eq(s.jellyfinCatalogueIssues.instanceId,f.instance.id));
  expect(issues).toHaveLength(40);
  expect(issues.find(issue=>issue.externalId===page[0].Id)).toMatchObject({title:page[0].Name,reason:'missing-show'});
  expect(await db.select().from(s.availability).where(eq(s.availability.connectionId,f.connection.id))).toHaveLength(0);
  expect(Math.max(first,repeat)).toBeLessThan(40);
});

for (const season of [1,0]) run('cold member page groups fresh shows and verifies external-only episodes, season '+season, async () => {
  const f = await fixture(), db = getDb();
  const id = () => crypto.randomUUID().replaceAll('-', '');
  const root = season ? 983101 : 984101;
  const roots = [root,root+1].map(key => ({
    ...f.items[0], Id:id(), Type:'Series', Name:'Group '+key, ProviderIds:{Tmdb:String(key)}
  }));
  // The first disagreement must survive a page larger than the lookup cache.
  const count=season?160:24;
  const episodes = Array.from({length:count}, (_, i) => ({
    id:root+99+i, name:'Episode '+i, season_number:season, episode_number:i+1
  }));
  const page = episodes.map((ep,i) => ({
    ...f.items[0], Id:id(), Name:ep.name, Type:'Episode', SeriesId:roots[0].Id,
    ParentIndexNumber:season, IndexNumber:i+1, ProviderIds:{Tvdb:String(ep.id),Imdb:"tt"+ep.id}
  }));
  let active = 0, peak = 0, lookups = 0;
  const tmdb = new TmdbAdapter(async path => {
    const raw = path.split('?')[0];
    if (raw.startsWith('/3/find/')) {
      lookups++;
      peak = Math.max(peak, ++active);
      await Bun.sleep(5);
      active--;
      const source = raw.split('/').pop()!;
      const key = Number(source.replace(/^tt/,''));
      if (source.startsWith('tt') && key===root+103) return {tv_episode_results:[{id:key+1,show_id:root}]};
      return {tv_episode_results:[{id:key, show_id:root}]};
    }
    if (raw === '/3/tv/'+root+'/season/'+season) return {id:root+9,season_number:season,name:'Season 1',episodes};
    if (raw === '/3/tv/'+root) return {id:root,name:roots[0].Name,
      seasons:[{id:root+9,season_number:season,episode_count:episodes.length}]};
    if (raw === '/3/tv/'+(root+1)) return {id:root+1,name:roots[1].Name,seasons:[]};
    throw new Error('Unexpected metadata request');
  },'en-US','GB',id());
  const configured = spyOn(tmdbConnection,'getTmdb').mockResolvedValue(tmdb);
  try {
    const scan = () => syncJellyfinUser(f.user.id,f.connection.id,undefined,f.context);
    f.visible(roots);
    await scan();
    // A second file for the same canonical pair can reuse the exact
    // current guide. A missing or changed snapshot must still be repaired.
    const [parent]=await getSql()`select media_id as id from provider_items where instance_id=${f.instance.id} and external_id=${roots[0].Id}`;
    const match=createTmdbCatalogueMatcher(undefined,{reuseDirectSeasons:true});
    const single=()=>match({kind:'episode',seasonNumber:season,episodeNumber:1,
      metadata:{title:episodes[0].name,externalIds:{tvdb:String(episodes[0].id)}}},
      {showId:parent.id,tmdbId:String(root),seasonNumber:season});
    const pair=await single();
    if ('reason' in pair) throw Error(pair.reason);
    const reused=await importCost('verified duplicate episode',single);
    expect(reused).toBe(1);
    await getSql()`update metadata_snapshots set raw=jsonb_set(raw,'{title}','"stale"'::jsonb)
      where media_id=${pair.saved.id} and provider='tmdb'`;
    const repaired=await single();
    expect(repaired).toMatchObject({saved:{id:pair.saved.id}});
    const [fixed]=await getSql()`select raw->>'title' as title from metadata_snapshots
      where media_id=${pair.saved.id} and provider='tmdb'`;
    expect(fixed.title).toBe(episodes[0].name);
    f.visible(page);
    const cost = await importCost('cold external episode page',scan);
    const visible = () => getSql()<{external_id:string}[]>`select pi.external_id from availability a
      join provider_items pi on pi.id=a.provider_item_id
      where a.connection_id=${f.connection.id} and a.state='available' and pi.kind='episode'`;
    expect(new Set((await visible()).map(r=>r.external_id))).toEqual(new Set(page.filter((_,i)=>i!==4).map(i=>i.Id)));
    const [placement] = await getSql()`select count(*)::int as n from provider_items pi
      join episodes e on e.media_id=pi.media_id where pi.instance_id=${f.instance.id}
      and e.season_number=${season} and e.is_special=${season===0}`;
    expect(placement.n).toBe(count-1);
    expect(lookups).toBe(count*2);
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThanOrEqual(tmdbReadConcurrency);
    expect(cost).toBeLessThan(180);
    const issues = await db.select().from(s.jellyfinCatalogueIssues).where(eq(s.jellyfinCatalogueIssues.instanceId,f.instance.id));
    expect(issues).toContainEqual(expect.objectContaining({externalId:page[4].Id,reason:'episode-identity'}));
    await scan();
    expect(await visible()).toHaveLength(count-1);
    expect(lookups).toBe(count*2);
  } finally { configured.mockRestore(); }
});

run('first empty parent favourites batch without inventing playback or reviving a conflict', async () => {
  const f = await fixture(), db = getDb();
  const shows = Array.from({length:40},(_,i) => ({id:crypto.randomUUID(),kind:'show' as const,title:'Parent '+i}));
  await db.insert(s.media).values(shows);
  await db.insert(s.shows).values(shows.map(show=>({mediaId:show.id})));
  // A previous episode batch already projected playback onto these parents.
  await db.insert(s.trackingState).values(shows.slice(0,30).map(show=>({
    mediaId:show.id,userId:f.user.id,watched:true,playCount:1,
  })));
  const titles = await seedTmdbCatalogue(shows);
  const page = titles.map((row,i) => ({...f.items[0],Id:crypto.randomUUID().replaceAll('-',''),
    Name:shows[i].title, Type:'Series',ProviderIds:{Tmdb:row.tmdbId},
    UserData:{...f.items[0].UserData,Played:i%2===0,PlayCount:i%2===0?1:0}}));
  f.visible(page);
  const sync = () => syncJellyfinUser(f.user.id,f.connection.id,undefined,f.context);
  const cold = await importCost('Jellyfin empty series favourite receipts',sync);
  const values = () => db.select().from(s.syncValues).where(eq(s.syncValues.connectionId,f.connection.id));
  const initial = await values();
  expect(initial).toHaveLength(40);
  for (const row of initial) expect(row).toMatchObject({category:'favourite',remote:{value:false},agreed:{value:false}});
  expect(await db.select().from(s.trackingEvents).where(eq(s.trackingEvents.userId,f.user.id))).toHaveLength(0);
  await db.update(s.syncValues).set({conflict:true,agreed:null}).where(and(eq(s.syncValues.connectionId,f.connection.id),eq(s.syncValues.mediaId,shows[0].id)));
  const observations:JellyfinPlaybackObservation[] = shows.map(show=>({id:show.id,kind:'show',played:false,
    favourite:false,position:0,playCount:0,lastPlayedAt:null,duration:null}));
  expect((await seedEmptyJellyfinPlayback(f.user.id,f.connection.id,f.connection.accountGeneration,observations)).size).toBe(0);
  expect((await values()).find(v=>v.mediaId===shows[0].id)?.conflict).toBe(true);
  page[1].UserData.IsFavorite=true;
  await sync();
  expect(await values()).toHaveLength(40);
  const states = await db.select().from(s.trackingState).where(eq(s.trackingState.userId,f.user.id));
  expect(states.filter(x=>x.favourite).map(x=>x.mediaId)).toEqual([shows[1].id]);
  expect(states.filter(x=>x.watched && x.playCount===1)).toHaveLength(30);
  expect(cold).toBeLessThan(120);
});

run('cold grouped parents retain authenticated access without becoming listed census rows',async()=>{
  const f=await fixture(), db=getDb(), id=()=>crypto.randomUUID().replaceAll('-','');
  const roots=Array.from({length:12},(_,i)=>({id:crypto.randomUUID(),kind:'show' as const,title:'Grouped '+i}));
  const seasons=roots.map(()=>({id:crypto.randomUUID(),kind:'season' as const,title:'Season 1'}));
  const episodes=roots.map((_,i)=>({id:crypto.randomUUID(),kind:'episode' as const,title:'Pilot '+i}));
  await db.insert(s.media).values([...roots,...seasons,...episodes]);
  await db.insert(s.shows).values(roots.map(root=>({mediaId:root.id})));
  await db.insert(s.seasons).values(seasons.map((season,i)=>({mediaId:season.id,showId:roots[i].id,seasonNumber:1})));
  await db.insert(s.episodes).values(episodes.map((ep,i)=>({mediaId:ep.id,showId:roots[i].id,
    seasonId:seasons[i].id,seasonNumber:1,episodeNumber:1})));
  const parents=(await seedTmdbCatalogue(roots)).map(row=>({...f.items[0],Id:id(),Type:'Series',
    Name:row.title,ProviderIds:{Tmdb:row.tmdbId}}));
  const children=(await seedTmdbCatalogue(episodes)).map((row,i)=>({...f.items[0],Id:id(),Type:'Episode',
    Name:row.title,ProviderIds:{Tmdb:row.tmdbId},SeriesId:parents[i].Id,IndexNumber:1,ParentIndexNumber:1,
    UserData:{...f.items[0].UserData,Played:true,PlayCount:1,LastPlayedDate:'2025-01-01T00:00:00Z'}}));
  f.visible([...parents.slice(0,-1),...children]);
  const missing=spyOn(f.context.adapter,'itemIfAvailable').mockResolvedValue(null);
  try {
    await bootstrapJellyfinUser(f.user.id,f.connection.id,undefined,f.context);
    expect(missing).toHaveBeenCalledTimes(1);
    expect(missing.mock.calls[0][1]).toBe(parents.at(-1)!.Id);
  } finally { missing.mockRestore(); }
  const rows=await getSql()<{kind:string; listed:string; n:number}[]>`select pi.kind,a.source->>'coastListed' as listed,count(*)::int as n
    from provider_items pi join availability a on a.provider_item_id=pi.id
    where a.connection_id=${f.connection.id} and a.state='available' group by 1,2 order by 1`;
  expect([...rows]).toEqual([{kind:'episode',listed:'true',n:11},{kind:'show',listed:'false',n:11}]);
  const issues=await db.select().from(s.jellyfinCatalogueIssues).where(eq(s.jellyfinCatalogueIssues.instanceId,f.instance.id));
  expect(issues).toContainEqual(expect.objectContaining({externalId:children.at(-1)!.Id,reason:'missing-show'}));
});

run('member pages verify the final partial group and retry oversized reads at the same offset',async()=>{
  const f=await fixture(501);
  await getDb().delete(s.providerItems).where(eq(s.providerItems.instanceId,f.instance.id));
  const cost=await importCost('Jellyfin 501 verified member items',()=>
    syncJellyfinUser(f.user.id,f.connection.id,undefined,f.context));
  expect(cost).toBeLessThan(108);
  const pages=f.requests.filter(u=>u.searchParams.get('includeItemTypes')==='Movie,Series,Season,Episode'&&!u.searchParams.has('ids'));
  expect(pages.map(u=>[u.searchParams.get('startIndex'),u.searchParams.get('limit')])).toEqual([['0','500'],['500','500']]);
  expect(await getDb().select().from(s.availability).where(eq(s.availability.connectionId,f.connection.id))).toHaveLength(501);
  const requests:string[][]=[];
  const adapter=new JellyfinAdapter(async path=>{
    const query=new URL(path,'https://fixture.invalid').searchParams;
    const offset=Number(query.get('startIndex'));
    requests.push([String(offset),query.get('limit')!]);
    if(requests.length===1)throw new Error('Service response exceeded its size limit.');
    return {Items:f.items.slice(offset,offset+100),StartIndex:offset,TotalRecordCount:f.items.length};
  }, f.user.id, 'synthetic');
  const page=await adapter.library(f.user.id,50,undefined,'user');
  expect(page.nextOffset).toBe(150);
  await adapter.library(f.user.id,page.nextOffset!,undefined,'user');
  expect(requests).toEqual([['50','500'],['50','100'],['150','100']]);
  requests.length=0;
  const slow=new JellyfinAdapter(async path=>{
    const query=new URL(path,'https://fixture.invalid').searchParams;
    const offset=Number(query.get('startIndex'));
    requests.push([String(offset),query.get('limit')!]);
    if(requests.length===1)throw new DOMException('Timed out','TimeoutError');
    return {Items:f.items.slice(offset,offset+250),StartIndex:offset,TotalRecordCount:f.items.length};
  },f.user.id,'synthetic');
  const smaller=await slow.library(f.user.id,50,undefined,'user');
  expect(smaller.nextOffset).toBe(300);
  await slow.library(f.user.id,smaller.nextOffset!,undefined,'user');
  expect(requests).toEqual([['50','500'],['50','250'],['300','250']]);
});

run('worker checks a live lease on cold and replayed member pages and rejects an obsolete attempt',async()=>{
  const f=await fixture(200),db=getDb(),id=crypto.randomUUID();
  await db.delete(s.providerItems).where(eq(s.providerItems.instanceId,f.instance.id));
  await db.insert(s.outboxActions).values({id,userId:f.user.id,connectionId:f.connection.id,
    accountGeneration:f.connection.accountGeneration,kind:'jellyfin.sync',state:'running',attempts:1,lockedAt:new Date(),payload:{}});
  const scan=async()=>{
    for(let attempt=0;attempt<4;attempt++){
      try{return await jobExecution.run({id,userId:f.user.id,kind:'jellyfin.sync',attempts:1,purpose:'manual',started:performance.now(),checkpoints:0},
        ()=>syncJellyfinUser(f.user.id,f.connection.id,undefined,f.context));}
      catch(e){if(!(e instanceof JobYield))throw e;}
    }
    throw new Error('Member scan did not finish');
  };
  const cold=await importCost('Jellyfin 200 worker cold',scan);
  const values=()=>db.select().from(s.syncValues).where(eq(s.syncValues.connectionId,f.connection.id));
  expect(await values()).toHaveLength(600);
  const repeat=await importCost('Jellyfin 200 worker repeat',scan);
  expect(cold).toBeLessThan(90);
  expect(repeat).toBeLessThan(74);
  expect(await values()).toHaveLength(600);
  await db.update(s.outboxActions).set({attempts:2}).where(eq(s.outboxActions.id,id));
  f.visible([]);
  await expect(jobExecution.run({id,userId:f.user.id,kind:'jellyfin.sync',attempts:1,purpose:'manual',started:performance.now(),checkpoints:0},
    ()=>syncJellyfinUser(f.user.id,f.connection.id,undefined,f.context))).rejects.toBeInstanceOf(JobYield);
  expect(await db.select().from(s.availability).where(and(eq(s.availability.connectionId,f.connection.id),
    eq(s.availability.state,'available')))).toHaveLength(200);
  expect(await values()).toHaveLength(600);
  expect(await db.select().from(s.trackingEvents).where(eq(s.trackingEvents.userId,f.user.id))).toHaveLength(0);
});

run('member verification groups existing mappings without granting unseen rows or rewriting rich metadata',async()=>{
  const f=await fixture(201),db=getDb();
  f.visible(f.items.slice(0,200));
  const [first,second]=f.mappings;
  await db.update(s.providerItems).set({snapshot:{addedAt:'2025-12-12T00:00:00Z'}})
    .where(and(eq(s.providerItems.instanceId,f.instance.id),eq(s.providerItems.externalId,first.externalId)));
  await db.update(s.providerItems).set({snapshot:{screenAccess:{proof:true}}})
    .where(and(eq(s.providerItems.instanceId,f.instance.id),eq(s.providerItems.externalId,second.externalId)));
  const cost=await importCost('Jellyfin 200 existing unverified member roots',()=>
    syncJellyfinUser(f.user.id,f.connection.id,undefined,f.context));
  expect(cost).toBeLessThan(110);
  const access=await db.select().from(s.availability).where(eq(s.availability.connectionId,f.connection.id));
  expect(new Set(access.map(row=>row.mediaId))).toEqual(new Set(f.titles.slice(0,200).map(row=>row.id)));
  const mappings=await db.select().from(s.providerItems).where(eq(s.providerItems.instanceId,f.instance.id));
  expect(mappings.filter(row=>row.snapshot.catalogueMatch)).toHaveLength(200);
  expect(mappings.find(row=>row.externalId===first.externalId)?.snapshot.addedAt).toBe('2025-12-12T00:00:00Z');
  expect(mappings.find(row=>row.externalId===f.mappings[200].externalId)?.snapshot).toEqual({sharedMetadata:true});
  expect(await db.select().from(s.metadataSnapshots).where(eq(s.metadataSnapshots.instanceId,f.instance.id))).toHaveLength(0);
});

run('losing the lease during a member read stops the page before detail fetch or grants',async()=>{
  const f=await fixture(2),db=getDb(),id=crypto.randomUUID();
  await db.delete(s.providerItems).where(eq(s.providerItems.instanceId,f.instance.id));
  await db.insert(s.outboxActions).values({id,userId:f.user.id,connectionId:f.connection.id,
    accountGeneration:f.connection.accountGeneration,kind:'jellyfin.sync',state:'running',attempts:1,lockedAt:new Date(),payload:{}});
  const read=f.context.adapter.library.bind(f.context.adapter);
  const interrupted=spyOn(f.context.adapter,'library').mockImplementation(async(...args)=>{
    const page=await read(...args);
    await db.update(s.outboxActions).set({attempts:2}).where(eq(s.outboxActions.id,id));
    return page;
  });
  try {
    await expect(jobExecution.run({id,userId:f.user.id,kind:'jellyfin.sync',attempts:1,purpose:'manual',started:performance.now(),checkpoints:0},
      ()=>syncJellyfinUser(f.user.id,f.connection.id,undefined,f.context))).rejects.toBeInstanceOf(JobYield);
    expect(interrupted).toHaveBeenCalledTimes(1);
    expect(f.requests.some(u=>u.searchParams.has('ids'))).toBe(false);
    expect(await db.select().from(s.providerItems).where(eq(s.providerItems.instanceId,f.instance.id))).toHaveLength(0);
    expect(await db.select().from(s.availability).where(eq(s.availability.connectionId,f.connection.id))).toHaveLength(0);
  } finally {interrupted.mockRestore();}
});


run('queued Jellyfin reads check current lease and server policy together on every dispatch',async()=>{
  const f=await fixture(),db=getDb(),id=crypto.randomUUID();
  const [instance]=await db.update(s.providerInstances).set({settings:{approved:true}}).where(eq(s.providerInstances.id,f.instance.id)).returning();
  const context={id,kind:'jellyfin.sync',userId:f.user.id,attempts:1,purpose:'scheduled' as const,started:performance.now(),checkpoints:0};
  await db.insert(s.outboxActions).values({id,kind:context.kind,userId:f.user.id,connectionId:f.connection.id,accountGeneration:f.connection.accountGeneration,state:'running',attempts:1,payload:{}});
  const captured:providerFetch.ProviderFetchConfig[]=[];
  const setup=spyOn(providerFetch,'createProviderTransport').mockImplementation(config=>async()=>{
    captured.push(config);
    return null;
  });
  try {
    await jobExecution.run(context,async()=>{
      const read=instanceTransport(instance);
      for(let i=0;i<5;i++)await read('/Items');
      expect(captured.every(c=>c.approved===false && c.allowedPorts?.length===0)).toBe(true);
      const cost=await importCost('queued Jellyfin read authority',async()=>{
        expect(await captured[0].beforeDispatch!()).toBe('job-policy-checked');
      });
      expect(cost).toBe(1);
      expect(captured[0].approved).toBe(true);
      // A new server has no row for its settings until one is changed. Its owner's library has to come in all the same.
      const [saved]=await getSql()`delete from system_settings where key='coast' returning value`;
      expect(await captured[0].beforeDispatch!()).toBe('job-policy-checked');
      await getSql()`insert into system_settings(key,value) values('coast',${saved.value}::jsonb)`;
      await getSql()`update system_settings set value=jsonb_set(value,'{serverAllowlist}','["other.invalid"]'::jsonb) where key='coast'`;
      await expect(captured[1].beforeDispatch!()).rejects.toThrow('allowlist');
      await getSql()`update system_settings set value=value-'serverAllowlist' where key='coast'`;
      await db.update(s.providerInstances).set({settings:{approved:false}}).where(eq(s.providerInstances.id,f.instance.id));
      await expect(captured[2].beforeDispatch!()).rejects.toBeInstanceOf(JobYield);
      await db.update(s.providerInstances).set({settings:{approved:true}}).where(eq(s.providerInstances.id,f.instance.id));
      await db.update(s.users).set({disabled:true}).where(eq(s.users.id,f.user.id));
      await expect(captured[3].beforeDispatch!()).rejects.toBeInstanceOf(JobYield);
      await db.update(s.users).set({disabled:false}).where(eq(s.users.id,f.user.id));
      await db.update(s.outboxActions).set({state:'cancelled'}).where(eq(s.outboxActions.id,id));
      await expect(captured[4].beforeDispatch!()).rejects.toBeInstanceOf(JobYield);
      expect(captured.slice(1).every(c=>c.approved===false)).toBe(true);
    });
  }finally{setup.mockRestore()}
});

run('unresolved shows skip repeat lookups until identity or local evidence changes',async()=>{
  const f=await fixture(),db=getDb(),id=()=>crypto.randomUUID().replaceAll('-','');
  const show={...f.items[0],Id:id(),Type:'Series',Name:'Pending show',ProviderIds:{Tmdb:'988833'}};
  const children=[1,2].map(number=>({...f.items[0],Id:id(),Type:'Episode',Name:'Pending episode',
    SeriesId:show.Id,ParentIndexNumber:1,IndexNumber:number,ProviderIds:undefined}));
  f.visible([show,...children]);
  let reads=0;
  const {ProviderHttpError}=await import('../src/lib/server/security/provider-fetch');
  const tmdb=new TmdbAdapter(async()=>{reads++;throw new ProviderHttpError(404)},'en-US','GB',id());
  const configured=spyOn(tmdbConnection,'getTmdb').mockResolvedValue(tmdb);
  const scan=()=>syncJellyfinUser(f.user.id,f.connection.id,undefined,f.context);
  try{
    await scan();
    expect(reads).toBe(1);
    await scan();
    expect(reads).toBe(1);
    expect(await db.select().from(s.availability).where(eq(s.availability.connectionId,f.connection.id))).toHaveLength(0);
    show.ProviderIds.Tmdb='988834';
    await scan();
    expect(reads).toBe(2);
    const local={id:crypto.randomUUID(),kind:'show' as const,title:show.Name};
    await db.insert(s.media).values(local);
    await db.insert(s.shows).values({mediaId:local.id});
    await seedTmdbCatalogue([{...local,tmdbId:show.ProviderIds.Tmdb}]);
    f.visible([show]);
    await scan();
    expect(reads).toBe(2);
    expect(await db.select().from(s.availability).where(eq(s.availability.connectionId,f.connection.id)))
      .toContainEqual(expect.objectContaining({mediaId:local.id,state:'available'}));
  }finally{configured.mockRestore()}
});

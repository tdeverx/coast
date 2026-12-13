import { expect, spyOn, test } from 'bun:test';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import { TraktAdapter, type TraktRecord } from '../src/lib/providers/trakt/adapter.server';
import { JellyfinAdapter } from '../src/lib/providers/jellyfin/adapter.server';
import { importTraktFromAdapter } from '../src/lib/sync/trakt-import.server';
import { exportTraktToAdapter } from '../src/lib/sync/trakt-export.server';
import * as syncValues from '../src/lib/sync/values.server';
import * as matching from '../src/lib/sync/trakt-import-match.server';
import { executeJellyfinUserState, syncJellyfinChanges } from '../src/lib/sync/jellyfin.server';
import { rebuildHistoryInTransaction, track } from '../src/lib/core/tracking/service.server';
import { jobExecution, JobYield } from '../src/lib/server/queue/execution';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const historyOnly = { history: true, progress: false, collection: false, ratings: false, watchlist: false, lists: false, scrobble: false };
let next = 97300000;
async function identityFixture(provider: 'trakt' | 'jellyfin') {
  const db = getDb(), base = next; next += 1000;
  const tag = crypto.randomUUID();
  const [user] = await db.insert(s.users).values({ username: `followup-${tag}` }).returning();
  const [instance] = await db.insert(s.providerInstances).values({ provider, name: tag, baseUrl: 'https://followup.fixture.invalid', serverIdentity: tag }).returning();
  const [connection] = await db.insert(s.providerConnections).values({ userId: user.id, instanceId: instance.id, externalUserId: tag, credentials: 'fixture',
    settings: provider === 'trakt' ? { traktSync: { import: { history: true }, export: {} } } : { importPlayback: true } }).returning();
  const movies = await Promise.all([0, 1, 2].map(index => ingestMetadata({ provider: 'tmdb', externalId: String(base + index), kind: 'movie', title: `Follow-up ${index}`,
    runtimeMinutes: 100, externalIds: { trakt: String(base + 100 + index) } })));
  const close = async () => {
    await db.delete(s.users).where(eq(s.users.id, user.id));
    await db.delete(s.providerInstances).where(eq(s.providerInstances.id, instance.id));
    await db.delete(s.works).where(inArray(s.works.id, movies.map(item => item.id)));
  };
  return { db, base, tag, user, instance, connection, movies, close };
}

run('Trakt scheduled follow-ups skip unchanged history and reconcile only one new play after a stable full census', async () => {
  const f = await identityFixture('trakt');
  let activity = '2025-01-01T00:00:00Z', matchCalls = 0;
  const record = (play: number, movie: number): TraktRecord => ({ id: f.base + 300 + play,
    watched_at: new Date(Date.UTC(2025, 0, play)).toISOString(), movie: { title: f.movies[movie].title, ids: { tmdb: f.base + movie, trakt: f.base + 100 + movie } } });
  let records = [record(1, 0), record(2, 1)], paths: string[] = [];
  const adapter = new TraktAdapter(async (path, init) => {
    expect(init?.method ?? 'GET').toBe('GET'); paths.push(path);
    if (path === '/sync/last_activities') return { all: activity, movies: { watched_at: activity }, episodes: { watched_at: '2025-01-01T00:00:00Z' } };
    const url = new URL(path, 'https://fixture.invalid');
    if (!['/sync/history','/sync/history/movies'].includes(url.pathname)) throw new Error(`Unexpected follow-up read: ${path}`);
    return url.searchParams.get('page') === '1' ? records : [];
  }, 'fixture');
  const original = matching.createTraktImportMatcher;
  const spy = spyOn(matching, 'createTraktImportMatcher').mockImplementation((...args) => {
    const match = original(...args); return record => { matchCalls++; return match(record); };
  });
  const sync = async () => {
    const [action] = await f.db.insert(s.outboxActions).values({ userId: f.user.id, connectionId: f.connection.id, kind: 'trakt.import', state: 'running', attempts: 1, payload: {} }).returning();
    for (let chunk = 0; chunk < 30; chunk++) {
      try { return await jobExecution.run({ id: action.id, userId: f.user.id, kind: action.kind, payload: {}, attempts: 1, purpose: 'scheduled', started: performance.now(), checkpoints: 0 },
        () => importTraktFromAdapter(f.user.id, f.connection.id, { adapter, sync: historyOnly })); }
      catch (error) { if (!(error instanceof JobYield)) throw error; }
    }
    throw new Error('Follow-up import failed to converge.');
  };
  const watches = () => f.db.select().from(s.trackingEvents).where(and(eq(s.trackingEvents.userId, f.user.id), eq(s.trackingEvents.action, 'watch'))).orderBy(asc(s.trackingEvents.mediaId));
  try {
    await sync(); const first = await watches(); expect(first).toHaveLength(2);
    const unrelated = (await f.db.select().from(s.trackingState).where(and(eq(s.trackingState.userId, f.user.id), eq(s.trackingState.mediaId, f.movies[1].id))))[0];
    paths = []; matchCalls = 0; await sync();
    expect(paths).toEqual(['/sync/last_activities']); expect(matchCalls).toBe(0); expect(await watches()).toEqual(first);
    paths = []; await Promise.all([sync(), sync()]);
    expect(paths).toEqual(['/sync/last_activities', '/sync/last_activities']); expect(await watches()).toEqual(first);
    activity = '2025-01-02T00:00:00Z'; records.push(record(3, 2)); paths = []; matchCalls = 0; await sync();
    expect(paths.some(path => path.startsWith('/sync/history?'))).toBe(false);
    expect(paths.filter(path => path.startsWith('/sync/history/movies?')).map(path => new URL(path, 'https://fixture.invalid').searchParams.get('page'))).toEqual(['1', '2']);
    expect(matchCalls).toBe(1); const added = await watches(); expect(added).toHaveLength(3);
    expect(added.filter(watch => watch.mediaId !== f.movies[2].id)).toEqual(first);
    expect((await f.db.select().from(s.trackingState).where(and(eq(s.trackingState.userId, f.user.id), eq(s.trackingState.mediaId, f.movies[1].id))))[0]).toEqual(unrelated);
    activity = '2025-01-03T00:00:00Z'; records = records.filter(item => item.id !== f.base + 301); paths = []; matchCalls = 0; await sync();
    expect(matchCalls).toBe(0); expect((await watches()).map(watch => watch.id).sort()).toEqual(added.filter(watch => watch.mediaId !== f.movies[0].id).map(watch => watch.id).sort());
    expect(paths.filter(path => path.startsWith('/sync/history?'))).toHaveLength(2);
    expect(paths.filter(path => path.startsWith('/sync/history/movies?'))).toHaveLength(2);
    // A replaced ID needs one full verification, but the new play should
    // only be matched once and the other movie must keep its original event.
    activity = '2025-01-04T00:00:00Z';
    records = [record(2, 1), record(4, 2)];
    paths = [];
    matchCalls = 0;
    await sync();
    expect(paths.filter(path => path.startsWith('/sync/history?'))).toHaveLength(2);
    expect(matchCalls).toBe(1);
    const replaced = await watches();
    expect(replaced).toHaveLength(2);
    expect(replaced.find(row => row.mediaId === f.movies[1].id)).toEqual(first.find(row => row.mediaId === f.movies[1].id));
    expect(replaced.find(row => row.mediaId === f.movies[2].id)?.occurredAt.toISOString()).toBe(records[1].watched_at);
    await sync();
    expect(await watches()).toEqual(replaced);
    console.info('FOLLOWUP_COST trakt history: unchanged=1 activity GET,0 history pages,0 matches; one add=2 history pages,1 match; one removal=2 scoped + 2 verification pages,0 matches.');
  } finally { spy.mockRestore(); await f.close(); }
});

run('scheduled whole-show changes share writes and rebuild parents without clearing collection', async () => {
  const f = await identityFixture('trakt');
  const sync = {...historyOnly, ratings:true};
  const ids: string[] = [];
  const series: TraktRecord[] = [];
  let day = 1, score = 0;
  const stamp = () => new Date(Date.UTC(2025,0,day)).toISOString();
  const adapter = new TraktAdapter(async (path,init) => {
    expect(init?.method ?? 'GET').toBe('GET');
    const url = new URL(path,'https://fixture.invalid');
    const stable = {watched_at:'2024-12-01T00:00:00Z', rated_at:'2024-12-01T00:00:00Z'};
    if (url.pathname === '/sync/last_activities') return {
      all:stamp(), movies:stable, seasons:stable, shows:stable,
      episodes:{watched_at:day===3 ? '2025-01-02T00:00:00.000Z' : stamp(), rated_at:stamp()},
    };
    if (url.pathname === '/sync/history') return score && url.searchParams.get('page')==='1' ? series : [];
    if (url.pathname === '/sync/ratings') return score && url.searchParams.get('page')==='1' ? series.map(({show,episode})=>({show,episode,rating:score,rated_at:stamp()})) : [];
    throw new Error('Unexpected whole-show endpoint');
  }, 'fixture');
  const finish = async () => {
    const [action] = await f.db.insert(s.outboxActions).values({ userId:f.user.id, connectionId:f.connection.id,
      accountGeneration:f.connection.accountGeneration, kind:'trakt.import', state:'running', attempts:1, payload:{} }).returning();
    for (let attempt=0; attempt<20; attempt++) {
      try {
        return await jobExecution.run({id:action.id,userId:f.user.id,kind:action.kind,payload:{},attempts:1,
          purpose:'scheduled',started:performance.now(),checkpoints:0},
          () => importTraktFromAdapter(f.user.id,f.connection.id,{adapter,sync}));
      } catch (error) { if (!(error instanceof JobYield)) throw error; }
    }
    throw new Error('Whole-show import failed to converge.');
  };
  const single = spyOn(syncValues,'reconcileProviderValue');
  try {
    await f.db.update(s.providerConnections).set({settings:{traktSync:{import:sync,export:{}}}})
      .where(eq(s.providerConnections.id,f.connection.id));
    const base = f.base+400;
    const show = await ingestMetadata({provider:'tmdb',externalId:String(base),kind:'show',title:'Series',externalIds:{trakt:String(base+1)}});
    ids.push(show.id);
    for (const seasonNumber of [1,2]) {
      const season = await ingestMetadata({provider:'tmdb',externalId:base+':season:'+seasonNumber,kind:'season',title:'Season',seasonNumber},{showId:show.id});
      ids.push(season.id);
      for (const number of [1,2,3]) {
        const leaf=base+10*seasonNumber+number;
        const episode = await ingestMetadata({provider:'tmdb',externalId:String(leaf),kind:'episode',title:'Episode',
          seasonNumber,episodeNumber:number,externalIds:{trakt:String(leaf+100)}},{showId:show.id,seasonId:season.id});
        ids.push(episode.id);
        await f.db.insert(s.trackingState).values({userId:f.user.id,mediaId:episode.id,collected:true});
        series.push({id:leaf+200,watched_at:'2025-01-02T00:00:00.000Z',show:{title:'Series',ids:{tmdb:base,trakt:base+1}},
          episode:{title:'Episode',season:seasonNumber,number,ids:{tmdb:leaf,trakt:leaf+100}}});
      }
    }
    await finish();
    const states = () => f.db.select().from(s.trackingState).where(eq(s.trackingState.userId,f.user.id));
    const ratings = () => f.db.select().from(s.ratings).where(eq(s.ratings.userId,f.user.id));
    day=2; score=8; await finish();
    const played = await states();
    expect(played.filter(row=>row.collected)).toHaveLength(6);
    expect(played.filter(row=>row.watched && row.playCount===1)).toHaveLength(9);
    expect(played.find(row=>row.mediaId===show.id)?.completedEpisodes).toBe(6);
    expect((await ratings()).filter(row=>row.value===4)).toHaveLength(6);
    day=3; score=6; await finish(); await finish();
    expect((await ratings()).filter(row=>row.value===3)).toHaveLength(6);
    expect((await states()).filter(row=>row.playCount===1)).toHaveLength(9);
    day=4; score=0; await finish();
    expect(await ratings()).toHaveLength(0);
    const cleared = await states();
    expect(cleared.filter(row=>row.collected)).toHaveLength(6);
    expect(cleared.every(row=>!row.watched && !row.playCount && !row.completedEpisodes && !row.lastWatchedAt)).toBe(true);
    expect(single).not.toHaveBeenCalled();
  } finally {
    single.mockRestore();
    await f.close();
    if (ids.length) await f.db.delete(s.works).where(inArray(s.works.id,ids));
  }
});

run('Trakt history delivery retries a lost response without adding a second remote play or touching another title', async () => {
  const f = await identityFixture('trakt'), remote: TraktRecord[] = [], writes: unknown[] = [], reads: string[] = [];
  const at = '2025-01-20T20:00:00.000Z'; let loseResponse = true;
  const adapter = new TraktAdapter(async (path, init) => {
    const url = new URL(path, 'https://fixture.invalid');
    if (init?.method === 'POST' && url.pathname === '/sync/history') {
      const payload = JSON.parse(String(init.body)); writes.push(payload);
      remote.push({ id: f.base + 500, watched_at: at, movie: { title: f.movies[0].title, ids: { trakt: f.base + 100 } } });
      if (loseResponse) { loseResponse = false; throw new TypeError('Synthetic response lost after remote commit'); }
      return { added: { movies: 1, episodes: 0 }, not_found: { movies: [], episodes: [] } };
    }
    if (url.pathname === `/search/trakt/${f.base + 100}`) return [{ type: 'movie', movie: { title: f.movies[0].title, ids: { trakt: f.base + 100, tmdb: f.base } } }];
    reads.push(path);
    if (url.pathname === `/sync/history/movies/${f.base + 100}`) return url.searchParams.get('page') === '1' ? remote : [];
    throw new Error(`Unexpected delivery endpoint: ${path}`);
  }, 'fixture');
  const send = () => exportTraktToAdapter(f.user.id, { mediaId: f.movies[0].id, category: 'history', occurredAt: at }, { adapter, sync: historyOnly });
  try {
    await expect(send()).rejects.toThrow('Synthetic response lost');
    await send(); await send();
    expect(writes).toHaveLength(1); expect(remote).toHaveLength(1); expect(reads.map(path => new URL(path, 'https://fixture.invalid').searchParams.get('page'))).toEqual(['1','1','2','1','2']);
    expect(writes[0]).toEqual({ movies: [{ ids: { trakt: f.base + 100 }, watched_at: at }] });
    expect(await f.db.select().from(s.trackingEvents).where(eq(s.trackingEvents.userId, f.user.id))).toHaveLength(0);
    console.info('FOLLOWUP_COST trakt outbound history: lost-response+retry+repeat=5 exact-title history GETs including terminal pages plus identity verification,1 POST,1 remote play.');
  } finally { await f.close(); }
});

run('Jellyfin targeted follow-ups import one change once, isolate an unavailable item and never scan unrelated IDs', async () => {
  const f = await identityFixture('jellyfin'), ids = ['a', 'b', 'c'].map(char => char.repeat(32));
  let present = true, favourite = false, played = false; const paths: string[] = [];
  const adapter = new JellyfinAdapter(async path => {
    paths.push(path); const url = new URL(path, 'https://fixture.invalid');
    if (url.pathname === '/System/Info/Public') return { Id: f.tag, ServerName: 'Fixture', ProductName: 'Jellyfin Server', Version: '10.11.0' };
    if (url.pathname === '/Items' && url.searchParams.has('ids')) {
      expect(url.searchParams.get('ids')).toBe(ids[0]);
      const items = present ? [{ Id: ids[0], Name: f.movies[0].title, Type: 'Movie', ProviderIds: { Tmdb: String(f.base) },
        UserData: { Played: played, PlayCount: Number(played), IsFavorite: favourite, PlaybackPositionTicks: 0, LastPlayedDate: played ? '2025-01-20T20:00:00Z' : undefined } }] : [];
      return { Items: items, TotalRecordCount: items.length, StartIndex: 0 };
    }
    throw new Error(`A targeted follow-up attempted an unexpected request: ${path}`);
  }, f.user.id, 'fixture');
  const context = { adapter, connection: f.connection, instance: f.instance };
  const sync = () => syncJellyfinChanges(f.user.id, f.connection.id, 'user', { video: [ids[0]], music: [] }, context);
  try {
    for (let index = 0; index < ids.length; index++) {
      const [item] = await f.db.insert(s.providerItems).values({ instanceId: f.instance.id, mediaId: f.movies[index].id, kind: 'movie', externalId: ids[index] }).returning();
      await f.db.insert(s.availability).values({ userId: f.user.id, connectionId: f.connection.id, providerItemId: item.id, mediaId: f.movies[index].id, sourceId: 'default', state: 'available' });
    }
    await sync(); const other = await f.db.select().from(s.availability).where(and(eq(s.availability.connectionId, f.connection.id), inArray(s.availability.mediaId, f.movies.slice(1).map(item => item.id))));
    played = true; favourite = true; await sync();
    const watched = await f.db.select().from(s.trackingEvents).where(and(eq(s.trackingEvents.userId, f.user.id), eq(s.trackingEvents.action, 'watch')));
    expect(watched).toHaveLength(1);
    await Promise.all([sync(), sync()]); expect(await f.db.select().from(s.trackingEvents).where(and(eq(s.trackingEvents.userId, f.user.id), eq(s.trackingEvents.action, 'watch')))).toEqual(watched);
    const reconcile = spyOn(syncValues, 'reconcileProviderValue');
    try {
      favourite = false; await sync();
      expect(reconcile).not.toHaveBeenCalled();
      const [receipt] = await f.db.select().from(s.syncValues).where(and(eq(s.syncValues.connectionId,f.connection.id),
        eq(s.syncValues.mediaId,f.movies[0].id),eq(s.syncValues.category,'favourite')));
      expect(receipt).toMatchObject({remote:{value:false},agreed:{value:false},conflict:false});
    } finally { reconcile.mockRestore(); }
    expect((await f.db.select().from(s.trackingState).where(and(eq(s.trackingState.userId, f.user.id), eq(s.trackingState.mediaId, f.movies[0].id))))[0].favourite).toBe(false);
    present = false; await sync();
    expect((await f.db.select().from(s.availability).where(and(eq(s.availability.connectionId, f.connection.id), eq(s.availability.mediaId, f.movies[0].id))))[0].state).toBe('unavailable');
    expect(await f.db.select().from(s.availability).where(and(eq(s.availability.connectionId, f.connection.id), inArray(s.availability.mediaId, f.movies.slice(1).map(item => item.id))))).toEqual(other);
    expect(paths.filter(path => path.startsWith('/Items?'))).toHaveLength(6);
    console.info('FOLLOWUP_COST jellyfin inbound: each observed-ID follow-up=1 targeted Items GET; repeat=0 duplicate watches; removal leaves 2 unrelated availability records unchanged.');
  } finally { await f.close(); }
});

run('Jellyfin favourite delivery retries after remote commit, suppresses repeats and ignores a superseded local edit', async () => {
  const f = await identityFixture('jellyfin'), externalId = 'd'.repeat(32), paths: string[] = []; let remote = false, writes = 0, fail = true;
  const adapter = new JellyfinAdapter(async (path, init) => {
    paths.push(path); const url = new URL(path, 'https://fixture.invalid');
    if (url.pathname === '/System/Info/Public') return { Id: f.tag, ServerName: 'Fixture', ProductName: 'Jellyfin Server', Version: '10.11.0' };
    if (url.pathname === `/Users/${f.tag}/Items/${externalId}`) return { Id: externalId, Name: 'Fixture', Type: 'Movie', UserData: { Played: false, PlayCount: 0, IsFavorite: remote, PlaybackPositionTicks: 0 } };
    if (url.pathname === `/UserFavoriteItems/${externalId}`) {
      writes++; remote = init?.method !== 'DELETE';
      if (fail) { fail = false; throw new TypeError('Synthetic favourite response lost'); }
      return { IsFavorite: remote };
    }
    throw new Error(`Unexpected favourite delivery: ${path}`);
  }, f.user.id, 'fixture');
  const context = { adapter, instance: f.instance, connection: f.connection };
  const deliver = (value: boolean) => executeJellyfinUserState(f.user.id, f.connection.id, { mediaId: f.movies[0].id, field: 'favourite', value }, context);
  try {
    const [item] = await f.db.insert(s.providerItems).values({ instanceId: f.instance.id, mediaId: f.movies[0].id, externalId, kind: 'movie' }).returning();
    await f.db.insert(s.availability).values({ userId: f.user.id, connectionId: f.connection.id, providerItemId: item.id, mediaId: f.movies[0].id, sourceId: 'default', state: 'available' });
    await track(f.user.id, { mediaId: f.movies[0].id, action: 'favourite', value: true });
    await expect(deliver(true)).rejects.toThrow('Synthetic favourite response lost');
    await deliver(true); await deliver(true); expect(writes).toBe(1); expect(remote).toBe(true);
    await track(f.user.id, { mediaId: f.movies[0].id, action: 'favourite', value: false });
    await deliver(true); expect(writes).toBe(1); // An older queued value cannot overwrite the newer local edit.
    await deliver(false); await deliver(false); expect(writes).toBe(2); expect(remote).toBe(false);
    expect((await f.db.select().from(s.syncValues).where(and(eq(s.syncValues.connectionId, f.connection.id), eq(s.syncValues.mediaId, f.movies[0].id), eq(s.syncValues.category, 'favourite'))))[0]).toMatchObject({ agreed: { value: false }, remote: { value: false }, conflict: false });
    console.info('FOLLOWUP_COST jellyfin outbound favourite: add+lost-response retry+repeat+stale edit+remove+repeat=2 writes, no stale write.');
  } finally { await f.close(); }
});

run('Jellyfin progress acknowledges equal millisecond positions without rewriting, including lost-response retries and zero resets', async () => {
  const f = await identityFixture('jellyfin'), externalId = 'e'.repeat(32), ticks: number[] = [];
  let position = 0, loseResponse = true;
  const adapter = new JellyfinAdapter(async (path, init) => {
    const url = new URL(path, 'https://fixture.invalid');
    if (url.pathname === '/System/Info/Public') return { Id: f.tag, ServerName: 'Fixture', ProductName: 'Jellyfin Server', Version: '10.11.0' };
    if (url.pathname === `/Users/${f.tag}/Items/${externalId}`) return { Id: externalId, Name: 'Fixture', Type: 'Movie', UserData: { Played: false, PlayCount: 0, IsFavorite: false, PlaybackPositionTicks: position * 10000000 } };
    if (url.pathname === `/UserItems/${externalId}/UserData` && init?.method === 'POST') {
      const body = JSON.parse(String(init.body)); expect(Object.keys(body)).toEqual(['PlaybackPositionTicks']);
      ticks.push(body.PlaybackPositionTicks); position = body.PlaybackPositionTicks / 10000000;
      if (loseResponse) { loseResponse = false; throw new TypeError('Synthetic progress response lost'); }
      return {};
    }
    throw new Error(`Unexpected progress delivery: ${path}`);
  }, f.user.id, 'fixture');
  const context = { adapter, instance: f.instance, connection: f.connection };
  const deliver = (value: number) => executeJellyfinUserState(f.user.id, f.connection.id, { mediaId: f.movies[0].id, field: 'progress', value, durationSeconds: 6000 }, context);
  try {
    const [item] = await f.db.insert(s.providerItems).values({ instanceId: f.instance.id, mediaId: f.movies[0].id, externalId, kind: 'movie' }).returning();
    await f.db.insert(s.availability).values({ userId: f.user.id, connectionId: f.connection.id, providerItemId: item.id, mediaId: f.movies[0].id, sourceId: 'default', state: 'available' });
    await track(f.user.id, { mediaId: f.movies[0].id, action: 'progress', positionSeconds: 300.123, durationSeconds: 6000, acknowledged: true });
    await expect(deliver(300.123)).rejects.toThrow('Synthetic progress response lost');
    await deliver(300.123); await deliver(300.123); expect(ticks).toEqual([3001230000]);
    position = 300.12304; await deliver(300.123); expect(ticks).toHaveLength(1);
    await track(f.user.id, { mediaId: f.movies[0].id, action: 'progress', positionSeconds: 0, durationSeconds: 6000, acknowledged: true });
    await deliver(300.123); expect(ticks).toHaveLength(1);
    await deliver(0); await deliver(0); expect(ticks).toEqual([3001230000, 0]);
    expect((await f.db.select().from(s.syncValues).where(and(eq(s.syncValues.connectionId, f.connection.id), eq(s.syncValues.mediaId, f.movies[0].id), eq(s.syncValues.category, 'progress'))))[0]).toMatchObject({ agreed: { positionSeconds: 0, durationSeconds: 6000 }, conflict: false });
    console.info('FOLLOWUP_COST jellyfin outbound progress: add+lost-response retry+repeat+sub-ms drift+stale edit+reset+repeat=2 writes; equal positions=0 writes.');
  } finally { await f.close(); }
});

run('history rebuild retains the last title and every repeat beyond a dense event window', async () => {
  const f = await identityFixture('trakt');
  const works = await f.db.insert(s.works).values(Array.from({length:101}, () => ({
    kind:'movie' as const, category:'screen',
  }))).returning({id:s.works.id});
  const ids = works.map(row => row.id).sort();
  try {
    const play = (mediaId:string) => ({userId:f.user.id,mediaId,action:'watch' as const,rewatch:true});
    await f.db.insert(s.trackingEvents).values(Array.from({length:1801}, () => play(ids[0])));
    await f.db.insert(s.trackingEvents).values(play(ids[100]));
    await f.db.transaction(tx => rebuildHistoryInTransaction(tx, f.user.id, ids));
    const rows = await f.db.select().from(s.trackingState)
      .where(eq(s.trackingState.userId,f.user.id)).orderBy(asc(s.trackingState.mediaId));
    expect(rows).toHaveLength(101);
    expect(rows[0]).toMatchObject({watched:true,playCount:1801});
    expect(rows[99]).toMatchObject({watched:false,playCount:0});
    expect(rows[100]).toMatchObject({watched:true,playCount:1});
  } finally {
    await f.close();
    await f.db.delete(s.works).where(inArray(s.works.id,ids));
  }
});

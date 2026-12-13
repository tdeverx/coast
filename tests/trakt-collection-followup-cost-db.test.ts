import { expect, spyOn, test } from 'bun:test';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import { TraktAdapter, type TraktRecord } from '../src/lib/providers/trakt/adapter.server';
import { importTraktFromAdapter } from '../src/lib/sync/trakt-import.server';
import * as matching from '../src/lib/sync/trakt-import-match.server';
import * as values from '../src/lib/sync/values.server';
import { jobExecution, JobYield } from '../src/lib/server/queue/execution';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const sync = { history: false, progress: false, collection: true, ratings: false, watchlist: false, lists: false, scrobble: false };
let next = 97600000;
async function fixture(category: 'collection' | 'ratings' | 'watchlist' | 'both' = 'collection', count = 40, pageCap = 100) {
  const feeds = category === 'both' ? { collection: true, ratings: true } : { [category]: true };
  const preferences = { ...sync, collection: false, ...feeds };
  const db = getDb(), base = next; next += 1000;
  const [user] = await db.insert(s.users).values({ username: `collection-cost-${crypto.randomUUID()}` }).returning();
  const [instance] = await db.insert(s.providerInstances).values({ provider: 'trakt', name: 'Collection follow-up cost', baseUrl: 'https://collection-cost.fixture.invalid' }).returning();
  const [connection] = await db.insert(s.providerConnections).values({ userId: user.id, instanceId: instance.id, externalUserId: String(base),
    settings: { traktSync: { import: feeds, export: {} } } }).returning();
  const movies: Awaited<ReturnType<typeof ingestMetadata>>[] = [];
  for (let index = 0; index < count; index++) movies.push(await ingestMetadata({ provider: 'tmdb', externalId: String(base + index), kind: 'movie',
    title: `Collection cost ${index}`, externalIds: { trakt: String(base + 100 + index) } }));
  let records: TraktRecord[] = movies.map((movie, index) => ({ movie: { title: movie.title, ids: { tmdb: base + index, trakt: base + 100 + index } }, collected_at: '2025-01-20T20:00:00.000Z' }));
  const paths: string[] = [];
  let duringRead: (() => Promise<void>) | undefined;
  let stamp = Date.UTC(2025, 0, 1), moviesOnly = false, episodesOnly = false;
  const adapter = new TraktAdapter(async (path, init) => {
    expect(init?.method ?? 'GET').toBe('GET'); paths.push(path);
    const url = new URL(path, 'https://fixture.invalid');
    if (url.pathname === '/sync/last_activities') {
      const all = new Date(stamp).toISOString();
      const fields = { collected_at: all, rated_at: all };
      const movies = moviesOnly ? { collected_at: new Date(stamp+1000).toISOString(), rated_at: new Date(stamp+1000).toISOString() } : fields;
      const episodes = episodesOnly ? { ...fields, collected_at:new Date(stamp+1000).toISOString() } : fields;
      return { all, movies, shows: fields, episodes, seasons: fields };
    }
    if (url.pathname === '/sync/ratings/movies') {
      if (url.searchParams.get('page') === '1') return records;
      await duringRead?.();
      return [];
    }
    if (url.pathname === '/sync/ratings' || url.pathname === '/sync/watchlist') return url.searchParams.get('page') === '1' ? records : [];
    if (url.pathname === '/sync/collection/movies') {
      const page = Number(url.searchParams.get('page'));
      const size = Math.min(pageCap, Number(url.searchParams.get('limit')));
      return records.slice((page-1)*size,page*size);
    }
    if (url.pathname === '/sync/collection/episodes') return [];
    throw new Error(`Unexpected collection cost endpoint: ${path}`);
  }, 'fixture');
  const finish = async (purpose: 'scheduled' | 'manual' = 'scheduled') => {
    const [action] = await db.insert(s.outboxActions).values({ userId: user.id, connectionId: connection.id, accountGeneration: connection.accountGeneration,
      kind: 'trakt.import', payload: {}, state: 'running', attempts: 1 }).returning();
    for (let chunk = 0; chunk < 30; chunk++) {
      try { return await jobExecution.run({ id: action.id, userId: user.id, kind: action.kind, payload: {}, purpose, attempts: 1, started: performance.now(), checkpoints: 0 },
        () => importTraktFromAdapter(user.id, connection.id, { adapter, sync: preferences })); }
      catch (error) { if (!(error instanceof JobYield)) throw error; }
    }
    throw new Error('Collection cost fixture failed to converge.');
  };
  return { db, user, connection, movies, paths, finish, editEpisodes() { episodesOnly = true; }, beforeEnd(fn: () => Promise<void>) { duringRead = fn; }, editMovies(value: TraktRecord[]) { records = value; moviesOnly = true; }, setRecords(value: TraktRecord[]) { records = value; stamp += 1000; }, records: () => records,
    async close() { await db.delete(s.users).where(eq(s.users.id, user.id)); await db.delete(s.providerInstances).where(eq(s.providerInstances.id, instance.id));
      await db.delete(s.works).where(inArray(s.works.id, movies.map(movie => movie.id))); } };
}

run('unchanged staged collection follow-up reports actual matching, reconciliation and SQL cost without replaying personal events', async () => {
  const f = await fixture();
  const session = (f.db as unknown as { session: { logger: unknown; options: { logger: unknown } } }).session;
  const originalLogger = session.logger, originalOptions = session.options.logger;
  const queries: string[] = []; let matches = 0, reconciles = 0, reconcileQueries = 0;
  const logger = { logQuery(query: string) { queries.push(query); } };
  const originalMatch = matching.createTraktImportMatcher, originalReconcile = values.reconcileProviderValue;
  const matchSpy = spyOn(matching, 'createTraktImportMatcher').mockImplementation((...args) => {
    const match = originalMatch(...args);
    return Object.assign((record: TraktRecord) => { matches++; return match(record); }, { prepare: match.prepare });
  });
  const reconcileSpy = spyOn(values, 'reconcileProviderValue').mockImplementation(async (...args) => {
    reconciles++; const start = queries.length;
    try { return await originalReconcile(...args); } finally { reconcileQueries += queries.length - start; }
  });
  const measure = async (phase: string) => {
    matches = 0; reconciles = 0; reconcileQueries = 0; queries.length = 0; f.paths.length = 0;
    session.logger = logger; session.options.logger = logger;
    let result: Awaited<ReturnType<typeof f.finish>>;
    try { result = await f.finish(); } finally { session.logger = originalLogger; session.options.logger = originalOptions; }
    const cost = { phase, records: f.records().length, matches, reconciles, reconcileQueries, sql: queries.length,
      valueUpserts: queries.filter(query => query.startsWith('insert into "sync_values"')).length,
      projectionChecks: queries.filter(query => query.startsWith('select ') && query.includes('"collection_projection_entries"')).length,
      providerGets: f.paths.length };
    console.info('TRAKT_COLLECTION_FOLLOWUP_COST ' + JSON.stringify(cost));
    return { result: result!, cost };
  };
  try {
    const first = await measure('initial'); expect(first.cost.matches).toBe(40); expect(first.cost.reconciles).toBe(0); expect(first.result.imported).toBe(40);
    const states = await f.db.select().from(s.trackingState).where(eq(s.trackingState.userId, f.user.id)).orderBy(asc(s.trackingState.mediaId));
    expect(states).toHaveLength(40); expect(states.every(state => state.collected)).toBe(true);
    const events = await f.db.select().from(s.trackingEvents).where(eq(s.trackingEvents.userId, f.user.id)).orderBy(asc(s.trackingEvents.id));
    const repeated = await measure('unchanged'); expect(repeated.result.imported).toBe(0);
    expect(repeated.cost.matches).toBe(0); expect(repeated.cost.reconciles).toBe(0);
    expect(repeated.cost.valueUpserts).toBe(0);
    expect(f.paths).toEqual(['/sync/last_activities']);
    expect(await f.db.select().from(s.trackingState).where(eq(s.trackingState.userId, f.user.id)).orderBy(asc(s.trackingState.mediaId))).toEqual(states);
    expect(await f.db.select().from(s.trackingEvents).where(eq(s.trackingEvents.userId, f.user.id)).orderBy(asc(s.trackingEvents.id))).toEqual(events);
    // Removing a genuine observation must still reconcile its absence after complete coverage.
    const original = f.records();
    f.setRecords(original.slice(1));
    const removal = await measure('one-removal');
    expect(removal.cost.matches).toBe(0); expect(removal.cost.reconciles).toBe(0);
    expect((await f.db.select().from(s.trackingState).where(and(eq(s.trackingState.userId, f.user.id), eq(s.trackingState.mediaId, f.movies[0].id))))[0].collected).toBe(false);
    expect((await f.db.select().from(s.trackingState).where(eq(s.trackingState.userId, f.user.id))).filter(state => state.collected)).toHaveLength(39);
    f.setRecords(original);
    const addition = await measure('one-addition');
    expect(addition.cost.matches).toBe(1);
    expect(addition.cost.reconciles).toBe(0);
    expect(addition.result.imported).toBe(1);
    // This fixture counts importer statements only. Leave room for worker
    // checkpoints but catch a return to one query per unchanged title.
    expect(repeated.cost.sql).toBeLessThanOrEqual(4);
    expect(Math.max(removal.cost.sql,addition.cost.sql)).toBeLessThan(40);
    expect((await f.db.select().from(s.trackingState).where(eq(s.trackingState.userId, f.user.id))).filter(state => state.collected)).toHaveLength(40);
    const originalIds = new Set(events.map(event => event.id));
    const changes = (await f.db.select().from(s.trackingEvents).where(eq(s.trackingEvents.userId, f.user.id)))
      .filter(event => !originalIds.has(event.id));
    expect(changes).toHaveLength(2);
    for (const value of [false, true]) {
      expect(changes).toContainEqual(expect.objectContaining({
        action: 'collect', mediaId: f.movies[0].id, source: 'trakt', value,
      }));
    }
  } finally { session.logger = originalLogger; session.options.logger = originalOptions; matchSpy.mockRestore(); reconcileSpy.mockRestore(); await f.close(); }
});

run('one verified miss keeps the other collection receipts batched and blocks absence cleanup', async () => {
  const f = await fixture();
  const original = matching.createTraktImportMatcher;
  const missing = f.records()[12].movie!.ids.trakt;
  const matchSpy = spyOn(matching, 'createTraktImportMatcher').mockImplementation((...args) => {
    const match = original(...args);
    return Object.assign((record: TraktRecord) => record.movie?.ids.trakt === missing
      ? Promise.resolve(null) : match(record), { prepare: match.prepare });
  });
  const reconcileSpy = spyOn(values, 'reconcileProviderValue');
  try {
    const result = await f.finish();
    expect(result.imported).toBe(39);
    expect(result.unmatched).toBe(1);
    expect(reconcileSpy).not.toHaveBeenCalled();
    f.paths.length = 0;
    await f.finish();
    expect(f.paths).toEqual(['/sync/last_activities']);
    await f.db.update(s.syncCheckpoints).set({updatedAt: new Date(Date.now()-5*3600_000)})
      .where(eq(s.syncCheckpoints.connectionId, f.connection.id));
    expect((await f.finish()).unmatched).toBe(1);
    expect(f.paths.some(path => path.startsWith('/sync/collection/movies'))).toBe(true);
    f.setRecords(f.records().slice(1));
    await f.finish();
    const states = await f.db.select().from(s.trackingState).where(eq(s.trackingState.userId, f.user.id));
    expect(states.filter(state => state.collected)).toHaveLength(39);
    expect(states.some(state => state.mediaId === f.movies[12].id)).toBe(false);
    expect(states.find(state => state.mediaId === f.movies[0].id)?.collected).toBe(true);
  } finally { matchSpy.mockRestore(); reconcileSpy.mockRestore(); await f.close(); }
});

run('generated collection projections remain outside imported collection state', async () => {
  const f = await fixture();
  try {
    const generated = f.movies[0];
    await f.db.insert(s.collectionProjectionEntries).values({ accountId: f.connection.syncAccountId!, workId: generated.id, attribution: 'coast-added', remote: {} });
    await f.finish(); await f.finish();
    expect(await f.db.select().from(s.trackingState).where(and(eq(s.trackingState.userId, f.user.id), eq(s.trackingState.mediaId, generated.id)))).toHaveLength(0);
    expect(await f.db.select().from(s.syncValues).where(and(eq(s.syncValues.connectionId, f.connection.id), eq(s.syncValues.mediaId, generated.id), eq(s.syncValues.category, 'collection')))).toHaveLength(0);
    expect((await f.db.select().from(s.trackingState).where(eq(s.trackingState.userId, f.user.id))).filter(state => state.collected)).toHaveLength(39);
  } finally { await f.close(); }
});


run('a rating delta reconciles only changed titles, including local edits under an unchanged provider clock', async () => {
  const f = await fixture('ratings');
  const spy = spyOn(values, 'reconcileProviderValue');
  try {
    const records = f.records().map(({ movie }) => ({ movie, rating: 7, rated_at: '2025-01-20T20:00:00.000Z' }));
    f.setRecords(records);
    expect((await f.finish()).imported).toBe(records.length);
    expect(spy).not.toHaveBeenCalled();
    f.paths.length = 0;
    await f.finish();
    expect(f.paths).toEqual(['/sync/last_activities']);
    expect(spy).not.toHaveBeenCalled();

    records[4].rating = 9;
    await f.db.update(s.ratings).set({ value: 2, source: 'coast' }).where(and(
      eq(s.ratings.userId, f.user.id), eq(s.ratings.mediaId, f.movies[7].id)));
    await f.finish();
    expect(spy.mock.calls.map(args => args[2])).toEqual([f.movies[4].id, f.movies[7].id]);
    const ratings = await f.db.select().from(s.ratings).where(eq(s.ratings.userId, f.user.id));
    expect(ratings.find(r => r.mediaId === f.movies[4].id)?.value).toBe(4.5);
    expect(ratings.find(r => r.mediaId === f.movies[7].id)?.value).toBe(2);
  } finally { spy.mockRestore(); await f.close(); }
});

run('an unchanged watchlist can skip positives without losing the removal census', async () => {
  const f = await fixture('watchlist');
  const spy = spyOn(values, 'reconcileProviderValue');
  try {
    const records = f.records().map(({ movie }) => ({ movie, listed_at: '2025-01-20T20:00:00.000Z' }));
    f.setRecords(records);
    expect((await f.finish()).imported).toBe(records.length);
    spy.mockClear();
    f.setRecords(records.slice(1));
    await f.finish();
    expect(spy.mock.calls.map(args => args[2])).toEqual([f.movies[0].id]);
    const state = await f.db.select().from(s.trackingState).where(eq(s.trackingState.userId, f.user.id));
    expect(state.filter(row => row.watchlist)).toHaveLength(records.length - 1);
  } finally { spy.mockRestore(); await f.close(); }
});

run('scheduled reads expire from the real observation, manual reads bypass reuse and account generation isolates hints', async () => {
  const f = await fixture();
  const hint = and(eq(s.syncCheckpoints.connectionId,f.connection.id),eq(s.syncCheckpoints.kind,'trakt-read-v1:collection'));
  const checkpoint = async () => (await f.db.select().from(s.syncCheckpoints).where(hint))[0];
  const fetched = () => f.paths.some(path=>path.startsWith('/sync/collection/movies'));
  try {
    await f.finish();
    const original = await checkpoint();
    expect(original.completedAt).toBeNull();
    expect(original.scanId).toBe(f.connection.accountGeneration);
    f.paths.length = 0;
    await f.finish();
    expect(fetched()).toBe(false);
    expect(await checkpoint()).toEqual(original);
    await f.finish('manual');
    expect(fetched()).toBe(true);
    for (const change of [
      { updatedAt: new Date(Date.now() - 25 * 3600_000) },
      { scanId: crypto.randomUUID() },
      { cursor: '{broken' },
      { cursor: 'null' },
    ]) {
      f.paths.length = 0;
      await f.db.update(s.syncCheckpoints).set(change).where(hint);
      await f.finish();
      expect(fetched()).toBe(true);
    }
  } finally { await f.close(); }
});


run('movie-only edits retain the full check deadline and isolate removals to the changed branch', async () => {
  for (const category of ['ratings','collection'] as const) {
    const f = await fixture(category);
    try {
      const records = f.records().map(row => category === 'ratings' ? {movie:row.movie,rating:8} : row);
      f.setRecords(records);
      await f.finish();
      const hint = async () => (await f.db.select().from(s.syncCheckpoints).where(and(eq(s.syncCheckpoints.connectionId,f.connection.id),
        eq(s.syncCheckpoints.kind,'trakt-read-v1:'+category))))[0];
      const baseline = await hint();
      f.paths.length=0;
      f.editMovies(records.slice(1));
      await f.finish();
      // One opening poll covers discovery and staging. The closing poll
      // must still follow the terminal page before an absence can be used.
      expect(f.paths[0]).toBe('/sync/last_activities');
      expect(f.paths[1].split('?')[0]).toBe(`/sync/${category}/movies`);
      expect(f.paths.at(-1)).toBe('/sync/last_activities');
      expect(f.paths.filter(path=>!path.includes('last_activities')).map(path=>path.split('?')[0]))
        .toEqual([`/sync/${category}/movies`,`/sync/${category}/movies`]);
      expect((await hint()).updatedAt).toEqual(baseline.updatedAt);
      const [removed]=await f.db.select().from(s.syncValues).where(and(eq(s.syncValues.connectionId,f.connection.id),
        eq(s.syncValues.category,category),eq(s.syncValues.mediaId,f.movies[0].id)));
      expect(removed.remote.value).toBe(category==='ratings'?null:false);
      f.paths.length=0;
      await f.finish();
      expect(f.paths).toEqual(['/sync/last_activities']);
    } finally { await f.close(); }
  }
});

run('rating changes cross the 40-title window before reconciling removals and preserve unchanged scores', async () => {
  const f = await fixture('ratings', 45);
  const spy = spyOn(values, 'reconcileProviderValue');
  try {
    const rows = f.records().map(({movie}) => ({movie, rating: 6}));
    f.setRecords(rows.slice(0,-1));
    await f.finish();
    spy.mockClear();
    f.editMovies([...rows.slice(1,41).map(row => ({...row, rating:9})), ...rows.slice(41)]);
    await f.finish();
    expect(spy).not.toHaveBeenCalled();
    const ratings = await f.db.select().from(s.ratings).where(eq(s.ratings.userId, f.user.id));
    expect(ratings).toHaveLength(rows.length-1);
    expect(ratings.find(row => row.mediaId === f.movies[0].id)).toBeUndefined();
    expect(ratings.find(row => row.mediaId === f.movies[1].id)?.value).toBe(4.5);
    expect(ratings.filter(row => row.value === 4.5)).toHaveLength(40);
    expect(ratings.filter(row => row.value === 3)).toHaveLength(4);
    f.paths.length = 0;
    await f.finish();
    expect(f.paths).toEqual(['/sync/last_activities']);
  } finally { spy.mockRestore(); await f.close(); }
});

run('a local edit during movie pagination prevents a competing batch deletion', async () => {
  const f = await fixture('ratings');
  const spy = spyOn(values, 'reconcileProviderValue');
  try {
    const rows = f.records().map(({movie}) => ({movie, rating: 6}));
    f.setRecords(rows);
    await f.finish();
    const target = f.movies[0].id;
    const key = and(eq(s.ratings.userId,f.user.id),eq(s.ratings.mediaId,target));
    f.beforeEnd(async () => {
      await f.db.update(s.ratings).set({source:'coast',value:5}).where(key);
    });
    spy.mockClear();
    f.editMovies(rows.slice(1).map(row => ({...row, rating:8})));
    await f.finish();
    expect(spy.mock.calls.map(args => args[2])).toEqual([target]);
    const updated = await f.db.select().from(s.ratings).where(and(eq(s.ratings.userId,f.user.id),eq(s.ratings.value,4)));
    expect(updated).toHaveLength(rows.length-1);
    const [rating] = await f.db.select().from(s.ratings).where(key);
    expect(rating?.value).toBe(5);
    const [baseline] = await f.db.select().from(s.syncValues).where(and(
      eq(s.syncValues.connectionId,f.connection.id),eq(s.syncValues.mediaId,target),eq(s.syncValues.category,'ratings')));
    expect(baseline?.conflict).toBe(true);
  } finally { spy.mockRestore(); await f.close(); }
});

run('an episode-only collection refresh never scans or uncollects movies', async () => {
  const f = await fixture();
  try {
    await f.finish();
    f.paths.length = 0;
    f.editEpisodes();
    await f.finish();
    expect(f.paths.filter(path=>!path.includes('last_activities')).map(path=>path.split('?')[0]))
      .toEqual(['/sync/collection/episodes']);
    const tracked = await f.db.select().from(s.trackingState).where(eq(s.trackingState.userId,f.user.id));
    expect(tracked.filter(row=>row.collected)).toHaveLength(f.movies.length);
    f.paths.length=0;
    await f.finish();
    expect(f.paths).toEqual(['/sync/last_activities']);
  } finally { await f.close(); }
});

run('a capped collection keeps later pages and only removes confirmed absences', async () => {
  const f = await fixture('collection', 6, 2);
  try {
    await f.finish();
    f.paths.length = 0;
    f.editMovies(f.records().slice(1));
    await f.finish();
    const pages = f.paths.filter(path => path.startsWith('/sync/collection/')).map(path => new URL(path,'https://fixture.invalid'));
    expect(pages.map(url => url.searchParams.get('page'))).toEqual(['1','2','3','4']);
    expect(pages.every(url => url.searchParams.get('limit') === '250')).toBe(true);
    const rows = await f.db.select().from(s.trackingState).where(eq(s.trackingState.userId,f.user.id));
    expect(new Set(rows.filter(row => row.collected).map(row => row.mediaId))).toEqual(new Set(f.movies.slice(1).map(movie => movie.id)));
  } finally { await f.close(); }
});

run('grouped ratings and collection reject a stale absence, then settle an empty snapshot together', async () => {
  const f = await fixture('both', 2);
  try {
    const titles = f.records().map(row => ({...row,rating:8}));
    f.setRecords(titles);
    await f.finish();
    // The first feed has finished when the missing movie comes back.
    let restored = false;
    f.beforeEnd(async () => {
      if (restored) return;
      restored = true;
      f.setRecords(titles);
    });
    f.editMovies(titles.slice(1));
    await f.finish();
    expect(restored).toBe(true);
    const removals = () => f.db.select().from(s.trackingEvents).where(and(
      eq(s.trackingEvents.userId,f.user.id),eq(s.trackingEvents.action,'collect'),eq(s.trackingEvents.value,false)));
    expect(await removals()).toHaveLength(0);
    const ratings = () => f.db.select().from(s.ratings).where(eq(s.ratings.userId,f.user.id));
    expect(await ratings()).toHaveLength(2);
    f.setRecords([]);
    await f.finish();
    expect(await removals()).toHaveLength(2);
    expect(await ratings()).toHaveLength(0);
    f.paths.length = 0;
    await f.finish();
    expect(f.paths).toEqual(['/sync/last_activities']);
    expect(await removals()).toHaveLength(2);
  } finally { await f.close(); }
});

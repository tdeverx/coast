import { expect, spyOn, test } from 'bun:test';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { track, rebuildHistoryInTransaction } from '../src/lib/core/tracking/service.server';
import { getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import { importTraktFromAdapter } from '../src/lib/sync/trakt-import.server';
import * as matching from '../src/lib/sync/trakt-import-match.server';
import { TraktAdapter, type TraktRecord } from '../src/lib/providers/trakt/adapter.server';
import { TmdbAdapter } from '../src/lib/providers/tmdb/adapter.server';
import * as tmdb from '../src/lib/providers/tmdb/connection.server';
import { ProviderHttpError } from '../src/lib/server/security/provider-fetch';
import { jobExecution, JobYield } from '../src/lib/server/queue/execution';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const sync = { history: true, progress: false, collection: false, ratings: false, watchlist: false, lists: false, scrobble: false };
let next = 95100000;
async function fixture() {
  const db = getDb(), base = next; next += 1000;
  const [user] = await db.insert(s.users).values({ username: `history-recheck-${base}-${crypto.randomUUID()}` }).returning();
  const [instance] = await db.insert(s.providerInstances).values({ provider: 'trakt', name: 'History recheck fixture', baseUrl: 'https://history-recheck.fixture.invalid' }).returning();
  const [connection] = await db.insert(s.providerConnections).values({ userId: user.id, instanceId: instance.id,
    externalUserId: String(base), status: 'connected', settings: { traktSync: { import: { history: true }, export: {} } } }).returning();
  const saved = await ingestMetadata({ provider: 'tmdb', externalId: String(base), kind: 'movie', title: 'Canonical history movie',
    runtimeMinutes: 100, externalIds: { trakt: String(base + 1) } });
  const mediaIds = new Set([saved.id]);
  const movie = { title: saved.title, runtime: 100, ids: { tmdb: base, trakt: base + 1 } };
  const record = (number: number): TraktRecord => ({ id: base + 100 + number,
    watched_at: new Date(Date.UTC(2025, 0, 1, 0, number)).toISOString(), movie });
  let records: TraktRecord[] = [record(1)], activity = 'first', onEmpty: (() => void) | undefined;
  const reads: number[] = [];
  const adapter = new TraktAdapter(async path => {
    if (path === '/sync/last_activities') return { all: activity };
    const page = Number(new URL(path, 'https://fixture.invalid').searchParams.get('page'));
    reads.push(page);
    const pageRecords = records.slice((page - 1) * 100, page * 100);
    if (!pageRecords.length) onEmpty?.();
    return pageRecords;
  }, 'fixture');
  const action = async () => (await db.insert(s.outboxActions).values({ userId: user.id, connectionId: connection.id,
    accountGeneration: connection.accountGeneration, kind: 'trakt.import', payload: {}, state: 'running', attempts: 1 }).returning())[0].id;
  const execute = (id: string, checkpoints = 0) => jobExecution.run({ id, userId: user.id, kind: 'trakt.import', payload: {},
    attempts: 1, purpose: 'manual', started: performance.now(), checkpoints }, () => importTraktFromAdapter(user.id, connection.id, { adapter, sync }));
  const finish = async (id: string) => {
    for (let chunk = 0; chunk < 50; chunk++) {
      try { return await execute(id); }
      catch (error) { if (!(error instanceof JobYield)) throw error; }
    }
    throw new Error('History recheck fixture did not finish.');
  };
  const applying = async (id: string) => {
    await expect(execute(id, 4)).rejects.toBeInstanceOf(JobYield);
    await expect(execute(id, 4)).rejects.toBeInstanceOf(JobYield);
    expect((await db.select().from(s.traktImportStages).where(eq(s.traktImportStages.actionId, id)))[0].phase).toBe('applying');
  };
  const watches = () => db.select().from(s.trackingEvents).where(and(eq(s.trackingEvents.userId, user.id), eq(s.trackingEvents.action, 'watch'))).orderBy(asc(s.trackingEvents.id));
  const state = () => db.select().from(s.trackingState).where(and(eq(s.trackingState.userId, user.id), eq(s.trackingState.mediaId, saved.id)));
  const values = () => db.select().from(s.syncValues).where(and(eq(s.syncValues.connectionId, connection.id), eq(s.syncValues.category, 'history'))).orderBy(asc(s.syncValues.mediaId));
  const staged = async (id: string) => {
    const [stage] = await db.select().from(s.traktImportStages).where(eq(s.traktImportStages.actionId, id));
    return { stage, records: stage ? await db.select().from(s.traktImportRecords).where(eq(s.traktImportRecords.stageId, stage.id)) : [] };
  };
  const close = async () => {
    await db.delete(s.users).where(eq(s.users.id, user.id));
    await db.delete(s.providerInstances).where(eq(s.providerInstances.id, instance.id));
    await db.delete(s.media).where(inArray(s.media.id, [...mediaIds]));
    await db.delete(s.works).where(inArray(s.works.id, [...mediaIds]));
  };
  return { db, base, user, connection, saved, mediaIds, record, action, execute, applying, finish, watches, state, values, staged, close, reads,
    fallback: () => importTraktFromAdapter(user.id, connection.id, { adapter, sync }),
    setRecords(value: TraktRecord[]) { records = value; }, setActivity(value: string) { activity = value; },
    changeOnEmpty(value?: () => void) { onEmpty = value; } };
}

run('history-only backfill keeps a rewatch resume through replay but a later play completes it', async () => {
  const f = await fixture();
  try {
    const older = f.record(0), original = f.record(1), between = f.record(2), later = f.record(4);
    await f.finish(await f.action());
    await track(f.user.id, {mediaId:f.saved.id, action:'progress', positionSeconds:600, durationSeconds:6000,
      occurredAt:f.record(3).watched_at});
    f.setActivity('backfill');
    f.setRecords([original, older]);
    const resumed = {watched:true, playCount:2, positionSeconds:600, durationSeconds:6000,
      lastWatchedAt:new Date(original.watched_at!)};
    const receipts = () => f.db.select().from(s.watchProviderLinks).where(eq(s.watchProviderLinks.mediaId,f.saved.id));
    for (let attempt = 0; attempt < 2; attempt++) {
      await f.finish(await f.action());
      expect((await f.state())[0]).toMatchObject(resumed);
      const events = await f.watches(), links = await receipts();
      expect(events).toHaveLength(2);
      expect(links).toHaveLength(2);
      expect(new Set(links.map(link=>link.watchId))).toEqual(new Set(events.map(event=>event.id)));
      expect(links.map(link=>link.reference)).toContain(String(older.id));
    }
    await f.db.transaction(tx=>rebuildHistoryInTransaction(tx,f.user.id,[f.saved.id]));
    expect((await f.state())[0]).toMatchObject(resumed);
    // This play advances the last completion but still predates the active seek.
    f.setActivity('between');
    f.setRecords([between, original, older]);
    await f.finish(await f.action());
    const advanced = {...resumed,playCount:3,lastWatchedAt:new Date(between.watched_at!)};
    expect((await f.state())[0]).toMatchObject(advanced);
    await f.db.transaction(tx=>rebuildHistoryInTransaction(tx,f.user.id,[f.saved.id]));
    expect((await f.state())[0]).toMatchObject(advanced);
    f.setActivity('later');
    f.setRecords([later, between, original, older]);
    await f.finish(await f.action());
    expect((await f.state())[0]).toMatchObject({...resumed,playCount:4,positionSeconds:6000,
      lastWatchedAt:new Date(later.watched_at!)});
    expect(await receipts()).toHaveLength(4);
  } finally { await f.close(); }
});

// This correctness case includes the cold import and a second, interrupted
// census of 2,040 plays. Allow for hosted PostgreSQL round trips on both passes.
run('a repeated complete census acknowledges confirmed plays in batches without reconciling personal state again', async () => {
  const f = await fixture();
  try {
    // The fixture clamps pages to 100. Cross the wide verification boundary
    // with distinct dated plays so a resumed worker still has 40 to confirm.
    f.setRecords(Array.from({ length: 2040 }, (_, index) => f.record(index + 1)));
    await f.finish(await f.action());
    const proofs = () => f.db.select({observation:s.watchProviderLinks.traktObservation}).from(s.watchProviderLinks)
      .where(eq(s.watchProviderLinks.accountId,f.connection.syncAccountId!)).orderBy(asc(s.watchProviderLinks.reference));
    const originalProofs = await proofs();
    expect(originalProofs).toHaveLength(2040);
    expect(originalProofs.every(row => row.observation?.ids.trakt === f.base+1 && row.observation.ids.tmdb === f.base)).toBe(true);
    const before = { watches: await f.watches(), state: await f.state(), values: await f.values() };
    const original = matching.createTraktImportMatcher; let calls = 0;
    const spy = spyOn(matching, 'createTraktImportMatcher').mockImplementation((...args) => {
      const match = original(...args); return record => { calls++; return match(record); };
    });
    try {
      const id = await f.action();
      for (let page = 0; page < 20; page++)
        await expect(f.execute(id, 4)).rejects.toBeInstanceOf(JobYield);
      await f.applying(id);
      await expect(f.execute(id, 4)).rejects.toBeInstanceOf(JobYield);
      const halfway = await f.staged(id);
      expect(halfway.records.filter(record => record.applied)).toHaveLength(2000);
      expect(halfway.records.filter(record => !record.applied)).toHaveLength(40);
      expect(halfway.records.filter(record => record.applied).every(record => record.observedMediaId === f.saved.id)).toBe(true);
      expect(calls).toBe(0);
      expect((await f.finish(id)).imported).toBe(0);
      expect(calls).toBe(0);
      expect({ watches: await f.watches(), state: await f.state(), values: await f.values() }).toEqual(before);
      expect(await proofs()).toEqual(originalProofs);
    } finally { spy.mockRestore(); }
  } finally { await f.close(); }
}, 90_000);

run('fetch-time activity changes retain positive watches but withhold absence cleanup until a stable full recheck', async () => {
  const f = await fixture();
  try {
    await f.finish(await f.action());
    const [oldWatch] = await f.watches();
    const [checkpoint] = await f.db.select().from(s.syncCheckpoints).where(and(eq(s.syncCheckpoints.connectionId, f.connection.id), eq(s.syncCheckpoints.kind, 'trakt-linked-history')));
    f.setActivity('fetch-start'); f.setRecords([f.record(2)]);
    f.changeOnEmpty(() => { f.setActivity('fetch-end'); f.changeOnEmpty(); });
    const id = await f.action(); await f.applying(id);
    expect((await f.staged(id)).stage.activity).toStartWith('history-through-empty-page:250:recheck:');
    await expect(f.execute(id, 4)).rejects.toBeInstanceOf(JobYield);
    const positives = await f.watches();
    expect(positives).toHaveLength(2);
    expect(positives.some(watch => watch.id === oldWatch.id)).toBe(true);
    expect((await f.db.select().from(s.syncCheckpoints).where(and(eq(s.syncCheckpoints.connectionId, f.connection.id), eq(s.syncCheckpoints.kind, 'trakt-linked-history'))))[0]).toEqual(checkpoint);
    await f.finish(id);
    const remaining = await f.watches();
    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).toBe(positives.find(watch => watch.id !== oldWatch.id)!.id);
    expect((await f.staged(id)).stage).toMatchObject({ phase: 'done', restarts: 1 });
    expect(f.reads.filter(page => page === 1)).toHaveLength(3);
  } finally { await f.close(); }
});

run('a fetch that observes changed activity must recheck even when the activity later returns to its original value', async () => {
  const f = await fixture();
  try {
    f.setActivity('original');
    f.changeOnEmpty(() => { f.setActivity('changed'); f.changeOnEmpty(); });
    const id = await f.action(); await f.applying(id);
    f.setActivity('original');
    await f.finish(id);
    expect((await f.staged(id)).stage.restarts).toBe(1);
    expect(f.reads.filter(page => page === 1)).toHaveLength(2);
    expect(await f.watches()).toHaveLength(1);
  } finally { await f.close(); }
});

run('false watched flags, conflicts, removed links and nonexact receipts fall through ordinary reconciliation', async () => {
  for (const kind of ['false-flag', 'conflict', 'missing-link', 'null-link', 'nonexact-value', 'suppressed-source', 'missing-tmdb-claim',
    'missing-tmdb-alias', 'missing-trakt-alias', 'excluded-leaf', 'ambiguous-tmdb-alias'] as const) {
    const f = await fixture();
    try {
      await f.finish(await f.action());
      const before = await f.watches(), record = f.record(1);
      if (kind === 'false-flag') await f.db.update(s.trackingState).set({ watched: false }).where(and(eq(s.trackingState.userId, f.user.id), eq(s.trackingState.mediaId, f.saved.id)));
      if (kind === 'conflict') await f.db.update(s.syncValues).set({ conflict: true }).where(eq(s.syncValues.connectionId, f.connection.id));
      if (kind === 'missing-link') await f.db.delete(s.watchProviderLinks).where(eq(s.watchProviderLinks.accountId, f.connection.syncAccountId!));
      if (kind === 'null-link') await f.db.update(s.watchProviderLinks).set({ watchId: null }).where(eq(s.watchProviderLinks.accountId, f.connection.syncAccountId!));
      if (kind === 'nonexact-value') await f.db.update(s.syncValues).set({ remote: { value: true, extra: true } }).where(eq(s.syncValues.connectionId, f.connection.id));
      if (kind === 'suppressed-source') await f.db.insert(s.removedTrackingSources).values({ userId: f.user.id, source: 'trakt', sourceEventId: `${f.connection.id}:history:${record.id}:${record.watched_at}` });
      if (kind === 'missing-tmdb-claim') f.setRecords([{ ...record, movie: { ...record.movie!, ids: { trakt: record.movie!.ids.trakt } } }]);
      if (kind === 'missing-tmdb-alias' || kind === 'missing-trakt-alias') await f.db.delete(s.externalIds).where(and(
        eq(s.externalIds.mediaId, f.saved.id), eq(s.externalIds.provider, kind === 'missing-tmdb-alias' ? 'tmdb' : 'trakt')));
      if (kind === 'excluded-leaf') await f.db.update(s.media).set({ catalogueExcluded: true }).where(eq(s.media.id, f.saved.id));
      if (kind === 'ambiguous-tmdb-alias') await f.db.insert(s.externalIds).values({ mediaId: f.saved.id, mediaKind: 'movie', provider: 'tmdb', externalId: String(f.base + 999) });
      const original = matching.createTraktImportMatcher; let calls = 0;
      const spy = spyOn(matching, 'createTraktImportMatcher').mockImplementation((...args) => {
        const match = original(...args); return record => { calls++; return match(record); };
      });
      try { await f.finish(await f.action()); expect(calls).toBe(1); }
      finally { spy.mockRestore(); }
      expect(await f.watches()).toEqual(before);
      if (kind === 'missing-link') expect((await f.db.select().from(s.watchProviderLinks).where(eq(s.watchProviderLinks.accountId, f.connection.syncAccountId!)))[0].watchId).toBe(before[0].id);
      if (kind === 'conflict') expect((await f.values())[0].conflict).toBe(false);
    } finally { await f.close(); }
  }
});

run('feature, category and account withdrawal prevent acknowledgement of a fetched history batch', async () => {
  for (const kind of ['feature', 'category', 'account'] as const) {
    const f = await fixture();
    try {
      await f.finish(await f.action());
      const before = await f.watches(), id = await f.action(); await f.applying(id);
      if (kind === 'feature') await f.db.update(s.users).set({ settings: { features: { screen: false } } }).where(eq(s.users.id, f.user.id));
      if (kind === 'category') await f.db.update(s.providerConnections).set({ settings: { traktSync: { import: {}, export: {} } } }).where(eq(s.providerConnections.id, f.connection.id));
      if (kind === 'account') await f.db.update(s.providerConnections).set({ accountGeneration: crypto.randomUUID() }).where(eq(s.providerConnections.id, f.connection.id));
      await expect(f.execute(id)).rejects.toBeDefined();
      expect((await f.staged(id)).records.every(record => !record.applied)).toBe(true);
      expect(await f.watches()).toEqual(before);
    } finally { await f.close(); }
  }
});

run('episode acknowledgements require exact ordinary or anthology source ownership', async () => {
  const f = await fixture();
  try {
    const showId = f.base + 20, leafId = f.base + 40;
    const show = await ingestMetadata({ provider: 'tmdb', externalId: String(showId), kind: 'show', title: 'Parent', externalIds: { trakt: String(showId + 1) } });
    const season = await ingestMetadata({ provider: 'tmdb', externalId: `${showId}:season:1`, kind: 'season', title: 'Season 1', seasonNumber: 1 }, { showId: show.id });
    const episode = await ingestMetadata({ provider: 'tmdb', externalId: String(leafId), kind: 'episode', title: 'Episode', seasonNumber: 1, episodeNumber: 1, runtimeMinutes: 45,
      externalIds: { trakt: String(leafId + 1) } }, { showId: show.id, seasonId: season.id });
    [show.id, season.id, episode.id].forEach(id => f.mediaIds.add(id));
    const source: TraktRecord = { id: f.base + 150, watched_at: '2025-01-01T00:00:00.000Z',
      show: { title: 'Parent', ids: { tmdb: showId, trakt: showId + 1 } },
      episode: { title: 'Episode', season: 1, number: 1, ids: { tmdb: leafId, trakt: leafId + 1 } } };
    f.setRecords([source]); await f.finish(await f.action());
    const before = await f.watches(), original = matching.createTraktImportMatcher; let calls = 0;
    const spy = spyOn(matching, 'createTraktImportMatcher').mockImplementation((...args) => {
      const match = original(...args); return record => { calls++; return match(record); };
    });
    try {
      await f.finish(await f.action()); expect(calls).toBe(0);
      const storyId = f.base + 60;
      await f.db.insert(s.externalIds).values({ mediaId: season.id, provider: 'tmdb:anthology', mediaKind: 'season', externalId: String(storyId) });
      f.setRecords([{ ...source, show: { title: 'Story', ids: { tmdb: storyId, trakt: storyId + 1 } } }]);
      await f.finish(await f.action()); expect(calls).toBe(0);
      await f.db.update(s.externalIds).set({ externalId: String(storyId + 2) }).where(and(eq(s.externalIds.mediaId, season.id), eq(s.externalIds.provider, 'tmdb:anthology')));
      await f.finish(await f.action()); expect(calls).toBe(1);
      expect(await f.watches()).toEqual(before);
    } finally { spy.mockRestore(); }
  } finally { await f.close(); }
});

run('a Trakt-only series keeps distinct dated plays through repeat and canonical adoption', async () => {
  const f = await fixture();
  try {
    const show = { title:'Series without a TMDB ID', ids:{trakt:f.base+10} };
    const plays = [1,2,1].map((number,index) => ({
      id:f.base+500+index, watched_at:new Date(Date.UTC(2025,0,index+1)).toISOString(), show,
      episode:{title:'Episode '+number,season:1,number,ids:{trakt:f.base+20+number}},
    }));
    f.setRecords(plays);
    expect((await f.finish(await f.action())).unmatched).toBe(0);
    const before = await f.watches();
    expect(before).toHaveLength(3);
    const ids = [...new Set(before.map(row=>row.mediaId))];
    expect(ids).toHaveLength(2);
    const children = await f.db.select().from(s.episodes).where(inArray(s.episodes.mediaId,ids));
    expect(children[0].showId).toBe(children[1].showId);
    for (const row of children) {
      f.mediaIds.add(row.showId);
      f.mediaIds.add(row.mediaId);
      if (row.seasonId) f.mediaIds.add(row.seasonId);
    }
    await f.finish(await f.action());
    expect(await f.watches()).toEqual(before);
    const canonical = await ingestMetadata({provider:'tmdb',kind:'show',externalId:String(f.base+15),
      externalIds:{trakt:String(show.ids.trakt)},title:'Canonical title'});
    expect(canonical.id).toBe(children[0].showId);
    await f.finish(await f.action());
    expect(await f.watches()).toEqual(before);
    const links = await f.db.select().from(s.watchProviderLinks).where(eq(s.watchProviderLinks.accountId,f.connection.syncAccountId!));
    expect(links.map(row=>row.reference).sort()).toEqual(plays.map(row=>String(row.id)));
    expect(links.map(row=>row.watchId).sort()).toEqual(before.map(row=>row.id).sort());
  } finally { await f.close(); }
});

run('changing staged history page size restarts an old partial scan from the first page', async () => {
  const f = await fixture();
  try {
    const id = await f.action();
    await expect(f.execute(id, 4)).rejects.toBeInstanceOf(JobYield);
    await f.db.update(s.traktImportStages).set({activity:'history-through-empty-page:first'})
      .where(eq(s.traktImportStages.actionId,id));
    await f.finish(id);
    expect(f.reads).toEqual([1,1,2]);
    expect(await f.watches()).toHaveLength(1);
  } finally { await f.close(); }
});

run('unresolved episode plays block absence cleanup and share only catalogue evidence', async () => {
  const f = await fixture();
  const provider = spyOn(tmdb, 'getTmdb').mockResolvedValue(new TmdbAdapter(async () => { throw new ProviderHttpError(404); }));
  try {
    await f.finish(await f.action());
    const before = await f.watches();
    expect(before).toHaveLength(1);
    const show = {title:'Specials',ids:{trakt:f.base+11,tmdb:f.base+12}};
    const episode = {title:'Special',season:0,number:1,ids:{trakt:f.base+13}};
    f.setRecords([2,3].map(n=>({id:f.base+n,watched_at:f.record(n).watched_at,show,episode})));
    for (let pass=0;pass<2;pass++) {
      expect(await f.finish(await f.action())).toMatchObject({unmatched:2,imported:0});
      expect(await f.watches()).toEqual(before);
    }
    const issues = await f.db.select().from(s.traktCatalogueIssues).where(eq(s.traktCatalogueIssues.instanceId,f.connection.instanceId));
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({externalId:String(episode.ids.trakt),seasonNumber:0,episodeNumber:1,reason:'missing-tmdb-item'});
    expect(issues[0].providerIds).toEqual({'Show trakt':String(show.ids.trakt),'Show tmdb':String(show.ids.tmdb)});
  } finally { provider.mockRestore(); await f.close(); }
});

run('a history observation without a title cannot prove prior plays disappeared', async () => {
  const f = await fixture();
  try {
    await f.finish(await f.action());
    const before = await f.watches();
    f.setRecords([{id:f.base+900,watched_at:f.record(2).watched_at}]);
    const result=await f.finish(await f.action());
    expect(await f.watches()).toEqual(before);
    expect(result.unmatched).toBe(1);
    expect((await f.fallback()).unmatched).toBe(1);
    expect(await f.watches()).toEqual(before);
  } finally { await f.close(); }
});

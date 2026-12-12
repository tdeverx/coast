import { expect, test } from 'bun:test';
import { drizzle } from 'drizzle-orm/bun-sql';
import { and, eq, inArray } from 'drizzle-orm';
import { getDb, getSql } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import { localSyncValue, reconcileProviderValue, type ValueCategory } from '../src/lib/sync/values.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
async function fixture() {
  const db = getDb(), tag = crypto.randomUUID();
  const [user] = await db.insert(s.users).values({ username: `sync-value-cost-${tag}` }).returning();
  const [instance] = await db.insert(s.providerInstances).values({ provider: 'trakt', name: tag, baseUrl: 'https://value-cost.fixture.invalid' }).returning();
  const [connection] = await db.insert(s.providerConnections).values({ userId: user.id, instanceId: instance.id, status: 'connected', externalUserId: tag,
    settings: { traktSync: { import: { history: true, progress: true, ratings: true }, export: {} } } }).returning();
  const saved = await ingestMetadata({ provider: 'tmdb', externalId: tag, kind: 'movie', title: 'Value cost movie' });
  await db.insert(s.trackingState).values({ userId: user.id, mediaId: saved.id, watched: true, playCount: 1, positionSeconds: 12.25, durationSeconds: 60 });
  await db.insert(s.ratings).values({ userId: user.id, mediaId: saved.id, value: 3.5 });
  const extraWorks: string[] = [];
  return { db, user, connection, saved, extraWorks, close: async () => {
    await db.delete(s.users).where(eq(s.users.id, user.id)); await db.delete(s.providerInstances).where(eq(s.providerInstances.id, instance.id));
    await db.delete(s.media).where(eq(s.media.id, saved.id)); await db.delete(s.works).where(inArray(s.works.id, [saved.id, ...extraWorks]));
  } };
}

run('local sync values preserve defaults and progress normalization while reporting their exact query cost', async () => {
  const f = await fixture(), statements: string[] = [], costs: { category: string; statements: number }[] = [];
  const traced = drizzle({ client: getSql(), schema: s, logger: { logQuery(query: string) { statements.push(query); } } });
  try {
    const cases: [ValueCategory, s.JsonObject][] = [
      ['history', { value: true }], ['progress', { positionSeconds: 12.25, durationSeconds: 60 }],
      ['ratings', { value: 3.5 }], ['trackingStatus', { value: false }], ['watchlist', { value: false }], ['rewatch', { value: null }],
    ];
    for (const [category, expected] of cases) {
      statements.length = 0;
      expect(await traced.transaction(tx => localSyncValue(tx, f.user.id, f.saved.id, category))).toEqual(expected);
      costs.push({ category, statements: statements.length });
    }
    await f.db.update(s.trackingState).set({ paused: true, positionSeconds: 59.5 }).where(and(eq(s.trackingState.userId, f.user.id), eq(s.trackingState.mediaId, f.saved.id)));
    expect(await traced.transaction(tx => localSyncValue(tx, f.user.id, f.saved.id, 'trackingStatus'))).toEqual({ value: true });
    expect(await traced.transaction(tx => localSyncValue(tx, f.user.id, f.saved.id, 'progress'))).toEqual({ positionSeconds: 0, durationSeconds: 60 });
    const missing = crypto.randomUUID();
    for (const [category, expected] of [['history', { value: false }], ['progress', { positionSeconds: 0, durationSeconds: 0 }], ['ratings', { value: null }]] as const)
      expect(await traced.transaction(tx => localSyncValue(tx, f.user.id, missing, category))).toEqual(expected);
    console.log('LOCAL_SYNC_VALUE_COST ' + JSON.stringify(costs));
  } finally { await f.close(); }
});

run('clean reconciliation retains callback and agreement reads without consulting an unused conflict preference', async () => {
  const f = await fixture(), costs: { category: string; statements: number; preferenceReads: number }[] = [];
  const cases: [ValueCategory, s.JsonObject][] = [['history', { value: true }], ['progress', { positionSeconds: 12.25, durationSeconds: 60 }], ['ratings', { value: 3.5 }]];
  const session = (f.db as unknown as { session: { logger: unknown; options: { logger: unknown } } }).session;
  const original = session.logger, originalOptions = session.options.logger;
  const statements: string[] = [], logger = { logQuery(query: string) { statements.push(query); } };
  try {
    for (const [category, remote] of cases) await f.db.insert(s.syncValues).values({ connectionId: f.connection.id, mediaId: f.saved.id, category, remote, agreed: remote });
    let callbacks = 0;
    for (const [category, remote] of cases) {
      statements.length = 0; session.logger = logger; session.options.logger = logger;
      let decision: Awaited<ReturnType<typeof reconcileProviderValue>>;
      try {
        decision = await reconcileProviderValue(f.user.id, f.connection.id, f.saved.id, category, remote, {
          source: 'trakt', accountGeneration: f.connection.accountGeneration,
          onReconciled: async (_tx, value) => { callbacks++; expect(value).toBe('agree'); },
        });
      } finally { session.logger = original; session.options.logger = originalOptions; }
      expect(decision!).toBe('agree');
      // Prior agreement and conflicts on sibling connections share a read.
      expect(statements.filter(query => query.startsWith('select ') && query.includes('from "sync_values"'))).toHaveLength(1);
      costs.push({ category, statements: statements.length, preferenceReads: statements.filter(query => query.startsWith('select ') && query.includes('from "users"')).length });
      const [value] = await f.db.select().from(s.syncValues).where(and(eq(s.syncValues.connectionId, f.connection.id), eq(s.syncValues.category, category)));
      expect(value).toMatchObject({ remote, agreed: remote, conflict: false });
    }
    expect(callbacks).toBe(3);
    console.log('CLEAN_SYNC_VALUE_COST ' + JSON.stringify(costs));
  } finally { session.logger = original; session.options.logger = originalOptions; await f.close(); }
});

run('music sync values retain hidden listen offsets and rounded playback state', async () => {
  const f = await fixture(), track = crypto.randomUUID(); f.extraWorks.push(track);
  try {
    await f.db.insert(s.works).values({ id: track, category: 'music', kind: 'track' });
    await f.db.insert(s.musicWorks).values({ id: track, kind: 'track', title: 'Counter offset fixture' });
    await f.db.insert(s.musicProgress).values({ userId: f.user.id, trackId: track, playCount: 2, positionSeconds: 12.3456, durationSeconds: 180.4 });
    await f.db.insert(s.removedTrackingSources).values([1, 2].map(() => ({ userId: f.user.id, source: 'removed-music-listen', sourceEventId: `${track}:${crypto.randomUUID()}` })));
    await f.db.insert(s.syncValues).values({ connectionId: f.connection.id, mediaId: track, category: 'history', remote: { value: true, playCount: 3, ignoredRemovedPlayCount: 1, activeImportedPlayCount: 2 }, agreed: { value: true, playCount: 3 } });
    expect(await f.db.transaction(tx => localSyncValue(tx, f.user.id, track, 'history'))).toEqual({ value: true, playCount: 3 });
    expect(await f.db.transaction(tx => localSyncValue(tx, f.user.id, track, 'progress'))).toEqual({ positionSeconds: 12.346, durationSeconds: 180 });
    const [state] = await f.db.select().from(s.musicProgress).where(and(eq(s.musicProgress.userId, f.user.id), eq(s.musicProgress.trackId, track)));
    expect(state.playCount).toBe(2);
  } finally { await f.close(); }
});

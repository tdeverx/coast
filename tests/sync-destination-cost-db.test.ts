import { afterAll, expect, test } from 'bun:test';
import { drizzle } from 'drizzle-orm/bun-sql';
import { eq } from 'drizzle-orm';
import { getDb, getSql, closeDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import { trackInTransaction } from '../src/lib/core/tracking/service.server';
import { enqueueSyncValueInTransaction } from '../src/lib/sync/changes.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
afterAll(async () => { if (process.env.COAST_DB_TEST === '1') await closeDb(); });
async function fixture() {
  const db = getDb(), tag = crypto.randomUUID();
  const [owner] = await db.insert(s.users).values({ username: `sync-destination-${tag}` }).returning();
  const [instance] = await db.insert(s.providerInstances).values({ provider: 'trakt', name: tag,
    baseUrl: 'https://trakt.fixture.invalid' }).returning();
  const [origin] = await db.insert(s.providerConnections).values({ userId: owner.id, instanceId: instance.id,
    status: 'connected', settings: { traktSync: { import: { history: true }, export: {} } } }).returning();
  const item = await ingestMetadata({ provider: 'tmdb', externalId: tag, kind: 'movie', title: 'Destination fixture',
    externalIds: { trakt: `trakt-${tag}` } });
  const watch = await db.transaction(tx => trackInTransaction(tx, owner.id,
    { mediaId: item.id, action: 'watch', source: 'trakt', rewatch: true }));
  const statements: string[] = [];
  const traced = drizzle({ client: getSql(), schema: s, logger: { logQuery(query: string) { statements.push(query); } } });
  return { db, owner, origin, item, watch, statements, traced };
}

run('a first-provider import performs one destination read and no identity or delivery work', async () => {
  const f = await fixture();
  await f.traced.transaction(tx => enqueueSyncValueInTransaction(tx, f.owner.id, f.item.id,
    'history', { value: true }, f.origin.id, f.watch.eventId ?? undefined));
  expect(f.statements).toHaveLength(1);
  expect(f.statements.every(query => !query.includes('"external_ids"') && !query.includes('"works"') && !query.includes('"system_settings"'))).toBe(true);
  expect(await f.db.select().from(s.outboxActions).where(eq(s.outboxActions.userId, f.owner.id))).toEqual([]);
  expect(await f.db.select().from(s.reconciliationIntents)).toEqual([]);
});

run('an unmapped Jellyfin destination retains its intent while origin and disabled connections stay excluded', async () => {
  const f = await fixture();
  const [instance] = await f.db.insert(s.providerInstances).values({ provider: 'jellyfin', name: crypto.randomUUID(),
    baseUrl: 'https://jellyfin.fixture.invalid' }).returning();
  const [connection] = await f.db.insert(s.providerConnections).values({ userId: f.owner.id, instanceId: instance.id,
    status: 'connected', settings: { reconcileTracking: true } }).returning();
  await f.db.transaction(tx => enqueueSyncValueInTransaction(tx, f.owner.id, f.item.id,
    'history', { value: true }, f.origin.id, f.watch.eventId ?? undefined));
  const [intent] = await f.db.select().from(s.reconciliationIntents).where(eq(s.reconciliationIntents.connectionId, connection.id));
  expect(intent).toMatchObject({ workId: f.item.id, category: 'history', value: { value: true } });
  expect(await f.db.select().from(s.outboxActions).where(eq(s.outboxActions.userId, f.owner.id))).toEqual([]);
  await f.db.update(s.providerInstances).set({ enabled: false }).where(eq(s.providerInstances.id, instance.id));
  f.statements.length = 0;
  await f.traced.transaction(tx => enqueueSyncValueInTransaction(tx, f.owner.id, f.item.id,
    'history', { value: false }, f.origin.id));
  expect(f.statements).toHaveLength(1);
  expect((await f.db.select().from(s.reconciliationIntents).where(eq(s.reconciliationIntents.connectionId, connection.id)))[0]).toEqual(intent);
});

run('another permitted Trakt account still receives its concrete watch while unsupported fields do not', async () => {
  const f = await fixture();
  const [instance] = await f.db.insert(s.providerInstances).values({ provider: 'trakt', name: crypto.randomUUID(),
    baseUrl: 'https://destination.fixture.invalid' }).returning();
  const [connection] = await f.db.insert(s.providerConnections).values({ userId: f.owner.id, instanceId: instance.id,
    status: 'connected', settings: { traktSync: { import: {}, export: { history: true } } } }).returning();
  await f.db.transaction(tx => enqueueSyncValueInTransaction(tx, f.owner.id, f.item.id,
    'history', { value: true }, f.origin.id, f.watch.eventId ?? undefined));
  const jobs = await f.db.select().from(s.outboxActions).where(eq(s.outboxActions.userId, f.owner.id));
  expect(jobs).toHaveLength(1);
  expect(jobs[0]).toMatchObject({ connectionId: connection.id, kind: 'trakt.export',
    payload: { mediaId: f.item.id, eventId: f.watch.eventId, category: 'history' } });
  f.statements.length = 0;
  await f.traced.transaction(tx => enqueueSyncValueInTransaction(tx, f.owner.id, f.item.id, 'favourite', { value: true }, f.origin.id));
  expect(f.statements).toHaveLength(1);
  await f.traced.transaction(tx => enqueueSyncValueInTransaction(tx, f.owner.id, f.item.id, 'progress', { durationSeconds: 0 }, f.origin.id));
  expect(f.statements).toHaveLength(1);
  expect(await f.db.select().from(s.outboxActions).where(eq(s.outboxActions.userId, f.owner.id))).toEqual(jobs);
});

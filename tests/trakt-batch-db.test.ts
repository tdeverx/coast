import { expect, test } from 'bun:test';
import { eq, sql } from 'drizzle-orm';
import { getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { lockFeaturePolicyInTransaction } from '../src/lib/server/features';
import { refreshEpisodeMembership } from '../src/lib/catalogue/service.server';
import { trackInTransaction } from '../src/lib/core/tracking/service.server';
import { applyFreshGroups, type FreshCategory, type Observation } from '../src/lib/sync/trakt-batch.server';
import type { WatchTransaction } from '../src/lib/sync/watch-links.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;

async function applyFreshBatch(tx: WatchTransaction, userId: string, connectionId: string,
  category: FreshCategory, rows: readonly Observation[]) {
  return (await applyFreshGroups(tx, userId, connectionId, { [category]: rows })).has(category);
}

async function fixture(tx: WatchTransaction) {
  const [user] = await tx.insert(s.users).values({ username: 'batch-' + crypto.randomUUID() }).returning();
  const [instance] = await tx.insert(s.providerInstances).values({
    provider: 'trakt', name: 'Batch fixture', baseUrl: 'https://trakt.fixture.invalid',
  }).returning();
  const [connection] = await tx.insert(s.providerConnections).values({
    userId: user.id, instanceId: instance.id, externalUserId: 'fixture',
    settings: { traktSync: { import: { history: true, collection: true }, export: {} } },
  }).returning();
  const [show, season, a, b] = await tx.insert(s.media).values([
    { kind: 'show', title: 'Show' }, { kind: 'season', title: 'Season' },
    { kind: 'episode', title: 'One' }, { kind: 'episode', title: 'Two' },
  ]).returning();
  await tx.insert(s.shows).values({ mediaId: show.id });
  await tx.insert(s.seasons).values({ mediaId: season.id, showId: show.id, seasonNumber: 1 });
  await tx.insert(s.episodes).values([a, b].map(({ id }, i) => ({
    mediaId: id, seasonId: season.id, showId: show.id, seasonNumber: 1, episodeNumber: i + 1,
  })));
  const userId = user.id;
  await lockFeaturePolicyInTransaction(tx, userId);
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId},0))`);
  const rows = [a, b, a].map(({ id }, i) => ({
    mediaId: id, generation: connection.accountGeneration,
    record: {
      id: 201 + i, action: 'watch', watched_at: new Date(Date.UTC(2024, 1, i + 1)).toISOString(),
      show: { ids: { trakt: 300 }, title: show.title },
      episode: { ids: { trakt: 301 + i % 2 }, season: 1, number: 1 + i % 2 },
    },
  }));
  return { userId, connection, rows, show, season, a, b };
}

run('fresh plays retain exact dates, occurrence links and rollups, then collection preserves history', async () => {
  await getDb().transaction(async tx => {
    const { userId, connection, rows, show, season, a, b } = await fixture(tx);
    expect(await applyFreshBatch(tx, userId, connection.id, 'history', [...rows].reverse())).toBe(true);
    expect(await applyFreshBatch(tx, userId, connection.id, 'history', rows)).toBe(false);
    const collection = rows.slice(0, 2).map(({ record, ...row }) => ({
      ...row, record: { show: record.show, episode: record.episode, collected_at: record.watched_at },
    }));
    expect(await applyFreshBatch(tx, userId, connection.id, 'collection', collection)).toBe(true);
    expect(await applyFreshBatch(tx, userId, connection.id, 'collection', collection)).toBe(false);
    const states = await tx.select().from(s.trackingState).where(eq(s.trackingState.userId, userId));
    for (const id of [show.id, season.id]) expect(states.find(x => x.mediaId === id)).toMatchObject({
      watched: true, completedEpisodes: 2, totalEpisodes: 2, playCount: 1, lastWatchedAt: new Date(rows[2].record.watched_at),
    });
    expect(states.find(x => x.mediaId === a.id)).toMatchObject({ playCount: 2, watched: true, collected: true });
    expect(states.find(x => x.mediaId === b.id)).toMatchObject({ playCount: 1, watched: true, collected: true });
    const events = await tx.select().from(s.trackingEvents).where(eq(s.trackingEvents.userId, userId));
    const links = await tx.select().from(s.watchProviderLinks).where(eq(s.watchProviderLinks.accountId, connection.syncAccountId!));
    expect(events).toHaveLength(5);
    expect(links).toHaveLength(3);
    for (const { record, mediaId } of rows) {
      const link = links.find(x => x.reference === String(record.id));
      expect(link).toMatchObject({ mediaId, traktAction: 'watch' });
      expect(events.find(x => x.id === link?.watchId)).toMatchObject({
        mediaId, action: 'watch', applied: true, occurredAtKnown: true, occurredAt: new Date(record.watched_at),
        rewatch: record.id === 203,
        sourceEventId: `${connection.id}:history:${record.id}:${record.watched_at}`,
      });
    }
    const values = await tx.select().from(s.syncValues).where(eq(s.syncValues.connectionId, connection.id));
    expect(values).toHaveLength(4);
    for (const row of values) expect(row).toMatchObject({
      accountId: connection.syncAccountId, remote: { value: true }, agreed: { value: true }, conflict: false,
    });
  });
});

run('episode totals ignore excluded episodes and specials, keeping each profile’s flags and watch counts', async () => {
  await getDb().transaction(async tx => {
    const { userId, connection, rows, show, season, b } = await fixture(tx);
    const [other] = await tx.insert(s.users).values({ username: 'other-' + crypto.randomUUID() }).returning();
    const [special] = await tx.insert(s.media).values({ kind: 'episode', title: 'Extra' }).returning();
    await tx.insert(s.episodes).values({
      mediaId: special.id, showId: show.id, seasonNumber: 0, episodeNumber: 1, isSpecial: true,
    });
    await tx.update(s.media).set({ catalogueExcluded: true }).where(eq(s.media.id, b.id));
    const parents = [show.id, season.id];
    await tx.insert(s.trackingState).values(parents.flatMap(mediaId => [
      { userId, mediaId, dropped: true },
      { userId: other.id, mediaId, paused: true },
    ]));
    expect(await applyFreshBatch(tx, userId, connection.id, 'history', [rows[0], rows[2]])).toBe(true);
    await refreshEpisodeMembership(tx, b.id);
    for (const mediaId of parents) {
      const states = await tx.select().from(s.trackingState).where(eq(s.trackingState.mediaId, mediaId));
      expect(states.find(row => row.userId === userId)).toMatchObject({
        watched: true, playCount: 2, dropped: true, completedEpisodes: 1, totalEpisodes: 1,
      });
      expect(states.find(row => row.userId === other.id)).toMatchObject({
        watched: false, playCount: 0, paused: true, completedEpisodes: 0, totalEpisodes: 1,
      });
    }
  });
});

run('a stale generation, repeated play ID, removed play or generated collection defers the entire batch', async () => {
  await getDb().transaction(async tx => {
    const { userId, connection, rows, b } = await fixture(tx);
    const [first, second] = rows;
    expect(await applyFreshBatch(tx, userId, connection.id, 'history', [first, { ...second, generation: crypto.randomUUID() }])).toBe(false);
    expect(await applyFreshBatch(tx, userId, connection.id, 'history', [first, first])).toBe(false);
    await tx.insert(s.removedTrackingSources).values({
      userId, source: 'trakt', sourceEventId: `${connection.id}:history:${second.record.id}:${second.record.watched_at}`,
    });
    expect(await applyFreshBatch(tx, userId, connection.id, 'history', rows)).toBe(false);
    await tx.insert(s.collectionProjectionEntries).values({
      accountId: connection.syncAccountId!, workId: b.id, attribution: 'coast-added', remote: {},
    });
    const collection = rows.slice(0, 2).map(({ record, ...row }) => ({
      ...row, record: { show: record.show, episode: record.episode, collected_at: record.watched_at },
    }));
    expect(await applyFreshBatch(tx, userId, connection.id, 'collection', collection)).toBe(false);
    expect(await tx.select().from(s.trackingEvents).where(eq(s.trackingEvents.userId, userId))).toHaveLength(0);
    expect(await tx.select().from(s.trackingState).where(eq(s.trackingState.userId, userId))).toHaveLength(0);
    expect(await tx.select().from(s.syncValues).where(eq(s.syncValues.connectionId, connection.id))).toHaveLength(0);
  });
});

run('new episode batches do not count as rewatches and a full second pass still counts', async () => {
  await getDb().transaction(async tx => {
    const { userId, connection, rows, show, season, a, b } = await fixture(tx);
    const checkParents = async (playCount: number) => {
      const states = await tx.select().from(s.trackingState).where(eq(s.trackingState.userId, userId));
      for (const id of [show.id, season.id])
        expect(states.find(row => row.mediaId === id)).toMatchObject({ watched: true, playCount });
    };
    expect(await applyFreshBatch(tx, userId, connection.id, 'history', rows.slice(0, 2))).toBe(true);
    await checkParents(1);
    const [third] = await tx.insert(s.media).values({ kind: 'episode', title: 'Three' }).returning();
    await tx.insert(s.episodes).values({
      mediaId: third.id, seasonId: season.id, showId: show.id, seasonNumber: 1, episodeNumber: 3,
    });
    await refreshEpisodeMembership(tx, third.id);
    const [first] = rows;
    const thirdRow = { ...first, mediaId: third.id, record: { ...first.record, id: 204,
      episode: { ids: { trakt: 303 }, season: 1, number: 3 } } };
    expect(await applyFreshBatch(tx, userId, connection.id, 'history', [thirdRow])).toBe(true);
    await checkParents(1);
    for (const mediaId of [a.id, b.id, third.id]) {
      await trackInTransaction(tx, userId, { source: 'trakt', action: 'watch', rewatch: true,
        mediaId, sourceEventId: crypto.randomUUID(), occurredAt: '2025-02-01T00:00:00Z' });
      await checkParents(mediaId === third.id ? 2 : 1);
    }
  });
});

run('flat collections share an update and only count completions when every member is watched', async()=>{
  await getDb().transaction(async tx=>{
    const {userId,connection,rows,a,b}=await fixture(tx);
    const [both,one]=await tx.insert(s.media).values([
      {kind:'collection',title:'Both'}, {kind:'collection',title:'Single'},
    ]).returning();
    await tx.insert(s.mediaRelationships).values([
      {parentId:both.id,childId:a.id,kind:'collection'}, {parentId:both.id,childId:b.id,kind:'collection'},
      {parentId:one.id,childId:a.id,kind:'collection'},
    ]);
    const state=async()=>tx.select().from(s.trackingState).where(eq(s.trackingState.userId,userId));
    expect(await applyFreshBatch(tx,userId,connection.id,'history',[rows[2],rows[0]])).toBe(true);
    const first=await state();
    expect(first.find(row=>row.mediaId===both.id)).toMatchObject({watched:false,playCount:0});
    expect(first.find(row=>row.mediaId===one.id)).toMatchObject({watched:true,playCount:1});
    expect(await applyFreshBatch(tx,userId,connection.id,'history',[rows[1]])).toBe(true);
    const final=await state();
    expect(final.find(row=>row.mediaId===both.id)).toMatchObject({
      watched:true,playCount:1,lastWatchedAt:new Date(rows[2].record.watched_at),
    });
  });
});

run('fresh drops share history writes without overwriting watched totals or replaying an event', async () => {
  await getDb().transaction(async tx => {
    const { userId, connection, rows, show } = await fixture(tx);
    const drops = [{ mediaId: show.id, generation: connection.accountGeneration, record: { show: rows[0].record.show } }];
    expect(await applyFreshBatch(tx, userId, connection.id, 'trackingStatus', drops)).toBe(false);
    await tx.update(s.providerConnections).set({
      settings: { traktSync: { import: { history: true, trackingStatus: true }, export: {} } },
    }).where(eq(s.providerConnections.id, connection.id));
    const groups = { history: rows, trackingStatus: drops };
    expect(await applyFreshGroups(tx, userId, connection.id, groups)).toEqual(new Set(['history', 'trackingStatus']));
    expect(await applyFreshBatch(tx, userId, connection.id, 'trackingStatus', drops)).toBe(false);
    const [state] = await tx.select().from(s.trackingState).where(eq(s.trackingState.mediaId, show.id));
    expect(state).toMatchObject({ dropped: true, watched: true, completedEpisodes: 2 });
    const events = await tx.select().from(s.trackingEvents).where(eq(s.trackingEvents.mediaId, show.id));
    expect(events.map(row => row.action)).toEqual(['drop']);
  });
});

run('queued and paused shows require ordinary drop reconciliation', async () => {
  await getDb().transaction(async tx => {
    const { userId, connection, rows, show } = await fixture(tx);
    await tx.update(s.providerConnections).set({
      settings: { traktSync: { import: { trackingStatus: true }, export: {} } },
    }).where(eq(s.providerConnections.id, connection.id));
    const drops = [{ mediaId: show.id, generation: connection.accountGeneration, record: { show: rows[0].record.show } }];
    await tx.insert(s.upNext).values({userId, mediaId: show.id});
    expect(await applyFreshBatch(tx, userId, connection.id, 'trackingStatus', drops)).toBe(false);
    await tx.delete(s.upNext).where(eq(s.upNext.userId, userId));
    await tx.insert(s.trackingState).values({userId, mediaId: show.id, paused:true});
    expect(await applyFreshBatch(tx, userId, connection.id, 'trackingStatus', drops)).toBe(false);
    expect(await tx.select().from(s.syncValues).where(eq(s.syncValues.mediaId, show.id))).toHaveLength(0);
  });
});

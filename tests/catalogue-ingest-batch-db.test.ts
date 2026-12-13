import { expect, test } from 'bun:test';
import { drizzle } from 'drizzle-orm/bun-sql';
import { and, eq, inArray } from 'drizzle-orm';
import { getDb, getSql } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { CatalogueIdentityConflict, ingestMetadata } from '../src/lib/catalogue/service.server';
import type { Metadata } from '../src/lib/providers/contracts';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;

run('multiple aliases retain one canonical identity through cold, repeated and concurrent ingestion', async () => {
  const db = getDb(), prefix = crypto.randomUUID();
  const metadata: Metadata = { provider: 'tmdb', externalId: `batch-${prefix}`, kind: 'movie', title: 'Batched identity',
    externalIds: { imdb: `imdb-${prefix}`, tvdb: `tvdb-${prefix}`, trakt: `trakt-${prefix}` } };
  const statements: string[] = [];
  const traced = drizzle({ client: getSql(), schema: s, logger: { logQuery(query: string) { statements.push(query); } } });
  const costs: { phase: string; statements: number; aliasLookups: number; aliasInserts: number }[] = [];
  const record = (phase: string) => {
    costs.push({ phase, statements: statements.length,
      aliasLookups: statements.filter(query => query.startsWith('select ') && query.includes('from "external_ids"')).length,
      aliasInserts: statements.filter(query => query.startsWith('insert into "external_ids"')).length });
    statements.length = 0;
  };
  let id: string | undefined;
  try {
    const cold = await traced.transaction(tx => ingestMetadata(metadata, {}, tx));
    id = cold.id;
    record('cold-four-aliases');
    const repeated = await traced.transaction(tx => ingestMetadata(metadata, {}, tx));
    record('repeat-four-aliases');
    const concurrent = await Promise.all(Array.from({ length: 8 }, () => ingestMetadata(metadata)));
    expect([repeated.id, ...concurrent.map(item => item.id)]).toEqual(Array(9).fill(id));
    const aliases = await db.select().from(s.externalIds).where(eq(s.externalIds.mediaId, id));
    expect(aliases.map(row => `${row.provider}:${row.externalId}`).sort()).toEqual([
      `tmdb:batch-${prefix}`, `imdb:imdb-${prefix}`, `tvdb:tvdb-${prefix}`, `trakt:trakt-${prefix}`,
    ].sort());
    expect(await db.select().from(s.metadataSnapshots).where(eq(s.metadataSnapshots.mediaId, id))).toHaveLength(1);
    expect(await db.select().from(s.media).where(eq(s.media.id, id))).toHaveLength(1);
    console.log('CATALOGUE_ALIAS_COST ' + JSON.stringify(costs));
  } finally {
    if (id) await db.delete(s.media).where(eq(s.media.id, id));
  }
});

run('alias conflicts preserve existing owners and Jellyfin isolation preserves its concrete item', async () => {
  const db = getDb(), prefix = crypto.randomUUID(), ids: string[] = [];
  const [instance] = await db.insert(s.providerInstances).values({ provider: 'jellyfin', name: 'Alias batch fixture',
    baseUrl: 'https://alias-batch.fixture.invalid' }).returning();
  try {
    const first = await ingestMetadata({ provider: 'tmdb', externalId: `first-${prefix}`, kind: 'movie', title: 'First' });
    const second = await ingestMetadata({ provider: 'imdb', externalId: `second-${prefix}`, kind: 'movie', title: 'Second' });
    ids.push(first.id, second.id);
    const conflict: Metadata = { provider: 'jellyfin', externalId: `concrete-${prefix}`, kind: 'movie', title: 'Concrete file',
      externalIds: { tmdb: `first-${prefix}`, imdb: `second-${prefix}` } };
    await expect(ingestMetadata(conflict, { instanceId: instance.id })).rejects.toBeInstanceOf(CatalogueIdentityConflict);
    expect(await db.select().from(s.externalIds).where(and(eq(s.externalIds.provider, `jellyfin:${instance.id}`),
      eq(s.externalIds.externalId, conflict.externalId)))).toEqual([]);
    const isolated = await ingestMetadata(conflict, { instanceId: instance.id, isolateConflictingProviderIds: true });
    ids.push(isolated.id);
    expect(ids).toHaveLength(new Set(ids).size);
    expect((await ingestMetadata({ ...conflict, externalIds: { imdb: `second-${prefix}`, tmdb: `first-${prefix}` } },
      { instanceId: instance.id, isolateConflictingProviderIds: true })).id).toBe(isolated.id);
    expect(await db.select().from(s.externalIds).where(eq(s.externalIds.mediaId, isolated.id))).toEqual([
      expect.objectContaining({ provider: `jellyfin:${instance.id}`, externalId: conflict.externalId }),
    ]);
    const [snapshot] = await db.select().from(s.metadataSnapshots).where(eq(s.metadataSnapshots.mediaId, isolated.id));
    expect(snapshot.raw.externalIds).toEqual(conflict.externalIds);
    expect((await db.select().from(s.externalIds).where(and(eq(s.externalIds.provider, 'tmdb'), eq(s.externalIds.externalId, `first-${prefix}`))))[0].mediaId).toBe(first.id);
    expect((await db.select().from(s.externalIds).where(and(eq(s.externalIds.provider, 'imdb'), eq(s.externalIds.externalId, `second-${prefix}`))))[0].mediaId).toBe(second.id);
  } finally {
    if (ids.length) await db.delete(s.media).where(inArray(s.media.id, ids));
    await db.delete(s.providerInstances).where(eq(s.providerInstances.id, instance.id));
  }
});

run('explicit targets preserve alias ownership and the TMDB episode ownership fence', async () => {
  const db = getDb(), prefix = crypto.randomUUID(), ids: string[] = [];
  try {
    const owner = await ingestMetadata({ provider: 'tmdb', externalId: `owner-${prefix}`, kind: 'movie', title: 'Owner' });
    const target = await ingestMetadata({ provider: 'trakt', externalId: `target-${prefix}`, kind: 'movie', title: 'Target' });
    ids.push(owner.id, target.id);
    expect((await ingestMetadata({ provider: 'tmdb', externalId: `owner-${prefix}`, kind: 'movie', title: 'Explicit snapshot',
      externalIds: { imdb: `explicit-${prefix}` } }, { mediaId: target.id })).id).toBe(target.id);
    expect((await db.select().from(s.externalIds).where(and(eq(s.externalIds.provider, 'tmdb'), eq(s.externalIds.externalId, `owner-${prefix}`))))[0].mediaId).toBe(owner.id);
    expect((await db.select().from(s.externalIds).where(and(eq(s.externalIds.provider, 'imdb'), eq(s.externalIds.externalId, `explicit-${prefix}`))))[0].mediaId).toBe(target.id);

    const show = await ingestMetadata({ provider: 'tmdb', externalId: `show-${prefix}`, kind: 'show', title: 'Show' });
    ids.push(show.id);
    const episode = await ingestMetadata({ provider: 'tmdb', externalId: `episode-${prefix}`, kind: 'episode', title: 'Episode', seasonNumber: 1, episodeNumber: 1 }, { showId: show.id });
    const other = await ingestMetadata({ provider: 'tmdb', externalId: `other-${prefix}`, kind: 'episode', title: 'Other', seasonNumber: 1, episodeNumber: 2 }, { showId: show.id });
    ids.push(episode.id, other.id);
    await expect(ingestMetadata({ provider: 'tmdb', externalId: `episode-${prefix}`, kind: 'episode', title: 'Wrong owner', seasonNumber: 1, episodeNumber: 2 },
      { mediaId: other.id, showId: show.id })).rejects.toBeInstanceOf(CatalogueIdentityConflict);
  } finally {
    if (ids.length) await db.delete(s.media).where(inArray(s.media.id, ids));
  }
});

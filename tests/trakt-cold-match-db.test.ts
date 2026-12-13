import { afterAll, beforeAll, expect, spyOn, test } from 'bun:test';
import { and, eq, inArray } from 'drizzle-orm';
import { getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { createTraktResolver } from '../src/lib/catalogue/trakt-identity.server';
import { createTraktImportMatcher } from '../src/lib/sync/trakt-import-match.server';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import { TmdbAdapter } from '../src/lib/providers/tmdb/adapter.server';
import * as tmdb from '../src/lib/providers/tmdb/connection.server';
import { ProviderHttpError } from '../src/lib/server/security/provider-fetch';
import { jobExecution } from '../src/lib/server/queue/execution';

const enabled = process.env.COAST_DB_TEST === '1', run = enabled ? test : test.skip;
const savedIds = new Set<string>();
let userId: string, instanceId: string, connectionId: string;
const movie = (tmdbId: number, traktId = tmdbId + 1) => ({ movie: { title: 'Trakt movie', ids: { trakt: traktId, tmdb: tmdbId } } });
const details = (id: number) => ({ id, title: 'Verified remote movie', runtime: 110, external_ids: { imdb_id: `tt${id}` } });

beforeAll(async () => {
  if (!enabled) return;
  const db = getDb();
  const [user] = await db.insert(s.users).values({ username: `cold-match-${crypto.randomUUID()}` }).returning();
  userId = user.id;
  const [instance] = await db.insert(s.providerInstances).values({ provider: 'trakt', name: 'Cold match fixture', baseUrl: 'https://cold-match.fixture.invalid' }).returning();
  instanceId = instance.id;
  const [connection] = await db.insert(s.providerConnections).values({ userId, instanceId, status: 'connected' }).returning();
  connectionId = connection.id;
});
afterAll(async () => {
  if (!enabled) return;
  const db = getDb();
  if (savedIds.size) await db.delete(s.media).where(inArray(s.media.id, [...savedIds]));
  if (instanceId) await db.delete(s.providerInstances).where(eq(s.providerInstances.id, instanceId));
  if (userId) await db.delete(s.users).where(eq(s.users.id, userId));
});

run('one import matcher shares a missing parent across different episodes and a new matcher retries it', async () => {
  for (const status of [404, 410]) {
    const root = 9410000 + status;
    let reads = 0;
    const connection = spyOn(tmdb, 'getTmdb').mockResolvedValue(new TmdbAdapter(async () => { reads++; throw new ProviderHttpError(status); }));
    try {
      const match = createTraktImportMatcher(userId, connectionId);
      const record = (number: number) => ({ show: { title: 'Missing parent', ids: { trakt: root, tmdb: root } },
        episode: { title: `Episode ${number}`, season: 1, number, ids: { trakt: root + number, ...(number === 2 ? {} : { tmdb: root + number }) } } });
      for (let number = 1; number <= 4; number++) expect(await match(record(number))).toBeNull();
      expect(reads).toBe(1);
      const flags = await getDb().select().from(s.traktCatalogueIssues).where(and(eq(s.traktCatalogueIssues.instanceId, instanceId),
        inArray(s.traktCatalogueIssues.externalId, [1, 2, 3, 4].map(number => String(root + number)))));
      expect(flags).toHaveLength(4);
      expect(flags.every(flag => flag.reason === 'missing-tmdb-item')).toBe(true);
      await jobExecution.run({id:crypto.randomUUID(),attempts:1,purpose:'scheduled',started:performance.now(),checkpoints:0},async()=>{
        const retry = createTraktImportMatcher(userId,connectionId);
        await retry.prepare!([record(1),record(2)]);
        expect(await retry(record(1))).toBeNull();
        expect(await retry(record(2))).toBeNull(); // Only the parent carries a TMDB ID.
        expect(reads).toBe(1);
        // A corrected Trakt parent can change the binding even when the TMDB hint stays the same.
        const corrected = record(3);
        corrected.show.ids.trakt += 2000;
        expect(await retry(corrected)).toBeNull();
        const [updated] = await getDb().select().from(s.traktCatalogueIssues).where(and(eq(s.traktCatalogueIssues.instanceId,instanceId),
          eq(s.traktCatalogueIssues.externalId,String(root+3))));
        expect(updated.providerIds['Show trakt']).toBe(String(corrected.show.ids.trakt));
        const changed = record(1);
        changed.show.ids.tmdb += 1000;
        expect(await retry(changed)).toBeNull();
        expect(reads).toBe(3);
      });
      expect(await createTraktImportMatcher(userId, connectionId)(record(1))).toBeNull();
      expect(reads).toBe(4);
    } finally { connection.mockRestore(); }
  }
});

run('rate limits and provider outages remain retryable within the same resolver', async () => {
  for (const status of [429, 500, 503]) {
    const id = 9420000 + status;
    let reads = 0;
    const connection = spyOn(tmdb, 'getTmdb').mockResolvedValue(new TmdbAdapter(async () => {
      if (++reads <= 2) throw new ProviderHttpError(status);
      return details(id);
    }));
    try {
      const resolve = createTraktResolver();
      await expect(resolve(movie(id))).rejects.toMatchObject({ status });
      await expect(resolve(movie(id))).rejects.toMatchObject({ status });
      const saved = await resolve(movie(id));
      expect(saved).not.toBeNull(); savedIds.add(saved!.id);
      expect(reads).toBe(3);
    } finally { connection.mockRestore(); }
  }
});

run('native alias repairs and complete TMDB repairs bypass a memoized miss immediately', async () => {
  let reads = 0;
  const connection = spyOn(tmdb, 'getTmdb').mockResolvedValue(new TmdbAdapter(async () => { reads++; throw new ProviderHttpError(404); }));
  try {
    const resolve = createTraktResolver();
    const nativeId = 9430001, canonicalId = 9430003;
    await expect(resolve(movie(nativeId))).rejects.toMatchObject({ status: 404 });
    const native = await ingestMetadata({ provider: 'trakt', externalId: String(nativeId + 1), kind: 'movie', title: 'Native repair' });
    savedIds.add(native.id);
    expect((await resolve(movie(nativeId)))?.id).toBe(native.id);
    expect(reads).toBe(1);

    await expect(resolve(movie(canonicalId))).rejects.toMatchObject({ status: 404 });
    const canonical = await ingestMetadata({ provider: 'tmdb', externalId: String(canonicalId), kind: 'movie', title: 'Canonical repair' }, { complete: true });
    savedIds.add(canonical.id);
    expect((await resolve(movie(canonicalId)))?.id).toBe(canonical.id);
    expect(reads).toBe(2);
  } finally { connection.mockRestore(); }
});

run('existing movie identities skip freshness checks unless excluded or conflicting', async () => {
  const cases = ['current', 'shell', 'stale', 'excluded', 'old-version', 'other-language', 'other-region', 'imdb-difference'] as const;
  let reads = 0;
  const connection = spyOn(tmdb, 'getTmdb').mockResolvedValue(new TmdbAdapter(async path => {
    reads++;
    const id = Number(new URL(path, 'https://fixture.invalid').pathname.split('/').at(-1));
    return details(id);
  }));
  try {
    for (const [index, kind] of cases.entries()) {
      const id = 9440000 + index * 10;
      const saved = await ingestMetadata({ provider: 'tmdb', externalId: String(id), kind: 'movie', title: 'Existing movie',
        externalIds: { imdb: `tt${id}` }, language: kind === 'other-language' ? 'fr-FR' : 'en-US',
        region: kind === 'other-region' ? 'US' : 'GB' }, { complete: kind !== 'shell' });
      savedIds.add(saved.id);
      if (kind === 'excluded') await getDb().update(s.media).set({ catalogueExcluded: true }).where(eq(s.media.id, saved.id));
      if (kind === 'stale' || kind === 'old-version') {
        const [snapshot] = await getDb().select().from(s.metadataSnapshots).where(eq(s.metadataSnapshots.mediaId, saved.id));
        const raw = { ...snapshot.raw, ...(kind === 'stale' ? { detailsUpdatedAt: new Date(Date.now() - 8 * 86400000).toISOString() } : { detailVersion: 2 }) };
        await getDb().update(s.metadataSnapshots).set({ raw }).where(eq(s.metadataSnapshots.id, snapshot.id));
      }
      const before = reads;
      const input = movie(id);
      const record = kind === 'imdb-difference' ? { movie: { ...input.movie, ids: { ...input.movie.ids, imdb: `tt${id + 4}` } } } : input;
      expect((await createTraktResolver()(record))?.id).toBe(saved.id);
      expect(reads - before).toBe(kind === 'excluded' || kind === 'imdb-difference' ? 1 : 0);
      const [canonical] = await getDb().select().from(s.media).where(eq(s.media.id, saved.id));
      expect(canonical.catalogueExcluded).toBe(false);
    }
  } finally { connection.mockRestore(); }
});

run('concurrent root imports share public metadata while retaining every distinct Trakt alias', async () => {
  const id = 9450000;
  let reads = 0;
  const connection = spyOn(tmdb, 'getTmdb').mockResolvedValue(new TmdbAdapter(async () => {
    reads++; await Bun.sleep(80); return details(id);
  }));
  try {
    const resolve = createTraktResolver();
    const saved = await Promise.all([1, 2, 3, 4].map(offset => resolve(movie(id, id + offset))));
    expect(saved.every(Boolean)).toBe(true);
    saved.forEach(item => savedIds.add(item!.id));
    expect(new Set(saved.map(item => item!.id)).size).toBe(1);
    expect(reads).toBe(1);
    const aliases = await getDb().select().from(s.externalIds).where(and(eq(s.externalIds.mediaId, saved[0]!.id), eq(s.externalIds.provider, 'trakt')));
    expect(aliases.map(alias => alias.externalId).sort()).toEqual([1, 2, 3, 4].map(offset => String(id + offset)).sort());
  } finally { connection.mockRestore(); }
});

run('root misses are scoped to medium, TMDB identity and the anthology TVDB hint', async () => {
  let reads = 0;
  const connection = spyOn(tmdb, 'getTmdb').mockResolvedValue(new TmdbAdapter(async () => { reads++; throw new ProviderHttpError(404); }));
  try {
    const resolve = createTraktResolver(), id = 9460000;
    const inputs = [
      { show: { title: 'First hint', ids: { trakt: id, tmdb: id, tvdb: id + 1 } } },
      { show: { title: 'Second hint', ids: { trakt: id, tmdb: id, tvdb: id + 2 } } },
      { show: { title: 'Different source', ids: { trakt: id + 3, tmdb: id + 3, tvdb: id + 1 } } },
      movie(id),
    ];
    for (const input of inputs) await expect(resolve(input)).rejects.toMatchObject({ status: 404 });
    expect(reads).toBe(4);
    for (const input of inputs) await expect(resolve(input)).rejects.toMatchObject({ status: 404 });
    expect(reads).toBe(4);
  } finally { connection.mockRestore(); }
});

run('Trakt supplies one fallback parent after a definitive miss and never masks a transient error', async () => {
  let reads = 0;
  const adapter = new TmdbAdapter(async path => {
    if (path.includes('/season/1')) throw new ProviderHttpError(404);
    if (path.includes('/tv/9481003?')) return {id:9481003,name:'Canonical show',external_ids:{tvdb_id:9481001}};
    if (!path.includes('/find/')) throw new Error('Unexpected provider request');
    reads++;
    if (reads === 1) throw new ProviderHttpError(503);
    return { tv_results: [] };
  },'en-US','GB',crypto.randomUUID());
  const connection = spyOn(tmdb,'getTmdb').mockResolvedValue(adapter);
  const input = (number: number) => ({
    show: { title:'Unresolved parent', ids:{trakt:9481001, imdb:'tt9481001', tvdb:9481001} },
    episode: { title:'Episode', number, season:1, ids:{trakt:9481100+number} },
  });
  try {
    await expect(createTraktResolver()(input(1))).rejects.toBeInstanceOf(ProviderHttpError);
    const one = await createTraktResolver()(input(1));
    const two = await createTraktResolver()(input(2));
    expect(one?.kind).toBe('episode');
    expect(two?.kind).toBe('episode');
    if (!one || !two) throw new Error('Missing Trakt children');
    expect(reads).toBe(3);
    const db = getDb();
    const children = await db.select().from(s.episodes).where(inArray(s.episodes.mediaId,[one.id,two.id]));
    expect(children).toHaveLength(2);
    expect(children[0].showId).toBe(children[1].showId);
    expect(children[0].seasonId).toBe(children[1].seasonId);
    expect((await createTraktResolver()(input(1)))?.id).toBe(one.id);
    const other = input(1);
    other.episode.ids.trakt += 100;
    await expect(createTraktResolver()(other)).rejects.toThrow();
    const wrongParent = input(1);
    wrongParent.show.ids.trakt++;
    await expect(createTraktResolver()(wrongParent)).rejects.toThrow();
    const claimed = input(1);
    const resolved = await createTraktResolver()({...claimed,show:{...claimed.show,ids:{...claimed.show.ids,tmdb:9481003}}});
    expect(resolved?.id).toBe(one.id);
    const [canonical] = await db.select().from(s.externalIds).where(and(
      eq(s.externalIds.provider,'tmdb'),eq(s.externalIds.mediaKind,'show'),eq(s.externalIds.externalId,'9481003')));
    expect(canonical.mediaId).toBe(children[0].showId);
    expect(await createTraktResolver()(input(3))).toBeNull();
    expect((await createTraktResolver()(input(1)))?.id).toBe(one.id);
  } finally { connection.mockRestore(); }
});

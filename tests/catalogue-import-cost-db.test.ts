import { expect, spyOn, test } from 'bun:test';
import { and, eq, inArray } from 'drizzle-orm';
import { getDb, getSql } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { importTmdb, ingestMetadata, refreshMedia } from '../src/lib/catalogue/service.server';
import { resolveTrakt } from '../src/lib/catalogue/trakt-identity.server';
import { TmdbAdapter } from '../src/lib/providers/tmdb/adapter.server';
import * as tmdb from '../src/lib/providers/tmdb/connection.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;

run('collection refresh keeps rich details, batches new movies and skips unchanged snapshots and positions', async () => {
  const db = getDb(), sql = getSql();
  const collection = await ingestMetadata({provider:'tmdb',kind:'collection',externalId:'98124001',title:'Collection'});
  const existing = await ingestMetadata({provider:'tmdb',kind:'movie',externalId:'98124001',title:'First',
    genres:['Drama'],runtimeMinutes:97,artwork:{logo:'existing-logo'},externalIds:{imdb:'tt98124001'}}, {complete:true});
  const parts = [1,2,3].map(i => ({id:98124000+i, title:'Part '+i}));
  const fake = spyOn(tmdb,'getTmdb').mockResolvedValue(new TmdbAdapter(async path => {
    expect(path).toStartWith('/3/collection/98124001?');
    return {id:98124001,name:'Collection',parts};
  },'en-US','GB',crypto.randomUUID()));
  type Version = {child_id:string;relation:string;snapshot:string;title:string;raw:Record<string,unknown>};
  const versions = () => sql<Version[]>`select link.child_id, link.xmin::text as relation, m.xmin::text as snapshot,
    m.title,m.runtime_minutes,m.genres,m.raw from media_relationships link
    join metadata_snapshots m on m.media_id=link.child_id and m.provider='tmdb'
    where link.parent_id=${collection.id} and link.kind='collection' order by link.position`;
  const transactions = spyOn(db,'transaction');
  try {
    expect((await refreshMedia(collection.id)).id).toBe(collection.id);
    expect(transactions.mock.calls.length).toBe(1);
    const first = await versions();
    expect(first.map(item => item.title)).toEqual(['Part 1','Part 2','Part 3']);
    expect(first[0]).toMatchObject({child_id:existing.id,runtime_minutes:97,genres:['Drama'],
      raw:{detailLoaded:true,artwork:{logo:'existing-logo'},externalIds:{imdb:'tt98124001'}}});
    expect(first[1].raw.detailLoaded).toBeUndefined();
    await refreshMedia(collection.id);
    expect(await versions()).toEqual(first);
    [parts[0],parts[1]]=[parts[1],parts[0]];
    parts[2].title='Updated';
    await refreshMedia(collection.id);
    const last = await versions();
    expect(last.map(item=>item.child_id)).toEqual([first[1].child_id,existing.id,first[2].child_id]);
    expect(last[0].snapshot).toBe(first[1].snapshot);
    expect(last[2].relation).toBe(first[2].relation);
    expect(last[2].title).toBe('Updated');
  } finally {
    transactions.mockRestore();
    fake.mockRestore();
    const ids = (await versions()).map(row=>row.child_id);
    await db.delete(s.media).where(inArray(s.media.id,[collection.id,existing.id,...ids]));
  }
});

run('a cold Trakt movie import and repeated TMDB refresh publish complete metadata without losing identities', async () => {
  const db = getDb(), sql = getSql();
  const remoteId = 98123001, collectionId = remoteId + 1, traktId = remoteId + 2;
  let revision = 1;
  const requests: string[] = [], savedIds: string[] = [];
  const adapter = new TmdbAdapter(async path => {
    requests.push(path);
    expect(path).toStartWith(`/3/movie/${remoteId}?`);
    return {
      id: remoteId, title: `Canonical title ${revision}`, original_title: 'Original title',
      overview: `Complete overview ${revision}`, runtime: 100 + revision,
      release_date: '2026-12-01', poster_path: '/poster.jpg', backdrop_path: '/backdrop.jpg',
      genres: [{ name: 'Drama' }], external_ids: { imdb_id: `tt${remoteId}` },
      belongs_to_collection: { id: collectionId, name: 'Canonical collection' },
      keywords: { keywords: [{ id: revision, name: `Theme ${revision}` }] },
      images: { logos: [{ file_path: '/logo.png', iso_639_1: 'en' }] },
      credits: { cast: [{ id: 21, name: 'Actor', character: 'Character', profile_path: '/actor.jpg' }],
        crew: [{ id: 22, name: 'Director', job: 'Director' }] },
      release_dates: { results: [{ iso_3166_1: 'GB', release_dates: [{ certification: '12' }] }] },
    };
  }, 'en-US', 'GB', 'catalogue-import-cost');
  const connection = spyOn(tmdb, 'getTmdb').mockResolvedValue(adapter);
  // Count actual database row writes; triggers exist only in this disposable
  // test database and do not instrument production request/ingest code.
  await sql.unsafe('create table coast_import_cost_rows (owner uuid, source text)');
  await sql.unsafe(`create function coast_import_cost_row() returns trigger language plpgsql as $$
    begin
      insert into coast_import_cost_rows(owner,source)
        values((to_jsonb(new)->>case when tg_table_name='work_features' then 'work_id' else 'media_id' end)::uuid,tg_table_name);
      return new;
    end $$`);
  await sql.unsafe('create trigger coast_import_cost_snapshot after insert or update on metadata_snapshots for each row execute function coast_import_cost_row()');
  await sql.unsafe('create trigger coast_import_cost_features after insert or update on work_features for each row execute function coast_import_cost_row()');
  const costs: { phase: string; snapshotWrites: number; featureWrites: number; elapsedMs: number }[] = [];
  const recordCost = async (phase: string, id: string, start: number) => {
    const [counts] = await sql`select count(*) filter(where source='metadata_snapshots')::int as snapshots,
      count(*) filter(where source='work_features')::int as features from coast_import_cost_rows where owner=${id}`;
    costs.push({ phase, snapshotWrites: counts.snapshots, featureWrites: counts.features, elapsedMs: performance.now() - start });
    await sql.unsafe('truncate coast_import_cost_rows');
  };
  try {
    const started = performance.now();
    const saved = await resolveTrakt({ movie: { title: 'Trakt title', ids: { trakt: traktId, tmdb: remoteId } } });
    expect(saved).not.toBeNull();
    savedIds.push(saved!.id);
    await recordCost('cold-movie', saved!.id, started);
    expect(saved).toMatchObject({ title: 'Canonical title 1', runtimeMinutes: 101 });

    revision = 2;
    const refreshStarted = performance.now();
    const refreshed = await importTmdb('movie', String(remoteId), { includeRecommendations: false });
    await recordCost('refreshed-movie', refreshed.id, refreshStarted);
    expect(refreshed).toMatchObject({ id: saved!.id, kind: 'movie' });

    const [snapshot] = await db.select().from(s.metadataSnapshots).where(and(eq(s.metadataSnapshots.mediaId, saved!.id), eq(s.metadataSnapshots.provider, 'tmdb')));
    expect(snapshot).toMatchObject({ title: 'Canonical title 2', overview: 'Complete overview 2', runtimeMinutes: 102,
      certificate: '12', language: 'en-US', region: 'GB' });
    expect(snapshot.raw).toMatchObject({ detailLoaded: true, detailVersion: 3, title: 'Canonical title 2',
      facts: { credits: [{ id: '22', name: 'Director', role: 'Director' }] },
      cast: [{ id: 21, name: 'Actor', character: 'Character' }] });
    expect(snapshot.raw.detailsUpdatedAt).toBeString();
    expect((await db.select().from(s.metadataSnapshots).where(eq(s.metadataSnapshots.mediaId, saved!.id)))).toHaveLength(1);
    const [features] = await db.select().from(s.workFeatures).where(eq(s.workFeatures.workId, saved!.id));
    expect(features.features.tags).toEqual([{ id: 'tmdb:2', name: 'Theme 2' }]);
    const aliases = await db.select().from(s.externalIds).where(eq(s.externalIds.mediaId, saved!.id));
    expect(aliases.map(row => `${row.provider}:${row.externalId}`).sort()).toEqual([`imdb:tt${remoteId}`, `tmdb:${remoteId}`, `trakt:${traktId}`].sort());
    const [parent] = await db.select().from(s.externalIds).where(and(eq(s.externalIds.provider, 'tmdb'), eq(s.externalIds.mediaKind, 'collection'), eq(s.externalIds.externalId, String(collectionId))));
    savedIds.push(parent.mediaId);
    expect(await db.select().from(s.mediaRelationships).where(and(eq(s.mediaRelationships.parentId, parent.mediaId), eq(s.mediaRelationships.childId, saved!.id))))
      .toEqual([expect.objectContaining({ kind: 'collection' })]);
    expect(requests).toHaveLength(2);
    expect(requests.every(path => !new URL(path, 'https://fixture.invalid').searchParams.get('append_to_response')!.includes('recommendations'))).toBe(true);
    expect(costs.every(cost => cost.snapshotWrites > 0 && cost.featureWrites > 0)).toBe(true);
    console.log('CATALOGUE_IMPORT_COST ' + JSON.stringify(costs));
  } finally {
    connection.mockRestore();
    await sql.unsafe('drop trigger coast_import_cost_snapshot on metadata_snapshots');
    await sql.unsafe('drop trigger coast_import_cost_features on work_features');
    await sql.unsafe('drop function coast_import_cost_row()');
    await sql.unsafe('drop table coast_import_cost_rows');
    if (savedIds.length) await db.delete(s.media).where(inArray(s.media.id, savedIds));
  }
});

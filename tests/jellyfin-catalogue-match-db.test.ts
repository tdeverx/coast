import { expect, spyOn, test } from 'bun:test';
import { eq, sql } from 'drizzle-orm';
import { getDb, getSql } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { JellyfinAdapter } from '../src/lib/providers/jellyfin/adapter.server';
import { TmdbAdapter } from '../src/lib/providers/tmdb/adapter.server';
import * as tmdbConnection from '../src/lib/providers/tmdb/connection.server';
import { syncJellyfinChanges } from '../src/lib/sync/jellyfin.server';
import { detailsData, mediaViewsForIds } from '../src/lib/server/queries/media';
import { progressData } from '../src/lib/server/queries/progress';
import { libraryData } from '../src/lib/server/queries/library';
import { viewingRecency } from '../src/lib/server/queries/viewing-recency';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import { track } from '../src/lib/core/tracking/service.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;

run('Jellyfin gaps stay out of the catalogue and title mismatches keep a playable TMDB episode', async () => {
  const db = getDb();
  const id = () => crypto.randomUUID().replaceAll('-', '');
  const [user] = await db.insert(s.users).values({ username: 'catalogue-fixture' }).returning();
  const [instance] = await db.insert(s.providerInstances).values({
    provider: 'jellyfin', name: 'Fixture library', baseUrl: 'https://catalogue.fixture.invalid',
  }).returning();
  const [connection] = await db.insert(s.providerConnections).values({
    userId: user.id, instanceId: instance.id, externalUserId: id(), status: 'connected', credentials: 'unused',
    settings: { importPlayback: false },
  }).returning();
  const show = { Id: id(), Type: 'Series', Name: 'Local series', ProviderIds: { Tmdb: '991001' } };
  const episode = {
    Id: id(), Type: 'Episode', Name: 'The Jellyfin name',
    SeriesId: show.Id, SeriesName: show.Name, ParentIndexNumber: 2, IndexNumber: 8, ProviderIds: { Tmdb: '991008' },
  };
  const phantom = {
    ...episode, Id: id(), Name: 'The extra episode',
    IndexNumber: 9, ProviderIds: { Tvdb: '991009' },
  };
  const legacy = {
    ...episode, Id: id(), Name: 'Legacy extra episode',
    IndexNumber: 10, ProviderIds: { Tmdb: '991010' },
  };
  const special = {
    ...episode, Id: id(), Name: 'The special', ParentIndexNumber: 0, IndexNumber: 1, ProviderIds: { Tmdb: '991099' },
  };
  const items = [show, episode, phantom, special, legacy];
  const jellyfin = new JellyfinAdapter(async path => {
    if (path === '/System/Info/Public') return {
      Id: 'catalogue-fixture', ServerName: 'Fixture library', ProductName: 'Jellyfin Server', Version: '12.1.0',
    };
    const ids = new URL(path, 'https://catalogue.fixture.invalid').searchParams.get('ids')?.split(',') ?? [];
    const found = items.filter(item => ids.includes(item.Id));
    return { Items: found, TotalRecordCount: found.length, StartIndex: 0 };
  }, user.id, 'unused');
  const tmdb = new TmdbAdapter(async path => {
    if (path.startsWith('/3/tv/991001/season/2?')) return {
      id: 991002, name: 'Season 2', season_number: 2,
      episodes: [{ id: 991008, name: 'The TMDB name', season_number: 2, episode_number: 8, air_date: '2024-01-01' }],
    };
    if (path.startsWith('/3/tv/991001/season/0?')) return {
      id: 991090, name: 'Specials', season_number: 0,
      episodes: [{ id: 991099, name: special.Name, season_number: 0, episode_number: 1, air_date: '2023-12-01' }],
    };
    if (path.startsWith('/3/tv/991001?')) return { id: 991001, name: 'The canonical series' };
    throw new Error(`Unexpected test TMDB path: ${path}`);
  });
  const getTmdb = spyOn(tmdbConnection, 'getTmdb').mockResolvedValue(tmdb);
  const sync = (video: string[]) => syncJellyfinChanges(user.id, connection.id, 'user', { video, music: [] }, {
    adapter: jellyfin, instance, connection,
  });
  try {
    await sync([show.Id]);
    const [mapped] = await db.select({ id: s.providerItems.mediaId }).from(s.providerItems)
      .where(eq(s.providerItems.externalId, show.Id));
    expect((await detailsData(user.id, mapped.id)).next).toBeNull();
    expect((await mediaViewsForIds(user.id, [mapped.id]))[0]).toMatchObject({ available: true, canOpen: false });
    await sync([special.Id]);
    const [specialItem] = await db.select({ id: s.providerItems.mediaId }).from(s.providerItems)
      .where(eq(s.providerItems.externalId, special.Id));
    await track(user.id, { mediaId: specialItem.id, action: 'progress', positionSeconds: 70, durationSeconds: 300 });
    await db.insert(s.upNext).values({ userId: user.id, mediaId: specialItem.id });
    expect((await detailsData(user.id, specialItem.id)).next?.id).toBe(specialItem.id);
    expect((await detailsData(user.id, mapped.id)).next).toBeNull();
    expect((await progressData(user.id, { view: 'watching' })).items.map(item => item.id)).not.toContain(specialItem.id);
    expect((await progressData(user.id, { view: 'up-next' })).items.map(item => item.id)).not.toContain(specialItem.id);
    const [resume] = await db.select().from(s.trackingState).where(eq(s.trackingState.mediaId, specialItem.id));
    expect(resume.positionSeconds).toBe(70);
    await sync([episode.Id, phantom.Id]);
    const [canonical] = await db.select().from(s.episodes).where(eq(s.episodes.seasonNumber, 2));
    expect(canonical.episodeNumber).toBe(8);
    expect(await db.select().from(s.episodes).where(eq(s.episodes.seasonNumber, 2))).toHaveLength(1);
    const issues = await db.select().from(s.jellyfinCatalogueIssues);
    expect(issues).toContainEqual(expect.objectContaining({
      externalId: episode.Id, reason: 'episode-title', title: episode.Name, tmdbTitle: 'The TMDB name',
    }));
    expect(issues).toContainEqual(expect.objectContaining({
      externalId: phantom.Id, reason: 'missing-tmdb-episode', seasonNumber: 2, episodeNumber: 9,
    }));
    const details = await detailsData(user.id, canonical.mediaId);
    expect(details.item).toMatchObject({ title: 'The TMDB name', available: true, canOpen: true });
    expect((await mediaViewsForIds(user.id, [mapped.id]))[0].canOpen).toBe(true);
    episode.Name = 'The TMDB name';
    await sync([episode.Id]);
    expect(await db.select().from(s.jellyfinCatalogueIssues).where(eq(s.jellyfinCatalogueIssues.externalId, episode.Id))).toEqual([]);
    expect((await detailsData(user.id, canonical.mediaId)).item.available).toBe(true);

    const legacyEpisode = await ingestMetadata({ provider: 'jellyfin', externalId: legacy.Id, kind: 'episode',
      title: legacy.Name, seasonNumber: 2, episodeNumber: 10, externalIds: { tmdb: legacy.ProviderIds.Tmdb } },
    { instanceId: instance.id, showId: mapped.id, seasonId: canonical.seasonId! });
    await db.insert(s.providerItems).values({ instanceId: instance.id, externalId: legacy.Id,
      kind: 'episode', mediaId: legacyEpisode.id });
    await track(user.id, { mediaId: canonical.mediaId, action: 'watch' });
    const parents = () => mediaViewsForIds(user.id, [mapped.id, canonical.seasonId!]);
    for (const parent of await parents())
      expect(parent).toMatchObject({ totalEpisodes: 2, completedEpisodes: 1, watched: false });
    await sync([legacy.Id]);
    for (const parent of await parents())
      expect(parent).toMatchObject({ totalEpisodes: 1, completedEpisodes: 1, watched: true });
    expect((await db.select().from(s.media).where(eq(s.media.id, legacyEpisode.id)))[0].catalogueExcluded).toBe(true);
    await db.delete(s.providerItems).where(eq(s.providerItems.mediaId, legacyEpisode.id));
  } finally {
    getTmdb.mockRestore();
  }
});

run('legacy Jellyfin-only episodes leave the season without deleting their watches', async () => {
  const db = getDb();
  const [user] = await db.insert(s.users).values({ username: 'legacy-catalogue-fixture' }).returning();
  const [instance] = await db.insert(s.providerInstances).values({
    provider: 'jellyfin', name: 'Legacy fixture library', baseUrl: 'https://legacy.fixture.invalid',
  }).returning();
  const [connection] = await db.insert(s.providerConnections).values({
    userId: user.id, instanceId: instance.id, status: 'connected',
  }).returning();
  const show = await ingestMetadata({ provider: 'tmdb', externalId: '992001', kind: 'show', title: 'Legacy case' });
  const season = await ingestMetadata({ provider: 'tmdb', externalId: '992001:season:2', kind: 'season',
    seasonNumber: 2, title: 'Season 2' }, { showId: show.id });
  const actual = await ingestMetadata({ provider: 'tmdb', externalId: '992008', kind: 'episode',
    seasonNumber: 2, episodeNumber: 8, title: 'Finale', releaseDate: '2024-01-01' }, { showId: show.id, seasonId: season.id });
  const phantom = await ingestMetadata({ provider: 'jellyfin', externalId: 'legacy-extra', kind: 'episode',
    seasonNumber: 2, episodeNumber: 9, title: 'Stray item' }, { instanceId: instance.id, showId: show.id, seasonId: season.id });
  const [permittedEpisode] = await db.insert(s.providerItems).values([
    { instanceId: instance.id, externalId: 'legacy-finale', kind: 'episode', mediaId: actual.id },
    { instanceId: instance.id, externalId: 'legacy-extra', kind: 'episode', mediaId: phantom.id },
  ]).returning();
  await db.insert(s.availability).values({ userId: user.id, connectionId: connection.id,
    providerItemId: permittedEpisode.id, mediaId: actual.id });
  const lastRealWatch = new Date('2025-01-01T00:00:00Z');
  await db.insert(s.trackingEvents).values({ userId: user.id, mediaId: phantom.id, action: 'watch',
    applied: true, occurredAtKnown: true, occurredAt: new Date('2025-10-01T00:00:00Z') });
  await db.insert(s.trackingState).values([
    { userId: user.id, mediaId: season.id, totalEpisodes: 2, completedEpisodes: 1 },
    { userId: user.id, mediaId: actual.id, watched: true, playCount: 1, lastWatchedAt: lastRealWatch },
  ]);
  const migration = await Bun.file(new URL('../drizzle/0094_jellyfin_catalogue_matching.sql', import.meta.url)).text();
  const backfill = migration.slice(migration.indexOf('-- Preserve the identities'));
  await getSql().begin(async tx => {
    for (const statement of backfill.split('--> statement-breakpoint')) await tx.unsafe(statement);
  });
  expect((await detailsData(user.id, season.id)).episodes.map(row => row.id)).toEqual([actual.id]);
  expect(await db.select().from(s.trackingEvents).where(eq(s.trackingEvents.mediaId, phantom.id))).toHaveLength(1);
  expect((await db.select().from(s.trackingState).where(eq(s.trackingState.mediaId, season.id)))[0])
    .toMatchObject({ totalEpisodes: 1, completedEpisodes: 1, watched: true });
  expect((await libraryData(user.id, { kind: 'show', tracking: 'watched' })).items.map(item => item.id))
    .toContain(show.id);
  const [recency] = await db.select({ date: sql<string>`${viewingRecency(user.id)}::text` })
    .from(s.media).where(eq(s.media.id, show.id));
  expect(new Date(recency.date)).toEqual(lastRealWatch);
});

run('negative episode evidence expires and changes with the source, slot and TMDB metadata',async()=>{
 const {childEvidence,catalogueIssue,saveUnmappedIssues}=await import('../src/lib/sync/jellyfin-catalogue.server');
 const db=getDb();
 const [instance]=await db.insert(s.providerInstances).values({provider:'jellyfin',name:'Library',baseUrl:'https://fixture.invalid'}).returning();
 const show=await ingestMetadata({provider:'tmdb',externalId:'987678',kind:'show',title:'Show'});
 const item={kind:'episode' as const,id:crypto.randomUUID(),showId:crypto.randomUUID(),seasonNumber:1,episodeNumber:2,
   metadata:{provider:'jellyfin',kind:'episode' as const,externalId:'1',title:'Unmapped',externalIds:{tvdb:'101'}},sources:[]};
 const lookup=async()=>({source:item.showId,showId:show.id,tmdbId:'987678'});
 const load=async()=>(await childEvidence(instance.id,[item],lookup))[0];
 const first=await load();
 expect(first.reason).toBeNull();
 await db.transaction(tx=>saveUnmappedIssues(tx,instance.id,[{...catalogueIssue(instance.id,item,'missing-tmdb-episode'),
   resolutionHash:first.hash,retryAt:new Date(Date.now()+3600000)}]));
 expect((await load()).reason).toBe('missing-tmdb-episode');
 item.metadata.externalIds.tvdb='102';
 expect((await load()).reason).toBeNull();
 item.metadata.externalIds.tvdb='101';
 item.episodeNumber=3;
 expect((await load()).reason).toBeNull();
 item.episodeNumber=2;
 await db.update(s.jellyfinCatalogueIssues).set({retryAt:new Date(0)}).where(eq(s.jellyfinCatalogueIssues.instanceId,instance.id));
 expect((await load()).reason).toBeNull();
 await db.update(s.metadataSnapshots).set({branchHash:'changed'}).where(eq(s.metadataSnapshots.mediaId,show.id));
 expect((await load()).hash).not.toBe(first.hash);
});

import { beforeAll, afterAll, test, expect, spyOn } from 'bun:test';
import { eq, inArray } from 'drizzle-orm';
import { getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { ensureDetails, importTmdb, ingestMetadata, refreshMedia } from '../src/lib/catalogue/service.server';
import * as tmdb from '../src/lib/providers/tmdb/connection.server';
import { TmdbAdapter } from '../src/lib/providers/tmdb/adapter.server';
import { ProviderHttpError } from '../src/lib/server/security/provider-fetch';
import { detailsData } from '../src/lib/server/queries/media';
import { playbackDetails } from '../src/lib/playback/service.server';
import { resolveTrakt } from '../src/lib/catalogue/trakt-identity.server';
const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const uid = crypto.randomUUID(),
  ids: string[] = [];
let show: string, season: string, episode: string, collection: string, movie: string;
beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  await getDb()
    .insert(s.users)
    .values({ id: uid, username: `details-${uid}`, passwordHash: 'test-unused' });
  const add = async (
    metadata: Parameters<typeof ingestMetadata>[0],
    options?: Parameters<typeof ingestMetadata>[1]
  ) => {
    const saved = await ingestMetadata(metadata, options);
    ids.push(saved.id);
    return saved.id;
  };
  show = await add({
    provider: 'tmdb',
    externalId: `show-${uid}`,
    kind: 'show',
    facts: { networks: [{ id: '7', name: 'Harbour Channel' }, { id: '8', name: 'Another' }] },
    title: 'Show',
    cast: [{ id: 1, name: 'Show cast', character: 'Main' }],
  });
  season = await add(
    {
      provider: 'tmdb',
      externalId: `season-${uid}`,
      kind: 'season',
      title: 'Named season',
      seasonNumber: 1,
    },
    { showId: show }
  );
  episode = await add(
    {
      provider: 'tmdb',
      externalId: `episode-${uid}`,
      kind: 'episode',
      title: 'Episode',
      releaseDate: '2026-10-01',
      runtimeMinutes: 45,
      seasonNumber: 1,
      episodeNumber: 1,
      cast: [{ id: 2, name: 'Episode guest', character: 'Guest' }],
    },
    { showId: show, seasonId: season }
  );
  movie = await add({
    provider: 'tmdb',
    externalId: `movie-${uid}`,
    kind: 'movie',
    title: 'Movie',
  });
  collection = await add({
    provider: 'tmdb',
    externalId: `collection-${uid}`,
    kind: 'collection',
    title: 'Ordered collection',
  });
  await getDb()
    .insert(s.mediaRelationships)
    .values([
      { parentId: collection, childId: episode, kind: 'collection', position: 0 },
      { parentId: collection, childId: movie, kind: 'collection', position: 1 },
    ]);
});
afterAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  if (ids.length) await getDb().delete(s.media).where(inArray(s.media.id, ids));
  await getDb().delete(s.users).where(eq(s.users.id, uid));
});
run('show details return season posters without hydrating every episode', async () => {
  const data = await detailsData(uid, show);
  expect(data.episodes).toEqual([]);
  expect(data.maker).toEqual({ kind: 'networks', name: 'Harbour Channel' });
  expect(data.seasons.map((s) => s.item?.id)).toEqual([season]);
  expect(data.cast[0].name).toBe('Show cast');
});
run('season and episode details retain hierarchy and specific credits', async () => {
  const seasonData = await detailsData(uid, season);
  expect(seasonData.episodes.map((e) => e.id)).toEqual([episode]);
  expect(seasonData.episodes[0]).toMatchObject({releaseDate:'2026-10-01',runtimeMinutes:45});
  expect(seasonData.parents.map((p) => p.id)).toEqual([show]);
  const episodeData = await detailsData(uid, episode);
  expect(episodeData.parents.map((p) => p.id)).toEqual([show, season]);
  expect(episodeData.cast[0].name).toBe('Episode guest');
  const labels = await playbackDetails([{ id: episode, kind: 'episode' }, { id: movie, kind: 'movie', year: 2026 }]);
  expect(labels.get(episode)).toEqual({ detail: 'Show · S01 E01', episode: { seriesTitle: 'Show', episodeCode: 'S01E01' } });
  expect(labels.get(movie)).toEqual({ detail: '2026 · Movie' });
});
run('collection page preserves the explicit mixed sequence', async () => {
  const data = await detailsData(uid, collection);
  expect(data.members.map((m) => m.id)).toEqual([episode, movie]);
  expect(data.members.every((m) => m.sequence)).toBe(true);
});

run('optional TMDB reads share missing results but retry outages and recheck changed credentials', async () => {
  let calls=0,status=404,scope='configured-tmdb';
  const connection=spyOn(tmdb,'getTmdb').mockImplementation(async () =>
    new TmdbAdapter(async () => { calls++; throw new ProviderHttpError(status); }, 'en-US', 'GB', scope));
  try {
    expect(await Promise.all([ensureDetails(uid,movie),ensureDetails(uid,movie)])).toEqual([false,false]);
    expect(await ensureDetails(uid,movie)).toBe(false);
    expect(calls).toBe(1);
    scope='rotated-tmdb';
    status=503;
    for(let attempt=0;attempt<2;attempt++)
      await expect(ensureDetails(uid,movie)).rejects.toMatchObject({status:503});
    expect(calls).toBe(3);
  }finally{connection.mockRestore();}
});

run('members reuse complete TMDB details only for the requested language and region', async () => {
  const second=crypto.randomUUID(), externalId='841234';
  const title=await ingestMetadata({provider:'tmdb',externalId,kind:'movie',title:'Titre partagé',
    region:'GB',language:'fr-FR',recommendations:[]},{complete:true});
  ids.push(title.id);
  const db=getDb();
  await db.insert(s.users).values({id:second,username:`details-${second}`,passwordHash:'test-unused'});
  const calls:string[]=[];
  const connection=spyOn(tmdb,'getTmdb').mockImplementation(async (language,region) => new TmdbAdapter(async () => {
    calls.push(`${language}/${region}`);
    return {id:Number(externalId),title:'Shared title'};
  },language,region,'shared-detail-fixture'));
  try {
    expect(await ensureDetails(uid,title.id)).toBe(true);
    expect(await ensureDetails(second,title.id)).toBe(false);
    expect(calls).toEqual(['en-US/GB']);
    await db.update(s.users).set({settings:{region:'US'}}).where(eq(s.users.id,second));
    expect(await ensureDetails(second,title.id)).toBe(true);
    expect(await ensureDetails(second,title.id)).toBe(false);
    expect(await ensureDetails(uid,title.id)).toBe(false);
    expect(calls).toEqual(['en-US/GB','en-US/US']);
  } finally {
    connection.mockRestore();
    await db.delete(s.users).where(eq(s.users.id,second));
  }
});

run(
  'media activity shares profile watch semantics, scopes descendants and separates undated history',
  async () => {
    const { mediaStatistics } = await import('../src/lib/server/queries/media-statistics');
    const { profileActivity } = await import('../src/lib/server/queries/profile');
    const now = new Date('2026-09-28T12:00:00Z');
    const rows = [
      { mediaId: episode, action: 'watch' as const, occurredAt: new Date('2026-09-01T10:00:00Z') },
      { mediaId: episode, action: 'watch' as const, occurredAt: new Date('2026-09-02T10:00:00Z') },
      {
        mediaId: episode,
        action: 'watch' as const,
        rewatch: true,
        occurredAt: new Date('2026-09-03T10:00:00Z'),
      },
      {
        mediaId: episode,
        action: 'watch' as const,
        rewatch: true,
        applied: false,
        occurredAt: new Date('2026-09-04T10:00:00Z'),
      },
      {
        mediaId: movie,
        action: 'watch' as const,
        occurredAtKnown: false,
        occurredAt: new Date('2026-01-01T10:00:00Z'),
      },
      {
        mediaId: episode,
        action: 'watch' as const,
        rewatch: true,
        occurredAt: new Date('2027-01-01T10:00:00Z'),
      },
    ];
    await getDb()
      .insert(s.trackingEvents)
      .values(rows.map((row) => ({ ...row, userId: uid })));
    const showStats = await mediaStatistics(uid, show, 'all', now);
    expect(showStats.watches).toBe(2);
    expect(showStats.unique).toBe(1);
    expect(showStats.days).toEqual([
      { date: '2026-09-01', movies: 0, episodes: 1 },
      { date: '2026-09-03', movies: 0, episodes: 1 },
    ]);
    expect((await mediaStatistics(uid, season, 'all', now)).days).toEqual(showStats.days);
    const combined = await mediaStatistics(uid, collection, 'all', now);
    expect(combined.watches).toBe(3);
    expect(combined.undated).toBe(1);
    expect((await mediaStatistics(uid, collection, 'month', now)).watches).toBe(2);
    expect((await profileActivity(uid, now, 'all')).days).toEqual(showStats.days);
    const emptyUser=crypto.randomUUID();
    await getDb().insert(s.users).values({id:emptyUser,username:`details-empty-${emptyUser}`});
    try{expect((await mediaStatistics(emptyUser, collection, 'all', now)).watches).toBe(0);}
    finally{await getDb().delete(s.users).where(eq(s.users.id,emptyUser));}
    await expect(mediaStatistics(crypto.randomUUID(), collection, 'all', now)).rejects.toMatchObject({code:'feature_disabled'});
  }
);

run('refreshing a moved episode follows its TMDB ID and reorders the season without moving history', async () => {
  const db = getDb(), showTmdb = '810001', firstTmdb = '810002', secondTmdb = '810003';
  const parent = await ingestMetadata({provider:'tmdb',externalId:showTmdb,kind:'show',title:'Episode ordering fixture'});
  const season = await ingestMetadata({provider:'tmdb',externalId:`${showTmdb}:season:1`,kind:'season',title:'Season 1',seasonNumber:1},{showId:parent.id});
  const one = await ingestMetadata({provider:'tmdb',externalId:firstTmdb,kind:'episode',title:'First',seasonNumber:1,episodeNumber:2},{showId:parent.id,seasonId:season.id});
  const two = await ingestMetadata({provider:'tmdb',externalId:secondTmdb,kind:'episode',title:'Second',seasonNumber:1,episodeNumber:1},{showId:parent.id,seasonId:season.id});
  ids.push(parent.id,season.id,one.id,two.id);
  await db.insert(s.trackingEvents).values({userId:uid,mediaId:one.id,action:'watch',occurredAt:new Date('2026-01-29')});
  const previous = {id:Number(secondTmdb), name:'Second', episode_number:2, season_number:1};
  const current = {id:Number(firstTmdb), name:'First, refreshed', episode_number:1, season_number:1};
  let removedOldSlot = false;
  const calls:string[]=[];
  const connection = spyOn(tmdb,'getTmdb').mockImplementation(async () => new TmdbAdapter(async path => {
    const endpoint = path.split('?')[0];
    calls.push(endpoint);
    if (endpoint.endsWith('/episode/2')) return previous;
    if (endpoint.endsWith('/episode/1')) {
      if (removedOldSlot) throw new ProviderHttpError(404);
      return current;
    }
    if (endpoint.endsWith('/episode/3')) return {...current,episode_number:3};
    if (endpoint.endsWith('/season/1')) return {id:132,episodes:[current,previous]};
    throw Error('Unexpected TMDB request');
  },'en-US','GB','tmdb-order-fixture'));
  try {
    await refreshMedia(one.id);
    expect(calls).toEqual([`/3/tv/${showTmdb}/season/1/episode/2`,`/3/tv/${showTmdb}/season/1`,`/3/tv/${showTmdb}/season/1/episode/1`]);
    const rows=await db.select().from(s.episodes).where(eq(s.episodes.showId,parent.id)).orderBy(s.episodes.episodeNumber);
    expect(rows.map(row=>[row.mediaId,row.episodeNumber])).toEqual([[one.id,1],[two.id,2]]);
    const [history]=await db.select().from(s.trackingEvents).where(eq(s.trackingEvents.mediaId,one.id));
    expect(history.action).toBe('watch');
    const [metadata]=await db.select({title:s.metadataSnapshots.title}).from(s.metadataSnapshots).where(eq(s.metadataSnapshots.mediaId,one.id));
    expect(metadata.title).toBe('First, refreshed');
    calls.length=0;
    await refreshMedia(one.id);
    expect(calls).toEqual([`/3/tv/${showTmdb}/season/1/episode/1`]);
    removedOldSlot = true;
    current.episode_number = 3;
    await refreshMedia(one.id);
    const [moved] = await db.select().from(s.episodes).where(eq(s.episodes.mediaId,one.id));
    expect(moved.episodeNumber).toBe(3);
  } finally { connection.mockRestore(); }
});

run('TMDB recommendations keep the first position when provider IDs share a Coast title', async () => {
  const db = getDb();
  const parent = await ingestMetadata({ provider: 'tmdb', externalId: '820001', kind: 'show', title: 'Parent' });
  const anthologyIds = { tvdb: '820010' };
  const repeated = await ingestMetadata({ provider: 'tmdb', externalId: '820002', kind: 'show', title: 'Anthology', externalIds: anthologyIds });
  const other = await ingestMetadata({ provider: 'tmdb', externalId: '820004', kind: 'show', title: 'Other recommendation' });
  ids.push(parent.id, repeated.id, other.id);
  const alias = await ingestMetadata({ provider: 'tmdb', externalId: '820003', kind: 'show', title: 'Anthology alias', externalIds: anthologyIds });
  expect(alias.id).toBe(repeated.id);
  const connection = spyOn(tmdb, 'getTmdb').mockImplementation(async () => new TmdbAdapter(async () => ({
    id: 820001, name: 'Parent', recommendations: { results: [
      { id: 820002, name: 'Shared recommendation' },
      { id: 820003, name: 'Recommendation alias' },
      { id: 820004, name: 'Other recommendation' },
    ] },
  }), 'en-US', 'GB', 'related-alias-fixture'));
  try {
    await importTmdb('show', '820001');
    await importTmdb('show', '820001');
    const rows = await db.select().from(s.mediaRelationships)
      .where(eq(s.mediaRelationships.parentId, parent.id)).orderBy(s.mediaRelationships.position);
    expect(rows.map(({ childId, kind, position }) => [childId, kind, position])).toEqual([
      [repeated.id, 'related', 0], [other.id, 'related', 2],
    ]);
  } finally { connection.mockRestore(); }
});

run('resolving a Trakt history title skips optional TMDB recommendations', async () => {
  const requests: URL[] = [];
  const connection = spyOn(tmdb, 'getTmdb').mockImplementation(async () => new TmdbAdapter(async path => {
    requests.push(new URL(path, 'https://tmdb.test'));
    return { id: 840001, name: 'Trakt history fixture', recommendations: { results: [{ id: 840002, name: 'Optional' }] } };
  }, 'en-US', 'GB', 'trakt-identity-fixture'));
  try {
    const resolved = await resolveTrakt({ show: { title: 'Trakt history fixture', ids: { trakt: 840003, tmdb: 840001 } } });
    expect(resolved?.title).toBe('Trakt history fixture');
    ids.push(resolved!.id);
    expect(requests).toHaveLength(1);
    expect(requests[0].searchParams.get('append_to_response')).not.toContain('recommendations');
    const related = await getDb().select().from(s.mediaRelationships).where(eq(s.mediaRelationships.parentId, resolved!.id));
    expect(related).toEqual([]);
    expect(await ensureDetails(uid, resolved!.id)).toBe(true);
    expect(requests[1].searchParams.get('append_to_response')).toContain('recommendations');
    const [enriched] = await getDb().select().from(s.mediaRelationships).where(eq(s.mediaRelationships.parentId, resolved!.id));
    expect(enriched.kind).toBe('related');
    ids.push(enriched.childId);
    expect(await ensureDetails(uid, resolved!.id)).toBe(false);
    expect(requests).toHaveLength(2);
  } finally { connection.mockRestore(); }
});

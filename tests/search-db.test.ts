import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { migrate } from 'drizzle-orm/bun-sql/migrator';
import { inArray, sql } from 'drizzle-orm';
import { closeDb, getDb } from '../src/lib/server/db';
import { audiobookAccess, audiobooks, episodes, externalIds, media, mediaRelationships, musicCredits, musicListens, musicWorks, providerConnections, providerInstances, shows, trackingState, userMetadataPreferences, users, works } from '../src/lib/server/db/schema';
import { mediaViews } from '../src/lib/server/queries/media';
import { publicSearch } from '../src/lib/social/public.server';
import { createGame, listGames } from '../src/lib/core/games/service.server';

const target = process.env.TEST_DATABASE_URL;
(target ? describe : describe.skip)('shared indexed catalogue search', () => {
  const previous = process.env.DATABASE_URL;
  const owner = crypto.randomUUID(), other = crypto.randomUUID(), exact = crypto.randomUUID(), longer = crypto.randomUUID(), alias = crypto.randomUUID();
  const ids = new Set<string>([exact, longer, alias]);
  beforeAll(async () => {
    await closeDb(); process.env.DATABASE_URL = target!;
    await migrate(getDb(), { migrationsFolder: `${import.meta.dir}/../drizzle` });
    const db = getDb();
  const {getConfig}=await import('../src/lib/server/config');const {getSql}=await import('../src/lib/server/db');const config=await getConfig();
  await getSql()`insert into system_settings(key,value) values('coast',${{...config,experimentalMusic:true,experimentalGaming:true,experimentalBooks:true,experimentalComics:true}}::jsonb) on conflict(key) do update set value=excluded.value`;
    await db.insert(users).values([owner, other].map(id => ({ id, username: `search-${id}`, passwordHash: 'fixture' })));
    await db.insert(media).values([
      { id: longer, kind: 'movie', title: 'Quest for Tomorrow Again', updatedAt: new Date('2026-01-01') },
      { id: exact, kind: 'movie', title: 'Quest for: Tomorrow', updatedAt: new Date('2000-01-01') },
      { id: alias, kind: 'show', title: 'Hidden title' },
    ]);
    await db.insert(userMetadataPreferences).values({ userId: other, mediaId: alias, title: 'Private Alias' });
    await db.insert(externalIds).values({ mediaId: exact, provider: 'tmdb', externalId: '999777111', mediaKind: 'movie' });
  });
  afterAll(async () => {
    const db = getDb();
    await db.delete(users).where(inArray(users.id, [owner, other]));
    await db.delete(works).where(inArray(works.id, [...ids]));
    await closeDb();
    if (previous === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = previous;
  });
  test('screen relevance precedes metadata updates and tolerates punctuation/word order/typos', async () => {
    expect((await mediaViews(owner, { query: 'QUEST FOR TOMORROW' })).map(item => item.id)).toEqual([exact, longer]);
    expect((await mediaViews(owner, { query: 'Tomorrow Quest' })).map(item => item.id)).toContain(exact);
    expect((await mediaViews(owner, { query: 'Quest Tomorow' })).map(item => item.id)).toContain(exact);
    expect(await mediaViews(owner, { query: '---' })).toEqual([]);
    expect((await publicSearch('Tomorrow Quest')).map(item => item.id)).toEqual([exact]);
  });
  test('private title aliases participate only for their owner, never for guests', async () => {
    expect((await mediaViews(other, { query: 'Private Alias' })).map(item => item.id)).toEqual([alias]);
    expect(await mediaViews(owner, { query: 'Private Alias' })).toEqual([]);
    expect(await publicSearch('Private Alias')).toEqual([]);
  });
  test('games reuse word and typo search without changing private membership', async () => {
    const game = await createGame({ title: 'Quest for: Tomorrow', platforms: [], genres: [] }); ids.add(game.id);
    expect((await listGames('Tomorrow Quest', 1, { userId: owner, personal: false })).items.map(item => item.id)).toContain(game.id);
    expect((await listGames('Quest Tomorow', 1, { userId: owner, personal: false })).items.map(item => item.id)).toContain(game.id);
    expect((await listGames('Tomorrow Quest', 1, { userId: owner })).items).toEqual([]);
  });
  test('the new search reads the library alone, music, games and audiobooks too, and says what is theirs', async () => {
    const { searchContent } = await import('../src/lib/server/queries/search-content');
    const db = getDb(), [seen, show, episode, artist, album, song, unheard] = Array.from({ length: 7 }, () => crypto.randomUUID()) as [string, string, string, string, string, string, string];
    for (const id of [seen, show, episode, artist, album, song, unheard]) ids.add(id);
    await db.insert(media).values([{ id: seen, kind: 'movie', title: 'Lanternfish Seen' }, { id: show, kind: 'show', title: 'Lanternfish Show' }, { id: episode, kind: 'episode', title: 'Pilot' }]);
    await db.insert(shows).values({ mediaId: show });
    await db.insert(episodes).values({ mediaId: episode, showId: show, seasonNumber: 1, episodeNumber: 1 });
    await db.insert(works).values([{ id: artist, category: 'music', kind: 'artist' }, { id: album, category: 'music', kind: 'album' }, { id: song, category: 'music', kind: 'track' }, { id: unheard, category: 'music', kind: 'album' }]);
    await db.insert(musicWorks).values([
      { id: artist, kind: 'artist', title: 'June Alder' }, { id: album, kind: 'album', title: 'Lanternfish Songs', artistNames: ['June Alder'] },
      { id: song, kind: 'track', title: 'First Light', artistNames: ['June Alder'] }, { id: unheard, kind: 'album', title: 'Lanternfish Elsewhere' },
    ]);
    await db.insert(musicCredits).values({ workId: song, artistId: artist, role: 'artist' });
    await db.insert(mediaRelationships).values({ parentId: album, childId: song, kind: 'contains', position: 1 });
    await db.insert(musicListens).values({ userId: owner, trackId: song, batchId: crypto.randomUUID() });
    const [instance] = await db.insert(providerInstances).values({ provider: 'jellyfin', name: 'Fixture', baseUrl: 'http://jellyfin.invalid' }).returning();
    const [connection] = await db.insert(providerConnections).values({ userId: owner, instanceId: instance!.id, status: 'connected' }).returning();
    const [heard] = await db.insert(audiobooks).values({ instanceId: instance!.id, key: 'lanternfish', title: 'Lanternfish Aloud', authors: ['June Alder'], seconds: 60 }).returning();
    await db.insert(audiobookAccess).values({ audiobookId: heard!.id, userId: owner, connectionId: connection!.id });
    const game = await createGame({ title: 'Lanternfish Game', platforms: [], genres: [] }); ids.add(game.id);
    await db.insert(trackingState).values([{ userId: owner, mediaId: seen, watched: true }, { userId: owner, mediaId: episode, positionSeconds: 60 }]);
    const asks = (userId: string, q = 'lanternfish', more = '') => searchContent(userId, new URL(`http://coast/api/v1/search?q=${q}&scope=library${more}`));
    const mine = await asks(owner), idOf = (item: { id: string; workId?: string }) => item.workId ?? item.id;
    expect(mine.items.map(idOf).sort()).toEqual([seen, show, album, heard!.id, game.id].sort());
    expect(mine).toMatchObject({ failed: false, more: false });
    // An episode begun makes the show theirs, and a song heard its album. Being on the server alone does not.
    expect([...mine.yours].sort()).toEqual([seen, show, album].sort());
    // Whoever made it finds it too, the artist first.
    expect((await asks(owner, 'june alder', '&surface=listen')).items.map(idOf)).toEqual([artist, album, song]);
    expect((await asks(owner, 'lanternfish', '&surface=play')).items.map(idOf)).toEqual([game.id]);
    // What only someone else can hear or has heard is not found by the others.
    const others = await asks(other);
    expect(others.items.map(idOf).sort()).toEqual([seen, show, game.id].sort());
    expect(others.yours).toEqual([]);
    await expect(asks(owner, 'lanternfish', '&page=11')).rejects.toThrow();
    await db.delete(providerInstances).where(inArray(providerInstances.id, [instance!.id]));
  });
  test('the native search index is used on a catalogue-sized candidate read', async () => {
    const db = getDb();
    const fixtures = Array.from({ length: 3000 }, (_, i) => ({ id: crypto.randomUUID(), kind: 'movie' as const, title: `Unrelated background ${i}` }));
    fixtures.forEach(item => ids.add(item.id));
    await db.insert(media).values(fixtures);
    await db.execute(sql`analyze media`);
    const plans = await db.execute<{ 'QUERY PLAN': unknown }>(sql`explain (analyze,buffers,format json)
      select id from media where coast_search_document(title,original_title) @@ to_tsquery('simple','quest:* & tomorrow:*') limit 101`);
    expect(JSON.stringify(Array.from(plans))).toContain('media_search_document_idx');
    expect((await mediaViews(owner, { query: 'Quest Tomorrow', limit: 1 })).map(item => item.id)).toEqual([exact]);
  });
});

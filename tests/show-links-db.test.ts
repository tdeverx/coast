// A season TMDB keeps as a show of its own, on a real database with stand-ins for TMDB, Jellyfin and Trakt.
import { afterAll, expect, spyOn, test } from 'bun:test';
import { and, eq } from 'drizzle-orm';
import { getDb, getSql } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { JellyfinAdapter } from '../src/lib/providers/jellyfin/adapter.server';
import { TmdbAdapter } from '../src/lib/providers/tmdb/adapter.server';
import { TraktAdapter } from '../src/lib/providers/trakt/adapter.server';
import * as tmdb from '../src/lib/providers/tmdb/connection.server';
import { ProviderHttpError } from '../src/lib/server/security/provider-fetch';
import { executeJellyfinUserState, syncJellyfinChanges } from '../src/lib/sync/jellyfin.server';
import { exportTraktToAdapter } from '../src/lib/sync/trakt-export.server';
import { importTraktFromAdapter } from '../src/lib/sync/trakt-import.server';
import { trackWithExports } from '../src/lib/sync/changes.server';
import { importTmdb, ingestMetadata } from '../src/lib/catalogue/service.server';
import { discoverLink, heldSeasons, linkLibrarySeries, linkSameSeries } from '../src/lib/catalogue/show-links.server';
import { changeSplit, makeSplit, removeSplit, splitSeasons, splitShows } from '../src/lib/server/split-shows.server';
import { detailsData, mediaViews, mediaViewsForIds, showEpisodes } from '../src/lib/server/queries/media';
import { continueHeroId, createScreenProgressPlanning } from '../src/lib/server/queries/progress';
import { playbackContinuation } from '../src/lib/playback/continuation.server';
import type { SessionUser } from '../src/lib/server/auth';

const enabled = process.env.COAST_DB_TEST === '1', run = enabled ? test : test.skip, restores: (() => void)[] = [];
afterAll(() => { for (const restore of restores) restore(); });
type Layout = 'inside' | 'separate' | 'both';
let count = 0;
const key = () => crypto.randomUUID().replaceAll('-', '');
/** The root has two seasons and the part one, of two episodes each. The library has the part inside the root, as a show of its own, or both. */
async function world({ layout, shared = false, ids = true, partSeasons = 1, rootSeasons = 2 }: { layout: Layout; shared?: boolean; /** Whether the library knows its episodes by ID. */ ids?: boolean; partSeasons?: number; rootSeasons?: number }) {
  const db = getDb(), n = ++count, base = 6_000_000 + n * 1000, rootTmdb = base + 1, partTmdb = base + 2, series = base + 10;
  const [user] = await db.insert(s.users).values({ username: `links-${n}-${key().slice(0, 8)}`, role: 'admin' }).returning();
  const actor = { id: user.id, username: user.username, email: null, role: 'admin', owner: false, settings: {} } as unknown as SessionUser;
  const [instance] = await db.insert(s.providerInstances).values({ provider: 'jellyfin', name: `Links ${n}`, baseUrl: `https://links${n}.fixture.invalid` }).returning();
  const [connection] = await db.insert(s.providerConnections).values({ userId: user.id, instanceId: instance.id, externalUserId: key(), status: 'connected', credentials: 'unused', settings: { importPlayback: true, reconcileTracking: true } }).returning();
  const dated = (story: number, episode: number) => `20${20 + story}-01-0${episode}`;
  const seriesItem = (name: string, id: number, tvdb: number) => ({ Id: key(), Type: 'Series', Name: name, ProviderIds: { Tmdb: String(id), Tvdb: String(tvdb) } });
  const unseen = () => ({ Played: false, PlayCount: 0, PlaybackPositionTicks: 0, IsFavorite: false } as Record<string, unknown>);
  const branch = (show: { Id: string; Name: string }, season: number, story: number) => {
    const Season = { Id: key(), Type: 'Season', Name: `Season ${season}`, SeriesId: show.Id, SeriesName: show.Name, IndexNumber: season, ProviderIds: {} };
    return [Season, ...[1, 2].map((e) => ({ Id: key(), Type: 'Episode', Name: `Story ${story} part ${e}`, SeriesId: show.Id, SeriesName: show.Name, SeasonId: Season.Id, ParentId: Season.Id, ParentIndexNumber: season, IndexNumber: e,
      RunTimeTicks: 27_000_000_000, PremiereDate: `${dated(story, e)}T00:00:00.0000000Z`, ProviderIds: ids ? { Tvdb: String(base + 100 + story * 10 + e) } : {}, UserData: unseen(),
      MediaSources: [{ Id: key(), Container: 'mkv', RunTimeTicks: 27_000_000_000, MediaStreams: [{ Index: 0, Type: 'Video', Codec: 'h264', Width: 1920 }] }] }))];
  };
  const root = seriesItem('Night Court', rootTmdb, series), part = seriesItem('The Late Prince', partTmdb, shared ? series : base + 11);
  const items: any[] = [root, ...Array.from({ length: rootSeasons }, (_, i) => branch(root, i + 1, i + 1)).flat(), ...(layout === 'separate' ? [] : branch(root, 3, 3)), ...(layout === 'inside' ? [] : [part, ...branch(part, 1, 3)])];
  const writes: string[] = [];
  const jellyfin = new JellyfinAdapter(async (path, init) => {
    const url = new URL(path, 'https://f.invalid');
    if (url.pathname === '/System/Info/Public') return { Id: `links${n}`, ServerName: 'F', ProductName: 'Jellyfin Server', Version: '12.1.0' };
    if (init?.method && init.method !== 'GET') {
      const item = items.find((one) => url.pathname.includes(one.Id)), body = init.body ? JSON.parse(String(init.body)) : undefined;
      writes.push(`${init.method} ${item?.SeriesName} ${item?.ParentIndexNumber}x${item?.IndexNumber}`);
      if (url.pathname.includes('PlayedItems')) item.UserData = { ...item.UserData, Played: init.method === 'POST', PlayCount: 1 };
      else if (body?.PlaybackPositionTicks !== undefined) item.UserData.PlaybackPositionTicks = body.PlaybackPositionTicks;
      return item.UserData;
    }
    const direct = items.find((one) => url.pathname.endsWith(one.Id));
    if (direct) return direct;
    const wanted = url.searchParams.get('ids')?.split(',') ?? [], found = items.filter((one) => wanted.includes(one.Id));
    return { Items: found, TotalRecordCount: found.length, StartIndex: 0 };
  }, connection.externalUserId!, 'unused');
  const season = (show: number, number: number, story: number) => ({ id: show * 10 + number, name: `Season ${number}`, season_number: number, air_date: dated(story, 1),
    episodes: [1, 2].map((e) => ({ id: base + 500 + story * 10 + e, name: `Story ${story} part ${e}`, season_number: number, episode_number: e, air_date: dated(story, e), runtime: 45 })) });
  const storyOf = (show: number, number: number) => show === rootTmdb && number <= rootSeasons ? number : show === partTmdb && number <= partSeasons ? number + 2 : undefined;
  const source = new TmdbAdapter(async (raw) => {
    const { pathname } = new URL(raw, 'https://f.invalid');
    let m: RegExpMatchArray | null;
    if (pathname === `/3/tv/${rootTmdb}`) return { id: rootTmdb, name: 'Night Court', first_air_date: dated(1, 1), external_ids: { tvdb_id: series }, seasons: Array.from({ length: rootSeasons }, (_, i) => ({ id: rootTmdb * 10 + i + 1, season_number: i + 1, name: `Season ${i + 1}` })) };
    if (pathname === `/3/tv/${partTmdb}`) return { id: partTmdb, name: 'The Late Prince', first_air_date: dated(3, 1), external_ids: shared ? { tvdb_id: series } : {}, seasons: Array.from({ length: partSeasons }, (_, i) => ({ id: partTmdb * 10 + i + 1, season_number: i + 1, name: i ? `Season ${i + 1}` : 'Miniseries' })) };
    if ((m = pathname.match(/tv\/(\d+)\/season\/(\d+)(?:\/episode\/(\d+))?$/))) {
      const story = storyOf(+m[1]!, +m[2]!);
      if (!story) throw new ProviderHttpError(404);
      const whole = season(+m[1]!, +m[2]!, story);
      return m[3] ? { ...whole.episodes[+m[3] - 1], external_ids: { tvdb_id: base + 100 + story * 10 + +m[3] } } : whole;
    }
    if ((m = pathname.match(/find\/(\d+)$/))) {
      const id = +m[1]! - base;
      if (id === 10) return { tv_results: [{ id: rootTmdb }, ...(shared ? [{ id: partTmdb }] : [])], tv_episode_results: [] };
      const story = Math.floor((id - 100) / 10), e = id % 10;
      return { tv_results: [], tv_episode_results: story > 0 ? [{ id: base + 500 + story * 10 + e, show_id: story > 2 ? partTmdb : rootTmdb }] : [] };
    }
    if (pathname.includes('/search/')) return { results: [] };
    throw new Error(`Unexpected ${raw}`);
  }, 'en-US', 'GB', `links${n}`);
  const spy = spyOn(tmdb, 'getTmdb').mockResolvedValue(source);
  restores.push(() => spy.mockRestore());
  const context = { adapter: jellyfin, instance, connection };
  const id = async (kind: 'show' | 'season' | 'episode', external: number | string) => (await getSql()<{ id: string }[]>`select media_id as id from external_ids where provider = 'tmdb' and media_kind = ${kind} and external_id = ${String(external)}`)[0]?.id;
  return {
    actor, user, instance, connection, items, writes, base, series, rootTmdb, partTmdb, context,
    scan: () => syncJellyfinChanges(user.id, connection.id, 'user', { video: items.map((one) => one.Id), music: [] }, context),
    rootId: async () => (await id('show', rootTmdb))!, partId: async () => (await id('show', partTmdb))!, episode: async (story: number, e: number) => (await id('episode', base + 500 + story * 10 + e))!,
    item: (show: string, number: number, e: number) => items.find((one) => one.SeriesName === show && one.ParentIndexNumber === number && one.IndexNumber === e),
    links: () => db.select({ root: s.showLinks.rootId, season: s.showLinks.seasonNumber, part: s.showLinks.partId, partSeason: s.showLinks.partSeason, state: s.showLinks.state, shown: s.showLinks.shown, reason: s.showLinks.reason, id: s.showLinks.id }).from(s.showLinks)
      .innerJoin(s.externalIds, and(eq(s.externalIds.mediaId, s.showLinks.partId), eq(s.externalIds.provider, 'tmdb'), eq(s.externalIds.mediaKind, 'show'), eq(s.externalIds.externalId, String(partTmdb)))),
    issues: async () => (await db.select().from(s.jellyfinCatalogueIssues).where(eq(s.jellyfinCatalogueIssues.instanceId, instance.id))).map((one) => `${one.kind} ${one.seasonNumber}x${one.episodeNumber}`).sort(),
    playable: async (mediaId: string) => (await getSql()`select 1 from availability where user_id = ${user.id} and media_id = ${mediaId} and state = 'available'`).length,
    state: async (mediaId: string) => (await db.select().from(s.trackingState).where(and(eq(s.trackingState.userId, user.id), eq(s.trackingState.mediaId, mediaId))))[0],
    watches: async (mediaId: string) => (await getSql()`select 1 from tracking_events where user_id = ${user.id} and media_id = ${mediaId} and action = 'watch' and applied and merged_into is null`).length,
    page: async (showId: string) => detailsData(user.id, showId),
  };
}

for (const layout of ['inside', 'separate', 'both'] as const) run(`files are found and both shows have them when the library has the season ${layout === 'inside' ? 'in the root show' : layout === 'separate' ? 'as a show of its own' : 'in both places'}`, async () => {
  const w = await world({ layout });
  await w.scan();
  if (layout === 'separate') {
    expect(await w.links()).toEqual([]);
    await makeSplit(w.actor, { rootId: await w.rootId(), partId: await w.partId() });
  }
  const root = await w.rootId(), part = await w.partId();
  expect(await w.issues()).toEqual([]);
  expect(await w.links()).toMatchObject([{ root, season: 3, part, partSeason: 1, state: 'linked', shown: 'all' }]);
  expect(await w.playable(await w.episode(3, 1))).toBe(layout === 'both' ? 2 : 1);
  const whole = await w.page(root), own = await w.page(part);
  expect(whole.seasons.map((one: any) => [one.seasonNumber, one.item?.seasonTitle ?? null])).toEqual([[1, null], [2, null], [3, 'The Late Prince']]);
  expect(own.seasons.map((one: any) => [one.seasonNumber, one.item?.seasonTitle ?? null])).toEqual([[1, 'Night Court'], [2, 'Night Court, season 2'], [3, null]]);
  // A second look changes nothing.
  await w.scan();
  expect(await w.links()).toHaveLength(1);
  expect(await w.playable(await w.episode(3, 1))).toBe(layout === 'both' ? 2 : 1);
  // Nothing of it is counted twice.
  expect((await getSql()`select media_id from show_episodes where show_id = ${root}`).length).toBe(6);
  expect(new Set((await getSql()<{ media_id: string }[]>`select media_id from show_episodes where show_id = ${root}`).map((row) => row.media_id)).size).toBe(6);
});

run('what is seen of the season counts for both shows, and the next episode goes on into it', async () => {
  const w = await world({ layout: 'inside' });
  await w.scan();
  const root = await w.rootId(), part = await w.partId();
  for (const [story, e] of [[1, 1], [1, 2], [2, 1], [2, 2]] as const) await trackWithExports(w.user.id, { mediaId: await w.episode(story, e), action: 'watch' });
  expect(await w.state(root)).toMatchObject({ completedEpisodes: 4, totalEpisodes: 6, watched: false });
  expect((await w.state(part))?.completedEpisodes ?? 0).toBe(0);
  const last = (await mediaViewsForIds(w.user.id, [await w.episode(2, 2)]))[0]!;
  const next = await playbackContinuation(w.user.id, last, null);
  expect(JSON.stringify(next)).toContain(await w.episode(3, 1));
  await trackWithExports(w.user.id, { mediaId: await w.episode(3, 1), action: 'watch' });
  expect(await w.state(root)).toMatchObject({ completedEpisodes: 5, totalEpisodes: 6, watched: false });
  expect(await w.state(part)).toMatchObject({ completedEpisodes: 1, totalEpisodes: 2, watched: false });
  expect(await continueHeroId(w.user.id)).toBeDefined();
  await trackWithExports(w.user.id, { mediaId: await w.episode(3, 2), action: 'watch' });
  expect((await w.state(root))?.watched).toBe(true);
  expect((await w.state(part))?.watched).toBe(true);
  expect(await w.watches(await w.episode(3, 1))).toBe(1);
});

run('whoever saw only that season goes on with the season after it', async () => {
  const w = await world({ layout: 'inside' });
  await w.scan();
  const root = await w.rootId();
  const later = await ingestMetadata({ provider: 'tmdb', externalId: String(w.rootTmdb * 10 + 4), kind: 'season', title: 'Season 4', seasonNumber: 4 }, { showId: root });
  await ingestMetadata({ provider: 'tmdb', externalId: String(w.base + 940), kind: 'episode', title: 'Story 4 part 1', seasonNumber: 4, episodeNumber: 1, releaseDate: '2024-01-01' }, { showId: root, seasonId: later.id });
  const planned = async () => (await createScreenProgressPlanning(w.user.id, w.user.id)()).planned;
  await trackWithExports(w.user.id, { mediaId: await w.episode(3, 1), action: 'watch' });
  // The episode after it is there once, although both shows have it.
  expect(await planned()).toMatchObject({ nextIds: [await w.episode(3, 2)], newSeasonIds: [] });
  await trackWithExports(w.user.id, { mediaId: await w.episode(3, 2), action: 'watch' });
  expect(await planned()).toMatchObject({ nextIds: [], newSeasonIds: [later.id] });
});

run('each way of showing it does what it says, and none of them moves a file', async () => {
  const w = await world({ layout: 'inside' });
  await w.scan();
  const root = await w.rootId(), part = await w.partId(), [{ id }] = await w.links();
  const cards = async () => (await mediaViews(w.user.id, { query: 'the late prince', limit: 20 })).filter((one) => [root, part].includes(one.id)).map((one) => one.id);
  expect(await cards()).toEqual([part]);
  await changeSplit(w.actor, id, { shown: 'together' });
  expect(await cards()).toEqual([root]);
  expect((await w.page(part)).item.id).toBe(root);
  expect((await w.page(root)).seasons).toHaveLength(3);
  // Without a page of its own there is nothing to lead to.
  expect((await showEpisodes(w.user.id, root)).episodes.slice(-1).map((one) => [one.seasonTitle, one.seasonShowId ?? null])).toEqual([['The Late Prince', null]]);
  await changeSplit(w.actor, id, { shown: 'own' });
  expect(await cards()).toEqual([part]);
  expect((await w.page(part)).item.id).toBe(part);
  expect((await w.page(root)).seasons).toHaveLength(2);
  expect(await w.playable(await w.episode(3, 1))).toBe(1);
  await w.scan();
  expect(await w.playable(await w.episode(3, 1))).toBe(1);
  expect(await w.issues()).toEqual([]);
});

run('unless an admin says otherwise the season’s own page has the others too, and its progress stays its own', async () => {
  const w = await world({ layout: 'inside' });
  await w.scan();
  const root = await w.rootId(), part = await w.partId(), [{ id }] = await w.links();
  // Both have a card and a page.
  expect((await mediaViews(w.user.id, { ids: [root, part], limit: 20 })).map((one) => one.id).sort()).toEqual([root, part].sort());
  const page = await w.page(part);
  expect(page.item.id).toBe(part);
  expect(page.seasons.map((one: any) => [one.seasonNumber, one.title, one.item?.seasonTitle ?? null])).toEqual([[1, 'Night Court', 'Night Court'], [2, 'Night Court, season 2', 'Night Court, season 2'], [3, 'Season 3', null]]);
  expect(page.next).toMatchObject({ id: await w.episode(3, 1), seasonNumber: 3, showId: part });
  const all = (await showEpisodes(w.user.id, part)).episodes;
  expect(all.map((one) => [one.id, one.seasonNumber, one.seasonTitle ?? null])).toEqual(await Promise.all(([[1, 1], [1, 2], [2, 1], [2, 2], [3, 1], [3, 2]] as const).map(async ([story, e]) => [await w.episode(story, e), story, [, 'Night Court', 'Night Court, season 2', null][story]])));
  expect(all.map((one) => one.seasonShowId ?? null)).toEqual([root, root, root, root, null, null]);
  expect((await showEpisodes(w.user.id, root)).episodes.map((one) => one.seasonShowId ?? null)).toEqual([null, null, null, null, part, part]);
  // The other page is as it was.
  expect((await showEpisodes(w.user.id, root)).episodes.map((one) => [one.seasonNumber, one.seasonTitle ?? null])).toEqual([[1, null], [1, null], [2, null], [2, null], [3, 'The Late Prince'], [3, 'The Late Prince']]);
  await trackWithExports(w.user.id, { mediaId: await w.episode(1, 1), action: 'watch' });
  expect(await w.state(root)).toMatchObject({ completedEpisodes: 1, totalEpisodes: 6 });
  expect((await w.state(part))?.completedEpisodes ?? 0).toBe(0);
  for (const e of [1, 2]) await trackWithExports(w.user.id, { mediaId: await w.episode(3, e), action: 'watch' });
  expect(await w.state(part)).toMatchObject({ completedEpisodes: 2, totalEpisodes: 2, watched: true });
  expect(await w.state(root)).toMatchObject({ completedEpisodes: 3, totalEpisodes: 6, watched: false });
  // Both, each with only its own.
  await changeSplit(w.actor, id, { shown: 'both' });
  expect((await w.page(part)).seasons).toHaveLength(1);
  expect((await showEpisodes(w.user.id, part)).episodes).toHaveLength(2);
});

run('a season is only held while its source is connected and on', async () => {
  const w = await world({ layout: 'inside' });
  await w.scan();
  const held = async () => heldSeasons(w.user.id, await w.partId()), source = eq(s.providerInstances.id, w.instance.id), account = eq(s.providerConnections.id, w.connection.id);
  expect(await held()).toEqual([{ number: 1, sharp: false }]);
  await getDb().update(s.providerInstances).set({ enabled: false }).where(source);
  expect(await held()).toEqual([]);
  await getDb().update(s.providerInstances).set({ enabled: true }).where(source);
  await getDb().update(s.providerConnections).set({ status: 'disconnected' }).where(account);
  expect(await held()).toEqual([]);
});

run('a link taken away stays away, the files are without a title again, and by hand it comes back', async () => {
  const w = await world({ layout: 'inside' });
  await w.scan();
  const root = await w.rootId(), part = await w.partId(), [{ id }] = await w.links();
  await trackWithExports(w.user.id, { mediaId: await w.episode(3, 1), action: 'watch' });
  await removeSplit(w.actor, id);
  expect(await w.state(root)).toMatchObject({ completedEpisodes: 0, totalEpisodes: 4 });
  expect(await w.watches(await w.episode(3, 1))).toBe(1);
  await w.scan();
  expect(await w.links()).toMatchObject([{ state: 'removed' }]);
  expect(await w.issues()).toEqual(['episode 3x1', 'episode 3x2', 'season 3xnull']);
  expect(await w.playable(await w.episode(3, 1))).toBe(0);
  expect((await splitShows(w.actor)).loose).toContainEqual({ showId: root, title: 'Night Court', year: 2021, season: 3, episodes: 2 });
  await makeSplit(w.actor, { rootId: root, season: 3, partId: part });
  await w.scan();
  expect(await w.issues()).toEqual([]);
  expect(await w.playable(await w.episode(3, 1))).toBe(1);
  expect(await w.state(root)).toMatchObject({ completedEpisodes: 1, totalEpisodes: 6 });
});

run('an admin can move it to another season, but not onto one TMDB has there', async () => {
  const w = await world({ layout: 'separate' });
  await w.scan();
  const root = await w.rootId(), part = await w.partId();
  expect([...(await splitSeasons(w.actor, new URL(`https://f.invalid/?show=${part}`))).seasons]).toMatchObject([{ number: 1, episodes: 2 }]);
  await expect(makeSplit(w.actor, { rootId: root, season: 2, partId: part })).rejects.toThrow('TMDB has a season 2');
  await makeSplit(w.actor, { rootId: root, partId: part });
  const [{ id }] = await w.links();
  await changeSplit(w.actor, id, { season: 5 });
  expect((await w.links()).filter((one) => one.state === 'linked')).toMatchObject([{ season: 5 }]);
  expect((await w.page(root)).seasons.map((one: any) => one.seasonNumber)).toEqual([1, 2, 5]);
  await expect(makeSplit(w.actor, { rootId: part, partId: root, season: 7 })).rejects.toThrow();
});

run('two shows that share their series are only suggested when one of them has more seasons', async () => {
  const w = await world({ layout: 'separate', shared: true });
  await w.scan();
  const root = await w.rootId(), part = await w.partId();
  expect(await w.links()).toMatchObject([{ root, season: 3, part, state: 'suggested', reason: 'series' }]);
  expect((await w.page(root)).seasons).toHaveLength(2);
  const [{ id }] = await w.links();
  await changeSplit(w.actor, id, {});
  expect(await w.links()).toMatchObject([{ state: 'linked' }]);
  expect((await w.page(root)).seasons).toHaveLength(3);
});

run('files that share a series ID TMDB doesn’t give are a suggestion too, never a link', async () => {
  const w = await world({ layout: 'separate', rootSeasons: 1 });
  w.items.find((one) => one.Name === 'The Late Prince').ProviderIds.Tvdb = String(w.series);
  await w.scan();
  await linkLibrarySeries(w.instance.id);
  await linkLibrarySeries(w.instance.id);
  expect(await w.links()).toMatchObject([{ season: 2, state: 'suggested' }]);
  await removeSplit(w.actor, (await w.links())[0]!.id);
  await linkSameSeries(await w.partId(), String(w.series), true);
  expect(await w.links()).toMatchObject([{ state: 'removed' }]);
});

run('one episode that is somewhere else is enough for no link, however late it comes', async () => {
  const w = await world({ layout: 'separate' });
  await w.scan();
  const files = [1, 2, 1, 2, 1, 2].map((number) => ({ number, tvdb: String(w.base + 130 + number) })), source = (await tmdb.getTmdb())!;
  const place = { showId: await w.rootId(), tmdbId: String(w.rootTmdb), seasonNumber: 3 };
  expect(await discoverLink(source, place, [...files, { number: 1, tvdb: String(w.base + 111) }])).toBeUndefined();
  expect(await w.links()).toEqual([]);
  expect(await discoverLink(source, place, files)).toMatchObject({ showId: await w.partId(), seasonNumber: 1 });
});

run('without episode IDs the season is only suggested, by its dates', async () => {
  const w = await world({ layout: 'inside', shared: true, ids: false });
  await w.scan();
  expect(await w.links()).toMatchObject([{ season: 3, state: 'suggested' }]);
  expect(await w.issues()).toHaveLength(3);
});

run('watched and position go both ways between Jellyfin’s season and the show’s own episodes, once each', async () => {
  const w = await world({ layout: 'both' });
  Object.assign(w.item('Night Court', 3, 1).UserData, { Played: true, PlayCount: 1, LastPlayedDate: '2026-02-01T10:00:00.0000000Z' });
  Object.assign(w.item('Night Court', 3, 2).UserData, { PlaybackPositionTicks: 6_000_000_000, LastPlayedDate: '2026-02-02T10:00:00.0000000Z' });
  await w.scan(); await w.scan();
  const [one, two] = [await w.episode(3, 1), await w.episode(3, 2)];
  expect(await w.state(one)).toMatchObject({ watched: true });
  expect(await w.watches(one)).toBe(1);
  expect((await w.state(two))?.positionSeconds).toBe(600);
  expect(await w.state(await w.rootId())).toMatchObject({ completedEpisodes: 1, totalEpisodes: 6 });
  // The other way round, to every file of it.
  w.writes.length = 0;
  await trackWithExports(w.user.id, { mediaId: two, action: 'watch' });
  const [job] = await getSql()<{ payload: Record<string, unknown> }[]>`select payload from outbox_actions where user_id = ${w.user.id} and kind = 'jellyfin.user-state' and payload->>'mediaId' = ${two} and payload->>'field' = 'watched'`;
  await executeJellyfinUserState(w.user.id, w.connection.id, job!.payload, w.context as never);
  expect(w.writes.sort()).toEqual(['POST Night Court 3x2', 'POST The Late Prince 1x2']);
  await w.scan();
  expect(await w.watches(two)).toBe(1);
});

for (const under of ['its own show', 'the root show'] as const) run(`a watch Trakt has under ${under} is the same watch, and what is sent back goes there`, async () => {
  const w = await world({ layout: 'inside' });
  const [service] = await getDb().insert(s.providerInstances).values({ provider: 'trakt', name: `Links ${w.base} ${under}`, baseUrl: 'https://fixture.invalid' }).returning();
  const [account] = await getDb().insert(s.providerConnections).values({ userId: w.user.id, instanceId: service.id, externalUserId: 'links', settings: { traktSync: { import: { history: true }, export: { history: true } } } }).returning();
  await w.scan();
  const own = under === 'its own show', show = { title: own ? 'The Late Prince' : 'Night Court', ids: { trakt: w.base + (own ? 72 : 71), tmdb: own ? w.partTmdb : w.rootTmdb } };
  const episode = (e: number) => ({ title: `Story 3 part ${e}`, season: own ? 1 : 3, number: e, ids: { trakt: w.base + 80 + e, tvdb: w.base + 130 + e, ...(own ? { tmdb: w.base + 530 + e } : {}) } });
  const remote: any[] = [{ id: w.base + 90, watched_at: '2026-02-01T10:00:00.000Z', show, episode: episode(1) }], sent: any[] = [];
  const adapter = new TraktAdapter(async (path, init) => {
    const url = new URL(path, 'https://f.invalid');
    if (init?.body) { sent.push(JSON.parse(String(init.body))); return { added: { episodes: 1 }, not_found: {} }; }
    if (url.pathname.startsWith('/sync/history/episodes/')) return Number(url.searchParams.get('page') ?? 1) > 1 ? [] : remote.filter((one) => url.pathname.endsWith(`/${one.episode.ids.trakt}`));
    if (url.pathname === '/sync/history') return url.searchParams.get('page') === '1' ? remote : [];
    if (url.pathname.startsWith('/search/')) return url.searchParams.get('type') === 'show' ? [{ type: 'show', show }] : [1, 2].filter((e) => own || url.pathname === `/search/trakt/${w.base + 80 + e}`).map((e) => ({ type: 'episode', show, episode: episode(e) }));
    if (url.pathname === `/shows/${w.base + 71}/seasons/3/episodes/2`) return episode(2);
    throw new Error(`Unexpected ${path}`);
  }, 'fixture');
  const sync = { history: true, progress: false, collection: false, ratings: false, watchlist: false, lists: false, scrobble: false } as never;
  const read = () => importTraktFromAdapter(w.user.id, account.id, { adapter, sync });
  await read(); await read();
  const one = await w.episode(3, 1);
  expect(await w.watches(one)).toBe(1);
  expect(await w.state(await w.rootId())).toMatchObject({ completedEpisodes: 1, totalEpisodes: 6 });
  expect(await getSql()`select 1 from trakt_catalogue_issues where instance_id = ${service.id}`).toHaveLength(0);
  // Trakt has this one already, so nothing goes there.
  await exportTraktToAdapter(w.user.id, { mediaId: one, category: 'history', occurredAt: '2026-02-01T10:00:00.000Z' }, { adapter, sync });
  expect(sent).toEqual([]);
  // The next one Coast has first. It goes there once, under the episode Trakt has.
  await trackWithExports(w.user.id, { mediaId: await w.episode(3, 2), action: 'watch', occurredAt: '2026-02-03T10:00:00.000Z' } as never);
  await exportTraktToAdapter(w.user.id, { mediaId: await w.episode(3, 2), category: 'history', occurredAt: '2026-02-03T10:00:00.000Z' }, { adapter, sync });
  expect(sent.map((one) => one.episodes?.map((episode: any) => episode.ids.trakt))).toEqual([[w.base + 82]]);
});

run('what Trakt had under the root before there was a link is read once there is one', async () => {
  const w = await world({ layout: 'separate' });
  await w.scan();
  const [service] = await getDb().insert(s.providerInstances).values({ provider: 'trakt', name: `Links ${w.base} before`, baseUrl: 'https://fixture.invalid' }).returning();
  const [account] = await getDb().insert(s.providerConnections).values({ userId: w.user.id, instanceId: service.id, externalUserId: 'links', settings: { traktSync: { import: { history: true }, export: {} } } }).returning();
  const adapter = new TraktAdapter(async (path) => {
    const url = new URL(path, 'https://f.invalid');
    if (url.pathname === '/sync/history') return url.searchParams.get('page') === '1' ? [{ id: w.base + 90, watched_at: '2026-02-01T10:00:00.000Z', show: { title: 'Night Court', ids: { trakt: w.base + 71, tmdb: w.rootTmdb } },
      episode: { title: 'Story 3 part 1', season: 3, number: 1, ids: { trakt: w.base + 81 } } }] : [];
    throw new Error(`Unexpected ${path}`);
  }, 'fixture');
  const read = () => importTraktFromAdapter(w.user.id, account.id, { adapter, sync: { history: true, progress: false, collection: false, ratings: false, watchlist: false, lists: false, scrobble: false } as never });
  await read();
  expect(await w.watches(await w.episode(3, 1))).toBe(0);
  await makeSplit(w.actor, { rootId: await w.rootId(), partId: await w.partId() });
  await read();
  expect(await w.watches(await w.episode(3, 1))).toBe(1);
});

run('a season TMDB adds to the show itself wins over the link', async () => {
  const w = await world({ layout: 'inside' });
  await w.scan();
  const root = await w.rootId();
  const own = await ingestMetadata({ provider: 'tmdb', externalId: String(w.rootTmdb * 10 + 3), kind: 'season', title: 'Season 3', seasonNumber: 3 }, { showId: root });
  await ingestMetadata({ provider: 'tmdb', externalId: String(w.base + 900), kind: 'episode', title: 'Another', seasonNumber: 3, episodeNumber: 1 }, { showId: root, seasonId: own.id });
  expect((await getSql()`select 1 from show_episodes where show_id = ${root}`).length).toBe(5);
  expect((await splitShows(w.actor)).links.find((one) => one.root.id === root)).toMatchObject({ taken: true });
});

run('a show that was only found by name gets its seasons when it is chosen', async () => {
  const w = await world({ layout: 'separate' });
  const found = await ingestMetadata({ provider: 'tmdb', externalId: String(w.partTmdb), kind: 'show', title: 'The Late Prince' });
  expect([...(await splitSeasons(w.actor, new URL(`https://f.invalid/?show=${found.id}`))).seasons]).toMatchObject([{ number: 1, title: 'Season 1', episodes: 2, date: '2023-01-01' }]);
  const root = await importTmdb('show', String(w.rootTmdb));
  await makeSplit(w.actor, { rootId: root.id, partId: found.id });
  expect((await w.page(root.id)).seasons).toHaveLength(3);
});

/** A season of the root from before TMDB had it as a show: empty, or hidden with the episodes the library gave it. */
async function emptied(rootId: string, hidden = false, number = 3) {
  const [season] = await getDb().insert(s.media).values({ kind: 'season', title: `Season ${number}`, catalogueExcluded: hidden } as never).returning();
  await getDb().insert(s.seasons).values({ mediaId: season!.id, showId: rootId, seasonNumber: number });
  for (const episodeNumber of hidden ? [1, 2, 3] : []) {
    const [episode] = await getDb().insert(s.media).values({ kind: 'episode', title: `Old ${episodeNumber}`, catalogueExcluded: true } as never).returning();
    await getDb().insert(s.episodes).values({ mediaId: episode!.id, showId: rootId, seasonId: season!.id, seasonNumber: number, episodeNumber });
  }
  return season!.id;
}
const seasonsOn = async (w: Awaited<ReturnType<typeof world>>, id: string) => (await w.page(id)).seasons.map((one) => [one.seasonNumber, one.item?.seasonTitle ?? null]);
const moveUp = async () => { const text = await Bun.file(new URL('../drizzle/0177_emptied_seasons.sql', import.meta.url)).text(); await getSql().begin(async (tx) => { await tx.unsafe(text.slice(text.indexOf('DO $$'))); }); };

for (const hidden of [false, true]) run(`${hidden ? 'a hidden season' : 'a season TMDB emptied'} doesn’t take the number of the show it became`, async () => {
  const w = await world({ layout: 'separate', shared: true });
  await importTmdb('show', String(w.rootTmdb));
  const root = await w.rootId(), empty = await emptied(root, hidden);
  await w.scan();
  expect(await w.links()).toMatchObject([{ root, season: 3, state: 'suggested', reason: 'series' }]);
  const [{ id }] = await w.links();
  await changeSplit(w.actor, id, {});
  const whole = [[1, null], [2, null], [3, 'The Late Prince']];
  expect(await seasonsOn(w, root)).toEqual(whole);
  expect((await w.page(root)).seasons.some((one) => one.item?.id === empty)).toBe(false);
  expect((await splitShows(w.actor)).links.find((one) => one.id === id)).toMatchObject({ taken: false });
  // By hand it is the same number, whether it is given or not.
  await removeSplit(w.actor, id);
  await makeSplit(w.actor, { rootId: root, partId: await w.partId() });
  expect(await w.links()).toMatchObject([{ season: 3, state: 'linked' }]);
  await changeSplit(w.actor, id, { season: 4 });
  const [moved] = (await w.links()).filter((one) => one.state === 'linked');
  await changeSplit(w.actor, moved!.id, { season: 3 });
  expect(await seasonsOn(w, root)).toEqual(whole);
});

for (const how of ['found', 'moved by the update', 'changed by hand'] as const) run(`files of a hidden season end up with the show it became, ${how}`, async () => {
  const w = await world({ layout: 'inside' }), sql = getSql();
  await importTmdb('show', String(w.rootTmdb));
  const root = await w.rootId(), old = await emptied(root, true), item = w.items.find((one) => one.Type === 'Season' && one.IndexNumber === 3);
  // What the library still knows of it.
  await getDb().insert(s.providerItems).values({ instanceId: w.instance.id, externalId: item.Id, kind: 'season', mediaId: old, snapshot: {} } as never);
  await getDb().insert(s.externalIds).values({ mediaId: old, provider: `jellyfin:${w.instance.id}`, externalId: item.Id, mediaKind: 'season' } as never);
  if (how !== 'found') {
    await importTmdb('show', String(w.partTmdb));
    await getDb().insert(s.showLinks).values({ rootId: root, partId: await w.partId(), seasonNumber: 4, partSeason: 1, state: 'linked', madeBy: 'admin', reason: 'admin' });
    await w.scan();
    expect(await w.issues()).not.toEqual([]);
    expect(await w.playable(await w.episode(3, 1))).toBe(0);
    if (how === 'changed by hand') await changeSplit(w.actor, (await w.links())[0]!.id, { season: 3 });
    else await moveUp();
  }
  await w.scan();
  expect(await w.issues()).toEqual([]);
  expect((await w.links()).filter((one) => one.state === 'linked')).toMatchObject([{ root, season: 3 }]);
  for (const e of [1, 2]) expect(await w.playable(await w.episode(3, e))).toBe(1);
  expect(await seasonsOn(w, root)).toEqual([[1, null], [2, null], [3, 'The Late Prince']]);
  expect((await sql<{ show: string }[]>`select s.show_id as show from provider_items p join seasons s on s.media_id = p.media_id where p.external_id = ${item.Id}`)[0]!.show).toBe(await w.partId());
});

for (const [what, reason, listed, number] of [['a suggestion that was taken', 'series', true, 3], ['one made by hand when TMDB has no such season any more', 'admin', false, 3],
  ['not one made by hand while TMDB still has the season', 'admin', true, 4], ['not one numbered after the files', 'episode-ids', false, 4]] as const) run(`the update moves up ${what}`, async () => {
  const w = await world({ layout: 'separate' });
  await w.scan();
  const root = await w.rootId(), part = await w.partId();
  await emptied(root, true);
  await getDb().insert(s.showLinks).values({ rootId: root, partId: part, seasonNumber: 4, partSeason: 1, state: 'linked', madeBy: 'admin', reason });
  if (listed) await getSql()`update metadata_snapshots set raw = jsonb_set(raw, '{children}', (raw->'children') || '[{"seasonNumber":3}]'::jsonb) where media_id = ${root} and provider = 'tmdb'`;
  await moveUp();
  expect(await w.links()).toMatchObject([{ season: number, state: 'linked' }]);
  expect((await seasonsOn(w, root)).at(-1)).toEqual([number, 'The Late Prince']);
  await moveUp();
  expect(await w.links()).toMatchObject([{ season: number }]);
});

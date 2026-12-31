// Migration 0173 on data as earlier versions left it: a show with a new story every season as seasons of one show, and a show folded into another.
import { expect, test } from 'bun:test';
import { eq } from 'drizzle-orm';
import { getDb, getSql } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { detailsData } from '../src/lib/server/queries/media';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip, tag = crypto.randomUUID().slice(0, 8);
const migrate = async () => { const text = await Bun.file(new URL('../drizzle/0173_linked_stories.sql', import.meta.url)).text(); await getSql().begin(async (tx) => { await tx.unsafe(text); }); };
const work = async (kind: string, title: string, releaseDate?: string) => (await getDb().insert(s.media).values({ kind, title, sortTitle: title.toLowerCase(), releaseDate } as never).returning())[0].id;

run('stories kept as seasons become shows of their own, and everything about them stays', async () => {
  const db = getDb(), sql = getSql();
  const [user] = await db.insert(s.users).values({ username: `stories-${tag}` }).returning();
  const [jellyfin] = await db.insert(s.providerInstances).values({ provider: 'jellyfin', name: tag, baseUrl: 'https://fixture.invalid' }).returning();
  const [seerr] = await db.insert(s.providerInstances).values({ provider: 'seerr', name: tag, baseUrl: 'https://fixture.invalid' }).returning();
  const [connection] = await db.insert(s.providerConnections).values({ userId: user.id, instanceId: jellyfin.id, externalUserId: tag }).returning();
  const root = await work('show', 'First Story', '2018-10-12'), ids = { show: root, season: [] as string[], episode: [] as string[] };
  await db.insert(s.shows).values({ mediaId: root });
  const identity = (mediaId: string, provider: string, externalId: string, mediaKind: string) => db.insert(s.externalIds).values({ mediaId, provider, externalId, mediaKind } as never);
  await identity(root, 'tmdb', '7100001', 'show'); await identity(root, 'tmdb', '7100002', 'show'); await identity(root, 'tvdb', '7100009', 'show'); await identity(root, 'trakt', '7200002', 'show');
  for (const number of [1, 2]) {
    const season = await work('season', number === 1 ? 'First Story' : 'Second Story', `20${17 + number}-10-12`); ids.season.push(season);
    await db.insert(s.seasons).values({ mediaId: season, showId: root, seasonNumber: number });
    await identity(season, 'tmdb', `710001${number}`, 'season'); await identity(season, 'tmdb:anthology', `710000${number}`, 'season'); await identity(season, 'trakt:anthology', `720000${number}`, 'season');
    const [seasonItem] = await db.insert(s.providerItems).values({ instanceId: jellyfin.id, externalId: `${tag}-s${number}`, kind: 'season', mediaId: season, snapshot: {} } as never).returning();
    await db.insert(s.availability).values({ userId: user.id, connectionId: connection.id, mediaId: season, providerItemId: seasonItem.id, state: 'available' } as never);
    for (const e of [1, 2]) {
      const episode = await work('episode', `Part ${e}`, `20${17 + number}-10-1${e}`); ids.episode.push(episode);
      await db.insert(s.episodes).values({ mediaId: episode, showId: root, seasonId: season, seasonNumber: number, episodeNumber: e });
      const [item] = await db.insert(s.providerItems).values({ instanceId: jellyfin.id, externalId: `${tag}-${number}-${e}`, kind: 'episode', mediaId: episode, snapshot: {} } as never).returning();
      await db.insert(s.availability).values({ userId: user.id, connectionId: connection.id, mediaId: episode, providerItemId: item.id, state: 'available' } as never);
      if (number === 1 || e === 1) await db.insert(s.trackingState).values({ userId: user.id, mediaId: episode, watched: true });
    }
  }
  const second = ids.season[1]!;
  await db.insert(s.trackingState).values([{ userId: user.id, mediaId: root, completedEpisodes: 3, totalEpisodes: 4 }, { userId: user.id, mediaId: second, completedEpisodes: 1, totalEpisodes: 2 }] as never);
  await db.insert(s.ratings).values({ userId: user.id, mediaId: second, value: 4.5 });
  await db.insert(s.mediaRequests).values({ userId: user.id, mediaId: second, instanceId: seerr.id, seasons: [2], state: 'available' } as never);

  await migrate();
  expect(await db.select({ root: s.showLinks.rootId, season: s.showLinks.seasonNumber, part: s.showLinks.partId, partSeason: s.showLinks.partSeason, shown: s.showLinks.shown }).from(s.showLinks).where(eq(s.showLinks.rootId, root)))
    .toEqual([{ root, season: 2, part: second, partSeason: 1, shown: 'all' }]);
  const ownIds = async (id: string) => [...await sql<{ of: string }[]>`select provider || ' ' || external_id as of from external_ids where media_id = ${id} and media_kind = 'show' order by 1`].map((one) => one.of);
  expect(await ownIds(root)).toEqual(['tmdb 7100001', 'trakt 7200001', 'tvdb 7100009']);
  expect(await ownIds(second)).toEqual(['tmdb 7100002', 'trakt 7200002']);
  const whole = await detailsData(user.id, root), own = await detailsData(user.id, second);
  expect(whole.seasons.map((one) => [one.seasonNumber, one.item?.seasonTitle ?? null])).toEqual([[1, null], [2, 'Second Story']]);
  expect(own.item).toMatchObject({ kind: 'show', title: 'Second Story' });
  expect(own.seasons.map((one) => one.seasonNumber)).toEqual([1, 2]);
  const state = async (id: string) => (await sql`select completed_episodes as done, total_episodes as all, watched from tracking_state where user_id = ${user.id} and media_id = ${id}`)[0];
  expect(await state(second)).toMatchObject({ done: 1, all: 2 });
  expect(own.item.rating).toBe(4.5);
  expect(await state(root)).toMatchObject({ done: 3, all: 4, watched: false });
  // The files are where they were, and the season Jellyfin has is the season it is now.
  expect((await sql`select 1 from availability where user_id = ${user.id} and media_id = any(${sql.array(ids.episode, 'uuid')})`).length).toBe(4);
  expect((await sql`select p.kind, m.kind as of from provider_items p join media m on m.id = p.media_id where p.external_id = ${`${tag}-s2`}`)[0]).toMatchObject({ kind: 'season', of: 'season' });
  expect([...(await db.select().from(s.mediaRequests).where(eq(s.mediaRequests.mediaId, second)))[0]!.seasons]).toEqual([1]);
  expect(await sql`select 1 from external_ids where provider in ('tmdb:anthology', 'trakt:anthology')`).toHaveLength(0);
  // Nothing is left for a second run.
  await migrate();
  expect(await db.select().from(s.showLinks).where(eq(s.showLinks.rootId, root))).toHaveLength(1);
});

run('a show that was folded into another gets its own title back, and its files are looked at again', async () => {
  const db = getDb(), sql = getSql(), show = await work('show', 'Night Court'), other = await work('show', 'Untouched');
  const [jellyfin] = await db.insert(s.providerInstances).values({ provider: 'jellyfin', name: `${tag}-fold`, baseUrl: 'https://fixture.invalid' }).returning();
  await db.insert(s.shows).values([{ mediaId: show }, { mediaId: other }]);
  for (const [mediaId, externalId] of [[show, '7300001'], [show, '7300002'], [other, '7300003']] as const) await db.insert(s.externalIds).values({ mediaId, provider: 'tmdb', externalId, mediaKind: 'show' } as never);
  for (const [mediaId, externalId] of [[show, '7300001'], [other, '7300003']] as const) await db.insert(s.metadataSnapshots).values({ mediaId, provider: 'tmdb', raw: { externalId }, normalized: {}, expiresAt: new Date() } as never);
  const item = (externalId: string, tmdb: string, series: string) => ({ instanceId: jellyfin.id, externalId, kind: 'show', mediaId: show, snapshot: { externalIds: { tmdb }, catalogueMatch: JSON.stringify(['x', series]) } });
  await db.insert(s.providerItems).values([item(`${tag}-a`, '7300001', `${tag}-a`), item(`${tag}-b`, '7300002', `${tag}-b`), { ...item(`${tag}-b1`, '', `${tag}-b`), kind: 'episode' }] as never);
  await migrate();
  expect([...await sql<{ id: string }[]>`select external_id as id from external_ids where media_id in (${show}, ${other}) and provider = 'tmdb' order by 1`].map((one) => one.id)).toEqual(['7300001', '7300003']);
  expect([...await sql<{ id: string; known: boolean }[]>`select external_id as id, snapshot ? 'catalogueMatch' as known from provider_items where instance_id = ${jellyfin.id} order by 1`].map((one) => [one.id, one.known]))
    .toEqual([[`${tag}-a`, true], [`${tag}-b`, false], [`${tag}-b1`, false]]);
});

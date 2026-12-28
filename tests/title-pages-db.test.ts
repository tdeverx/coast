import { afterAll, beforeAll, expect, test } from 'bun:test';
import { eq, inArray } from 'drizzle-orm';
import { getScenes } from '../src/lib/playback/scenes.server';
import { getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { showEpisodes } from '../src/lib/server/queries/media';
const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
let owner: string;
const [show, season, extras, first, second, tenth, special, hidden, movie] = Array.from({ length: 9 }, () => crypto.randomUUID()) as [string, string, string, string, string, string, string, string, string];
const episodes = [tenth, special, second, hidden, first];

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const [person] = await getDb().insert(s.users).values({ username: `title-pages-${crypto.randomUUID()}`, passwordHash: 'fixture' }).returning();
  owner = person!.id;
  await getDb().insert(s.media).values([
    { id: show, kind: 'show', title: 'Show' }, { id: movie, kind: 'movie', title: 'Movie' },
    ...[season, extras].map((id) => ({ id, kind: 'season' as const, title: 'Season' })),
    ...episodes.map((id) => ({ id, kind: 'episode' as const, title: 'Episode', releaseDate: '2020-01-01', catalogueExcluded: id === hidden })),
  ]);
  await getDb().insert(s.shows).values({ mediaId: show });
  await getDb().insert(s.seasons).values([{ mediaId: season, showId: show, seasonNumber: 1 }, { mediaId: extras, showId: show, seasonNumber: 0 }]);
  await getDb().insert(s.episodes).values([
    { mediaId: tenth, showId: show, seasonId: season, seasonNumber: 1, episodeNumber: 10 },
    { mediaId: special, showId: show, seasonId: extras, seasonNumber: 0, episodeNumber: 1, isSpecial: true },
    { mediaId: second, showId: show, seasonId: season, seasonNumber: 1, episodeNumber: 2 },
    { mediaId: hidden, showId: show, seasonId: season, seasonNumber: 1, episodeNumber: 3 },
    { mediaId: first, showId: show, seasonId: season, seasonNumber: 1, episodeNumber: 1 },
  ]);
});
afterAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  await getDb().delete(s.media).where(inArray(s.media.id, [...episodes, season, extras, show, movie]));
  await getDb().delete(s.users).where(eq(s.users.id, owner));
});

run('a show hands over every episode in the order they are watched, the specials last and none that was left out', async () => {
  expect((await showEpisodes(owner, show)).episodes.map(({ id }) => id)).toEqual([first, second, tenth, special]);
});
run('something that is no show has no episodes to hand over', async () => {
  await expect(showEpisodes(owner, movie)).rejects.toMatchObject({ status: 404 });
  await expect(showEpisodes(owner, crypto.randomUUID())).rejects.toMatchObject({ status: 404 });
});
run('a movie nobody has a copy of has no scenes', async () => {
  expect(await getScenes(owner, movie)).toEqual({ scenes: [] });
});

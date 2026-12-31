import { afterAll, beforeAll, expect, test } from 'bun:test';
import { closeDb, getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { getConfig } from '../src/lib/server/config';
import { statsOf } from '../src/lib/stats/query.server';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip;
const me = crypto.randomUUID(), june = crypto.randomUUID(), shy = crypto.randomUUID(), stranger = crypto.randomUUID(), everyone = [me, june, shy, stranger];
const db = () => getDb(), at = (text: string) => new Date(`${text}T20:00:00Z`);
async function screen(kind: 'movie' | 'show' | 'episode', title: string, runtimeMinutes = 0) {
  const id = crypto.randomUUID();
  await db().insert(s.works).values({ id, category: 'screen', kind }); await db().insert(s.media).values({ id, kind, title, runtimeMinutes });
  return id;
}
async function seen(userId: string, mediaId: string, when: string, rewatch = false) {
  await db().insert(s.trackingEvents).values({ userId, mediaId, action: 'watch', source: 'coast', rewatch, occurredAt: at(when), sourceEventId: crypto.randomUUID() });
  await db().insert(s.trackingState).values({ userId, mediaId, watched: true, playCount: 1 }).onConflictDoNothing();
}
async function comic(title: string, issueNumber: string, seriesTitle?: string) {
  const id = crypto.randomUUID();
  await db().insert(s.works).values({ id, category: 'comic', kind: 'comic' });
  await db().insert(s.readingWorks).values({ id, provider: 'comic-vine', externalId: id, kind: 'comic', title, sourceUrl: 'https://x.test', seriesTitle, issueNumber, pageCount: 20 });
  return id;
}
let film: string, series: string, eps: string[], other: string, slow: string, songs: string[], next: string, run1: string[], signal: string;
beforeAll(async () => {
  if (!on) return;
  const value = { ...await getConfig(), experimentalMusic: true, experimentalBooks: true, experimentalComics: true, experimentalGaming: true };
  await db().insert(s.systemSettings).values({ key: 'coast', value }).onConflictDoUpdate({ target: s.systemSettings.key, set: { value } });
  await db().insert(s.users).values(everyone.map((id, i) => ({ id, username: `${['me', 'june', 'shy', 'stranger'][i]}-${id}`, settings: id === shy ? { social: { sections: { activity: 'private', progress: 'private' } } } : {} })) as never);
  for (const friend of [june, shy]) { const [userA, userB] = [me, friend].sort() as [string, string]; await db().insert(s.friendships).values({ userA, userB, requestedBy: me, state: 'accepted' }); }

  film = await screen('movie', 'Salt', 100);
  await seen(me, film, '2019-05-01'); await seen(me, film, '2024-05-02', true);
  for (const one of [june, shy, stranger]) await seen(one, film, '2023-01-01');
  await db().insert(s.ratings).values([me, june, shy].map((userId, i) => ({ userId, mediaId: film, value: 5 - i })));

  series = await screen('show', 'Ferry', 30); other = await screen('show', 'Other', 60);
  await db().insert(s.shows).values([{ mediaId: series, status: 'Ended' }, { mediaId: other }]);
  eps = [];
  for (const [i, showId] of [series, series, series, other].entries()) { const id = await screen('episode', `Part ${i}`); await db().insert(s.episodes).values({ mediaId: id, showId, seasonNumber: 1, episodeNumber: i + 1 }); eps.push(id); }
  await seen(me, eps[0]!, '2025-02-01'); await seen(me, eps[1]!, '2026-02-03'); await seen(me, eps[3]!, '2026-02-04');
  for (const one of [june, shy, stranger]) for (const [i, id] of eps.slice(0, 3).entries()) await seen(one, id, `2026-03-0${i + 1}`);
  await db().insert(s.ratings).values({ userId: me, mediaId: eps[1]!, value: 4.5 });

  const music = async (kind: 'artist' | 'album' | 'track', title: string, by: string[] = []) => {
    const id = crypto.randomUUID();
    await db().insert(s.works).values({ id, category: 'music', kind }); await db().insert(s.musicWorks).values({ id, kind, title });
    if (by.length) await db().insert(s.musicCredits).values(by.map((artistId) => ({ workId: id, artistId, role: kind === 'album' ? 'album-artist' : 'artist' })));
    return id;
  };
  const quay = await music('artist', 'Quay');
  const record = async (title: string, many: number, by: string[]) => { const id = await music('album', title, by), all: string[] = []; for (let i = 0; i < many; i += 1) { const song = await music('track', `${title} ${i}`, by); await db().insert(s.mediaRelationships).values({ parentId: id, childId: song, kind: 'contains', position: 10001 + i }); all.push(song); } return { id, all }; };
  const first = await record('Slow', 2, [quay]), second = await record('Next', 1, []), third = await record('More of Quay', 1, [quay]);
  slow = first.id; songs = first.all; next = second.id;
  await db().insert(s.musicProgress).values([{ userId: me, trackId: songs[0]!, playCount: 6 }, { userId: me, trackId: third.all[0]!, playCount: 2 }, { userId: me, trackId: second.all[0]!, playCount: 50 }, ...[june, shy, stranger].map((userId) => ({ userId, trackId: songs[1]!, playCount: 9 }))]);
  const heard = (trackId: string, when: string) => db().insert(s.musicListens).values({ userId: me, trackId, batchId: crypto.randomUUID(), occurredAt: new Date(when) });
  await heard(songs[0]!, '2025-06-01T10:00:00Z'); await heard(songs[1]!, '2025-06-01T10:04:00Z'); await heard(second.all[0]!, '2025-06-01T10:08:00Z');
  await heard(songs[1]!, '2026-06-02T10:00:00Z'); await heard(third.all[0]!, '2026-06-03T10:00:00Z');

  run1 = [];
  for (const number of ['1', '2', '3']) run1.push(await comic(`Tide ${number}`, number, `Tide ${me}`));
  await db().insert(s.readingProgress).values([
    { userId: me, workId: run1[0]!, state: 'completed', page: 20, totalPages: 20, startedAt: new Date('2026-04-01T20:00:00Z'), completedAt: new Date('2026-04-01T20:25:00Z') },
    { userId: me, workId: run1[1]!, state: 'reading', page: 5, totalPages: 20, startedAt: at('2026-04-02') },
    ...[june, shy, stranger].map((userId) => ({ userId, workId: run1[2]!, state: 'reading' as const, page: 10, totalPages: 20, startedAt: at('2026-04-02') })),
  ]);
  await db().insert(s.readingHistory).values([['reading', '2024-01-01'], ['completed', '2024-01-02']].map(([state, when]) => ({ userId: me, workId: run1[0]!, state: state as 'reading', page: 20, totalPages: 20, occurredAt: at(when!) })));

  const game = async (title: string) => { const id = crypto.randomUUID(); await db().insert(s.works).values({ id, category: 'game', kind: 'game' }); await db().insert(s.games).values({ id, title }); return id; };
  signal = await game('Signal');
  for (const [userId, gameId, minutesPlayed] of [[me, signal, 60], [me, await game('Rest'), 180], [june, signal, 600], [shy, signal, 700], [stranger, signal, 800]] as const) {
    const [round] = await db().insert(s.gamePlaythroughs).values({ userId, gameId, status: 'in-progress' }).returning();
    await db().insert(s.gameSessions).values({ id: crypto.randomUUID(), playthroughId: round!.id, minutesPlayed, playedAt: at('2026-01-01') });
  }
});
afterAll(async () => { if (on) await closeDb(); });

run('a movie has every time you saw it, and when friends who share it did', async () => {
  const stats = await statsOf(me, film);
  expect(stats.years).toEqual([{ year: 2019, times: 1 }, { year: 2024, times: 1 }]);
  expect(stats.people.map(({ id }) => id)).toEqual([june]);
  expect(stats.times).toEqual([{ to: '2019-05-01T20:00:00.000Z' }, { who: june, to: '2023-01-01T20:00:00.000Z', stars: 4 }, { to: '2024-05-02T20:00:00.000Z', stars: 5 }] as never);
});
run('a show has your stars, your share of all of it, and how far friends are', async () => {
  const stats = await statsOf(me, series);
  expect(stats.years).toEqual([{ year: 2025, times: 1 }, { year: 2026, times: 1 }]);
  expect(stats.stars).toEqual({ [eps[1]!]: 4.5 });
  expect(stats.share).toEqual({ mine: 60, all: 120 });
  expect(stats.on).toEqual([{ who: june, in: eps[2]!, far: 1 }]);
  expect(stats.times).toEqual([{ from: '2025-02-01T20:00:00.000Z', open: true }, { who: june, from: '2026-03-01T20:00:00.000Z', to: '2026-03-03T20:00:00.000Z' }] as never);
});
run('an album has what comes after it, who plays it most, and its share of that artist', async () => {
  const stats = await statsOf(me, slow);
  expect(stats.after?.map(({ id, times }) => [id, times])).toEqual([[next, 1]]);
  expect(stats.most).toEqual([{ who: june, much: 9 }, { who: undefined, much: 6 }]);
  expect(stats.share).toEqual({ mine: 6, all: 8 });
  expect(stats.years).toEqual([{ year: 2025, times: 2 }, { year: 2026, times: 1 }]);
});
run('a comic has its whole run: how far friends are, how long you were in each, and every time through', async () => {
  const stats = await statsOf(me, run1[0]!);
  expect(stats.on).toEqual([{ who: june, in: run1[2]!, far: 0.5 }]);
  expect(stats.spent).toEqual({ [run1[0]!]: 25 });
  expect(stats.share).toEqual({ mine: 25, all: 25 });
  expect(stats.times).toEqual([{ from: '2024-01-01T20:00:00.000Z', to: '2024-01-02T20:00:00.000Z' }, { from: '2026-04-01T20:00:00.000Z', to: '2026-04-01T20:25:00.000Z' }] as never);
  expect((await statsOf(me, run1[1]!)).times).toEqual([{ from: '2026-04-02T20:00:00.000Z', open: true }] as never);
});
run('a game has who played it longest and its share of all your hours', async () => {
  const stats = await statsOf(me, signal);
  expect(stats.most).toEqual([{ who: june, much: 600 }, { who: undefined, much: 60 }]);
  expect(stats.share).toEqual({ mine: 60, all: 240 });
  expect(stats.people.map(({ id }) => id)).toEqual([june]);
});
run('whoever is no friend sees nobody, and what is not there says so', async () => {
  expect((await statsOf(stranger, film)).people).toEqual([]);
  expect((await statsOf(june, film)).people.map(({ id }) => id)).toEqual([me]);
  expect(statsOf(me, crypto.randomUUID())).rejects.toThrow();
});

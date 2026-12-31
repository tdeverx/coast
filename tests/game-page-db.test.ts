import { afterAll, beforeAll, expect, test } from 'bun:test';
import { closeDb, getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { getConfig } from '../src/lib/server/config';
import { gamePage } from '../src/lib/games/pages.server';
import { setGameAchievement } from '../src/lib/games/insights.server';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip, me = crypto.randomUUID(), other = crypto.randomUUID();
async function game(title: string, more: Partial<typeof s.games.$inferInsert> = {}) {
  const id = crypto.randomUUID(), db = getDb();
  await db.insert(s.works).values({ id, category: 'game', kind: 'game' });
  await db.insert(s.games).values({ id, title, ...more });
  return id;
}
let signal: string, prize: string;
beforeAll(async () => {
  if (!on) return;
  const db = getDb(), value = { ...await getConfig(), experimentalGaming: true };
  await db.insert(s.systemSettings).values({ key: 'coast', value }).onConflictDoUpdate({ target: s.systemSettings.key, set: { value } });
  await db.insert(s.users).values([me, other].map((id, i) => ({ id, username: `game-${i}-${id}` })));
  signal = await game('Deep Signal', { genres: ['Strategy'], releaseDate: '2018-03-02', catalogueFacts: { timeToBeat: { hastily: 18000, normally: 36000, completely: 90000 } } });
  await game('Not mine', { genres: ['Strategy'] });
  for (const [userId, minutes] of [[me, [30, 60, 90]], [other, [600]]] as const) {
    const [round] = await db.insert(s.gamePlaythroughs).values({ userId, gameId: signal, status: 'in-progress' }).returning();
    await db.insert(s.gameSessions).values(minutes.map((minutesPlayed, i) => ({ id: crypto.randomUUID(), playthroughId: round!.id, minutesPlayed, playedAt: new Date(`2026-01-0${i < 2 ? 1 : 2}T1${i}:00:00Z`) })));
  }
  const gold = await game('Deep Signal Gold', { groupRootId: signal, platforms: ['PC'], catalogueFacts: { editionTitle: 'Gold Edition' } });
  const [round] = await db.insert(s.gamePlaythroughs).values({ userId: other, gameId: gold, status: 'in-progress' }).returning();
  await db.insert(s.gameSessions).values({ id: crypto.randomUUID(), playthroughId: round!.id, minutesPlayed: 45, playedAt: new Date('2026-01-03T10:00:00Z') });
  const imdbId = `nm${Date.now()}`;
  await db.insert(s.gamePeople).values({ imdbId, name: 'Ana Reef', tmdbId: 7 });
  await db.insert(s.gameCredits).values({ gameId: signal, personImdbId: imdbId, characters: ['The Captain'] });
  const made = await db.insert(s.gameAchievements).values([{ name: 'First', hidden: false }, { name: 'Second', hidden: false }, { name: 'The twist', hidden: true }].map((one, i) => ({ ...one, gameId: signal, provider: 'steam', appId: '1', externalId: String(i), description: `About ${one.name}` }))).returning();
  prize = made[1]!.id;
});
afterAll(async () => { if (on) await closeDb(); });

run('A game says what this person played of it, and nothing of anyone else', async () => {
  const page = await gamePage(me, signal);
  expect(page).toMatchObject({ name: 'Deep Signal', year: 2018, takes: 600, minutes: 180, days: 2, longest: 90, finished: false, alike: [] });
  expect(page.last).toBe('2026-01-02T12:00:00.000Z');
  expect(page.opens).toBeUndefined();
  expect(page.lengths).toEqual({ story: 300, extras: 600, all: 1500 });
  expect(page.cast).toMatchObject([{ name: 'Ana Reef', line: 'The Captain', person: 7 }]);
});
run('Its versions each have the time this person spent in them', async () => {
  const of = async (who: string) => (await gamePage(who, signal)).versions.map(({ name, minutes }) => [name, minutes]);
  expect(await of(me)).toEqual([['Deep Signal', 180], ['Gold Edition', 0]]);
  expect(await of(other)).toEqual([['Deep Signal', 600], ['Gold Edition', 45]]);
});
run('What there is to get: what you have first, and a secret stays one', async () => {
  await setGameAchievement(me, signal, prize, { unlocked: true });
  const { prizes } = await gamePage(me, signal);
  expect(prizes.map(({ name, done }) => [name, done])).toEqual([['Second', true], ['A secret one', false], ['First', false]]);
  expect(JSON.stringify(prizes)).not.toContain('twist');
  expect((await gamePage(other, signal)).prizes.every(({ done }) => !done)).toBe(true);
});

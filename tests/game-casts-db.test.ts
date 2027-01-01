import { afterAll, beforeAll, expect, spyOn, test } from 'bun:test';
import { eq, inArray } from 'drizzle-orm';
import { closeDb, getDb } from '../src/lib/server/db';
import { gameCredits, gamePeople, games, systemSettings } from '../src/lib/server/db/schema';
import { enrichGameCredits } from '../src/lib/providers/imdb/enrichment.server';
import * as stream from '../src/lib/providers/imdb/stream.server';
import * as tmdb from '../src/lib/providers/tmdb/connection.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const ids = [crypto.randomUUID(), crypto.randomUUID()], key = 'imdb-game-credits';
const principals = ['tt990000001\t1\tnm990000001\tactor\t\\N\t["Hero"]', 'tt990000002\t1\tnm990000002\tactress\t\\N\t["Pilot"]'];
const names = ['nm990000001\tFirst Actor', 'nm990000002\tSecond Actor'];
const game = (i: number) => ({ id: ids[i], title: `Game ${i}`, catalogueFacts: { creditIdentity: { imdbId: `tt99000000${i + 1}`, checkedAt: new Date().toISOString() } } });
const age = (days: number) => getDb().update(systemSettings)
  .set({ value: { completedAt: new Date(Date.now() - days * 86400000).toISOString() } }).where(eq(systemSettings.key, key));

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  await getDb().delete(systemSettings).where(eq(systemSettings.key, key));
});
afterAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  await getDb().delete(games).where(inArray(games.id, ids));
  await getDb().delete(gamePeople).where(inArray(gamePeople.imdbId, ['nm990000001', 'nm990000002']));
  await getDb().delete(systemSettings).where(eq(systemSettings.key, key));
  await closeDb();
});

run('a new game only has its own cast read, and a cast that reads the same is left as it is', async () => {
  const asked: string[][] = [];
  const read = spyOn(stream, 'readImdbDataset').mockImplementation(async (dataset, wanted) => {
    asked.push([...wanted].sort());
    return { rows: (dataset === 'title.principals' ? principals : names).filter(row => wanted.has(row.split('\t')[0])), modified: 'today' };
  });
  const service = spyOn(tmdb, 'getTmdb').mockResolvedValue(null as never);
  const credit = async (i: number) => (await getDb().select().from(gameCredits).where(eq(gameCredits.gameId, ids[i])))[0];
  try {
    await getDb().insert(games).values(game(0));
    await enrichGameCredits();
    expect(asked).toEqual([['tt990000001'], ['nm990000001']]);
    const first = await credit(0);
    expect(first.characters).toEqual(['Hero']);

    asked.length = 0;
    await getDb().insert(games).values(game(1));
    await enrichGameCredits();
    expect(asked).toEqual([]);
    await age(2);
    await enrichGameCredits();
    expect(asked).toEqual([['tt990000002'], ['nm990000002']]);
    expect((await credit(1)).characters).toEqual(['Pilot']);
    // The day of the last full pass stays, or new games would put it off for ever.
    const [state] = await getDb().select().from(systemSettings).where(eq(systemSettings.key, key));
    const { completedAt, addedAt } = state.value as { completedAt: string; addedAt: string };
    expect(Date.now() - Date.parse(completedAt)).toBeGreaterThan(86400000);
    expect(Date.now() - Date.parse(addedAt)).toBeLessThan(60000);

    asked.length = 0;
    await age(8);
    principals[1] = principals[1].replace('Pilot', 'Captain');
    await enrichGameCredits();
    expect(asked[0]).toEqual(['tt990000001', 'tt990000002']);
    expect((await credit(0)).updatedAt).toEqual(first.updatedAt);
    expect((await credit(1)).characters).toEqual(['Captain']);
  } finally { read.mockRestore(); service.mockRestore(); }
});

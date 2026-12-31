import { afterAll, expect, test } from 'bun:test';
import { getSql } from '../src/lib/server/db';
import { refreshTasteCaches } from '../src/lib/social/taste-cache.server';
import { selectedItemMatches } from '../src/lib/social/taste-personal-match.server';
import { trialTotals } from '../src/lib/social/taste-trial.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
afterAll(() => { delete process.env.COAST_TASTE_TRIAL; });

run('a title rated after the last match gets both scores once, from before that rating', async () => {
  const sql = getSql(), user = crypto.randomUUID(), ids = Array.from({ length: 16 }, () => crypto.randomUUID());
  await sql`insert into users(id,username) values(${user},'trial-viewer')`;
  for (const [i, id] of ids.entries()) await sql`insert into media(id,kind,title,genres) values(${id},'movie',${'Movie ' + i},array[${i % 2 ? 'Horror' : 'Comedy'}])`;
  const rate = (i: number, stars: number) => sql`insert into ratings(user_id,media_id,value) values(${user},${ids[i]},${stars})
    on conflict(user_id,media_id) do update set value=excluded.value`;
  const kept = () => sql<{ id: string; stars: number; today: number | null; trial: number | null; growing: number | null; ratings: number | null }[]>`
    select work_id as id,stars,today,trial,growing,ratings from taste_trial where user_id=${user}`;
  for (let i = 0; i < 10; i++) await rate(i, i % 2 ? 1.5 : 5);

  delete process.env.COAST_TASTE_TRIAL;
  await refreshTasteCaches();
  expect((await kept()).length).toBe(0);

  // Titles from before the trial are only noted.
  process.env.COAST_TASTE_TRIAL = '1';
  await rate(10, 4.5);
  await refreshTasteCaches();
  let rows = await kept();
  expect(rows.length).toBe(11);
  expect(rows.every(row => row.trial === null)).toBe(true);

  const shown = (await selectedItemMatches(user, [ids[12], ids[13]]));
  await rate(12, 5);
  await rate(13, 1);
  await refreshTasteCaches();
  rows = await kept();
  const comedy = rows.find(row => row.id === ids[12])!, horror = rows.find(row => row.id === ids[13])!;
  expect(comedy).toMatchObject({ stars: 5, ratings: 11 });
  expect(comedy.today!).toBeCloseTo(shown.get(ids[12])!.score!, 3);
  expect(horror.today!).toBeCloseTo(shown.get(ids[13])!.score!, 3);
  expect(comedy.trial!).toBeGreaterThan(horror.trial!);
  expect(comedy.growing!).toBeGreaterThan(horror.growing!);

  // The first answer stays, also when they change their mind. A rating taken back goes.
  await rate(12, 2);
  await sql`delete from ratings where user_id=${user} and media_id=${ids[13]}`;
  await refreshTasteCaches();
  rows = await kept();
  expect(rows.find(row => row.id === ids[12])).toEqual(comedy);
  expect(rows.some(row => row.id === ids[13])).toBe(false);

  await rate(13, 1);
  await refreshTasteCaches();
  const totals = await trialTotals();
  expect(totals).toEqual([{ person: 1, medium: 'movie', titles: 2, liked: 1, order: { today: 100, trial: 100, growing: 100 }, likedUnder50: { today: 0, trial: 0, growing: 0 } }]);
  expect(JSON.stringify(totals)).not.toContain(user);
});

import { expect, test } from 'bun:test';
import { getSql } from '../src/lib/server/db';
import { winBackSpace } from '../src/lib/server/storage/space.server';

const run = process.env.TEST_DATABASE_URL ? test : test.skip;
run('a table that is mostly empty gives its room back and keeps its rows', async () => {
  const db = getSql();
  await db`create table roomy(id int primary key, words text not null)`;
  await db`insert into roomy select n,repeat('x',500) from generate_series(1,20000) n`;
  // The last row stays, so an ordinary clean-up cannot cut the end off.
  await db`delete from roomy where id<19900`;
  await db`analyze roomy`;
  const won = await winBackSpace(1024 * 1024);
  expect(won?.table).toBe('public.roomy');
  expect(won!.bytes).toBeGreaterThan(8 * 1024 * 1024);
  expect((await db`select count(*)::int as many from roomy`)[0].many).toBe(101);
  expect(await winBackSpace(1024 * 1024)).toBeNull();
});

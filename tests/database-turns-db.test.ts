import { afterAll, describe, expect, test } from 'bun:test';
import { sql as query } from 'drizzle-orm';
import { closeDb, getDb, getSql } from '../src/lib/server/db/index';
import { withReadCancellation } from '../src/lib/server/db/read-cancellation';

afterAll(() => closeDb());

const elapsed = async (run: () => Promise<unknown>) => {
  const start = performance.now();
  await run();
  return performance.now() - start;
};
const quick = (count: number) => Promise.all(Array.from({ length: count }, (_, index) =>
  elapsed(async () => {
    const [row] = await getSql()`select ${index}::int as value`;
    expect(row.value).toBe(index);
  })));

describe.if(process.env.COAST_DB_TEST === '1')('database turns', () => {
  test('quick questions never wait behind a slow one while another connection is free', async () => {
    const slow = Promise.all(Array.from({ length: 3 }, () => getSql()`select pg_sleep(1.5)`));
    await Bun.sleep(50);
    expect(Math.max(...await quick(60))).toBeLessThan(700);
    await slow;
  });

  test('a transaction and a reserved connection each take one place, and give it back', async () => {
    for (let round = 0; round < 3; round++) {
      const outcomes = await Promise.allSettled(Array.from({ length: 14 }, (_, index) => getSql().begin(async transaction => {
        await transaction`select pg_sleep(0.02)`;
        if (index % 2) throw new Error('stop');
      })));
      expect(outcomes.filter(outcome => outcome.status === 'rejected')).toHaveLength(7);
      const held = await Promise.all(Array.from({ length: 9 }, () => getSql().reserve()));
      expect(Math.max(...await quick(20))).toBeLessThan(700);
      for (const connection of held) connection.release();
    }
    const slow = Promise.all(Array.from({ length: 9 }, () => getSql()`select pg_sleep(1)`));
    await Bun.sleep(50);
    expect(Math.max(...await quick(40))).toBeLessThan(700);
    await slow;
  });

  test('a question straight after a transaction or a failure goes to a free connection', async () => {
    const slow = Promise.all(Array.from({ length: 9 }, () => getSql()`select pg_sleep(1.5)`));
    await Bun.sleep(50);
    const mixed = Promise.all(Array.from({ length: 30 }, (_, index) => elapsed(async () => {
      if (index % 3 === 0) await getSql().begin(transaction => transaction`select 1`);
      else if (index % 3 === 1) await getSql()`select 1/0`.catch(() => {});
      else await getDb().execute(query`select 1`);
    })));
    expect(Math.max(...await mixed)).toBeLessThan(700);
    await slow;
  });

  test('a cancelled question leaves the line at once and does not run', async () => {
    const slow = Promise.all(Array.from({ length: 10 }, () => getSql()`select pg_sleep(1)`));
    await Bun.sleep(50);
    const controller = new AbortController();
    const waiting = withReadCancellation(controller.signal, async () => getDb().execute(query`select 1`));
    await Bun.sleep(20);
    const stopped = elapsed(() => waiting.catch(() => {}));
    controller.abort();
    expect(await stopped).toBeLessThan(300);
    await expect(waiting).rejects.toThrow();
    await slow;
    expect(await quick(20)).toHaveLength(20);
  });

  test('fragments, arrays and value rows still work', async () => {
    const sql = getSql();
    const filter = sql`value > ${1}`;
    expect(Array.from(await sql`select value from unnest(${sql.array([1, 2, 3], 'INT')}::int[]) value where ${filter}`, (row: { value: number }) => row.value)).toEqual([2, 3]);
    expect(Array.from(await sql.unsafe('select 1 as a, 2 as b').values(), row => Array.from(row as number[]))).toEqual([[1, 2]]);
    await expect(sql`select 1/0`.execute()).rejects.toThrow('division by zero');
  });
});

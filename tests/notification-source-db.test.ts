import {expect, test, afterAll} from 'bun:test';
import {getSql, closeDb} from '../src/lib/server/db';
const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
afterAll(() => closeDb());
run('notification visibility guards UUID conversion across arbitrary source keys and disabled categories', async () => {
  const sql = getSql(), user = crypto.randomUUID(), work = crypto.randomUUID();
  await sql`INSERT INTO users(id,username) VALUES (${user},${'source-'+user})`;
  await sql`INSERT INTO works(id,category,kind) VALUES (${work},'game','game')`;
  for (const source of ['recommendation:'+work, 'collection-export:'+work, 'available:'+'-'.repeat(36), 'available:bad', '']) {
    const [row] = await sql`SELECT coast_notification_visible(${user}::uuid,'availability','{}'::jsonb,${source}) AS visible`;
    expect(typeof row.visible).toBe('boolean');
  }
  // Gaming is disabled by default, and a valid availability identity must still be filtered.
  const [row] = await sql`SELECT coast_notification_visible(${user}::uuid,'availability','{}'::jsonb,${'available:'+work}) AS visible`;
  expect(row.visible).toBe(false);
});

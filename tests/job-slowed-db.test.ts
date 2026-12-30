// Backstage says why a job waits, also when an automation slows Coast's own tasks down or stops them.
import { afterAll, expect, test } from 'bun:test';
import { getSql } from '../src/lib/server/db';
import { listActions } from '../src/lib/server/queue';
import { forgetPace, slowAll } from '../src/lib/server/automations/pace.server';
import type { SessionUser } from '../src/lib/server/auth';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip;
const sql = on ? getSql() : (undefined as never as ReturnType<typeof getSql>);
const tag = `s${Date.now().toString(36)}`;
const end = async () => { await sql`delete from system_settings where key = 'automation-pace'`; forgetPace(); };
afterAll(async () => { if (on) { await end(); await sql`delete from users where username = ${tag}`; } });

run('a job that an automation holds back says so, and only for as long', async () => {
  const [{ id }] = await sql`insert into users(username, role) values(${tag}, 'admin') returning id`;
  const queue = async (kind: string, purpose: string) => (await sql<{ id: string }[]>`insert into outbox_actions(user_id, kind, payload) values(${id}, ${kind}, ${{ _jobPurpose: purpose }}::jsonb) returning id`)[0].id;
  const scheduled = await queue('taste.refresh', 'scheduled'), byHand = await queue('tmdb.refresh', 'manual');
  const who: SessionUser = { id, username: tag, email: null, role: 'admin', settings: {} };
  const why = async () => { const all = await listActions(who); return [scheduled, byHand].map((one) => all.find((job) => job.id === one)?.waitingReason); };
  await end();
  const before = await why();
  expect(before).not.toContain('slowed');
  await slowAll('a-stop', 1, 'x', sql); forgetPace();
  expect(await why()).toEqual(['slowed', before[1]]);
  await end();
  expect(await why()).toEqual(before);
});

// Tasks that go slowly, one at a time and all together, against the real queue.
import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import { getSql } from '../src/lib/server/db';
import { claimNextAction } from '../src/lib/server/queue';
import { forgetPace, heldSql, lookAtPace, paced, setSpeed, slowAll, stopped } from '../src/lib/server/automations/pace.server';
import { taskGate } from '../src/lib/server/automations/tasks.server';
import { cannot } from '../src/lib/automations/hooked';
import { made as step } from '../src/lib/automations/steps';
import { fire } from '../src/lib/server/automations/engine.server';
import { fresh, makeAutomation, saveAutomation } from '../src/lib/server/automations/store.server';
import type { SessionUser } from '../src/lib/server/auth';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip;
const sql = on ? getSql() : (undefined as never as ReturnType<typeof getSql>);
const tag = `p${Date.now().toString(36)}`;
let owner: SessionUser, server: string, connection: string, film: string, item: string;
const queue = async (kind: string, purpose: string) => (await sql<{ id: string }[]>`insert into outbox_actions(user_id, kind, payload) values(${owner.id}, ${kind}, ${{ _jobPurpose: purpose, _manual: purpose !== 'scheduled' }}::jsonb) returning id`)[0].id;
const watch = () => sql`insert into playback_sessions(user_id, media_id, connection_id, provider_item_id, source_id, delivery, stream_path, expires_at, state) values(${owner.id}, ${film}, ${connection}, ${item}, 's', 'direct', '/x', now() + interval '1 day', 'active')`;
const leave = () => sql`delete from playback_sessions where user_id = ${owner.id}`;

beforeAll(async () => {
  if (!on) return;
  await sql`update users set owner = false where owner`;
  const [boss] = await sql`insert into users(username, role, owner) values(${tag}, 'admin', true) returning id, username`;
  owner = { id: boss.id, username: boss.username, email: null, role: 'admin', settings: {}, owner: true };
  [{ id: server }] = await sql`insert into provider_instances(provider, name, base_url) values('jellyfin', ${tag}, 'https://fixture.invalid') returning id`;
  [{ id: connection }] = await sql`insert into provider_connections(user_id, instance_id, status) values(${owner.id}, ${server}, 'connected') returning id`;
  [{ id: film }] = await sql`insert into media(kind, title) values('movie', ${tag}) returning id`;
  [{ id: item }] = await sql`insert into provider_items(instance_id, media_id, external_id, kind) values(${server}, ${film}, 'item', 'movie') returning id`;
  fresh();
});
beforeEach(async () => { if (!on) return; await sql`delete from outbox_actions`; await sql`delete from system_settings where key = 'automation-pace'`; await leave(); forgetPace(); });
afterAll(async () => {
  if (!on) return;
  await sql`delete from automation_runs`; await sql`delete from automations`; await sql`delete from outbox_actions`; await sql`delete from system_settings where key = 'automation-pace'`;
  await sql`delete from users where username = ${tag}`; await sql`delete from provider_instances where id = ${server}`; await sql`delete from media where id = ${film}`;
  fresh(); forgetPace();
});

run('a stop leaves scheduled tasks on the queue, and lets go what someone started and what is live', async () => {
  const scheduled = await queue('taste.refresh', 'scheduled');
  await slowAll('a-stop', 1, 'x', sql);
  expect(await stopped(sql)).toBe(true);
  expect(await claimNextAction()).toBeNull();
  const byHand = await queue('tmdb.refresh', 'manual');
  expect((await claimNextAction())?.id).toBe(byHand);
  // A job from before jobs said what they are for isn't known to be scheduled, so it goes on too.
  await sql`update outbox_actions set payload = payload - '_jobPurpose' where id = ${byHand}`; await sql`update outbox_actions set state = 'pending', locked_at = null where id = ${byHand}`;
  expect((await claimNextAction())?.id).toBe(byHand);
  const gate = (await taskGate(sql))!;
  expect(['jellyfin.library', 'round.worlds', 'jellyfin.live', 'jellyfin.updates', 'round.letters', 'round.hooks'].map((kind) => gate(kind, undefined, Date.now()))).toEqual([true, true, false, false, false, false]);
  await sql`delete from system_settings where key = 'automation-pace'`; forgetPace();
  await sql`delete from outbox_actions where id = ${byHand}`;
  expect((await claimNextAction())?.id).toBe(scheduled);
});

run('slow means one at a time with a rest after each piece', async () => {
  await slowAll('slow', 1, 'x', sql);
  const first = await queue('taste.refresh', 'scheduled'), job = (await claimNextAction())!;
  expect(job.id).toBe(first);
  const over = (await paced(job, sql, Date.now() - 4000))!;
  await sql`update outbox_actions set state = 'succeeded' where id = ${first}`;
  const next = await queue('taste.refresh', 'scheduled');
  expect(await claimNextAction()).toBeNull();
  over();
  expect(await claimNextAction()).toBeNull();
  // Four seconds of work, twelve of rest.
  expect(await heldSql('a', sql, Date.now() + 11_000)).toBeDefined();
  expect(await heldSql('a', sql, Date.now() + 13_000)).toBeUndefined();
  forgetPace();
  expect((await claimNextAction())?.id).toBe(next);
});

run('one task can be slow by itself, always or only while somebody watches', async () => {
  const id = await queue('taste.refresh', 'manual'), other = await queue('tmdb.refresh', 'scheduled');
  await setSpeed(['taste.refresh'], 'slow-while-busy', sql);
  const jobOf = async () => (await sql<{ id: string; kind: string; payload: Record<string, unknown> }[]>`select id, kind, payload from outbox_actions where id = ${id}`)[0];
  expect(await paced(await jobOf(), sql)).toBeUndefined();
  await watch(); forgetPace();
  expect(await paced(await jobOf(), sql)).toBeFunction();
  const held = (await heldSql('a', sql))!;
  expect((await sql.unsafe(`select id from outbox_actions a where ${held}`)).map((row: { id: string }) => row.id)).toEqual([id]);
  expect((await sql.unsafe(`select id from outbox_actions a where not ${held}`)).map((row: { id: string }) => row.id)).toEqual([other]);
  await leave(); forgetPace();
  await setSpeed(['taste.refresh'], 'always-slow', sql);
  expect(await paced(await jobOf(), sql)).toBeFunction();
  await setSpeed(['taste.refresh'], 'full', sql); forgetPace();
  expect(await paced(await jobOf(), sql)).toBeUndefined();
});

run('it is over once everyone who watched is gone, its time is up or its automation is off', async () => {
  const is = async () => { forgetPace(); return stopped(sql); };
  await slowAll('a-stop', 2, 'x', sql);
  await lookAtPace(() => true, sql); expect(await is()).toBe(true);
  await watch(); await lookAtPace(() => true, sql); expect(await is()).toBe(true);
  await leave(); await lookAtPace(() => true, sql); expect(await is()).toBe(false);
  await slowAll('a-stop', 2, 'x', sql);
  await lookAtPace(() => true, sql, new Date(Date.now() + 3 * 3600_000)); expect(await is()).toBe(false);
  await slowAll('a-stop', 2, 'x', sql);
  await lookAtPace(() => false, sql); expect(await is()).toBe(false);
});

run('an automation slows them, and says so', async () => {
  const { id } = await makeAutomation(owner, { name: `${tag} slow`, steps: [step('audience'), step('slow', { set: { to: 'a-stop', for: '3' } })] });
  await saveAutomation(owner, id, { on: true, how: 'does' });
  const [went] = await fire('audience', { person: owner.id, title: film }, 'k', { only: id });
  expect(went.line).toBe('Stopped all tasks until nobody watches, at most for 3 hours');
  forgetPace(); expect(await stopped(sql)).toBe(true);
});
test('what can’t be slowed says so', () => {
  const at = (which: string, speed: string) => cannot([step('every'), step('job', { set: { which, speed } })]);
  expect(at('library', 'always-slow')).toEqual([]);
  expect(at('backup', 'full')).toEqual([]);
  expect(at('backup', 'always-slow')).toEqual(['This task goes in one piece, so it always runs at full speed.']);
});

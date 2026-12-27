// Rules between automations: what one lets through, another may still hold; a run is walked by one caller at a time and survives a
// restart; each automation keeps its own clock; and only who gets into Automations answers for it.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { getSql } from '../src/lib/server/db';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import { answer, fire, requested, round } from '../src/lib/server/automations/engine.server';
import { fresh, makeAutomation, saveAutomation } from '../src/lib/server/automations/store.server';
import { saveAdminAreas } from '../src/lib/server/auth/people.server';
import { made as step } from '../src/lib/automations/steps';
import type { SessionUser } from '../src/lib/server/auth';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip;
const sql = on ? getSql() : (undefined as never as ReturnType<typeof getSql>);
const tag = `r${Date.now().toString(36)}`;
let owner: SessionUser, admin: SessionUser, ann: string, seerr: string, film: string;
const made: string[] = [];

const ask = async () => {
  const [row] = await sql`insert into media_requests(user_id, media_id, instance_id, state) values(${ann}, ${film}, ${seerr}, 'pending') returning id`;
  await sql`insert into request_holds(request_id, automation_id, why) values(${row.id}, 'coast', 'new')`;
  return row.id as string;
};
const sent = async (request: string) => (await sql`select 1 from outbox_actions where kind = 'seerr.request' and payload->>'requestId' = ${request}`).length;
const runsOf = (automation: string) => sql<{ id: string; state: string; line: string }[]>`select id, state, line from automation_runs where automation_id = ${automation} and title <> 'Daily look' order by created_at`;
const own = async (name: string, steps: unknown[], how = 'does') => {
  // Only the one a test is about is on beside what came with Coast, also after a test before it failed.
  for (const before of made) await saveAutomation(owner, before, { on: false });
  await saveAutomation(owner, 'queue', { on: true });
  const { id } = await makeAutomation(owner, { name: `${tag} ${name}`, steps });
  await saveAutomation(owner, id, { on: true, how });
  made.push(id);
  fresh();
  return id as string;
};
const off = async (id: string) => { await saveAutomation(owner, id, { on: false }); fresh(); };
const asksAdmin = () => [step('request'), step('admin', { ways: { approve: [step('approve')], decline: [step('decline')] } })];

beforeAll(async () => {
  if (!on) return;
  await sql`update users set owner = false where owner`;
  const [boss] = await sql`insert into users(username, role, owner) values(${`${tag}-owner`}, 'admin', true) returning id, username`;
  owner = { id: boss.id, username: boss.username, email: null, role: 'admin', settings: {}, owner: true };
  const [other] = await sql`insert into users(username, role) values(${`${tag}-admin`}, 'admin') returning id, username`;
  admin = { id: other.id, username: other.username, email: null, role: 'admin', settings: {} };
  [{ id: ann }] = await sql`insert into users(username) values(${`${tag}-ann`}) returning id`;
  [{ id: seerr }] = await sql`insert into provider_instances(provider, name, base_url) values('seerr', ${tag}, 'https://fixture.invalid') returning id`;
  await sql`insert into provider_connections(user_id, instance_id, external_user_id) values(${ann}, ${seerr}, '42')`;
  film = (await ingestMetadata({ provider: 'tmdb', externalId: '1992000778', kind: 'movie', title: 'Automation rules fixture' })).id;
  fresh();
});
afterAll(async () => {
  if (!on) return;
  await saveAdminAreas(owner, { areas: { automations: 'change' } });
  await sql`delete from automation_runs where automation_id in ('queue', 'watch') or automation_id = any(${made})`;
  await sql`delete from automations`;
  await sql`delete from users where username like ${`${tag}-%`}`;
  await sql`delete from provider_instances where id = ${seerr}`;
  await sql`delete from media where id = ${film}`;
  fresh();
});

run('a request the queue lets through still waits for an automation that asks an admin', async () => {
  const asks = await own('asks', asksAdmin()), request = await ask();
  await requested({ request, person: ann, title: film, quota: 3, units: 1 }, sql);
  expect(await sent(request)).toBe(0);
  const [question] = await runsOf(asks);
  expect(question.state).toBe('asking');
  await answer(owner, question.id, 'approve');
  expect(await sent(request)).toBe(1);
});

run('a declined request never goes, whatever the queue said', async () => {
  const asks = await own('declines', asksAdmin()), request = await ask();
  await requested({ request, person: ann, title: film, quota: 3, units: 1 }, sql);
  await answer(owner, (await runsOf(asks))[0].id, 'decline');
  await round(sql, new Date(Date.now() + 4 * 24 * 3_600_000));
  expect(await sent(request)).toBe(0);
  expect((await sql`select state from media_requests where id = ${request}`)[0].state).toBe('declined');
});

run('a run that was under way when Coast stopped is picked up, and its request waits for it', async () => {
  const asks = await own('restart', asksAdmin()), request = await ask();
  await off('queue');
  await sql`insert into automation_runs(automation_id, key, state, about, title, line, updated_at) values(${asks}, ${`${asks}:request:${request}`}, 'going',
    ${JSON.stringify({ request, person: ann, title: film })}::jsonb, '', '', now() - interval '10 minutes')`;
  await sql`update request_holds set retry_at = now() - interval '1 minute' where request_id = ${request}`;
  await round(sql);
  expect(await sent(request)).toBe(0);
  expect((await runsOf(asks)).map(({ state }) => state)).toEqual(['asking']);
});

run('two answers at once walk the run once', async () => {
  const asks = await own('twice', asksAdmin()), request = await ask();
  await off('queue');
  await requested({ request, person: ann, title: film }, sql);
  const [question] = await runsOf(asks);
  const both = await Promise.allSettled([answer(owner, question.id, 'approve'), answer(owner, question.id, 'approve')]);
  expect(both.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
  expect(await sent(request)).toBe(1);
});

run('an admin who may only look at Automations is not asked and cannot answer', async () => {
  await saveAdminAreas(owner, { areas: { automations: 'view' } });
  const asks = await own('areas', asksAdmin()), request = await ask();
  await requested({ request, person: ann, title: film, quota: 3, units: 1 }, sql);
  const [question] = await runsOf(asks);
  const asked = await sql<{ userId: string }[]>`select user_id as "userId" from notifications where source_key like ${`automation:${question.id}:%`}`;
  expect(asked.map(({ userId }) => userId)).toEqual([owner.id]);
  await expect(answer(admin, question.id, 'approve')).rejects.toMatchObject({ status: 403 });
  expect(await sent(request)).toBe(0);
  await saveAdminAreas(owner, { areas: { automations: 'change' } });
  await answer(admin, question.id, 'approve');
  expect(await sent(request)).toBe(1);
});

run('each automation keeps its own clock', async () => {
  const note = () => step('note', { set: { who: 'me', words: `${tag} tick` } });
  const often = await own('minute', [step('every', { set: { often: 'minute' } }), note()]);
  const seldom = await own('hour', [step('every', { set: { often: 'hour' } }), note()]);
  await saveAutomation(owner, often, { on: true });
  fresh();
  const start = Math.floor(Date.now() / 3_600_000) * 3_600_000 + 60_000;
  for (const minutes of [0, 1, 2]) await round(sql, new Date(start + minutes * 60_000));
  expect((await sql`select 1 from automation_runs where automation_id = ${often}`).length).toBe(3);
  expect((await sql`select 1 from automation_runs where automation_id = ${seldom}`).length).toBe(1);
});

run('a bitrate ask that someone declined meanwhile is not granted by the automation that waited', async () => {
  const more = await own('bitrate', [step('access'), step('wait'), step('bitrate')]);
  const [asked] = await sql`insert into access_asks(user_id, "right", value, why) values(${ann}, 'bitrate', '8'::jsonb, '') returning id`;
  await fire('access', { person: ann, ask: asked.id }, `${asked.id}`, { db: sql });
  await sql`update access_asks set settled_at = now(), settled_by = ${owner.id}, granted = false where id = ${asked.id}`;
  await round(sql, new Date(Date.now() + 30 * 24 * 3_600_000));
  expect((await sql`select 1 from access_exceptions where user_id = ${ann}`).length).toBe(0);
  const [went] = await runsOf(more);
  expect(went).toMatchObject({ state: 'done', line: expect.stringContaining('answered') });
});

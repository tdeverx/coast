import { afterAll, beforeAll, expect, test } from 'bun:test';
import { getSql } from '../src/lib/server/db';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import { fire, gated, refused, requested, round } from '../src/lib/server/automations/engine.server';
import { automations, checked, fresh, makeAutomation, saveAutomation } from '../src/lib/server/automations/store.server';
import { answerHeld, automationsView, ownStanding, settleHeld } from '../src/lib/server/automations/view.server';
import { taskShape, timings, usualTiming } from '../src/lib/server/automations/tasks.server';
import { taskOf, tasks } from '../src/lib/automations/ready';
import type { SessionUser } from '../src/lib/server/auth';
import { manageRequest } from '../src/lib/providers/seerr/requests.server';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip;
const sql = on ? getSql() : (undefined as never as ReturnType<typeof getSql>);
const tag = `a${Date.now().toString(36)}`;
let owner: SessionUser, ann: string, seerr: string, film: string;

const ask = async () => {
  const [row] = await sql`insert into media_requests(user_id, media_id, instance_id, state) values(${ann}, ${film}, ${seerr}, 'pending') returning id`;
  await sql`insert into request_holds(request_id, automation_id, why) values(${row.id}, 'coast', 'new')`;
  return row.id as string;
};
const sent = async (request: string) => (await sql`select 1 from outbox_actions where kind = 'seerr.request' and payload->>'requestId' = ${request}`).length;
const held = async (request: string) => (await sql`select why, released_at as released from request_holds where request_id = ${request}`)[0];
const runsOf = (request: string) => sql<{ state: string; line: string; automationId: string }[]>`select state, line, automation_id as "automationId" from automation_runs where about->>'request' = ${request} order by created_at`;

beforeAll(async () => {
  if (!on) return;
  await sql`update users set owner = false where owner`;
  const [boss] = await sql`insert into users(username, role, owner) values(${`${tag}-owner`}, 'admin', true) returning id, username`;
  owner = { id: boss.id, username: boss.username, email: null, role: 'admin', settings: {}, owner: true };
  [{ id: ann }] = await sql`insert into users(username) values(${`${tag}-ann`}) returning id`;
  [{ id: seerr }] = await sql`insert into provider_instances(provider, name, base_url) values('seerr', ${tag}, 'https://fixture.invalid') returning id`;
  await sql`insert into provider_connections(user_id, instance_id, external_user_id) values(${ann}, ${seerr}, '42')`;
  film = (await ingestMetadata({ provider: 'tmdb', externalId: '1992000777', kind: 'movie', title: 'Automation fixture' })).id;
  fresh();
});
afterAll(async () => {
  if (!on) return;
  await sql`delete from automation_runs where automation_id in ('queue', 'watch') or automation_id like 'own-%'`;
  await sql`delete from automations`;
  await sql`delete from users where username like ${`${tag}-%`}`;
  await sql`delete from provider_instances where id = ${seerr}`;
  await sql`delete from media where id = ${film}`;
  fresh();
});

run('what came with Coast is there without a row, and requests pass the queue', async () => {
  const all = await automations(sql);
  expect(all.find(({ id }) => id === 'queue')).toMatchObject({ on: true, how: 'does' });
  expect(all.filter(({ id }) => ['watch', 'fair', 'earned', 'unwatched', 'share'].includes(id)).every((one) => one.on && one.how === 'try')).toBe(true);
  expect(all.filter(({ id }) => ['more', 'episode', 'asleep', 'round-up'].includes(id)).some((one) => one.on)).toBe(false);
  expect(await gated(sql)).toBe(true);
});

run('a request with quota left goes to Seerr once, also when it is heard of twice', async () => {
  const request = await ask(), about = { request, person: ann, title: film, quota: 3, units: 1 };
  await requested(about, sql);
  await requested(about, sql);
  expect(await sent(request)).toBe(1);
  expect((await held(request)).released).not.toBeNull();
  const went = await runsOf(request);
  expect(went.filter(({ automationId }) => automationId === 'queue')).toHaveLength(1);
  // "Watch first" only tries: it says what it would have done and changes nothing.
  expect(went.find(({ automationId }) => automationId === 'watch')).toMatchObject({ state: 'would' });
});

run('a request without quota waits, says why, goes in its turn, and waits again when Seerr still says no', async () => {
  const request = await ask(), start = new Date();
  await requested({ request, person: ann, title: film, quota: 0, units: 1 }, sql);
  expect(await sent(request)).toBe(0);
  expect(await held(request)).toMatchObject({ why: 'quota', released: null });
  expect((await ownStanding({ id: ann, username: 'x', email: null, role: 'user', settings: {} })).held.map(({ id, why }) => ({ id, why }))).toEqual([{ id: request, why: 'quota' }]);
  const view = await automationsView(owner);
  expect(view.held.find(({ id }) => id === request)).toMatchObject({ why: 'quota', person: ann });
  // A restart in between changes nothing: the round finds what waits in the database.
  fresh();
  await round(sql, new Date(start.getTime() + 10 * 60_000));
  expect(await sent(request)).toBe(0);
  await round(sql, new Date(start.getTime() + 31 * 60_000));
  expect(await sent(request)).toBe(1);
  expect(await refused(request, sql)).toBe(true);
  expect(await held(request)).toMatchObject({ why: 'quota', released: null });
  await round(sql, new Date(start.getTime() + 40 * 60_000));
  expect(await sent(request)).toBe(1);
  await round(sql, new Date(Date.now() + 61 * 60_000));
  expect(await sent(request)).toBe(2);
  const [row] = await sql`select state from media_requests where id = ${request}`;
  expect(row.state).toBe('pending');
});

run('an admin sends a waiting request by hand or declines it, and it is never removed', async () => {
  const one = await ask(), two = await ask();
  for (const request of [one, two]) await requested({ request, person: ann, title: film, quota: 0, units: 1 }, sql);
  await settleHeld(owner, one, { action: 'send' });
  await settleHeld(owner, two, { action: 'decline' });
  expect(await sent(one)).toBe(1);
  expect(await sent(two)).toBe(0);
  expect((await sql<{ state: string }[]>`select state from media_requests where id in ${sql([one, two])} order by state`).map(({ state }) => state)).toEqual(['declined', 'pending']);
  await round(sql, new Date(Date.now() + 2 * 3600_000));
  expect(await sent(one)).toBe(1);
  expect(await sent(two)).toBe(0);
});

run('a waiting request is answered where requests are answered: taken back by its person, sent on or declined by an admin', async () => {
  const [one, two, three, four] = [await ask(), await ask(), await ask(), await ask()], member = { id: ann, username: `${tag}-ann`, email: null, role: 'user', settings: {} } as SessionUser;
  for (const request of [one, two, three, four]) await requested({ request, person: ann, title: film, quota: 0, units: 1 }, sql);
  const state = async (id: string) => (await sql<{ state: string }[]>`select state from media_requests where id = ${id}`)[0].state;
  // Through the same call the sidebar and the menus make.
  await manageRequest(ann, one, 'cancel', member);
  expect([await state(one), await sent(one), !!(await held(one)).released]).toEqual(['cancelled', 0, true]);
  expect(await answerHeld(owner, { id: two, userId: ann }, 'approve')).toBe(true);
  expect([await state(two), await sent(two)]).toEqual(['pending', 1]);
  expect(await answerHeld(owner, { id: three, userId: ann }, 'decline')).toBe(true);
  expect([await state(three), await sent(three)]).toEqual(['declined', 0]);
  // Not by another member, and nothing that waits no more.
  expect(answerHeld({ ...member, id: crypto.randomUUID() }, { id: four, userId: ann }, 'cancel')).rejects.toMatchObject({ status: 403 });
  expect(await answerHeld(owner, { id: two, userId: ann }, 'decline')).toBe(false);
  expect(await sql`select 1 from media_requests where id in ${sql([one, two, three, four])}`).toHaveLength(4);
});

run('an automation that fails says so, and the request still goes', async () => {
  const { id } = await makeAutomation(owner, { name: `${tag} broken`, steps: [{ id: 'request', block: 'request', set: {} }, { id: 'job', block: 'job', set: { which: 'no-such-task', speed: 'full' } }] }).catch(() => ({ id: '' }));
  if (!id) {
    // The server refuses a task that doesn't exist, so the fault is put in by hand.
    await sql`insert into automations(id, name, icon, "on", how, steps) values(${`own-${tag}`}, 'Broken', 'sparkle', true, 'does', ${JSON.stringify([{ id: 'request', block: 'request', set: {} }, { id: 'job', block: 'job', set: { which: 'no-such-task', speed: 'full' } }])}::jsonb)`;
    fresh();
  } else await saveAutomation(owner, id, { on: true, how: 'does' });
  const request = await ask();
  await requested({ request, person: ann, title: film, quota: 3, units: 1 }, sql);
  const went = await runsOf(request);
  expect(went.find(({ automationId }) => automationId.startsWith('own-'))).toMatchObject({ state: 'failed', line: expect.stringContaining('Failed') });
  expect(await sent(request)).toBe(1);
  await sql`delete from automations where id like 'own-%'`;
  fresh();
});

run('something set off twice with the same key starts once', async () => {
  await sql`insert into automations(id, name, icon, "on", how, steps) values(${`own-${tag}-note`}, 'Note', 'sparkle', true, 'does', ${JSON.stringify([{ id: 'time', block: 'time', set: { often: 'day', at: '00:00' } }, { id: 'note', block: 'note', set: { who: 'me', words: 'Hello' } }])}::jsonb)`;
  fresh();
  await fire('time', {}, 'day-1', { db: sql });
  await fire('time', {}, 'day-1', { db: sql });
  fresh();
  await fire('time', {}, 'day-1', { db: sql });
  expect(await sql`select 1 from automation_runs where automation_id = ${`own-${tag}-note`}`).toHaveLength(1);
  expect(await sql`select 1 from notifications where user_id = ${owner.id} and kind = 'automation'`).toHaveLength(1);
  await sql`delete from automations where id like 'own-%'`;
  fresh();
});

run('tasks read their timing from the services, so the update changes none of it', async () => {
  const before = await sql`select id, settings from provider_instances order by id`, policy = await sql`select value from system_settings where key = 'backup-policy'`;
  const all = await timings(sql);
  expect(Object.keys(all).sort()).toEqual(tasks.map(({ id }) => id).sort());
  expect([all.taste, all.copies, all.worlds, all.letters, all.hooks, all.access, all.stats].map(({ on, minutes }) => [on, minutes])).toEqual([[true, 60], [true, 360], [true, 60], [true, undefined], [true, undefined], [true, undefined], [true, 1]]);
  // Each of them can be saved with the steps it is shown with, so its timing can be changed.
  for (const { id } of tasks) expect(() => taskShape(id, checked(taskOf(id, usualTiming(id)).steps, true))).not.toThrow();
  await automationsView(owner);
  expect(await sql`select id, settings from provider_instances order by id`).toEqual(before);
  expect(await sql`select value from system_settings where key = 'backup-policy'`).toEqual(policy);
  expect(await sql`select 1 from automations where about = 'tasks'`).toHaveLength(0);
});

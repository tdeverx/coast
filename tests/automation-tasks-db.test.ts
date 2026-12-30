// The tasks Coast does itself, beside the queue, as automations: their timing, what holds them back, what they write down, and what
// Backstage hears about everything that goes on right now.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { getConfig } from '../src/lib/server/config';
import { getDb, getSql } from '../src/lib/server/db';
import { claimNextAction } from '../src/lib/server/queue';
import { round, roundSoon, roundsNext, runRound, roundsGoing } from '../src/lib/server/automations/rounds.server';
import { runningView } from '../src/lib/server/automations/running.server';
import { checked, fresh, makeAutomation, resetAutomation, saveAutomation } from '../src/lib/server/automations/store.server';
import { taskGate, taskShape, timings, waits } from '../src/lib/server/automations/tasks.server';
import { automationsView, automationRuns, runNow } from '../src/lib/server/automations/view.server';
import { scheduleGameMetadata } from '../src/lib/games/maintenance.server';
import { made } from '../src/lib/automations/steps';
import type { SessionUser } from '../src/lib/server/auth';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip;
const sql = on ? getSql() : (undefined as never as ReturnType<typeof getSql>);
const tag = `t${Date.now().toString(36)}`;
let owner: SessionUser, igdb: string, tmdb: string, trakt: string, jellyfin: string, connection: string;

const steps = async (id: string) => (await automationsView(owner)).all.find((one) => one.id === id)!.steps;
/** Its steps with another timing, and with waiting until it's quiet. */
const every = async (id: string, often: string, quiet = false) => {
  const [start, ...rest] = (await steps(id)).filter(({ block }) => block !== 'until-quiet');
  return [{ ...start, set: { often } }, ...(quiet ? [made('until-quiet')] : []), ...rest];
};
const ended = async (id: string) => { for (let left = 100; left && roundsGoing().some((one) => one.id === id); left--) await Bun.sleep(20); };
const job = async (kind: string, state: string, payload: object, more: { connection?: string } = {}) => (await sql<{ id: string }[]>`insert into outbox_actions(user_id, connection_id, kind, state, payload)
  values(${owner.id}, ${more.connection ?? null}, ${kind}, ${state}, ${JSON.stringify(payload)}::text::jsonb) returning id`)[0].id;

beforeAll(async () => {
  if (!on) return;
  await sql`update users set owner = false where owner`;
  const [boss] = await sql`insert into users(username, role, owner, settings) values(${`${tag}-owner`}, 'admin', true, '{"featurePermissions":{"game":true}}'::jsonb) returning id, username`;
  owner = { id: boss.id, username: boss.username, email: null, role: 'admin', settings: {}, owner: true };
  const service = async (provider: string) => (await sql<{ id: string }[]>`insert into provider_instances(provider, name, base_url, credentials, settings) values(${provider}, ${`${tag}-${provider}`}, 'https://fixture.invalid', 'x', '{}'::jsonb) returning id`)[0].id;
  [igdb, tmdb, trakt, jellyfin] = [await service('igdb'), await service('tmdb'), await service('trakt'), await service('jellyfin')];
  [{ id: connection }] = await sql`insert into provider_connections(user_id, instance_id, external_user_id) values(${owner.id}, ${trakt}, '42') returning id`;
  fresh();
});
afterAll(async () => {
  if (!on) return;
  await sql`delete from automation_runs`;
  await sql`delete from automations`;
  await sql`delete from system_settings where key in ('automation-rounds', 'automation-rounds-ended', 'taste-refresh', 'backup-job')`;
  await sql`delete from users where username like ${`${tag}-%`}`;
  await sql`delete from provider_instances where id in ${sql([igdb, tmdb, trakt, jellyfin])}`;
  fresh();
});

run('every task Coast does by itself can be opened, and says when it goes', async () => {
  const { all } = await automationsView(owner), start = (id: string) => all.find((one) => one.id === id)!.steps[0];
  expect(['taste', 'copies', 'worlds', 'games', 'stats'].map((id) => start(id).block)).toEqual(Array(5).fill('every'));
  expect(['letters', 'hooks', 'access'].map((id) => start(id).block)).toEqual(['mail-due', 'news-due', 'access-ends']);
  expect(all.filter(({ about }) => about === 'tasks').every(({ runs }) => runs)).toBe(true);
  expect(all.find(({ id }) => id === 'letters')).toMatchObject({ missing: true, cannot: ['Coast has no mail server yet.'] });
});

run('a timing is kept by itself, and goes back to how it came', async () => {
  await saveAutomation(owner, 'copies', { steps: await every('copies', 'day') });
  await saveAutomation(owner, 'hooks', { on: false });
  await saveAutomation(owner, 'taste', { steps: await every('taste', '6-hours') });
  const now = await timings(sql);
  expect([now.copies, now.hooks, now.taste, now.worlds].map(({ on, minutes }) => [on, minutes])).toEqual([[true, 1440], [false, undefined], [true, 360], [true, 60]]);
  // Old Coast reads the timing of the matches where it always did.
  expect((await sql`select value from system_settings where key = 'taste-refresh'`)[0].value).toEqual({ enabled: true, intervalMinutes: 360 });
  for (const id of ['copies', 'taste']) await resetAutomation(owner, id);
  await saveAutomation(owner, 'hooks', { on: true });
  const after = await timings(sql);
  expect([after.copies.minutes, after.taste.minutes, after.hooks.on]).toEqual([360, 60, true]);
});

run('the library says how often it looks at all of it again, and everything else about its service stays', async () => {
  const schedule = async () => (await sql`select settings->'schedule' as now from provider_instances where id = ${jellyfin}`)[0].now;
  const [start, job] = await steps('library');
  expect([start.block, start.set]).toEqual(['scan', { often: '10-minutes', full: '24' }]);
  await saveAutomation(owner, 'library', { steps: [{ ...start, set: { often: '30-minutes', full: '168' } }, job] });
  expect(await schedule()).toMatchObject({ intervalMinutes: 30, fullIntervalHours: 168, userIntervalMinutes: 10 });
  expect((await steps('library'))[0].set).toEqual({ often: '30-minutes', full: '168' });
  await saveAutomation(owner, 'history', { steps: await every('history', 'hour') });
  expect(await schedule()).toMatchObject({ fullIntervalHours: 168, userIntervalMinutes: 60 });
  expect(saveAutomation(owner, 'library', { steps: [{ ...start, set: { often: 'hour', full: '721' } }, job] })).rejects.toMatchObject({ status: 400 });
  await resetAutomation(owner, 'library');
  expect(await schedule()).toMatchObject({ intervalMinutes: 10, fullIntervalHours: 24 });
});

run('the backup goes by the clock that was picked for it', async () => {
  const [start, job] = await steps('backup'), to = (zone: string) => checked([{ ...start, set: { at: '04:15', zone } }, job], true);
  expect(start.block).toBe('nightly');
  expect(taskShape('backup', to('Europe/Amsterdam')).start.set).toEqual({ at: '04:15', zone: 'Europe/Amsterdam' });
  for (const wrong of ['', '+02:00', 'Europe/Nowhere']) expect(() => to(wrong)).toThrow('is set to something it can’t be');
  await sql`insert into system_settings(key, value) values('backup-policy', ${JSON.stringify({ enabled: true, time: '04:15', timeZone: 'Asia/Tokyo', keep: 7, recipient: '' })}::text::jsonb) on conflict (key) do update set value = excluded.value`;
  expect((await steps('backup'))[0].set).toEqual({ at: '04:15', zone: 'Asia/Tokyo' });
  await sql`delete from system_settings where key = 'backup-policy'`;
});

run('access never goes off, and what starts a task starts nothing else', async () => {
  await saveAutomation(owner, 'access', { on: false });
  expect((await timings(sql)).access.on).toBe(true);
  expect(makeAutomation(owner, { steps: [made('mail-due'), made('note')] })).rejects.toMatchObject({ status: 400 });
  expect(saveAutomation(owner, 'letters', { steps: [made('mail-due'), made('until-quiet'), ...(await steps('letters')).slice(1)] })).rejects.toMatchObject({ status: 400 });
});

run('it goes when it is due, writes down what it did and goes on from there after a restart', async () => {
  const [late] = await sql`insert into users(username, membership_expires_at) values(${`${tag}-late`}, now() - interval '1 minute') returning id`;
  await round(['access', 'stats']);
  await round(['access', 'stats']);
  expect((await sql`select membership_expired_at is not null as ended from users where id = ${late.id}`)[0].ended).toBe(true);
  expect(await automationRuns(owner, 'access')).toMatchObject([{ title: 'Ran', line: '1 membership ran out', state: 'done' }]);
  expect(await automationRuns(owner, 'stats')).toEqual([]);

  expect(await runNow(owner, 'copies')).toEqual({ queued: 1 });
  await ended('copies');
  expect(await automationRuns(owner, 'copies')).toMatchObject([{ title: 'Run by hand', line: 'Nothing new' }]);
  const left = async () => ((await roundsNext(sql)).find(({ id }) => id === 'copies')!.at - Date.now()) / 60_000;
  expect(await left()).toBeGreaterThan(355);
  expect((await sql`select value ? 'copies' as kept from system_settings where key = 'automation-rounds-ended'`)[0].kept).toBe(true);
  await roundSoon('copies');
  expect(await left()).toBeLessThan(3);
});

run('it waits until it’s quiet, for as long as it may', async () => {
  const film = crypto.randomUUID(), item = crypto.randomUUID();
  await sql`insert into media(id, kind, title) values(${film}, 'movie', 'Task fixture')`;
  await sql`insert into provider_items(id, instance_id, media_id, external_id, kind) values(${item}, ${trakt}, ${film}, 'item', 'movie')`;
  await sql`insert into playback_sessions(user_id, media_id, connection_id, provider_item_id, source_id, delivery, stream_path, expires_at)
    values(${owner.id}, ${film}, ${connection}, ${item}, 'source', 'direct', '/fixture', now() + interval '1 day')`;
  await saveAutomation(owner, 'copies', { steps: await every('copies', '6-hours', true) });
  await saveAutomation(owner, 'games', { steps: await every('games', 'hour', true) });
  const gate = (await taskGate(sql))!, now = Date.now();
  expect([gate('round.copies', undefined, now), gate('igdb.game-credits', now, now), gate('round.worlds', undefined, now)]).toEqual([true, true, false]);
  expect(waits('copies')).toBe(true);
  expect(gate('round.copies', undefined, now + 7 * 3600_000)).toBe(false);
  await resetAutomation(owner, 'copies');
  await resetAutomation(owner, 'games');
  await sql`delete from playback_sessions where user_id = ${owner.id}`;
  await sql`delete from media where id = ${film}`;
});

run('game details are turned off without the suggestions for games', async () => {
  await sql`insert into works(id, category, kind) values(${igdb}, 'game', 'game')`;
  await sql`insert into games(id, title) values(${igdb}, 'Task fixture')`;
  const due = () => getDb().transaction((tx) => scheduleGameMetadata(tx, {}));
  await saveAutomation(owner, 'games', { on: false });
  const kept = await timings(sql);
  expect([kept.games.on, kept.picks.on]).toEqual([false, true]);
  expect((await due()).queued).toBe(0);
  await saveAutomation(owner, 'games', { on: true });
  expect((await due()).queued).toBe(2);
  await sql`delete from outbox_actions where kind like 'igdb.%'`;
  await sql`delete from works where id = ${igdb}`;
});

run('a job says since when it goes, also when it works in parts', async () => {
  const id = await job('tmdb.refresh', 'pending', { instanceId: tmdb, _manual: true });
  const since = async () => (await sql`select payload->>'_startedAt' as at from outbox_actions where id = ${id}`)[0].at;
  while ((await claimNextAction())?.id !== id);
  const first = await since();
  expect(first).toBeTruthy();
  // Between two parts it waits a moment and is still the same run.
  await sql`update outbox_actions set state = 'pending', next_attempt_at = now(), payload = payload || '{"_yielded":true}'::jsonb where id = ${id}`;
  expect((await runningView(owner)).going.find((one) => one.id === 'details')?.since).toBe(new Date(first).toISOString());
  while ((await claimNextAction())?.id !== id);
  expect(await since()).toBe(first);
  await sql`delete from outbox_actions where id = ${id}`;
});

run('what goes on, what failed and what comes next', async () => {
  const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
  await job('taste.refresh', 'running', { _startedAt: ago(3) });
  await job('trakt.import', 'failed', { _jobPurpose: 'scheduled' }, { connection });
  await sql`insert into system_settings(key, value) values('backup-job', ${JSON.stringify({ state: 'running', attemptedAt: ago(9) })}::text::jsonb) on conflict (key) do update set value = excluded.value`;
  const { id } = await makeAutomation(owner, { name: `${tag} note`, steps: [made('time', { set: { often: 'day', at: '00:00' } }), made('note', { set: { who: 'me' } })] });
  await saveAutomation(owner, id, { on: true, how: 'does' });
  await sql`insert into automation_runs(automation_id, key, state, title, line) values('queue', ${`${tag}:1`}, 'waiting', '', ''), ('queue', ${`${tag}:2`}, 'asking', '', '')`;
  const view = await runningView(owner);
  expect(view.going.map((one) => one.id)).toEqual(['backup', 'taste']);
  expect(view.going[1]).toMatchObject({ name: 'Work out matches', since: expect.any(String), hand: false });
  expect(view.failed.map((one) => one.id)).toContain('trakt');
  expect(view.waiting).toBe(2);
  expect(view.next.length).toBeGreaterThan(0);
  expect(view.next.length).toBeLessThanOrEqual(5);
  expect(view.next.map(({ at }) => at)).toEqual(view.next.map(({ at }) => at).toSorted());
  // What is under way doesn't come next as well.
  expect(view.next.map((one) => one.id)).not.toContain('taste');
  expect((await getConfig()).developerMode).toBe(false);
  await sql`delete from outbox_actions where user_id = ${owner.id}`;
});

run('one that fails says so until it works again', async () => {
  // The table it reads is gone for a moment.
  await sql`alter table access_exceptions rename to access_exceptions_away`;
  try { await round(['access']); } finally { await sql`alter table access_exceptions_away rename to access_exceptions`; }
  expect((await runningView(owner)).failed.map((one) => one.id)).toContain('access');
  expect((await automationRuns(owner, 'access'))[0]).toMatchObject({ title: 'Failed', state: 'failed' });
  await round(['access']);
  expect((await runningView(owner)).failed.map((one) => one.id)).not.toContain('access');
  expect(runRound('access')).toBe(true);
  await ended('access');
});

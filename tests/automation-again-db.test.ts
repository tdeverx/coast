// What Coast notices of someone watching, also when they stop, and asking about an unwatched title again later.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { getSql } from '../src/lib/server/db';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import { answer, round } from '../src/lib/server/automations/engine.server';
import { automation, fresh, makeAutomation, saveAutomation } from '../src/lib/server/automations/store.server';
import { made as step } from '../src/lib/automations/steps';
import { ready } from '../src/lib/automations/ready';
import type { SessionUser } from '../src/lib/server/auth';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip;
const sql = on ? getSql() : (undefined as never as ReturnType<typeof getSql>);
const tag = `a${Date.now().toString(36)}`, day = 86_400_000, made: string[] = [];
let owner: SessionUser, ann: SessionUser, bob: string, seerr: string, connection: string, item: string, film: string;

const own = async (name: string, steps: unknown[]) => {
  const { id } = await makeAutomation(owner, { name: `${tag} ${name}`, steps });
  await saveAutomation(owner, id, { on: true, how: 'does' });
  made.push(id);
  return id as string;
};
const runsOf = (id: string) => sql<{ id: string; state: string; line: string; ways: string[]; about: Record<string, unknown> }[]>`select id, state, line, ways, about from automation_runs where automation_id = ${id} and title <> 'Daily look' order by created_at`;
const plays = async (person: string, { state = 'active', ago = 0, played = 600, viewing, since = 60 }: { state?: string; ago?: number; played?: number; viewing?: string; since?: number } = {}) => (await sql<{ id: string }[]>`insert into playback_sessions(user_id, media_id, connection_id, provider_item_id, source_id, delivery, stream_path, expires_at, state, played_seconds, viewing_id, updated_at, created_at)
  values(${person}, ${film}, ${connection}, ${item}, 'source', 'direct', '/fixture', now() + interval '1 day', ${state}, ${played}, ${viewing ?? null}, now() - make_interval(secs => ${ago}), now() - make_interval(mins => ${since})) returning id`)[0].id;
const clear = () => sql`delete from playback_sessions where connection_id = ${connection}`;

beforeAll(async () => {
  if (!on) return;
  await sql`update users set owner = false where owner`;
  const [boss] = await sql`insert into users(username, role, owner) values(${`${tag}-owner`}, 'admin', true) returning id, username`;
  owner = { id: boss.id, username: boss.username, email: null, role: 'admin', settings: {}, owner: true };
  const [one] = await sql`insert into users(username, password_hash) values(${`${tag}-ann`}, 'x') returning id, username`;
  ann = { id: one.id, username: one.username, email: null, role: 'user', settings: {} };
  [{ id: bob }] = await sql`insert into users(username, password_hash) values(${`${tag}-bob`}, 'x') returning id`;
  [{ id: seerr }] = await sql`insert into provider_instances(provider, name, base_url) values('seerr', ${tag}, 'https://fixture.invalid') returning id`;
  [{ id: connection }] = await sql`insert into provider_connections(user_id, instance_id, external_user_id) values(${ann.id}, ${seerr}, '42') returning id`;
  film = (await ingestMetadata({ provider: 'tmdb', externalId: '1992000781', kind: 'movie', title: 'Kept fixture' })).id;
  [{ id: item }] = await sql`insert into provider_items(instance_id, media_id, external_id, kind) values(${seerr}, ${film}, 'item', 'movie') returning id`;
  fresh();
  for (const id of ['share', 'asleep', 'unwatched']) await saveAutomation(owner, id, { on: false });
});
afterAll(async () => {
  if (!on) return;
  await sql`delete from automation_runs`;
  await sql`delete from automations`;
  await sql`delete from users where username like ${`${tag}-%`}`;
  await sql`delete from provider_instances where id = ${seerr}`;
  await sql`delete from media where id = ${film}`;
  fresh();
});

run('starting and stopping are told apart, and another quality is still the same viewing', async () => {
  const note = () => step('note', { set: { who: 'me' } }), when = (when: string) => step('audience', { set: { when } });
  const starts = await own('starts', [when('they-start'), note()]), stops = await own('stops', [when('they-stop'), note()]), either = await own('either', [when('either'), note()]);
  const counts = async () => [(await runsOf(starts)).length, (await runsOf(stops)).length, (await runsOf(either)).length];
  const first = await plays(ann.id);
  await round(sql);
  expect(await counts()).toEqual([1, 0, 1]);
  // They pick another quality: a new session of the same viewing.
  await sql`update playback_sessions set state = 'stopped', updated_at = now() - interval '40 seconds' where id = ${first}`;
  const next = await plays(ann.id, { viewing: first, since: 0 });
  await round(sql);
  expect(await counts()).toEqual([1, 0, 1]);
  // A pause isn't a stop, however long.
  await sql`update playback_sessions set state = 'paused', updated_at = now() - interval '10 minutes' where id = ${next}`;
  await round(sql);
  expect(await counts()).toEqual([1, 0, 1]);
  await sql`update playback_sessions set state = 'stopped', updated_at = now() - interval '1 minute' where id = ${next}`;
  await round(sql); await round(sql);
  expect(await counts()).toEqual([1, 1, 2]);
  expect((await runsOf(stops))[0].about).toMatchObject({ stopped: true, session: first, person: ann.id });
  const [said] = await sql`select title from notifications where user_id = ${owner.id} order by created_at desc limit 1`;
  expect(said.title).toBe(`${ann.username} stopped watching Kept fixture`);
  await clear();
});

run('the next episode isn’t a stop, a closed tab is, and what never played is neither', async () => {
  const stops = await own('gone', [step('audience', { set: { when: 'they-stop' } }), step('note', { set: { who: 'me' } })]);
  await plays(ann.id, { state: 'stopped', ago: 60 }); await plays(ann.id, { since: 1 });
  await plays(bob, { state: 'stopped', ago: 60, played: 0 });
  await round(sql);
  expect(await runsOf(stops)).toHaveLength(0);
  await clear();
  await plays(bob, { ago: 6 * 60 });
  await round(sql);
  expect((await runsOf(stops)).map(({ about }) => about.person)).toEqual([bob]);
  await clear();
});

run('one saved before it could tell stops apart goes on as it was', async () => {
  const id = await own('older', [step('audience'), step('note', { set: { who: 'me' } })]);
  await sql`update automations set steps = steps #- '{0,set,when}' where id = ${id}`;
  await sql`update automations set steps = ${JSON.stringify([{ id: 'audience', block: 'audience', set: { whose: 'members' } }])}::jsonb where id = 'share'`;
  fresh();
  expect((await automation(id, sql))!.steps[0].set).toEqual({ whose: 'everyone', when: 'they-start' });
  // The one that comes with Coast needs both, and keeps what was set.
  expect((await automation('share', sql))!.steps[0].set).toEqual({ whose: 'members', when: 'either' });
});

run('keeping it asks again later, for as long as nobody watches it', async () => {
  const [{ id: request }] = await sql`insert into media_requests(user_id, media_id, instance_id, state, ready_at) values(${ann.id}, ${film}, ${seerr}, 'available', now() - interval '40 days') returning id`;
  const id = await own('keeps', [step('quiet'), step('keep', { set: { days: '14', last: '3' }, ways: { 'keep-it': [step('save', { set: { days: '30' } })], 'no-answer': [step('note', { set: { who: 'me', words: 'Nobody' } })] } })]);
  const start = Date.now(), at = (days: number) => new Date(start + days * day), now = async () => (await runsOf(id))[0], asked = async () => (await sql`select 1 from notifications where user_id = ${ann.id} and source_key like ${`automation:${(await now()).id}:%`}`).length;
  await round(sql, at(0));
  expect([(await now()).state, await asked()]).toEqual(['asking', 1]);
  await answer(ann, (await now()).id, 'keep-it', at(1));
  expect(await now()).toMatchObject({ state: 'waiting', line: `${ann.username} wants to keep it. Asks again in 30 days` });
  await round(sql, at(30));
  expect((await now()).state).toBe('waiting');
  await round(sql, at(32));
  expect(await now()).toMatchObject({ state: 'asking', ways: [] });
  expect(await asked()).toBe(2);
  // The reminder and the end go by the second time it was asked, and someone else watching gives as long again.
  await round(sql, at(44));
  expect([(await now()).state, await asked()]).toEqual(['asking', 3]);
  await sql`insert into tracking_state(user_id, media_id, position_seconds, last_watched_at) values(${bob}, ${film}, 300, ${at(45)})`;
  await round(sql, at(47));
  expect((await now()).state).toBe('asking');
  await round(sql, at(58));
  expect((await now()).state).toBe('asking');
  await round(sql, at(60));
  expect((await now()).state).toBe('done');
  expect((await now()).ways).toEqual([expect.stringMatching(/\/no-answer$/)]);
  await sql`delete from tracking_state where media_id = ${film}`;
  await sql`delete from media_requests where id = ${request}`;
});

run('what is sent on the way goes out again each time it was asked, and once each time', async () => {
  const [{ id: request }] = await sql`insert into media_requests(user_id, media_id, instance_id, state, ready_at) values(${ann.id}, ${film}, ${seerr}, 'available', now() - interval '40 days') returning id`;
  await sql`insert into server_webhooks(name, format, address, host, kinds) values(${`${tag} hook`}, 'ntfy', 'x', 'fixture.invalid', '{}'::jsonb)`;
  const id = await own('sends', [step('quiet'), step('keep', { ways: { 'keep-it': [step('hook', { set: { to: 'ntfy' } }), step('save', { set: { days: '30' } })] } })]);
  const start = Date.now(), at = (days: number) => new Date(start + days * day), sent = async () => (await sql`select 1 from server_webhook_sends s join server_webhooks h on h.id = s.webhook_id where h.name = ${`${tag} hook`}`).length;
  await round(sql, at(0));
  await answer(ann, (await runsOf(id))[0].id, 'keep-it', at(1));
  await round(sql, at(2));
  expect(await sent()).toBe(1);
  await round(sql, at(32));
  await answer(ann, (await runsOf(id))[0].id, 'keep-it', at(33));
  expect(await sent()).toBe(2);
  await sql`delete from server_webhooks where name = ${`${tag} hook`}`;
  await sql`delete from media_requests where id = ${request}`;
  await saveAutomation(owner, id, { on: false });
});

run('it isn’t asked again once somebody watched it, or it is gone', async () => {
  const later = async (between: () => PromiseLike<unknown>) => {
    const [{ id: request }] = await sql`insert into media_requests(user_id, media_id, instance_id, state, ready_at) values(${ann.id}, ${film}, ${seerr}, 'available', now() - interval '40 days') returning id`;
    const id = await own('once', [step('quiet'), step('keep', { ways: { 'keep-it': [step('save', { set: { days: '30' } })] } })]);
    await round(sql);
    await answer(ann, (await runsOf(id))[0].id, 'keep-it');
    await between();
    await round(sql, new Date(Date.now() + 31 * day));
    const [{ state, line }] = await runsOf(id);
    await sql`delete from tracking_state where media_id = ${film}`;
    await sql`delete from media_requests where id = ${request}`;
    await sql`delete from automations where id = ${id}`;
    fresh();
    return [state, line];
  };
  expect(await later(() => sql`insert into tracking_state(user_id, media_id, position_seconds, last_watched_at) values(${bob}, ${film}, 300, now() + interval '2 days')`)).toEqual(['done', 'Somebody watched it']);
  expect(await later(() => sql`update media_requests set state = 'cancelled' where user_id = ${ann.id}`)).toEqual(['done', 'It isn’t there any more']);
});

run('admins hear which unwatched titles can go, and Coast removes nothing', async () => {
  const unwatched = ready().find(({ id }) => id === 'unwatched')!;
  expect(JSON.stringify(unwatched.steps)).not.toContain('"block":"remove"');
  const [{ id: request }] = await sql`insert into media_requests(user_id, media_id, instance_id, state, ready_at) values(${ann.id}, ${film}, ${seerr}, 'available', now() - interval '40 days') returning id`;
  const start = Date.now(), at = (days: number) => new Date(start + days * day), told = async (run: string) => (await sql<{ title: string; body: string }[]>`select title, body from notifications where user_id = ${owner.id} and source_key like ${`automation:${run}:%`}`).map(({ title, body }) => ({ title, body }));
  const body = `${ann.username} hasn’t watched Kept fixture`;
  const goes = await own('goes', unwatched.steps), quiet = await own('silent', unwatched.steps);
  await round(sql, at(0));
  const [one] = await runsOf(goes), [other] = await runsOf(quiet);
  expect(await told(one.id!)).toEqual([]);
  await answer(ann, one.id!, 'let-it-go', at(1));
  expect((await runsOf(goes))[0].state).toBe('done');
  expect(await told(one.id!)).toEqual([{ title: 'This one can go', body }]);
  await round(sql, at(15)); await round(sql, at(20));
  expect((await runsOf(quiet))[0].state).toBe('done');
  expect(await told(other.id!)).toEqual([{ title: 'Nobody said to keep this one', body }]);
  expect((await sql`select state from media_requests where id = ${request}`)[0].state).toBe('available');
  await sql`delete from media_requests where id = ${request}`;
});

// Settings of an automation do what they say: what someone asked for, what failed, whose watching a round-up tells of, and which kind
// a title is. What Coast can't follow is said instead.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { getSql } from '../src/lib/server/db';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import { fire, round } from '../src/lib/server/automations/engine.server';
import { fresh, makeAutomation, saveAutomation } from '../src/lib/server/automations/store.server';
import { notificationInbox } from '../src/lib/server/notifications/inbox';
import { requestMemberInvite } from '../src/lib/server/auth/invites.server';
import { askAccess } from '../src/lib/server/auth/people.server';
import { made as step } from '../src/lib/automations/steps';
import type { SessionUser } from '../src/lib/server/auth';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip;
const sql = on ? getSql() : (undefined as never as ReturnType<typeof getSql>);
const tag = `s${Date.now().toString(36)}`;
let owner: SessionUser, ann: SessionUser, bob: string, trakt: string, connection: string, film: string, track: string;
const made: string[] = [];

const lines = (automation: string) => sql<{ line: string; about: Record<string, unknown> }[]>`select line, about from automation_runs where automation_id = ${automation} and title <> 'Daily look' order by created_at`;
const own = async (name: string, steps: unknown[]) => {
  const { id } = await makeAutomation(owner, { name: `${tag} ${name}`, steps });
  await saveAutomation(owner, id, { on: true, how: 'does' });
  made.push(id);
  fresh();
  return id as string;
};
const note = () => step('note', { set: { who: 'me' } });
/** Asking starts automations beside the answer. This waits until the one that should start is through, however busy the machine is, and gives any other a moment to start by mistake. */
const through = async (automation?: string, many = 1) => {
  for (let left = 100; automation && left > 0; left--) {
    const [{ done }] = await sql<{ done: number }[]>`select count(*)::int as done from automation_runs where automation_id = ${automation} and title <> 'Daily look' and state <> 'going'`;
    if (done >= many) break;
    await Bun.sleep(100);
  }
  await Bun.sleep(400);
};
const asks = async (right: string, value: unknown, starts?: string) => { await askAccess(ann, { right, value }); await through(starts); };
const failed = async (kind: string, remedy: string) => (await sql<{ id: string }[]>`insert into outbox_actions(user_id, connection_id, kind, state, payload)
  values(${ann.id}, ${connection}, ${kind}, 'failed', ${JSON.stringify({ _jobPurpose: 'scheduled', _jobFailure: { code: tag, remedy, retryable: false } })}::jsonb) returning id`)[0].id;
const watches = async (person: string, media: string, ago = '1 day') => sql`insert into tracking_events(user_id, media_id, action, occurred_at) values(${person}, ${media}, 'watch', now() - ${ago}::interval)`;

beforeAll(async () => {
  if (!on) return;
  await sql`update users set owner = false where owner`;
  const [boss] = await sql`insert into users(username, role, owner) values(${`${tag}-owner`}, 'admin', true) returning id, username`;
  owner = { id: boss.id, username: boss.username, email: null, role: 'admin', settings: {}, owner: true };
  const [one] = await sql`insert into users(username, password_hash) values(${`${tag}-ann`}, 'x') returning id, username`;
  ann = { id: one.id, username: one.username, email: null, role: 'user', settings: {} };
  [{ id: bob }] = await sql`insert into users(username, password_hash) values(${`${tag}-bob`}, 'x') returning id`;
  await sql`insert into friendships(user_a, user_b, requested_by, state) values(least(${owner.id}::uuid, ${bob}::uuid), greatest(${owner.id}::uuid, ${bob}::uuid), ${bob}, 'accepted')`;
  [{ id: trakt }] = await sql`insert into provider_instances(provider, name, base_url) values('trakt', ${tag}, 'https://fixture.invalid') returning id`;
  [{ id: connection }] = await sql`insert into provider_connections(user_id, instance_id, external_user_id) values(${ann.id}, ${trakt}, '42') returning id`;
  film = (await ingestMetadata({ provider: 'tmdb', externalId: '1992000779', kind: 'movie', title: 'Automation settings fixture' })).id;
  [{ id: track }] = await sql`insert into works(category, kind) values('music', 'track') returning id`;
  fresh();
});
afterAll(async () => {
  if (!on) return;
  await sql`delete from automation_runs where automation_id = any(${made})`;
  await sql`delete from automations`;
  await sql`delete from users where username like ${`${tag}-%`}`;
  await sql`delete from provider_instances where id = ${trakt}`;
  await sql`delete from media where id = ${film}`;
  await sql`delete from works where id = ${track}`;
  fresh();
});

run('someone asking for a higher bitrate starts only the automation for that', async () => {
  const bitrate = await own('bitrate', [step('access'), note()]), profiles = await own('profiles', [step('access', { set: { what: 'managed-profiles' } }), note()]);
  await asks('bitrate', 40, bitrate);
  expect([(await lines(bitrate)).length, (await lines(profiles)).length]).toEqual([1, 0]);
  await asks('homeProfiles', true, profiles);
  expect([(await lines(bitrate)).length, (await lines(profiles)).length]).toEqual([1, 1]);
  await asks('hours', null).catch(() => {});
  expect([(await lines(bitrate)).length, (await lines(profiles)).length]).toEqual([1, 1]);
});

run('someone asking for an invitation starts the automation for that', async () => {
  const id = await own('invitation', [step('access', { set: { what: 'an-invitation' } }), note()]), bitrate = await own('not bitrate', [step('access'), note()]);
  await requestMemberInvite(ann, { note: 'For a friend' });
  await through(id);
  expect((await lines(id)).map(({ line }) => line)).toEqual(['Told the owner']);
  expect((await lines(bitrate)).length).toBe(0);
});

run('raising a bitrate never answers an ask for something else', async () => {
  await sql`delete from access_asks where user_id = ${ann.id}`;
  const id = await own('raises', [step('access', { set: { what: 'managed-profiles' } }), step('bitrate')]);
  await asks('homeProfiles', true, id);
  const [open] = await sql`select settled_at from access_asks where user_id = ${ann.id} and "right" = 'homeProfiles'`;
  expect(open.settled_at).toBeNull();
  // It went for their bitrate itself, which this account has no say over.
  expect((await lines(id)).map(({ line }) => line)).toEqual(['Failed: This needs a Jellyfin account Coast made for them.']);
});

run('a connection that failed starts the automation for connections, and only once', async () => {
  const connections = await own('connections', [step('fails', { set: { what: ['connections'] } }), note()]), both = await own('both', [step('fails', { set: { what: ['syncs', 'connections'] } }), note()]);
  const lost = await failed('trakt.sync', 'connection'), other = await failed('trakt.history', 'retry');
  await round(sql); await round(sql);
  expect((await lines(connections)).length).toBe(1);
  expect((await lines(both)).length).toBe(2);
  await sql`delete from outbox_actions where id = any(${[lost, other]}::uuid[])`;
});

run('the same task failing again and again is said once a day, by its name, however many jobs it took', async () => {
  await sql`delete from outbox_actions where connection_id = ${connection}`;
  const id = await own('again', [step('fails'), note()]), jobs: string[] = [];
  // As pages of changes come in: each its own job, each failing the same way.
  for (let at = 0; at < 12; at++) { jobs.push(await failed('trakt.import', 'retry')); if (at % 4 === 3) await round(sql); }
  const said = await lines(id);
  expect(said.map(({ about }) => about.what)).toEqual([`A task failed: ${tag} · Tracking imports`]);
  // Many of one cause don't keep another from being said.
  jobs.push(await failed('trakt.lists-import', 'retry'));
  await round(sql);
  expect((await lines(id)).length).toBe(2);
  // Still failing the day after, so it is said again.
  await sql`update outbox_actions set created_at = created_at + interval '1 day', updated_at = updated_at + interval '1 day' where id = any(${jobs}::uuid[])`;
  await round(sql, new Date(Date.now() + 24 * 3_600_000));
  expect((await lines(id)).length).toBe(4);
  await sql`delete from outbox_actions where id = any(${jobs}::uuid[])`;
});

run('a note knows which automation said it, and whether it is about the server', async () => {
  const asked = async (steps: unknown[], trigger: string) => {
    const id = await own('says', steps);
    await fire(trigger, { person: ann.id, what: 'x' }, tag, { db: sql, only: id });
    const [{ run }] = await sql<{ run: string }[]>`select id as run from automation_runs where automation_id = ${id}`;
    return { id, note: (await notificationInbox(owner)).items.find(({ subjectId }) => subjectId === run) };
  };
  const fails = await asked([step('fails'), note()], 'fails'), admins = await asked([step('every'), step('note', { set: { who: 'admins' } })], 'every'), mine = await asked([step('every'), note()], 'every');
  expect(fails.note?.automation).toEqual({ id: fails.id, server: true });
  expect(admins.note?.automation).toEqual({ id: admins.id, server: true });
  expect(mine.note?.automation).toEqual({ id: mine.id, server: false });
});

run('a round-up tells each one what their own friends watched, as far as those share it', async () => {
  const id = await own('friends', [step('every', { set: { often: 'week' } }), step('round-up', { set: { who: 'me', of: ['what-friends-watched'] } })]);
  await saveAutomation(owner, id, { on: false }); fresh();
  const told = async (key: string) => { await saveAutomation(owner, id, { on: true }); fresh(); await fire('every', {}, key, { db: sql, only: id }); return (await lines(id)).at(-1)!.line; };
  await watches(ann.id, film); await watches(bob, film, '9 days');
  expect(await told('strangers')).toBe('Nothing new to tell');
  await watches(bob, film); await watches(bob, film, '2 days');
  expect(await told('friend')).toBe('Sent to one person');
  expect((await sql<{ body: string }[]>`select body from notifications where user_id = ${owner.id} and title = 'This week on Coast'`).map(({ body }) => body)).toEqual(['Friends watched 1 title']);
  await sql`update users set settings = jsonb_set(settings, '{social}', '{"audience":"private"}') where id = ${bob}`;
  expect(await told('private')).toBe('Nothing new to tell');
});

run('music is neither a movie nor a show', async () => {
  const id = await own('music', [step('audience'), step('title', { set: { kinds: ['music'] }, ways: { yes: [note()] } })]);
  await fire('audience', { person: ann.id, title: track }, 'track', { db: sql, only: id });
  await fire('audience', { person: ann.id, title: film }, 'film', { db: sql, only: id });
  expect((await lines(id)).map(({ line }) => line)).toEqual(['Told the owner', 'Nothing to do']);
});

run('a set day starts on that day and no other', async () => {
  const id = await own('monday', [step('time', { set: { often: 'monday', at: '09:00' } }), note()]), work = await own('weekday', [step('time', { set: { often: 'weekday', at: '09:00' } }), note()]);
  await saveAutomation(owner, id, { on: true }); fresh();
  // Sunday, Monday and Tuesday.
  for (const day of [3, 4, 5]) await round(sql, new Date(2027, 0, day, 12));
  expect([(await lines(id)).length, (await lines(work)).length]).toEqual([1, 2]);
});

run('a note can go to the owner’s friends or to everyone', async () => {
  const id = await own('to friends', [step('every', { set: { often: 'week' } }), step('note', { set: { who: 'friends', words: `${tag} friends` } })]), all = await own('to everyone', [step('every', { set: { often: 'week' } }), step('note', { set: { who: 'everyone', words: `${tag} all` } })]);
  await fire('every', {}, 'friends', { db: sql, only: id }); await fire('every', {}, 'all', { db: sql, only: all });
  const got = async (words: string) => (await sql<{ id: string }[]>`select user_id as id from notifications where title = ${`${tag} ${words}`}`).map((one) => one.id);
  expect(await got('friends')).toEqual([bob]);
  expect(await got('all')).toEqual(expect.arrayContaining([ann.id, bob]));
});

run('asking for converting or a library starts only the automation for that', async () => {
  const id = await own('converting', [step('access', { set: { what: 'converting' } }), note()]), library = await own('library', [step('access', { set: { what: 'a-library' } }), note()]);
  await asks('convert', true, id);
  expect([(await lines(id)).length, (await lines(library)).length]).toEqual([1, 0]);
});

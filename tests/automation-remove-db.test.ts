// Removing what nobody watched, against a made-up Seerr: an admin says yes to each title whatever the automation is set to, it can be
// kept until the day itself, and anything that speaks for keeping it keeps it.
import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import { getSql } from '../src/lib/server/db';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import { answer, fire, removing, round } from '../src/lib/server/automations/engine.server';
import { automationsView } from '../src/lib/server/automations/view.server';
import { fresh, makeAutomation, saveAutomation } from '../src/lib/server/automations/store.server';
import { ready } from '../src/lib/automations/ready';
import { made as step } from '../src/lib/automations/steps';
import type { SessionUser } from '../src/lib/server/auth';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip;
const sql = on ? getSql() : (undefined as never as ReturnType<typeof getSql>);
const tag = `x${Date.now().toString(36)}`, day = 86_400_000;
let owner: SessionUser, member: SessionUser, ann: string, ben: string, seerr: string, jellyfin: string, connection: string, film: string, show: string, episodes: string[] = [], auto: string;
/** What the made-up Seerr was asked to do, and what it has. */
let calls: string[], has: Record<string, unknown>, away = false;
const made: string[] = [];

const own = async (steps: unknown[], how: string) => {
  const { id } = await makeAutomation(owner, { name: `${tag} ${made.length}`, steps });
  await saveAutomation(owner, id, { on: true, how });
  made.push(id); fresh();
  return id as string;
};
const flow = () => [step('quiet'), step('keep', { ways: { 'let-it-go': [step('remove')], 'no-answer': [step('remove')] } })];
const request = async (media: string, more: Record<string, unknown> = {}) => (await sql`insert into media_requests ${sql({ user_id: ann, media_id: media, instance_id: seerr, external_id: '7', state: 'available', ...more })} returning id`)[0].id as string;
/** Someone asked, let it go, and the run stands before the admins. */
const asked = async (media = film, more = {}, id = auto) => {
  const one = await request(media, more);
  await sql`update media_requests set ready_at = now() - interval '40 days' where id = ${one}`;
  await fire('quiet', { request: one, person: ann, title: media }, one, { only: id });
  const [{ run }] = await sql`select id as run from automation_runs where about->>'request' = ${one}`;
  await answer(member, run, 'let-it-go');
  return { request: one, run: run as string };
};
const at = async (run: string) => (await sql<{ state: string; line: string; until: string | null }[]>`select state, line, about->>'until' as until from automation_runs where id = ${run}`)[0];
const later = (days: number) => round(sql, new Date(Date.now() + days * day));
const notes = async (run: string, kind: string) => Array.from(await sql<{ user: string; title: string; body: string }[]>`select user_id as "user", title, body from notifications where source_key like ${`automation:${run}:%`} and kind = ${kind} order by created_at`);

beforeAll(async () => {
  if (!on) return;
  await sql`update users set owner = false where owner`;
  const [boss] = await sql`insert into users(username, role, owner) values(${`${tag}-owner`}, 'admin', true) returning id, username`;
  owner = { id: boss.id, username: boss.username, email: null, role: 'admin', settings: {}, owner: true };
  [{ id: ann }] = await sql`insert into users(username) values(${`${tag}-ann`}) returning id`;
  [{ id: ben }] = await sql`insert into users(username) values(${`${tag}-ben`}) returning id`;
  member = { id: ann, username: `${tag}-ann`, email: null, role: 'user', settings: {} };
  [{ id: seerr }] = await sql`insert into provider_instances(provider, name, base_url) values('seerr', ${`${tag}s`}, 'https://fixture.invalid') returning id`;
  [{ id: jellyfin }] = await sql`insert into provider_instances(provider, name, base_url) values('jellyfin', ${`${tag}j`}, 'https://fixture2.invalid') returning id`;
  [{ id: connection }] = await sql`insert into provider_connections(user_id, instance_id, external_user_id) values(${ann}, ${jellyfin}, '43') returning id`;
  film = (await ingestMetadata({ provider: 'tmdb', externalId: '1992200778', kind: 'movie', title: 'Dusty movie' })).id;
  show = (await ingestMetadata({ provider: 'tmdb', externalId: '1992200779', kind: 'show', title: 'Dusty show' })).id;
  episodes = await Promise.all([1, 2].map(async (season) => {
    const [{ id }] = await sql`insert into media(kind, title) values('episode', ${`Part ${season}`}) returning id`;
    await sql`insert into episodes(media_id, show_id, season_number, episode_number) values(${id}, ${show}, ${season}, 1)`;
    return id as string;
  }));
  removing.resolve = async () => ({
    details: async (kind: string) => { if (away) throw new TypeError('no route'); return { id: 1, seasons: [], mediaInfo: { id: kind === 'movie' ? 11 : 12, status: 5, requests: [{ id: 7, status: 2, is4k: false, seasons: [] }], seasons: [], ...has } }; },
    removeMovie: async (id: number, is4k: boolean) => { calls.push(`remove ${id} ${is4k}`); has = { status: 1 }; },
    manage: async (id: number, action: string) => { calls.push(`${action} ${id}`); },
  }) as never;
  auto = await own(flow(), 'does');
});
beforeEach(async () => {
  calls = []; has = {}; away = false;
  if (!on) return;
  await sql`delete from automation_runs`;
  await sql`delete from media_requests where media_id in (${film}, ${show})`;
  await sql`delete from tracking_state where media_id = any(${[film, show, ...episodes]})`;
});
afterAll(async () => {
  if (!on) return;
  removing.resolve = undefined;
  await sql`delete from automation_runs`;
  await sql`delete from automations`;
  await sql`delete from users where username like ${`${tag}-%`}`;
  await sql`delete from provider_instances where id in (${seerr}, ${jellyfin})`;
  await sql`delete from media where id = any(${[film, show, ...episodes]})`;
  fresh();
});

test('what comes with Coast only tries it out', () => {
  expect(ready().find(({ id }) => id === 'unwatched')).toMatchObject({ how: 'try' });
});

run('an admin says yes, it can be kept for a week, and only then the files go', async () => {
  const { request: id, run } = await asked();
  expect((await at(run)).state).toBe('asking');
  expect(await notes(run, 'automation-remove')).toMatchObject([{ user: owner.id, title: 'Remove Dusty movie?' }]);
  // Not theirs to say, also not whoever asked for it.
  await expect(answer(member, run, 'accept')).rejects.toThrow('someone else');
  await expect(answer(owner, run, 'let-it-go')).rejects.toThrow('Choose one');
  expect((await automationsView(owner)).asked).toMatchObject([{ id: run, yes: false }]);
  await answer(owner, run, 'accept');
  const [shown] = (await automationsView(owner)).asked;
  expect(shown.yes).toBe(true);
  expect(Math.round((new Date(shown.ends!).getTime() - Date.now()) / day)).toBe(7);
  expect(await notes(run, 'automation-remove')).toHaveLength(0);
  expect(await notes(run, 'automation-goes')).toMatchObject([{ user: owner.id, body: 'You can still keep it.' }]);
  await later(2); await later(6.9);
  expect(calls).toEqual([]);
  await later(7.1);
  expect(calls).toEqual(['remove 11 false', 'cancel 7']);
  expect(await at(run)).toMatchObject({ state: 'done', line: `Removed Dusty movie. ${tag}-owner said yes`, until: null });
  expect((await sql`select state from media_requests where id = ${id}`)[0].state).toBe('cancelled');
  expect(await notes(run, 'automation-goes')).toHaveLength(0);
  expect((await notes(run, 'automation')).filter(({ user }) => user === ann).at(-1)).toMatchObject({ title: 'Dusty movie was removed' });
  await later(9);
  expect(calls).toHaveLength(2);
});

run('without a yes nothing goes, and a yes can be taken back', async () => {
  const silent = await asked();
  await later(13); await later(14.1); await later(40);
  expect((await at(silent.run)).line).toBe('It stays. No admin answered');
  await sql`delete from media_requests where id = ${silent.request}`;
  const no = await asked();
  await answer(owner, no.run, 'decline');
  expect((await at(no.run)).line).toBe(`${tag}-owner kept it`);
  await sql`delete from media_requests where id = ${no.request}`;
  const back = await asked();
  await answer(owner, back.run, 'accept');
  await answer(owner, back.run, 'decline');
  await later(8);
  expect((await at(back.run)).line).toBe(`${tag}-owner kept it`);
  expect(calls).toEqual([]);
});

run('in “Asks first” the yes to the automation is no yes to removing, and “Try out” asks nobody', async () => {
  const asks = await own([step('quiet'), step('admin', { ways: { approve: [step('remove')] } })], 'ask');
  const one = await request(film);
  await sql`update media_requests set ready_at = now() - interval '40 days' where id = ${one}`;
  await fire('quiet', { request: one, person: ann, title: film }, 'ask', { only: asks });
  const [{ run }] = await sql`select id as run from automation_runs where automation_id = ${asks}`;
  await answer(owner, run, 'accept');
  expect(await notes(run, 'automation-remove')).toHaveLength(0);
  await answer(owner, run, 'approve');
  expect(await notes(run, 'automation-remove')).toHaveLength(1);
  await later(8);
  expect(calls).toEqual([]);

  const tries = await own(flow(), 'try');
  await fire('quiet', { request: one, person: ann, title: film }, 'try', { only: tries });
  expect((await sql`select state from automation_runs where automation_id = ${tries}`)[0].state).toBe('would');
  expect(calls).toEqual([]);
});

run('what speaks for keeping it keeps it, up to the last moment', async () => {
  const cases: [string, () => Promise<unknown>][] = [
    ['Somebody watched it', () => sql`insert into tracking_state(user_id, media_id, position_seconds, last_watched_at) values(${ben}, ${film}, 300, now())`],
    ['Somebody else keeps it for later', () => sql`insert into tracking_state(user_id, media_id, watchlist) values(${ben}, ${film}, true)`],
    ['Somebody else asked for it too', () => request(film, { user_id: ben, external_id: '8', state: 'pending' })],
    ['Somebody else asked for it in Seerr', async () => { has = { requests: [{ id: 7, status: 2, is4k: false, seasons: [] }, { id: 9, status: 2, is4k: false, seasons: [] }] }; }],
    ['Seerr has no files of it', async () => { has = { status: 1 }; }],
    ['The request is no longer there', () => sql`update media_requests set state = 'cancelled' where user_id = ${ann}`],
  ];
  for (const [why, happens] of cases) {
    has = {};
    const { run } = await asked();
    await answer(owner, run, 'accept');
    await happens();
    await later(7.1);
    expect((await at(run)).line).toBe(`It stays. ${why}`);
    expect(calls).toEqual([]);
    await sql`delete from media_requests where media_id = ${film}`;
    await sql`delete from tracking_state where media_id = ${film}`;
  }
});

run('a show goes only when all of it was asked for', async () => {
  const some = await asked(show, { seasons: '{1}' });
  has = { seasons: [{ seasonNumber: 1, status: 5 }, { seasonNumber: 2, status: 5 }] };
  await answer(owner, some.run, 'accept');
  await later(7.1);
  expect((await at(some.run)).line).toBe('It stays. There is more of this show than was asked for');
  await sql`delete from media_requests where media_id = ${show}`;

  // Seerr may not know of a season that Jellyfin has.
  const [item] = await sql`insert into provider_items(instance_id, media_id, external_id, kind) values(${jellyfin}, ${episodes[1]}, ${tag}, 'episode') returning id`;
  await sql`insert into availability(user_id, connection_id, provider_item_id, media_id, source_id, state) values(${ann}, ${connection}, ${item.id}, ${episodes[1]}, 'a', 'available')`;
  has = { seasons: [{ seasonNumber: 1, status: 5 }] };
  const hidden = await asked(show, { seasons: '{1}' });
  expect((await at(hidden.run)).line).toBe('It stays. There is more of this show than was asked for');
  await sql`delete from media_requests where media_id = ${show}`;

  const all = await asked(show, { seasons: '{1,2}' });
  has = { seasons: [{ seasonNumber: 1, status: 5 }, { seasonNumber: 2, status: 4 }] };
  await answer(owner, all.run, 'accept');
  await later(7.1);
  expect(calls).toEqual(['remove 12 false', 'cancel 7']);
});

run('a Seerr that is away is tried again for a day, and then nothing was removed', async () => {
  const { run } = await asked();
  await answer(owner, run, 'accept');
  away = true;
  await later(7.1);
  expect((await at(run)).state).toBe('asking');
  await later(7.2);
  await later(8.2);
  expect(await at(run)).toMatchObject({ state: 'failed', line: 'Failed: Seerr did not answer for a day. Nothing was removed.' });
  expect(calls).toEqual([]);
});

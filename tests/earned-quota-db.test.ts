// The quota that moves with what people watch, against a stand-in for Seerr that keeps what it is told and nothing else.
import { afterAll, beforeAll, beforeEach, expect, spyOn, test } from 'bun:test';
import { getSql } from '../src/lib/server/db';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import * as instances from '../src/lib/providers/instances.server';
import { moveQuota } from '../src/lib/providers/seerr/quotas.server';
import { round } from '../src/lib/server/automations/engine.server';
import { fresh, makeAutomation, saveAutomation } from '../src/lib/server/automations/store.server';
import { ownQuota, personQuota, setPersonQuota, setStanding } from '../src/lib/server/automations/view.server';
import { made as step } from '../src/lib/automations/steps';
import { encryptCredential } from '../src/lib/server/security/credentials';
import type { SessionUser } from '../src/lib/server/auth';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip;
const sql = on ? getSql() : (undefined as never as ReturnType<typeof getSql>);
const tag = `q${Date.now().toString(36)}`, day = 86_400_000, start = new Date();
type Account = { id: number; permissions: number; movie: number | null; tv: number | null; email: string };
/** What Seerr gives who has no limit of their own. */
const usual = { movie: 5, tv: 3 };
const accounts: Record<string, Account> = {}, wrote: string[] = [];
let away = false, owner: SessionUser, ann: string, kid: string, seerr: string, jellyfin: string, mock: { mockRestore(): void }, weeks = 0;
const films: string[] = [];

const who = (id: string): SessionUser => ({ id, username: 'x', email: null, role: 'user', settings: {} });
const limits = (name: string) => [accounts[name]!.movie, accounts[name]!.tv];
const asked = async (person: string, watched: number, unwatched: number, days = 40) => {
  await sql`delete from media_requests where user_id = ${person}`;
  await sql`delete from tracking_state where user_id = ${person}`;
  for (const [i, film] of films.slice(0, watched + unwatched).entries()) {
    const [row] = await sql`insert into media_requests(user_id, media_id, instance_id, state) values(${person}, ${film}, ${seerr}, 'available') returning id`;
    await sql`update media_requests set ready_at = now() - make_interval(days => ${days}) where id = ${row.id}`;
    if (i < watched) await sql`insert into tracking_state(user_id, media_id, watched) values(${person}, ${film}, true)`;
  }
};
/** Each a week after the one before, so each is a new week. */
const week = async () => { fresh(); await round(sql, new Date(start.getTime() + ++weeks * 7 * day)); };
const lines = async (id = 'earned') => (await sql<{ line: string; state: string }[]>`select line, state from automation_runs where automation_id = ${id} and title <> 'Daily look' and about->>'person' = ${ann} order by created_at desc`).map((row) => ({ ...row }));
const notes = async () => (await sql<{ title: string; body: string }[]>`select title, body from notifications where user_id = ${ann} order by created_at desc`).map((row) => ({ ...row }));

beforeAll(async () => {
  if (!on) return;
  mock = spyOn(instances, 'instanceTransport').mockImplementation(() => async (path: string, init?: RequestInit) => {
    if (away) throw new TypeError('fetch failed');
    const [, jelly] = /\/user\/jellyfin\/(.+)$/.exec(path) ?? [], [, id, what] = /\/user\/(\d+)\/(quota|settings\/main)$/.exec(path) ?? [];
    const one = jelly ? accounts[jelly.slice(tag.length)] : Object.values(accounts).find((one) => `${one.id}` === id);
    if (!one) throw new Error(`Unexpected call to Seerr: ${path}`);
    if (jelly) return { id: one.id, permissions: one.permissions };
    if (what === 'quota') { const free = !!(one.permissions & 10), of = (kind: 'movie' | 'tv') => { const limit = free ? 0 : one[kind] ?? usual[kind]; return { days: 7, limit, used: 1, remaining: limit ? Math.max(0, limit - 1) : undefined, restricted: false }; }; return { movie: of('movie'), tv: of('tv') }; }
    if (init?.method === 'POST') {
      const body = JSON.parse(`${init.body}`);
      // Seerr takes the whole page: what is left out is lost.
      Object.assign(one, { email: body.email, movie: body.movieQuotaLimit, tv: body.tvQuotaLimit });
      wrote.push(`${one.id}`);
    }
    return { email: one.email, movieQuotaLimit: one.movie, tvQuotaLimit: one.tv, movieQuotaDays: null };
  });
  await sql`update users set owner = false where owner`;
  const [boss] = await sql`insert into users(username, role, owner) values(${`${tag}-owner`}, 'admin', true) returning id, username`;
  owner = { id: boss.id, username: boss.username, email: null, role: 'admin', settings: {}, owner: true };
  [{ id: ann }] = await sql`insert into users(username, password_hash) values(${`${tag}-ann`}, 'x') returning id`;
  [{ id: kid }] = await sql`insert into users(username) values(${`${tag}-kid`}) returning id`;
  await sql`insert into home_profiles(owner_id, member_id) values(${ann}, ${kid})`;
  [{ id: jellyfin }] = await sql`insert into provider_instances(provider, name, base_url) values('jellyfin', ${tag}, 'https://fixture.invalid') returning id`;
  [{ id: seerr }] = await sql`insert into provider_instances(provider, name, base_url, linked_media_instance_id, credentials) values('seerr', ${tag}, 'https://fixture.invalid', ${jellyfin}, ${await encryptCredential(JSON.stringify({ apiKey: 'stand-in' }))}) returning id`;
  for (const [person, name, id] of [[ann, 'ann', '42'], [kid, 'kid', '43']] as const) {
    await sql`insert into provider_connections(user_id, instance_id, external_user_id) values(${person}, ${seerr}, ${id})`;
    await sql`insert into provider_connections(user_id, instance_id, external_user_id) values(${person}, ${jellyfin}, ${tag + name})`;
  }
  for (let i = 0; i < 6; i += 1) films.push((await ingestMetadata({ provider: 'tmdb', externalId: `19920009${i}0`, kind: 'movie', title: `Quota fixture ${i}` })).id);
  // Only the one this is about, so nothing else runs through the weeks.
  for (const id of ['fair', 'watch', 'unwatched', 'share', 'failed', 'queue']) await saveAutomation(owner, id, { on: false });
});
beforeEach(async () => {
  if (!on) return;
  away = false; wrote.length = 0;
  accounts.ann = { id: 42, permissions: 32, movie: null, tv: null, email: 'ann@fixture.invalid' };
  accounts.kid = { id: 43, permissions: 32, movie: null, tv: null, email: 'kid@fixture.invalid' };
  await sql`delete from request_quotas`; await sql`delete from account_standing`; await sql`delete from automation_runs where about->>'person' is not null`; await sql`delete from notifications where user_id = ${ann}`;
});
afterAll(async () => {
  if (!on) return;
  mock.mockRestore();
  await sql`delete from automation_runs`; await sql`delete from automations`;
  await sql`delete from users where username like ${`${tag}-%`}`;
  await sql`delete from provider_instances where id in ${sql([seerr, jellyfin])}`;
  await sql`delete from media where id in ${sql(films)}`;
  fresh();
});

run('it starts by only saying what it would do, and Seerr hears nothing', async () => {
  await asked(ann, 4, 1);
  fresh(); await round(sql, start);
  expect(await lines()).toMatchObject([{ state: 'would', line: `Would have taken ${tag}-ann from 5 movies and 3 seasons to 6 movies and 4 seasons. Watched 4 of 5` }]);
  expect(wrote).toEqual([]); expect(limits('ann')).toEqual([null, null]);
  expect(await sql`select 1 from request_quotas`).toHaveLength(0); expect(await notes()).toHaveLength(0);
  // Turned on in the same week it waits for the next, and what was looked at already doesn't count again.
  await saveAutomation(owner, 'earned', { how: 'does' }); fresh();
  await round(sql, start); await week();
  expect(wrote).toEqual([]);
  expect((await lines())[0]).toMatchObject({ state: 'done', line: 'Nothing new to go by' });
});
run('watching most gives one more, once a week, and says why. Everything else on the account stays', async () => {
  await asked(ann, 4, 1); await week();
  expect(limits('ann')).toEqual([6, 4]); expect(accounts.ann!.email).toBe('ann@fixture.invalid');
  expect(await notes()).toEqual([{ title: 'You get one more request', body: 'You watched 4 of the last 5 you asked for. Now it’s 6 movies and 4 seasons every 7 days.' }]);
  expect(await ownQuota(who(ann))).toMatchObject({ counts: { movie: 6, tv: 4 }, left: { movie: 5, tv: 3 }, moved: { way: 'more', watched: 4, of: 5 } });
  // The same requests never count twice.
  await week(); await week();
  expect(limits('ann')).toEqual([6, 4]);
});
run('leaving most unwatched takes one away. In between, or nothing old enough, changes nothing', async () => {
  await asked(ann, 1, 4); await week();
  expect(limits('ann')).toEqual([4, 2]); expect((await notes())[0]!.title).toBe('You get one request less');
  await asked(ann, 2, 2); await week();
  expect(limits('ann')).toEqual([4, 2]);
  await asked(ann, 0, 3, 5); await week();
  expect(limits('ann')).toEqual([4, 2]);
});
run('it never goes past the floor or the ceiling, and never to 0, which would be no limit', async () => {
  Object.assign(accounts.ann!, { movie: 10, tv: 1 });
  await asked(ann, 5, 0); await week(); expect(limits('ann')).toEqual([10, 2]);
  Object.assign(accounts.ann!, { movie: 2, tv: 1 });
  await asked(ann, 0, 5); await week(); expect(limits('ann')).toEqual([1, 1]);
  await asked(ann, 0, 5); await week(); expect(limits('ann')).toEqual([1, 1]);
  // Someone an admin gave more in Seerr isn't pulled back to the ceiling, and no limit stays no limit.
  Object.assign(accounts.ann!, { movie: 25, tv: 0 });
  await asked(ann, 5, 0); await week(); expect(limits('ann')).toEqual([25, 0]);
  accounts.ann!.permissions = 8; Object.assign(accounts.ann!, { movie: 5, tv: 5 });
  await asked(ann, 5, 0); await week(); expect(limits('ann')).toEqual([5, 5]);
});
run('by hand wins, and can be given back as it was at first', async () => {
  await asked(ann, 5, 0); await week(); expect(limits('ann')).toEqual([6, 4]);
  await setPersonQuota(owner, ann, { to: { movie: 8 } });
  expect(limits('ann')).toEqual([8, 4]); expect(await personQuota(owner, ann)).toMatchObject({ byHand: true, changed: true, moved: null });
  await asked(ann, 0, 5); await week(); expect(limits('ann')).toEqual([8, 4]);
  await setPersonQuota(owner, ann, { to: null });
  // Follows Seerr's own default again, as before.
  expect(limits('ann')).toEqual([null, null]); expect(await personQuota(owner, ann)).toMatchObject({ byHand: false, changed: false });
  await setStanding(owner, ann, { level: 'good' });
  await asked(ann, 0, 5); await week(); expect(limits('ann')).toEqual([null, null]);
  expect((await lines())[0]!.line).toStartWith(`${tag}-ann was set by hand, so nothing changes`);
  expect(setPersonQuota(who(ann), ann, { to: { movie: 100 } })).rejects.toMatchObject({ status: 403 });
});
run('when Seerr is away it waits, and moves it once', async () => {
  await asked(ann, 5, 0); away = true; await week();
  expect((await lines())[0]).toMatchObject({ state: 'waiting', line: 'Waits until Seerr answers' });
  away = false;
  await round(sql, new Date(start.getTime() + weeks * 7 * day + 61 * 60_000));
  expect((await lines())[0]).toMatchObject({ state: 'done' }); expect(limits('ann')).toEqual([6, 4]); expect(await notes()).toHaveLength(1);
  // The same step again, like after a restart in the middle of it.
  const move = { run: 'again', way: 'more' as const, by: 1, to: 10, watched: 5, of: 5 };
  await moveQuota(sql, ann, move); await sql`update request_quotas set moved = moved || '{"done":false}' where user_id = ${ann}`; await moveQuota(sql, ann, move);
  expect(limits('ann')).toEqual([7, 5]);
});
run('a managed profile goes down with its home and comes up with it, but no further than it was', async () => {
  accounts.kid!.movie = 5; accounts.kid!.tv = 2;
  await asked(ann, 0, 5); await week(); expect(limits('ann')).toEqual([4, 2]);
  // What Coast does whenever a managed profile asks for something.
  accounts.kid!.movie = 4;
  await asked(ann, 5, 0); await week(); expect(limits('ann')).toEqual([5, 3]); expect(limits('kid')).toEqual([5, 2]);
  await asked(ann, 5, 0); await week(); expect(limits('ann')).toEqual([6, 4]); expect(limits('kid')).toEqual([5, 2]);
  expect(setPersonQuota(owner, kid, { to: { movie: 9 } })).rejects.toMatchObject({ status: 409 });
});
run('one that never ran waits for its day', async () => {
  const today = start.toLocaleDateString('en-GB', { weekday: 'long' }).toLowerCase(), later = new Date(start.getTime() + 2 * day).toLocaleDateString('en-GB', { weekday: 'long' }).toLowerCase();
  const { id } = await makeAutomation(owner, { name: `${tag} own`, steps: [step('weekly', { set: { day: later } }), step('note', { set: { who: 'whoever-it-is-about', words: 'Hello' } })] });
  await saveAutomation(owner, id, { on: true, how: 'does' }); fresh();
  await round(sql, start); expect(await lines(id)).toHaveLength(0);
  await round(sql, new Date(start.getTime() + 2 * day)); await round(sql, new Date(start.getTime() + 3 * day)); expect(await lines(id)).toHaveLength(1);
  expect(today).not.toBe(later);
});

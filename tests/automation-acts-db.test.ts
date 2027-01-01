// What an automation does through what Coast has elsewhere, and what it can start from there: lists, parties, links, access, settings,
// messages. Each goes through the same round that runs once a minute, and each is done once more without doing it twice.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { getSql } from '../src/lib/server/db';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import { createList } from '../src/lib/core/lists/service.server';
import { setUpNext } from '../src/lib/core/lists/up-next.server';
import { track } from '../src/lib/core/tracking/service.server';
import { getConfig } from '../src/lib/server/config';
import { answer, fire, round } from '../src/lib/server/automations/engine.server';
import { acts, evening } from '../src/lib/server/automations/acts.server';
import { happened, moments } from '../src/lib/server/automations/moments.server';
import { checks } from '../src/lib/server/automations/checks.server';
import { everyAutomation } from '../src/lib/server/automations/names.server';
import { fresh, makeAutomation, saveAutomation } from '../src/lib/server/automations/store.server';
import { automationsView } from '../src/lib/server/automations/view.server';
import { changeConfig } from '../src/lib/application/configuration.server';
import { blocks } from '../src/lib/automations/blocks';
import { hooked } from '../src/lib/automations/hooked';
import { made as step } from '../src/lib/automations/steps';
import { roundOn, saveRound } from '../src/lib/server/automations/rounds.server';
import type { SessionUser } from '../src/lib/server/auth';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip;
const sql = on ? getSql() : (undefined as never as ReturnType<typeof getSql>);
const tag = `a${Date.now().toString(36)}`;
let owner: SessionUser, helper: SessionUser, ann: string, film: string, second: string, show: string, list: string, group: string, trakt: string, connection: string;
const made: string[] = [];
const own = async (name: string, steps: unknown[], how = 'does') => {
  for (const before of made) await saveAutomation(owner, before, { on: false });
  const { id } = await makeAutomation(owner, { name: `${tag} ${name}`, steps });
  await saveAutomation(owner, id, { on: true, how });
  made.push(id); fresh();
  return id as string;
};
const note = () => step('note', { set: { who: 'me' } });
const linesOf = async (id: string) => (await sql<{ line: string }[]>`select line from automation_runs where automation_id = ${id} order by created_at, id`).map(({ line }) => line);
const said = async (id: string) => (await sql<{ title: string }[]>`select n.title from notifications n join automation_runs r on n.source_key like 'automation:' || r.id || ':%' where r.automation_id = ${id} order by n.created_at`).map(({ title }) => title);
/** Runs one action, twice, and says what came of both. */
const does = async (block: string, set: Record<string, unknown> = {}, about: Record<string, string> = {}) => {
  const id = await own(block, [step('watched'), step(block, { set: set as never })]);
  for (const key of ['one', 'two']) await fire('watched', about, `${key}:${block}`, { db: sql, only: id });
  return linesOf(id);
};
const onList = async () => (await sql<{ id: string }[]>`select media_id as id from list_items where list_id = ${list} order by position`).map(({ id }) => id);

beforeAll(async () => {
  if (!on) return;
  await sql`update users set owner = false where owner`;
  const [boss] = await sql`insert into users(username, role, owner, created_at) values(${`${tag}-owner`}, 'admin', true, now() - interval '9 days') returning id, username`;
  owner = { id: boss.id, username: boss.username, email: null, role: 'admin', settings: {}, owner: true };
  const [other] = await sql`insert into users(username, role, created_at) values(${`${tag}-helper`}, 'admin', now() - interval '9 days') returning id, username`;
  helper = { id: other.id, username: other.username, email: null, role: 'admin', settings: {}, owner: false };
  [{ id: ann }] = await sql`insert into users(username, password_hash, created_at) values(${`${tag}-ann`}, 'x', now() - interval '9 days') returning id`;
  await sql`insert into friendships(user_a, user_b, requested_by, state) select least(${owner.id}::uuid, ${ann}::uuid), greatest(${owner.id}::uuid, ${ann}::uuid), ${ann}, 'accepted'`;
  film = (await ingestMetadata({ provider: 'tmdb', externalId: '1992200778', kind: 'movie', title: 'Acts movie', runtimeMinutes: 140 })).id;
  second = (await ingestMetadata({ provider: 'tmdb', externalId: '1992200779', kind: 'movie', title: 'Acts short', runtimeMinutes: 20 })).id;
  show = (await ingestMetadata({ provider: 'tmdb', externalId: '1992200780', kind: 'show', title: 'Acts show' })).id;
  await createList(owner.id, { name: `${tag} rainy days` });
  [{ id: list }] = await sql`select id from lists where user_id = ${owner.id}`;
  [{ id: group }] = await sql`insert into invite_presets(name, defaults) values(${`${tag} family`}, '{}'::jsonb) returning id`;
  [{ id: trakt }] = await sql`insert into provider_instances(provider, name, base_url, created_at) values('trakt', ${`${tag}t`}, 'https://fixture3.invalid', now() - interval '9 days') returning id`;
  [{ id: connection }] = await sql`insert into provider_connections(user_id, instance_id, external_user_id, created_at) values(${owner.id}, ${trakt}, '44', now() - interval '9 days') returning id`;
  fresh();
});
afterAll(async () => {
  if (!on) return;
  await sql`delete from automation_runs where automation_id = any(${made})`;
  await sql`delete from automations`;
  await sql`delete from server_webhooks where name like ${`${tag}%`}`;
  await sql`delete from users where username like ${`${tag}-%`}`;
  await sql`delete from invite_presets where id = ${group}`;
  await sql`delete from provider_instances where id = ${trakt}`;
  await sql`delete from media where id = any(${[film, second, show]})`;
  await sql`delete from system_settings where key in ('coast', 'automation-rounds')`;
  fresh();
});

test('everything Coast says it can do has something that does it', () => {
  const left = blocks.filter(({ id, as, old }) => as === 'Then' && !old && !hooked.has(id)).map(({ id }) => id);
  // These wait for Taylor's word, or have nothing behind them yet.
  expect(left.toSorted()).toEqual(['remove', 'season']);
  for (const id of Object.keys(acts)) expect(hooked.has(id)).toBe(true);
});

run('a title goes on a list and off it again, also when it was there', async () => {
  expect(await does('list', { which: list }, { title: film, person: owner.id })).toEqual([`Acts movie is on ${tag} rainy days`, `Acts movie is on ${tag} rainy days`]);
  await does('list', { which: list }, { title: second });
  expect(await onList()).toEqual([film, second]);
  const look = (which: string, title = film) => checks['on-list']({ db: sql, now: new Date(), about: { title }, person: owner.id, owner: owner.id }, { which });
  expect([await look(list), await look(list, show), await look('up-next')]).toEqual([true, false, false]);
  expect(await does('sort', { which: list, by: 'shortest-first' })).toEqual([`Sorted ${tag} rainy days`, `${tag} rainy days is in order`]);
  expect(await onList()).toEqual([second, film]);
  await does('unlist', { which: list }, { title: film });
  expect(await onList()).toEqual([second]);
  await does('list', { which: 'up-next' }, { title: film, person: ann });
  await does('list', { which: 'later' }, { title: show, person: ann });
  expect((await sql<{ id: string }[]>`select media_id as id from up_next where user_id = ${ann}`).map(({ id }) => id)).toEqual([film]);
  expect(await sql`select 1 from tracking_state where user_id = ${ann} and media_id = ${show} and watchlist`).toHaveLength(1);
  expect(await does('list', { which: 'none' }, { title: film }).catch(() => 'refused')).toBe('refused');
  expect(await does('new-list', { words: `${tag} new` }, { title: film })).toEqual([`Made ${tag} new`, `${tag} new is there already`]);
  expect(await does('rewatch', {}, { title: film, person: ann })).toEqual(['A rewatch of Acts movie began', 'A rewatch of Acts movie began']);
});

run('joining and leaving a list start once, and what was there already starts nothing', async () => {
  const joins = await own('listed', [step('listed', { set: { which: list } }), note()]);
  await round();
  await sql`insert into list_items(list_id, media_id, position) values(${list}, ${show}, 9)`;
  await round(); await round();
  expect(await said(joins)).toEqual(['Acts show is on your list']);
  const leaves = await own('unlisted', [step('unlisted', { set: { which: 'up-next' } }), note()]);
  await setUpNext(owner.id, { mediaId: film, queued: true });
  await round();
  await setUpNext(owner.id, { mediaId: film, queued: false });
  await round(); await round();
  expect(await said(leaves)).toEqual(['Acts movie left your list']);
  const watched = await own('watched list', [step('listed', { set: { which: 'watched' } }), note()]);
  await track(ann, { mediaId: second, action: 'watch' });
  await track(owner.id, { mediaId: second, action: 'watch' });
  await round(); await round();
  expect(await said(watched)).toEqual(['Acts short is on your list']);
});

run('parties, links, access that ran out, achievements, new seasons and disagreements are noticed once', async () => {
  const party = await own('party', [step('party'), note()]);
  const [room] = await sql`insert into synced_rooms(host_id, media_id, media_type, duration_seconds) values(${ann}, ${film}, 'video', 100) returning id`;
  await round(); await round();
  await sql`update synced_rooms set ended_at = now() where id = ${room.id}`;
  await round(); await round();
  expect(await said(party)).toEqual([`${tag}-ann started a party with Acts movie`, `${tag}-ann’s party with Acts movie ended`]);
  // One that waited for hours begins once there is something to play.
  const [waits] = await sql`insert into synced_rooms(host_id, media_type, duration_seconds, created_at) values(${ann}, 'video', 0, now() - interval '5 hours') returning id`;
  await round();
  await sql`update synced_rooms set media_id = ${second}, duration_seconds = 100 where id = ${waits.id}`;
  await round(); await round();
  expect((await said(party)).slice(2)).toEqual([`${tag}-ann started a party with Acts short`]);
  await sql`update synced_rooms set ended_at = now() - interval '1 hour' where id = ${waits.id}`;

  const lapsed = await own('lapsed', [step('lapsed'), note()]);
  await sql`insert into account_audit(subject_id, event) values(${ann}, 'account.exception-ended')`;
  await round(); await round();
  expect(await said(lapsed)).toEqual([`${tag}-ann’s extra access ran out`]);

  const [{ id: account }] = await sql`insert into sync_accounts(user_id, provider, server_identity, external_user_id) values(${ann}, 'steam', ${tag}, '1') returning id`;
  const [{ id: game }] = await sql`insert into games(title) values('Acts game') returning id`;
  const won = await own('won', [step('won'), note()]);
  const [{ id: old }] = await sql`insert into game_achievements(game_id, provider, app_id, external_id, name) values(${game}, 'steam', '1', 'a', 'Long ago') returning id`;
  const [{ id: now }] = await sql`insert into game_achievements(game_id, provider, app_id, external_id, name) values(${game}, 'steam', '1', 'b', 'Just now') returning id`;
  await sql`insert into game_achievement_progress(account_id, achievement_id, unlocked, unlocked_at) values(${account}, ${old}, true, now() - interval '1 year'), (${account}, ${now}, true, now())`;
  await round(); await round();
  // Someone without games gets no note about one, so this looks at what it started with.
  expect((await sql<{ what: string }[]>`select about->>'what' as what from automation_runs where automation_id = ${won}`).map(({ what }) => what)).toEqual([`${tag}-ann won “Just now” in Acts game`]);
  await sql`delete from games where id = ${game}`;

  await sql`update media set created_at = now() - interval '9 days' where id = ${show}`;
  await sql`update works set created_at = now() - interval '9 days' where id = ${show}`;
  await sql`insert into request_follows(user_id, media_id, instance_id) values(${ann}, ${show}, ${trakt})`;
  const more = await own('new season', [step('new-season'), note()]);
  const [{ id: season }] = await sql`insert into media(kind, title) values('season', 'Season 2') returning id`;
  await sql`insert into seasons(media_id, show_id, season_number) values(${season}, ${show}, 2)`;
  await round(); await round();
  expect(await said(more)).toEqual(['Acts show gets season 2']);

  const apart = await own('disagrees', [step('disagrees'), note()]);
  await round();
  await sql`insert into sync_values(connection_id, media_id, category, remote, conflict) values(${connection}, ${film}, 'history', '{}'::jsonb, true)`;
  await round(); await round();
  expect(await said(apart)).toEqual(['Coast and Trakt disagree about something']);
});

run('a planned party says what changed, as it is chosen', async () => {
  const moved = await own('planned', [step('planned', { set: { what: ['it-moves'] } }), note()]), plan = crypto.randomUUID();
  const told = (what: string, title: string) => sql`insert into notifications(user_id, kind, title, source_key, data) values(${owner.id}, 'planning', ${title}, ${`plan:${plan}:${what}`}, ${{ actorId: ann, workId: film }}::jsonb)`;
  await told(`${ann}:yes`, 'Ann is coming'); await told('at:2031-01-01T20:00:00.000Z', 'Ann moved the party');
  await round(); await round();
  expect(await said(moved)).toEqual(['Ann moved the party']);
});

run('keep, pause or drop: an answer leads on, and no answer changes nothing', async () => {
  const id = await own('pick', [step('watched'), step('pick', { ways: { drop: [step('mark', { set: { as: 'dropped' } })] } as never })]);
  await fire('watched', { title: show, person: ann }, 'pick', { db: sql, only: id });
  const [asked] = await sql`select id, state from automation_runs where automation_id = ${id}`;
  expect(asked.state).toBe('asking');
  expect((await sql<{ title: string }[]>`select title from notifications where user_id = ${ann} and kind = 'automation-pick'`).map(({ title }) => title)).toEqual(['Keep, pause or drop Acts show?']);
  await expect(answer(helper, asked.id, 'drop')).rejects.toThrow('someone else');
  await answer({ ...owner, id: ann, role: 'user', owner: false }, asked.id, 'drop');
  expect((await sql`select state from automation_runs where id = ${asked.id}`)[0].state).toBe('done');
  expect((await sql`select dropped from tracking_state where user_id = ${ann} and media_id = ${show}`)[0].dropped).toBe(true);
  await fire('watched', { title: film, person: ann }, 'pick2', { db: sql, only: id });
  await sql`update automation_runs set wake_at = now() - interval '1 second', about = jsonb_set(about, array['since', at_step], to_jsonb(${new Date(Date.now() - 40 * 86_400_000).toISOString()}::text)) where automation_id = ${id} and state = 'asking'`;
  await round();
  expect(await linesOf(id)).toContain('Nobody answered');
});

run('friends are asked who is in, each for themselves, and a party goes to those who are', async () => {
  const people: string[] = [];
  for (const name of ['ben', 'cleo']) {
    const [{ id }] = await sql`insert into users(username, password_hash, created_at) values(${`${tag}-${name}`}, 'x', now() - interval '9 days') returning id`;
    await sql`insert into friendships(user_a, user_b, requested_by, state) select least(${owner.id}::uuid, ${id}::uuid), greatest(${owner.id}::uuid, ${id}::uuid), ${id}, 'accepted'`;
    people.push(id);
  }
  const [ben, cleo] = people as [string, string], as = (id: string) => ({ ...owner, id, role: 'user' as const, owner: false });
  await changeConfig(owner, () => ({ experimentalParties: true }));
  const asking = (least: string, act = 'plan') => [step('watched'), step('who-is-in', { set: { least }, ways: { 'enough-are-in': [step(act)], 'too-few': [note()] } as never })];
  const start = async (id: string, key: string) => { await fire('watched', { title: film, person: ann }, key, { db: sql, only: id }); return (await sql`select id, state, line from automation_runs where automation_id = ${id} order by created_at desc limit 1`)[0]!; };
  const notes = async (kind: string, run: string) => (await sql<{ id: string }[]>`select user_id as id from notifications where kind = ${kind} and source_key like ${`automation:${run}:%`}`).map(({ id }) => id).toSorted();

  const id = await own('who', asking('2')), asked = await start(id, 'who');
  expect(asked.state).toBe('asking');
  expect(await notes('automation-in', asked.id)).toEqual([ann, ben, cleo].toSorted());
  expect((await sql`select distinct title, body, data->>'actorId' as actor from notifications where kind = 'automation-in'`)).toEqual([{ title: 'Who’s in for Acts movie?', body: `${tag}-owner asks`, actor: owner.id }] as never);
  await expect(answer(helper, asked.id, 'in')).rejects.toThrow('someone else');
  await expect(answer(as(ann), asked.id, 'enough-are-in')).rejects.toThrow('Choose one');
  await answer(as(ann), asked.id, 'out');
  expect(await notes('automation-in', asked.id)).toEqual([ben, cleo].toSorted());
  // Both at the same moment: neither answer is lost, and it goes on once.
  await Promise.all([answer(as(ben), asked.id, 'in'), answer(as(cleo), asked.id, 'in')]);
  expect(await linesOf(id)).toEqual(['Asked 2 friends to Acts movie']);
  expect(await notes('automation-in', asked.id)).toEqual([]);
  const plans = await sql`select p.id, p.starts_at as at, array(select user_id::text from media_plan_guests where plan_id = p.id) as who from media_plans p where user_id = ${owner.id}`;
  expect(plans).toHaveLength(1);
  expect(plans[0]!.who.toSorted()).toEqual([ben, cleo].toSorted());
  expect([plans[0]!.at.getDay(), plans[0]!.at.getHours()]).toEqual([5, 20]);
  await expect(answer(as(ann), asked.id, 'in')).rejects.toThrow('answered already');
  expect(await does('plan', {}, { title: film })).toEqual(Array(2).fill('Acts movie is planned already'));

  // Too many said no, nobody answered in time, or there are too few to begin with.
  const no = await start(await own('no', asking('3')), 'no');
  await answer(as(ben), no.id, 'out');
  expect((await sql`select ways from automation_runs where id = ${no.id}`)[0]!.ways[0]).toEndWith('/too-few');
  // Whoever didn't say yes isn't asked along after all.
  const none = await own('none', [step('watched'), step('who-is-in', { set: { least: '3' }, ways: { 'enough-are-in': [note()], 'too-few': [step('plan')] } as never })]);
  await answer(as(ben), (await start(none, 'none')).id, 'out');
  expect(await linesOf(none)).toEqual(['Nobody said they are in']);
  const late = await start(await own('late', asking('2')), 'late');
  await answer(as(ben), late.id, 'in');
  await sql`update automation_runs set wake_at = now() - interval '1 second', about = jsonb_set(about, array['since', at_step], to_jsonb(${new Date(Date.now() - 9 * 86_400_000).toISOString()}::text)) where id = ${late.id}`;
  await round();
  expect((await sql`select ways from automation_runs where id = ${late.id}`)[0]!.ways[0]).toEndWith('/too-few');
  expect((await start(await own('few', asking('4')), 'few')).line).toContain('Only 3 friends can be asked');

  // Right now, and only once.
  expect(await does('open-party', {}, { title: second })).toEqual(['Asked 3 friends along, for right now', 'A party for Acts short is on already']);
  expect(await sql`select 1 from outbox_actions where user_id = ${owner.id} and kind = 'planning.reminder' and state = 'pending' and next_attempt_at <= now() + interval '5 seconds'`).toHaveLength(1);
  expect(await does('plan', { who: 'home' }, { title: second })).toEqual(Array(2).fill('Nobody can be asked to a party'));
  expect(await does('plan')).toEqual(Array(2).fill('No movie that can be played here is on anyone’s list'));
  // It goes out in the owner's name.
  await expect(makeAutomation(helper, { name: 'x', steps: [step('watched'), step('open-party')] })).rejects.toThrow('only the owner');
  await sql`delete from users where id = any(${people})`;
});
test('an evening is the next one that leaves time to answer', () => {
  const friday = new Date(2027, 0, 1, 19, 30);
  expect(evening('friday', '20:00', friday)).toEqual(new Date(2027, 0, 8, 20));
  expect(evening('friday', '21:00', friday)).toEqual(new Date(2027, 0, 1, 21));
  expect(evening('any-day', '20:00', friday)).toEqual(new Date(2027, 0, 2, 20));
});
run('an invite names a group, ends, is for so many, and only one is open at a time', async () => {
  await sql`update invite_presets set defaults = ${{ account: 'coast', folders: [], access: {} }}::jsonb where id = ${group}`;
  expect(await does('invite', { days: '5', most: '3' })).toEqual(Array(2).fill('Left out: nothing is chosen for “Make an invite”'));
  const lines = await does('invite', { to: group, days: '5', most: '3' });
  expect(lines).toEqual([`Made an invite to ${tag} family`, `An invite to ${tag} family is still open`]);
  const made = await sql`select id, max_uses as most, preset_id as preset, round(extract(epoch from expires_at - now()) / 86400)::int as days from registration_invites where created_by = ${owner.id}`;
  expect(made).toEqual([{ id: made[0]!.id, most: 3, preset: group, days: 5 }] as never);
  const told = await sql<{ id: string; body: string; leads: string }[]>`select user_id as id, body, data->>'destination' as leads from notifications where title = ${`An invite to ${tag} family is ready`}`;
  expect(told.find(({ id }) => id === owner.id)).toMatchObject({ body: 'For 3 people, good for 5 days. Open it to make its link.', leads: `/backstage/people/invites/${made[0]!.id}` });
  await expect(makeAutomation(owner, { name: 'x', steps: [step('watched'), step('invite', { set: { to: group, days: '31' } })] })).rejects.toThrow();
  await expect(makeAutomation(owner, { name: 'x', steps: [step('watched'), step('invite', { set: { to: group, most: '51' } })] })).rejects.toThrow();
  // Admins who only see People can't.
  const before = (await getConfig()).adminAreas;
  await changeConfig(owner, () => ({ adminAreas: { ...before, automations: 'change', people: 'view' } }));
  await expect(makeAutomation(helper, { name: 'x', steps: [step('watched'), step('invite', { set: { to: group } })] })).rejects.toThrow('more access');
  await changeConfig(owner, () => ({ adminAreas: before }));
});

run('settings, limits and other automations are turned, and a locked one only by a locked one', async () => {
  expect(await does('cap', { to: '40' })).toEqual(['No stream gets more than 40 Mbps', 'No stream gets more than 40 Mbps']);
  await does('setting', { which: 'new-accounts', to: 'on' });
  expect(await getConfig()).toMatchObject({ maxBitrateMbps: 40, registrationMode: 'open' });
  await does('setting', { which: 'new-accounts', to: 'off' });
  expect((await everyAutomation()).some(({ id }) => id === 'tidy')).toBe(true);
  expect(await does('other', { which: 'reports', to: 'off' })).toEqual(['Turned Reported problems off', 'Reported problems is off already']);
  expect([await roundOn('reports'), await roundOn('follows')]).toEqual([false, true]);
  await saveRound('reports', true);
  expect(await does('other', { which: 'library', to: 'off' })).toEqual(Array(2).fill('Failed: Only a locked automation can turn Library on or off, because that one is locked.'));
});

run('an account is moved, given something for a while and suspended only after someone was asked', async () => {
  expect(await does('move', { to: group }, { person: ann })).toEqual([`${tag}-ann is in ${tag} family`, `${tag}-ann is in ${tag} family already`]);
  expect(await does('access-to', { do: 'take-away', what: ['parties'], days: '3' }, { person: ann })).toEqual(Array(2).fill(`Took from ${tag}-ann 1 right for 3 days`));
  expect([...await sql`select "right", value from access_exceptions where user_id = ${ann}`]).toEqual([{ right: 'parties', value: false }]);
  await expect(own('suspend', [step('person'), step('suspend')])).rejects.toThrow('doesn’t fit where it stands');
  expect(await does('recommend', { who: ann }, { title: film })).toEqual(['Recommended Acts movie', 'They got this one from you already']);
});

run('a webhook gets it once and never hears of a person, and what fails there is noticed', async () => {
  await sql`insert into server_webhooks(name, format, address, host, kinds) values(${`${tag} hook`}, 'ntfy', 'x', 'fixture.invalid', '{}'::jsonb)`;
  expect(await does('hook', { to: 'ntfy', words: '' }, { title: film, person: ann, what: `${tag}-ann did it` })).toEqual(['Sent to 1 webhook', 'Sent to 1 webhook']);
  const sends = await sql`select news from server_webhook_sends s join server_webhooks h on h.id = s.webhook_id where h.name = ${`${tag} hook`}`;
  expect(sends).toHaveLength(2);
  expect(sends[0].news).toMatchObject({ kind: 'automation', lines: ['Acts movie'] });
  expect(JSON.stringify(sends)).not.toContain(`${tag}-ann`);
  const fails = await own('fails', [step('fails', { set: { what: ['emails', 'webhooks'] } }), note()]);
  await sql`update server_webhook_sends set state = 'dropped'`; await sql`update server_webhooks set wrong = 'No' where name = ${`${tag} hook`}`;
  await sql`insert into email_sends(user_id, kind, about, state, attempts) values(${ann}, 'tips', '{"is":"tips","ids":[]}'::jsonb, 'dropped', 0)`;
  await round(); await round();
  expect(await said(fails)).toEqual([`A webhook failed: ${tag} hook`]);
  await sql`update email_sends set attempts = 5 where user_id = ${ann}`;
  await round(); await round();
  expect(await said(fails)).toEqual([`A webhook failed: ${tag} hook`, 'An email couldn’t be sent']);
});

run('an admin chooses only from what they may see, and reaches no further than by hand', async () => {
  const start = step('time', { set: { often: 'day', at: '00:00' } }), view = await automationsView(owner), theirs = await automationsView(helper);
  expect(view.names.lists.map(({ label }) => label)).toContain(`${tag} rainy days`);
  expect(view.names.friends).toEqual([{ value: ann, label: `${tag}-ann` }]);
  expect(theirs.names.friends.filter(({ label }) => label !== 'A friend')).toEqual([]);
  expect(theirs.names.lists.find(({ value }) => value === list)?.label).toBe('Someone else’s list');
  await expect(makeAutomation(helper, { steps: [start, step('sort', { set: { which: list } })] })).rejects.toThrow('isn’t there any more');
  await expect(makeAutomation(owner, { steps: [start, step('sort', { set: { which: crypto.randomUUID() } })] })).rejects.toThrow('isn’t there any more');
  const { id } = await makeAutomation(owner, { name: `${tag} shared`, steps: [start, step('sort', { set: { which: list } })] });
  made.push(id);
  // What the owner chose stays when someone else changes the rest.
  await saveAutomation(helper, id, { steps: [{ ...start, set: { often: 'monday', at: '00:00' } }, step('sort', { set: { which: list } })] });
  const before = (await getConfig()).adminAreas;
  await changeConfig(owner, () => ({ adminAreas: { ...before, server: 'view' } }));
  await expect(saveAutomation(helper, id, { steps: [start, step('cap')] })).rejects.toThrow('more access than you have');
  const cap = step('cap');
  await saveAutomation(owner, id, { steps: [start, cap] });
  await saveAutomation(helper, id, { steps: [{ ...start, set: { often: 'day', at: '01:00' } }, cap] });
  await changeConfig(owner, () => ({ adminAreas: before }));
});

run('what can start one is only looked up, and nothing happened yet on a quiet server', async () => {
  for (const [id, look] of Object.entries(moments)) {
    const block = blocks.find((one) => one.id === id)!, set = step(id).set;
    expect(hooked.has(id)).toBe(true);
    for (const which of block.of === 'lists' ? ['up-next', 'later', 'watched', list] : ['']) expect(Array.isArray(await look(sql, new Date(), which ? { ...set, which } : set, { id: owner.id, automation: `${tag}-${id}` }))).toBe(true);
  }
  for (const words of Object.values(happened)) expect(words(false, 'Ann', 'It')).not.toBe('');
  expect(await checks.storage({ db: sql, now: new Date(), about: {}, person: ann, owner: owner.id }, { free: '99' }).catch(() => 'no folder')).toBeDefined();
});

run('something that was solved is said, and a friend who is nearly as far', async () => {
  const works = await own('works', [step('works'), note()]);
  const [trouble] = await sql`insert into notifications(user_id, kind, title, source_key, data) values(${owner.id}, 'external-action', 'Jellyfin · Watch history needs review', ${`admin-attention:${tag}`}, '{}'::jsonb) returning id`;
  await round(); await round();
  expect(await said(works)).toEqual([]);
  await sql`delete from notifications where id = ${trouble.id}`;
  await round(); await round();
  expect(await said(works)).toEqual(['Jellyfin works again']);
  // One that failed once more, or that is open so long that nobody is told any longer, doesn't work again.
  const failed = (ago: number) => sql`insert into system_settings(key, value) values('backup-job', ${{ state: 'failed', attemptedAt: new Date(Date.now() - ago * 3_600_000).toISOString() }}::jsonb) on conflict (key) do update set value = excluded.value`;
  for (const ago of [30, 6, 14 * 24]) { await failed(ago); await round(); }
  expect(await said(works)).toEqual(['Jellyfin works again']);
  await failed(5); await round();
  await sql`delete from system_settings where key = 'backup-job'`; await round();
  expect(await said(works)).toHaveLength(2);
  const near = await own('nearly', [step('nearly'), note()]);
  await sql`insert into notifications(user_id, kind, title, source_key, data) values(${owner.id}, 'friend-near', 'Near', ${`near:${tag}`}, ${{ actorId: ann, subjectId: show }}::jsonb)`;
  await round(); await round();
  expect(await said(near)).toEqual([`${tag}-ann is nearly as far in Acts show`]);
});

run('a request that can’t be made says why, and nothing is sent', async () => {
  expect(await does('ask-for', {}, { title: film, person: ann })).toEqual(Array(2).fill('Acts movie is there already, or can’t be requested'));
  expect(await does('follow', {}, { title: film, person: ann })).toEqual(Array(2).fill('Only shows can be followed'));
  const [{ id }] = await sql`insert into media_requests(user_id, media_id, instance_id, state) values(${ann}, ${film}, ${trakt}, 'pending') returning id`;
  const change = await own('change', [step('ready'), step('change')]);
  await fire('ready', { request: id, title: film, person: ann }, 'x', { db: sql, only: change });
  expect(await linesOf(change)).toEqual(['Only a show has seasons to choose']);
  expect(await does('email', { who: 'me', words: 'Hello' })).toEqual(Array(2).fill('Failed: Coast has no mail server yet.'));
  const [{ id: world }] = await sql`insert into universes(id, name) values(${tag}, 'Acts world') returning id`.catch(() => [{ id: '' }]);
  if (world) { expect(await does('world', { which: world, to: 'hidden' })).toEqual(Array(2).fill('Acts world is hidden')); await sql`delete from universes where id = ${world}`; }
});

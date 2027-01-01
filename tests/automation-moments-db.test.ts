// What automations can start from beside requests and the clock, the checks that look something up, the waits for someone, and the
// question with words of its own. Each against rows a real database holds, through the same round that runs once a minute.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { getSql } from '../src/lib/server/db';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import { track } from '../src/lib/core/tracking/service.server';
import { answer, fire, round } from '../src/lib/server/automations/engine.server';
import { checks } from '../src/lib/server/automations/checks.server';
import { fresh, makeAutomation, saveAutomation } from '../src/lib/server/automations/store.server';
import { made as step } from '../src/lib/automations/steps';
import type { SessionUser } from '../src/lib/server/auth';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip;
const sql = on ? getSql() : (undefined as never as ReturnType<typeof getSql>);
const tag = `m${Date.now().toString(36)}`, day = 86_400_000;
let owner: SessionUser, ann: string, seerr: string, jellyfin: string, film: string, show: string, episodes: string[] = [], connection: string, item: string;
const made: string[] = [];

const own = async (name: string, steps: unknown[], how = 'does') => {
  for (const before of made) await saveAutomation(owner, before, { on: false });
  const { id } = await makeAutomation(owner, { name: `${tag} ${name}`, steps });
  await saveAutomation(owner, id, { on: true, how });
  made.push(id);
  fresh();
  return id as string;
};
const note = (set = {}) => step('note', { set: { who: 'me', ...set } });
const runsOf = (id: string) => sql<{ id: string; state: string; line: string; about: Record<string, string> }[]>`select id, state, line, about from automation_runs where automation_id = ${id} order by created_at, id`;
const said = async (id: string) => (await sql<{ title: string }[]>`select n.title from notifications n join automation_runs r on n.source_key like 'automation:' || r.id || ':%' where r.automation_id = ${id} order by n.created_at`).map(({ title }) => title);
const asks = (about = {}, person = ann) => ({ db: sql, now: new Date(), about, person, owner: owner.id });
const request = async (state: string, more: Record<string, unknown> = {}) => (await sql`insert into media_requests ${sql({ user_id: ann, media_id: film, instance_id: seerr, state, ...more })} returning id`)[0].id as string;
const plays = async (person: string, more: Record<string, unknown> = {}) => (await sql`insert into playback_sessions ${sql({ user_id: person, media_id: film, connection_id: connection, provider_item_id: item, source_id: 'a', delivery: 'direct', stream_path: '/x', state: 'active', expires_at: new Date(Date.now() + day), played_seconds: 60, ...more })} returning id`)[0].id as string;

beforeAll(async () => {
  if (!on) return;
  await sql`update users set owner = false where owner`;
  const [boss] = await sql`insert into users(username, role, owner, created_at) values(${`${tag}-owner`}, 'admin', true, now() - interval '9 days') returning id, username`;
  owner = { id: boss.id, username: boss.username, email: null, role: 'admin', settings: {}, owner: true };
  [{ id: ann }] = await sql`insert into users(username, password_hash, created_at) values(${`${tag}-ann`}, 'x', now() - interval '9 days') returning id`;
  [{ id: seerr }] = await sql`insert into provider_instances(provider, name, base_url, created_at) values('seerr', ${`${tag}s`}, 'https://fixture.invalid', now() - interval '9 days') returning id`;
  [{ id: jellyfin }] = await sql`insert into provider_instances(provider, name, base_url, created_at) values('jellyfin', ${`${tag}j`}, 'https://fixture2.invalid', now() - interval '9 days') returning id`;
  await sql`insert into provider_connections(user_id, instance_id, external_user_id, created_at) values(${ann}, ${seerr}, '42', now() - interval '9 days')`;
  [{ id: connection }] = await sql`insert into provider_connections(user_id, instance_id, external_user_id, created_at) values(${owner.id}, ${jellyfin}, '43', now() - interval '9 days') returning id`;
  film = (await ingestMetadata({ provider: 'tmdb', externalId: '1992100778', kind: 'movie', title: 'Moments movie', releaseDate: '1999-01-01', genres: ['Science Fiction', 'Drama'] })).id;
  [{ id: item }] = await sql`insert into provider_items(instance_id, media_id, external_id, kind) values(${jellyfin}, ${film}, ${tag}, 'movie') returning id`;
  show = (await ingestMetadata({ provider: 'tmdb', externalId: '1992100779', kind: 'show', title: 'Moments show' })).id;
  episodes = await Promise.all([1, 2, 3].map(async (number) => {
    const [{ id }] = await sql`insert into media(kind, title) values('episode', ${`Part ${number}`}) returning id`;
    await sql`insert into episodes(media_id, show_id, season_number, episode_number) values(${id}, ${show}, 1, ${number})`;
    return id as string;
  }));
  fresh();
});
afterAll(async () => {
  if (!on) return;
  await sql`delete from automation_runs where automation_id = any(${made})`;
  await sql`delete from automations`;
  await sql`delete from users where username like ${`${tag}-%`}`;
  await sql`delete from provider_instances where id in (${seerr}, ${jellyfin})`;
  await sql`delete from media where id = any(${[film, show, ...episodes]})`;
  fresh();
});

run('watching, finishing, dropping and rating each start once, and an old import starts nothing', async () => {
  expect(episodes).toHaveLength(3);
  const watched = await own('watched', [step('watched'), note()]);
  await track(ann, { mediaId: film, action: 'watch' });
  await track(ann, { mediaId: episodes[0], action: 'watch', source: 'trakt', sourceEventId: `${tag}:history:1`, occurredAt: '2020-01-01T10:00:00.000Z' });
  await round(); await round();
  expect(await said(watched)).toEqual([`${tag}-ann watched Moments movie`]);

  const finished = await own('finished', [step('finished'), note()]);
  await track(ann, { mediaId: episodes[1], action: 'watch' });
  await round();
  expect(await runsOf(finished)).toHaveLength(0);
  await track(ann, { mediaId: episodes[2], action: 'watch' });
  await round(); await round();
  expect(await said(finished)).toEqual([`${tag}-ann finished Moments show`]);

  const rated = await own('rated', [step('rated', { set: { least: '4' } }), note()]);
  await sql`insert into ratings(user_id, media_id, value) values(${ann}, ${film}, 3.5)`;
  await round();
  expect(await runsOf(rated)).toHaveLength(0);
  await sql`update ratings set value = 4.5, updated_at = now() where user_id = ${ann} and media_id = ${film}`;
  await round(); await round();
  expect(await said(rated)).toEqual([`${tag}-ann rated Moments movie`]);

  const dropped = await own('dropped', [step('dropped'), step('note')]);
  await track(ann, { mediaId: show, action: 'drop' });
  await round();
  // Told to the one it is about, it speaks to them.
  expect(await said(dropped)).toEqual(['You dropped Moments show']);
});

run('requests that are answered, ready or stuck', async () => {
  const answered = await own('answered', [step('answered', { set: { how: ['declined'] } }), note()]);
  const no = await request('declined', { answered_at: new Date() });
  await request('approved', { answered_at: new Date(), is_4k: true });
  await round(); await round();
  expect(await said(answered)).toEqual(['Moments movie was declined']);
  await sql`delete from media_requests where user_id = ${ann}`;
  expect(no).toBeTruthy();

  const stuck = await own('stuck', [step('stuck', { set: { days: '7' } }), note()]);
  const old = await request('processing', { created_at: new Date(Date.now() - 8 * day), answered_at: new Date(Date.now() - 8 * day) });
  await sql`update media set release_date = current_date + 30 where id = ${film}`;
  await round();
  expect(await runsOf(stuck)).toHaveLength(0);
  await sql`update media set release_date = '1999-01-01' where id = ${film}`;
  await round(); await round();
  expect(await said(stuck)).toEqual(['Moments movie is still not here']);

  const ready = await own('ready', [step('ready'), step('note')]);
  await sql`update media_requests set state = 'available' where id = ${old}`;
  await round(); await round();
  expect(await said(ready)).toEqual(['Moments movie is ready']);
});

run('what arrives is told once for a show, only when it is followed, and not on a server’s first day', async () => {
  const playable = await own('playable', [step('playable'), step('note')]);
  const add = async (media: string) => {
    const [here] = await sql`insert into provider_items(instance_id, media_id, external_id, kind, arrived_at) values(${jellyfin}, ${media}, ${crypto.randomUUID()}, ${media === film ? 'movie' : 'episode'}, now()) returning id`;
    await sql`insert into availability(user_id, connection_id, provider_item_id, media_id, source_id, state) values(${owner.id}, ${connection}, ${here.id}, ${media}, 'a', 'available')`;
  };
  await add(film); await add(episodes[1]); await add(episodes[2]);
  await sql`update availability set since = now() - interval '20 minutes' where user_id = ${owner.id}`;
  await round();
  expect(await runsOf(playable)).toHaveLength(0);
  await track(owner.id, { mediaId: episodes[0], action: 'watch' });
  await round(); await round();
  const [one, ...rest] = await runsOf(playable);
  expect(rest).toHaveLength(0);
  expect(one.about).toMatchObject({ title: episodes[1], person: owner.id });
  expect(await said(playable)).toEqual(['Moments show · 2 episodes can be played']);

  await sql`update provider_instances set created_at = now() where id = ${jellyfin}`;
  const arrived = await own('arrived', [step('arrived'), note()]);
  await round();
  expect(await runsOf(arrived)).toHaveLength(0);
  await sql`update provider_instances set created_at = now() - interval '9 days' where id = ${jellyfin}`;
  await round(); await round();
  expect((await said(arrived)).sort()).toEqual(['Moments movie is new', 'Moments show is new']);
});

/** A show of its own for each case, kept for later, with a file for every episode. `seasons`: how many episodes each has. */
async function aShow(name: string, seasons: number[], arrived: string | null = null) {
  const [{ id }] = await sql`insert into media(kind, title) values('show', ${name}) returning id`, parts: { id: string; row: string }[][] = [];
  await sql`insert into shows(media_id) values(${id})`;
  for (const [at, count] of seasons.entries()) {
    parts.push([]);
    for (let number = 1; number <= count; number++) {
      const [{ id: episode }] = await sql`insert into media(kind, title) values('episode', ${`${name} ${number}`}) returning id`;
      await sql`insert into episodes(media_id, show_id, season_number, episode_number) values(${episode}, ${id}, ${at + 1}, ${number})`;
      const [file] = await sql`insert into provider_items(instance_id, media_id, external_id, kind, arrived_at) values(${jellyfin}, ${episode}, ${crypto.randomUUID()}, 'episode', ${arrived}) returning id`;
      const [row] = await sql`insert into availability(user_id, connection_id, provider_item_id, media_id, source_id, state) values(${owner.id}, ${connection}, ${file.id}, ${episode}, 'a', 'unavailable') returning id`;
      parts[at].push({ id: episode, row: row.id });
      episodes.push(episode);
    }
  }
  episodes.push(id);
  await sql`insert into tracking_state(user_id, media_id, watchlist) values(${owner.id}, ${id}, true)`;
  return { id: id as string, parts };
}
/** They can be played, since so many minutes. */
const opens = async (rows: { row: string }[], ago = 20) => {
  for (const { row } of rows) { await sql`update availability set state = 'available' where id = ${row}`; await sql`update availability set since = now() - make_interval(mins => ${ago}) where id = ${row}`; }
};

run('episodes that come together are one note, by what there is to play now and not by when a file arrived', async () => {
  await sql`update provider_connections set created_at = now() - interval '9 days' where id = ${connection}`;
  await sql`update availability set since = null`;
  const id = await own('together', [step('playable'), step('note')]);
  // As it was with a show whose files were there for weeks, of which two were replaced since.
  const whole = await aShow('Whole season', [7], '2026-06-07T10:00:00Z');
  await sql`update provider_items set arrived_at = now() - interval '20 minutes' where media_id in (${whole.parts[0][3].id}, ${whole.parts[0][4].id})`;
  await opens(whole.parts[0].slice(3, 5), 3);
  await round();
  expect(await said(id)).toEqual([]);
  await opens(whole.parts[0].filter((_, at) => at < 3 || at > 4), 1);
  await round();
  expect(await said(id)).toEqual([]);
  await sql`update availability set since = since - interval '12 minutes' where show_id = ${whole.id}`;
  await round(); await round();
  expect(await said(id)).toEqual(['Whole season · All of season 1 can be played']);
  const [{ data }] = await sql`select n.data from notifications n join automation_runs r on n.source_key like 'automation:' || r.id || ':%' where r.automation_id = ${id}`;
  expect(data).toMatchObject({ destination: `/media/${whole.id}`, workId: whole.id });
  expect((await runsOf(id))[0].about).toMatchObject({ title: whole.parts[0][0].id });
});

run('a new season, several seasons, some of one and a single episode each say so', async () => {
  await sql`update availability set since = null`;
  const id = await own('kinds', [step('playable'), step('note')]), old = (parts: { row: string }[]) => opens(parts, 60 * 24 * 30);
  const begins = await aShow('Begins', [2, 8]), one = await aShow('One more', [8]), all = await aShow('All of it', [2, 3]), some = await aShow('Some', [8]), first = await aShow('First', [1, 8]);
  await old(begins.parts[0]); await opens(begins.parts[1].slice(0, 2));
  await old(one.parts[0].slice(0, 3)); await opens([one.parts[0][3]]);
  await opens(all.parts.flat());
  await old(some.parts[0].slice(0, 2)); await opens(some.parts[0].slice(2, 5));
  await old(first.parts[0]); await opens([first.parts[1][0]]);
  await round(); await round();
  expect((await said(id)).sort()).toEqual(['All of it · 2 seasons can be played', 'Begins · The first 2 episodes of season 2 can be played', 'First · The first episode of season 2 can be played', 'One more · S1 E4 can be played', 'Some · 3 episodes can be played']);
});

run('a new file, a short outage and a drive that is back are no news, and one show that is back is', async () => {
  await sql`update availability set since = null`;
  const id = await own('no flood', [step('playable'), step('note')]);
  const away = async (rows: { row: string }[], days: number) => { for (const { row } of rows) { await sql`update availability set state = 'unavailable' where id = ${row}`; await sql`update availability set since = now() - make_interval(days => ${days}) where id = ${row}`; } };
  // Away for an hour: as if nothing happened.
  const short = await aShow('Short', [3], '2026-06-07T10:00:00Z');
  await opens(short.parts[0], 60 * 24 * 30);
  for (const { row } of short.parts[0]) { await sql`update availability set state = 'unavailable' where id = ${row}`; await sql`update availability set state = 'available' where id = ${row}`; }
  expect((await sql`select since from availability where show_id = ${short.id}`).every(({ since }: { since: Date | null }) => since === null)).toBe(true);
  // A better file of an episode takes the place of the old one.
  const better = await aShow('Better', [3], '2026-06-07T10:00:00Z');
  await opens(better.parts[0], 60 * 24 * 30);
  await sql`update availability set state = 'unavailable' where id = ${better.parts[0][1].row}`;
  const [file] = await sql`insert into provider_items(instance_id, media_id, external_id, kind) values(${jellyfin}, ${better.parts[0][1].id}, ${crypto.randomUUID()}, 'episode') returning id`;
  const [row] = await sql`insert into availability(user_id, connection_id, provider_item_id, media_id, source_id, state) values(${owner.id}, ${connection}, ${file.id}, ${better.parts[0][1].id}, 'a', 'available') returning id, since`;
  expect(row.since).not.toBeNull();
  await sql`update availability set since = now() - interval '20 minutes' where id = ${row.id}`;
  await sql`update availability set since = now() - interval '21 minutes' where id = ${better.parts[0][1].row}`;
  // What was there before an update has no time, and stays without one.
  const before = await aShow('Before', [3], '2026-06-07T10:00:00Z');
  await opens(before.parts[0]);
  await sql`update availability set since = null where show_id = ${before.id}`;
  await round();
  expect(await said(id)).toEqual([]);

  const gone = await Promise.all([1, 2, 3, 4].map((n) => aShow(`Gone ${n}`, [3], '2026-06-07T10:00:00Z')));
  for (const { parts } of gone) { await opens(parts[0]); await away(parts[0], 9); await opens(parts[0]); }
  await round();
  expect(await said(id)).toEqual([]);
  await sql`update availability set since = now() - interval '9 days' where show_id = any(${sql.array(gone.slice(1).map((one) => one.id), 'uuid')})`;
  await round();
  expect(await said(id)).toEqual(['Gone 1 · All of season 1 can be played']);
});

run('a busy server and a quiet one, each once', async () => {
  const busy = await own('busy', [step('busy', { set: { streams: '2' } }), note()]);
  const one = await plays(owner.id);
  await round();
  expect(await runsOf(busy)).toHaveLength(0);
  const two = await plays(ann);
  await round(); await round();
  expect(await said(busy)).toEqual(['The server is busy']);

  const calm = await own('calm', [step('calm', { set: { streams: '0', for: '15' } }), note()]);
  await sql`update playback_sessions set state = 'stopped', updated_at = now() - interval '5 minutes', created_at = now() - interval '1 hour' where id in (${one}, ${two})`;
  await round();
  expect(await runsOf(calm)).toHaveLength(0);
  await sql`update playback_sessions set updated_at = now() - interval '20 minutes' where id in (${one}, ${two})`;
  await round(); await round();
  expect(await said(calm)).toEqual(['The server is quiet']);
  await sql`delete from playback_sessions where id in (${one}, ${two})`;
});

run('people: someone new, a new device, a friend and a tip', async () => {
  const joined = await own('joined', [step('joined'), note()]);
  const [ben] = await sql`insert into users(username, password_hash) values(${`${tag}-ben`}, 'x') returning id`;
  await round(); await round();
  expect(await said(joined)).toEqual([`${tag}-ben is new here`]);

  const device = await own('device', [step('device'), step('note')]);
  await sql`insert into user_devices(user_id, token_hash, name, kind, created_at) values(${ben.id}, 'a', 'Mac', 'web', now())`;
  await round();
  expect(await runsOf(device)).toHaveLength(0);
  await sql`update user_devices set created_at = now() - interval '2 days' where user_id = ${ben.id}`;
  await sql`insert into user_devices(user_id, token_hash, name, kind) values(${ben.id}, 'b', 'iPhone', 'web')`;
  await round(); await round();
  expect(await said(device)).toEqual(['You signed in on a new device']);

  const friend = await own('friend', [step('friend'), note()]), [a, b] = [ben.id, owner.id].sort();
  await sql`insert into friendships(user_a, user_b, requested_by, state) values(${a}, ${b}, ${ben.id}, 'pending')`;
  await round(); await round();
  expect(await said(friend)).toEqual([`${tag}-ben wants to be friends`]);
  expect(await checks.friends(asks({}, ben.id), {})).toBe(false);
  await sql`update friendships set state = 'accepted' where requested_by = ${ben.id}`;
  expect(await checks.friends(asks({}, ben.id), {})).toBe(true);
});

run('checks look at the title, and what isn’t known is Otherwise', async () => {
  const title = { title: film };
  expect(await checks.genre(asks(title), { of: ['science-fiction'] })).toBe(true);
  expect(await checks.genre(asks(title), { of: ['horror'] })).toBe(false);
  expect(await checks.genre(asks(title), { of: [] })).toBe(true);
  expect(await checks.year(asks(title), { from: '1990', to: '1999' })).toBe(true);
  expect(await checks.year(asks(title), { from: '2000', to: '2030' })).toBe(false);
  expect(await checks.score(asks(title), { least: '7' })).toBe(false);
  await sql`update metadata_snapshots set raw = jsonb_set(coalesce(raw, '{}'::jsonb), '{facts}', '{"audience":{"score":7.4,"votes":900,"scale":10}}'::jsonb) where media_id = ${film} and provider = 'tmdb'`;
  expect(await checks.score(asks(title), { least: '7' })).toBe(true);
  expect(await checks.score(asks(title), { least: '8' })).toBe(false);
  expect(await checks.age(asks(title), { most: '18' })).toBe(false);
  await sql`update metadata_snapshots set certificate = '12A', region = 'GB' where media_id = ${film} and provider = 'tmdb'`;
  expect(await checks.age(asks(title), { most: '12' })).toBe(true);
  expect(await checks.age(asks(title), { most: '7' })).toBe(false);
  expect(await checks.there(asks(title, owner.id), { in: 'any-quality' })).toBe(true);
  expect(await checks.there(asks(title, owner.id), { in: '4k' })).toBe(false);
  expect(await checks.there(asks({ title: show }, owner.id), { in: 'any-quality' })).toBe(true);
  expect(await checks.there(asks(title), { in: 'any-quality' })).toBe(false);
  expect(await checks.seen(asks(title), {})).toBe(true);
  expect(await checks.seen(asks(title, owner.id), {})).toBe(false);
});

run('checks look at people, requests and the server', async () => {
  await sql`delete from media_requests where user_id = ${ann}`;
  const id = await request('pending', { seasons: [1, 2, 3], media_id: show });
  expect(await checks.seasons(asks({ request: id }), { most: '3' })).toBe(true);
  expect(await checks.seasons(asks({ request: id }), { most: '2' })).toBe(false);
  expect(await checks.waiting(asks(), { most: '0' })).toBe(false);
  expect(await checks.group(asks(), { of: ['members'] })).toBe(true);
  expect(await checks.group(asks({}, owner.id), { of: ['members', 'managed-profiles'] })).toBe(false);
  expect(await checks.group(asks({}, owner.id), { of: ['admins'] })).toBe(true);
  expect(await checks.may(asks(), { what: ['playing', 'converting'] })).toBe(true);
  await sql`update users set access_defaults = '{"playback":false}'::jsonb where id = ${ann}`;
  expect(await checks.may(asks(), { what: ['requests', 'playing'] })).toBe(false);
  await sql`update users set access_defaults = '{}'::jsonb where id = ${ann}`;
  expect(await checks.away(asks(), {})).toBe(false);
  const stream = await plays(ann, { at_home: true, wanted_bitrate: 30_000_000 });
  expect(await checks.away(asks(), {})).toBe(true);
  expect(await checks.bandwidth(asks(), { free: '99' })).toBe(true);
  await own('share', [step('audience', { set: { when: 'either' } }), step('share', { set: { cap: '40' } })]);
  expect(await checks.bandwidth(asks(), { free: '99' })).toBe(true);
  await sql`update playback_sessions set at_home = false where id = ${stream}`;
  expect(await checks.bandwidth(asks(), { free: '40' })).toBe(false);
  expect(await checks.bandwidth(asks(), { free: '20' })).toBe(true);
  await sql`delete from playback_sessions where id = ${stream}`;
  const today = new Date().toLocaleDateString('en', { weekday: 'long' }).toLowerCase();
  expect(await checks.day(asks(), { days: [today] })).toBe(true);
  expect(await checks.day(asks(), { days: [today === 'monday' ? 'sunday' : 'monday'] })).toBe(false);
});

run('waits for a day, for someone to finish, and for them to come back', async () => {
  const stream = await plays(ann);
  const done = await own('done', [step('member'), step('until-done'), step('until-back'), note({ words: 'back' })]);
  await fire('member', { person: ann }, 'x', { only: done });
  expect((await runsOf(done))[0].state).toBe('waiting');
  await sql`update playback_sessions set state = 'stopped' where id = ${stream}`;
  await round(sql, new Date(Date.now() + 2 * 60_000));
  expect(await said(done)).toEqual([]);
  await sql`insert into user_presence(user_id, heartbeat_at, active_at) values(${ann}, now(), now() + interval '3 minutes') on conflict (user_id) do update set active_at = excluded.active_at`;
  await round(sql, new Date(Date.now() + 8 * 60_000));
  expect(await said(done)).toEqual(['back']);

  const wait = await own('day', [step('person'), step('until-day', { set: { day: 'friday' } }), note({ words: 'friday' })]);
  const wednesday = new Date(2030, 0, 2, 15), friday = new Date(2030, 0, 4, 0, 1);
  await fire('person', { person: ann }, 'y', { only: wait, now: wednesday });
  const [{ wake }] = await sql`select wake_at as wake from automation_runs where automation_id = ${wait}`;
  expect(wake).toEqual(new Date(2030, 0, 4));
  await round(sql, friday);
  expect(await said(wait)).toContain('friday');
});

run('a question with its own words is answered by the one it asks', async () => {
  const id = await own('question', [step('watched'), step('question', { set: { words: 'Was it good?' }, ways: { yes: [note({ words: 'liked' })], no: [note({ words: 'disliked' })] } })]);
  await fire('watched', { person: ann, title: film }, 'q', { only: id });
  const one = (await runsOf(id)).find(({ state }) => state === 'asking')!;
  expect((await sql`select title, body, kind from notifications where user_id = ${ann} and source_key like ${`automation:${one.id}:%`}`)[0]).toMatchObject({ title: 'Was it good?', body: 'Moments movie', kind: 'automation-ask' });
  await expect(answer(owner, one.id, 'yes')).rejects.toThrow('someone else');
  await answer({ ...owner, id: ann, role: 'user', owner: false }, one.id, 'no');
  expect(await said(id)).toContain('disliked');
});

run('marks a title, adds to a membership once, and tries failed tasks again', async () => {
  const mark = await own('mark', [step('person'), step('extend', { set: { days: '10' } })]);
  await fire('person', { person: ann }, 'none', { only: mark });
  expect((await runsOf(mark))[0].line).toContain('has no end');
  const ends = new Date(Math.floor(Date.now() / 1000) * 1000 + 5 * day);
  await sql`update users set membership_expires_at = ${ends} where id = ${ann}`;
  await fire('person', { person: ann }, 'some', { only: mark });
  const [{ now }] = await sql`select membership_expires_at as now from users where id = ${ann}`;
  expect(now).toEqual(new Date(ends.getTime() + 10 * day));
  await sql`update users set membership_expires_at = null where id = ${ann}`;

  const favourite = await own('favourite', [step('watched'), step('mark', { set: { as: 'favourite' } })]);
  await fire('watched', { person: ann, title: film }, 'f', { only: favourite });
  expect((await sql`select favourite from tracking_state where user_id = ${ann} and media_id = ${film}`)[0].favourite).toBe(true);

  const [job] = await sql`insert into outbox_actions(user_id, connection_id, kind, state, payload) values(${owner.id}, ${connection}, 'jellyfin.sync', 'failed', '{"_jobPurpose":"scheduled"}'::jsonb) returning id`;
  const again = await own('again', [step('time'), step('again')]);
  await fire('time', {}, 'now', { only: again });
  expect((await runsOf(again)).at(-1)!.line).toBe('Tries 1 task again');
  expect((await sql`select state from outbox_actions where id = ${job.id}`)[0].state).toBe('pending');
});

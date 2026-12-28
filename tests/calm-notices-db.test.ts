import { afterAll, beforeAll, expect, test } from 'bun:test';
import { getSql } from '../src/lib/server/db';
import type { SessionUser } from '../src/lib/server/auth';
import { inbox, notify } from '../src/lib/server/notifications';
import { notificationInbox } from '../src/lib/server/notifications/inbox';
import { backstageDay, newThisWeek } from '../src/lib/server/notifications/rounds.server';
import { noteNear } from '../src/lib/social/near.server';
import { endBusy, heartbeat, setStatus } from '../src/lib/social/status.server';
import { partyFixture } from './fixtures/party';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
let fixture: Awaited<ReturnType<typeof partyFixture>>;
const show = crypto.randomUUID(), episodes = Array.from({ length: 6 }, () => crypto.randomUUID());
const who = (id: string, more: Partial<SessionUser> = {}): SessionUser => ({ id, username: id, email: null, role: 'user', settings: {}, ...more });
const near = async (id: string) => (await notificationInbox(who(id))).items.filter(({ kind }) => kind === 'friend-near');
/** The host watches this one right now. */
const plays = (episode: string) => getSql()`update playback_sessions set media_id=${episode},state='active',updated_at=now() where id=${fixture.sources[0]}`;

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql();
  fixture = await partyFixture();
  await db`insert into media(id,kind,title) values(${show},'show','Saltglass')`;
  await db`insert into shows(media_id) values(${show})`;
  for (const [at, id] of episodes.entries()) {
    await db`insert into media(id,kind,title,release_date) values(${id},'episode',${`Part ${at + 1}`},'2026-01-01')`;
    await db`insert into episodes(media_id,show_id,season_number,episode_number) values(${id},${show},1,${at + 1})`;
  }
  // The friend finished the first four, and so did the stranger.
  for (const user of [fixture.friend, fixture.stranger]) for (const id of episodes.slice(0, 4)) await db`insert into tracking_state(user_id,media_id,watched) values(${user},${id},true)`;
});
afterAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql();
  await db`delete from media where id in ${db([...episodes, show])}`;
  await fixture.remove();
});

run('a friend one episode behind is said, then on the same one, and nobody else hears of it', async () => {
  await plays(episodes[2]!); await noteNear(fixture.host, episodes[2]!);
  expect(await near(fixture.friend)).toHaveLength(0);
  await plays(episodes[3]!); await noteNear(fixture.host, episodes[3]!);
  const [behind] = await near(fixture.friend);
  expect(behind).toMatchObject({ title: 'A friend has almost caught up with you', body: 'Saltglass · S1 E4', said: false, near: { step: 'behind', open: false, show: 'Saltglass' }, actor: { id: fixture.host } });
  await noteNear(fixture.host, episodes[3]!);
  expect((await near(fixture.friend)).map(({ id }) => id)).toEqual([behind!.id]);
  await plays(episodes[4]!); await noteNear(fixture.host, episodes[4]!);
  const [same, ...more] = await near(fixture.friend);
  expect(more).toEqual([]);
  expect(same).toMatchObject({ title: 'A friend is on your episode', near: { step: 'same' } });
  expect(same!.id).not.toBe(behind!.id);
  expect(await near(fixture.stranger)).toHaveLength(0);
  expect((await inbox(who(fixture.friend))).some(({ kind }) => kind === 'friend-near')).toBe(true);
});
run('it is gone once they stop, hide or no longer share it', async () => {
  const db = getSql();
  await db`update playback_sessions set state='stopped' where id=${fixture.sources[0]}`;
  expect(await near(fixture.friend)).toHaveLength(0);
  expect((await inbox(who(fixture.friend))).some(({ kind }) => kind === 'friend-near')).toBe(false);
  await plays(episodes[4]!);
  expect(await near(fixture.friend)).toHaveLength(1);
  await setStatus(fixture.host, { preference: 'invisible' });
  expect(await near(fixture.friend)).toHaveLength(0);
  await setStatus(fixture.host, { preference: 'automatic' });
  await db`update users set settings=settings||'{"social":{"sections":{"progress":"private"}}}' where id=${fixture.host}`;
  expect(await near(fixture.friend)).toHaveLength(0);
  await db`update users set settings=settings-'social' where id=${fixture.host}`;
});
run('Join is only there for a friend who is Open, with the episode in your library', async () => {
  const db = getSql();
  await db`insert into system_settings(key,value) values('coast','{"experimentalParties":true}'::jsonb) on conflict(key) do update set value=system_settings.value||excluded.value`;
  await db`insert into availability(user_id,connection_id,provider_item_id,media_id) select user_id,connection_id,provider_item_id,${episodes[4]!} from playback_sessions where id=${fixture.sources[1]}`;
  await heartbeat(fixture.host, { active: true });
  expect((await near(fixture.friend))[0]?.near?.open).toBe(false);
  await setStatus(fixture.host, { preference: 'open' });
  expect((await near(fixture.friend))[0]?.near?.open).toBe(true);
  await setStatus(fixture.host, { preference: 'automatic' });
});

run('Busy with an end goes back to what it was, and keeps when it was', async () => {
  const db = getSql(), until = new Date(Date.now() + 3_600_000).toISOString();
  await setStatus(fixture.friend, { preference: 'open' });
  const first = await setStatus(fixture.friend, { preference: 'busy' });
  expect(first).toMatchObject({ preference: 'busy', quiet: { until: null, was: 'open' } });
  const timed = await setStatus(fixture.friend, { preference: 'busy', until });
  expect(timed.quiet).toEqual({ since: first.quiet!.since, until, was: 'open' });
  await endBusy();
  expect((await heartbeat(fixture.friend, { active: true })).preference).toBe('busy');
  await db`update users set settings=jsonb_set(settings,'{busy,until}',to_jsonb((now()-interval '1 minute')::text)) where id=${fixture.friend}`;
  expect(await heartbeat(fixture.friend, { active: true })).toMatchObject({ preference: 'open', quiet: { was: 'open' } });
  await setStatus(fixture.friend, { preference: 'busy', until });
  const left = await setStatus(fixture.friend, { preference: 'automatic' });
  expect(new Date(left.quiet!.until!).getTime()).toBeLessThanOrEqual(Date.now());
});

run('a kind is said, only kept, or not even written', async () => {
  const db = getSql(), { friend, host } = fixture, of = async (kind: string) => (await notificationInbox(who(friend))).items.filter((one) => one.kind === kind);
  const choose = (settings: object) => db`update users set settings=${settings}::jsonb where id=${friend}`;
  await choose({ notices: { how: { sync: 'keep', new: 'off' }, fewer: [{ kind: 'notices', id: host, name: 'x' }] } });
  const from = (actorId: string) => ({ actorId, subjectId: actorId, destination: '/' });
  await notify({ userId: friend, kind: 'sync', title: 'Trakt import complete', sourceKey: 'calm-sync' });
  await notify({ userId: friend, kind: 'availability', title: 'Here', sourceKey: 'calm-new' });
  await notify({ userId: friend, kind: 'administrator', title: 'From them', sourceKey: 'calm-them', data: from(host) });
  await notify({ userId: friend, kind: 'administrator', title: 'From another', sourceKey: 'calm-other', data: from(fixture.stranger) });
  expect((await of('sync')).map(({ said, readAt }) => ({ said, readAt }))).toEqual([{ said: true, readAt: null }]);
  expect(await of('availability')).toEqual([]);
  expect((await of('administrator')).map(({ title, said }) => [title, said]).sort()).toEqual([['From another', false], ['From them', true]]);
  await choose({});
  await db`delete from notifications where user_id=${friend} and source_key like 'calm-%'`;
});

run('new episodes of the week are one notice, once, for whoever is in the show', async () => {
  const db = getSql(), friday = new Date(2026, 5, 5, 17), { friend } = fixture;
  await db`update media set release_date='2026-06-03' where id in ${db(episodes.slice(4))}`;
  for (const id of episodes.slice(4)) for (const source of [fixture.sources[0]!, fixture.sources[1]!]) {
    const [item] = await db`insert into provider_items(instance_id,external_id,media_id,kind) select c.instance_id,${crypto.randomUUID()},${id},'episode' from playback_sessions p join provider_connections c on c.id=p.connection_id where p.id=${source} returning id`;
    await db`insert into availability(user_id,connection_id,provider_item_id,media_id) select user_id,connection_id,${item.id},${id} from playback_sessions where id=${source} on conflict do nothing`;
  }
  // Friday, but not four yet: the week before is long over.
  expect(await newThisWeek(new Date(2026, 5, 5, 12))).toBe(0);
  expect(await newThisWeek(friday)).toBe(1);
  expect(await newThisWeek(new Date(2026, 5, 6, 12))).toBe(0);
  const [week] = (await notificationInbox(who(friend))).items.filter(({ kind }) => kind === 'new-week');
  expect(week).toMatchObject({ title: '2 new episodes this week', body: 'Saltglass' });
  expect(week!.episodes?.map(({ title, line }) => [title, line])).toEqual([['Saltglass', 'S1 E5'], ['Saltglass', 'S1 E6']]);
});

run('Backstage is told once in the morning, and only when something needs someone', async () => {
  const db = getSql(), admin = fixture.host, now = new Date();
  now.setHours(9, 0, 0, 0);
  await db`update users set role='admin' where id=${admin}`;
  expect(await backstageDay(now)).toBe(0);
  await notify({ userId: admin, kind: 'external-action', title: 'Comic Vine needs an API key', sourceKey: 'admin-attention:calm' });
  await db`update notifications set created_at=${new Date(now.getTime() - 3_600_000).toISOString()}::timestamptz where source_key='admin-attention:calm'`;
  expect(await backstageDay(new Date(new Date(now).setHours(23)))).toBe(0);
  expect(await backstageDay(now)).toBe(1);
  expect(await backstageDay(now)).toBe(0);
  const [day] = (await notificationInbox(who(admin, { role: 'admin' }))).items.filter(({ kind }) => kind === 'backstage-day');
  expect(day).toMatchObject({ title: 'Backstage, last night' });
  expect(day!.body).toEndWith('1 needs you');
});

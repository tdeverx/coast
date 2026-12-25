import { afterAll, beforeAll, expect, test } from 'bun:test';
import { getSql } from '../src/lib/server/db';
import { joinOpen, madeFor } from '../src/lib/playback/synced/open.server';
import { joinRoom, roomState } from '../src/lib/playback/synced/service.server';
import { friends } from '../src/lib/social/service.server';
import { heartbeat, setStatus } from '../src/lib/social/status.server';
import { partyFixture } from './fixtures/party';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
let fixture: Awaited<ReturnType<typeof partyFixture>>;

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  await getSql()`insert into system_settings(key,value) values('coast','{"experimentalParties":true}'::jsonb)
    on conflict(key) do update set value=system_settings.value||excluded.value`;
  fixture = await partyFixture();
  // The host watches at 0:40, and the friend has the film in their own library. The stranger has it too, but is no friend.
  await getSql()`update playback_sessions set position_seconds=40,state='paused' where id=${fixture.sources[0]}`;
  for (const user of [fixture.friend, fixture.stranger])
    await getSql()`insert into availability(user_id,connection_id,provider_item_id,media_id)
      select p.user_id,p.connection_id,p.provider_item_id,p.media_id from playback_sessions p where p.user_id=${user}`;
});
afterAll(async () => { if (process.env.COAST_DB_TEST === '1') await fixture.remove(); });

const refused = async (work: Promise<unknown>) => work.then(() => undefined, (cause: { status?: number; code?: string }) => cause);

run('Open is stored, shows as Online, and marks the friend as one who can be joined', async () => {
  await heartbeat(fixture.host, { active: true });
  expect((await refused(joinOpen(fixture.friend, { friendId: fixture.host })))?.code).toBe('not_open');
  const own = await setStatus(fixture.host, { preference: 'open' });
  expect(own).toMatchObject({ preference: 'open', status: 'online' });
  const [seen] = (await friends(fixture.friend)).filter((one) => one.userId === fixture.host);
  expect(seen).toMatchObject({ activityStatus: 'online', open: true });
});

run('someone who is not a friend cannot join, and nothing is made', async () => {
  const cause = await refused(joinOpen(fixture.stranger, { friendId: fixture.host }));
  expect(cause?.status).toBeGreaterThanOrEqual(400);
  expect(madeFor(fixture.host)).toBeUndefined();
  const [{ count }] = await getSql()`select count(*)::int from synced_rooms where host_id=${fixture.host}`;
  expect(count).toBe(0);
});

run('a friend without the title cannot join, and nothing is made', async () => {
  const db = getSql();
  await db`update availability set state='missing' where user_id=${fixture.friend}`;
  expect(await refused(joinOpen(fixture.friend, { friendId: fixture.host }))).toMatchObject({ status: 403, code: 'unavailable' });
  expect(madeFor(fixture.host)).toBeUndefined();
  await db`update availability set state='available' where user_id=${fixture.friend}`;
});

run('a friend joins: the film becomes the host’s party where it stands, the host’s playback is untouched, and no invitation is sent', async () => {
  const db = getSql();
  const [before] = await db`select state,position_seconds,updated_at from playback_sessions where id=${fixture.sources[0]}`;
  const { id } = await joinOpen(fixture.friend, { friendId: fixture.host });
  expect(madeFor(fixture.host)).toBe(id);
  const [after] = await db`select state,position_seconds,updated_at from playback_sessions where id=${fixture.sources[0]}`;
  expect(after).toEqual(before);
  const room = await roomState(fixture.host, id);
  expect(room).toMatchObject({ hostId: fixture.host, paused: true, positionSeconds: 40, bufferingPolicy: 'catch-up' });
  const [{ count }] = await db`select count(*)::int from notifications where user_id=${fixture.friend} and source_key=${`synced:${id}`}`;
  expect(count).toBe(0);
  const joined = await joinRoom(fixture.friend, id, { playbackId: fixture.sources[1], revision: room.revision });
  expect(joined.participants.filter((one) => one.joined).map((one) => one.userId).sort()).toEqual([fixture.host, fixture.friend].sort());
  // Asking again leads to the same party.
  expect((await joinOpen(fixture.friend, { friendId: fixture.host })).id).toBe(id);
});

run('someone who stops being Open cannot be joined', async () => {
  await setStatus(fixture.host, { preference: 'busy' });
  expect((await refused(joinOpen(fixture.friend, { friendId: fixture.host })))?.code).toBe('not_open');
});

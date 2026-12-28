import { afterAll, beforeAll, expect, test } from 'bun:test';
import { getSql } from '../src/lib/server/db';
import { withRequestConfig } from '../src/lib/server/config';
import { deleteUser, updateUserSettings, type SessionUser } from '../src/lib/server/auth';
import { pruneTransientRecords } from '../src/lib/server/storage/retention.server';
import { closeAllLines, publishRoom, reserveLine, openLine, releaseLine, roomFacts } from '../src/lib/playback/synced/lines.server';
import { deleteAsHost, deleteMessage, heartbeat, hideMessage, partyEvents, readMessages, sendMessage } from '../src/lib/playback/synced/messages.server';
import { commandRoom, createRoom, joinRoom, leaveRoom, roomState } from '../src/lib/playback/synced/service.server';
import type { PartyMessage, PartyTimeline, RoomState } from '../src/lib/playback/synced/model';
import { countStatements } from './fixtures/count-statements';
import { partyFixture } from './fixtures/party';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
let fixture: Awaited<ReturnType<typeof partyFixture>>;
const admin: SessionUser = { id: crypto.randomUUID(), username: 'party-admin', role: 'admin', email: null, settings: {} };

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  await getSql()`insert into system_settings(key,value) values('coast','{"experimentalParties":true}'::jsonb)
    on conflict(key) do update set value=system_settings.value||excluded.value`;
  await getSql()`insert into users(id,username,role) values(${admin.id},'party-admin','admin')`;
  fixture = await partyFixture();
});
afterAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  closeAllLines();
  await fixture.remove();
  await getSql()`delete from synced_messages`;
  await getSql()`delete from users where id=${admin.id}`;
});

type Event = { event: string; id?: string; data: any };
/** Reads a line's own events; `next` waits for one kind and drops the others before it. */
function listen(response: Response) {
  const reader = response.body!.getReader(), decoder = new TextDecoder(), seen: Event[] = [];
  let text = '', over = false;
  async function read(): Promise<Event | null> {
    while (!text.includes('\n\n')) {
      const { value, done } = await reader.read();
      over = done;
      if (done) return null;
      text += decoder.decode(value, { stream: true });
    }
    const end = text.indexOf('\n\n'), lines = text.slice(0, end).split('\n');
    text = text.slice(end + 2);
    const field = (name: string) => lines.find(line => line.startsWith(`${name}: `))?.slice(name.length + 2);
    const event = { event: field('event')!, id: field('id'), data: JSON.parse(field('data')!) };
    seen.push(event);
    return event;
  }
  return {
    seen,
    async next(kind: string) {
      for (;;) {
        const event = await read();
        if (!event) throw new Error(`The line ended before ${kind}.`);
        if (event.event === kind) return event;
      }
    },
    async ended() {
      while (!over) await read();
      return seen.at(-1)!;
    },
    leave: () => reader.cancel(),
  };
}
async function open(user: string, room: string, after?: number, header?: number) {
  const url = `http://coast.test/api/v1/synced/${room}/events${after === undefined ? '' : `?after=${after}`}`;
  const line = listen(await partyEvents(user, room, new Request(url, { headers: header === undefined ? {} : { 'last-event-id': String(header) } })));
  await line.next('messages');
  return line;
}
const command = (user: string, room: RoomState, action: string, more: object = {}) => commandRoom(user, room.id, { action, revision: room.revision, ...more });
const expected = (room: RoomState) => ({ mediaId: room.mediaId, edition: room.edition });
/** New people, whose sends the rate limit has not counted yet. */
async function settle() {
  await fixture.remove();
  fixture = await partyFixture();
}

run('a command reaches every line as its timeline, and a heartbeat that changes nothing sends nothing', async () => {
  let room = await fixture.party();
  const line = await open(fixture.friend, room.id);
  expect(line.seen.map(event => event.event)).toEqual(['item', 'timeline', 'messages']);
  expect(line.seen[0].data.item).toEqual({ mediaId: fixture.film, mediaType: 'video', edition: '', durationSeconds: 120, readingFormat: null });
  expect(line.seen[1].data).toMatchObject({ revision: room.revision, positionSeconds: 20, paused: true, start: true, seek: false });
  room = await command(fixture.host, room, 'play');
  const played: PartyTimeline = (await line.next('timeline')).data;
  expect(played).toMatchObject({ revision: room.revision, mediaId: fixture.film, hostId: fixture.host, paused: false, seek: false, start: false });
  expect(Object.keys(played).sort()).toEqual(['bufferingPaused', 'hostId', 'mediaId', 'paused', 'positionSeconds', 'revision', 'seek', 'serverTime', 'start', 'updatedAt']);
  // Nothing for these two; the next event is the buffering pause.
  await roomState(fixture.host, room.id, { buffering: false });
  await roomState(fixture.friend, room.id, { buffering: false });
  room = await roomState(fixture.friend, room.id, { buffering: true });
  expect((await line.next('timeline')).data).toMatchObject({ revision: room.revision, bufferingPaused: true });
  expect(line.seen.filter(event => event.event === 'timeline')).toHaveLength(3);
  room = await roomState(fixture.friend, room.id, { buffering: false });
  await line.next('timeline');
  room = await command(fixture.host, room, 'promote', { userId: fixture.friend });
  expect((await line.next('timeline')).data).toMatchObject({ revision: room.revision, hostId: fixture.friend });
  await command(fixture.friend, room, 'end');
  expect((await line.ended()).data).toEqual({ reason: 'ended' });
});

run('quick seeks each carry the flag, and another item sends the item without a timeline', async () => {
  let room = await fixture.party();
  const line = await open(fixture.friend, room.id);
  for (const positionSeconds of [21, 21.5, 22]) {
    room = await command(fixture.host, room, 'seek', { positionSeconds });
    expect((await line.next('timeline')).data).toMatchObject({ revision: room.revision, positionSeconds, seek: true });
  }
  room = await command(fixture.host, room, 'stop');
  expect((await line.next('item')).data).toEqual({ revision: room.revision, item: { mediaId: null, mediaType: 'video', edition: '', durationSeconds: 120, readingFormat: null } });
  expect(line.seen.filter(event => event.event === 'timeline')).toHaveLength(4);
  await leaveRoom(fixture.host, room.id);
});

run('a seek keeps its flag when a heartbeat reports the revision first', async () => {
  const room = await fixture.party();
  const line = await open(fixture.friend, room.id);
  const [row] = await getSql()`update synced_rooms set position_seconds=21,revision=revision+1 where id=${room.id} returning *`;
  publishRoom(roomFacts(row));
  expect((await line.next('timeline')).data).toMatchObject({ seek: false });
  publishRoom(roomFacts(row), true);
  publishRoom(roomFacts(row), true);
  publishRoom({ ...roomFacts(row), revision: row.revision + 1 });
  expect((await line.next('timeline')).data).toMatchObject({ revision: row.revision, positionSeconds: 21, seek: true });
  expect((await line.next('timeline')).data).toMatchObject({ revision: row.revision + 1, seek: false });
  await leaveRoom(fixture.host, room.id);
});

run('two commands at once both apply while the item and the rights are unchanged', async () => {
  let room = await fixture.party();
  room = await command(fixture.host, room, 'settings', { settings: { ...room.settings, playback: 'everyone' } });
  const old = room;
  await Promise.all([
    command(fixture.host, old, 'seek', { positionSeconds: 60, expected: expected(old) }),
    command(fixture.friend, old, 'play', { expected: expected(old) }),
  ]);
  room = await roomState(fixture.host, old.id);
  expect(room).toMatchObject({ paused: false, revision: old.revision + 2 });
  expect(room.positionSeconds).toBeGreaterThanOrEqual(60);
  // The classic interface does not say what it saw, and keeps its answer.
  await expect(command(fixture.host, old, 'pause')).rejects.toMatchObject({ status: 409 });
  await expect(command(fixture.host, old, 'pause', { expected: { ...expected(old), edition: 'extended' } })).rejects.toMatchObject({ status: 409 });
  await expect(command(fixture.host, old, 'policy', { policy: 'catch-up', expected: expected(old) })).rejects.toMatchObject({ status: 409 });
  await expect(command(fixture.host, { ...old, revision: room.revision + 5 }, 'pause', { expected: expected(old) })).rejects.toMatchObject({ status: 409 });
  room = await command(fixture.host, room, 'settings', { settings: { ...room.settings, playback: 'host' } });
  await expect(command(fixture.friend, old, 'pause', { expected: expected(old) })).rejects.toMatchObject({ status: 403 });
  room = await command(fixture.host, room, 'stop');
  await expect(command(fixture.host, old, 'pause', { expected: expected(old) })).rejects.toMatchObject({ status: 409 });
  await leaveRoom(fixture.host, room.id);
});

run('pausing a paused party and playing a playing one change nothing', async () => {
  let room = await fixture.party();
  const paused = await command(fixture.host, room, 'pause');
  expect(paused).toMatchObject({ revision: room.revision, updatedAt: room.updatedAt, paused: true });
  room = await command(fixture.host, room, 'play');
  const playing = await command(fixture.host, room, 'play');
  expect(playing).toMatchObject({ revision: room.revision, updatedAt: room.updatedAt, positionSeconds: room.positionSeconds, paused: false });
  await leaveRoom(fixture.host, room.id);
});

run('messages reach the lines and are stored with the title and the second, without touching the room', async () => {
  await settle();
  const room = await fixture.party();
  const line = await open(fixture.host, room.id);
  // A held room row must not hold up a message.
  let release!: () => void, locked!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; }), ready = new Promise<void>(resolve => { locked = resolve; });
  const lock = getSql().begin(async sql => {
    await sql`select 1 from synced_rooms where id=${room.id} for update`;
    locked();
    await held;
  });
  await ready;
  const message = await sendMessage(fixture.friend, room.id, { text: '  Look at that  ' });
  release();
  await lock;
  expect(message).toMatchObject({ id: String(message.number), kind: 'message', body: 'Look at that', userId: fixture.friend, target: null, mediaId: fixture.film, second: 20 });
  expect(await line.next('message')).toEqual({ event: 'message', id: String(message.number), data: message });
  const reaction = await sendMessage(fixture.host, room.id, { emoji: '❤️', target: message.id });
  expect(reaction).toMatchObject({ kind: 'reaction', body: '❤️', target: message.id });
  expect(reaction.number!).toBeGreaterThan(message.number!);
  expect((await roomState(fixture.host, room.id)).revision).toBe(room.revision);
  expect((await readMessages(fixture.friend, room.id, '0')).messages).toEqual([message, reaction]);
  const [row] = await getSql()`select * from synced_messages where number=${message.number}`;
  expect(row).toMatchObject({ room_id: room.id, sender_id: fixture.friend, media_id: fixture.film, media_title: 'The Fixture Film', second: 20, hidden: false });
  await leaveRoom(fixture.host, room.id);
});

run('only joined people send, read or listen', async () => {
  await settle();
  const room = await createRoom(fixture.host, { playbackId: fixture.sources[0] });
  const attempts = (user: string) => [
    () => sendMessage(user, room.id, { text: 'Hello' }), () => readMessages(user, room.id, null),
    () => partyEvents(user, room.id, new Request('http://coast.test/')),
  ];
  for (const attempt of attempts(fixture.stranger)) await expect(attempt()).rejects.toMatchObject({ status: 404 });
  await getSql()`insert into synced_participants(room_id,user_id) values(${room.id},${fixture.friend})`;
  for (const attempt of attempts(fixture.friend)) await expect(attempt()).rejects.toMatchObject({ status: 403 });
  expect(await getSql()`select 1 from synced_messages where room_id=${room.id}`).toHaveLength(0);
  await leaveRoom(fixture.host, room.id);
  await expect(partyEvents(fixture.host, room.id, new Request('http://coast.test/'))).rejects.toMatchObject({ status: 409 });
});

run('length, shape and rate are limited, and the host can turn chat off', async () => {
  await settle();
  let room = await fixture.party();
  for (const input of [{ text: '' }, { text: '   ' }, { text: 'a'.repeat(501) }, { text: 'a\0b' }, { emoji: 'x' }, { emoji: '😂😂' }, {}, { text: 'a', emoji: '😂' }, { text: 'a', target: '1' }])
    await expect(sendMessage(fixture.friend, room.id, input)).rejects.toThrow();
  await expect(sendMessage(fixture.friend, room.id, { text: 'a'.repeat(501) })).rejects.toThrow('500 characters');
  await expect(sendMessage(fixture.friend, room.id, {})).rejects.toThrow('Send a text or an emoji.');
  await expect(sendMessage(fixture.friend, room.id, { emoji: '😂', target: '999999999' })).rejects.toMatchObject({ status: 404 });
  await sendMessage(fixture.friend, room.id, { text: 'a'.repeat(500) });
  for (let index = 0; index < 3; index++) await sendMessage(fixture.friend, room.id, { emoji: '👨‍👩‍👧' });
  await expect(sendMessage(fixture.friend, room.id, { text: 'One more' })).rejects.toMatchObject({ status: 429, code: 'rate_limited' });
  await sendMessage(fixture.host, room.id, { text: 'Somebody else still can' });
  room = await command(fixture.host, room, 'settings', { settings: { ...room.settings, chat: false } });
  await expect(sendMessage(fixture.host, room.id, { text: 'Off' })).rejects.toMatchObject({ status: 403, code: 'chat_off' });
  // The classic interface writes the settings it knows about.
  const { chat: _, ...known } = room.settings;
  room = await command(fixture.host, room, 'settings', { settings: { ...known, queue: 'everyone' } });
  expect(room.settings).toMatchObject({ chat: false, queue: 'everyone' });
  await leaveRoom(fixture.host, room.id);
});

run('a dropped line catches up by number, up to the cap, and so does a heartbeat that asks', async () => {
  await settle();
  const room = await fixture.party();
  const line = await open(fixture.friend, room.id);
  const first = await sendMessage(fixture.host, room.id, { text: 'Before' });
  await line.next('message');
  await line.leave();
  const missed = await sendMessage(fixture.host, room.id, { text: 'While away' });
  for (const header of [false, true]) {
    const restored = await open(fixture.friend, room.id, header ? 0 : first.number!, header ? first.number! : undefined);
    expect(restored.seen.at(-1)).toMatchObject({ id: String(missed.number), data: { messages: [missed], last: missed.number, more: false } });
    expect(restored.seen.find(event => event.event === 'timeline')!.data).toMatchObject({ revision: room.revision, start: true });
    await restored.leave();
  }
  await getSql()`insert into synced_messages(room_id,kind,body) select ${room.id},'message','Filler '||n from generate_series(1,150) n`;
  const page = await readMessages(fixture.friend, room.id, String(missed.number));
  expect(page).toMatchObject({ more: true, last: page.messages.at(-1)!.number! });
  expect(page.messages).toHaveLength(100);
  expect(page.messages[0].body).toBe('Filler 1');
  const rest = await readMessages(fixture.friend, room.id, String(page.last));
  expect(rest.messages).toHaveLength(50);
  expect(rest.more).toBe(false);
  const latest = await readMessages(fixture.friend, room.id, null);
  expect(latest.messages).toHaveLength(100);
  expect(latest.messages.at(-1)!.body).toBe('Filler 150');
  const beat = await heartbeat(fixture.friend, room.id, { buffering: false, after: page.last });
  expect(beat.chat).toEqual(rest);
  expect(await heartbeat(fixture.friend, room.id, { buffering: false })).not.toHaveProperty('chat');
  await leaveRoom(fixture.host, room.id);
});

run('a message sent while a line opens arrives once, after what came before it', async () => {
  await settle();
  const room = await fixture.party();
  const line = reserveLine(fixture.friend, room.id);
  await roomState(fixture.friend, room.id);
  const early = await sendMessage(fixture.host, room.id, { text: 'Read from the table' });
  const backlog = await readMessages(fixture.friend, room.id, null);
  const late = await sendMessage(fixture.host, room.id, { text: 'Held' });
  const opened = listen(openLine(line, backlog));
  expect((await opened.next('messages')).data.messages.map((message: PartyMessage) => message.id)).toEqual([early.id]);
  expect((await opened.next('message')).data).toEqual(late);
  await leaveRoom(fixture.host, room.id);
  releaseLine(line);
});

run('whoever loses access loses the line', async () => {
  let room = await fixture.party();
  let line = await open(fixture.friend, room.id), hosts = await open(fixture.host, room.id);
  room = await command(fixture.host, room, 'kick', { userId: fixture.friend });
  expect(await line.ended()).toMatchObject({ event: 'closed', data: { reason: 'kicked' } });
  await command(fixture.host, room, 'end');
  expect(await hosts.ended()).toMatchObject({ event: 'closed', data: { reason: 'ended' } });

  room = await fixture.party();
  line = await open(fixture.friend, room.id);
  await leaveRoom(fixture.friend, room.id);
  expect((await line.ended()).data).toEqual({ reason: 'left' });

  // Friendship: seen by the host's heartbeat, or by the friend's own.
  for (const beat of [fixture.host, fixture.friend]) {
    room = await fixture.party();
    line = await open(fixture.friend, room.id);
    await getSql()`update friendships set state='pending' where ${fixture.friend}::uuid in (user_a,user_b)`;
    await roomState(beat, room.id, { buffering: false }).catch(() => {});
    expect((await line.ended()).data).toEqual({ reason: 'access' });
    await getSql()`update friendships set state='accepted' where ${fixture.friend}::uuid in (user_a,user_b)`;
  }
  room = await fixture.party();
  line = await open(fixture.friend, room.id);
  await getSql()`update users set disabled=true where id=${fixture.friend}`;
  await roomState(fixture.host, room.id, { buffering: false });
  expect((await line.ended()).data).toEqual({ reason: 'access' });
  await getSql()`update users set disabled=false where id=${fixture.friend}`;

  // Hosting another party leaves the first one to whoever is in it, and it ends when they leave as well.
  room = await fixture.party();
  line = await open(fixture.friend, room.id);
  hosts = await open(fixture.host, room.id);
  room = await fixture.party();
  expect((await line.ended()).data).toEqual({ reason: 'ended' });
  expect((await hosts.ended()).data).toEqual({ reason: 'left' });
  line = await open(fixture.friend, room.id);
  await createRoom(fixture.friend, {});
  expect((await line.ended()).data).toEqual({ reason: 'left' });

  hosts = await open(fixture.host, room.id);
  closeAllLines();
  expect((await hosts.ended()).event).toBe('restart');
  await leaveRoom(fixture.host, room.id);
});

run('somebody who keeps nothing is still heard live, and only their own messages are left out', async () => {
  await settle();
  const room = await fixture.party();
  const line = await open(fixture.host, room.id);
  const account: SessionUser = { id: fixture.friend, username: 'friend', role: 'user', email: null, settings: {} };
  await updateUserSettings(account, { social: { audience: 'friends', keepPartyMessages: false } });
  await updateUserSettings(account, { social: { audience: 'friends' } });
  const quiet = await sendMessage(fixture.friend, room.id, { text: 'Not kept' });
  expect(quiet).toMatchObject({ number: null, body: 'Not kept', second: 20 });
  expect(await line.next('message')).toEqual({ event: 'message', id: undefined, data: quiet });
  const reply = await sendMessage(fixture.host, room.id, { emoji: '🔥', target: quiet.id });
  expect(reply.target).toBe(quiet.id);
  await line.next('message');
  expect((await readMessages(fixture.host, room.id, null)).messages).toEqual([{ ...reply, target: null }]);
  expect(await hideMessage(fixture.host, room.id, quiet.id)).toEqual({ hidden: true });
  expect((await line.next('removed')).data).toEqual({ id: quiet.id });
  await updateUserSettings(account, { social: { audience: 'friends', keepPartyMessages: true } });
  expect((await sendMessage(fixture.friend, room.id, { text: 'Kept again' })).number).toBeGreaterThan(reply.number!);
  await leaveRoom(fixture.host, room.id);
});

run('the host only hides, an administrator deletes, and the rest outlives the room and the account', async () => {
  await settle();
  const room = await fixture.party();
  const line = await open(fixture.friend, room.id);
  const kept = await sendMessage(fixture.friend, room.id, { text: 'Stays' }), hidden = await sendMessage(fixture.friend, room.id, { text: 'Hidden' });
  await expect(hideMessage(fixture.friend, room.id, hidden.id)).rejects.toMatchObject({ status: 403 });
  await hideMessage(fixture.host, room.id, hidden.id);
  expect((await line.next('removed')).data).toEqual({ id: hidden.id });
  expect(await readMessages(fixture.friend, room.id, String(kept.number))).toEqual({ messages: [], last: hidden.number!, more: false });
  await expect(sendMessage(fixture.host, room.id, { emoji: '🔥', target: hidden.id })).rejects.toMatchObject({ status: 404 });
  const member: SessionUser = { ...admin, id: fixture.friend, role: 'user' };
  await expect(deleteMessage(member, kept.id)).rejects.toMatchObject({ status: 403 });
  const wrong = await sendMessage(fixture.host, room.id, { text: 'Delete me' });
  expect(await deleteMessage(admin, wrong.id)).toEqual({ deleted: true });
  await expect(deleteMessage(admin, wrong.id)).rejects.toMatchObject({ status: 404 });
  // The host deletes in their own party, and nowhere else. Nobody else in it can.
  const mine = await sendMessage(fixture.friend, room.id, { text: 'The host deletes me' });
  await expect(deleteAsHost(fixture.friend, room.id, mine.id)).rejects.toMatchObject({ status: 403 });
  expect(await deleteAsHost(fixture.host, room.id, mine.id)).toEqual({ deleted: true });
  await expect(deleteAsHost(fixture.host, room.id, mine.id)).rejects.toMatchObject({ status: 404 });
  expect(await getSql()`select 1 from synced_messages where number=${mine.number}`).toHaveLength(0);
  const [other] = await getSql()`insert into synced_messages(room_id,sender_id,kind,body) values(${crypto.randomUUID()},${fixture.friend},'message','Another party') returning number`;
  await expect(deleteAsHost(fixture.host, room.id, String(other.number))).rejects.toMatchObject({ status: 404 });
  expect(await getSql()`delete from synced_messages where number=${other.number} returning number`).toHaveLength(1);

  await leaveRoom(fixture.host, room.id);
  await getSql()`update synced_rooms set ended_at=now()-interval '8 days' where id=${room.id}`;
  await pruneTransientRecords();
  expect(await getSql()`select 1 from synced_rooms where id=${room.id}`).toHaveLength(0);
  await deleteUser(admin, fixture.friend);
  await getSql()`delete from works where id=${fixture.film}`;
  const rows = await getSql()`select body,hidden,sender_id,room_id,media_id,media_title,second from synced_messages where room_id=${room.id} order by number`;
  const same = { sender_id: null, room_id: room.id, media_id: fixture.film, media_title: 'The Fixture Film', second: 20 };
  expect([...rows]).toEqual([{ ...same, body: 'Stays', hidden: false }, { ...same, body: 'Hidden', hidden: true }]);
});

run('a heartbeat and a command send no more statements than before the line', async () => {
  const party = await partyFixture();
  try {
    let room = await party.party();
    const count = async (work: () => Promise<RoomState>) => (await countStatements(() => withRequestConfig(async () => { room = await work(); }))).length;
    const line = await open(party.friend, room.id);
    expect(await count(() => heartbeat(party.host, room.id, { buffering: false }))).toBe(17);
    expect(await count(() => heartbeat(party.friend, room.id, { buffering: false }))).toBe(18);
    expect(await count(() => heartbeat(party.friend, room.id, { buffering: false, after: 0 }))).toBe(19);
    expect(await count(() => command(party.host, room, 'pause'))).toBe(29);
    const old = room;
    for (const [action, more] of [['play', {}], ['pause', {}], ['seek', { positionSeconds: 50 }]] as const)
      expect(await count(() => command(party.host, room, action, more))).toBe(30);
    expect(await count(() => command(party.host, old, 'play', { expected: expected(old) }))).toBe(30);
    expect(await count(() => command(party.host, room, 'ready', { ready: true }))).toBe(31);
    expect(await count(() => command(party.host, room, 'settings', { settings: room.settings }))).toBe(31);
    expect(await count(() => command(party.host, room, 'policy', { policy: 'catch-up' }))).toBe(30);
    expect(await count(() => command(party.host, room, 'item', { playbackId: party.sources[0] }))).toBe(37);
    expect(await count(() => command(party.host, room, 'stop'))).toBe(28);
    expect(await count(() => joinRoom(party.friend, room.id, { revision: room.revision }))).toBe(29);
    expect(await count(() => command(party.host, room, 'kick', { userId: party.friend }))).toBe(27);
    await line.ended();
    // Two more than before: the lock, and who could have the party next.
    expect(await countStatements(() => withRequestConfig(() => leaveRoom(party.host, room.id)))).toHaveLength(5);
  } finally { await party.remove(); }
});

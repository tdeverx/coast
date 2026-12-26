import { afterEach, expect, setSystemTime, test } from 'bun:test';
import { forgetRoom, leftParty, partyPiece, partySegment, seenInParty, wholePiece, type PartyReader } from '#lib/playback/synced/transcodes.server.js';

const start = Date.parse('2026-12-26T12:00:00Z');
let revision = 0, clock = start;
const at = (ms: number) => { clock = ms; setSystemTime(new Date(ms)); };
const place = (positionSeconds: number, extra = {}) => ({ id: 'room', revision: ++revision, mediaId: 'film', mediaType: 'video' as const, positionSeconds, paused: false,
  bufferingPaused: false, updatedAt: new Date(clock).toISOString(), durationSeconds: 1200, ended: false, ...extra });
/** The piece as the transcode of one person names it. */
const piece = (user: string, number: number, extra = '') =>
  `/videos/item/hls1/main/${number}.ts?DeviceId=device-${user}&PlaySessionId=session-${user}&ApiKey=key-${user}&VideoBitrate=2872000&runtimeTicks=${number * 30_000_000}&actualSegmentLengthTicks=30000000${extra}`;
const sessionOf = (path: string) => new URL(path, 'http://x').searchParams.get('PlaySessionId')!;

function jellyfin() {
  const read: { user: string; session: string; path: string }[] = [], stopped: string[] = [], own: string[] = [], pinged: string[] = [];
  let answer = async () => new Response('piece');
  const ask = (user: string, number: number, extra = '', signal = new AbortController().signal) => partySegment({
    userId: user, mediaId: 'film', instanceId: 'jellyfin', path: piece(user, number, extra), signal,
    read: async path => { read.push({ user, session: sessionOf(path), path }); return answer(); },
    stop: async (_device, session) => { stopped.push(session); }, stopOwn: async () => { own.push(user); }, ping: async session => { pinged.push(session); },
  } satisfies PartyReader);
  return { read, stopped, own, pinged, ask, answers: (next: typeof answer) => { answer = next; }, sessions: () => [...new Set(read.map(({ session }) => session))] };
}
/** Two people who share, with the party at five minutes. */
async function pair() {
  at(start);
  const server = jellyfin(), party = place(300);
  seenInParty('ann', party); seenInParty('ben', party);
  expect(await server.ask('ann', 100)).toBeNull();
  expect(await server.ask('ben', 100)).not.toBeNull();
  expect(await server.ask('ann', 101)).not.toBeNull();
  return server;
}
afterEach(() => { forgetRoom('room'); delete process.env.COAST_PARTY_TRANSCODES; setSystemTime(); });

test('what decides how a piece is converted is in its key, and who asks is not', () => {
  const key = (path: string) => partyPiece(path)?.key;
  expect(key(piece('ann', 100))).toBe(key(piece('ben', 104)));
  expect(key(piece('ann', 100, '&TranscodeReasons=ContainerBitrateExceedsLimit'))).toBe(key(piece('ann', 100)));
  expect(key(piece('ann', 100, '&AudioStreamIndex=3'))).not.toBe(key(piece('ann', 100)));
  expect(partyPiece(piece('ann', 100))).toMatchObject({ number: 100, start: 300, length: 3 });
  expect(partyPiece('/videos/item/hls1/main/-1.mp4?runtimeTicks=0&actualSegmentLengthTicks=0')).toBeNull();
  expect(partyPiece('/videos/item/main.m3u8')).toBeNull();
});

test('two people at one quality read one transcode, and their own ones end', async () => {
  const server = await pair();
  await server.ask('ben', 101); await server.ask('ann', 102);
  expect(server.sessions()).toHaveLength(1);
  expect(server.read[0].path).not.toContain('session-');
  expect(server.read[0].path).toContain('ApiKey=key-ben');
  expect(server.own.sort()).toEqual(['ann', 'ben']);
});

test('nobody shares alone, outside a party, or once it is switched off', async () => {
  at(start);
  const server = jellyfin();
  expect(await server.ask('ann', 100)).toBeNull();
  seenInParty('ann', place(300));
  expect(await server.ask('ann', 100)).toBeNull();
  forgetRoom('room');
  process.env.COAST_PARTY_TRANSCODES = 'own';
  const party = place(300);
  seenInParty('ann', party); seenInParty('ben', party);
  expect(await server.ask('ann', 100)).toBeNull();
  expect(await server.ask('ben', 100)).toBeNull();
  expect(server.read).toHaveLength(0);
});

test('another quality or sound track is never mixed in', async () => {
  const server = await pair();
  seenInParty('eve', place(301));
  expect(await server.ask('eve', 102, '&AudioStreamIndex=3')).toBeNull();
  expect(server.sessions()).toHaveLength(1);
});

test('a piece the transcode is not near stays with the person who asks', async () => {
  const server = await pair();
  // The start of the film, which a player that opens it reads first, and one far ahead.
  expect(await server.ask('ben', 0)).toBeNull();
  expect(await server.ask('ben', 140)).toBeNull();
  expect(server.sessions()).toHaveLength(1);
  expect(server.stopped).toHaveLength(0);
});

test('a jump of the party starts one new transcode and ends the old one', async () => {
  const server = await pair(), [first] = server.sessions();
  at(start + 10_000);
  const jump = place(900);
  // One of them asks before their party has said that it jumped.
  const early = server.ask('ann', 300);
  seenInParty('ann', jump);
  expect(await early).not.toBeNull();
  expect(await server.ask('ben', 300)).not.toBeNull();
  expect(server.sessions()).toHaveLength(2);
  expect(server.stopped).toEqual([first]);
});

test('requests that arrive together wait for the piece that starts the transcode', async () => {
  at(start);
  const server = jellyfin(), party = place(300);
  for (const user of ['ann', 'ben', 'cat']) seenInParty(user, party);
  await server.ask('ann', 100);
  let arrive!: () => void;
  server.answers(() => new Promise(resolve => { arrive = () => resolve(new Response('piece')); }));
  const opening = server.ask('ben', 100), behind = server.ask('cat', 101);
  await Bun.sleep(5);
  expect(server.read).toHaveLength(1);
  server.answers(async () => new Response('piece'));
  arrive();
  expect(await opening).not.toBeNull(); expect(await behind).not.toBeNull();
  expect(server.sessions()).toHaveLength(1);
});

test('a failing transcode gives everyone their own, and rests after the second time', async () => {
  const server = await pair();
  server.answers(async () => { throw new Error('gone'); });
  expect(await server.ask('ann', 102)).toBeNull();
  expect(await server.ask('ben', 102)).toBeNull();
  expect(server.stopped).toHaveLength(1);
  server.answers(async () => new Response('piece'));
  const asked = server.read.length;
  expect(await server.ask('ann', 103)).toBeNull();
  expect(server.read).toHaveLength(asked);
  at(start + 125_000);
  const later = place(425);
  seenInParty('ann', later); seenInParty('ben', later);
  expect(await server.ask('ann', 142)).not.toBeNull();
});

test('someone who jumps away does not cancel the piece for the transcode', async () => {
  const server = await pair(), gone = new AbortController();
  gone.abort();
  expect(await server.ask('ann', 102, '', gone.signal)).not.toBeNull();
});

test('a long pause keeps the transcode, and the last one to leave ends it', async () => {
  const server = await pair(), [session] = server.sessions(), paused = place(303, { paused: true });
  for (let seconds = 2; seconds <= 90; seconds += 2) { at(start + seconds * 1000); seenInParty('ann', paused); seenInParty('ben', paused); await Bun.sleep(0); }
  expect(server.pinged.length).toBeGreaterThanOrEqual(3);
  expect(await server.ask('ann', 102)).not.toBeNull();
  expect(server.sessions()).toEqual([session]);
  leftParty('ann', 'room');
  expect(server.stopped).toHaveLength(0);
  leftParty('ben', 'room');
  expect(server.stopped).toEqual([session]);
});

test('the next film and the end of the party end the transcode', async () => {
  const server = await pair(), [session] = server.sessions();
  seenInParty('ann', place(0, { ended: true }));
  expect(server.stopped).toEqual([session]);
  expect(await server.ask('ann', 102)).toBeNull();
});

test('a piece is read to its end, and one that is far too large is refused', async () => {
  const whole = await wholePiece(new Response('piece', { status: 206, headers: { 'content-type': 'video/mp2t' } }));
  expect([whole.status, whole.headers.get('content-type'), await whole.text()]).toEqual([206, 'video/mp2t', 'piece']);
  expect(wholePiece(new Response('piece', { headers: { 'content-length': String(65 * 1024 * 1024) } }))).rejects.toThrow('too large');
});

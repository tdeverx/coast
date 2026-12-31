import { afterEach, beforeEach, expect, setSystemTime, spyOn, test } from 'bun:test';
import { laterPiece, leadAfter, pieceTiming } from '#lib/playback/timing.js';
import { newStream } from '#lib/playback/clock.server.js';
import { forgetRoom, leftParty, partyPiece, seenInParty, streamPiece, type PartyReader } from '#lib/playback/synced/transcodes.server.js';

const start = Date.parse('2026-12-26T12:00:00Z');
let revision = 0, clock = start;
const at = (ms: number) => { clock = ms; setSystemTime(new Date(ms)); };
const place = (positionSeconds: number, extra = {}) => ({ id: 'room', revision: ++revision, mediaId: 'film', mediaType: 'video' as const, positionSeconds, paused: false,
  bufferingPaused: false, updatedAt: new Date(clock).toISOString(), durationSeconds: 1200, ended: false, ...extra });
/** The piece as the transcode of one person names it. */
const piece = (user: string, number: number, extra = '') =>
  `/videos/item/hls1/main/${number}.ts?DeviceId=device-${user}&PlaySessionId=session-${user}&ApiKey=key-${user}&VideoBitrate=2872000&runtimeTicks=${number * 30_000_000}&actualSegmentLengthTicks=30000000${extra}`;
/** Three seconds of MPEG-TS as Jellyfin makes it: a clock reference, 72 pictures and some sound. `late` is what beginning with the film adds. */
const late = 4180, frame = 3754;
function film(number: number, delay = 0) {
  const packets: number[] = [], start = 900_000 + number * 270_000 + delay;
  const stamp = (mark: number, time: number) => [mark | Math.floor(time / 2 ** 30) << 1 | 1, time >> 22 & 0xff, (time >> 15 & 0x7f) << 1 | 1, time >> 7 & 0xff, (time & 0x7f) << 1 | 1];
  const add = (stream: number, time: number, reference: boolean) => {
    const adaptation = reference ? [7, 0x10, Math.floor(time / 2 ** 25), time >> 17 & 0xff, time >> 9 & 0xff, time >> 1 & 0xff, (time & 1) << 7 | 0x7e, 0] : [];
    const head = [0x47, 0x41, 0, reference ? 0x30 : 0x10, ...adaptation, 0, 0, 1, stream, 0, 0, 0x80, 0xc0, 10, ...stamp(0x30, time + 7508), ...stamp(0x10, time)];
    packets.push(...head, ...new Array(188 - head.length).fill(0xff));
  };
  for (let at = 0; at < 72; at++) { add(0xe0, start + at * frame, at === 0); if (at % 8 === 0) add(0xc0, start + at * frame - 2000, false); }
  return new Uint8Array(packets);
}
const timeOf = async (response: Response | null) => pieceTiming(new Uint8Array(await response!.arrayBuffer()))!;
const sessionOf = (path: string) => new URL(path, 'http://x').searchParams.get('PlaySessionId')!;

let runs = 0;
function jellyfin() {
  const run = ++runs;
  const asked: { user: string; session: string; path: string }[] = [], stopped: string[] = [], own: string[] = [], pinged: string[] = [];
  let answer: (number: number, session: string) => Promise<Response> = async number => new Response(film(number));
  /** What came from the party's transcode. */
  const shared = () => asked.filter(({ session }) => !session.startsWith('session-'));
  const ask = (user: string, number: number, extra = '', signal = new AbortController().signal, range: string | null = null) => streamPiece({
    userId: user, mediaId: 'film', sessionId: `${run}-${user}`, instanceId: 'jellyfin', path: piece(user, number, extra), signal, range,
    read: async path => { asked.push({ user, session: sessionOf(path), path }); return answer(partyPiece(path)!.number, sessionOf(path)); },
    stop: async (_device, session) => { stopped.push(session); }, stopOwn: async () => { own.push(user); }, ping: async session => { pinged.push(session); },
  } satisfies PartyReader);
  /** Whether that person's piece came from the party's transcode. */
  const shares = async (...what: Parameters<typeof ask>) => { const before = shared().length, response = await ask(...what); return response?.ok === true && shared().length > before && !asked.at(-1)!.session.startsWith('session-'); };
  const part = (user: string, number: number, range: string) => ask(user, number, '', undefined, range);
  return { streamOf: (user: string) => `${run}-${user}`, part, asked, shared, stopped, own, pinged, ask, shares, answers: (next: typeof answer) => { answer = next; }, sessions: () => [...new Set(shared().map(({ session }) => session))] };
}
/** Two people who share, with the party at five minutes. */
async function pair() {
  at(start);
  const server = jellyfin(), party = place(300);
  seenInParty('ann', party); seenInParty('ben', party);
  expect(await server.shares('ann', 100)).toBe(false);
  // Chrome opens every film at its start before it goes to the party's place.
  expect(await server.shares('ben', 0)).toBe(false);
  expect(await server.shares('ben', 100)).toBe(true);
  expect(await server.shares('ann', 101)).toBe(true);
  return server;
}
beforeEach(() => { delete process.env.COAST_PARTY_TRANSCODES; });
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
  expect(server.shared()[0].path).not.toContain('session-');
  expect(server.shared()[0].path).toContain('ApiKey=key-ben');
  expect(server.own.sort()).toEqual(['ann', 'ben']);
});

test('someone who joins goes straight to the shared transcode, and gets the beginning the others had', async () => {
  const server = await pair();
  // Ben asked for the beginning. For Cat, Coast made the stream itself, so nothing about it is unknown.
  seenInParty('cat', place(303));
  newStream(server.streamOf('cat'));
  const before = server.asked.length, first = await server.ask('cat', 0);
  expect(server.asked).toHaveLength(before);
  expect(new Uint8Array(await first!.arrayBuffer())).toEqual(film(0));
  expect(await server.shares('cat', 101)).toBe(true);
  expect(server.sessions()).toHaveLength(1);
  // The rest of that beginning is from memory as well.
  expect(new Uint8Array(await (await server.part('cat', 0, 'bytes=1000-'))!.arrayBuffer())).toEqual(film(0).slice(1000));
  // Another quality has a beginning of its own.
  expect(await server.shares('cat', 0, '&MaxHeight=480')).toBe(false);
  expect(server.asked.at(-1)!.session).toBe('session-cat');
});

test('nobody shares alone, outside a party, or once it is switched off', async () => {
  at(start);
  const server = jellyfin();
  expect(await server.shares('ann', 100)).toBe(false);
  seenInParty('ann', place(300));
  expect(await server.shares('ann', 100)).toBe(false);
  forgetRoom('room');
  process.env.COAST_PARTY_TRANSCODES = 'own';
  const party = place(300);
  seenInParty('ann', party); seenInParty('ben', party);
  expect(await server.shares('ann', 100)).toBe(false);
  expect(await server.shares('ben', 100)).toBe(false);
  expect(server.shared()).toHaveLength(0);
});

test('another quality or sound track is never mixed in', async () => {
  const server = await pair();
  seenInParty('eve', place(301));
  expect(await server.shares('eve', 102, '&AudioStreamIndex=3')).toBe(false);
  expect(server.sessions()).toHaveLength(1);
});

test('a piece the transcode is not near stays with the person who asks', async () => {
  const server = await pair();
  // The start of the film, which a player that opens it reads first, and one far ahead.
  expect(await server.shares('ben', 0)).toBe(false);
  expect(await server.shares('ben', 140)).toBe(false);
  expect(server.sessions()).toHaveLength(1);
  expect(server.stopped).toHaveLength(0);
});

test('a jump of the party starts one new transcode and ends the old one', async () => {
  const server = await pair(), [first] = server.sessions();
  at(start + 10_000);
  const jump = place(900);
  // One of them asks before their party has said that it jumped.
  const early = server.shares('ann', 300);
  seenInParty('ann', jump);
  expect(await early).toBe(true);
  expect(await server.shares('ben', 300)).toBe(true);
  expect(server.sessions()).toHaveLength(2);
  expect(server.stopped).toEqual([first]);
});

test('jumps soon after each other start one transcode each, never one for every person', async () => {
  const server = await pair(), everyone = ['ann', 'ben'];
  const jump = async (positionSeconds: number, number: number) => {
    const next = place(positionSeconds);
    for (const user of everyone) seenInParty(user, next);
    expect(await Promise.all(everyone.map(user => server.shares(user, number)))).toEqual([true, true]);
  };
  for (const [index, seconds] of [600, 900, 450].entries()) { at(start + 10_000 + index * 2000); await jump(seconds, seconds / 3); }
  expect(server.sessions()).toHaveLength(4);
  expect(server.stopped).toHaveLength(3);
});

test('someone who still loads the place the party just left shares that too', async () => {
  const server = await pair();
  at(start + 10_000);
  for (const user of ['ann', 'ben']) seenInParty(user, place(600));
  // The party goes on before their players have asked for anything, and those finish the jump they are in first.
  at(start + 11_000);
  const back = place(300);
  for (const user of ['ann', 'ben']) seenInParty(user, back);
  expect(await Promise.all(['ann', 'ben'].map(user => server.shares(user, 200)))).toEqual([true, true]);
  expect(await Promise.all(['ann', 'ben'].map(user => server.shares(user, 100)))).toEqual([true, true]);
  // Later it is one person's own business.
  at(start + 60_000);
  expect(await server.shares('ann', 200)).toBe(false);
});

test('whoever still lands where the party just was keeps that transcode until they have left it too', async () => {
  const server = await pair();
  const jump = (positionSeconds: number) => { const next = place(positionSeconds); for (const user of ['ann', 'ben']) seenInParty(user, next); };
  at(start + 20_000); jump(600);
  expect(await server.shares('ann', 200)).toBe(true); expect(await server.shares('ben', 200)).toBe(true);
  at(start + 22_000); jump(900);
  expect(await server.shares('ann', 300)).toBe(true);
  expect(server.stopped).toHaveLength(1);
  // Ben's player reads one more piece there before it follows.
  expect(await server.shares('ben', 201)).toBe(true);
  expect(server.sessions()).toHaveLength(3);
  expect(await server.shares('ben', 300)).toBe(true);
  expect(server.stopped).toEqual(server.sessions().slice(0, 2));
  // Someone who never follows doesn't keep it for good.
  at(start + 24_000); jump(300);
  expect(await server.shares('ann', 100)).toBe(true);
  expect(server.stopped).toHaveLength(2);
  at(start + 35_000); jump(311);
  expect(server.stopped).toHaveLength(3);
});

test('a player that also wants the piece before the first one gets it from one transcode for everyone', async () => {
  const server = await pair(), everyone = ['ann', 'ben'];
  at(start + 10_000);
  const jump = place(600);
  for (const user of everyone) seenInParty(user, jump);
  const both = (number: number) => Promise.all(everyone.map(user => server.shares(user, number)));
  expect(await both(200)).toEqual([true, true]);
  expect(await both(199)).toEqual([true, true]);
  expect(await both(200)).toEqual([true, true]); expect(await both(201)).toEqual([true, true]);
  expect(server.sessions()).toHaveLength(3);
  expect(server.stopped).toEqual(server.sessions().slice(0, 2));
  // In the middle of a piece it is somebody who is behind, and the others keep theirs.
  at(start + 30_000);
  const middle = place(901.5);
  for (const user of everyone) seenInParty(user, middle);
  expect(await both(300)).toEqual([true, true]);
  expect(await server.shares('ann', 299)).toBe(false);
  expect(server.sessions()).toHaveLength(4);
});

test('a jump ends the transcode someone had of their own before the shared piece is there', async () => {
  at(start);
  const server = jellyfin(), party = place(300);
  seenInParty('ann', party);
  await server.ask('ann', 100);
  at(start + 10_000);
  const jump = place(900);
  for (const user of ['ann', 'ben']) seenInParty(user, jump);
  await server.ask('ben', 0);
  let ended: string[] = [];
  server.answers(async number => { ended = [...server.own]; return new Response(film(number)); });
  expect(await server.shares('ann', 300)).toBe(true);
  expect(ended).toEqual(['ann']);
  await server.ask('ann', 301); await server.ask('ann', 302);
  expect(server.own).toEqual(['ann']);
});

test('requests that arrive together wait for the piece that starts the transcode', async () => {
  at(start);
  const server = jellyfin(), party = place(300);
  for (const user of ['ann', 'ben', 'cat']) seenInParty(user, party);
  await server.ask('ann', 100); await server.ask('ben', 0); await server.ask('cat', 0);
  let arrive!: () => void;
  server.answers(() => new Promise(resolve => { arrive = () => resolve(new Response(film(100))); }));
  const opening = server.shares('ben', 100), behind = server.shares('cat', 101);
  await Bun.sleep(5);
  expect(server.shared()).toHaveLength(1);
  server.answers(async number => new Response(film(number)));
  arrive();
  expect(await opening).toBe(true); expect(await behind).toBe(true);
  expect(server.sessions()).toHaveLength(1);
});

test('a failing transcode gives everyone their own, and rests after the second time', async () => {
  const server = await pair();
  server.answers(async (number, session) => { if (!session.startsWith('session-')) throw new Error('gone'); return new Response(film(number)); });
  expect(await server.shares('ann', 102)).toBe(false);
  expect(await server.shares('ben', 102)).toBe(false);
  expect(server.stopped).toHaveLength(1);
  server.answers(async number => new Response(film(number)));
  const asked = server.shared().length;
  expect(await server.shares('ann', 103)).toBe(false);
  expect(server.shared()).toHaveLength(asked);
  at(start + 125_000);
  const later = place(425);
  seenInParty('ann', later); seenInParty('ben', later);
  expect(await server.shares('ann', 142)).toBe(true);
});

test('a slow transcode stays the party\'s one', async () => {
  const server = await pair(), clock = performance.now.bind(performance);
  let late = 0;
  const slow = spyOn(performance, 'now').mockImplementation(() => clock() + late);
  server.answers(async number => { late += 7000; return new Response(film(number)); });
  try { for (const user of ['ann', 'ben', 'ann', 'ben']) expect(await server.shares(user, 101)).toBe(true); }
  finally { slow.mockRestore(); }
  expect(server.sessions()).toHaveLength(1);
  expect(await server.shares('ann', 102)).toBe(true);
});

test('someone who jumps away does not cancel the piece for the transcode', async () => {
  const server = await pair(), gone = new AbortController();
  gone.abort();
  expect(await server.shares('ann', 102, '', gone.signal)).toBe(true);
});

test('a long pause keeps the transcode, and the last one to leave ends it', async () => {
  const server = await pair(), [session] = server.sessions(), paused = place(303, { paused: true });
  for (let seconds = 2; seconds <= 90; seconds += 2) { at(start + seconds * 1000); seenInParty('ann', paused); seenInParty('ben', paused); await Bun.sleep(0); }
  expect(server.pinged.length).toBeGreaterThanOrEqual(3);
  expect(await server.shares('ann', 102)).toBe(true);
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
  expect(await server.shares('ann', 102)).toBe(false);
});

test('someone who reads on from a transcode that began with the film never goes back in time', async () => {
  at(start);
  const server = jellyfin(), party = place(0), began = new Map<string, number>();
  // As Jellyfin does it: whatever begins with the film is late by the sound's lead, and all else is not.
  server.answers(async (number, session) => {
    if (!began.has(session)) began.set(session, number);
    return new Response(film(number, began.get(session) === 0 ? late : 0));
  });
  seenInParty('ann', party); seenInParty('ben', party);
  let last = -Infinity;
  const follows = async (number: number) => {
    const { first, last: end } = await timeOf(await server.ask('ann', number));
    expect(first - last).toBeGreaterThan(0); last = end;
  };
  await follows(0); await follows(1);
  expect(server.shared()).toHaveLength(0);
  await server.ask('ben', 0); await server.ask('ben', 2);
  for (let number = 2; number < 6; number++) await follows(number);
  expect(server.shared().filter(({ user }) => user === 'ann')).toHaveLength(4);
  // Back to a transcode of their own, which Jellyfin starts in the middle of the film as well.
  began.set('session-ann', 6);
  server.answers(async (number, session) => { if (!session.startsWith('session-')) throw new Error('gone'); return new Response(film(number)); });
  await follows(6); await follows(7);
  // After a jump there is nothing to follow.
  expect((await timeOf(await server.ask('ann', 200))).first).toBe(900_000 + 200 * 270_000);
});

test('a host who watched before there was a party goes on in time', async () => {
  at(start);
  const server = jellyfin();
  server.answers(async (number, session) => new Response(film(number, session === 'session-ann' ? late : 0)));
  for (let number = 0; number < 8; number++) await server.ask('ann', number);
  expect(server.shared()).toHaveLength(0);
  const party = place(21);
  seenInParty('ann', party); seenInParty('ben', party);
  await server.ask('ben', 0); await server.ask('ben', 8);
  const next = await timeOf(await server.ask('ann', 8));
  expect(server.shared().at(-1)!.user).toBe('ann');
  expect(next.first).toBe(pieceTiming(film(7, late))!.last + frame);
});

test('someone alone goes on in time after a pause in which Jellyfin ended their transcode', async () => {
  const server = jellyfin();
  server.answers(async number => new Response(film(number, number < 9 ? late : 0)));
  let last = -Infinity;
  for (let number = 0; number < 14; number++) {
    const { first, last: end } = await timeOf(await server.ask('ann', number));
    expect(first - last).toBeGreaterThan(0); last = end;
  }
  expect(server.shared()).toHaveLength(0);
});

test('the rest of a piece comes from the transcode its beginning came from', async () => {
  const server = await pair();
  // Each transcode of a piece has its own length.
  server.answers(async (number, session) => new Response(session.startsWith('session-') ? film(number).slice(188) : film(number)));
  const whole = new Uint8Array(await (await server.ask('ann', 102))!.arrayBuffer()), rest = (await server.part('ann', 102, 'bytes=1000-'))!;
  expect(server.asked.at(-1)!.path).toBe(server.asked.at(-2)!.path);
  expect([rest.status, rest.headers.get('content-range'), rest.headers.get('content-length')]).toEqual([206, `bytes 1000-${whole.length - 1}/${whole.length}`, String(whole.length - 1000)]);
  expect(new Uint8Array(await rest.arrayBuffer())).toEqual(whole.slice(1000));
  // The same when it was someone's own transcode, and the party has a shared one by the time they ask for the rest.
  await server.ask('ann', 300);
  expect(server.asked.at(-1)!.session).toBe('session-ann');
  expect((await server.part('ann', 300, 'bytes=1000-'))!.headers.get('content-range')).toEndWith(`/${film(300).length - 188}`);
  expect(server.asked.at(-1)!.session).toBe('session-ann');
});

test('the rest of a piece has the clock of its beginning, also without a party', async () => {
  const server = jellyfin();
  server.answers(async number => new Response(film(number, number === 4 ? late : 0)));
  await server.ask('ann', 4);
  const whole = new Uint8Array(await (await server.ask('ann', 5))!.arrayBuffer());
  expect(whole).not.toEqual(film(5));
  expect(new Uint8Array(await (await server.part('ann', 5, 'bytes=376-'))!.arrayBuffer())).toEqual(whole.slice(376));
  expect(new Uint8Array(await (await server.part('ann', 5, 'bytes=376-563'))!.arrayBuffer())).toEqual(whole.slice(376, 564));
});

test('a rest that would no longer fit is refused', async () => {
  const server = jellyfin();
  await server.ask('ann', 4);
  server.answers(async number => new Response(film(number).slice(188)));
  expect((await server.part('ann', 4, 'bytes=1000-'))!.status).toBe(410);
  // Without its beginning there is nothing it could fit.
  expect((await server.part('ben', 4, 'bytes=1000-'))!.status).toBe(206);
});

test('the clock of a piece moves as a whole', () => {
  const piece = film(3), later = laterPiece(piece, late), { first, last } = pieceTiming(piece)!;
  expect(pieceTiming(later)).toEqual({ first: first + late, last: last + late, frame });
  expect(laterPiece(later, -late)).toEqual(piece);
  // Clock reference, sound and the two stamps of each picture; everything else stays as it was.
  expect(later.filter((byte, index) => byte !== piece[index]).length).toBeLessThan(700);
  expect(pieceTiming(new TextEncoder().encode('no film'))).toBeNull();
});

test('a piece only moves when it would overlap the one before it', () => {
  const next = { first: 1000, last: 2000, frame: 100 };
  expect(leadAfter(undefined, next)).toBe(0);
  expect(leadAfter({ last: 900, lead: 0 }, next)).toBe(0);
  expect(leadAfter({ last: 1400, lead: 500 }, next)).toBe(500);
  expect(leadAfter({ last: 1400, lead: 0 }, next)).toBe(500);
  expect(leadAfter({ last: 90_000, lead: 0 }, next)).toBe(0);
});

test('a part that is the whole piece is shared, and one without a clock or far too large is not', async () => {
  const server = await pair(), length = film(102).length, before = server.shared().length;
  const whole = (await server.part('ann', 102, 'bytes=0-'))!;
  expect([whole.status, whole.headers.get('content-range'), (await whole.arrayBuffer()).byteLength]).toEqual([206, `bytes 0-${length - 1}/${length}`, length]);
  expect(server.shared().length).toBe(before + 1);
  server.answers(async () => new Response('piece'));
  expect(await server.shares('ann', 103)).toBe(false);
  server.answers(async number => new Response(film(number), { headers: { 'content-length': String(65 * 1024 * 1024) } }));
  expect(await server.shares('ben', 103)).toBe(false);
});

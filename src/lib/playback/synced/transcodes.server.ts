import { withoutRequestConfig } from '#lib/server/config.js';
import { sharedResourcePath } from '#lib/sharing/policy.js';
import { inTime, knowsStream, restOf } from '../clock.server';
import { timelinePosition, type RoomState } from './model';

/**
 * People in a party whose streams would be converted the same way read one Jellyfin transcode instead of starting one each.
 * Jellyfin finds a transcode by its play session and device, so Coast gives a party's one its own names and asks for each
 * piece either there or in the person's own. Asking a transcode for a piece it isn't near makes Jellyfin start it again
 * somewhere else, for everyone who reads it: only pieces around the party's place go to the shared one, and everything
 * else, and everything that fails, stays with the person's own transcode, as outside a party.
 */
type Place = Pick<RoomState, 'id' | 'revision' | 'mediaId' | 'mediaType' | 'positionSeconds' | 'paused' | 'bufferingPaused' | 'updatedAt' | 'durationSeconds' | 'ended'>;
type Piece = { number: number; start: number; length: number; path: string; key: string };
/** One person's way to Jellyfin: their own account, so Jellyfin checks their access to every piece. */
export type PartyReader = {
  userId: string;
  mediaId: string;
  /** The stream of this one player. */
  sessionId: string;
  instanceId: string;
  /** The piece as this person's own transcode names it. */
  path: string;
  /** The part of it the player wants, as it asked. */
  range?: string | null;
  signal: AbortSignal;
  read: (path: string, signal: AbortSignal, range?: string | null) => Promise<Response>;
  stop: (deviceId: string, playSessionId: string) => Promise<void>;
  /** Ends this person's own transcode, which would otherwise go on to the end of the film. */
  stopOwn: () => Promise<void>;
  ping: (playSessionId: string) => Promise<void>;
};
type Run = {
  playSessionId: string;
  deviceId: string;
  low: number;
  lowStart: number;
  /** The furthest piece that has arrived, and where it ends. */
  done: number;
  doneEnd: number;
  startedAt: number;
  aliveAt: number;
  pinging: boolean;
  /** Settles with the first piece: a second request that overtakes it would start the transcode somewhere else. */
  first: Promise<boolean>;
};
/** Under a name of its own, which no player ever asks for, and which Coast answers from memory. */
type Opening = { path: string; bytes: Uint8Array<ArrayBuffer>; headers: Headers };
type Viewer = { reader: PartyReader; inARow: number; own: boolean };
type Group = { roomId: string; key: string; viewers: Map<string, Viewer>; run: Run | null; strikes: number; restUntil: number; openings: Map<number, Opening> };
type Room = { place: Place; people: Map<string, { at: number; joined: boolean }>; changed: Set<() => void> };

/** Heartbeats come every two seconds, but a browser holds back a hidden page to one a minute. */
const presentMs = 75_000;
/** Jellyfin drops a transcode nobody asked about for a minute. */
const pingEveryMs = 20_000, goneMs = 50_000;
/** How long a person who just jumped waits for their party to say it jumped as well. */
const settleMs = 300;
/** A slow piece is waited for: a transcode for each person instead makes a busy server slower still. */
const pieceMs = 12_000;
const restMs = 120_000;
/** Pieces past the furthest one that may still be asked for. Jellyfin starts again when a request is 24 seconds ahead. */
const ahead = 2;
/**
 * Chrome reads the beginning of a film before it goes to its place. The first pieces are kept, so that everyone who joins
 * doesn't start a transcode there for them.
 */
const openingPieces = 2, openingBytes = 8 * 1024 * 1024;
/** An administrator can let Jellyfin delete old pieces; its default keeps twelve minutes. */
const behindSeconds = 300;

// Coast is one process. Module reloads in development must find the same transcodes.
const store = Symbol.for('coast.party.transcodes');
type Shared = { rooms: Map<string, Room>; groups: Map<string, Group>; sweep?: ReturnType<typeof setInterval> };
const holder = globalThis as typeof globalThis & { [store]?: Shared };
const state: Shared = holder[store] ??= { rooms: new Map(), groups: new Map() };

/** What a piece is, or nothing when it isn't one of an MPEG-TS stream. Everything that decides how it is converted is in the key. */
export function partyPiece(path: string): Piece | null {
  const url = new URL(path, 'http://resource.invalid');
  const number = /\/hls1\/[^/]+\/(\d+)\.ts$/i.exec(url.pathname)?.[1];
  if (number === undefined) return null;
  const values: string[] = [];
  let start = NaN, length = NaN;
  for (const [name, value] of url.searchParams) {
    const key = name.toLowerCase();
    if (key === 'runtimeticks') start = Number(value) / 10_000_000;
    else if (key === 'actualsegmentlengthticks') length = Number(value) / 10_000_000;
    // Who asks and why it is converted don't change the picture.
    else if (!['playsessionid', 'deviceid', 'apikey', 'api_key', 'transcodereasons'].includes(key)) values.push(`${key}=${value}`);
  }
  if (!(start >= 0) || !(length > 0)) return null;
  const folder = url.pathname.slice(0, url.pathname.lastIndexOf('/')).toLowerCase().replaceAll('-', '');
  return { number: Number(number), start, length, path, key: `${folder}?${values.sort().join('&')}` };
}

function position(room: Room) { return timelinePosition(room.place, Date.now()); }
function roomOf(userId: string, mediaId: string) {
  let invited: Room | undefined;
  for (const room of state.rooms.values()) {
    const person = room.place.mediaId === mediaId ? room.people.get(userId) : undefined;
    if (!person || Date.now() - person.at >= presentMs) continue;
    if (person.joined) return room;
    // Their film starts loading just before they are in the party.
    invited ??= room;
  }
  return invited;
}
/** Someone read their party just now: a heartbeat, a command, or the reading before they join. */
export function seenInParty(userId: string, place: Place, joined = true) {
  if (place.ended || !place.mediaId || place.mediaType !== 'video') {
    if (state.rooms.has(place.id)) forgetRoom(place.id);
    return;
  }
  let room = state.rooms.get(place.id);
  if (!room) {
    // Off unless asked for: going on to the next episode can still stop someone's picture with it on.
    if (process.env.COAST_PARTY_TRANSCODES !== 'shared') return;
    state.rooms.set(place.id, room = { place, people: new Map(), changed: new Set() });
    // The timer outlives the request that started it and must not keep that request's settings.
    state.sweep ??= withoutRequestConfig(() => { const timer = setInterval(sweep, 10_000); timer.unref(); return timer; });
  }
  room.people.set(userId, { at: Date.now(), joined });
  if (place.revision > room.place.revision) {
    room.place = place;
    for (const tell of [...room.changed]) tell();
  }
  for (const group of state.groups.values()) if (group.roomId === place.id) keepAlive(group);
}
export function leftParty(userId: string, roomId: string) {
  state.rooms.get(roomId)?.people.delete(userId);
  tidy(roomId);
}
/** Joining a party leaves every other one. */
export function leftOtherParties(userId: string, except: string) {
  for (const id of [...state.rooms.keys()]) if (id !== except) leftParty(userId, id);
}
export function forgetRoom(roomId: string) {
  state.rooms.delete(roomId);
  tidy(roomId);
}
function sweep() {
  for (const [id, room] of [...state.rooms]) {
    for (const [userId, person] of [...room.people]) if (Date.now() - person.at >= presentMs) room.people.delete(userId);
    if (!room.people.size) state.rooms.delete(id);
    tidy(id);
  }
  if (state.rooms.size || state.groups.size) return;
  clearInterval(state.sweep);
  state.sweep = undefined;
}
/** Forget who left or went on to another film or quality; a transcode nobody is left for ends. */
function tidy(roomId: string) {
  const room = state.rooms.get(roomId);
  for (const [id, group] of [...state.groups]) {
    if (group.roomId !== roomId) continue;
    const last = [...group.viewers.values()].at(-1)?.reader;
    for (const [userId, viewer] of [...group.viewers])
      if (!room?.people.has(userId) || viewer.reader.mediaId !== room.place.mediaId) group.viewers.delete(userId);
    if (group.viewers.size) continue;
    endRun(group, last);
    state.groups.delete(id);
  }
}
function endRun(group: Group, reader = [...group.viewers.values()].at(-1)?.reader) {
  const run = group.run;
  group.run = null;
  if (run && reader) void reader.stop(run.deviceId, run.playSessionId).catch(() => { /* Jellyfin ends it by itself within a minute. */ });
}
function keepAlive(group: Group) {
  const run = group.run, reader = [...group.viewers.values()].at(-1)?.reader;
  if (!run || !reader || run.pinging || Date.now() - run.aliveAt < pingEveryMs) return;
  run.pinging = true;
  void reader.ping(run.playSessionId).then(() => { run.aliveAt = Date.now(); }, () => { /* The next heartbeat asks again. */ })
    .finally(() => { run.pinging = false; });
}

function covers(run: Run, piece: Piece) {
  return Date.now() - run.aliveAt < goneMs && piece.number >= run.low && piece.number <= run.done + ahead &&
    run.doneEnd - piece.start <= behindSeconds;
}
/** The party went somewhere this transcode is not, or it is gone. */
function outrun(run: Run, piece: Piece, place: number) {
  return Date.now() - run.aliveAt >= goneMs || place < run.lowStart - piece.length || place > run.doneEnd + piece.length * (ahead + 1);
}
function mayStart(group: Group, room: Room, piece: Piece) {
  if (group.viewers.size < 2) return false;
  const place = position(room);
  if (piece.start + piece.length * 2 < place || piece.start > place + 60) return false;
  return !group.run || outrun(group.run, piece, place) && Date.now() - group.run.startedAt > 5_000;
}
function settled(room: Room, signal: AbortSignal) {
  return new Promise<void>(resolve => {
    const done = () => { clearTimeout(timer); room.changed.delete(done); signal.removeEventListener('abort', done); resolve(); };
    const timer = setTimeout(done, settleMs);
    room.changed.add(done);
    signal.addEventListener('abort', done, { once: true });
  });
}
function strike(group: Group, run: Run) {
  if (++group.strikes < 2) return;
  group.strikes = 0;
  group.restUntil = Date.now() + restMs;
  if (group.run === run) endRun(group);
}

/** A piece of someone's video, from their party's transcode where that fits, or nothing when this isn't one. */
export async function streamPiece(reader: PartyReader): Promise<Response | null> {
  const piece = partyPiece(reader.path);
  if (!piece) return null;
  const room = roomOf(reader.userId, reader.mediaId), asked = { ...reader, number: piece.number, read: withOpenings(reader, room, piece) };
  return await restOf(asked, reader.signal) ?? (room && await fromParty(reader, room, piece)) ?? inTime(asked, reader.path, reader.signal);
}
/** Reads from Jellyfin, except for a beginning that someone in the party had before, and keeps one that nobody had yet. */
function withOpenings(reader: PartyReader, room: Room | undefined, piece: Piece): PartyReader['read'] {
  if (!room || piece.number >= openingPieces) return reader.read;
  return async (path, signal, range) => {
    const group = state.groups.get(groupId(reader, room, piece)), kept = group?.openings.get(piece.number);
    if (kept && kept.path === path) return new Response(kept.bytes, { headers: kept.headers });
    const response = await reader.read(path, signal, range);
    if (!group || kept || range || response.status !== 200 || !(Number(response.headers.get('content-length') ?? 0) <= openingBytes)) return response;
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length <= openingBytes) group.openings.set(piece.number, { path: `opening-${crypto.randomUUID()}`, bytes, headers: new Headers(response.headers) });
    return new Response(bytes, { headers: response.headers });
  };
}
const groupId = (reader: PartyReader, room: Room, piece: Piece) => `${room.place.id} ${reader.instanceId} ${piece.key}`;
/** The piece from the party's transcode, or nothing when this person should use their own. */
async function fromParty(reader: PartyReader, room: Room, piece: Piece): Promise<Response | null> {
  const id = groupId(reader, room, piece);
  let group = state.groups.get(id);
  if (!group) state.groups.set(id, group = { roomId: room.place.id, key: id, viewers: new Map(), run: null, strikes: 0, restUntil: 0, openings: new Map() });
  let viewer = group.viewers.get(reader.userId);
  if (viewer) viewer.reader = reader;
  else {
    // Another quality or sound track is another transcode.
    for (const other of state.groups.values()) if (other !== group && other.roomId === group.roomId) other.viewers.delete(reader.userId);
    group.viewers.set(reader.userId, viewer = { reader, inARow: 0, own: true });
    tidyEmpty(group);
  }
  const own = () => { viewer.inARow = 0; viewer.own = true; return null; };
  // What their player holds is unknown after a restart of Coast. One more piece of their own shows where the next has to follow.
  if (!knowsStream(reader.sessionId)) return own();
  const opening = group.openings.get(piece.number);
  if (opening) return inTime({ ...reader, number: piece.number, read: withOpenings(reader, room, piece) }, opening.path, reader.signal);
  if (Date.now() < group.restUntil) return own();
  if (group.viewers.size > 1 && !(group.run && covers(group.run, piece)) && !mayStart(group, room, piece)) {
    await settled(room, reader.signal);
    if (reader.signal.aborted) return own();
  }
  let run = group.run, opened: ((arrived: boolean) => void) | undefined;
  if (!run || !covers(run, piece)) {
    if (!mayStart(group, room, piece)) return own();
    endRun(group);
    run = group.run = {
      playSessionId: crypto.randomUUID().replaceAll('-', ''), deviceId: `coast-party-${crypto.randomUUID()}`,
      low: piece.number, lowStart: piece.start, done: piece.number - 1, doneEnd: piece.start, startedAt: Date.now(), aliveAt: Date.now(), pinging: false,
      first: new Promise(resolve => { opened = resolve; }),
    };
  } else if (!await run.first) return own();
  try {
    // Not the request's own signal: someone who jumps away must not take the transcode from the others.
    const inReach = AbortSignal.timeout(pieceMs);
    const response = await inTime({ ...reader, number: piece.number }, sharedResourcePath(reader.path, {
      providerSessionId: run.playSessionId, providerDeviceId: run.deviceId, maxBitrate: 0, mediaType: 'video',
    }), inReach, true);
    if (response.status >= 400) { await response.body?.cancel(); throw new Error('The shared transcode has no such piece.'); }
    run.aliveAt = Date.now();
    if (piece.number > run.done) { run.done = piece.number; run.doneEnd = piece.start + piece.length; }
    group.strikes = 0;
    opened?.(true);
    if (++viewer.inARow >= 2 && viewer.own) {
      viewer.own = false;
      void reader.stopOwn().catch(() => { /* Jellyfin ends it by itself. */ });
    }
    return response;
  } catch {
    opened?.(false);
    // Whoever still waits for a transcode the party has left is not a failure of the one it reads now.
    if (group.run === run) {
      if (opened) endRun(group);
      strike(group, run);
    }
    return own();
  }
}
function tidyEmpty(except: Group) {
  for (const [id, group] of [...state.groups]) if (group !== except && !group.viewers.size) { endRun(group, [...except.viewers.values()].at(-1)?.reader); state.groups.delete(id); }
}

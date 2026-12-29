import { withoutRequestConfig } from '#lib/server/config.js';
import { AppError } from '#lib/server/security/errors.js';
import type { PartyItem, PartyLineClosed, PartyMessage, PartyMessages, PartyTimeline, RoomState } from './model';

/** The part of a room that its lines follow. A `RoomState` is one, and `roomFacts` makes one from a row. */
export type RoomFacts = Pick<RoomState, 'id' | 'revision' | 'hostId' | 'mediaId' | 'mediaType' | 'edition' | 'durationSeconds' |
  'reading' | 'readingFormat' | 'positionSeconds' | 'paused' | 'bufferingPaused' | 'updatedAt' | 'ended'>;
type Line = {
  roomId: string;
  userId: string;
  openedAt: number;
  /** When this person last read the room themselves, which is where their right to be in it is checked. */
  seenAt: number;
  /** Messages sent while the line still reads what came before them; null once it is open. */
  held: PartyMessage[] | null;
  closed: PartyLineClosed | 'restart' | null;
  controller: ReadableStreamDefaultController<Uint8Array> | null;
  /** It only carries what is said, as in the party of a shared link, whose page asks for the film itself. */
  talk: boolean;
};
type Room = {
  lines: Set<Line>;
  timeline: PartyTimeline | null;
  item: PartyItem | null;
  /** The newest revision that a flagged timeline has covered. */
  seek: number;
  newest: number;
  /** Ids of messages that are not stored, so that others can still react to them. */
  unstored: Set<string>;
};

const pingMs = 25_000;
/** A line is asked for again after this, so a session that ended elsewhere cannot keep one. */
const maxAgeMs = 10 * 60_000;
/** A line whose person stopped reading the room is asked for again, so that it never outlasts their right to be there by much. */
const maxQuietMs = 90_000;
const maxLinesPerPerson = 10;
/** A reader this far behind is gone, or will do better by asking again. */
const maxWaitingBytes = 1_048_576;
const encoder = new TextEncoder();

// Coast is one process. Module reloads in development must find the same open lines.
const key = Symbol.for('coast.party.lines');
type OpenLines = { rooms: Map<string, Room>; ping?: ReturnType<typeof setInterval> };
const shared = globalThis as typeof globalThis & { [key]?: OpenLines };
const state: OpenLines = shared[key] ??= { rooms: new Map() };

export function roomFacts(row: Record<string, any>): RoomFacts {
  return {
    id: row.id, revision: row.revision, hostId: row.host_id, mediaId: row.media_id, mediaType: row.media_type,
    edition: row.edition, durationSeconds: row.duration_seconds, reading: row.reading, readingFormat: row.reading_format,
    positionSeconds: row.position_seconds, paused: row.paused, bufferingPaused: row.buffering_paused,
    updatedAt: new Date(row.updated_at).toISOString(), ended: !!row.ended_at,
  };
}
function timelineOf(room: RoomFacts, seek: boolean): PartyTimeline {
  return {
    revision: room.revision, hostId: room.hostId, mediaId: room.mediaId, positionSeconds: room.positionSeconds,
    paused: room.paused, bufferingPaused: room.bufferingPaused, updatedAt: room.updatedAt, serverTime: new Date().toISOString(),
    ...(room.mediaType === 'reading' ? { reading: room.reading } : {}), seek, start: false,
  };
}
function itemOf(room: RoomFacts): PartyItem {
  return { revision: room.revision, item: { mediaId: room.mediaId, mediaType: room.mediaType, edition: room.edition,
    durationSeconds: room.durationSeconds, readingFormat: room.readingFormat ?? null } };
}

function write(line: Line, event: string, data: unknown, number?: number | null) {
  if (!line.controller) return;
  try {
    line.controller.enqueue(encoder.encode(`event: ${event}\n${number ? `id: ${number}\n` : ''}data: ${JSON.stringify(data)}\n\n`));
    if ((line.controller.desiredSize ?? 0) <= 0) close(line, 'restart');
  } catch {
    // The reader left between two events.
    forget(line);
  }
}
function forget(line: Line) {
  line.controller = null;
  const room = state.rooms.get(line.roomId);
  if (!room?.lines.delete(line) || room.lines.size) return;
  state.rooms.delete(line.roomId);
  if (state.rooms.size) return;
  clearInterval(state.ping);
  state.ping = undefined;
}
function close(line: Line, reason: PartyLineClosed | 'restart') {
  if (line.closed) return;
  line.closed = reason;
  const { controller } = line;
  if (reason === 'restart') write(line, 'restart', {});
  else write(line, 'closed', { reason });
  forget(line);
  try { controller?.close(); } catch { /* The reader closed it first. */ }
}
function broadcast(room: Room, event: string, data: unknown, number?: number | null) {
  for (const line of [...room.lines]) if (!line.held) write(line, event, data, number);
}
function ping() {
  const now = Date.now();
  for (const room of [...state.rooms.values()]) {
    for (const line of [...room.lines]) {
      if (line.held) continue;
      if (now - line.openedAt >= maxAgeMs || now - line.seenAt >= maxQuietMs) close(line, 'restart');
      else write(line, 'ping', { number: room.newest, serverTime: new Date(now).toISOString() });
    }
  }
}

/** Take a place before reading the room, so nothing sent while it is read is missed. */
export function reserveLine(userId: string, roomId: string, talk = false): Line {
  let room = state.rooms.get(roomId);
  if (room && [...room.lines].filter(line => line.userId === userId).length >= maxLinesPerPerson)
    throw new AppError(429, 'This party is open in too many tabs.', 'too_many_lines');
  if (!room) state.rooms.set(roomId, room = { lines: new Set(), timeline: null, item: null, seek: 0, newest: 0, unstored: new Set() });
  const line: Line = { roomId, userId, openedAt: Date.now(), seenAt: Date.now(), held: [], closed: null, controller: null, talk };
  room.lines.add(line);
  // The timer outlives the request that started it and must not keep that request's settings.
  state.ping ??= withoutRequestConfig(() => {
    const timer = setInterval(ping, pingMs);
    timer.unref();
    return timer;
  });
  return line;
}
export function releaseLine(line: Line) {
  line.closed ??= 'restart';
  forget(line);
}
/** Turn a reserved place into the answer: what is on, the missed messages, then everything as it happens. */
export function openLine(line: Line, missed: PartyMessages, signal?: AbortSignal): Response {
  const room = state.rooms.get(line.roomId);
  if (line.closed || signal?.aborted || !room || !line.talk && (!room.timeline || !room.item)) {
    releaseLine(line);
    throw new AppError(409, 'This party changed while the line was opening. Try again.');
  }
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      line.controller = controller;
      room.newest = Math.max(room.newest, missed.last);
      if (!line.talk) {
        write(line, 'item', { ...room.item, revision: room.timeline!.revision });
        write(line, 'timeline', { ...room.timeline, serverTime: new Date().toISOString(), start: true });
      }
      write(line, 'messages', missed, missed.last);
      const held = line.held ?? [];
      line.held = null;
      for (const message of held) if (message.number === null || message.number > missed.last) write(line, 'message', message, message.number);
    },
    cancel() { forget(line); },
  }, new ByteLengthQueuingStrategy({ highWaterMark: maxWaitingBytes }));
  signal?.addEventListener('abort', () => forget(line), { once: true });
  return new Response(body, { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'X-Accel-Buffering': 'no' } });
}

/** Tell a room's lines what changed. A revision they already have is not sent again. */
export function publishRoom(facts: RoomFacts, seek = false) {
  const room = state.rooms.get(facts.id);
  if (!room) return;
  if (facts.ended) return closeRoom(facts.id, 'ended');
  if (room.timeline && facts.revision <= room.timeline.revision) {
    // A heartbeat can report the revision of a seek before the seek itself does.
    if (seek && facts.revision > room.seek) {
      room.seek = facts.revision;
      broadcast(room, 'timeline', { ...room.timeline, serverTime: new Date().toISOString(), seek: true });
    }
    return;
  }
  const item = itemOf(facts), changed = !room.item || JSON.stringify(room.item.item) !== JSON.stringify(item.item);
  room.timeline = timelineOf(facts, false);
  room.item = item;
  if (seek) room.seek = facts.revision;
  if (changed) broadcast(room, 'item', item);
  else broadcast(room, 'timeline', seek ? { ...room.timeline, seek } : room.timeline);
}
/** The same for a complete reading of the room, which also knows who is still in it. */
export function publishState(room: RoomState) {
  publishRoom(room);
  const joined = new Set(room.participants.filter(person => person.joined).map(person => person.userId));
  for (const line of [...state.rooms.get(room.id)?.lines ?? []]) if (!joined.has(line.userId)) close(line, 'access');
}
export function publishMessage(roomId: string, message: PartyMessage) {
  const room = state.rooms.get(roomId);
  if (!room) return;
  if (message.number !== null) room.newest = Math.max(room.newest, message.number);
  else {
    room.unstored.add(message.id);
    if (room.unstored.size > 500) room.unstored.delete(room.unstored.values().next().value!);
  }
  for (const line of [...room.lines]) {
    if (line.held) line.held.push(message);
    else write(line, 'message', message, message.number);
  }
}
export function publishRemoval(roomId: string, id: string) {
  const room = state.rooms.get(roomId);
  if (!room) return;
  for (const line of room.lines) if (line.held) line.held = line.held.filter(message => message.id !== id);
  broadcast(room, 'removed', { id });
}
export function isUnstored(roomId: string, id: string) {
  return !!state.rooms.get(roomId)?.unstored.has(id);
}

export function closeRoom(roomId: string, reason: PartyLineClosed) {
  for (const line of [...state.rooms.get(roomId)?.lines ?? []]) close(line, reason);
}
/** This person read the room just now, and was let. */
export function seenPerson(userId: string, roomId: string) {
  const now = Date.now();
  for (const line of state.rooms.get(roomId)?.lines ?? []) if (line.userId === userId) line.seenAt = now;
}
export function closePerson(userId: string, roomId: string, reason: PartyLineClosed) {
  for (const line of [...state.rooms.get(roomId)?.lines ?? []]) if (line.userId === userId) close(line, reason);
}
/** Joining a party leaves every other one. */
export function closeOthers(userId: string, except: string) {
  for (const id of [...state.rooms.keys()]) if (id !== except) closePerson(userId, id, 'left');
}
/** An open line is a request that never ends, and would hold up a stopping server. */
export function closeAllLines() {
  for (const room of [...state.rooms.values()]) for (const line of [...room.lines]) close(line, 'restart');
}

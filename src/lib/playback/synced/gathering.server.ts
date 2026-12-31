import { inSyncSeconds, tooFarSeconds } from './model';

/**
 * Who a party waits for, and where it goes on. When someone loads or falls behind, everybody stops, goes back to the place
 * of the one furthest behind, and goes on together. Someone who joins while it plays comes to the party's place, and nobody
 * waits for them until they are there. The same goes for someone who was away, and for a line that stays too slow.
 */
type Person = {
  at: number;
  /** When their player was at `position`. A busy server can get to what they said seconds later. */
  measured: number;
  /** Where their player was, and the revision of the timeline it had seen. Older browsers don't say. */
  position: number | null;
  revision: number;
  /** Not there yet, so the others play on. */
  coming: boolean;
  /** Since when they stand at the party's place, while they are still coming. */
  thereSince: number;
  /** Their line stopped the party again and again: until then nobody waits for them. */
  aloneUntil: number;
  stops: number[];
  /** They should ask for a lower bitrate of their own. */
  lower: boolean;
};
export type Here = { userId: string; buffering: boolean; unavailable: boolean };
export type Now = { revision: number; positionSeconds: number; paused: boolean; waiting: boolean };

/** A player often loads once more just after it arrived. Only someone who stayed there this long is waited for. */
const arrivesMs = 5_000;
/** No older than this is believed, whatever a device says about when that was. */
const lateMs = 10_000;
const freshMs = 4_000, awayMs = 15_000;
/** So many stops within this time are a line that is too slow for what it gets. */
const stopsMs = 180_000, stopsKept = 3, aloneMs = 300_000;
const forgottenMs = 3_600_000;

// Coast is one process. Module reloads in development must find the same people.
const store = Symbol.for('coast.party.gathering');
const holder = globalThis as typeof globalThis & { [store]?: Map<string, Map<string, Person>> };
const rooms = holder[store] ??= new Map();
/** When somebody last chose another place. Everyone loads after that, and it says nothing about their lines. */
const moved = new Map<string, number>();
const settlesMs = 10_000;
export function movedParty(roomId: string) { moved.set(roomId, Date.now()); }

function personOf(roomId: string, userId: string) {
  let people = rooms.get(roomId);
  if (!people) {
    for (const [id, others] of rooms) if ([...others.values()].every(({ at }) => Date.now() - at > forgottenMs)) forgetGathering(id);
    rooms.set(roomId, people = new Map());
  }
  let person = people.get(userId);
  if (!person) people.set(userId, person = { at: Date.now(), measured: Date.now(), position: null, revision: -1, coming: false, thereSince: 0, aloneUntil: 0, stops: [], lower: false });
  return person;
}
/** Someone is in the party. `midway` when it already plays without them. */
export function cameIn(roomId: string, userId: string, midway: boolean) {
  const person = personOf(roomId, userId);
  Object.assign(person, { at: Date.now(), position: null, revision: -1, coming: midway, thereSince: 0 });
}
export function wentOut(roomId: string, userId: string) {
  const people = rooms.get(roomId);
  if (people?.delete(userId) && !people.size) rooms.delete(roomId);
}
export function forgetGathering(roomId: string) { rooms.delete(roomId); moved.delete(roomId); }
/** A heartbeat said where a player is. */
export function heardFrom(roomId: string, userId: string, said: { positionSeconds?: number; revision?: number; measuredAt?: number }) {
  const person = personOf(roomId, userId), now = Date.now();
  // Asleep, or without a line: the party went on, and they come to it like someone new.
  if (now - person.at > awayMs) person.coming = true;
  person.at = now; person.measured = Math.min(now, Math.max(now - lateMs, said.measuredAt ?? now)); person.position = said.positionSeconds ?? null; person.revision = said.revision ?? -1;
}
/** Another title, or their own lower bitrate: what stopped them before no longer counts. */
export function startAfresh(roomId: string, userId?: string) {
  for (const [id, person] of rooms.get(roomId) ?? []) if (!userId || id === userId) { person.stops = []; if (!userId) Object.assign(person, { coming: false, aloneUntil: 0 }); }
}
export function comingAlong(roomId: string, userId: string) {
  const person = rooms.get(roomId)?.get(userId);
  return !!person && (person.coming || person.aloneUntil > Date.now());
}
export function needsLower(roomId: string, userId: string) { return !!rooms.get(roomId)?.get(userId)?.lower; }

export type Gathered = { waits: boolean; awaited?: string[]; positionSeconds?: number };
function stopped(person: Person) {
  const now = Date.now();
  person.stops = [...person.stops.filter(at => now - at < stopsMs), now];
  if (person.stops.length < stopsKept) return;
  person.stops = [];
  // The others play on while this person changes to their own stream.
  person.coming = true;
  if (!person.lower) person.lower = true;
  else person.aloneUntil = now + aloneMs;
}
/** Whether the party waits, for whom, and the place it goes back to when it begins to. */
export function gather(roomId: string, here: Here[], now: Now): Gathered {
  if (!here.length) return { waits: false };
  const able = here.filter(person => !person.unavailable).map(({ userId, buffering }) => {
    const person = personOf(roomId, userId);
    const since = Date.now() - person.at, runs = !now.waiting && !now.paused && !buffering;
    // They played on since their player was there, also while what they said waited for its turn. Taken for where they are now, a busy server
    // would find them behind and send everybody back.
    const place = person.position !== null && person.revision === now.revision && since < freshMs ? person.position + (runs ? (Date.now() - person.measured) / 1000 : 0) : null;
    const behind = place === null ? null : now.positionSeconds - place;
    if (person.coming) {
      if (buffering || behind !== null && Math.abs(behind) > inSyncSeconds) person.thereSince = 0;
      else if (behind !== null) person.thereSince ||= Date.now();
      if (person.thereSince && (now.waiting || now.paused || Date.now() - person.thereSince >= arrivesMs)) { person.coming = false; person.thereSince = 0; }
    }
    // Too far to take the others back: they come to the party instead.
    else if (!person.coming && !now.waiting && !now.paused && behind !== null && behind > tooFarSeconds) person.coming = true;
    return { userId, person, buffering, place, behind, along: !person.coming && person.aloneUntil <= Date.now() };
  });
  // Nobody left who can play.
  if (!able.length) return { waits: true, awaited: here.map(({ userId }) => userId) };
  const along = able.filter(one => one.along), there = able.filter(one => one.person.thereSince), waited = along.length ? along : there.length ? there : able;
  if (now.waiting) {
    // Go on once everybody has what they need and stands at the same place. A browser that doesn't say where it is is believed.
    const missing = waited.filter(one => one.buffering || one.person.position !== null && (one.behind === null || Math.abs(one.behind) > inSyncSeconds));
    return missing.length ? { waits: true, awaited: missing.map(({ userId }) => userId) } : { waits: false };
  }
  const late = waited.filter(one => one.buffering || !now.paused && one.behind !== null && one.behind > inSyncSeconds);
  if (!late.length) return { waits: false };
  // When all of them load at once it is not one person's line.
  if (!now.paused && late.length < waited.length && Date.now() - (moved.get(roomId) ?? 0) > settlesMs) for (const { person } of late) stopped(person);
  const places = late.flatMap(one => one.behind !== null && one.behind <= tooFarSeconds ? [one.place!] : []);
  return { waits: true, awaited: late.map(({ userId }) => userId), positionSeconds: Math.max(0, Math.min(now.positionSeconds, ...places)) };
}

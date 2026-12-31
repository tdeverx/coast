// What is worth knowing of a party for its page. No looks in here.
import type { NoteContent } from 'coastal';
import type { PartyMessage, RoomState } from '#lib/playback/synced/model.js';

/** What each one felt last about what is on, by their id. What they felt about something said belongs to the chat. */
export function feltBy(messages: readonly Pick<PartyMessage, 'kind' | 'target' | 'userId' | 'body'>[]): Map<string, string> {
  const felt = new Map<string, string>();
  for (const { kind, target, userId, body } of messages) if (kind === 'reaction' && !target && userId) felt.set(userId, body);
  return felt;
}

type Checked = Pick<RoomState, 'mediaType' | 'settings' | 'participants'>;
type Held = Checked & Pick<RoomState, 'paused' | 'bufferingPaused'>;
/** Still has to say they are ready, in a party that asks. Nobody is asked about a book. */
export const unready = ({ mediaType, settings, participants }: Checked, userId: string) => mediaType !== 'reading' && settings.readyCheck && participants.some((one) => one.userId === userId && one.joined && !one.ready);
/** The word under someone's face. What everyone waits for goes before who the host is. */
export function lineOf(userId: string, hostId: string, room?: Held) {
  const late = room && awaited(room).find((one) => one.userId === userId);
  return late ? missesOf(late, room) : room && unready(room, userId) ? 'Not ready' : userId === hostId ? 'Host' : undefined;
}
/** Who everyone waits for right now. On pause it is nobody: that is what somebody wanted. */
const awaited = ({ paused, bufferingPaused, participants }: Held) => (bufferingPaused && !paused ? participants.filter((one) => one.joined && one.awaited) : []);
/** What is missing until it goes on. Whoever has everything but isn't at the same place yet is on their way there. */
const missesOf = (person: RoomState['participants'][number], room: Checked) => { const doing = doingOf(person, room); return doing === 'Ready' ? 'Catching up' : doing; };
/** The first of them, and how many more. */
export const and = (names: string[]) => (names.length < 3 ? names.join(' and ') : `${names[0]} and ${names.length - 1} others`);
/** Says who everyone waits for, over the film as well. You are asked for your own yes by `readyNote`. */
export function waitNote(room: Held, me: string): NoteContent | undefined {
  const late = awaited(room).filter((one) => one.userId !== me || !unready(room, me)), others = late.filter(({ userId }) => userId !== me), who = others.length ? others : late;
  // Alone in it nobody waits for anybody.
  if (!who.length || room.participants.filter(({ joined }) => joined).length < 2) return;
  const misses = new Set(who.map((one) => missesOf(one, room)));
  return { id: 'party-waits', title: others.length ? `Waiting for ${and(others.map(({ username }) => username))}` : 'Everyone waits for you', line: misses.size === 1 ? [...misses][0] : undefined, faces: who.map(({ username, avatar }) => ({ name: username, art: avatar ?? undefined })) };
}
/** How someone is doing, in a word or two. */
export function doingOf(person: RoomState['participants'][number], room: Checked): string {
  const reads = room.mediaType === 'reading';
  if (!person.joined) return 'Invited';
  if (!person.online) return 'Connection lost';
  if (person.unavailable) return reads ? 'Can’t read this' : 'Can’t play this';
  if (person.buffering) return 'Loading';
  return unready(room, person.userId) ? 'Not ready' : 'Ready';
}
/** How far this player is from where the party is, in seconds. Nothing when it does not play here. by hand: a quarter of a second is what nobody notices */
export const apartSays = (seconds: number | null) => (seconds === null ? 'Not playing here' : seconds < 0.25 ? 'Together' : `${seconds.toFixed(1)} s apart`);
/** Someone's own timing against the party's. */
export const aheadSays = (seconds: number) => (seconds ? `${Math.abs(seconds).toFixed(1)} s ${seconds > 0 ? 'ahead' : 'behind'}` : 'With everyone');
/** The same beside its name, where there is little room. */
export const aheadShort = (seconds: number) => `${seconds > 0 ? '+' : seconds < 0 ? '−' : ''}${Math.abs(seconds).toFixed(1)} s`;
/** Asks whoever has not said so yet, over the film as well. */
export const readyNote = (id: string, run: () => void): NoteContent => ({ id: `ready-${id}`, icon: 'party', title: 'Ready?', line: 'It starts once everyone is', actions: [{ text: 'I’m ready', icon: 'check', tone: 'success', run }] });

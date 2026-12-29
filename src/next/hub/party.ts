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
/** Still has to say they are ready, in a party that asks. Nobody is asked about a book. */
export const unready = ({ mediaType, settings, participants }: Checked, userId: string) => mediaType !== 'reading' && settings.readyCheck && participants.some((one) => one.userId === userId && one.joined && !one.ready);
/** The word under someone's face. What everyone waits for goes before who the host is. */
export const lineOf = (userId: string, hostId: string, room?: Checked) => (room && unready(room, userId) ? 'Not ready' : userId === hostId ? 'Host' : undefined);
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

/** The songs of a party after one was moved or taken out. The one that plays stays the one that plays, also when it is in there twice. */
export function requeued(queue: readonly string[], queueIndex: number, at: number, to: 'up' | 'down' | 'out'): { queue: string[]; queueIndex: number } | undefined {
  const next = [...queue], other = at + (to === 'up' ? -1 : 1);
  if (to === 'out') {
    if (at === queueIndex || !(at in next)) return;
    next.splice(at, 1);
    return { queue: next, queueIndex: at < queueIndex ? queueIndex - 1 : queueIndex };
  }
  if (!(at in next) || !(other in next)) return;
  [next[at], next[other]] = [next[other]!, next[at]!];
  return { queue: next, queueIndex: queueIndex === at ? other : queueIndex === other ? at : queueIndex };
}

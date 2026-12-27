// What is worth knowing of a party for its page. No looks in here.
import type { PartyMessage } from '#lib/playback/synced/model.js';

/** What each one felt last about what is on, by their id. What they felt about something said belongs to the chat. */
export function feltBy(messages: readonly Pick<PartyMessage, 'kind' | 'target' | 'userId' | 'body'>[]): Map<string, string> {
  const felt = new Map<string, string>();
  for (const { kind, target, userId, body } of messages) if (kind === 'reaction' && !target && userId) felt.set(userId, body);
  return felt;
}

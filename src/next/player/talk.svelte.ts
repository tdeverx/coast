// What is said and felt in the party you are in, for the chat. Where that party is comes from outside: one of this Coast, or the one of a shared link.
import { untrack } from 'svelte';
import type { ChatLine, Felt, Who } from 'coastal';
import { isSyncHost, partyLine, sayInParty, syncedPlayer } from '#lib/playback/synced/client.svelte.js';
import type { PartyMessage } from '#lib/playback/synced/model.js';
import { api } from '#lib/ui/client.js';
import { asker } from '../ask.svelte';
import { told } from '../notes/told';

/** A reaction to what is on rises only this fresh, in ms. Older ones were for a moment that has passed. */
const FRESH = 10_000;

/** A party to talk in. */
export type Place = {
  /** Which one it is, while there is one and its chat is on. */
  readonly id: string | undefined;
  readonly messages: PartyMessage[];
  /** Whose words are yours. */
  readonly me: string | undefined;
  /** What someone looks like and is called here, when that is not only the name that came with it. */
  who: (id: string | null) => Partial<Who> | undefined;
  say: (what: { text: string } | { emoji: string; target?: string }) => Promise<void>;
  /** Whoever looks can take this away. */
  removes: (message: PartyMessage) => boolean;
  remove: (id: string) => Promise<unknown>;
};
/** The party you are in on this Coast. `me` is the id of whoever looks. `rules`: they look after people here, so they can take away what Coast keeps of any party. A host can in their own. */
export const partyHere = (me: () => string | undefined, rules: () => boolean = () => false): Place => ({
  get id() { return syncedPlayer.room && syncedPlayer.room.settings.chat !== false ? syncedPlayer.room.id : undefined; },
  get messages() { return partyLine.messages; },
  get me() { return me(); },
  who: (id) => { const one = syncedPlayer.room?.participants.find(({ userId }) => userId === id); return one && { art: one.avatar ?? undefined }; },
  say: sayInParty,
  removes: ({ number }) => isSyncHost() || (number !== null && rules()),
  remove: async (id) => { await api(isSyncHost() ? `synced/${syncedPlayer.room!.id}/messages/${id}` : `admin/party-messages/${id}`, {}, 'DELETE'); partyLine.messages = partyLine.messages.filter((message) => message.id !== id); },
});

export class Talk {
  constructor(private at: Place) {
    // A reaction to what is on the screen rises once, when it comes in.
    $effect(() => {
      const fresh: Felt[] = [];
      for (const message of this.at.messages) {
        if (message.kind !== 'reaction' || message.target || this.#risen.has(message.id)) continue;
        this.#risen.add(message.id);
        if (Date.now() - Date.parse(message.createdAt) < FRESH) fresh.push({ id: message.id, sign: message.body, from: this.#who(message) });
      }
      if (fresh.length) untrack(() => { this.felt = [...this.felt, ...fresh]; });
    });
    // Another party starts anew.
    $effect(() => { void this.party; return () => { this.felt = []; this.#risen.clear(); }; });
  }
  #risen = new Set<string>();
  /** Which party it is, while there is one to talk in. The host can turn its chat off. */
  readonly party = $derived.by(() => this.at.id);
  /** Who said it. Nobody means you. Someone whose account is gone has no name any more. */
  #who({ userId, username }: Pick<PartyMessage, 'userId' | 'username'>): Who | undefined {
    if (userId && userId === this.at.me) return;
    return { name: username || 'Someone', ...this.at.who(userId) };
  }
  /** Everything said, the newest last, each with what others felt about it. */
  readonly lines = $derived.by((): ChatLine[] => {
    const about = new Map<string, NonNullable<ChatLine['signs']>>();
    for (const message of this.at.messages) {
      if (message.kind !== 'reaction' || !message.target) continue;
      const signs = about.get(message.target) ?? [], had = signs.find(({ sign }) => sign === message.body), by = this.#who(message);
      if (had) { had.count += 1; had.by?.push(by); } else signs.push({ sign: message.body, count: 1, by: [by] });
      about.set(message.target, signs);
    }
    return this.at.messages.filter(({ kind }) => kind === 'message').map((message) => ({ id: message.id, text: message.body, from: this.#who(message), signs: about.get(message.id), removes: this.at.removes(message) }));
  });
  felt = $state.raw<Felt[]>([]);

  send = (text: string) => void this.at.say({ text }).catch((cause) => told.failed('Your message', cause));
  /** To what is on the screen, or to something said. */
  react = (sign: string, line?: ChatLine) => void this.at.say({ emoji: sign, target: line?.id }).catch((cause) => told.failed('Your reaction', cause));
  /** Takes something said away for everyone, and from what Coast keeps. Nobody gets it back, so it is asked first. */
  remove = ({ id, text, from }: ChatLine) => {
    asker.now = { title: 'Delete this message?', message: `${from ? `${from.name} said` : 'You said'} “${text}”. It goes for everyone. This can’t be undone.`, yes: 'Delete', danger: true,
      run: () => void this.at.remove(id).catch((cause) => told.failed('Deleting it', cause)) };
  };
  gone = ({ id }: Felt) => { this.felt = this.felt.filter((one) => one.id !== id); };
}

// What is said and felt in the party you are in, for the chat. It reads the party's open line and says things through Coast.
import { untrack } from 'svelte';
import type { ChatLine, Felt, Who } from 'coastal';
import { isSyncHost, partyLine, sayInParty, syncedPlayer } from '#lib/playback/synced/client.svelte.js';
import type { PartyMessage } from '#lib/playback/synced/model.js';
import { api } from '#lib/ui/client.js';
import { asker } from '../ask.svelte';
import { told } from '../notes/told';

/** A reaction to what is on rises only this fresh, in ms. Older ones were for a moment that has passed. */
const FRESH = 10_000;

export class Talk {
  /** `me` is the id of whoever looks. `rules`: they look after people here, so they can take away what Coast keeps of any party. A host can in their own. */
  constructor(private me: () => string | undefined, private rules: () => boolean = () => false) {
    // A reaction to what is on the screen rises once, when it comes in.
    $effect(() => {
      const fresh: Felt[] = [];
      for (const message of partyLine.messages) {
        if (message.kind !== 'reaction' || message.target || this.#risen.has(message.id)) continue;
        this.#risen.add(message.id);
        if (Date.now() - Date.parse(message.createdAt) < FRESH) fresh.push({ id: message.id, sign: message.body, from: this.#who(message) });
      }
      if (fresh.length) untrack(() => { this.felt = [...this.felt, ...fresh]; });
    });
    // Another party starts anew.
    $effect(() => { void syncedPlayer.room?.id; return () => { this.felt = []; this.#risen.clear(); }; });
  }
  #risen = new Set<string>();
  /** Which party it is, while there is one to talk in. The host can turn its chat off. */
  readonly party = $derived(syncedPlayer.room && syncedPlayer.room.settings.chat !== false ? syncedPlayer.room.id : undefined);
  /** Who said it. Nobody means you. Someone whose account is gone has no name any more. */
  #who({ userId, username }: Pick<PartyMessage, 'userId' | 'username'>): Who | undefined {
    if (userId && userId === this.me()) return;
    return { name: username ?? 'Someone', art: syncedPlayer.room?.participants.find((person) => person.userId === userId)?.avatar ?? undefined };
  }
  /** Everything said, the newest last, each with what others felt about it. */
  readonly lines = $derived.by((): ChatLine[] => {
    const about = new Map<string, NonNullable<ChatLine['signs']>>();
    for (const message of partyLine.messages) {
      if (message.kind !== 'reaction' || !message.target) continue;
      const signs = about.get(message.target) ?? [], had = signs.find(({ sign }) => sign === message.body), by = this.#who(message);
      if (had) { had.count += 1; had.by?.push(by); } else signs.push({ sign: message.body, count: 1, by: [by] });
      about.set(message.target, signs);
    }
    return partyLine.messages.filter(({ kind }) => kind === 'message').map((message) => ({ id: message.id, text: message.body, from: this.#who(message), signs: about.get(message.id), removes: isSyncHost() || (message.number !== null && this.rules()) }));
  });
  felt = $state.raw<Felt[]>([]);

  send = (text: string) => void sayInParty({ text }).catch((cause) => told.failed('Your message', cause));
  /** To what is on the screen, or to something said. */
  react = (sign: string, line?: ChatLine) => void sayInParty({ emoji: sign, target: line?.id }).catch((cause) => told.failed('Your reaction', cause));
  /** Takes something said away for everyone, and from what Coast keeps. Nobody gets it back, so it is asked first. */
  remove = ({ id, text, from }: ChatLine) => {
    asker.now = { title: 'Delete this message?', message: `${from ? `${from.name} said` : 'You said'} “${text}”. It goes for everyone. This can’t be undone.`, yes: 'Delete', danger: true,
      run: () => void api(isSyncHost() ? `synced/${syncedPlayer.room!.id}/messages/${id}` : `admin/party-messages/${id}`, {}, 'DELETE').then(() => { partyLine.messages = partyLine.messages.filter((message) => message.id !== id); }, (cause) => told.failed('Deleting it', cause)) };
  };
  gone = ({ id }: Felt) => { this.felt = this.felt.filter((one) => one.id !== id); };
}

// What Coast looks up for the badges someone placed, for every card that is there, 60 at most a time. Nobody who placed none of them asks for anything.
import { createSubscriber } from 'svelte/reactivity';
import { askedBadges, type CardFacts, type CardFactsAnswer } from '#lib/card-facts.js';
import { api } from '#lib/ui/client.js';
import { syncedPlayer } from '#lib/playback/synced/client.svelte.js';
import { player } from '#lib/playback/client.svelte.js';
import { createSocialEnrichment } from '#lib/ui/social-enrichment.js';
import type { Room } from '../hub/going.svelte';
import type { BadgeId } from './badges';
import { places } from './places.svelte';

const id = /^[0-9a-f-]{36}$/;
/** by hand: how often the parties are read, in ms. The hub does it as often */
const EVERY = 30_000;

class Told {
  #of = $state.raw<Record<string, CardFacts>>({});
  #shown = new Map<string, number>();
  #scope = '';
  #waits = false;
  #wants = $derived(askedBadges.filter((badge) => places.placed.has(badge)));
  #asks = createSocialEnrichment<CardFacts>((ids, signal) => api<CardFactsAnswer>(`cards?${new URLSearchParams({ want: this.#wants.join(','), ids: ids.join(',') })}`, undefined, 'GET', { signal }), (value) => { this.#of = value; });
  of = (one: string): CardFacts | undefined => this.#of[one];
  /** A card is there, and a badge of its kind needs something looked up. `scope` changes when what was known is no longer true. Gives back what takes it away. */
  show(one: string, scope: string) {
    if (!id.test(one)) return;
    this.#shown.set(one, (this.#shown.get(one) ?? 0) + 1);
    this.#scope = `${scope}:${this.#wants.join()}`;
    this.#ask();
    return () => { const many = this.#shown.get(one)! - 1; if (many) this.#shown.set(one, many); else this.#shown.delete(one); this.#ask(); };
  }
  /** All the cards of a page come at once, so they are one question. */
  #ask() {
    if (this.#waits) return;
    this.#waits = true;
    queueMicrotask(() => { this.#waits = false; this.#asks.update({ scope: this.#scope, ids: [...this.#shown.keys()], active: this.#shown.size > 0 }); });
  }
}
export const told = new Told();
export const looksUp = (badge: BadgeId) => (askedBadges as readonly BadgeId[]).includes(badge);

/** The minute it is, for what says when something ends. Only ticks while someone looks at it. */
const ticks = createSubscriber((update) => {
  // Right as the next one begins, so everything that says a time goes on together.
  let clock: ReturnType<typeof setTimeout>;
  const next = () => { clock = setTimeout(() => { update(); next(); }, 60_000 - (Date.now() % 60_000)); };
  next();
  return () => clearTimeout(clock);
});
export const minute = () => { ticks(); return new Date(Math.floor(Date.now() / 60_000) * 60_000); };

class Playing {
  #part = $state.raw<{ id: string; of: string[] }>();
  #asked = '';
  /** What the player is on is this title, or a part of it, like an episode of a show. */
  on = (one: string) => {
    const now = player.session?.mediaId;
    return !!now && (now === one || (this.#part?.id === now && this.#part.of.includes(one)));
  };
  /** Finds out what it is a part of, for cards of something that is never played itself. */
  look() {
    const now = player.session?.mediaId;
    if (!now || this.#asked === now) return;
    this.#asked = now;
    void api<{ ids: string[] }>(`cards/${now}/parents`, undefined, 'GET').then(({ ids }) => { if (this.#asked === now) this.#part = { id: now, of: ids }; }, () => { if (this.#asked === now) this.#asked = ''; });
  }
}
export const playing = new Playing();

class Parties {
  #rooms = $state.raw<Room[]>([]);
  #seen = 0;
  #clock = 0;
  #read = () => { if (!document.hidden) void api<Room[]>('synced', undefined, 'GET').then((rooms) => { this.#rooms = rooms; }, () => {}); };
  /** A card is there that would say so. */
  show() {
    if (!this.#seen++) { this.#read(); this.#clock = window.setInterval(this.#read, EVERY); }
    return () => { if (!--this.#seen) { clearInterval(this.#clock); this.#rooms = []; } };
  }
  /** The party that has this on and that you are asked to, while you are in none. */
  of = (one: string) => (syncedPlayer.room ? undefined : this.#rooms.find(({ joined, playingItem }) => !joined && (playingItem?.id === one || playingItem?.showId === one)));
}
export const parties = new Parties();

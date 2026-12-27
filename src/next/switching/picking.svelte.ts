// Picking who is watching: who is looked at, who is asked for a PIN, and going in. The way in and the sidebar use this same one.
import type { WhoIsThere, Watcher } from '#lib/server/auth/arrival.server.js';
import { api, message } from '#lib/ui/client.js';

export type Went = { to: string; choosing: boolean; fresh: boolean };
/** Goes in as someone in the home. Only the server says who may, so a PIN is only ever checked there. */
export const goInAs = (id: string, pin?: string, next?: string) => api<Went>('sign-in/who', { id, pin, next });
export const readWho = () => api<WhoIsThere>('sign-in/who', undefined, 'GET');

export class Picking {
  /** Asked for. */
  open = $state(false);
  /** Still drawn, while it makes way for the page. */
  there = $state(false);
  /** Who is looked at. */
  front = $state('');
  /** A press asked for the PIN, so it can be typed at once. */
  asking = $state(false);
  wrong = $state<string>();
  busy = $state(false);
  known = $state.raw<WhoIsThere>();

  constructor(private hands: {
    /** They are in, and the server has said where they go. */
    in: (went: Went, who: Watcher) => unknown;
    /** Only their own account opens this one. */
    account: (username: string) => unknown;
    /** Where they go from here. */
    next?: () => string | undefined;
  }) {}
  readonly people = $derived(this.known?.people ?? []);
  readonly person = $derived(this.people.find(({ id }) => id === this.front) ?? this.people[0]);
  readonly me = $derived(this.known?.me ?? '');
  /** You are you already, so nobody asks again. */
  #self = (id: string) => !this.known?.choosing && id === this.me;
  locked = (id: string) => !this.#self(id) && !!this.people.find((one) => one.id === id)?.lock;
  readonly faces = $derived(this.people.map((one) => ({ id: one.id, name: one.name, face: one.face, lock: this.locked(one.id) })));
  /** Everyone has a picture of their own behind them. It is one Coast features, so it says nothing about what they watch. */
  readonly art = $derived.by(() => { const arts = this.known?.arts ?? [], at = this.people.findIndex(({ id }) => id === this.front); return arts.length ? arts[Math.max(0, at) % arts.length] : undefined; });
  readonly line = $derived(this.wrong ?? (this.locked(this.front) ? 'Enter PIN' : this.person?.account ? 'Asks for their password' : undefined));

  /** Everyone there is, with who is in now in the middle. */
  take(known: WhoIsThere) { this.known = known; this.front = known.me; this.asking = false; this.wrong = undefined; }
  look = (id: string) => { if (id === this.front || this.busy) return; this.front = id; this.asking = false; this.wrong = undefined; };
  /** A press on a face only looks at someone, and a PIN can be typed at once. */
  meet = (id: string) => { this.look(id); this.asking = this.locked(id); };
  #enter = async (pin?: string) => {
    const who = this.person;
    if (!who || this.busy) return;
    this.busy = true; this.wrong = undefined;
    try { await this.hands.in(await goInAs(who.id, pin, this.hands.next?.()), who); } catch (cause) { this.wrong = message(cause); } finally { this.busy = false; }
  };
  /** The button. */
  go = () => { const who = this.person; if (!who) return; if (this.#self(who.id)) return this.leave(); if (who.account) return this.hands.account(who.account); return this.#enter(); };
  check = (pin: string) => this.#enter(pin);
  /** Back to the page someone was on. */
  leave = () => { this.asking = false; this.wrong = undefined; this.front = this.me; this.open = false; };
  /** It is out of sight. */
  gone = () => { this.there = false; };
}

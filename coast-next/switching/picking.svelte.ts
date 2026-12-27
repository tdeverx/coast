// Picking who you are on the whole screen: who is looked at, who is asked for a PIN, and going in. Every idea shows this same one.
import { tick } from 'svelte';
import { from, type Title } from '../for-you/media';
import type { Hub } from '../hub/sidebar.svelte';
import { people, start, unlock } from '../hub/people';
import { episode, film, type Item } from '../player/playback.svelte';

export const takes = [
  { id: 'focus', name: 'Focus' }, { id: 'hub', name: 'Hub' }, { id: 'face', name: 'Face' },
  { id: 'panes', name: 'Panes' }, { id: 'lens', name: 'Lens' }, { id: 'back', name: 'Straight back in' },
  { id: 'drift', name: 'Drift' }, { id: 'swipe', name: 'Swipe' }, { id: 'wallet', name: 'Wallet' }, { id: 'wheel', name: 'Wheel' },
] as const;
/** The quick one in the sidebar. */
export const quick = [{ id: 'dial', name: 'Dial' }, { id: 'fan', name: 'Fan' }, { id: 'wheel', name: 'Wheel' }, { id: 'drift', name: 'Drift' }] as const;
export type Quick = (typeof quick)[number]['id'];
export type Take = (typeof takes)[number]['id'];

const wide = (id: string) => from(0).find((title) => title.id === id)!.wide;
const show = (series: string, id: string, name: string, season: number, at: number, left: number) => episode({ id: `${id}-${at}`, name, series, season: `Season ${season}`, at, art: wide(id), left });
/** What each is in the middle of. */
const doing: Record<string, { what: Item; left: string }> = {
  morgan: { what: film, left: '1 h 12 min left' },
  rowan: { what: show('Kestrel Station', 'kestrel-station', 'The Long Tide', 2, 1, 21), left: '21 min left' },
  pip: { what: show('Paper Astronomers', 'paper-astronomers', 'Moon School', 1, 3, 9), left: '9 min left' },
  june: { what: show('Low Sun', 'low-sun', 'Harbour Day', 1, 5, 30), left: '30 min left' },
  sol: { what: show('Winterkeep', 'winterkeep', 'First Frost', 3, 0, 40), left: '40 min left' },
};
export const pageOf = (id: string): Title[] => from(start[id]);
/** Everyone with the picture on top of their page. That is what Coast features there, so it says nothing about what they watch. */
export const everyone = people.map((person) => ({ ...person, art: pageOf(person.id)[0].wide }));

export class Picking {
  take = $state<Take>('face');
  /** Signing in, or already in Coast as someone. */
  inside = $state(false);
  open = $state(true);
  /** Still drawn, while it makes way for the page. */
  there = $state(true);
  /** Who is looked at. */
  front = $state('morgan');
  asking = $state(false);
  wrong = $state(false);
  /** Goes in and on with this at once. */
  #then: Item | undefined;

  /** `onplay` hears what someone goes straight on with, once they are in. */
  constructor(public hub: Hub, private onplay: (what: Item) => void) {}
  readonly person = $derived(everyone.find(({ id }) => id === this.front)!);
  /** Whoever asked for it last still counts, so the words do not change while they leave. */
  readonly asks = $derived(this.asking ? this.front : undefined);
  readonly line = $derived(this.asking ? (this.wrong ? 'Wrong PIN, try again' : 'Enter PIN') : undefined);
  /** You are you already, so nobody asks again. */
  locked = (id: string) => !!everyone.find((one) => one.id === id)?.lock && !(this.inside && id === this.hub.me);
  readonly all = $derived(everyone.map((one) => ({ ...one, lock: this.locked(one.id) })));
  /** What someone is in the middle of. Of whoever has a PIN it is nobody's business. */
  doing = (id: string) => (this.locked(id) ? undefined : doing[id]);

  look = (id: string) => { if (id === this.front) return; this.front = id; this.asking = this.wrong = false; };
  /** Shows it: at the door, or over the page someone is on. */
  async show(inside: boolean) {
    this.hub.close();
    this.inside = inside; this.front = this.hub.me; this.asking = this.wrong = false; this.#then = undefined;
    if (this.open) return;
    // At the door there was nothing before it.
    if (!inside) { this.there = this.open = true; return; }
    this.there = true;
    await tick();
    this.open = true;
  }
  /** A press on a face where the button stands under them. It only looks at someone, and a PIN can be typed at once. */
  meet = (id: string) => { this.look(id); this.asking = this.locked(id); };
  pick = (id: string, then?: Item) => {
    this.look(id);
    this.#then = then;
    if (this.locked(id)) this.asking = true; else this.#enter();
  };
  check = async (digits: string) => {
    const id = this.front, right = await unlock(id, digits);
    if (this.front !== id || !this.open) return;
    if (right) this.#enter(); else this.wrong = true;
  };
  #enter() { this.hub.me = this.front; this.inside = true; this.open = false; }
  /** One step back: from the PIN, or to the page. */
  back = () => { if (this.asking) this.asking = this.wrong = false; else if (this.inside) { this.front = this.hub.me; this.open = false; } };
  /** To the page, whatever was asked. */
  leave = () => { this.asking = this.wrong = false; this.back(); };
  /** It is out of sight. */
  gone = () => { this.there = false; this.asking = this.wrong = false; const then = this.#then; this.#then = undefined; if (then) this.onplay(then); };
}

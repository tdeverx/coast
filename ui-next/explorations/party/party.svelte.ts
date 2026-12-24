// A party on top of everyday Coast: who is in it, who has been asked, and which take is showing.
import { Coast, useCoast, type HubPage, type Page } from '../demo/coast.svelte';
import { friends, household, people, party as film, type Person } from '../shared/data';

export type Way = { id: string; name: string; line: string; shape: 'edge' | 'panel'; everyone: 'page' | 'inside' | 'whole'; invite: 'tile' | 'row' };
export const ways: Way[] = [
  { id: 'edge', name: 'Soft edge', line: 'The pill opens into the usual sidebar, with no hard edge. Everyone has a page of their own.', shape: 'edge', everyone: 'page', invite: 'tile' },
  { id: 'panel', name: 'Panel', line: 'The pill stays one piece of glass and grows into a floating panel. Everyone is inside it.', shape: 'panel', everyone: 'inside', invite: 'row' },
  { id: 'whole', name: 'Whole screen', line: 'The pill opens the sidebar, and the sidebar opens again to fill the screen. Leave never moves.', shape: 'edge', everyone: 'whole', invite: 'tile' }
];
/** The one page this demo adds to the app. */
export type Room = { kind: 'everyone' };
const order = ['joss', 'devi', 'mira', 'ana', 'wren', 'oskar', 'bea', 'rowan', 'june', 'sol', 'pip', 'theo'];
export const someone = (id: string): Person => people[id] ?? household.find(p => p.id === id)!;

export class Party extends Coast {
  way = $state(ways[0]);
  here = $state<string[]>([...film.people]);
  asked = $state<string[]>([]);
  whole = $state(false);
  at = $state(41 * 60 + 8);
  echo = $state('');
  /** The cell under the header, so the picture knows where to land and where to leave from. */
  cell = $state<HTMLElement>();
  #clock = setInterval(() => this.at++, 1000); #waits = new Map<string, ReturnType<typeof setTimeout>>(); #echo: ReturnType<typeof setTimeout> | undefined;
  get on() { return !!this.invite || this.joined; }
  get everyone() { return this.joined ? [this.profile, ...this.here] : this.here; }
  get outside() { return friends.filter(f => f.status !== 'offline' && !this.here.includes(f.id)).map(f => f.id); }
  get with() { const [a, b, ...more] = this.here.map(id => someone(id).name); return !b ? `With ${a}` : more.length ? `With ${a} and ${this.here.length - 1} others` : `With ${a} and ${b}`; }
  ask(id: string) {
    if (this.here.includes(id)) return;
    if (this.asked.includes(id)) { clearTimeout(this.#waits.get(id)); this.asked = this.asked.filter(x => x !== id); return; }
    this.asked = [...this.asked, id]; this.#waits.set(id, setTimeout(() => this.arrive(id), 2400));
  }
  arrive(id = order.find(x => !this.here.includes(x) && x !== this.profile)) { if (!id || this.here.includes(id)) return; this.asked = this.asked.filter(x => x !== id); this.here = [...this.here, id]; }
  /** Fill the room to this many, counting you. */
  fill(n: number) { this.#stopAsking(); this.here = order.filter(x => x !== this.profile).slice(0, n - 1); }
  react(e: string) { clearTimeout(this.#echo); this.echo = ''; if (e) this.#echo = setTimeout(() => this.echo = e, 1400); }
  get seeing() { return this.whole || (this.app.now.page as unknown as Room).kind === 'everyone'; }
  /** Open the room, or put it away if it is already there. */
  see(event?: Event) { if (this.seeing) { if (this.whole) this.whole = false; else this.app.back(); } else if (this.way.everyone === 'whole') this.whole = true; else this.full({ kind: 'everyone' } as unknown as Page, event); if (innerWidth < 768 && this.way.everyone === 'page') this.right = false; }
  override leave() { this.joined = false; this.whole = false; this.#stopAsking(); if ((this.app.now.page as unknown as Room).kind === 'everyone') this.app.back(); if ((this.side.now.page as HubPage).kind === 'party') this.side.home(); }
  /** Back to the invite, as if nothing had happened. */
  again() { this.leave(); this.app.home(); this.side.home(); this.right = false; this.here = [...film.people]; this.setBusy(true); this.reacted = {}; this.at = 41 * 60 + 8; }
  #stopAsking() { for (const t of this.#waits.values()) clearTimeout(t); this.asked = []; }
  override stop() { super.stop(); clearInterval(this.#clock); clearTimeout(this.#echo); this.#stopAsking(); }
}
export const useParty = () => useCoast() as Party;
export const time = (s: number) => s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

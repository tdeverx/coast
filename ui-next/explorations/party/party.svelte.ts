// A party on top of everyday Coast: who is in it, who has been asked, and which take is showing.
import { Coast, useCoast, type Extra } from '../demo/coast.svelte';
import { friends, household, people, party as film, type Person } from '../shared/data';

export type Way = { id: string; name: string; line: string; shape: 'edge' | 'panel' };
/** Taylor's pick, 25 December: people inside the sidebar. A mini sidebar opens the same thing as a panel. */
export const ways: Way[] = [
  { id: 'full', name: 'Full sidebar', line: 'The party sits on top of the usual sidebar. An invite is a small row, and a party you are going to is a tall card.', shape: 'edge' },
  { id: 'mini', name: 'Mini sidebar', line: 'The same party in a glass panel beside the strip, and nothing else in it.', shape: 'panel' }
];
/** The one that is on, asked or in it, or the one you are going to. */
export type Which = 'party' | 'planned';
/** The page this demo adds to the sidebar, for either. */
const pages: Record<Which, Extra> = { party: { kind: 'extra', id: 'party', name: 'Party' }, planned: { kind: 'extra', id: 'planned', name: 'Party' } };
/** A party you have already said yes to. */
export const planned = { title: 'understory', when: 'Tomorrow at 20:00', people: ['wren', 'mira', 'ana'] };
const order = ['joss', 'devi', 'mira', 'ana', 'wren', 'oskar', 'bea', 'rowan', 'june', 'sol', 'pip', 'theo'];
export const someone = (id: string): Person => people[id] ?? household.find(p => p.id === id)!;

export class Party extends Coast {
  way = $state(ways[0]);
  here = $state<string[]>([...film.people]);
  asked = $state<string[]>([]);
  /** Still going to the planned one. */
  going = $state(true);
  at = $state(41 * 60 + 8);
  echo = $state('');
  /** The cell under the header, so the picture knows where to land and where to leave from. */
  cell = $state<HTMLElement>();
  /** The one whose page is open or was last, and where its card stood when it was pressed. */
  shown = $state<Which>('party'); stood = $state.raw<DOMRect>();
  #clock = setInterval(() => this.at++, 1000); #waits = new Map<string, ReturnType<typeof setTimeout>>(); #echo: ReturnType<typeof setTimeout> | undefined;
  get on() { return !!this.invite || this.joined; }
  get everyone() { return this.joined ? [this.profile, ...this.here] : this.here; }
  who(which: Which) { return which === 'planned' ? planned.people : this.everyone; }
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
  /** The whole party on a page of the sidebar, like Activity. */
  see(event?: Event, which: Which = 'party') {
    if (this.side.now.page.kind === 'extra') return this.side.back();
    this.shown = which; this.stood = document.querySelector(`[data-page=home] [data-party=${which}]`)?.getBoundingClientRect(); this.side.go(pages[which], event, 'focus');
  }
  override leave() { this.joined = false; this.#stopAsking(); if (['party', 'extra'].includes(this.side.now.page.kind)) this.side.home(); }
  /** Back to the invite, as if nothing had happened. */
  again() { this.leave(); this.app.home(); this.side.home(); this.right = false; this.going = true; this.here = [...film.people]; this.setBusy(true); this.reacted = {}; this.at = 41 * 60 + 8; }
  #stopAsking() { for (const t of this.#waits.values()) clearTimeout(t); this.asked = []; }
  override stop() { super.stop(); clearInterval(this.#clock); clearTimeout(this.#echo); this.#stopAsking(); }
}
export const useParty = () => useCoast() as Party;
export const time = (s: number) => s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

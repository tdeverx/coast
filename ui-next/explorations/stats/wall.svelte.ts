// The demo's state, and what this demo adds to it: the day everything is looking at, the wall and the evenings you plan.
import { people, tall, titles } from '../shared/data';
import { Coast, takes as everyday, useCoast, type HubPage, type Page } from '../demo/coast.svelte';
import type { Surround } from './kit/surround'; import type { Item } from './kit/Wall.svelte'; import { base, TODAY, type Day } from './parts/time';
export type Id = 'week' | 'month' | 'record' | 'rates' | 'clock' | 'year' | 'rings' | 'page' | 'plan' | 'finish' | 'taste' | 'run' | 'coin' | 'friends';
export type Here = { kind: 'stat'; id: Id } | { kind: 'day'; n: number } | { kind: 'plan' };
export type Full = { kind: 'stats' } | { kind: 'calendar'; view?: View; n?: number }; export type View = 'day' | 'week' | 'month';
export const takes: { id: Surround; name: string; line: string }[] = [
  { id: 'filled', name: 'Filled', line: 'Each chart fills its own glass, right to the edges.' },
  { id: 'bare', name: 'Bare', line: 'No glass. The charts stand on the page.' },
  { id: 'sheet', name: 'Sheet', line: 'One sheet of glass, with a fine line between charts.' }
];
export const catalogue: Record<Id, { name: string; w: number; h: 1 | 2; art: string }> = {
  week: { name: 'Your week', w: 380, h: 2, art: 'emberline' }, clock: { name: 'When you watch', w: 270, h: 1, art: 'saltglass' }, page: { name: 'Page a day', w: 150, h: 1, art: 'kestrel-station' }, rates: { name: 'How you rate', w: 420, h: 1, art: 'understory' }, record: { name: 'Hollow Tide', w: 310, h: 2, art: 'hollow-tide' },
  month: { name: 'Your month', w: 460, h: 2, art: 'amber-route' }, year: { name: 'Your year', w: 540, h: 1, art: 'low-sun' }, rings: { name: 'Your rings', w: 200, h: 1, art: 'paper-astronomers' }, run: { name: 'Kestrel Station', w: 340, h: 1, art: 'kestrel-station' }, plan: { name: 'Plan the week', w: 560, h: 2, art: 'night-ferry' }, finish: { name: 'Emberline', w: 440, h: 1, art: 'emberline' }, taste: { name: 'Closest taste', w: 270, h: 1, art: 'glasshouse-nine' }, coin: { name: 'Opening Night', w: 150, h: 1, art: 'winterkeep' }, friends: { name: 'Around now', w: 340, h: 1, art: 'saltglass' }
};
const tile = (id: Id): Item => ({ id, w: catalogue[id].w, h: catalogue[id].h });
export class Stats extends Coast {
  /** The day every widget turns to. Nothing means today. */
  look = $state<number | null>(null);
  surround = $state<Surround>('filled');
  /** The sidebar itself, made of widgets. */ board = $state(false);
  /** Someone closed the wall but kept the hub. */ away = $state(false);
  wall = $state.raw<Item[]>((['week', 'clock', 'page', 'rates', 'record', 'month', 'year', 'rings', 'run', 'plan', 'finish', 'taste', 'coin'] as Id[]).map(tile));
  shelf = $state.raw<Item[]>((['friends', 'clock', 'page', 'week', 'taste', 'rings', 'year'] as Id[]).map(tile));
  editing = $state(false); shelving = $state(false);
  /** What you hold while planning: a title from Later. */ hand = $state<string | null>(null); over = $state<number | null>(null);
  later = $state<string[]>(['low-sun', 'parallax-motel', 'amber-route', 'glasshouse-nine', 'understory', 'winterkeep']);
  mine = $state.raw<{ n: number; title: string }[]>([]);
  /** Which run, which goal and which friend their widgets show. */ friend = $state('mira'); finish = $state(12);
  days = $derived<Day[]>(this.mine.length ? base.map(d => { const add = this.mine.filter(m => m.n === d.n); return add.length ? { ...d, things: [...d.things.filter(t => t.state === 'plan'), ...add.map(m => ({ id: `mine-${m.title}`, title: m.title, v: 0, name: titles[m.title].name, note: titles[m.title].kind === 'film' ? '8 PM, on your own' : 'One evening', art: tall(m.title), state: 'plan' as const })), ...d.things.filter(t => t.state !== 'plan')] } : d; }) : base);
  /** The wall opens beside the hub alone: not between two sidebars, and not over a page you went to on purpose. */
  get dashing() { const k = this.app.now.page.kind as string; return this.right && !this.left && !this.away && !['stats', 'calendar', 'week'].includes(k); }
  constructor() { super(); this.take = everyday[0]; }
  plan(title: string, n: number) { this.mine = [...this.mine.filter(m => m.title !== title), { n, title }]; this.later = this.later.filter(t => t !== title); this.hand = this.over = null; this.look = null; }
  unplan(title: string) { this.mine = this.mine.filter(m => m.title !== title); this.later = [title, ...this.later]; }
  show(page: Here, e?: Event) { if (innerWidth < 768) this.dash = false; this.open(page as unknown as HubPage, e); }
  fullPage(page: Full, e?: Event) { this.look = null; this.full(page as unknown as Page, e); if (innerWidth < 768) this.right = false; }
}
export const useStats = () => useCoast() as Stats;
export const add = (items: Item[], id: string): Item[] => [tile(id as Id), ...items];
export { people, TODAY };

// What the widgets share: the day they are all turned to, which stand where, and the evenings someone plans.
import type { IconName } from '../../coastal';
import type { WallItem } from '../../coastal/charts';
import type { Hub } from '../hub/sidebar.svelte';
import { base, TODAY, titleOf, wait, type Day } from './days';

export type Id = 'week' | 'clock' | 'sheet' | 'rates' | 'record' | 'month' | 'year' | 'rings' | 'run' | 'plan' | 'finish' | 'taste' | 'coin';
export type Full = 'home' | 'stats' | 'calendar';
export type View = 'day' | 'week' | 'month';
/** `wide` is what a widget would like on the wall, in px. */
export const catalogue: Record<Id, { name: string; icon: IconName; wide: number; tall?: boolean }> = {
  week: { name: 'Your time', icon: 'clock', wide: 380, tall: true }, clock: { name: 'When you watch', icon: 'moon', wide: 290 }, sheet: { name: 'Page a day', icon: 'calendar', wide: 150 },
  rates: { name: 'How you rate', icon: 'star', wide: 430 }, record: { name: 'Hollow Tide', icon: 'headphones', wide: 330, tall: true }, month: { name: 'Your month', icon: 'calendar', wide: 460, tall: true },
  year: { name: 'Your year', icon: 'history', wide: 540 }, rings: { name: 'Your rings', icon: 'orbit', wide: 260 }, run: { name: 'Kestrel Station', icon: 'film', wide: 340 },
  plan: { name: 'Plan the week', icon: 'checklist', wide: 600, tall: true }, finish: { name: 'Finish Emberline', icon: 'gamepad', wide: 440 }, taste: { name: 'Closest taste', icon: 'friends', wide: 290 }, coin: { name: 'Opening Night', icon: 'sparkle', wide: 150 },
};
export const ids = Object.keys(catalogue) as Id[];
const item = (id: Id, more: Partial<WallItem> = {}): WallItem => ({ id, wide: catalogue[id].wide, tall: catalogue[id].tall, ...more });
/** How wide someone can make one, as a share of what it likes. */
export const widths = [{ value: '0.7', label: 'Narrow' }, { value: '1', label: 'Normal' }, { value: '1.5', label: 'Wide' }];

export const spans = [{ value: 'week', label: 'Week' }, { value: 'month', label: '30 days' }, { value: 'year', label: 'Year' }] as const;
export const kinds = [{ value: 'all', label: 'Every day' }, { value: 'week', label: 'Weekdays' }, { value: 'end', label: 'Weekends' }] as const;

/** What stands in the sidebar: the detail of a widget, one day, or which widgets there are. */
export type Beside = { kind: 'widget'; id: Id } | { kind: 'day'; day: number } | { kind: 'widgets' };

export class Stats {
  #pointed = $state<number>();
  /** The day everything is turned to: the one pointed at, or else the one open in the sidebar. Without either it is as it is today. */
  get look() { return this.#pointed ?? (this.beside?.kind === 'day' ? this.day : undefined); }
  set look(to: number | undefined) { this.#pointed = to; }
  page = $state<Full>('home');
  view = $state<View>('month');
  /** The day the calendar is on. */
  day = $state(TODAY);
  beside = $state.raw<Beside>();
  /** Someone put the widgets away and kept the sidebar. */
  away = $state(false);
  wall = $state.raw<WallItem[]>(ids.map((id) => item(id)));
  /** The ones on the Stats page. The calendar's have a page of their own. */
  whole = $state.raw<WallItem[]>([item('week', { wide: 620 }), item('clock', { wide: 420, tall: true }), item('year', { wide: 1100 }), item('record', { wide: 480 }), item('rates', { wide: 580, tall: true }), item('finish', { wide: 560 }), item('run', { wide: 560 }), item('rings', { wide: 460, tall: true }), item('taste', { wide: 460, tall: true })]);
  /** The few in the sidebar itself. */
  few = $state.raw<WallItem[]>([item('week', { wide: 300, tall: false }), item('clock', { wide: 210 }), item('sheet')]);
  /** What is in someone's hand while they plan, and the day it is held over. */
  hand = $state<string>();
  over = $state<number>();
  later = $state.raw(['low-sun', 'parallax-motel', 'amber-route', 'glasshouse-nine', 'understory', 'winterkeep']);
  mine = $state.raw<{ day: number; title: string }[]>([]);
  span = $state<(typeof spans)[number]['value']>('week');
  kind = $state<(typeof kinds)[number]['value']>('all');
  /** Whose taste is next to yours. */
  friend = $state('ana');
  /** Days until the game is done. */
  finish = $state(12);
  readonly days: Day[] = $derived(this.mine.length ? base.map((day) => { const own = this.mine.filter((one) => one.day === day.at); return own.length ? { ...day, things: [...own.map(({ title }) => wait(day.at, title, 'On your own')), ...day.things.filter((thing) => !own.some(({ title }) => `${day.at}-${title}-wait` === thing.id))] } : day; }) : base);
  constructor(public hub: Hub, private narrow: () => boolean) {}
  /** The widgets have the page: the sidebar is open next to it and there is room for both. Never in the place of a page someone went to on purpose. */
  get walled() { return this.page === 'home' && this.hub.open && !this.hub.who && !this.away && !this.narrow(); }
  /** They stand in the sidebar while they are nowhere else. */
  get inside() { return !this.walled && this.page !== 'stats'; }
  plan = (title: string, day: number) => { if (day < TODAY) return; this.mine = [...this.mine.filter((one) => one.title !== title), { day, title }]; this.later = this.later.filter((one) => one !== title); this.hand = this.over = undefined; };
  unplan = (title: string) => { this.mine = this.mine.filter((one) => one.title !== title); this.later = [title, ...this.later]; };
  /** A day was pressed: it gets what is in someone's hand, or it opens. */
  press = (day: number) => { if (this.hand && day >= TODAY) this.plan(this.hand, day); else { this.day = day; this.beside = { kind: 'day', day }; } };
  get held() { return this.hand ? titleOf(this.hand) : undefined; }
  put = (id: Id, on: boolean) => { this.wall = on ? [item(id), ...this.wall] : this.wall.filter((one) => one.id !== id); };
  widen = (id: Id, by: string) => { this.wall = this.wall.map((one) => (one.id === id ? { ...one, wide: Math.round(catalogue[id].wide * Number(by)) } : one)); };
  wideness = (id: Id) => { const one = this.wall.find((one) => one.id === id); return one ? widths.reduce((best, now) => (Math.abs(Number(now.value) - one.wide / catalogue[id].wide) < Math.abs(Number(best.value) - one.wide / catalogue[id].wide) ? now : best)).value : '1'; };
}

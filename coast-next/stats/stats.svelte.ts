// What the widgets share: the day they are all turned to, which stand where, and the evenings someone plans.
import type { IconName } from '../../coastal';
import type { WallItem } from '../../coastal/charts';
import type { Hub } from '../hub/sidebar.svelte';
import { base, TODAY, titleOf, wait, type Day } from './days';

/** The ones that grew out of For You: things to do, not charts. */
export type Fresh = 'around' | 'said' | 'coming' | 'fits' | 'both' | 'then';
export type Id = Fresh | 'week' | 'clock' | 'sheet' | 'split' | 'pick' | 'rates' | 'record' | 'month' | 'year' | 'rings' | 'run' | 'plan' | 'finish' | 'taste' | 'coin';
export type Full = 'home' | 'stats' | 'calendar';
export type View = 'day' | 'week' | 'month';
/** The three sizes a widget has in the sidebar: half as wide as it and as high as that, as wide as it, or as high as it is wide too. */
export type Size = 'small' | 'wide' | 'big';
const HALF = 172, WHOLE = 360;
const shapes: Record<Size, Pick<WallItem, 'wide' | 'tall'>> = { small: { wide: HALF }, wide: { wide: WHOLE }, big: { wide: WHOLE, tall: true } };
/** `sizes` are the ones it can be, the first is how it comes. */
export const catalogue: Record<Id, { name: string; icon: IconName; sizes: Size[] }> = {
  week: { name: 'Your time', icon: 'clock', sizes: ['big', 'wide'] }, clock: { name: 'When you watch', icon: 'moon', sizes: ['small', 'wide', 'big'] }, sheet: { name: 'Page a day', icon: 'calendar', sizes: ['small', 'big'] },
  split: { name: 'What it was', icon: 'layers', sizes: ['wide'] }, pick: { name: 'Pick for me', icon: 'shuffle', sizes: ['big', 'small'] }, rates: { name: 'How you rate', icon: 'star', sizes: ['big'] },
  record: { name: 'Hollow Tide', icon: 'headphones', sizes: ['big', 'small'] }, month: { name: 'Your month', icon: 'calendar', sizes: ['big'] }, year: { name: 'Your year', icon: 'history', sizes: ['wide'] },
  rings: { name: 'Your rings', icon: 'orbit', sizes: ['small', 'big'] }, run: { name: 'Kestrel Station', icon: 'film', sizes: ['wide'] }, plan: { name: 'Plan the week', icon: 'checklist', sizes: ['big'] },
  around: { name: 'Around', icon: 'friends', sizes: ['wide'] }, said: { name: 'Afterwards', icon: 'chat', sizes: ['big'] }, coming: { name: 'On its way', icon: 'ticket', sizes: ['wide'] }, fits: { name: 'Time for', icon: 'clock', sizes: ['big'] },
  both: { name: 'Both', icon: 'heart', sizes: ['wide'] }, then: { name: 'Looking back', icon: 'history', sizes: ['wide'] },
  finish: { name: 'Finish Emberline', icon: 'gamepad', sizes: ['wide'] }, taste: { name: 'Closest taste', icon: 'friends', sizes: ['big', 'small'] }, coin: { name: 'Opening Night', icon: 'sparkle', sizes: ['small'] },
};
/** In the order they come in. They stand first and apart, so what someone kept of the others never hides them. */
export const news: Fresh[] = ['around', 'said', 'coming', 'fits', 'both', 'then'];
const isNew = (id: string): id is Fresh => (news as string[]).includes(id);
export const ids = (Object.keys(catalogue) as Id[]).filter((id) => !isNew(id));
const item = (id: Id, more: Partial<WallItem> = {}): WallItem => ({ id, ...shapes[catalogue[id].sizes[0]], ...more });
export const sizes: { value: Size; label: string }[] = [{ value: 'small', label: 'Small' }, { value: 'wide', label: 'Wide' }, { value: 'big', label: 'Big' }];
/** The order they come in: a big one, two small ones, a wide one, and so on, so no two alike lie on each other. */
const order: Id[] = ['week', 'clock', 'sheet', 'split', 'pick', 'year', 'rates', 'rings', 'coin', 'run', 'record', 'finish', 'month', 'taste', 'plan'];

export const spans = [{ value: 'week', label: 'Week' }, { value: 'month', label: '30 days' }, { value: 'year', label: 'Year' }] as const;
export const kinds = [{ value: 'all', label: 'Every day' }, { value: 'week', label: 'Weekdays' }, { value: 'end', label: 'Weekends' }] as const;

/** What stands in the sidebar: the detail of a widget, one day, or which widgets there are. */
export type Beside = { kind: 'widget'; id: Id } | { kind: 'day'; day: number } | { kind: 'widgets' };

export type Reach = 'further' | 'same';
export const reaches = [{ value: 'further', label: 'Under them' }, { value: 'same', label: 'As it was' }];
/** What someone chose is still so the next time. */
const kept = (name: string) => { try { return localStorage.getItem(`coast-${name}`); } catch { return null; } };
const keep = (name: string, value: string) => { try { localStorage.setItem(`coast-${name}`, value); } catch { /* It only lasts as long as the page then. */ } };

/** A wall as it was left, if what was kept still names widgets and sizes there are. Each of the two only takes its own. */
const arranged = (name: 'wall' | 'wall-new'): WallItem[] | undefined => {
  try {
    const was: unknown = JSON.parse(kept(name) ?? 'null');
    if (!Array.isArray(was)) return;
    const seen = new Set<string>();
    return was.flatMap((one) => { const [id, size] = Array.isArray(one) ? one : []; if (!(id in catalogue) || isNew(id) !== (name === 'wall-new') || !(size in shapes) || seen.has(id)) return []; seen.add(id); return [{ id, ...shapes[size as Size] }]; });
  } catch { return; }
};
const sized = (wall: WallItem[]) => JSON.stringify(wall.map((one) => [one.id, one.tall ? 'big' : one.wide > HALF ? 'wide' : 'small']));
/** The new ones as they were left. One that came since, or that was never switched off, is there: `off` is what someone took away. */
const fresh = (): WallItem[] => {
  const was = arranged('wall-new'), off = new Set((kept('wall-off') ?? '').split(','));
  return was ? [...was, ...news.filter((id) => !off.has(id) && !was.some((one) => one.id === id)).map((id) => item(id))] : news.map((id) => item(id));
};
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
  /** The widgets are out: as the sidebar's left half, or in it where there is no room for two. It stays as someone left it. */
  #on = $state(kept('widgets') !== 'off');
  get on() { return this.#on; }
  set on(on) { this.#on = on; keep('widgets', on ? 'on' : 'off'); if (!on && this.beside?.kind === 'widgets') this.beside = undefined; }
  /** How far the sidebar's blur and dark go while the half is out: on under it, or no further than they always do. To try both. */
  #reach = $state<Reach>(kept('reach') === 'same' ? 'same' : 'further');
  get reach() { return this.#reach; }
  set reach(reach) { this.#reach = reach; keep('reach', reach); }
  /** What is in the half, in its order and sizes. It stays as someone left it. */
  #wall = $state.raw<WallItem[]>(arranged('wall') ?? order.map((id) => item(id)));
  get wall() { return this.#wall; }
  set wall(wall) { this.#wall = wall; keep('wall', sized(wall)); }
  /** The new ones, which stand before them, with an order of their own. */
  #fresh = $state.raw<WallItem[]>(fresh());
  get fresh() { return this.#fresh; }
  set fresh(wall) { this.#fresh = wall; keep('wall-new', sized(wall)); keep('wall-off', news.filter((id) => !wall.some((one) => one.id === id)).join()); }
  #of = (id: Id) => (isNew(id) ? 'fresh' : 'wall');
  has = (id: Id) => this[this.#of(id)].some((one) => one.id === id);
  /** The ones on the Stats page. The calendar's have a page of their own. */
  whole = $state.raw<WallItem[]>([{ id: 'week', wide: 620, tall: true }, { id: 'clock', wide: 420, tall: true }, { id: 'year', wide: 1100 }, { id: 'split', wide: 460 }, { id: 'rates', wide: 620, tall: true }, { id: 'record', wide: 440, tall: true }, { id: 'rings', wide: 440, tall: true }, { id: 'finish', wide: 560 }, { id: 'run', wide: 560 }, { id: 'pick', wide: 620, tall: true }, { id: 'taste', wide: 420, tall: true }, { id: 'sheet', wide: 300, tall: true }, { id: 'coin', wide: 300 }]);
  /** The few in the sidebar itself. */
  few = $state.raw<WallItem[]>([{ id: 'week', ...shapes.wide }, item('clock'), item('sheet'), item('split')]);
  /** Which of the things that are on you look at. */
  around = $state(0);
  /** Your stars for what you last watched together, how long you have, which request is chosen, who watches along, and how far back you look. */
  stars = $state(0);
  time = $state('30');
  asked = $state(0);
  along = $state.raw(['Mira']);
  back = $state(0);
  /** Which of the picks is in sight. */
  picked = $state(0);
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
  /** Where they can be out at all: not on the page that is made of them, and not next to a page that is in use beside the sidebar. */
  get can() { return this.page === 'home' || (this.page === 'calendar' && this.narrow()); }
  /** They are the sidebar's left half. */
  get halved() { return this.on && this.can && !this.narrow(); }
  /** They stand in the sidebar itself, a few of them, where there is no room for a half. */
  get inside() { return this.on && this.can && this.narrow(); }
  plan = (title: string, day: number) => { if (day < TODAY) return; this.mine = [...this.mine.filter((one) => one.title !== title), { day, title }]; this.later = this.later.filter((one) => one !== title); this.hand = this.over = undefined; };
  unplan = (title: string) => { this.mine = this.mine.filter((one) => one.title !== title); this.later = [title, ...this.later]; };
  /** A day was pressed: it gets what is in someone's hand, or it opens. */
  press = (day: number) => { if (this.hand && day >= TODAY) this.plan(this.hand, day); else { this.day = day; this.beside = { kind: 'day', day }; } };
  get held() { return this.hand ? titleOf(this.hand) : undefined; }
  put = (id: Id, on: boolean) => { const which = this.#of(id); this[which] = on ? [item(id), ...this[which]] : this[which].filter((one) => one.id !== id); };
  resize = (id: Id, to: Size) => { const which = this.#of(id); this[which] = this[which].map((one) => (one.id === id ? { id, ...shapes[to] } : one)); };
  sizeOf = (id: Id): Size => { const one = this[this.#of(id)].find((one) => one.id === id); return !one ? catalogue[id].sizes[0] : one.tall ? 'big' : one.wide > HALF ? 'wide' : 'small'; };
}

// What the made-up account looks like right now. One copy per exploration, so
// answering a request in one never changes another.
import { getContext, setContext } from 'svelte';
import { news, people, household, type Status } from '../../shared/data';

export type Page =
  | { kind: 'friend'; id: string } | { kind: 'party' } | { kind: 'inbox' } | { kind: 'title'; id: string }
  | { kind: 'settings' } | { kind: 'profiles' } | { kind: 'week' } | { kind: 'requests' } | { kind: 'soon' };
export type Ask = { id: string; kind: 'party' | 'friend' | 'request'; who: string; title?: string; text: string; line: string; seconds?: number; total?: number };
const asks = (): Ask[] => [
  { id: 'ferry', kind: 'party', who: 'joss', title: 'night-ferry', text: 'Joss saved you a seat', line: 'Night Ferry, with Devi', seconds: 252, total: 300 },
  { id: 'bea', kind: 'friend', who: 'bea', text: 'Bea wants to be friends', line: 'Knows Mira and Ana' },
  { id: 'rowan', kind: 'request', who: 'rowan', title: 'amber-route', text: 'Rowan asked for a film', line: 'The Amber Route' }
];

export class Hub {
  busy = $state(true);
  asks = $state<Ask[]>(asks());
  news = $state(news.map(item => ({ ...item, unread: item.unread as boolean })));
  answered = $state<{ ask: Ask; index: number; yes: boolean } | null>(null);
  joined = $state(false);
  profile = $state('morgan');
  status = $state<Status>('online');
  share = $state(true);
  glass = $state(true);
  reflections = $state(true);
  season = $state(true);
  place = $state('For You');
  preview = $state<string | null>(null);
  rule = $state<'go' | 'mine' | 'kept'>('go');
  medium = $state<'watch' | 'listen' | 'read' | 'play'>('watch');
  amount = $state({ left: 0, right: 0 });
  left = $state(false);
  right = $state(false);
  /** On a phone there is no empty space, so the dash takes turns with the sidebar. */
  dash = $state(new URLSearchParams(location.search).has('dash'));
  reacted = $state<Record<string, string>>({});
  nudged = $state<string[]>([]);
  /** A dash is showing, and brings its own haze. */
  dashed = $state(false);
  /** The page stack of whichever sidebar is showing, so something outside it can open a page in it. */
  nav: { left?: Nav; right?: Nav } = {};
  #undo: ReturnType<typeof setTimeout> | undefined;
  #tick: ReturnType<typeof setInterval>;
  constructor() {
    this.#tick = setInterval(() => { for (const ask of this.asks) if (ask.seconds) ask.seconds--; }, 1000);
  }
  get me() { return household.find(p => p.id === this.profile)!; }
  get friends() { return this.busy ? ['mira', 'joss', 'devi', 'ana', 'oskar', 'wren', 'theo'].map(id => people[id]) : [people.theo, { ...people.ana, status: 'offline' as const, seen: '1h ago' }]; }
  get online() { return this.friends.filter(f => f.status !== 'offline'); }
  get unread() { return this.news.filter(n => n.unread).length; }
  get waiting() { return this.asks.length + this.unread; }
  answer(ask: Ask, yes: boolean) {
    clearTimeout(this.#undo);
    const index = this.asks.findIndex(a => a.id === ask.id);
    if (index < 0) return;
    this.answered = { ask, index, yes };
    this.asks.splice(index, 1);
    if (yes && ask.kind === 'party') this.joined = true;
    this.#undo = setTimeout(() => this.answered = null, 5000);
  }
  undo() {
    if (!this.answered) return;
    this.asks.splice(this.answered.index, 0, this.answered.ask);
    if (this.answered.ask.kind === 'party') this.joined = false;
    this.answered = null;
  }
  readAll() { for (const n of this.news) n.unread = false; }
  setBusy(busy: boolean) {
    this.busy = busy; this.answered = null;
    this.asks = busy ? asks() : []; this.joined = false;
    this.news = busy ? news.map(n => ({ ...n, unread: n.unread as boolean })) : news.slice(3).map(n => ({ ...n, unread: false }));
  }
  stop() { clearInterval(this.#tick); clearTimeout(this.#undo); }
}
export const clock = (s = 0) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const hubKey = Symbol('hub'), navKey = Symbol('nav');
export const setHub = (hub: Hub) => setContext(hubKey, hub);
export const useHub = () => getContext<Hub>(hubKey);

/** Pages inside a sidebar. Remembers what was pressed so art can travel from it. */
export class Nav {
  stack = $state<Page[]>([]);
  direction = $state<1 | -1>(1);
  origin: { rect: DOMRect; src: string; radius: string } | null = null;
  source: HTMLElement | null = null;
  get page() { return this.stack.at(-1); }
  go(page: Page, event?: Event) {
    const from = (event?.currentTarget as HTMLElement | undefined)?.closest?.('[data-art-host]') ?? null;
    const art = from?.querySelector('img[data-art]') as HTMLImageElement | null;
    this.source = document.activeElement as HTMLElement;
    this.origin = art ? { rect: (from as HTMLElement).getBoundingClientRect(), src: art.src, radius: getComputedStyle(from!).borderRadius } : null;
    this.direction = 1; this.stack.push(page);
  }
  back() { this.direction = -1; this.stack.pop(); }
  home() { this.direction = -1; this.stack = []; }
}
export const setNav = (nav: Nav) => setContext(navKey, nav);
export const useNav = () => getContext<Nav>(navKey);

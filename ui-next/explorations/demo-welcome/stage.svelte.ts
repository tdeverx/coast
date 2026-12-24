// The everyday demo's state, plus what these two parts need.
import { getContext, setContext } from 'svelte';
import { Coast, type Home, type HubPage, type Page } from '../demo/coast.svelte';
import { household, people, streams, titles, wide } from '../shared/data';
import { stories, type Away } from './stories';

export type Told = 'briefing' | 'stories' | 'both';
export type Way = 'hub' | 'site' | 'unfold';
export type Section = 'now' | 'requests' | 'library' | 'members' | 'upkeep';
export const sections: { id: Section; name: string }[] = [{ id: 'now', name: 'Playing now' }, { id: 'requests', name: 'Asked for' }, { id: 'upkeep', name: 'Look after' }, { id: 'library', name: 'Library' }, { id: 'members', name: 'Members' }];
export type Stream = { who: string; title: string; line: string; device: string; mode: string; rate: number; usual: number; progress: number };
export type Wish = { id: string; who: string; n: number; got: number };
const room = 100, start = (): Stream[] => streams.map(s => ({ ...s, usual: s.rate })), wishes = (): Wish[] => [{ id: 'amber-route', who: 'rowan', n: 3, got: 0 }, { id: 'low-sun', who: 'bea', n: 1, got: 0 }];
/** The server's own face, drawn like everyone else's. */
const serverFace = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#5b6785"/><stop offset="1" stop-color="#141a2a"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/><g fill="#f4f6fb"><rect x="25" y="28" width="50" height="19" rx="7"/><rect x="25" y="53" width="50" height="19" rx="7"/></g><g fill="#141a2a"><circle cx="35" cy="37.500" r="3.500"/><circle cx="35" cy="62.500" r="3.500"/><rect x="50" y="35.500" width="16" height="4" rx="2"/><rect x="50" y="60.500" width="16" height="4" rx="2"/></g></svg>');
const server: Home = { id: 'server', name: 'Backstage', face: serverFace, status: 'online', taste: 0, hue: '#8fa3cf', note: 'Server', lock: false, art: 'parallax-motel' };

export class Stage extends Coast {
  part = $state<'welcome' | 'backstage'>('welcome');
  told = $state<Told>('briefing');
  way = $state<Way>('hub');
  away = $state<Away>('day');
  /** The welcome is in front of everything. */
  greeting = $state(true);
  /** Left before the end, so the hub keeps a way back to it. */
  skipped = $state(false);
  answers = $state<Record<string, boolean>>({});
  saved = $state<Record<string, boolean>>({});
  /** The hub, or the whole site, is showing the server's side. */
  behind = $state(false);
  spread = $state(false);
  section = $state<Section>('now');
  live = $state(start());
  chosen = $state<string | null>(null);
  stopped = $state<{ stream: Stream; index: number } | null>(null);
  sent = $state<Record<string, string>>({});
  queue = $state(wishes());
  refused = $state<{ wish: Wish; index: number } | null>(null);
  backup = $state<'fine' | 'running' | 'failed'>('fine');
  job = $state<'fine' | 'running' | 'failed'>('failed');
  #pulse: ReturnType<typeof setInterval>; #undo: ReturnType<typeof setTimeout> | undefined;
  constructor() {
    super();
    // Asking for a title is the server's business, so it waits backstage and not among your own.
    this.asks = this.asks.filter(a => a.kind !== 'request');
    this.#pulse = setInterval(() => {
      for (const s of this.live) s.rate = Math.max(1, Math.round(s.usual * (.9 + Math.random() * .2)));
      for (const w of this.queue) if (w.got) w.got = Math.min(1, w.got + .09 + Math.random() * .08);
      if (this.queue.some(w => w.got >= 1)) this.queue = this.queue.filter(w => w.got < 1);
    }, 1400);
  }
  get admin() { return this.profile === 'morgan'; }
  get rate() { return this.live.reduce((a, s) => a + s.rate, 0); }
  readonly room = room;
  get waitingOn() { return this.queue.filter(w => !w.got); }
  get trouble() { return this.backup === 'failed' || this.rate > 85; }
  get health() { return this.backup === 'failed' ? 'Last night’s backup didn’t finish' : this.rate > 85 ? 'Nearly out of bandwidth' : 'All good'; }
  get glance() { return this.trouble ? this.health : [`${this.live.length || 'Nobody'} watching`, this.waitingOn.length && `${this.waitingOn.length} to approve`].filter(Boolean).join(', '); }
  get pipe() { return this.live.map(s => ({ id: s.who, src: wide(s.title), value: s.rate, label: `${people[s.who].name}, ${titles[s.title].name}, ${s.rate} megabits`, warn: s.mode === 'Converting' && this.rate > 85 })); }
  get stories() { return stories.filter(s => s.when.includes(this.away) && (!s.admin || this.admin)); }

  // The server is one more face in the stack, for whoever runs it. In one take it is not: there the row is the only way in.
  override get faces() { return this.admin && this.way !== 'unfold' ? [household[0], server, ...household.slice(1)] : household; }
  override get face() { return this.behind && this.way === 'hub' ? 'server' : this.profile; }
  override get card() { return this.behind && this.way === 'hub' ? { name: 'Backstage', line: this.health } : super.card; }
  override become(id: string) {
    if (id === 'server') { this.enter(true); if (this.way === 'site') { if (this.roomy) this.side.home(); else this.right = false; } return; }
    if (this.behind) { const out = this.way === 'site'; this.behind = false; if (out && id === this.profile) this.app.swap({ kind: 'place', medium: this.medium, name: this.place }); }
    super.become(id);
  }
  /** Go over to the server's side, whichever way this take does it. */
  enter(quiet = false) {
    this.greeting = false;
    if (this.way === 'site') { this.behind = true; this.section = 'now'; this.app.swap(this.page('now')); if (this.roomy) this.left = true; return; }
    if (this.way === 'hub') this.behind = true; else this.spread = true;
    if (!quiet) { this.side.home(); this.open(); }
  }
  leaveBack() { this.behind = false; this.app.swap({ kind: 'place', medium: this.medium, name: this.place }); }
  page(id: Section | 'all'): Page & HubPage { return { kind: 'extra', id, name: id === 'all' ? 'Backstage' : sections.find(s => s.id === id)!.name }; }
  look(id: Section) { this.section = id; this.app.swap(this.page(id)); if (innerWidth < 768) this.left = false; }
  override visit(...a: Parameters<Coast['visit']>) { this.behind = this.behind && this.way !== 'site'; super.visit(...a); }
  override full(page: Page, event?: Event) {
    if (this.greeting) this.skip();
    if (page.kind === 'extra' && this.way === 'site') { this.enter(true); if (!this.roomy) this.right = false; return; }
    super.full(page, event);
  }

  skip(done = false) { this.greeting = false; this.skipped = !done; if (!this.right || this.roomy) this.left = innerWidth >= 1000; }
  greet() { this.right = this.left = false; this.greeting = true; this.skipped = false; }
  since(away: Away) { this.away = away; this.answers = {}; this.saved = {}; this.setBusy(away !== 'quiet'); this.asks = this.asks.filter(a => a.kind !== 'request'); this.greet(); }
  reply(id: 'party' | 'bea', yes: boolean) { const ask = this.asks.find(a => a.kind === (id === 'party' ? 'party' : 'friend')); if (ask) this.answer(ask, yes); this.answers[id] = yes; }

  end(who: string) { const index = this.live.findIndex(s => s.who === who); if (index < 0) return; this.#later(); this.stopped = { stream: this.live[index], index }; this.live = this.live.filter(s => s.who !== who); this.chosen = null; }
  turnDown(id: string) { const index = this.queue.findIndex(w => w.id === id); if (index < 0) return; this.#later(); this.refused = { wish: this.queue[index], index }; this.queue = this.queue.filter(w => w.id !== id); }
  approve(id: string) { const w = this.queue.find(x => x.id === id); if (w) w.got = .04; }
  undoBack() { if (this.stopped) this.live = this.live.toSpliced(this.stopped.index, 0, this.stopped.stream); if (this.refused) this.queue = this.queue.toSpliced(this.refused.index, 0, this.refused.wish); this.stopped = this.refused = null; clearTimeout(this.#undo); }
  #later() { clearTimeout(this.#undo); this.stopped = this.refused = null; this.#undo = setTimeout(() => this.stopped = this.refused = null, 6000); }
  message(who: string, text: string) { this.sent[who] = text; }
  fix(what: 'backup' | 'job') { if (this[what] === 'running') return; this[what] = 'running'; setTimeout(() => this[what] = 'fine', 2800); }
  /** Something goes wrong while you are doing something else. */
  strain() {
    const on = !this.live.some(s => s.who === 'rowan');
    if (!on) { this.live = this.live.filter(s => s.who !== 'rowan'); this.backup = 'fine'; return; }
    this.live = [...this.live, { who: 'rowan', title: 'kestrel-station', line: 'S1 E1', device: 'Bedroom TV', mode: 'Converting', rate: 64, usual: 64, progress: .03 }]; this.backup = 'failed';
    if (!this.right) this.say({ art: 'kestrel-station', text: this.health, line: 'Backstage', go: this.page('all') });
  }
  reset() { this.live = start(); this.queue = wishes(); this.backup = 'fine'; this.job = 'failed'; this.chosen = null; this.behind = this.spread = false; this.stopped = this.refused = null; this.sent = {}; }
  override stop() { super.stop(); clearInterval(this.#pulse); clearTimeout(this.#undo); }
}
const key = Symbol('stage');
export const setStage = (stage: Stage) => setContext(key, stage);
export const useStage = () => getContext<Stage>(key);

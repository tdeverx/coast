// Everything the demo knows. One copy, shared by every take, so flipping a take keeps your place.
import { getContext, setContext, type Snippet } from 'svelte';
import { Hub, type Ask, type Page as Side } from '../sidebar/system/hub.svelte';
import { household, profiles, titles } from '../shared/data';
import { Trail, type How } from '../../system/trail.svelte';

export type Medium = 'watch' | 'listen' | 'read' | 'play';
/** What the hub can open. The kinds the exploration parts already ask for, and a few more. */
export type HubPage = Side | { kind: 'home' } | { kind: 'faces' } | { kind: 'activity' } | { kind: 'saved'; name: Saved } | Extra;
/** What the app itself can show. */
export type Page =
  | { kind: 'place'; medium: Medium; name: string } | { kind: 'title'; id: string; part?: 'season' | 'episode'; name?: string } | { kind: 'person'; id: string }
  | { kind: 'activity' } | { kind: 'week' } | { kind: 'settings' } | { kind: 'requests' } | { kind: 'soon' } | { kind: 'friends' } | { kind: 'saved'; name: Saved } | Extra;
/** A page another demo brings with it. */
export type Extra = { kind: 'extra'; id: string; name: string };
export type Saved = 'Later' | 'Lists' | 'Recently added';

/** The one rule for page changes. A picture you press comes with you; the same place for someone else, or
    another part of the site, comes into focus; everything else goes one level deeper. */
const hubRule = (page: HubPage, picture: boolean): How => page.kind === 'faces' ? 'focus' : picture && ['friend', 'title', 'party'].includes(page.kind) ? 'carry' : 'push';
const appRule = (page: Page, picture: boolean): How => page.kind === 'place' ? 'focus' : picture ? 'carry' : 'push';

export type Take = { id: string; name: string; line: string; home: 'rows' | 'tabs' | 'now'; faces: 'page' | 'line' | 'unfold' | 'full'; slim: 'pops' | 'opens' | 'pill' };
export const takes: Take[] = [
  { id: 'rows', name: 'Rows', line: 'One long hub. The slim bar pops a card out.', home: 'rows', faces: 'page', slim: 'pops' },
  { id: 'tabs', name: 'Tabs', line: 'Everyone in a line across the header. Friends, Activity and Yours a tap apart. The slim bar opens the hub there.', home: 'tabs', faces: 'line', slim: 'opens' },
  { id: 'now', name: 'Now', line: 'The hub is one evening on a line. No slim bar, only the pill.', home: 'now', faces: 'full', slim: 'pill' }
];
/** Which kinds of page stand a cover in the hero. Taylor has the last word on each. */
export const covers = { film: false, show: false, season: true, episode: true, album: true, book: true, comic: true, game: false };
export type CoverKind = keyof typeof covers;
export type Toast = { id: number; art?: string; who?: string; text: string; line: string; go: HubPage; ask?: Ask };
export type Music = { id: string; track: string; at: number; length: number; playing: boolean };

export class Coast extends Hub {
  app = new Trail<Page>({ kind: 'place', medium: 'watch', name: 'For You' }, appRule);
  side = new Trail<HubPage>({ kind: 'home' }, hubRule);
  take = $state(takes[0]);
  covers = $state({ ...covers });
  tab = $state<'friends' | 'activity' | 'yours'>('friends');
  music = $state<Music | null>(null);
  toast = $state.raw<Toast | null>(null);
  /** How much of the top edge the pill is using. */
  pill = $state(48);
  finding = $state(false);
  /** The full-screen face picker, and the one that unfolds in the hub's header. */
  picking = $state(false);
  unfolded = $state(false);
  #said: ReturnType<typeof setTimeout> | undefined; #beat: ReturnType<typeof setInterval>; #n = 0;
  constructor() {
    super();
    this.#beat = setInterval(() => this.tick(), 1000);
  }
  tick() { const m = this.music; if (m?.playing) m.at = (m.at + 1) % m.length; }
  /** Room for both sides at once. */
  get roomy() { return innerWidth >= 1280; }
  get invite() { return this.joined ? undefined : this.asks.find(a => a.kind === 'party'); }
  open(page?: HubPage, event?: Event) {
    const was = this.right; this.right = true; this.left = false;
    if (page && page.kind !== 'home') { if (!was) { this.side.home(); this.side.still = true; } this.side.go(page, event); if (!was) this.side.still = true; }
  }
  /** Leave the sidebar for the full page. */
  full(page: Page, event?: Event) { this.app.go(page, event); this.right = false; }
  visit(medium: Medium, name: string) {
    this.medium = medium; this.place = name; this.app.swap({ kind: 'place', medium, name });
  }
  play(id: string, track?: string) {
    if (this.music?.id === id && (!track || track === this.music.track)) this.music.playing = !this.music.playing;
    else this.music = { id, track: track ?? (id === 'hollow-tide' ? 'Undertow' : titles[id].name), at: track ? 0 : 84, length: track ? 220 : 262, playing: true };
  }
  /** Put a film or an episode on. There is no player in this demo, so the pill only says so. */
  watch(id: string, _part?: { name?: string }) { this.say({ art: id, text: `${titles[id].name} is playing`, line: 'Living room', go: { kind: 'title', id } }); }
  say(toast: Omit<Toast, 'id'>) { clearTimeout(this.#said); this.toast = { ...toast, id: this.#n++ }; this.#said = setTimeout(() => this.toast = null, 5200); }
  hold() { clearTimeout(this.#said); }
  release() { clearTimeout(this.#said); this.#said = setTimeout(() => this.toast = null, 1800); }
  hush() { clearTimeout(this.#said); this.toast = null; }
  become(id: string) {
    if (id === this.profile) return;
    this.profile = id; const p = this.app.now.page; this.app.swap(p.kind === 'place' ? { ...p } : { kind: 'place', medium: this.medium, name: 'For You' }); this.place = p.kind === 'place' ? p.name : 'For You';
  }
  leave() { this.joined = false; }
  /** What another demo adds: a different first page, its own rows for what is live, a row under what is live, something under the chosen face, and its own pages. */
  parts = $state.raw<{ home?: Snippet; live?: Snippet; row?: Snippet; under?: Snippet; page?: Snippet<[id: string, full: boolean]> }>({});
  /** Who is on the dial, who is in front, and what the header calls them. */
  get faces(): Home[] { return household; }
  get face() { return this.profile; }
  get card() { return { name: this.me.name, line: { online: 'Online', away: 'Away', busy: 'Busy', offline: 'Hidden' }[this.status] }; }
  override stop() { super.stop(); clearInterval(this.#beat); clearTimeout(this.#said); }
}
export type Home = (typeof household)[number];
export const faceArt = Object.fromEntries(household.map(p => [p.id, p.art])) as Record<string, string>;
export const linked = profiles.map(p => p.id);
const key = Symbol('coast');
export const setCoast = (coast: Coast) => setContext(key, coast);
export const useCoast = () => getContext<Coast>(key);

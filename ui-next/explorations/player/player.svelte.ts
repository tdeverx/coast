// One thing plays at a time, and there is one picture of it. This knows what is on, where it has got to,
// and how far the player is opened out. The takes only disagree about where it lives when it is small.
import { Coast, type HubPage, type Page, type Toast } from '../demo/coast.svelte';
import { getContext, setContext } from 'svelte';
import { party } from '../shared/data';
import { feels } from '../../system/trail.svelte';
import { reduced } from '../../system/feel';
import { Spring } from '../../system/spring.svelte';
import { chapters, shelf } from './library';

export type Way = 'bar' | 'pill' | 'behind';
export const ways: { id: Way; name: string; line: string }[] = [
  { id: 'bar', name: 'Bar', line: 'Three pieces of the same glass as every button. The film sits in the middle one, like a row in the hub.' },
  { id: 'pill', name: 'Pill', line: 'The whole pill is the player. The dynamic pill keeps its corner and still does everything it does.' },
  { id: 'behind', name: 'Behind', line: 'The hub’s idea along the bottom. No box: the page melts into the film, and what’s next pulls up.' }
];
export type Now = { id: string; kind: 'film' | 'record'; i: number; track: string; at: number; length: number; playing: boolean; party: boolean };
export type Tray = 'sound' | 'picture' | 'words';
export const queue: HubPage = { kind: 'extra', id: 'queue', name: 'Up next' };

export class Player extends Coast {
  way = $state<Way>('bar');
  now = $state<Now | null>(null);
  /** 0 is small, 1 is the whole screen. Everything that opens or closes reads this one number. */
  wide = new Spring(0, { response: feels.push.response, bounce: .06 });
  /** Behind: how high the film stands under the page, in pixels. */
  floor = new Spring(0, { response: feels.push.response, bounce: .06 });
  big = $state(false);
  /** The film has only just been put on, so it comes up in place instead of flying in. */
  fresh = $state(false);
  awake = $state(true);
  tray = $state<Tray | null>(null);
  /** Between two small places. Whoever has a window hides it until the film lands. */
  flying = $state(false);
  /** Someone has hold of the timeline or the record. */
  held = $state(false);
  /** How far round the record is, in degrees. */
  spin = $state(0);
  /** Looking ahead on the timeline, so the subtitles make room. */
  looking = $state(false);
  /** The pill opened out into a card. */
  unfolded = $state(false);
  /** Behind: what follows is pulled up, like a hub along the bottom. */
  drawer = $state(false);
  volume = $state(.8); muted = $state(false);
  quality = $state('Original'); audio = $state('English'); words = $state('English');
  /** The exact place. `now.at` follows it a few times a second. */
  t = 0;
  #sleep: ReturnType<typeof setTimeout> | undefined; #waiting: Omit<Toast, 'id'>[] = [];

  get shelf() { return this.now ? shelf(this.now.id) : undefined; }
  get film() { return this.now?.kind === 'film'; }
  /** In someone else's party they have the remote. */
  get led() { return !!this.now?.party; }
  get next() { const s = this.shelf; return this.now && s ? s.list[this.now.i + 1] : undefined; }
  get cue(): 'intro' | 'next' | undefined { const n = this.now; if (!n || n.kind !== 'film' || n.party) return; const c = chapters(n.length); return n.at >= c[1] && n.at < c[2] ? 'intro' : n.at >= c[7] && this.next ? 'next' : undefined; }
  get asleep() { return this.big && this.film && !this.awake; }

  #set(now: Omit<Now, 'length' | 'track'>) {
    const e = shelf(now.id).list[now.i]; this.t = now.at; this.now = { ...now, track: e.name, length: e.length };
    this.music = now.kind === 'record' ? this.now : null; this.tray = null;
  }
  override tick() {}
  override watch(id: string, o: { name?: string; at?: number; party?: boolean; small?: boolean } = {}) {
    const s = shelf(id), named = o.name ? s.list.findIndex(e => e.name === o.name) : -1, i = named >= 0 ? named : Math.max(0, Math.min(s.list.length - 1, s.list.findIndex(e => !e.done)));
    if (this.now?.id === id && this.now.i === i && !o.at) { this.now.playing = true; if (!o.small) this.full_(); return; }
    this.#set({ id, kind: 'film', i, at: o.at ?? (s.list[i].done ? 0 : s.kind === 'show' ? 1600 : 0), playing: true, party: !!o.party });
    if (!o.small) { this.fresh = !this.big; this.big = true; this.right = this.unfolded = false; this.wide.set(1); if (this.fresh) this.wide.set(1, { instant: true }); this.wake(); }
  }
  override play(id: string, track?: string) {
    const s = shelf(id);
    if (this.now?.id === id && (!track || track === this.now.track)) { this.toggle(); return; }
    this.#set({ id, kind: 'record', i: track ? Math.max(0, s.list.findIndex(e => e.name === track)) : Math.min(3, s.list.length - 1), at: track ? 0 : 84, playing: true, party: false });
  }
  /** Something else from the same shelf. */
  pick(i: number) { const n = this.now; if (!n || !this.shelf?.list[i]) return; if (i === n.i) { this.toggle(); return; } this.#set({ ...n, i, at: 0, playing: true }); }
  toggle() { if (this.now && !this.led) { this.now.playing = !this.now.playing; this.wake(); } }
  seek(t: number) { const n = this.now; if (!n || n.party) return; this.t = n.at = Math.max(0, Math.min(n.length - .5, t)); this.wake(); }
  back() { if (this.film) this.seek(this.t - 10); else if (this.t > 4 || !this.now?.i) this.seek(0); else this.pick(this.now.i - 1); }
  forward() { if (this.film) this.seek(this.t + 30); else this.pick((this.now!.i + 1) % this.shelf!.list.length); }
  end() { if (this.led || this.joined) { this.joined = false; } this.now = this.music = null; this.tray = null; this.unfolded = this.drawer = false; if (this.side.page?.kind === 'extra') this.side.back(); this.big = false; this.wide.set(0); }
  /** Called for every picture drawn. */
  run(dt: number) {
    const n = this.now; if (!n?.playing || this.held) return; this.t += dt;
    if (this.t >= n.length) { if (this.next) this.pick(n.i + 1); else if (n.kind === 'record') this.pick(0) ; else { this.t = n.length - .5; n.playing = false; } return; }
    if (Math.abs(this.t - n.at) >= .25) n.at = this.t;
  }
  full_() { if (!this.now) return; this.fresh = false; this.big = true; this.right = this.unfolded = this.finding = false; this.wide.set(1, { instant: reduced() }); this.wake(); }
  small() { if (!this.big) return; this.big = false; this.tray = null; this.awake = true; clearTimeout(this.#sleep); this.wide.set(0, { instant: reduced() }); const w = this.#waiting.shift(); this.#waiting = []; if (w) setTimeout(() => this.say(w), 900); }
  wake() { this.awake = true; clearTimeout(this.#sleep); this.#sleep = setTimeout(() => { if (this.big && this.now?.playing && !this.tray && !this.right && !this.drawer && !this.held) this.awake = false; }, 2800); }
  /** Over a film only people get through. Library news waits until you are back in Coast. */
  override say(toast: Omit<Toast, 'id'>) { if (this.big && this.film && !toast.who) { this.#waiting.push(toast); return; } this.wake(); super.say(toast); }
  override full(page: Page, event?: Event) { this.small(); if (page.kind === 'extra' && page.id === 'queue' && this.now) page = { kind: 'title', id: this.now.id, part: this.shelf!.kind === 'show' ? 'season' : undefined }; super.full(page, event); }
  /** Coming into a party puts its film on, leaving takes it off. */
  meet(joined: boolean) { if (joined) this.watch(party.title, { at: 2464, party: true }); else if (this.led) this.end(); }
  override stop() { super.stop(); clearTimeout(this.#sleep); }
}
const key = Symbol('player');
export const setPlayer = (p: Player) => setContext(key, p);
export const usePlayer = () => getContext<Player>(key);

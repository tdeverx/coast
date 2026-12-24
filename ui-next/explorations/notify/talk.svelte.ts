// What Coast has to say, who gets to interrupt, and what is still on screen.
import { getContext, setContext } from 'svelte';
import { Coast, type HubPage, type Toast } from '../demo/coast.svelte';
import { long, Note, type Say } from './note.svelte';
import { past, sends } from './says';

export type Way = 'island' | 'glass' | 'pill' | 'caption';
export const ways: { id: Way; name: string }[] = [{ id: 'island', name: 'Island' }, { id: 'glass', name: 'Glass' }, { id: 'pill', name: 'First pill' }, { id: 'caption', name: 'Caption' }];

export class Talk extends Coast {
  way = $state<Way>('island');
  notes = $state.raw<Note[]>(past.map(s => new Note(s)));
  /** On screen now, newest first. */
  up = $state.raw<Note[]>([]);
  watching = $state(false);
  /** A pointer or the keyboard is on them, so nothing leaves. */
  paused = $state(false);
  /** The one under your pointer or finger. A newer one waits beside it instead of taking its place. */
  pin = $state.raw<Note>();
  spoken = $state('');
  #kept: Note[] = []; #clock; #fans = 0;
  constructor() {
    super(); this.asks = [];
    this.take = { id: 'notify', name: '', line: '', home: 'rows', faces: 'line', slim: 'pill' };
    let last = performance.now(), second = 0;
    this.#clock = setInterval(() => {
      const t = performance.now(), d = Math.min(400, t - last); last = t; second += d;
      if (second >= 1000) { second -= 1000; for (const n of this.notes) if (n.seconds) n.seconds--; }
      for (const n of this.up) if (n.work && n.work.done < n.work.of) { n.work = { ...n.work, done: Math.min(n.work.of, n.work.done + 1) }; if (n.work.done === n.work.of) n.finish(); }
      if (this.paused || document.hidden || document.querySelector('.pill.talking :focus-visible, .isle.talking :focus-visible, .caption :focus-visible')) return;
      // One is said at a time, so only that one is running out.
      for (const n of this.front ? [this.front] : []) if (!n.holds && !n.work && (n.left -= d) <= 0) this.lower(n);
    }, 100);
  }
  /** Something is playing, or you said you are busy: only what cannot wait gets through. */
  get still() { return this.watching || this.status === 'busy'; }
  get front(): Note | undefined { return this.pin && this.up.includes(this.pin) ? this.pin : this.up[0]; }
  get open_() { return this.notes.filter(n => n.open); }
  override get unread() { return this.notes.filter(n => n.open || !n.seen).length; }
  override get waiting() { return this.unread; }
  override get invite() { return undefined; }
  send(id: string) {
    const make = sends.find(s => s.id === id); if (!make) return;
    // More of the same joins the one that is there.
    if (id === 'loved') { const all = ['mira', 'ana', 'wren', 'devi'], here = this.notes.find(n => n.id === 'loved'); this.#fans = here ? this.#fans % 4 + 1 : 1; const who = all.slice(0, this.#fans), t = ['Mira', 'Mira and Ana', 'Mira, Ana and Wren', 'Mira, Ana and 2 more'][who.length - 1];
      this.tell({ ...make.say, who, text: `${t} loved your rating` }); return; }
    this.tell(make.say);
  }
  tell(say: Say) {
    const run = say.id === 'party' && say.act ? { ...say.act, run: () => this.joined = true } : say.act, n = new Note({ ...say, act: run });
    if (n.level !== 'passes') this.notes = [n, ...this.notes.filter(x => x.id !== n.id)];
    if (this.still && !n.urgent && n.level !== 'passes') { this.#kept = [n, ...this.#kept.filter(x => x.id !== n.id)]; return; }
    this.spoken = [n.text, n.line].filter(Boolean).join(', ');
    // The hub is open and has a place for it, so it goes straight there.
    const page = this.side.now.page.kind;
    if (this.right && n.level !== 'passes' && (page === 'home' || page === 'activity')) { if (page === 'home') { n.fresh = true; setTimeout(() => n.fresh = false, long.stays); } return; }
    // Something new about what you just did replaces the last such thing.
    this.up = [n, ...this.up.filter(x => x.id !== n.id && !(n.level === 'passes' && x.level === 'passes' && !x.holds && !x.work))];
  }
  /** Back from a film: one line for all of it. */
  release() {
    const kept = this.#kept; this.#kept = []; if (!kept.length) return; if (kept.length === 1) { this.up = [kept[0], ...this.up]; return; }
    const who = [...new Set(kept.flatMap(n => n.who ?? []))].slice(0, 3);
    this.up = [new Note({ id: 'kept', level: 'passes', group: 'coast', who: who.length ? who : undefined, icon: 'bell', art: kept.find(n => n.art)?.art, text: `${kept.length} things while you were away`, line: kept.slice(0, 2).map(n => n.text).join(', '), go: { kind: 'activity' } }), ...this.up];
    this.up[0].left = 8000;
  }
  lower(n: Note) { this.up = this.up.filter(x => x !== n); if (!this.up.length) this.paused = false; }
  /** Bring one back that already left. */
  raise(n: Note) { n.left = long[n.level]; this.up = [n, ...this.up.filter(x => x !== n)]; }
  drop(n: Note) { this.lower(n); this.notes = this.notes.filter(x => x !== n); }
  /** Throwing a toast away only takes it off the screen. Something that waits for you still waits in the hub. */
  press(n: Note, e?: Event) { if (!n.open) n.seen = true; this.lower(n); this.watching = false; if (n.go) this.open(n.go, e); else this.open({ kind: 'activity' }, e); }
  seen() { for (const n of this.notes) n.seen = true; }
  override say(t: Omit<Toast, 'id'>) { this.tell({ id: 'said', level: 'passes', group: 'library', art: t.art, who: t.who ? [t.who] : undefined, text: t.text, line: t.line, go: t.go as HubPage }); }
  override did(label: string, id: string) { const s = answers(label, id); if (s) this.tell(s); }
  /** Opened by touch, where nothing can rest on them: give everyone longer instead. */
  linger() { for (const n of this.up) n.left = Math.max(n.left, 9000); }
  clear() { this.up = []; this.paused = false; this.pin = undefined; }
  override stop() { super.stop(); clearInterval(this.#clock); }
}
import { titles } from '../shared/data';
function answers(label: string, id: string): Say | undefined {
  const name = titles[id].name, base = { level: 'passes' as const, group: 'library' as const, art: id, undo: true, line: name };
  if (/Watchlist|Want to/.test(label)) return { ...base, id: 'saved', text: 'Saved for later' };
  if (label === 'Favourite') return { ...base, id: 'loved-it', text: 'In your favourites' };
  if (label === 'Rate') return { ...base, id: 'rated', text: 'Rated 9 out of 10' };
  if (/^Mark as/.test(label)) return { ...base, id: 'marked', text: label === 'Mark as read' ? 'Marked as read' : 'Marked as watched' };
  if (label === 'Share') return { ...base, id: 'copied', text: 'Link copied', undo: false };
  if (label === 'Add to a list') return { ...sends.find(s => s.id === 'adding')!.say, art: id };
  return undefined;
}
const key = Symbol('talk');
export const setTalk = (t: Talk) => setContext(key, t);
export const useTalk = () => getContext<Talk>(key);

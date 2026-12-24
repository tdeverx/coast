// Which universe is open, how it is ordered, what is lit, and what you have seen. Every take reads this and nothing else.
import { getContext, setContext } from 'svelte'; import { SvelteSet } from 'svelte/reactivity';
import { Trail, type How } from '../../system/trail.svelte'; import { universes as raw } from './library.mjs';
export type Title = { id: string; name: string; kind: 'film' | 'series' | 'special'; out: string; strand: string; part: string; story: number; set: string; weight: 'essential' | 'recommended' | 'optional' | 'skippable'; colours: string[]; touches: string[] };
export type Strand = { id: string; name: string; hue: string };
export type Universe = { id: string; name: string; tint: string; star: string; story: string; partWord: string; titles: Title[]; strands: Strand[]; parts: [string, string][]; routes: [string, string][]; until: string; unseen: string; plus: string; missing: string; friends: Record<string, string> };
export const universes = raw as unknown as Universe[], today = '2026-12-24';
const files = import.meta.glob('./art/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const wide = (t: Title) => files[`./art/${t.id}.webp`], tall = (t: Title) => files[`./art/${t.id}-s.webp`];
export const rounds = [[{ id: 'atlas', name: 'Atlas' }, { id: 'cut', name: 'Cut' }, { id: 'cast', name: 'Cast' }, { id: 'split', name: 'Split' }], [{ id: 'thread', name: 'Thread' }, { id: 'rail', name: 'Rail' }, { id: 'shelves', name: 'Shelves' }], [{ id: 'strands', name: 'Strands' }, { id: 'orbit', name: 'Orbit' }, { id: 'chapters', name: 'Chapters' }, { id: 'flow', name: 'Flow' }, { id: 'stacks', name: 'Stacks' }, { id: 'board', name: 'Board' }]], takes = rounds.flat();
export type Page = { kind: 'universe'; id: string; take: string } | { kind: 'title'; id: string };
export const find = (u: Universe, ref: string) => { const [name, year] = ref.split('@'); return u.titles.find(t => t.name === name && (!year || t.out.startsWith(year)))!; };
const many = (u: Universe, refs: string) => refs ? refs.split(';').map(r => find(u, r)) : [];
export const kindWord = { film: 'Film', series: 'Series', special: 'Special' }, weightWord = { essential: 'Essential', recommended: 'Worth it', optional: 'Optional', skippable: 'Skippable' };
export const day = (s: string, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) => new Date(s + 'T12:00').toLocaleDateString('en-GB', o);
export const daysTo = (s: string) => Math.round((+new Date(s) - +new Date(today)) / 864e5);

export type Group = { id: string; name: string; list: Title[] };
/** What the whole demo shares: where you are, what is open, and everything you have seen. */
class Shared {
  app: Trail<Page>; id = $state('marvel'); take = $state('strands'); open = $state<string | null>(null); finding = $state(false); toast = $state<string | null>(null);
  seen = new SvelteSet<string>(); asked = new SvelteSet<string>(); away = new Set<string>(); all = new Map<string, { t: Title; u: Universe }>(); worlds = new Map<string, Verse>();
  constructor(id: string, take: string) {
    this.id = universes.some(u => u.id === id) ? id : 'marvel'; this.take = takes.some(t => t.id === take) ? take : 'atlas';
    for (const u of universes) { const not = new Set(many(u, u.unseen)); for (const t of [...u.titles.filter(t => t.out < u.until && !not.has(t)), ...many(u, u.plus)]) this.seen.add(t.id); for (const t of many(u, u.missing)) this.away.add(t.id); for (const t of u.titles) this.all.set(t.id, { t, u }); }
    this.app = new Trail<Page>({ kind: 'universe', id: this.id, take: this.take }, (p, picture): How => p.kind === 'universe' ? 'focus' : picture ? 'carry' : 'push');
    for (const u of universes) this.worlds.set(u.id, new Verse(this, u));
  }
}
/** One universe and how you are looking at it. A page keeps its own, so it stays whole while it leaves. */
export class Verse {
  order = $state<'release' | 'story'>('release'); show = $state<'all' | 'essential' | 'left'>('all'); route = $state<number | null>(null); strand = $state<string | null>(null); #said: ReturnType<typeof setTimeout> | undefined;
  constructor(public shared: Shared, public u: Universe) { this.path = this.base; }
  get id() { return this.shared.id; } get take() { return this.shared.take; } get app() { return this.shared.app; } get seen() { return this.shared.seen; } get asked() { return this.shared.asked; } get away() { return this.shared.away; } get all() { return this.shared.all; }
  get open() { return this.shared.open; } set open(x) { this.shared.open = x; } get finding() { return this.shared.finding; } set finding(x) { this.shared.finding = x; } get toast() { return this.shared.toast; } set toast(x) { this.shared.toast = x; }
  /** Round two: one choice of what the timeline is. An order, a route (r3) or another universe (s:xmen). */
  path = $state('release');
  /** Star Wars holds together by era, which is story order. The others hold together as they came out. */
  get base() { return this.u.id === 'star-wars' ? 'story' : 'release'; }
  /** Whether the open take is from round two, which has one colour and no strand key. */
  get calm() { return rounds[1].some(t => t.id === this.take); }
  /** Marvel has a main story with others beside it. The other two are all one story. */
  core = $derived.by(() => this.u.id === 'marvel' ? this.u.strands.slice(0, 1) : this.u.strands);
  paths = $derived([['release', 'Release'], ['story', 'Story'], ['essential', 'Essential'], ...this.u.routes.map((r, i) => [`r${i}`, r[0]])] as [string, string][]);
  get pathName() { return this.path.startsWith('s:') ? this.u.strands.find(s => s.id === this.path.slice(2))!.name : this.paths.find(p => p[0] === this.path)![1]; }
  walk = $derived.by(() => { const p = this.path, u = this.u, core = new Set(this.core.map(s => s.id)); if (p[0] === 'r' && p !== 'release') return this.routeTitles(+p.slice(1)); if (p.startsWith('s:')) return u.titles.filter(t => t.strand === p.slice(2)); const l = u.titles.filter(t => core.has(t.strand) && (p !== 'essential' || t.weight === 'essential')); return p === 'release' ? l : l.sort((a, b) => a.story - b.story); });
  /** The timeline in pieces: by phase or era where those hold together in this order, by decade where they don't. */
  groups = $derived.by(() => { const l = this.walk, runs: Group[] = []; if (this.path[0] === 's' && this.path !== 'story' || /^r\d/.test(this.path)) return [{ id: this.path, name: this.pathName, list: l }]; const by = (name: (t: Title) => string) => { const out: Group[] = []; for (const t of l) { const n = name(t), last = out[out.length - 1]; if (last?.name === n) last.list.push(t); else out.push({ id: n, name: n, list: [t] }); } return out; }; runs.push(...by(t => this.partOf(t))); const once = new Set(runs.map(r => r.name)).size === runs.length; if (once) return runs; if (this.path === 'release') return by(t => `${t.out.slice(0, 3)}0s`); const at = new Map<string, Group>(); for (const t of l) { const n = this.partOf(t); if (!at.has(n)) at.set(n, { id: n, name: n, list: [] }); at.get(n)!.list.push(t); } return [...at.values()]; });
  here = $derived(this.walk.find(t => this.state(t) === 'ready' && (t.weight !== 'optional' || this.path[0] === 'r' && this.path !== 'release')) ?? this.walk.find(t => this.state(t) === 'ready') ?? this.walk.find(t => this.state(t) !== 'seen') ?? this.walk[this.walk.length - 1]);
  when = (t: Title) => this.path === 'story' || this.path === 'essential' ? t.set : t.out.slice(0, 4);
  /** Years a piece covers. Marvel's phases jump about in story order, so there it says nothing. */
  span = (l: Title[]) => { if (this.path !== 'release' && this.u.id !== 'star-wars' && !this.path.startsWith('s:')) return ''; const a = this.when(l[0]), b = this.when(l[l.length - 1]); return a === b ? a : `${a} to ${b}`; };
  /** Other universes that run into this title, with what you'd want to have seen first. */
  joins = (t: Title) => t.touches.map(id => this.u.strands.find(s => s.id === id)!).filter(s => !this.core.includes(s)).map(s => ({ s, list: this.u.titles.filter(x => x.strand === s.id && x.out < t.out) })).filter(j => j.list.length);
  with = (t: Title) => this.friends.filter(f => f.t === t);
  sorted = $derived.by(() => { const l = [...this.u.titles]; return this.order === 'story' ? l.sort((a, b) => a.story - b.story) : l; });
  trail = $derived(this.route === null ? null : many(this.u, this.u.routes[this.route][1]));
  lit = $derived.by(() => { const r = this.trail && new Set(this.trail); return new Set(this.u.titles.filter(t => (!r || r.has(t)) && (this.show === 'all' || this.show === 'essential' && t.weight === 'essential' || this.show === 'left' && !this.seen.has(t.id)) && (!this.strand || t.strand === this.strand || t.touches.includes(this.strand))).map(t => t.id)); });
  /** The first one in this order, among what is lit, that you could watch tonight. */
  next = $derived.by(() => { const can = (t: Title) => !this.seen.has(t.id) && t.out <= today && !this.away.has(t.id), l = this.sorted.filter(can); return l.find(t => this.lit.has(t.id) && (this.route !== null || this.strand || t.strand === this.u.strands[0].id && t.weight !== 'optional')) ?? l.find(t => this.lit.has(t.id)) ?? l[0] ?? this.sorted[0]; });
  done = (l: Title[]) => l.filter(t => this.seen.has(t.id)).length;
  hue = (id: string) => this.u.strands.find(s => s.id === id)!.hue;
  strandOf = (t: Title) => this.all.get(t.id)!.u.strands.find(s => s.id === t.strand)!;
  partOf = (t: Title) => this.all.get(t.id)!.u.parts.find(p => p[0] === t.part)![1];
  routeTitles = (i: number) => many(this.u, this.u.routes[i][1]);
  soon = $derived(this.u.titles.filter(t => t.out > today));
  friends = $derived(Object.entries(this.u.friends).map(([who, ref]) => ({ who, t: find(this.u, ref) })));
  state = (t: Title) => t.out > today ? 'soon' as const : this.seen.has(t.id) ? 'seen' as const : this.away.has(t.id) ? 'away' as const : 'ready' as const;
  toggle(t: Title) { if (this.seen.has(t.id)) this.seen.delete(t.id); else this.seen.add(t.id); }
  say(text: string) { clearTimeout(this.#said); this.toast = text; this.#said = setTimeout(() => this.toast = null, 3200); }
  play(t: Title) { const s = this.state(t); if (s === 'away' || s === 'soon') { const on = this.asked.has(t.id); if (on) this.asked.delete(t.id); else this.asked.add(t.id); this.say(s === 'away' ? on ? 'Request withdrawn' : `${t.name} requested` : on ? 'Reminder off' : `We’ll remind you on ${day(t.out, { day: 'numeric', month: 'long' })}`); } else this.say(`${t.name} is playing`); }
  verb(t: Title) { const s = this.state(t), on = this.asked.has(t.id); return s === 'away' ? { text: on ? 'Requested' : 'Request', icon: on ? 'check' as const : 'request' as const } : s === 'soon' ? { text: on ? 'Reminder set' : 'Remind me', icon: on ? 'check' as const : 'bell' as const } : { text: s === 'seen' ? 'Play again' : 'Play', icon: s === 'seen' ? 'replay' as const : 'play' as const }; }
  go(id: string, take = this.take) { const s = this.shared; if (id !== s.id) { const w = s.worlds.get(id); if (w) { w.route = null; w.strand = null; w.path = w.base; } else return; } s.id = id; s.take = take; s.open = null; s.app.swap({ kind: 'universe', id, take }, 'focus'); history.replaceState(null, '', `#${id}-${take}`); }
  look(t: Title) { const home = this.all.get(t.id)!.u.id; if (home !== this.id) this.go(home); this.open = t.id; }
}
/** For the frame: whichever universe is open now. */
export function current(id: string, take: string): Verse { const shared = new Shared(id, take), now = () => shared.worlds.get(shared.id)!; return new Proxy(now(), { get: (_t, k) => { const w = now(), x = Reflect.get(w, k, w); return typeof x === 'function' ? x.bind(w) : x; }, set: (_t, k, x) => { const w = now(); return Reflect.set(w, k, x, w); } }); }
/** The address: marvel-strands, star-wars-board. */
export const address = () => { const h = location.hash.slice(1), i = h.lastIndexOf('-'); return [h.slice(0, i), h.slice(i + 1)] as const; };
const key = Symbol('verse'); export const setVerse = (v: Verse) => setContext(key, v); export const useVerse = () => getContext<Verse>(key);

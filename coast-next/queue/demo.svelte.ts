// What plays, what comes after it and what it is set to, all made up. The queue holds what was played before too, as the app's own does.
import { wording, type Playing, type Wording } from '../../coastal';
import { from } from '../for-you/media';

export type Item = { id: string; name: string; line: string; art: string; minutes: number; /** Over the line of the player, where that is another one. */ title?: string };
export type What = 'movie' | 'show' | 'music';
export type Who = 'alone' | 'host' | 'guest';
export type Page = 'queue' | 'subtitles' | 'sound' | 'quality';

const titles = from(0), wide = (id: string) => titles.find((one) => one.id === id)!.wide;
const movie = (id: string, year: number, minutes: number): Item => ({ id, name: titles.find((one) => one.id === id)!.name, line: `Movie, ${year}`, art: wide(id), minutes });
const episode = (at: number, name: string, still: string, minutes: number): Item => ({ id: `kestrel-${at}`, name, title: 'Kestrel Station', line: `Season 2, episode ${at}`, art: wide(still), minutes });
const song = (name: string, cover: string, seconds: number, by = 'June Alder'): Item => ({ id: name, name, line: by, art: wide(cover), minutes: seconds / 60 });
const lists: Record<What, { at: number; all: Item[]; more: Item[] }> = {
  movie: { at: 0, all: [movie('night-ferry', 2025, 114), movie('saltglass', 2026, 114), { ...episode(3, 'Signal Lamp', 'kestrel-station', 46), line: 'Kestrel Station, S2 E3' }, movie('hollow-tide', 2024, 131), movie('low-sun', 2023, 97), movie('paper-astronomers', 2026, 122)], more: [movie('winterkeep', 2025, 108), movie('emberline', 2022, 101), movie('understory', 2024, 95)] },
  show: { at: 1, all: [episode(1, 'Low Water', 'kestrel-station', 47), episode(2, 'The Long Tide', 'hollow-tide', 48), episode(3, 'Signal Lamp', 'saltglass', 46), episode(4, 'What the Gulls Know', 'understory', 48), episode(5, 'Harbour Day', 'amber-route', 52), episode(6, 'Last Light', 'low-sun', 58)], more: [movie('winterkeep', 2025, 108), movie('emberline', 2022, 101)] },
  music: { at: 1, all: [song('First Light', 'saltglass', 172), song('Slow Harbour', 'emberline', 214), song('Glass Weather', 'low-sun', 187), song('Paper Lanterns', 'paper-astronomers', 242), song('Room 9', 'parallax-motel', 201, 'The Night Desk'), song('First Frost', 'winterkeep', 226), song('Understory', 'understory', 251, 'Moss Choir'), song('Nine Panes', 'glasshouse-nine', 198, 'The Night Desk')], more: [song('Amber', 'amber-route', 233), song('Tide Table', 'hollow-tide', 205)] },
};
const lines = ['You said it only lit when someone was coming home.', 'Then someone is.', 'There’s no boat out there. I’d have heard it.', 'Listen again.'];
export const languages = ['Off', 'English', 'English, sounds too', 'Norwegian', 'French'];
type Found = { id: string; name: string; line: string; exact?: boolean; forced?: boolean };
/** by hand: made up, as OpenSubtitles would name them */
const finds: Record<string, Found[]> = {
  English: [{ id: 'e1', name: '2160p.WEB', line: 'SRT, Exact match, 12,480 downloads', exact: true }, { id: 'e2', name: '1080p.BluRay', line: 'SRT, SDH, 8,112 downloads' }, { id: 'e3', name: '1080p.WEB', line: 'ASS, 3,954 downloads' }, { id: 'e4', name: 'Forced', line: 'SRT, Forced, 610 downloads', forced: true }],
  Spanish: [{ id: 's1', name: '2160p.WEB', line: 'SRT, Exact match, 4,205 downloads', exact: true }, { id: 's2', name: '1080p.BluRay', line: 'SRT, 1,377 downloads' }],
  German: [{ id: 'g1', name: '1080p.WEB', line: 'SRT, 2,048 downloads' }],
  Danish: [],
};
export const findable = Object.keys(finds);
export const tracks = ['English 5.1', 'Norwegian 5.1', 'Commentary'];
export const sizes = ['Automatic', '2160p', '1080p', '720p', '480p'];
export const behinds: { value: Wording['on']; label: string }[] = [{ value: 'none', label: 'Nothing' }, { value: 'shadow', label: 'Shadow' }, { value: 'dark', label: 'Dark' }, { value: 'clear', label: 'Primary' }, { value: 'glass', label: 'Secondary' }];
const spoken = (minutes: number) => { const all = Math.round(minutes), hours = Math.floor(all / 60); return [hours && `${hours} h`, all % 60 && `${all % 60} min`].filter(Boolean).join(' '); };

/** Make it while a component is being made. */
export class Demo {
  what = $state<What>('movie');
  who = $state<Who>('alone');
  items = $state.raw<Item[]>([]);
  more = $state.raw<Item[]>([]);
  on = $state(0);
  at = $state(0);
  paused = $state(false);
  language = $state('English');
  track = $state(tracks[0]!);
  sharp = $state(sizes[0]!);
  look = $state.raw<Wording>({ size: wording.start, tint: 'light', on: 'none' });
  late = $state(0);
  /** What there is to choose, the ones that were found and fetched too. */
  tongues = $state.raw(languages);
  tongue = $state('English');
  /** Looking takes a moment, as it does for real. */
  looking = $state(false);
  getting = $state<string>();
  got = $state.raw<string[]>([]);
  #waits: ReturnType<typeof setTimeout>[] = [];
  #still = new URLSearchParams(location.search).has('hold');

  constructor() {
    this.start('movie');
    const timer = setInterval(() => { if (this.paused || this.#still) return; if (this.at >= this.length) this.skip(); else this.at += 1; }, 1000);
    $effect(() => () => { clearInterval(timer); this.#waits.forEach(clearTimeout); });
  }
  start = (what: What) => { const { at, all, more } = lists[what]; this.what = what; this.items = all; this.more = more; this.on = at; this.at = what === 'music' ? 62 : 1240; this.paused = false; };
  finds = (tongue: string) => { const { title, name, line } = this.now; return (finds[tongue] ?? []).map((one) => ({ ...one, name: `${title ?? name}.${title ? `S02E0${this.on + 1}` : line.slice(-4)}.${one.name}`.replaceAll(' ', '.') })); };
  readonly found = $derived(this.looking ? [] : this.finds(this.tongue));
  search = () => { this.looking = true; this.#waits.push(setTimeout(() => { this.looking = false; }, 1100)); };
  fetch = (id: string, tongue = this.tongue) => { if (this.getting) return; this.getting = id; this.#waits.push(setTimeout(() => { const name = `${tongue}, found`; this.getting = undefined; this.got = [...this.got, id]; if (!this.tongues.includes(name)) this.tongues = [...this.tongues, name]; this.language = name; }, 1300)); };
  readonly now = $derived(this.items[this.on]!);
  readonly length = $derived(Math.round((this.now?.minutes ?? 1) * 60));
  readonly song = $derived(this.what === 'music');
  /** What still comes can be put in another order, by whoever has the say. */
  readonly may = $derived(this.who !== 'guest');
  readonly host = $derived(this.who === 'guest' ? 'June' : undefined);
  readonly next = $derived(this.items.slice(this.on + 1));
  /** Under the title of the queue. */
  readonly says = $derived(this.host ? `${this.host} has the say` : this.next.length ? `${this.next.length} to come, ${spoken(this.next.reduce((sum, { minutes }) => sum + minutes, 0))}` : 'Nothing after this');
  readonly playing = $derived<Playing>({ id: this.now.id, kind: this.song ? 'song' : 'film', title: this.now.title ?? this.now.name, line: this.now.title ? this.now.name : this.song ? this.now.line : undefined, art: this.now.art, at: Math.min(this.at, this.length), length: this.length, paused: this.paused });
  readonly words = $derived(this.song || this.language === 'Off' ? undefined : lines[Math.floor(this.at / 5) % lines.length]);
  /** When it begins, if all goes on as it is, and how long it takes. */
  readonly starts = $derived.by(() => { const now = new Date(); let when = now.getHours() * 60 + now.getMinutes() + (this.length - this.at) / 60; return this.next.map((one) => { const at = Math.round(when) % 1440; when += one.minutes; return `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`; }); });
  state = (one: Item) => { const i = this.items.indexOf(one); return i === this.on ? 'now' : i < this.on ? 'past' : 'next'; };
  play = (id: string) => { const i = this.items.findIndex((one) => one.id === id); if (i < 0 || !this.may) return; if (i === this.on) return void this.flip(); this.on = i; this.at = 0; this.paused = false; };
  move = (id: string, by: number) => { const i = this.items.findIndex((one) => one.id === id), to = i + by; if (i <= this.on || to <= this.on || to >= this.items.length) return; const all = [...this.items]; all.splice(to, 0, ...all.splice(i, 1)); this.items = all; };
  out = (id: string) => { const one = this.items.find((one) => one.id === id); if (!one || this.state(one) !== 'next') return; this.items = this.items.filter((other) => other !== one); this.more = [...this.more, one]; };
  add = (one: Item) => { this.items = [...this.items, one]; this.more = this.more.filter((other) => other !== one); };
  flip = () => { this.paused = !this.paused; };
  seek = (to: number) => { this.at = Math.round(to); };
  skip = () => { if (this.on < this.items.length - 1) { this.on += 1; this.at = 0; } else this.at = 0; };
  back = () => { if (this.at > 5 || !this.on) this.at = 0; else { this.on -= 1; this.at = 0; } };
  size = (by: number) => { this.look = { ...this.look, size: Math.min(wording.most, Math.max(wording.least, this.look.size + by * wording.step)) }; };
  shift = (by: number) => { this.late = Math.round((this.late + by * 0.25) * 100) / 100; };
  readonly timing = $derived(this.late ? `${Math.abs(this.late)} s ${this.late > 0 ? 'later' : 'earlier'}` : 'On time');
}

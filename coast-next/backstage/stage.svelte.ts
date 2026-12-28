// Where someone is: which way, which part, what is open beside it, and what took the whole page. `#2-people` is a part, `#2-in-people-june` a page in it.
// As a page of the whole of Coast it is a `new Stage('backstage')`: always the grid with who is watching on top, at `#backstage`, `#backstage-people`, `#backstage-in-people-june`.
import { tick } from 'svelte';
import { Hub } from '../hub/sidebar.svelte';
import { More, needs, rooms, thingsOf, type RoomId } from './things.svelte';
import { ways } from './ways';

type At = { n: number; room: RoomId; /** A page of its own, as the older demo of Backstage knows it. */ deep?: string[] };
const read = (base?: string): At => {
  const [n, room, area, ...rest] = decodeURIComponent(location.hash.slice(1)).split('-'), last = /^(as|jellyfin)$/.test(rest.at(-1) ?? '') && rest.length > 1 ? [rest.pop()!] : [];
  const deep = !area || !rest.length ? [] : rest[0] === 'invites' ? [area, 'invites', ...(rest.length > 1 ? [rest.slice(1).join('-')] : [])] : [area, rest.join('-'), ...last];
  return { n: base ? 2 : ways.some((way) => way.n === Number(n)) && n ? Number(n) : 1, room: rooms.find(({ id }) => id === room)?.id ?? 'now', deep: room === 'in' && deep.length > 1 ? deep : undefined };
};

export class Stage {
  hub = new Hub();
  more = new More();
  at = $state.raw<At>({ n: 1, room: 'now' });
  /** What is open beside the page, and what was opened from that. */
  trail = $state.raw<string[]>([]);
  menu = $state(false); searching = $state(false); query = $state('');
  readonly way = $derived(ways.find(({ n }) => n === this.at.n)!);
  readonly all = $derived(thingsOf(this.hub, this.more));
  readonly needs = $derived(needs(this.hub, this.more));
  readonly of = (room: RoomId) => this.all.filter((one) => one.room === room);
  readonly thing = (id?: string) => this.all.find((one) => one.id === id);
  readonly deep = $derived(this.at.deep);
  #was = 0;

  /** Which page of Coast this is, when it is one. */
  readonly base?: string;
  /** The grid with the top of the front page: our own suggestion, picked by nobody. */
  readonly fronted = $derived(!!this.base && !this.more.quiet);
  constructor(base?: string) { this.base = base; this.at = read(base); this.hub.open = false; if (this.at.n === 6 && !this.at.deep) this.trail = ['backstage']; }
  go = (n: number, room: RoomId = 'now') => { location.hash = n && room !== 'now' ? `${this.base ?? n}-${room}` : this.base ?? String(n); };
  /** Beside the page. Pressed again it goes. */
  open = (id: string) => { this.hub.open = false; this.trail = this.at.n === 6 ? ['backstage', id] : this.trail[0] === id ? [] : [id]; };
  further = (id: string) => { this.trail = [...this.trail, id]; };
  back = () => { this.trail = this.trail.slice(0, -1); };
  close = () => { this.trail = []; };
  /** The whole page of someone, a group, an automation or the invites. */
  page = (path: string[]) => { location.hash = path.length > 1 ? `${this.base ?? this.at.n}-in-${path.join('-')}` : this.at.n && this.at.room !== 'now' ? `${this.base ?? this.at.n}-${this.at.room}` : this.base ?? String(this.at.n); };
  /** Where a long page is, for its foot. */
  stands = $state<RoomId>('now');
  #from = (id: RoomId) => (id === 'now' ? undefined : document.querySelector(`section[aria-label="${rooms.find((one) => one.id === id)!.name}"]`));
  /** To a part: another page where the foot picks one, or further down. */
  jump = (id: RoomId) => {
    if (this.deep) this.page([]);
    if (this.at.n === 2) return this.go(2, id);
    if (this.at.n === 5) { this.trail = []; return; }
    this.stands = id;
    const part = this.#from(id);
    scrollTo({ top: part ? scrollY + part.getBoundingClientRect().top - innerHeight / 8 : 0, behavior: 'smooth' }); // by hand: with a little of what stands over it
  };
  /** by hand: the part that has come up past the middle */
  scrolled = () => { if ([1, 3, 4].includes(this.at.n) && !this.deep) this.stands = rooms.findLast(({ id }) => { const part = this.#from(id); return part && part.getBoundingClientRect().top < innerHeight / 2; })?.id ?? 'now'; };
  hear = () => {
    if (this.base && !new RegExp(`^#${this.base}(-|$)`).test(location.hash)) return; // another page of Coast
    // The way to Backstage in the sidebar of Coast.
    if (!this.base && location.hash.startsWith('#backstage')) { history.replaceState(null, '', `#${this.at.n}`); this.hub.open = false; this.trail = this.at.n === 6 ? ['backstage'] : []; return; }
    const before = this.at, next = read(this.base), room = before.deep && next.n === before.n && !location.hash.includes('-') ? before.room : next.deep ? before.room : next.room;
    if (!before.deep) this.#was = scrollY;
    this.at = { ...next, room };
    this.trail = next.n === 6 && !next.deep && (before.n !== 6 || before.deep) ? ['backstage'] : [];
    if (before.deep || next.deep || next.n !== before.n || next.room !== before.room) void tick().then(() => scrollTo({ top: before.deep && !next.deep && next.n === before.n ? this.#was : 0, behavior: 'instant' }));
  };
}

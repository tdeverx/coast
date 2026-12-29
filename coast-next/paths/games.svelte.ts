// What happens in each of the four when someone watches something. The worlds only draw it.
import { lasts, type NoteContent } from '../../coastal';
import { friends } from '../friends/who';
import { byId, cast, madeIn, says, titles, type Title } from './titles';
import { Beast } from './world/beast';
import { Cinema, kinds, type Kind, type Thing } from './world/cinema';
import { Isles } from './world/isles';
import { WorldMap, decades, genres, type Genre } from './world/map';
import type { Place, World } from './world/stage';
import type * as THREE from 'three';

export const face = (name: string) => friends.find((one) => one.name === name)?.art;
export type Up = { name: string; line: string; art?: string };
/** Every game has this much in common, so the foot of the page is the same for all four. */
export interface Game { place: Place; up: Up; watch(): void; other?: () => void; busy: boolean }
type Tell = (note: NoteContent) => void;
const minutes = (kind: Title['kind']) => (kind === 'Movie' ? 2 : 1);

export class Explorer implements Game {
  static was: { country: string; genre: Genre; decade: number }[] = [['United States', 'Crime', 1990], ['United States', 'Sci-fi', 1980], ['United States', 'Drama', 2010], ['United States', 'Comedy', 2000], ['United Kingdom', 'Drama', 2010], ['France', 'Romance', 2000], ['Canada', 'Adventure', 2010], ['South Korea', 'Crime', 2010], ['Australia', 'Western', 1980], ['Germany', 'Sci-fi', 2020], ['Egypt', 'Adventure', 1990], ['Spain', 'Horror', 2000], ['Sweden', 'Crime', 2020]].map(([country, genre, decade]) => ({ country: country as string, genre: genre as Genre, decade: decade as number }));
  static been: Record<string, string[]> = { Mira: ['France', 'Italy', 'Japan', 'South Korea', 'Poland', 'Iran', 'Sweden', 'Senegal'], Joss: ['United States', 'Mexico', 'Brazil', 'Argentina', 'Chile', 'Cuba', 'Spain'], Devi: ['India', 'Thailand', 'Australia', 'Indonesia', 'Kenya', 'United Kingdom', 'Nigeria'] };
  place = new WorldMap(Explorer.was); busy = $state(false);
  log = $state.raw(Explorer.was); shown = $state<Record<string, boolean>>({}); picked = $state<string>(); next = $state.raw<Title>(titles[0]!);
  countries = $derived(new Set(this.log.map((one) => one.country))); decades = $derived(new Set(this.log.map((one) => one.decade))); genres = $derived(new Set(this.log.map((one) => one.genre)));
  up = $derived<Up>({ name: this.next.name, line: says(this.next), art: this.next.tall });
  private at = 0; private back?: ReturnType<typeof setTimeout>;
  constructor(private world: World, private tell: Tell) {
    for (const { decade } of Explorer.was) this.place.lit.add(decade);
    this.place.onpick = (name) => { if (this.busy) return; if (!name || name === this.picked) { this.picked = undefined; world.home(true); return; } this.pick(name); };
  }
  /** Look at one country. What is up next becomes something from there. */
  pick(name: string) { this.picked = name; const spot = this.place.spotOf(name); if (spot) this.world.see({ at: spot, far: 13, down: 44 }, true); this.next = titles.find((one) => one.country === name && !this.countries.has(name)) ?? madeIn(name, this.log.filter((one) => one.country === name).length); }
  other = () => { const left = titles.filter((one) => !this.countries.has(one.country) || one === this.next), all = left.length > 1 ? left : titles; this.at = (all.indexOf(this.next) + 1) % all.length; this.picked = undefined; this.next = all[this.at]!; };
  watch = () => {
    if (this.busy) return; this.busy = true; const { country, genre, decade, name } = this.next, spot = this.place.spotOf(country)!, lamp = !this.decades.has(decade), kind = !this.genres.has(genre); clearTimeout(this.back);
    this.world.see({ at: spot, far: 13.5, down: 42 }, true);
    this.place.watch(country, genre, decade, (fresh) => {
      this.log = [...this.log, { country, genre, decade }]; this.busy = false; const extra = [lamp && `the ${decade}s are lit`, kind && `your first ${genre.toLowerCase()}`].filter(Boolean).join(', ');
      this.tell({ id: `map-${this.log.length}`, icon: 'globe', title: fresh ? `${country} is clear` : `Another one from ${country}`, line: extra ? extra[0]!.toUpperCase() + extra.slice(1) : `Because you watched ${name}`, stays: lasts.glance });
      const friend = Object.entries(Explorer.been).find(([, where]) => fresh && where.includes(country)); if (friend) setTimeout(() => this.tell({ id: `met-${this.log.length}`, title: `${friend[0]} was here before you`, line: 'You can see their flag now', faces: [{ name: friend[0], art: face(friend[0]) }], stays: lasts.glance }), 2600);
      this.back = setTimeout(() => { if (!this.busy && !this.picked) this.world.home(); }, 4200); this.picked = undefined; const left = titles.filter((one) => !this.countries.has(one.country)); this.next = left[0] ?? titles[(titles.indexOf(this.next) + 1) % titles.length]!;
    });
  };
  friend(who: string) { this.shown = { ...this.shown, [who]: !this.shown[who] }; this.place.flagsOf(who, Explorer.been[who]!); }
  new(who: string) { return Explorer.been[who]!.filter((one) => !this.countries.has(one)).length; }
  all = { countries: this.place.names.length, decades: decades.length, genres: genres.length };
}

export class Raider implements Game {
  static seasons = 8; static each = 24; static crew = ['Mira', 'Joss', 'Devi'];
  place = new Beast(Raider.seasons); show = byId('hollow-tide');
  along = $state<'alone' | 'friends'>('alone'); seen = $state<Record<string, number>>({ you: 117, Mira: 128, Joss: 84, Devi: 146 }); loaded = $state(0); asleep = $state(false); won = $state(false);
  who = $derived(this.along === 'alone' ? ['you'] : ['you', ...Raider.crew]); total = $derived(Raider.seasons * Raider.each * this.who.length); left = $derived(this.total - this.who.reduce((sum, one) => sum + this.seen[one]!, 0));
  get busy() { return this.loaded > 0; }
  up = $derived.by<Up>(() => { const n = this.seen.you!; return n >= Raider.seasons * Raider.each ? { name: this.show.name, line: 'You have seen all of it', art: this.show.tall } : { name: this.show.name, line: this.at(n), art: this.show.tall }; });
  private down = 0; private timer?: ReturnType<typeof setTimeout>; private volley: string[] = [];
  constructor(private world: World, private tell: Tell) { this.down = this.fallen(); for (let i = 0; i < this.down; i++) this.place.gone(i); this.place.onfire = (at) => (this.loaded ? this.fire(at) : undefined); this.gauge(); }
  at(n: number) { return n >= Raider.seasons * Raider.each ? 'Finished' : `Season ${Math.floor(n / Raider.each) + 1}, episode ${(n % Raider.each) + 1}`; }
  private fallen() { return Math.floor((this.total - this.left) / (this.total / Raider.seasons)); }
  private gauge() { this.place.health(this.show.name, this.left, this.total, Raider.seasons); }
  /** An episode is a shot, and you say where it lands. Left alone it goes off by itself. */
  watch = () => this.load(['you']);
  together = () => this.load(this.who);
  season = () => { const n = Raider.each - (this.seen.you! % Raider.each); this.load(['you'], n); };
  /** Only to see how it ends, without a month of watching. */
  nearly = () => { for (const one of this.who) this.seen[one] = Raider.seasons * Raider.each - (one === 'you' ? 1 : 0); const to = this.fallen(); for (let i = this.down; i < to; i++) this.place.gone(i); this.down = to; this.gauge(); };
  private load(who: string[], times = 1) {
    const all = who.filter((one) => this.seen[one]! < Raider.seasons * Raider.each); if (this.loaded || this.won || !all.length) return;
    this.asleep = this.place.asleep = false; this.volley = all; this.loaded = times; this.timer = setTimeout(() => this.fire(), 4500);
    this.tell({ id: 'loaded', icon: 'fire', title: times > 1 ? `${times} episodes, one big shot` : all.length > 1 ? 'Everyone is loaded' : 'Loaded', line: 'Press the beast where it should land', stays: lasts.undo });
  }
  private fire(at?: THREE.Vector3) {
    clearTimeout(this.timer); const times = this.loaded; this.loaded = 0; const who = this.volley;
    who.forEach((one, i) => setTimeout(() => this.place.fire(one, this.down, at, i === who.length - 1 ? () => this.hit(who, times) : undefined), i * 170)); if (times > 1) for (let i = 1; i < 4; i++) setTimeout(() => this.place.fire('you', this.down, undefined), i * 170);
  }
  private hit(who: string[], times: number) {
    for (const one of who) this.seen[one] = Math.min(Raider.seasons * Raider.each, this.seen[one]! + times); this.gauge(); const now = this.fallen();
    if (now > this.down) { const arm = this.down; this.down = now; for (let i = arm; i < now; i++) this.place.fell(i, i === now - 1 && now < Raider.seasons ? () => this.tell({ id: `arm-${now}`, icon: 'trophy', title: `Season ${now} is beaten`, line: 'Its chest came up: a pack of cards from this season', stays: lasts.read }) : undefined); }
    if (this.left <= 0) { this.won = true; this.place.beaten(() => this.tell({ id: 'won', icon: 'trophy', title: `You finished ${this.show.name}`, line: 'Something small would like to come along', stays: lasts.read })); return; }
    // Friends watch in their own time, and it counts for all.
    if (this.along === 'friends' && who[0] === 'you' && who.length === 1) { const one = Raider.crew[Math.floor(Math.random() * 3)]!; if (this.seen[one]! < Raider.seasons * Raider.each) setTimeout(() => { if (this.loaded || this.won || this.along === 'alone') return; const said = this.at(this.seen[one]!); this.place.fire(one, this.down, undefined, () => { this.hit([one], 1); this.tell({ id: `by-${one}-${this.seen[one]}`, title: `${one} hit it too`, line: said, faces: [{ name: one, art: face(one) }], stays: lasts.undo }); }); }, 2600); }
  }
  go(way: string) { if (this.loaded) return; this.along = way as typeof this.along; for (const one of Raider.crew) this.place.join(one, way === 'friends'); this.down = Math.min(Raider.seasons, this.fallen()); this.place.back(); for (let i = 0; i < this.down; i++) this.place.gone(i); this.won = false; this.gauge(); }
  rest = () => { this.asleep = this.place.asleep = !this.asleep; if (this.asleep) this.tell({ id: 'rest', icon: 'moon', title: 'It fell asleep', line: 'Take as long as you like. It never heals', stays: lasts.glance }); };
  again = () => { this.seen = { you: 117, Mira: 128, Joss: 84, Devi: 146 }; this.go(this.along); };
}

export class Builder implements Game {
  static mine: Thing[] = [{ id: 'a', kind: 'rug', x: 3, z: 1 }, { id: 'b', kind: 'row', x: 3, z: 4 }, { id: 'c', kind: 'light', x: 8, z: 5 }, { id: 'd', kind: 'poster', x: 0, z: 2 }, { id: 'e', kind: 'plant', x: 0, z: 1 }];
  static hers: Thing[] = [{ id: 'm1', kind: 'tank', x: 7, z: 2 }, { id: 'm2', kind: 'sofa', x: 1, z: 3 }, { id: 'm3', kind: 'sofa', x: 4, z: 3 }, { id: 'm4', kind: 'row', x: 2, z: 5 }, { id: 'm5', kind: 'piano', x: 0, z: 1 }, { id: 'm6', kind: 'bar', x: 7, z: 4 }, { id: 'm7', kind: 'light', x: 8, z: 1 }, { id: 'm8', kind: 'plant', x: 0, z: 5 }, { id: 'm9', kind: 'rug', x: 3, z: 2 }, { id: 'm10', kind: 'poster', x: 0, z: 3 }];
  place = new Cinema(); busy = $state(false); coins = $state(9); box = $state.raw<Kind[]>([]); holding = $state<Kind>(); fits = $state(true); visiting = $state(false); picked = $state<string>(); things = $state.raw(Builder.mine); next = $state.raw(titles[7]!);
  up = $derived<Up>({ name: this.next.name, line: `${this.next.kind}, ${minutes(this.next.kind)} ${minutes(this.next.kind) === 1 ? 'coin' : 'coins'}`, art: this.next.tall });
  chosen = $derived(this.things.find((one) => one.id === this.picked)); seats = $derived(this.things.reduce((sum, { kind }) => sum + (kinds[kind].seats?.length ?? 0), 0));
  private n = 0; private from?: Thing; private free = false; private gifts: Kind[] = ['plant', 'bag', 'arcade'];
  constructor(private world: World, private tell: Tell) {
    this.place.furnish(Builder.mine, 'Morgan’s'); this.place.onhold = (fits) => (this.fits = fits);
    this.place.onplace = (thing) => { if (!this.from) { if (this.free) this.box = this.box.toSpliced(this.box.indexOf(thing.kind), 1); else this.coins -= kinds[thing.kind].price; } this.from = undefined; this.holding = undefined; this.things = this.place.all; };
    this.place.onpick = (id) => { if (!this.visiting) this.picked = id === this.picked ? undefined : id; };
  }
  price(kind: Kind) { return this.box.includes(kind) ? 0 : kinds[kind].price; }
  /** Out of the shop, or out of your box when you have one there. */
  take(kind: Kind) { if (this.holding === kind) return this.drop(); this.drop(); if (this.price(kind) > this.coins) return; this.free = this.box.includes(kind); this.picked = undefined; this.holding = kind; this.place.hold(kind, `new-${++this.n}`); }
  move() { const one = this.chosen; if (!one) return; this.from = this.place.remove(one.id); this.picked = undefined; this.holding = one.kind; this.place.hold(one.kind, one.id, one); }
  away() { const one = this.chosen; if (!one) return; this.place.remove(one.id); this.box = [...this.box, one.kind]; this.picked = undefined; this.things = this.place.all; }
  drop = () => { this.place.drop(); if (this.from) { this.place.add(this.from, false); this.from = undefined; } this.holding = undefined; };
  other = () => { this.next = titles[(titles.indexOf(this.next) + 1) % titles.length]!; };
  visit = () => { this.drop(); this.picked = undefined; this.visiting = !this.visiting; if (this.visiting) this.place.furnish(Builder.hers, 'Mira’s'); else this.place.furnish(this.things, 'Morgan’s'); this.world.see({ ...this.place.view }, true); };
  watch = () => {
    if (this.busy) return; this.drop(); this.picked = undefined; this.busy = true; const title = this.next, pays = minutes(title.kind); this.world.see({ at: [0, 2.7, -0.6], far: 16.5, down: 20, side: 14 }, true);
    this.place.play(title.wide!, title.tall!, title.colour, this.visiting ? ['Mira', 'you', 'a', 'Joss', 'b', 'c'] : ['you', 'Mira', 'a', 'Joss', 'b', 'c', 'Devi', 'd', 'e', 'f'], () => {
      this.place.end(); this.busy = false; this.coins += pays; this.tell({ id: `paid-${++this.n}`, icon: 'ticket', title: `${pays} ${pays === 1 ? 'coin' : 'coins'} for ${title.name}`, line: this.visiting ? 'Watching at a friend’s pays you too' : 'It hangs on your wall now', stays: lasts.glance }); this.other(); this.world.see({ ...this.place.view });
      const gift = this.visiting || this.seats < 2 ? undefined : this.gifts.shift(); if (gift) setTimeout(() => { this.box = [...this.box, gift]; this.tell({ id: `gift-${gift}`, title: `Mira left you ${gift === 'arcade' ? 'an' : 'a'} ${kinds[gift].name.toLowerCase()}`, line: 'It is in your box', faces: [{ name: 'Mira', art: face('Mira') }], stays: lasts.read }); }, 2600);
    });
  };
}

export type Step = { who: string; to: string };
export class Detective implements Game {
  static at: Record<string, [number, number]> = { 'night-ferry': [-8.8, 2.5], saltglass: [-5.7, -0.5], 'low-sun': [-5.3, 4.6], 'amber-route': [-0.8, 4.5], understory: [-1.6, -0.1], 'kestrel-station': [-4.4, -4.9], 'hollow-tide': [2.6, -1.9], winterkeep: [8.6, 0.9], emberline: [3.7, 2.4], 'glasshouse-nine': [6.6, -3.7], 'paper-astronomers': [6.4, 5.6], 'parallax-motel': [-8.9, -3.4] };
  static unseen = ['kestrel-station', 'parallax-motel', 'glasshouse-nine', 'paper-astronomers']; static pairs: [string, string][] = [['night-ferry', 'winterkeep'], ['low-sun', 'hollow-tide'], ['amber-route', 'understory'], ['emberline', 'night-ferry']];
  place = new Isles(Object.entries(Detective.at).map(([id, at]) => ({ id, name: byId(id).name, art: byId(id).tall!, at, who: cast[id]!, seen: !Detective.unseen.includes(id) })));
  busy = $state(false); pair = $state(0); route = $state.raw<Step[]>([]); who = $state<string>(); foggy = $state.raw(Detective.unseen); next = $state.raw(byId('kestrel-station'));
  start = $derived(Detective.pairs[this.pair]![0]); goal = $derived(Detective.pairs[this.pair]![1]); here = $derived(this.route.at(-1)?.to ?? this.start); done = $derived(this.here === this.goal); best = $derived(this.shortest(this.start, this.goal)); people = $derived(cast[this.here]!);
  up = $derived<Up>({ name: this.next.name, line: this.foggy.includes(this.next.id) ? 'Still in the fog' : 'You have watched it', art: this.next.tall });
  constructor(private world: World, private tell: Tell) { this.place.begin(this.start, this.goal); this.place.onperson = (who, isle) => { if (isle === this.here) this.ask(who); else this.cross(isle, who); }; this.place.onisle = (id) => this.cross(id); }
  /** The fewest bridges over what you have watched. */
  shortest(from: string, to: string) { const seen = new Map([[from, 0]]), queue = [from]; while (queue.length) { const one = queue.shift()!; if (one === to) return seen.get(one)!; for (const id of this.with(one)) if (!seen.has(id)) { seen.set(id, seen.get(one)! + 1); queue.push(id); } } return undefined; }
  private with(id: string) { return Object.keys(cast).filter((one) => one !== id && !this.foggy.includes(one) && cast[one]!.some((who) => cast[id]!.includes(who))); }
  /** What else someone is in, besides where you are. */
  also(who: string) { return Object.keys(cast).filter((id) => id !== this.here && cast[id]!.includes(who)); }
  ask(who: string) { if (this.busy || this.done) return; this.who = this.who === who ? undefined : who; this.place.light(this.who ? this.also(who) : [], this.who); }
  cross(id: string, by?: string) {
    if (this.busy || this.done || id === this.here) return; const shared = cast[this.here]!.filter((one) => cast[id]!.includes(one)), who = this.who && shared.includes(this.who) ? this.who : by && shared.includes(by) ? by : shared[0];
    if (this.foggy.includes(id)) { this.next = byId(id); this.tell({ id: `fog-${id}`, icon: 'eyeOff', title: `${byId(id).name} is in the fog`, line: 'Watch it and you can cross', stays: lasts.undo }); return; }
    if (!who) { this.tell({ id: `none-${id}-${this.here}`, icon: 'link', title: 'No bridge there', line: `Nobody here is in ${byId(id).name}`, stays: lasts.undo }); return; }
    this.busy = true; this.who = undefined; this.place.bridge(id, who, () => { this.route = [...this.route, { who, to: id }]; this.busy = false; if (this.done) { this.place.cheer(id); const n = this.route.length; this.tell({ id: `done-${this.pair}-${n}`, icon: 'trophy', title: `Linked in ${n} ${n === 1 ? 'bridge' : 'bridges'}`, line: n <= (this.best ?? 9) ? 'Nobody can do it shorter with what you have watched' : `It can be done in ${this.best}`, stays: lasts.read }); } });
  }
  again = () => { if (this.busy) return; this.route = []; this.who = undefined; this.place.begin(this.start, this.goal); };
  another = () => { if (this.busy) return; this.pair = (this.pair + 1) % Detective.pairs.length; this.again(); };
  other = () => { const all = this.foggy.length ? this.foggy.map(byId) : titles; this.next = all[(all.indexOf(this.next) + 1) % all.length]!; };
  watch = () => { const { id, name } = this.next; if (this.busy || !this.foggy.includes(id)) return; this.busy = true; const was = this.best; this.place.clear(id, () => { this.foggy = this.foggy.filter((one) => one !== id); this.busy = false; const now = this.best; this.tell({ id: `clear-${id}`, icon: 'eye', title: `${name} is out of the fog`, line: !this.done && now && was && now < was ? `There is a shorter way now: ${now} bridges` : `${cast[id]!.length} new people to follow`, stays: lasts.glance }); if (this.foggy.length) this.next = byId(this.foggy[0]!); }); };
}

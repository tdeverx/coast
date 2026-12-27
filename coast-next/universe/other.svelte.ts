// The same tracker on other things with parts. All of it is made up.
const pictures = import.meta.glob('./art/*-w.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const drawn = Object.values(pictures);
/** Any six of the drawn scenes, none with a name on it. */
const scenes = { saltglass: 9, 'night-ferry': 21, 'amber-route': 33, 'low-sun': 45, 'kestrel-station': 60, winterkeep: 81 };
const art = (id: keyof typeof scenes, _: 'wide' | 'tall') => drawn[scenes[id]]!;
/** One thing someone watches or reads, and how long it is. */
export type One = { id: string; name: string; line: string; long: number; from: number; wide?: string; tall?: string };
export type Kind = { id: string; label: string; name: string; wide: string; facts: string[]; story: string; length: number; at: number; step: number; ones: One[]; chapters: { title: string; at: number }[]; /** Where that is and what is left, in words. */ says: (at: number, length: number, i: number, all: number) => [at: string, rest: string]; row?: 'tall' | 'wide'; verb: string };

const time = (minutes: number) => `${Math.floor(minutes / 60)}:${String(Math.floor(minutes % 60)).padStart(2, '0')}`;
const minutes: Kind['says'] = (at, length) => [time(at), `−${time(length - at)}`];
/** As a player says it of a book. */
const pages: Kind['says'] = (at, length) => [`Page ${Math.max(1, Math.round(at))}`, `of ${length}`];
const counted: Kind['says'] = (_, __, i, all) => [String(i + 1), `of ${all}`];

type Rough = Omit<One, 'id' | 'from'>;
function make(kind: Omit<Kind, 'ones' | 'length' | 'chapters' | 'at'> & { at: [one: number, share: number] }, parts: [title: string, ones: Rough[]][]): Kind {
  let from = 0;
  const chapters: Kind['chapters'] = [], ones: One[] = [];
  for (const [title, list] of parts) { chapters.push({ title, at: from }); for (const one of list) { ones.push({ ...one, id: `${kind.id} ${ones.length}`, from }); from += one.long; } }
  const now = ones[kind.at[0]]!;
  return { ...kind, ones, chapters, length: from, at: now.from + now.long * kind.at[1] };
}
const names = { saltglass: 'Saltglass', 'night-ferry': 'Night Ferry', 'amber-route': 'The Amber Route', 'low-sun': 'Low Sun', 'kestrel-station': 'Kestrel Station', winterkeep: 'Winterkeep' };
type Name = keyof typeof names;
const film = (id: Name, year: string, long: number): [string, Rough[]] => [names[id], [{ name: names[id], line: year, long, wide: art(id, 'wide'), tall: art(id, 'tall') }]];
const all = Object.keys(names) as Name[];
const many = (count: number, one: (i: number) => Rough) => Array.from({ length: count }, (_, i) => one(i));

export const kinds: Kind[] = [
  make({ id: 'collection', label: 'Collection', name: 'The Harbour Films', wide: art('night-ferry', 'wide'), facts: ['Collection', '5 films'], story: 'Five films about one town and the boats that leave it.', says: minutes, step: 15, row: 'tall', verb: 'Continue', at: [2, 0.4] },
    [film('saltglass', '2018', 114), film('night-ferry', '2019', 101), film('low-sun', '2021', 126), film('winterkeep', '2023', 98), film('amber-route', '2026', 134)]),
  make({ id: 'show', label: 'Show', name: 'Kestrel Station', wide: art('kestrel-station', 'wide'), facts: ['Series', '3 seasons'], story: 'Nobody has answered the radio in years. Tonight somebody does.', says: counted, step: 45, row: 'wide', verb: 'Continue', at: [11, 0.5] },
    [8, 10, 8].map((count, season) => [`Season ${season + 1}`, many(count, (i) => ({ name: `Episode ${i + 1}`, line: `Season ${season + 1}`, long: 42 + ((i * 7) % 15), wide: art(all[(i + season) % all.length]!, 'wide') }))])),
  make({ id: 'book', label: 'Book', name: 'The Amber Route', wide: art('amber-route', 'wide'), facts: ['Book', '388 pages'], story: 'A map, a debt and four hundred miles of desert.', says: pages, step: 1, verb: 'Read on', at: [5, 0.5] },
    ['The map', 'Salt', 'A debt', 'The well', 'Dust', 'Two riders', 'The amber road', 'Night market', 'What the guide knew', 'Rain', 'The far gate', 'Home'].map((name, i) => [name, [{ name, line: `Chapter ${i + 1}`, long: [24, 31, 22, 36, 18, 24, 48, 29, 41, 35, 52, 28][i]! }]])),
  make({ id: 'books', label: 'Book series', name: 'The Winterkeep Books', wide: art('winterkeep', 'wide'), facts: ['Book series', '4 books'], story: 'One castle, four winters, and the family that would not leave.', says: pages, step: 20, row: 'tall', verb: 'Read on', at: [1, 0.6] },
    [film('winterkeep', '2014', 412), film('saltglass', '2016', 388), film('low-sun', '2019', 520), film('kestrel-station', '2024', 466)]),
  make({ id: 'comics', label: 'Comics', name: 'Low Sun', wide: art('low-sun', 'wide'), facts: ['Comics', '3 volumes'], story: 'A sheriff, a town with no shade and a sun that will not set.', says: counted, step: 1, row: 'tall', verb: 'Read on', at: [7, 0.5] },
    [1, 2, 3].map((volume) => [`Volume ${volume}`, many(6, (i) => ({ name: `Issue ${(volume - 1) * 6 + i + 1}`, line: `Volume ${volume}`, long: 1, wide: art(all[(i + volume) % all.length]!, 'wide'), tall: art(all[(i + volume) % all.length]!, 'tall') }))])),
];
class Else {
  id = $state(kinds[0]!.id);
  kind = $derived(kinds.find(({ id }) => id === this.id)!);
  /** What is looked at, when that is not where someone is. */
  spot = $state<number>();
  look = $derived(this.spot ?? this.kind.at);
  there = (at: number) => this.kind.ones.findLast(({ from }) => from <= at) ?? this.kind.ones[0]!;
  one = $derived(this.there(this.look));
  now = $derived(this.there(this.kind.at));
  pick(id: string) { this.id = id; this.spot = undefined; }
  /** One of them, by its place in the row. The one someone is in is right where they are. */
  show(i: number) { const one = this.kind.ones[i]; if (one && one !== this.one) this.spot = one === this.now ? undefined : one.from + one.long / 2; }
}
export const other = new Else();

// A made-up year of someone who watches, listens, reads and plays, and what comes after it. The same every time. No looks in here.
import { friends as all } from '../friends/who';
import { people } from '../hub/people';

const files = import.meta.glob('./art/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export type Kind = 'show' | 'movie' | 'music' | 'book' | 'game';
export type Title = { id: string; name: string; kind: Kind; genre: string; tall: string; wide: string; stars: number; hours: number; times: number; hour: number; day: number; days: number[]; friend: string };
export type Watch = { title: Title; day: number; hour: number; minutes: number };

const names: Record<string, string[]> = {
  'amber-route': ['Amber Route', 'Red Sands', 'The Long Dry', 'Caravan', 'Mirage Hour', 'Dune Radio'],
  emberline: ['Emberline', 'Cold Magma', 'The Vent', 'Ashfall', 'Mount Nine', 'Undertow Fire'],
  'glasshouse-nine': ['Glasshouse Nine', 'Greenroom', 'The Botanist', 'Orangery', 'Hothouse', 'Paper Garden'],
  'hollow-tide': ['Hollow Tide', 'Echo Pool', 'Deep Song', 'The Listener', 'Spiral', 'Low Water'],
  'kestrel-station': ['Kestrel Station', 'Orbit Seven', 'Far Side', 'The Relay', 'Blue Giant', 'Lost Signal'],
  'low-sun': ['Low Sun', 'Harvest', 'One Tree Road', 'Evening Field', 'Homecoming', 'Last Summer'],
  'night-ferry': ['Night Ferry', 'The Crossing', 'Harbour Lights', 'Port of Call', 'Moonwake', 'Stowaway'],
  'paper-astronomers': ['Paper Astronomers', 'Small Comets', 'The Telescope', 'Star Shop', 'Papercut Sky', 'Nightcap'],
  'parallax-motel': ['Parallax Motel', 'Room Nine', 'Vacancy', 'Neon Mile', 'Checkout', 'Route Violet'],
  saltglass: ['Saltglass', 'The Keeper', 'Rosewater', 'Lantern Bay', 'Clifftop', 'Fog Signal'],
  understory: ['Understory', 'Below the Trees', 'Moss', 'The Clearing', 'Greenlight', 'Tall Quiet'],
  winterkeep: ['Winterkeep', 'Aurora', 'First Frost', 'Snowed In', 'The Long Night', 'Northern'],
};
const genres = ['Mystery', 'Drama', 'Science fiction', 'Comedy', 'Horror', 'Adventure'];
let seed = 20261230;
const any = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const one = <T,>(from: readonly T[]) => from[Math.floor(any() * from.length)]!;
/** Around the middle more often than far off. */
const near = (middle: number, spread: number) => middle + ((any() + any() + any()) / 1.5 - 1) * spread;

/** Wednesday 30 December 2026, in the evening. Day 0 is 1 January. */
export const FIRST = new Date(2026, 0, 1), TODAY = 363, NOW = 20.6;
export const dateOf = (day: number) => new Date(2026, 0, 1 + day);
export const written = (day: number, how: Intl.DateTimeFormatOptions) => dateOf(day).toLocaleDateString('en-GB', how);
export const clock = (hour: number) => { const minutes = Math.round((((hour % 24) + 24) % 24) * 60) % 1440; return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`; };
export const long = (minutes: number) => { const all = Math.round(minutes), hours = Math.floor(all / 60), rest = all % 60; return [hours && `${hours}h`, (rest || !hours) && `${rest}m`].filter(Boolean).join(' '); };

export const you = { name: people[0]!.name, art: people[0]!.face! };
export const friends = all.filter(({ art }) => art).map(({ name, art }) => ({ name, art: art! }));
export const faceOf = (name: string) => friends.find((one) => one.name === name)!;

const kinds: Kind[] = ['show', 'movie', 'movie', 'show', 'movie', 'music', 'show', 'movie', 'book', 'movie', 'game', 'movie'];
const ids = Object.keys(names);
export const watches: Watch[] = [];
export const titles: Title[] = Array.from({ length: 72 }, (_, i): Title => {
  const from = ids[(i * 5 + Math.floor(i / 12)) % 12]!, look = Math.floor(i / 12), kind = kinds[(i * 7 + look) % 12]!;
  const art = (shape: string) => files[`./art/${from}-${look}-${shape}.webp`]!;
  const title: Title = { id: `${from}-${look}`, name: names[from]![look]!, kind, genre: genres[(i * 5 + look * 2) % 6]!, tall: art('tall'), wide: art('wide'), stars: Math.min(5, Math.max(0.5, Math.round(near(3.7, 1.9) * 2) / 2)), hours: 0, times: 0, hour: 0, day: 0, days: [], friend: '' };
  // An evening more often than not, and a few titles of the morning and the afternoon.
  const at = i % 9 === 4 ? near(8.5, 2) : i % 7 === 3 ? near(15, 3) : near(20.8, 2.6);
  const many = kind === 'movie' ? (any() > 0.86 ? 2 : 1) : kind === 'show' ? 5 + Math.floor(any() * 17) : 3 + Math.floor(any() * 11);
  // Autumn and winter are fuller than summer.
  const begins = Math.floor(((any() + (any() > 0.6 ? 0.55 : 0)) % 1) * 345);
  let day = begins;
  for (let n = 0; n < many && day <= TODAY - 1; n += 1) {
    const watch: Watch = { title, day, hour: near(at, 1.4), minutes: kind === 'movie' ? 88 + any() * 60 : kind === 'show' ? 42 + (any() > 0.6 ? 45 : 0) : 25 + any() * 70 };
    watches.push(watch); title.days.push(day); title.hours += watch.minutes / 60; title.times += 1; title.hour += watch.hour;
    day += kind === 'movie' ? 60 + Math.floor(any() * 90) : any() > 0.72 ? 3 + Math.floor(any() * 5) : 1;
  }
  title.hour /= title.times || 1; title.day = title.days[Math.floor(title.days.length / 2)] ?? begins;
  title.friend = any() > 0.45 ? one(friends.slice(0, 5)).name : '';
  return title;
});
watches.sort((a, b) => a.day - b.day || a.hour - b.hour);
export const byId = new Map(titles.map((title) => [title.id, title]));
export const hours = titles.reduce((sum, { hours }) => sum + hours, 0);
export const kindNames: Record<Kind, string> = { show: 'Show', movie: 'Movie', music: 'Album', book: 'Book', game: 'Game' };

/** One thing on one day. `over` is what was watched, `out` what comes out, `plan` what someone said they will watch. */
export type On = { title: Title; is: 'over' | 'out' | 'plan'; hour: number; minutes: number; line: string; with: string[] };
const days = new Map<number, On[]>();
const put = (day: number, on: On) => { const all = days.get(day); if (all) all.push(on); else days.set(day, [on]); };
for (const { title, day, hour, minutes } of watches) put(day, { title, is: 'over', hour, minutes, line: `${clock(hour)}, ${long(minutes)}`, with: title.friend && day % 3 === 0 ? [title.friend] : [] });
const plan = (day: number, at: number, hour: number, minutes: number, ...who: string[]) => put(day, { title: titles[at]!, is: 'plan', hour, minutes, line: clock(hour), with: who });
const out = (day: number, at: number, line: string, hour = 20) => put(day, { title: titles[at]!, is: 'out', hour, minutes: 48, line, with: [] });
plan(TODAY, 0, 21, 54, 'Mira'); plan(TODAY + 1, 13, 22, 124, 'Mira', 'Joss', 'Devi'); plan(TODAY + 3, 7, 20.5, 118, 'Ana'); plan(TODAY + 9, 26, 20, 96, 'Theo', 'Mira'); plan(TODAY + 17, 33, 21, 132);
for (let n = 0; n < 6; n += 1) out(TODAY + 2 + n, 2, `Episode ${n + 1}`);
for (let n = 0; n < 9; n += 1) out(TODAY + 5 + n * 7, 17, `Season 2, episode ${n + 1}`, 21);
for (let n = 0; n < 8; n += 1) out(TODAY + 11 + n * 7, 29, `Episode ${n + 1}`, 19);
for (let n = 0; n < 4; n += 1) out(TODAY + 22 + n, 40, `Part ${n + 1}`);
[[4, 21, 'New movie'], [13, 46, 'New album'], [16, 51, 'New movie'], [28, 9, 'Out now'], [31, 56, 'New movie'], [38, 61, 'New book'], [44, 11, 'New movie'], [51, 66, 'New game'], [58, 23, 'New movie']].forEach(([day, at, line]) => out(TODAY + (day as number), at as number, line as string));
export const onDay = (day: number): On[] => days.get(day) ?? [];
/** What a day is about: what was watched the longest, or what is planned before what only comes out. */
export const mainOn = (day: number): On | undefined => [...onDay(day)].sort((a, b) => Number(b.is === 'plan') - Number(a.is === 'plan') || b.minutes - a.minutes)[0];
/** Saved for later, for planning with. */
export const later = [5, 14, 21, 30, 38, 45, 52, 60, 68, 8].map((at) => titles[at]!);

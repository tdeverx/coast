// One person's eight years with Coast, made up by rules and the same every time. Titles and pictures come from outside, see vite.config.mjs.
// Every number on the page is counted from `plays`, so no two of them can disagree.
import given from 'virtual:stats-page';
import type { Face } from '../../../coastal';
import { clamp, dice, range } from '../../item-stats/lib/draw';

export type Kind = 'movie' | 'show' | 'music' | 'book' | 'comic' | 'game';
export type Item = { id: string; name: string; kind: Kind; genre: string; long: number; rgb: [number, number, number]; art: string; wide: string | null; /** Yours, in half stars. */ stars: number };
/** One time something was put on. `day` is 0 on a Monday. */
export type Play = { item: number; year: number; month: number; date: number; day: number; hour: number; min: number; who?: number };
const from = given as { items: Omit<Item, 'stars'>[]; sheet: { art: string; size: number; across: number }; face: { art: string } };
export const sheet = from.sheet, face = from.face.art;

const roll = dice(20261231), chance = (p: number) => roll() < p, between = (a: number, b: number) => a + roll() * (b - a);
export const items: Item[] = from.items.map((one) => ({ ...one, stars: clamp(Math.round((3.9 + (roll() + roll() + roll() - 1.5) * 1.9) * 2) / 2, 0.5, 5) }));
const faces = import.meta.glob('../../notes/faces/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const friends: Face[] = ['Mira', 'Joss', 'Ana', 'Theo', 'Devi', 'Wren'].map((name) => ({ name, art: faces[`../../notes/faces/${name.toLowerCase()}.svg`] }));
const near = [0.34, 0.2, 0.17, 0.13, 0.1, 0.06];
const friend = () => { let n = roll(); for (const i of range(near.length)) { n -= near[i]!; if (n < 0) return i; } return 0; };

const liked: Record<string, number> = { Fantasy: 2.6, 'Sci-fi': 1.7, Comedy: 1.1, Horror: 1.2, Mystery: 1.2 };
const own = items.map(({ stars }) => ({ year: 2019 + Math.floor(roll() * 8), much: (0.3 + roll() * roll() * 2) * (stars / 4) ** 2 }));
const pick = (kind: Kind, year: number) => {
  const all = items.flatMap(({ kind: is, genre }, i) => (is === kind ? [{ i, much: own[i]!.much * (liked[genre] ?? 0.8) * (own[i]!.year === year ? 3 : 1) }] : []));
  let n = roll() * all.reduce((sum, { much }) => sum + much, 0);
  for (const { i, much } of all) { n -= much; if (n < 0) return i; }
  return all[0]!.i;
};
export const years = range(8).map((i) => 2019 + i);
const busy = [0.35, 0.8, 1, 0.62, 0.55, 0.8, 0.7, 1], season = [1.2, 1.1, 1, 0.95, 0.85, 0.8, 0.85, 0.9, 1, 1.1, 1.1, 1.25];
export const plays: Play[] = [];
for (const [at, year] of years.entries()) {
  let show = pick('show', year), other = pick('show', year), book = pick('book', year), game = pick('game', year), song = pick('music', year);
  for (let day = new Date(Date.UTC(year, 0, 1)); day.getUTCFullYear() === year; day = new Date(+day + 864e5)) {
    const month = day.getUTCMonth(), date = day.getUTCDate(), week = (day.getUTCDay() + 6) % 7, much = busy[at]! * season[month]!, late = week >= 4;
    const put = (item: number, hour: number, min: number, who?: number) => { plays.push({ item, year, month, date, day: week, hour: Math.floor(hour) % 24, min: Math.round(min), who }); };
    if (chance(0.07)) show = pick('show', year);
    if (chance(0.05)) other = pick('show', year);
    if (chance(0.05)) book = pick('book', year);
    if (chance(0.03)) game = pick('game', year);
    if (chance(0.15)) song = pick('music', year);
    if (chance(0.5 * much)) { const it = chance(0.7) ? show : other, who = chance(0.3) ? friend() : undefined; let hour = week === 6 ? between(20, 21.6) : between(18.5, 21.5); for (const _ of range(1 + Math.floor(roll() * (late ? 3.2 : 1.8)))) { put(it, hour, items[it]!.long, who); hour += items[it]!.long / 60; } }
    if (chance([0.06, 0.06, 0.09, 0.08, 0.34, 0.42, 0.5][week]! * much)) { const it = pick('movie', year); put(it, week === 6 ? between(20.6, 21.9) : between(19, 22), items[it]!.long, chance(0.45) ? friend() : undefined); }
    if (chance(0.55 * much)) { const hour = week < 5 ? (chance(0.6) ? 8 : 17) : between(10, 15); for (const _ of range(1 + Math.floor(roll() * 5))) put(chance(0.75) ? song : pick('music', year), hour, 4); }
    if (chance(0.28 * much)) put(book, between(22, 23.9), between(20, 60));
    if (chance((late ? 0.3 : 0.08) * much)) put(game, late ? between(14, 23) : between(19, 22), between(50, 170), chance(0.2) ? friend() : undefined);
    if (chance(0.05 * much)) put(pick('comic', year), between(16, 22), between(15, 30));
  }
}

export const kinds: { value: Kind; label: string; many: string }[] = [
  { value: 'show', label: 'Shows', many: 'shows' }, { value: 'movie', label: 'Movies', many: 'movies' }, { value: 'game', label: 'Games', many: 'games' },
  { value: 'book', label: 'Books', many: 'books' }, { value: 'music', label: 'Music', many: 'music' }, { value: 'comic', label: 'Comics', many: 'comics' },
];
export const genres = [...new Set(items.map(({ genre }) => genre))];
export const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** How long in all for each, by whatever they are told apart by, the most first. */
export function most<K extends string | number>(all: Play[], by: (one: Play) => K | undefined) {
  const sums = new Map<K, number>();
  for (const one of all) { const key = by(one); if (key !== undefined) sums.set(key, (sums.get(key) ?? 0) + one.min); }
  return [...sums].map(([key, min]) => ({ key, min })).sort((a, b) => b.min - a.min);
}
export const time = (all: Play[]) => all.reduce((sum, { min }) => sum + min, 0);
/** Hours, or minutes where that is less than one. */
export const lasted = (min: number) => { const n = Math.round(min / 60); return min < 60 ? `${min} minutes` : `${n.toLocaleString('en')} ${n === 1 ? 'hour' : 'hours'}`; };
export const titles = (n: number) => `${n.toLocaleString('en')} ${n === 1 ? 'title' : 'titles'}`;
export const starred = (n: number) => { const r = Math.round(n * 10) / 10; return `${r} ${r === 1 ? 'star' : 'stars'}`; };
/** The stars of what was played, each title once. */
export const average = (all: Play[]) => { const each = [...new Set(all.map(({ item }) => item))]; return each.reduce((sum, i) => sum + items[i]!.stars, 0) / (each.length || 1); };
/** The picture for a part of it: of whatever had the most time there, as wide as there is one, and light enough to read letters in. `skip` keeps two words from sharing one. */
export const picture = (all: Play[], skip: number[] = []) => { const top = most(all, ({ item }) => item), bright = (i: number) => { const [r, g, b] = items[i]!.rgb; return 0.3 * r + 0.6 * g + 0.1 * b > 92; }, free = top.filter(({ key }) => !skip.includes(key)), it = free.find(({ key }) => items[key]!.wide && bright(key)) ?? free.find(({ key }) => bright(key)) ?? free[0] ?? top[0]; return it && { key: it.key, art: items[it.key]!.wide ?? items[it.key]!.art }; };

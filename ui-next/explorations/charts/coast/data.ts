// Made up, but shaped like what Coast stores: one row of minutes per day, per media type.
import { allTitles, tall, titles } from '../../shared/data';
import { media, type Amount } from './media';
import type { Column, Level } from '../kit/Columns.svelte';
export const today = new Date(2026, 11, 23);
export function seeded(seed: number) { let s = seed; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const byKind = (k: string) => allTitles.filter(t => t.kind === k).map(t => t.id);
export type DayRow = { date: Date; parts: number[]; top: string[]; future: boolean };
export function year(amount: Amount): DayRow[] {
  const r = seeded(41), rows: DayRow[] = [], big = amount === 'loads' ? 5 : 1;
  const chance = [.62, .2, .24, .4, .55, .1], size = [70, 118, 95, 34, 42, 24];
  for (let d = new Date(2026, 0, 1); d.getFullYear() === 2026; d = new Date(2026, d.getMonth(), d.getDate() + 1)) {
    const future = d > today, w = d.getDay(), end = w === 0 || w === 6 ? 1.5 : w === 5 ? 1.25 : .85, m = d.getMonth();
    const mood = m === 6 || m === 7 ? .5 : m >= 10 || m === 0 ? 1.2 : .92, away = m === 7 && d.getDate() > 6 && d.getDate() < 19;
    const parts = media.map((_, i) => { const hit = r() < chance[i] * mood * (end > 1 ? 1.15 : .95), v = Math.round(size[i] * end * (.45 + r() * 1.1)); return hit && !away && !future ? v * big : 0; });
    if (amount === 'none') parts.fill(0);
    if (amount === 'little') parts.forEach((_, i) => parts[i] = d >= new Date(2026, 11, 21) && !future && (i === 0 || i === 3 && d.getDate() === 22) ? Math.max(12, parts[i] || 26) : 0);
    const top = parts.map((v, i) => ({ v, i })).filter(p => p.v).sort((a, b) => b.v - a.v).map(p => { const set = byKind(media[p.i].id); return set[Math.floor((d.getDate() + m * 3) / 9 + p.i) % set.length]; });
    rows.push({ date: d, parts, top, future });
  }
  return rows;
}
const add = (rows: DayRow[]) => media.map((_, i) => rows.reduce((a, d) => a + d.parts[i], 0));
export const sum = (parts: number[]) => parts.reduce((a, b) => a + b, 0);
export function timeLevels(rows: DayRow[]): (Level & { rows: DayRow[][] })[] {
  const past = rows.filter(d => !d.future), n = past.length, day = 864e5, at = (d: Date) => Math.round((+d - +new Date(2026, 0, 1)) / day);
  const long = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const col = (d: DayRow, tick: string): Column => ({ id: `d${at(d.date)}`, from: at(d.date), to: at(d.date) + 1, tick, name: long(d.date), parts: d.parts });
  const week = past.slice(-7), month = past.slice(-30);
  const months = Array.from({ length: 12 }, (_, m) => rows.filter(d => d.date.getMonth() === m && !d.future)).filter(m => m.length);
  const usual = (days: DayRow[]) => days.length ? sum(add(days)) / days.length : 0;
  const some = sum(add(past.slice(0, n - 30))) > 0;
  return [
    { id: 'week', from: n - 7, to: n, columns: week.map(d => col(d, d.date.toLocaleDateString('en-GB', { weekday: 'short' }))), usual: some ? usual(past.slice(-97, -7)) : undefined, rows: week.map(d => [d]) },
    { id: 'month', from: n - 30, to: n, every: 5, columns: month.map(d => ({ ...col(d, d.date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })), id: `m${at(d.date)}` })), usual: some ? usual(past.slice(-120, -30)) : undefined, rows: month.map(d => [d]) },
    { id: 'year', from: 0, to: n, columns: months.map((m, i) => ({ id: `y${i}`, from: at(m[0].date), to: at(m.at(-1)!.date) + 1, tick: m[0].date.toLocaleDateString('en-GB', { month: 'short' }).slice(0, 3), name: m[0].date.toLocaleDateString('en-GB', { month: 'long' }), parts: add(m) })), rows: months }
  ];
}
export function topTitles(days: DayRow[], most = 3) {
  const s = new Map<string, number>();
  for (const d of days) d.top.forEach((t, i) => s.set(t, (s.get(t) ?? 0) + sum(d.parts) / (i + 1)));
  return [...s].sort((a, b) => b[1] - a[1]).slice(0, most).map(x => x[0]);
}
/** Minutes a day in each hour, for every day, weekdays and weekends. */
export function hours(amount: Amount, set: string) {
  if (amount === 'none') return Array(24).fill(0);
  if (amount === 'little') return Array.from({ length: 24 }, (_, h) => h === 21 ? 26 : h === 22 ? 11 : 0);
  const week = [6, 2, 0, 0, 0, 0, 1, 7, 9, 2, 1, 1, 8, 5, 1, 1, 2, 5, 12, 19, 31, 44, 37, 19], end = [21, 14, 6, 1, 0, 0, 0, 2, 8, 17, 22, 18, 14, 19, 27, 30, 26, 21, 24, 29, 41, 48, 46, 34];
  const v = set === 'week' ? week : set === 'end' ? end : week.map((x, i) => (x * 5 + end[i] * 2) / 7);
  return v.map(x => amount === 'loads' ? Math.min(60, x * 1.25) : x * .56);
}
export const hourTitle = (h: number) => ['night-ferry', 'hollow-tide', 'glasshouse-nine', 'paper-astronomers', 'low-sun', 'emberline', 'kestrel-station', 'saltglass'][h < 2 ? 0 : h < 5 ? 1 : h < 8 ? 2 : h < 11 ? 3 : h < 14 ? 4 : h < 18 ? 5 : h < 21 ? 6 : 7];
export const hourName = (h: number) => h === 0 ? 'Midnight' : h === 12 ? 'Noon' : `${h % 12} ${h < 12 ? 'AM' : 'PM'}`;
export { titles, tall };

// Things you have rated or listened to. Twelve pieces of art stand in for many titles, so some are recoloured.
export const look = (n: number) => { const k = Math.floor(n / 12) % 6; return k ? `hue-rotate(${[0, 24, -28, 48, -56, 172][k]}deg) saturate(.9)` : undefined; };
const first = ['Quiet', 'Glass', 'Northern', 'Paper', 'Second', 'Hollow', 'Silver', 'Long', 'Last', 'Winter', 'Small', 'Burning'], second = ['Harbour', 'Orchard', 'Signal', 'Rooms', 'Summer', 'Machine', 'Garden', 'Weather', 'Letters', 'Coast', 'Parade', 'Island'];
const rated = [['0.5', 1], ['1', 2], ['1.5', 2], ['2', 6], ['2.5', 9], ['3', 19], ['3.5', 31], ['4', 34], ['4.5', 18], ['5', 10]] as const;
export const stars = rated.map(r => r[0]);
export function ratings(amount: Amount) {
  if (amount === 'none') return { tiles: [], each: 1 };
  const r = seeded(9); let n = 0; const kinds = [0, 0, 0, 1, 1, 1, 1, 2, 3, 4, 5];
  const tiles = rated.flatMap(([, c], pile) => Array.from({ length: amount === 'little' ? +(pile === 7 || pile === 9) : amount === 'loads' ? Math.max(1, Math.round(c * 1.1)) : c }, () => { const i = n++, k = kinds[Math.floor(r() * kinds.length)], set = allTitles, t = set[Math.floor(r() * 12)]; return { id: `r${i}`, pile, kind: media[k].id as string, name: i < 12 ? t.name : `${first[(i * 5) % 12]} ${second[(i * 7 + pile) % 12]}`, art: tall(t.id), look: look(Math.floor(r() * 60)) }; }));
  return { tiles, each: amount === 'loads' ? 40 : 1 };
}
export const artists = ['Ines Vale', 'Tomo Arden', 'The Low Lamps', 'Kit Marrow', 'Saoirse Bloom', 'Night Bus', 'Odile & Finch', 'Paper Lanterns', 'Juno Hale', 'Field Radio'].map((name, i) => ({ id: `a${i}`, name, art: tall(allTitles[(i * 5 + 6) % 12].id), look: look(i * 7) }));
export function plays(amount: Amount) {
  const r = seeded(23), peak = [10.5, 1, 4, 8, 6, 2.5, 9, 5, 11, 3], wide = [2.4, 1.6, 2, 2.6, 1.5, 1.8, 1.4, 2.2, 1.3, 4], loud = [150, 128, 96, 120, 104, 70, 88, 64, 110, 34];
  return Array.from({ length: 12 }, (_, m) => artists.map((_, i) => amount === 'none' ? 0 : amount === 'little' ? (m === 11 && i < 2 ? 4 - i * 3 : 0) : Math.round(([1.1, .8, .9, 1, .85, .7, .62, .4, .9, 1.15, 1.3, 1][m] * loud[i] * Math.exp(-(((m - peak[i]) / wide[i]) ** 2) / 2) + r() * 9) * (amount === 'loads' ? 38 : 1))));
}
export const genres = { mira: [['Slow drama', 88, 92], ['Science fiction', 81, 76], ['Mystery', 72, 80], ['Survival games', 66, 40], ['Ambient', 74, 78], ['Comedy', 38, 61], ['Horror', 22, 30]], oskar: [['Slow drama', 88, 34], ['Science fiction', 81, 84], ['Mystery', 72, 58], ['Survival games', 66, 95], ['Ambient', 74, 28], ['Comedy', 38, 70], ['Horror', 22, 81]], ana: [['Slow drama', 88, 79], ['Science fiction', 81, 90], ['Mystery', 72, 74], ['Survival games', 66, 52], ['Ambient', 74, 63], ['Comedy', 38, 44], ['Horror', 22, 15]] } as Record<string, [string, number, number][]>;

// Made up, but shaped like what Coast has: dated history, release dates and plans.
import { allTitles, people, tall, titles } from '../../shared/data'; import { look, today, year } from './data'; import { media, type Amount } from './media'; import { key, plus, type CalendarDay, type Entry } from '../kit/calendar/days'; import { minutes } from '../kit/scale';
const kind = (id: string) => media.find(m => m.id === titles[id].kind) ?? media[1];
const base = (id: string) => ({ art: tall(id), colour: kind(id).colour, icon: kind(id).icon });
export function calendar(amount: Amount) {
  const by = new Map<string, Entry[]>(), put = (d: Date, e: Omit<Entry, 'id'>) => { const k = key(d); by.set(k, [...(by.get(k) ?? []), { ...e, id: `${k}-${by.get(k)?.length ?? 0}` }]); };
  for (const d of year(amount)) if (!d.future && d.date < today) { const p = d.parts.map((v, i) => ({ v, i })).filter(x => x.v).sort((a, b) => b.v - a.v); d.top.forEach((t, i) => put(d.date, { ...base(t), name: titles[t].name, note: `${titles[t].kind === 'show' ? 'Watched' : { film: 'Watched', game: 'Played', book: 'Read', comic: 'Read', album: 'Listened', show: '' }[titles[t].kind]} for ${minutes(p[i]?.v ?? 0)}`, state: 'done' })); }
  if (amount === 'none') return by;
  const coming: [number, string, string, string][] = [[3, 'winterkeep', 'Winterkeep', 'Season 2, episode 1'], [10, 'winterkeep', 'Winterkeep', 'Episode 2'], [17, 'winterkeep', 'Winterkeep', 'Episode 3'], [24, 'winterkeep', 'Winterkeep', 'Episode 4'], [31, 'winterkeep', 'Winterkeep', 'Episode 5'], [9, 'amber-route', 'The Amber Route 2', 'In cinemas'], [16, 'glasshouse-nine', 'Glasshouse Nine 37', 'New issue'], [16, 'hollow-tide', 'Low Water Live', 'Ines Vale'], [31, 'emberline', 'Emberline Ashfall', 'Out on Steam'], [49, 'paper-astronomers', 'Second Astronomers', 'Tomas Reed'], [22, 'low-sun', 'High Moon', 'On your server'], [5, 'glasshouse-nine', 'Glasshouse Nine 36', 'New issue']];
  const plans: [number, string, string, string, string[]][] = [[0, 'kestrel-station', 'Kestrel Station', '8:30 PM with Mira', ['mira']], [2, 'night-ferry', 'Night Ferry', '7 PM, everyone at home', ['mira', 'oskar', 'ana']], [8, 'understory', 'Understory', '9 PM party', ['oskar', 'ana']], [13, 'saltglass', 'Saltglass', '8 PM with Ana', ['ana']]];
  for (const [n, id, name, note, who] of amount === 'little' ? plans.slice(1, 2) : plans) put(plus(today, n), { ...base(id), name, note, state: 'plan', faces: who.map(w => people[w].face) });
  for (const [n, id, name, note] of amount === 'little' ? coming.slice(0, 1) : coming) put(plus(today, n), { ...base(id), name, note, state: 'coming' });
  if (amount === 'loads') for (let n = 0; n < 60; n++) for (let k = 0; k < 3 + n % 4; k++) { const t = allTitles[(n * 5 + k * 3) % 12]; put(plus(today, n), { ...base(t.id), look: look(n * 7 + k), name: t.name, note: 'New episode', state: 'coming' }); }
  return by;
}
export const stretch = (by: Map<string, Entry[]>, from: Date, n: number): CalendarDay[] => Array.from({ length: n }, (_, i) => { const date = plus(from, i); return { date, entries: by.get(key(date)) ?? [] }; });
export const longDay = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
export const dayMonth = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
export const things = (n: number) => n === 1 ? 'one thing' : `${n} things`;

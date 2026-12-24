// One year and a bit, one row per day, and everything on it. Every widget reads this, so they cannot disagree with
// each other or with the hub. A day is a number: 0 is the first of January.
import { people, tall, titles, week } from '../../shared/data';
import { stars, ratings, sum, year } from '../../charts/coast/data'; import { calendar } from '../../charts/coast/calendar'; import { key, type CalendarDay, type Entry } from '../../charts/kit/calendar/days'; import { minutes } from '../../charts/kit/scale';
export const FIRST = new Date(2026, 0, 1), TODAY = 356, LAST = 430;
export type Thing = Entry & { title: string; v: number };
export type Day = { n: number; date: Date; v: number; things: Thing[]; when: 'past' | 'today' | 'ahead' };
export const dateOf = (n: number) => new Date(2026, 0, 1 + n);
const verb = { show: 'Watched', film: 'Watched', game: 'Played', book: 'Read', comic: 'Read', album: 'Listened' };
const idOf = (name: string) => Object.values(titles).find(t => t.name === name)?.id ?? (name.startsWith('Winterkeep') ? 'winterkeep' : 'low-sun');
const rows = year('normal'), said = calendar('normal');
const done = (n: number, i: number, id: string, v: number): Thing => ({ id: `${n}-${i}`, title: id, v, name: titles[id].name, note: `${verb[titles[id].kind]} for ${minutes(v)}`, art: tall(id), state: 'done' });
const ahead: Record<number, Thing[]> = {};
const put = (n: number, title: string, note: string, state: 'plan' | 'coming', who: string[] = [], name = titles[title].name) => (ahead[n] ??= []).push({ id: `${n}-${title}-${state}`, title, v: 0, name, note, art: tall(title), state, faces: who.map(w => people[w].face) });
put(356, 'kestrel-station', '9 PM with Mira', 'plan', ['mira']); put(358, 'night-ferry', '7 PM, everyone at home', 'plan', ['mira', 'oskar', 'ana']); put(358, 'low-sun', 'In cinemas', 'coming'); put(368, 'parallax-motel', 'Season 2 starts', 'coming');
for (let n = 357; n <= LAST; n++) for (const e of said.get(key(dateOf(n))) ?? []) if (!(n === 358)) put(n, idOf(e.name), e.note, e.state === 'plan' ? 'plan' : 'coming', Object.keys(people).filter(p => e.faces?.includes(people[p].face)), e.name);
export const base: Day[] = Array.from({ length: LAST + 1 }, (_, n) => {
  const date = dateOf(n), when = n < TODAY ? 'past' : n === TODAY ? 'today' : 'ahead', w = week[n - (TODAY - 6)], things: Thing[] = [];
  if (n <= TODAY) { if (w) w.items.forEach(([id, v], i) => things.push(done(n, i, id, v))); else { const p = rows[n].parts.filter(v => v).sort((a, b) => b - a); rows[n].top.forEach((id, i) => things.push(done(n, i, id, p[i]))); } }
  return { n, date, when, v: sum(things.map(t => t.v)), things: [...things, ...(ahead[n] ?? [])] };
});
export const past = base.slice(0, TODAY + 1), values = base.slice(0, 365).map(d => d.v);
export const totalOf = (from: number, to: number) => sum(past.slice(Math.max(0, from), to + 1).map(d => d.v));
/** What a stretch of days was mostly made of. */
export function made(days: Day[], most = 3) { const by = new Map<string, number>(); for (const d of days) for (const t of d.things) if (t.v) by.set(t.title, (by.get(t.title) ?? 0) + t.v); return [...by].sort((a, b) => b[1] - a[1]).slice(0, most).map(([id, v]) => ({ id, art: tall(id), v })); }
export const weeks = Array.from({ length: 51 }, (_, i) => totalOf(i * 7, i * 7 + 6)).map((v, i) => [4, 12, 31, 43].includes(i) ? 0 : v);
export const rated = ratings('normal').tiles, average = (rated.reduce((a, t) => a + +stars[t.pile], 0) / rated.length).toFixed(1);
export const say = (d: Date, o: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }) => d.toLocaleDateString('en-GB', o);
export const short = (n: number) => n === TODAY ? 'today' : n === TODAY - 1 ? 'yesterday' : n === TODAY + 1 ? 'tomorrow' : say(dateOf(n), { weekday: 'long', day: 'numeric', month: n > TODAY - 7 && n < TODAY + 7 ? undefined : 'short' });
export const pages = (days: Day[]): CalendarDay[] => days.map(d => ({ date: d.date, entries: d.things }));
export const nice = minutes;

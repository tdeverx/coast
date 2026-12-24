// What each chart is about, and the plain version of it. The chart, its sidebar page and the list view share these.
import { people, tall, titles, wide, allTitles } from '../../shared/data'; import { genres, hourName, hourTitle, hours, stars } from '../../charts/coast/data'; import type { Track } from '../../charts/kit/Record.svelte'; import type { Entry } from '../../charts/kit/calendar/days';
import { dateOf, FIRST, made, nice, past, rated, say, TODAY, totalOf, values, weeks, type Day } from './time'; import type { Id } from '../wall.svelte';
export const album: Track[] = ([['Hollow Tide', 252, 61, 0], ['Low Water', 208, 44, .05], ['Salt in the Wires', 231, 118, 0], ['Interval', 74, 9, .62], ['Ferry Lights', 287, 87, .02], ['Your Coat', 196, 36, .1], ['The Long Way Down', 344, 23, .41], ['Undertow', 219, 96, 0], ['Glass Harbour', 263, 52, .08], ['Morning, Finally', 311, 29, .12]] as const).map(([name, length, value, skips]) => ({ name, length, value, skips }));
export const plays = album.reduce((a, t) => a + t.value, 0);
export const words = ['The First Watch', 'Low Orbit', 'Quiet Hours', 'A Borrowed Sun', 'Drift', 'What the Crew Kept', 'Perigee', 'Salt and Static', 'The Long Dark', 'Tether', 'Small Weather', 'Return Leg', 'Night Shift', 'Ash on the Glass', 'The Third Signal', 'Umbra', 'A Room for Two', 'Slow Descent', 'Landfall', 'The Lock', 'Paper Moons', 'Half Light', 'The Quartermaster', 'Dead Reckoning', 'The Far Buoy', 'All Hands', 'Blackwater', 'Kestrel, Rising'];
// Stand-ins for stills: each episode has one picture, and it never changes.
const reel = allTitles.map(t => t.id), grade = 'sepia(.35) hue-rotate(165deg) saturate(.95)';
export const episodes = words.map((name, n) => { const s = n < 8 ? 1 : n < 18 ? 2 : 3, e = n - (s === 1 ? 0 : s === 2 ? 8 : 18) + 1; return { name, code: `S${s} E${e}`, season: s, done: n < 23, art: wide(reel[(n * 5 + s) % 12]), look: (n * 5 + s) % 12 === 5 ? undefined : grade, focus: `${20 + n * 37 % 60}% ${30 + n * 23 % 40}%`, zoom: 1.05 + n % 3 * .3 }; });
export const NEXT = 23;
export const game = { past: past.slice(-28).map((d, i) => { const v = d.things.find(t => t.title === 'emberline')?.v ?? 0; return v || [0, 74, 0, 0, 96, 122, 0][i % 7]; }), left: 21 * 60 };
export const best = 21, hoursOf = (set: string) => hours('normal', set);
export const match = (id: string) => genres[id] ?? genres.mira.map(([n, a, b], i) => [n, a, Math.max(8, Math.min(96, b + [14, -22, 9, -12, 18, -9, 11][(i + id.length) % 7]))] as [string, number, number]);
const art = ['saltglass', 'kestrel-station', 'understory', 'emberline', 'hollow-tide', 'amber-route', 'night-ferry'];
export const between = (id: string) => match(id).map(([name, a, b], i) => ({ name, a, b, art: wide(art[i]) }));
export const taste = ['mira', 'ana', 'devi', 'joss', 'wren', 'oskar'].map(id => ({ id, name: people[id].name, face: people[id].face, match: people[id].taste }));
export const monthName = (m: number) => say(new Date(2026, m, 1), { month: 'long' });
export const months = Array.from({ length: 12 }, (_, m) => past.filter(d => d.date.getMonth() === m));
type Row = [string, ...(string | number)[]];
/** The plain version, for the list view. */
export function table(id: Id, days: Day[], finish: number): { head: string[]; rows: Row[] } {
  if (id === 'week') return { head: ['Day', 'Time', 'Mostly'], rows: past.slice(-7).map(d => [say(d.date, { weekday: 'long' }), nice(d.v), d.things[0]?.name ?? '']) };
  if (id === 'month') return { head: ['Day', 'Time', 'Mostly'], rows: past.filter(d => d.date.getMonth() === 11).map(d => [say(d.date, { day: 'numeric', month: 'short' }), nice(d.v), d.things[0]?.name ?? '']) };
  if (id === 'year') return { head: ['Month', 'Time', 'Mostly'], rows: months.map((m, i) => [monthName(i), nice(m.reduce((a, d) => a + d.v, 0)), titles[made(m, 1)[0]?.id]?.name ?? '']) };
  if (id === 'record') return { head: ['Track', 'Plays', 'Skipped'], rows: album.map(t => [t.name, t.value, `${Math.round((t.skips ?? 0) * 100)}%`]) };
  if (id === 'rates') return { head: ['Stars', 'Titles'], rows: stars.map((s, p) => [s, rated.filter(t => t.pile === p).length]) };
  if (id === 'clock') return { head: ['Hour', 'Minutes a day'], rows: hoursOf('all').map((v, h) => [hourName(h), Math.round(v)]) };
  if (id === 'rings') return { head: ['Week of', 'Time'], rows: weeks.map((v, i) => [say(dateOf(i * 7), { day: 'numeric', month: 'short' }), v ? nice(v) : 'A rest']) };
  if (id === 'run') return { head: ['Episode', 'Name', ''], rows: episodes.map(e => [e.code, e.name, e.done ? 'Watched' : 'To go']) };
  if (id === 'finish') return { head: ['', ''], rows: [['Played', nice(31 * 60)], ['To go', nice(game.left)], ['A day', nice(game.left / finish)], ['Done by', say(dateOf(TODAY + finish), { day: 'numeric', month: 'long' })]] };
  if (id === 'taste') return { head: ['Friend', 'Match'], rows: taste.map(p => [p.name, `${p.match}%`]) };
  if (id === 'page' || id === 'plan') return { head: ['Day', 'On'], rows: days.slice(TODAY, TODAY + 7).map(d => [say(d.date, { weekday: 'long', day: 'numeric' }), d.things.map(t => t.name).join(', ') || 'Nothing yet']) };
  return { head: ['', ''], rows: [] };
}
/** A few rows of what is behind the thing you are touching. */
export function lines(id: Id, at: number | null, days: Day[]): { title: string; rows: Entry[] } | null {
  const row = (key: string, name: string, note: string, art: string, look?: string): Entry => ({ id: key, name, note, art, look, state: 'done' });
  const mostly = (m: Day[]) => made(m, 4).map(x => row(x.id, titles[x.id].name, nice(x.v), x.art));
  if (id === 'record') { const list = album.map((t, i) => ({ t, i })).sort((a, b) => b.t.value - a.t.value).slice(0, 5); return { title: 'Played most', rows: list.map(({ t, i }) => row(`t${i}`, t.name, `${t.value} plays${(t.skips ?? 0) > .25 ? `, skipped ${Math.round(t.skips! * 10)} times in 10` : ''}`, tall('hollow-tide'))) }; }
  if (id === 'rates') { const p = at ?? 9, set = rated.filter(t => t.pile === p); return { title: `${stars[p]} stars`, rows: set.slice(0, 5).map(t => row(t.id, t.name, titles[Object.keys(titles).find(k => tall(k) === t.art)!].meta.split(',')[0], t.art, t.look)) }; }
  if (id === 'clock') { const h = at ?? best, t = hourTitle(h); return { title: `Around ${hourName(h)}`, rows: [t, 'kestrel-station', 'hollow-tide'].filter((x, i, a) => a.indexOf(x) === i).map((x, i) => row(x, titles[x].name, ['Most nights', 'Now and then', 'Now and then'][i], tall(x))) }; }
  if (id === 'year') { const m = at === null ? null : dateOf(Math.min(at, TODAY)).getMonth(); return { title: m === null ? 'Mostly this year' : `Mostly in ${monthName(m)}`, rows: mostly(m === null ? past : months[m]) }; }
  if (id === 'rings') { const w = at ?? 50, set = past.slice(w * 7, w * 7 + 7); return { title: `The week of ${say(dateOf(w * 7), { day: 'numeric', month: 'long' })}`, rows: weeks[w] ? mostly(set) : [] }; }
  if (id === 'run') return { title: 'Up next', rows: episodes.slice(NEXT, NEXT + 4).map((e, i) => ({ ...row(`e${i}`, e.name, i ? i === 1 ? `${e.code}, tonight at 9 PM` : e.code : `${e.code}, ready now`, e.art, e.look) })) };
  if (id === 'finish') return { title: 'Also on the go', rows: [row('p', 'Paper Astronomers', '118 pages left, done on 2 January', tall('paper-astronomers')), row('s', 'Saltglass', '1 episode left', tall('saltglass'))] };
  if (id === 'coin') return { title: 'Earned with', rows: [row('c', 'Night Ferry', 'Watched the night it came out, 18 December', tall('night-ferry'))] };
  return null;
}
export { FIRST, values, totalOf };

// What there is to play. All made up. Times are in seconds.
import { titles } from '../shared/data';

export type Entry = { name: string; length: number; art: string; /** Where in the picture this one lives, for its still. */ look: string; done?: boolean };
export type Shelf = { id: string; kind: 'show' | 'film' | 'album'; name: string; of: string; list: Entry[] };
const looks = ['50% 40%', '22% 60%', '78% 45%', '35% 80%', '64% 62%', '12% 30%', '88% 70%'];
const make = (id: string, kind: Shelf['kind'], of: string, list: [string, number][], done = 0): Shelf => ({ id, kind, name: titles[id].name, of, list: list.map(([name, length], i) => ({ name, length, art: id, look: looks[i % 7], done: i < done })) });
const shelves: Record<string, Shelf> = Object.fromEntries([
  make('kestrel-station', 'show', 'Season 3', [['Cold Dock', 2940], ['The Long Relay', 2880], ['Vesper', 3010], ['Ninety Minutes of Air', 5400], ['Lantern Protocol', 2900], ['Dead Reckoning', 2880], ['Home Bearing', 3300]], 5),
  make('saltglass', 'show', 'Season 2', [['The Tide Table', 3000], ['Salt in the Locks', 2950], ['A Borrowed Coat', 3100], ['Low Water', 2890], ['The Low Door', 3000], ['What the Kiln Kept', 3240]], 4),
  make('hollow-tide', 'album', 'Ines Vale', [['Harbour Light', 192], ['Slack Water', 259], ['Bell Buoy', 326], ['Undertow', 213], ['The Long Groyne', 280], ['Spring Tide', 347]])
].map(s => [s.id, s]));
const minutes = (meta: string) => { const h = /(\d+)h/.exec(meta), m = /(\d+)m/.exec(meta); return ((h ? +h[1] * 60 : 0) + (m ? +m[1] : 0)) * 60 || 2880; };
export function shelf(id: string): Shelf {
  if (shelves[id]) return shelves[id]; const t = titles[id];
  return shelves[id] = t.kind === 'show' ? make(id, 'show', 'Season 1', [['Pilot Light', 2880], ['No Vacancy', 2820], ['The Second Key', 2940], ['Checkout', 3060]]) : t.kind === 'album' ? make(id, 'album', t.meta, [['One', 220], ['Two', 240]]) : make(id, 'film', t.meta.split(',')[0], [[t.name, minutes(t.meta)]]);
}
export const season = (s: Shelf) => /\d+/.exec(s.of)?.[0] ?? '1';

/** The film's own divisions. The first after the cold open is the opening titles, the last is the credits. */
export function chapters(length: number) { const end = length - Math.min(300, length * .05); return [0, 48, 136, ...[.24, .42, .6, .79].map(x => Math.round(length * x)), Math.round(end), length]; }

const said = ['You said it only lit when someone was coming home.', 'Then count again.', 'It was never locked. Nobody ever tried it.', 'How long has that been running?', 'She left it exactly the way she found it.', 'Don’t answer. It isn’t for us.', 'I know the way in the dark.', 'One more hour and we turn around.'];
/** A line now and then, so the subtitles have something to do. */
export function caption(t: number) { const i = Math.floor(t / 8), into = t % 8; return i % 3 !== 1 && into > 1.2 && into < 5.4 ? said[(i * 5) % said.length] : ''; }
export const clock = (s: number) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };

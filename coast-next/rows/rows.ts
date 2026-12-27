// What the rows are made of. All of it is made up: no real title, person, score or count.
import type { CardBadge } from '../../coastal';
import { from } from '../for-you/media';
import { people } from '../hub/people';
import { long } from '../card/badges';
import { made, type Title } from '../search/brain/library';

export type { Title };
export const titleOf = (id: string) => made.find((one) => one.id === id)!;

const drawn = from(0), of = (id: string) => drawn.find((one) => one.id === id)!;
/** In the order of the chart. `who` chose it, `moved` is since last week, `match` how much it is for you, `minutes` how long it takes, `has` what it shares with others. */
const facts: [id: string, who: number[], plays: number, moved: number | 'new', match: number, minutes: number, has: string[]][] = [
  ['night-ferry', [0, 1, 2, 3, 4], 31, 2, 96, 114, ['At sea', 'Slow', 'One night']],
  ['kestrel-station', [0, 1, 3, 4], 27, -1, 91, 98, ['Lonely places', 'Slow']],
  ['saltglass', [1, 2, 3, 4], 24, 'new', 88, 126, ['At sea', 'Lonely places']],
  ['parallax-motel', [0, 2, 4], 19, 0, 84, 92, ['One night', 'Lonely places']],
  ['understory', [1, 3, 4], 17, 4, 79, 141, ['Slow']],
  ['low-sun', [0, 3], 14, -2, 93, 107, ['Lonely places', 'Slow']],
  ['winterkeep', [2, 4], 12, 1, 72, 163, ['One night']],
  ['hollow-tide', [1, 4], 11, 'new', 90, 88, ['At sea', 'One night']],
  ['amber-route', [3], 8, -3, 68, 134, ['Slow']],
  ['emberline', [0], 6, 0, 64, 101, ['One night']],
];
export type Made = ReturnType<typeof of> & { title: Title; place: number; who: typeof people; faces: { name: string; art?: string }[]; plays: number; moved: number | 'new'; match: number; minutes: number; has: string[] };
export const chart: Made[] = facts.map(([id, who, plays, moved, match, minutes, has], i) => ({ ...of(id), title: titleOf(id), place: i + 1, who: who.map((at) => people[at]!), faces: who.map((at) => ({ name: people[at]!.name, art: people[at]!.face })), plays, moved, match, minutes, has }));
export const faceOf = ({ name, face }: (typeof people)[number]) => ({ name, art: face });
export { people };
/** As the rest of Coast says it. */
export const lasts = long;
const moves: (number | 'new')[] = [0, 2, -1, 'new', 4, -2, 1, 'new', -3, 0];
const listed = (kind: string) => made.filter((one) => one.kind === kind && one.medium === 'watch' && one.id !== 'room-nine');
/** Ten of one kind, for a list that says which. */
export const movies = listed('movie').slice(-10).map((title, i) => ({ id: title.id, title, place: i + 1, moved: moves[i]! }));
export const shows = listed('show').slice(0, 10).map((title, i) => ({ id: title.id, title, place: i + 1 }));
const art = (...ids: string[]) => ids.map((id) => of(id).tall!);
export const pairs = ([['night-ferry', 'hollow-tide'], ['parallax-motel', 'emberline'], ['kestrel-station', 'low-sun'], ['understory', 'winterkeep']] as const).map(([one, two]) => {
  const all = [one, two].map((id) => chart.find((title) => title.id === id)!), both = all[0]!.minutes + all[1]!.minutes;
  return { name: `${all[0]!.name} + ${all[1]!.name}`, line: `${lasts(both)} together`, arts: all.map(({ wide }) => wide!) };
});

/** The number of a card as a badge on it. */
export const numberOf = ({ place }: { place: number }): CardBadge[] => [{ id: 'place', label: String(place) }];
/** What was begun and how far. */
export const begun = ([['understory', 0.62], ['night-ferry', 0.18], ['winterkeep', 0.45], ['low-sun', 0.86], ['saltglass', 0.31], ['amber-route', 0.72]] as const).map(([id, done]) => { const one = chart.find((title) => title.id === id)!; return { ...one, done, left: `${lasts(Math.round(one.minutes * (1 - done)))} left` }; });
/** A page for each day. */
export const pages = ([['winterkeep', 25, 'Friday'], ['night-ferry', 26, 'Saturday'], ['hollow-tide', 27, 'Sunday'], ['parallax-motel', 28, 'Monday'], ['saltglass', 29, 'Tuesday'], ['emberline', 30, 'Wednesday'], ['kestrel-station', 31, 'Thursday'], ['paper-astronomers', 1, 'Friday'], ['low-sun', 2, 'Saturday']] as const).map(([id, day, when]) => ({ id, name: of(id).name, art: of(id).tall!, day, when }));
/** For filling an evening: films, and episodes that take up what is left. */
export const bits = [...chart.slice(0, 6), ...([['glasshouse-nine', 'Glasshouse Nine', 24], ['paper-astronomers', 'Paper Astronomers', 42], ['emberline', 'Emberline', 52], ['winterkeep', 'Winterkeep', 31]] as const).map(([id, name, minutes]) => ({ ...of(id), name, minutes }))].map(({ id, name, wide, minutes }) => ({ id, name, art: wide!, minutes }));
/** Every way to fill this long with two to four of them, the fullest first. */
export function evenings(room: number) {
  const found: { all: typeof bits; long: number }[] = [];
  const add = (from: number, all: typeof bits, long: number) => {
    if (all.length > 1 && long > room - 20) found.push({ all, long });
    if (all.length < 4) for (let i = from; i < bits.length; i++) if (long + bits[i]!.minutes <= room) add(i + 1, [...all, bits[i]!], long + bits[i]!.minutes);
  };
  add(0, [], 0);
  // The longest is what the evening is about, so it comes last.
  return found.sort((a, b) => b.long - a.long).map(({ all }) => all.toSorted((a, b) => a.minutes - b.minutes));
}
export const clock = (minutes: number) => `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
/** From warm to cold, by the colour of the artwork. By eye: Coast would work this out once for each picture. */
export const colours = ['emberline', 'amber-route', 'low-sun', 'saltglass', 'paper-astronomers', 'glasshouse-nine', 'understory', 'kestrel-station', 'winterkeep', 'night-ferry', 'hollow-tide', 'parallax-motel'].map((id) => ({ ...of(id), title: titleOf(id) }));
/** How many episodes are left. */
export const lefts = ([['kestrel-station', 'Kestrel Station', 2], ['saltglass', 'Saltglass', 5], ['winterkeep', 'Winterkeep', 8], ['understory', 'Understory', 12], ['amber-route', 'The Amber Route', 31]] as const).map(([id, name, many]) => ({ name, many, line: `${many} episodes left`, arts: [of(id).tall!] }));
export const rated = ([[5, 9, ['night-ferry', 'low-sun', 'saltglass', 'hollow-tide']], [4, 12, ['kestrel-station', 'understory', 'emberline', 'parallax-motel']], [3, 6, ['winterkeep', 'glasshouse-nine', 'paper-astronomers']], [2, 3, ['amber-route', 'emberline', 'winterkeep']], [1, 1, ['glasshouse-nine']]] as const).map(([stars, many, ids]) => ({ stars, name: `${stars} star${stars === 1 ? '' : 's'}`, line: `${many} title${many === 1 ? '' : 's'}`, many, arts: art(...ids) }));
export const cast = ([['Morgan', 'Ada Finch', '7 movies', 'night-ferry', 'saltglass'], ['June', 'Ines Calder', '5 movies', 'kestrel-station', 'low-sun'], ['Sol', 'Theo Marsh', '5 movies', 'parallax-motel', 'emberline'], ['Rowan', 'Wren Okoro', '4 movies', 'understory', 'winterkeep'], ['Pip', 'Nils Aker', '3 movies', 'hollow-tide', 'amber-route']] as const).map(([who, name, line, ...ids]) => ({ name, line, arts: [people.find((one) => one.name === who)!.face!, ...art(...ids)] }));
/** The same ten in the order of someone else. */
export const twins = [3, 0, 7, 1, 9, 2, 5, 8, 4, 6].map((at, i) => ({ ...chart[at]!, place: i + 1 }));
/** What a sentence can say: the kind of film, who loved it, and how long it may take. */
const genre: Record<string, string> = { 'night-ferry': 'mystery', 'kestrel-station': 'mystery', saltglass: 'drama', 'parallax-motel': 'thriller', understory: 'drama', 'low-sun': 'drama', winterkeep: 'thriller', 'hollow-tide': 'mystery', 'amber-route': 'road movie', emberline: 'thriller' };
export type Said = { kind: string; who: string; under: number };
export const fits = ({ kind, who, under }: Said) => chart.filter((one) => genre[one.id] === kind && one.who.some(({ name }) => name === who) && one.minutes <= under);
const could = { kind: [...new Set(Object.values(genre))], who: people.map(({ name }) => name), under: [90, 100, 120, 150, 180] };
/** The next thing one word can say that still leaves something. */
export function reword<K extends keyof Said>(said: Said, word: K): Said {
  const all = could[word] as Said[K][], from = all.indexOf(said[word]);
  for (let i = 1; i <= all.length; i++) { const now = { ...said, [word]: all[(from + i) % all.length]! }; if (fits(now).length) return now; }
  return said;
}

/** In the order of the light: from the last sun to the first. */
export const night = ([['amber-route', '18:20'], ['low-sun', '19:05'], ['saltglass', '19:40'], ['parallax-motel', '22:15'], ['paper-astronomers', '23:30'], ['night-ferry', '00:45'], ['winterkeep', '02:10'], ['hollow-tide', '03:35'], ['understory', '05:50'], ['glasshouse-nine', '07:00']] as const).map(([id, hour]) => ({ id, title: titleOf(id), art: of(id).wide!, hour }));
export const books = ([['understory', 'Below the Trees', 'June Alder', 412, 1], ['amber-route', 'The Courier', 'Theo Marsh', 248, 0.9], ['parallax-motel', 'Vacancy', 'Ines Calder', 196, 0.82], ['saltglass', 'The Keeper', 'Ada Finch', 520, 0.96], ['kestrel-station', 'A Quiet Orbit', 'Wren Okoro', 688, 1], ['paper-astronomers', 'Paper Astronomers', 'Nils Aker', 304, 0.88], ['hollow-tide', 'Undertow', 'Ada Finch', 356, 0.94], ['winterkeep', 'The Long Snow', 'Theo Marsh', 604, 1], ['low-sun', 'Harvest', 'Ines Calder', 172, 0.8], ['night-ferry', 'Last Crossing', 'June Alder', 440, 0.92], ['glasshouse-nine', 'Glasshouse', 'Wren Okoro', 280, 0.86], ['emberline', 'Ash', 'Nils Aker', 336, 0.97]] as const).map(([look, name, by, pages, high]) => ({ id: look, name, line: `${by}, ${pages} pages`, art: of(look).tall!, thick: pages / 700, high }));
export const dates = ([['kestrel-station', 'Far away\nOne woman\nNo sound'], ['hollow-tide', 'A storm\nTwo liars\nOne boat'], ['glasshouse-nine', 'Summer\nA locked door\nPink'], ['amber-route', 'A long drive\nOld friends\nDust'], ['winterkeep', 'Snowed in\nA secret\nTea'], ['emberline', 'Fire\nA promise\nRunning'], ['paper-astronomers', 'Children\nStars\nA lost father']] as const).map(([id, text]) => ({ ...chart.find((one) => one.id === id) ?? { minutes: 97 }, id, title: titleOf(id), name: of(id).name, art: of(id).tall!, text }));
/** Everyone is somewhere else in the same show. */
export const places = ['Low water', 'The keeper', 'Salt', 'Two lamps', 'Fog signal', 'The long night', 'Wreck', 'Spring tide'].map((name, i) => ({ id: `place-${i}`, name, line: `Episode ${i + 1}`, art: of(['saltglass', 'hollow-tide', 'kestrel-station', 'night-ferry', 'low-sun', 'understory', 'winterkeep', 'emberline'][i]!).wide!, faces: ([[2], [3, 4], [], [0], [], [], [1], []] as number[][])[i]!.map((at) => faceOf(people[at]!)) }));
/** Each has someone in it who is in the next one too. */
export const chain = ([['night-ferry', 'Ada Finch', 0], ['saltglass', 'Theo Marsh', 4], ['parallax-motel', 'Ines Calder', 3], ['low-sun', 'Wren Okoro', 1], ['understory', 'Nils Aker', 2], ['hollow-tide', 'Ada Finch', 0], ['kestrel-station', '', 0]] as const).map(([id, who, face]) => ({ id, title: titleOf(id), who, faces: who ? [{ name: who, art: people[face]!.face }] : [] }));
export const quotes = ([['saltglass', 'Keep the lamp lit. Someone is always late.', '1 hr 12 min in'], ['low-sun', 'We had one good summer and it lasted.', '48 min in'], ['parallax-motel', 'Nobody checks in twice.', '9 min in'], ['amber-route', 'If you see the sea, we went too far.', '1 hr 31 min in'], ['glasshouse-nine', 'It grows when you look away.', '22 min in'], ['emberline', 'Run first. Be brave later.', '1 hr 4 min in']] as const).map(([id, text, line]) => ({ id, title: titleOf(id), name: of(id).name, art: of(id).wide!, text, line }));
/** by hand: two slow waves and a quick one, so that no song looks like the next */
const loud = (seed: number) => Array.from({ length: 36 }, (_, i) => Math.min(1, 0.12 + 0.88 * Math.abs(Math.sin(i * (0.17 + seed * 0.03) + seed)) * (0.55 + 0.45 * Math.abs(Math.sin(i * (1.3 + seed * 0.21))))));
export const songs = ([['slow-harbour', 'Slow Harbour', 'June Alder', 'saltglass'], ['glass-weather', 'Glass Weather', 'The Low Tides', 'low-sun'], ['night-signals', 'Night Signals', 'Kestrel', 'parallax-motel'], ['paper-lanterns', 'Paper Lanterns', 'Harbour Choir', 'glasshouse-nine'], ['first-frost', 'First Frost', 'Ada Finch', 'winterkeep']] as const).map(([id, name, line, look], i) => ({ id, name, line, art: of(look).wide!, peaks: loud(i + 1) }));
export const twice = ([['understory', 2008, 412], ['saltglass', 2014, 520], ['kestrel-station', 1979, 688], ['low-sun', 2005, 172], ['winterkeep', 1993, 604], ['night-ferry', 2003, 440], ['emberline', 1988, 336], ['amber-route', 1974, 248]] as const).map(([id, year, pages]) => ({ id, title: titleOf(id), name: of(id).name, art: of(id).tall!, back: of(id).wide!, movie: `Movie, ${year}`, book: `Book, ${pages} pages` }));
export const riddles = ([['night-ferry', 0.45, 0.42], ['saltglass', 0.8, 0.16], ['kestrel-station', 0.2, 0.36], ['paper-astronomers', 0.5, 0.45], ['amber-route', 0.33, 0.62], ['winterkeep', 0.4, 0.62], ['parallax-motel', 0.3, 0.4], ['low-sun', 0.75, 0.55]] as const).map(([id, x, y]) => ({ id, title: titleOf(id), name: of(id).name, art: of(id).wide!, at: [x, y] as [number, number] }));

/** A made-up world: when each came out, and when in its story it happens. */
const told = ([['night-ferry', 2009, 1921], ['saltglass', 2011, 1890], ['low-sun', 2014, 1946], ['hollow-tide', 2016, 1902], ['kestrel-station', 2018, 2061], ['amber-route', 2020, 1933], ['understory', 2022, 1874], ['emberline', 2024, 1958]] as const).map(([id, out, set]) => ({ id, title: titleOf(id), out, set }));
const then = told.toSorted((a, b) => a.set - b.set);
export const tale = told.map((one, i) => ({ ...one, by: then.indexOf(one) - i }));
export const worlds = ([['Tidewater', '9 movies, 3 shows', 'hollow-tide', ['night-ferry', 'saltglass', 'low-sun', 'amber-route', 'understory', 'emberline']], ['The Long Dark', '6 movies, 5 shows', 'kestrel-station', ['parallax-motel', 'paper-astronomers', 'winterkeep', 'glasshouse-nine', 'emberline']], ['Ashfall', '4 movies, 1 show', 'emberline', ['low-sun', 'amber-route', 'understory', 'winterkeep']], ['Greenhouse', '2 movies, 4 shows', 'glasshouse-nine', ['understory', 'paper-astronomers', 'saltglass']], ['Northern', '5 movies', 'winterkeep', ['night-ferry', 'kestrel-station', 'hollow-tide', 'saltglass', 'low-sun']]] as const).map(([name, line, core, moons]) => ({ name, line, arts: [of(core).wide!, ...moons.map((id) => of(id).tall!)] }));
export const meets = ([['Night Ferry', 'Tidewater meets Northern', 'night-ferry', 'hollow-tide', 'winterkeep'], ['Parallax Motel', 'The Long Dark meets Ashfall', 'parallax-motel', 'kestrel-station', 'emberline'], ['Paper Astronomers', 'The Long Dark meets Greenhouse', 'paper-astronomers', 'kestrel-station', 'glasshouse-nine'], ['Low Sun', 'Tidewater meets Ashfall', 'low-sun', 'saltglass', 'amber-route'], ['Understory', 'Greenhouse meets Northern', 'understory', 'glasshouse-nine', 'winterkeep']] as const).map(([name, line, ...ids]) => ({ name, line, arts: ids.map((id) => of(id).wide!) }));
/** One story that splits after its third part and comes together again. The upper and the lower way take turns. */
const drawnForks = ([['saltglass', 'It begins'], ['low-sun', 'She stays'], ['hollow-tide', 'She leaves'], ['amber-route', 'She stays, part 2'], ['parallax-motel', 'She leaves, part 2'], ['night-ferry', 'Both at once']] as const).map(([id, line], i) => ({ id, title: titleOf(id), line, spans: i === 0 || i === 5, on: ([ 'apart', 'next', 'next', 'together', undefined, undefined ] as const)[i] }));
type Split = { name: string; stops: { name: string; line: string; tall: string; kind: string; year: number; spans: boolean; on?: 'next' | 'apart' | 'together' | null }[] };
/** A real one, only where the page is built with ROWS_SPLIT. */
declare const __SPLIT__: Split | null;
const real = typeof __SPLIT__ === 'undefined' ? null : __SPLIT__;
export const forked = real?.name ?? 'Where it splits';
export const forks = real ? real.stops.map(({ line, spans, on, ...one }, i) => ({ id: `split-${i}`, title: { ...one, id: `split-${i}`, medium: 'watch', genres: [], here: true, wide: null, large: null } as Title, line, spans, on: on ?? undefined })) : drawnForks;
/** Made-up networks. */
export const networks = ([['Harbour', '14 shows, 9 movies', ['saltglass', 'night-ferry', 'hollow-tide', 'low-sun', 'understory', 'winterkeep']], ['Parade', '22 shows', ['glasshouse-nine', 'paper-astronomers', 'parallax-motel', 'emberline', 'amber-route', 'low-sun']], ['Kestrel', '8 shows, 3 movies', ['kestrel-station', 'winterkeep', 'parallax-motel', 'night-ferry', 'paper-astronomers', 'hollow-tide']], ['Common', '31 shows, 12 movies', ['amber-route', 'understory', 'emberline', 'saltglass', 'low-sun', 'glasshouse-nine']]] as const).map(([name, line, ids]) => ({ name, line, ids: [...ids], arts: ids.map((id) => of(id).tall!) }));
const airs = (channel: string, ...all: [id: string, name: string, line: string, at: number, minutes: number][]) => ({ name: channel, all: all.map(([id, name, line, at, minutes], i) => ({ id: `${channel}-${i}`, of: id, name, line, art: of(id).wide!, at, minutes })) });
export const evening = [
  airs('Harbour', ['saltglass', 'Saltglass', 'Season 2, episode 4', 1140, 55], ['low-sun', 'Low Sun', 'Movie', 1200, 107], ['hollow-tide', 'Hollow Tide', 'Season 1 ends', 1310, 70]),
  airs('Parade', ['paper-astronomers', 'Paper Astronomers', 'Season 3, episode 1', 1155, 42], ['glasshouse-nine', 'Glasshouse Nine', 'Two episodes', 1200, 60], ['parallax-motel', 'Parallax Motel', 'Season 1, episode 6', 1265, 92]),
];
/** What a friend said about it. */
export const heardOf = ([['night-ferry', 3, 'I missed my stop because of this one.'], ['winterkeep', 2, 'Do not watch it alone. I did.'], ['low-sun', 4, 'The last ten minutes!'], ['paper-astronomers', 0, 'My dad would love this, and I never say that.'], ['parallax-motel', 1, 'Who checks in to that place?']] as const).map(([id, who, text]) => ({ id, title: titleOf(id), art: of(id).wide!, text, who: [faceOf(people[who]!)] }));
export const felt = ([['parallax-motel', 'Loudest 9 min in', [['😱', 0.1, 6], ['😂', 0.36, 2], ['😮', 0.62, 3], ['❤️', 0.92, 1]]], ['low-sun', 'Loudest at the end', [['😂', 0.08, 2], ['❤️', 0.4, 3], ['😢', 0.72, 4], ['😭', 0.95, 6]]], ['glasshouse-nine', 'Loudest 22 min in', [['😂', 0.2, 3], ['😂', 0.45, 6], ['😮', 0.68, 2], ['👏', 0.95, 4]]], ['winterkeep', 'Loudest halfway', [['😮', 0.15, 1], ['😱', 0.5, 6], ['😱', 0.7, 4], ['👏', 0.95, 2]]]] as const).map(([id, line, all]) => ({ id, title: titleOf(id), line, art: of(id).wide!, felt: all.map(([sign, at, many]) => ({ sign, at, many })) }));
export const splits = ([['amber-route', 1, 5], ['kestrel-station', 5, 2], ['glasshouse-nine', 2, 5], ['understory', 5, 3], ['emberline', 1, 4], ['hollow-tide', 4, 1], ['winterkeep', 3, 5]] as const).map(([id, ...given]) => ({ id, title: titleOf(id), given: [...given] }));
/** Who wants what tonight, by the places of `people`. The first of them is you. */
export const votes = ([['night-ferry', [1, 3]], ['low-sun', [4]], ['parallax-motel', [2]], ['winterkeep', []]] as const).map(([id, who]) => ({ id, title: titleOf(id), who: who.map((at) => people[at]!) }));

/** Made-up studios, people and prizes. */
export const reel = ([['understory', 1974], ['night-ferry', 1981], ['amber-route', 1988], ['saltglass', 1996], ['winterkeep', 2003], ['emberline', 2011], ['low-sun', 2019], ['kestrel-station', 2025]] as const).map(([id, year]) => ({ id, title: titleOf(id), art: of(id).wide!, year: String(year) }));
export const directors = ([['Ada Finch', '7 movies, 5 you’ve seen', 'night-ferry', 0, ['night-ferry', 'amber-route', 'winterkeep']], ['Theo Marsh', '4 movies, 4 you’ve seen', 'parallax-motel', 4, ['parallax-motel', 'emberline', 'glasshouse-nine']], ['Ines Calder', '9 movies, 2 you’ve seen', 'low-sun', 3, ['low-sun', 'saltglass', 'understory']], ['Wren Okoro', '3 movies, 1 you’ve seen', 'emberline', 1, ['emberline', 'hollow-tide', 'night-ferry']], ['Nils Aker', '11 movies, 6 you’ve seen', 'kestrel-station', 2, ['kestrel-station', 'paper-astronomers', 'low-sun']]] as const).map(([name, line, id, face, ids]) => ({ who: { name, art: people[face]!.face }, line, ids, art: of(id).wide! }));
export const palette = ['low-sun', 'saltglass', 'parallax-motel', 'glasshouse-nine', 'winterkeep', 'emberline', 'understory'].map((id) => ({ id, title: titleOf(id), art: of(id).wide! }));
export const letters = ([['night-ferry', 'Best picture'], ['low-sun', 'Best director'], ['kestrel-station', 'Best actress'], ['winterkeep', 'Best actor'], ['glasshouse-nine', 'Best animation'], ['hollow-tide', 'Best song']] as const).map(([id, prize]) => ({ id, title: titleOf(id), name: of(id).name, prize, art: of(id).tall! }));
/** Who was up for it each year, the winner in the middle. */
export const stages: Record<string, { id: string; title: Title; won: boolean }[]> = Object.fromEntries(([['2026', ['understory', 'amber-route', 'night-ferry', 'winterkeep', 'low-sun']], ['2025', ['saltglass', 'emberline', 'kestrel-station', 'hollow-tide', 'parallax-motel']], ['2024', ['night-ferry', 'glasshouse-nine', 'low-sun', 'paper-astronomers', 'understory']]] as const).map(([year, ids]) => [year, ids.map((id, i) => ({ id, title: titleOf(id), won: i === 2 }))]));
export const decorated = ([['night-ferry', 8], ['low-sun', 6], ['kestrel-station', 5], ['saltglass', 4], ['winterkeep', 3], ['emberline', 2], ['understory', 1]] as const).map(([id, many]) => ({ id, title: titleOf(id), many }));
export const should = ([['2026', 'night-ferry', 'low-sun'], ['2025', 'kestrel-station', 'saltglass'], ['2024', 'low-sun', 'glasshouse-nine'], ['2023', 'winterkeep', 'emberline']] as const).map(([year, won, yours]) => ({ name: `${of(yours).name}, not ${of(won).name}`, line: `Best picture, ${year}`, arts: [of(yours).wide!, of(won).wide!] }));

/** All of them, as the menu of the page has them. The ones with a star are my picks. */
const groups: { name: string; from: number; all: string[] }[] = [
  { name: 'Ranked', from: 1, all: ['Window numbers*', 'Votes*', 'Front runner', 'Skyline', 'Steps', 'Fan'] },
  { name: 'Rows', from: 7, all: ['Slices*', 'Decks*', 'As long as you have*', 'Pick for me', 'Double bill', 'Records', 'Days', 'Bricks', 'Someone’s row'] },
  { name: 'Titles', from: 16, all: ['Your match*', 'The name out of its artwork*', 'The reason follows you', 'This meets that', 'Who loves it*', 'What they share', 'Words out of the picture', 'A clock'] },
  { name: 'Today’s, refined', from: 24, all: ['Say why once*', 'Faces in the title*', 'A way along*', 'One row is larger'] },
  { name: 'New', from: 28, all: ['Half seen*', 'Where you left off*', 'A page a day*', 'This or that*', 'A full evening', 'By colour', 'Through the years', 'What is left', 'How you rate*', 'People you keep watching', 'Finish the sentence*', 'Your stars', 'You and a friend'] },
  { name: 'Newest', from: 41, all: ['One long night*', 'Ticket stubs', 'Books on a shelf*', 'Blind date', 'Where everyone is*', 'One leads to the next', 'Lines that stay with you*', 'What it sounds like', 'The book and the movie*', 'Guess the movie'] },
  { name: 'Universes', from: 51, all: ['Two ways through*', 'Worlds*', 'Where it splits', 'Where worlds meet*'] },
  { name: 'Networks', from: 56, all: ['Through the channels*', 'A wall for each*', 'Tonight’s guide'] },
  { name: 'Friends', from: 59, all: ['What they said*', 'Where they laughed*', 'You don’t agree', 'Tonight’s vote*'] },
  { name: 'Studios', from: 63, all: ['Through the name*', 'One long reel*'] },
  { name: 'Directors', from: 65, all: ['Clapperboards*', 'In their colours*'] },
  { name: 'Awards', from: 67, all: ['The envelope*', 'On the stage*', 'What it won', 'It should have won*'] },
  { name: 'Places', from: 71, all: ['A night at the movies*', 'Billboards on a night road*', 'By torchlight*', 'Scratch to see', 'From the train*', 'Weightless', 'Your stars in the sky*', 'Let it decide*'] },
  { name: 'Reviews', from: 79, all: ['The line that says it all*', 'Where everyone stands*', 'As subtitles*', 'What they all mention*', 'For and against'] },
  { name: 'Friends, on a page', from: 84, all: ['Along the show*', 'Drifting by', 'The sofa*', 'Postcards*', 'Windows at night*'] },
  { name: 'Streaks', from: 89, all: ['Tree rings*', 'A string of lights*', 'One long pill*', 'A vine', 'What you keep up*'] },
];
/** Two ideas that became the same row go by the first number. */
const shares: Record<number, number> = { 24: 16, 25: 20 };
/** Approved by Taylor, so no idea any more. The others keep their numbers. */
const approved = [1, 3, 8, 12, 13, 17, 18, 19, 22, 23, 27, 29, 34, 39, 42, 55, 57, 58, 63, 20, 52, 93];
export const ideas = groups.map(({ name, from, all }) => ({ name, line: `${from} to ${from + all.length - 1}`, all: all.map((one, i) => ({ number: from + i, name: one.replace('*', ''), mine: one.endsWith('*') })).filter(({ number }) => !approved.includes(number) && !shares[number]) }));
export const rowOf = (number: number) => String(shares[number] ?? number);
export const markOf = (number: number) => String(number);

/** What a row that is a place shows. `line` says why it is in there. */
const filmed = (line: (one: Made, i: number) => string, ...ids: string[]) => (ids.length ? ids.map((id) => chart.find((one) => one.id === id)!) : chart).map((one, i) => ({ id: one.id, name: one.name, line: line(one, i), wide: one.wide!, tall: one.tall! }));
export const placed = {
  cinema: filmed((_, i) => ['19:30, June and 4 others are going', '20:00', '20:15, Rowan is going', '21:00', '21:45', '22:10', '22:30'][i] ?? '23:00', 'night-ferry', 'low-sun', 'emberline', 'kestrel-station', 'saltglass', 'parallax-motel', 'winterkeep'),
  road: filmed(({ minutes }) => `On the way somewhere, ${lasts(minutes)}`, 'parallax-motel', 'amber-route', 'low-sun', 'night-ferry', 'emberline', 'winterkeep', 'saltglass'),
  torch: filmed(({ who }) => `${who[0]!.name} could not sleep`),
  scratch: filmed(({ minutes }) => lasts(minutes), 'hollow-tide', 'understory', 'emberline', 'low-sun', 'kestrel-station', 'saltglass', 'winterkeep', 'parallax-motel'),
  train: filmed((_, i) => ['The coast at dusk', 'A field in late summer', 'The dunes', 'The far north', 'Deep in the woods', 'Open water', 'The volcano'][i]!, 'saltglass', 'low-sun', 'amber-route', 'winterkeep', 'understory', 'night-ferry', 'emberline'),
  floating: filmed(({ minutes }) => lasts(minutes)),
  sky: filmed((_, i) => (i < 4 ? 'The Sailor, what you watch by the sea' : i < 7 ? 'The Fox, what keeps you up late' : 'The Lantern, what you watch again'), 'night-ferry', 'saltglass', 'hollow-tide', 'low-sun', 'emberline', 'parallax-motel', 'kestrel-station', 'winterkeep', 'understory', 'amber-route'),
  reels: filmed(({ minutes, match }) => `${lasts(minutes)}, ${match}% match`),
};

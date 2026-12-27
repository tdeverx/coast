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
/** Since last week: up, down or new. One that stayed says nothing. */
export const movedOf = ({ moved }: { moved: number | 'new' }): CardBadge[] => (moved === 'new' ? [{ id: 'moved', label: 'New' }] : moved > 0 ? [{ id: 'moved', label: `Up ${moved}` }] : moved < 0 ? [{ id: 'moved', label: `Down ${-moved}` }] : []);

const art = (...ids: string[]) => ids.map((id) => of(id).tall!);
export const piles = [
  { name: 'Lighthouse Trilogy', line: '3 movies', arts: art('saltglass', 'hollow-tide', 'night-ferry') },
  { name: 'Slow Trains', line: '6 movies', arts: art('kestrel-station', 'low-sun', 'amber-route') },
  { name: 'Snowed In', line: '4 movies', arts: art('winterkeep', 'glasshouse-nine', 'parallax-motel') },
  { name: 'Sol’s Sunday list', line: '9 titles', arts: art('emberline', 'understory', 'paper-astronomers') },
  { name: 'The Long Woods', line: '5 movies', arts: art('understory', 'winterkeep', 'saltglass') },
  { name: 'Late Shift', line: '7 titles', arts: art('parallax-motel', 'night-ferry', 'emberline') },
];
export const pairs = ([['night-ferry', 'hollow-tide'], ['parallax-motel', 'emberline'], ['kestrel-station', 'low-sun'], ['understory', 'winterkeep']] as const).map(([one, two]) => {
  const all = [one, two].map((id) => chart.find((title) => title.id === id)!), both = all[0]!.minutes + all[1]!.minutes;
  return { name: `${all[0]!.name} + ${all[1]!.name}`, line: `${lasts(both)} together`, arts: all.map(({ wide }) => wide!) };
});
export const records = ([['slow-harbour', 'Slow Harbour', 'June Alder', 'emberline'], ['glass-weather', 'Glass Weather', 'The Low Tides', 'low-sun'], ['paper-lanterns', 'Paper Lanterns', 'Harbour Choir', 'paper-astronomers'], ['first-frost', 'First Frost', 'Ada Finch', 'winterkeep'], ['night-signals', 'Night Signals', 'Kestrel', 'kestrel-station']] as const).map(([id, name, line, picture]) => ({ id, name, line, arts: [of(picture).wide!] }));
export const days = ([['saltglass', 28, 'Tomorrow'], ['winterkeep', 29, 'Tuesday'], ['low-sun', 31, 'Thursday'], ['understory', 3, 'January'], ['emberline', 9, 'January'], ['glasshouse-nine', 14, 'January']] as const).map(([id, day, when]) => ({ id, title: titleOf(id), art: of(id).wide!, day, when }));

/** The number of a card as a badge on it. */
export const numberOf = ({ place }: { place: number }): CardBadge[] => [{ id: 'place', label: String(place) }];
/** What was begun and how far. */
export const begun = ([['understory', 0.62], ['night-ferry', 0.18], ['winterkeep', 0.45], ['low-sun', 0.86], ['saltglass', 0.31], ['amber-route', 0.72]] as const).map(([id, done]) => { const one = chart.find((title) => title.id === id)!; return { ...one, done, left: `${lasts(Math.round(one.minutes * (1 - done)))} left` }; });
/** A series in three seasons, and the one episode someone is at. */
const seasons = [['Low water', 'The keeper', 'Salt', 'Two lamps', 'Fog signal', 'The long night', 'Wreck', 'Spring tide'], ['Nobody’s boat', 'Radio', 'The other shore', 'Undertow', 'Glass', 'A visitor', 'Storm glass', 'Ebb'], ['First light', 'The relief', 'North', 'Drift', 'What the sea kept', 'Harbour', 'The bell', 'Home']];
const stills = ['saltglass', 'hollow-tide', 'kestrel-station', 'night-ferry', 'low-sun', 'understory', 'winterkeep', 'glasshouse-nine', 'emberline', 'parallax-motel', 'amber-route'];
export const episodes = seasons.flatMap((all, season) => all.map((name, i) => ({ id: `${season}-${i}`, name, line: `Season ${season + 1}, episode ${i + 1}`, art: of(stills[(season * all.length + i) % stills.length]!).wide! })));
export const parts = seasons.map((all, i) => ({ at: i * all.length, title: `Season ${i + 1}` }));
export const next = 11;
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
export const decades = ([['’70s', 'amber-route', ['amber-route', 'kestrel-station']], ['’80s', 'parallax-motel', ['parallax-motel', 'glasshouse-nine', 'emberline']], ['’90s', 'winterkeep', ['winterkeep', 'paper-astronomers']], ['’00s', 'night-ferry', ['night-ferry', 'low-sun', 'understory']], ['’10s', 'saltglass', ['saltglass', 'hollow-tide']]] as const).map(([name, look, ids]) => ({ name, art: of(look).wide!, all: ids.map(titleOf) }));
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

/** All of them, as the menu of the page has them. The ones with a star are my picks. */
const groups: { name: string; from: number; all: string[] }[] = [
  { name: 'Ranked', from: 1, all: ['Window numbers*', 'Votes*', 'Front runner', 'Skyline', 'Steps', 'Fan'] },
  { name: 'Rows', from: 7, all: ['Slices*', 'Decks*', 'As long as you have*', 'Pick for me', 'Double bill', 'Records', 'Days', 'Bricks', 'Someone’s row'] },
  { name: 'Titles', from: 16, all: ['Your match*', 'The cover in the title*', 'The reason follows you', 'This meets that', 'Who loves it*', 'What they share', 'Words out of the picture', 'A clock'] },
  { name: 'Today’s, refined', from: 24, all: ['Say why once*', 'Faces in the title*', 'A way along*', 'One row is larger'] },
  { name: 'New', from: 28, all: ['Half seen*', 'Where you left off*', 'A page a day*', 'This or that*', 'A full evening', 'By colour', 'Through the years', 'What is left', 'How you rate*', 'People you keep watching', 'Finish the sentence*', 'Your stars', 'You and a friend'] },
];
export const ideas = groups.map(({ name, from, all }) => ({ name, line: `${from} to ${from + all.length - 1}`, all: all.map((one, i) => ({ number: from + i, name: one.replace('*', ''), mine: one.endsWith('*') })) }));
/** Two ideas that are the same row. */
const shares: Record<number, number> = { 24: 16, 25: 20 };
export const rowOf = (number: number) => String(shares[number] ?? number);
export const markOf = (number: number) => [number, ...Object.entries(shares).filter(([, row]) => row === number).map(([one]) => one)].join(', ');

// A year and a bit, one row for each day, and everything on it. Every widget, page and row reads this, so they cannot disagree. All made up.
// A day is a number: 0 is the first of January.
import type { Asked, ChartDay, ChartThing, Fit, Heaped, On, Past, Share, Track } from '../../coastal/charts';
import type { ChatLine } from '../../coastal';
import { friends, signs, type Friend } from '../friends/who';
import { from } from '../for-you/media';

const START = new Date(2026, 0, 1);
export const TODAY = 356, LAST = 430, FROM = 243;
export const first = START;
export const dateOf = (day: number) => new Date(START.getFullYear(), 0, 1 + day);
export const titles = from(0), titleOf = (id: string) => titles.find((title) => title.id === id)!;
/** The same numbers every time. */
function seeded(seed: number) { let s = seed; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const sum = (all: number[]) => all.reduce((total, one) => total + one, 0);

export type Kind = 'show' | 'film' | 'game' | 'book' | 'comic' | 'album';
const kinds: Record<Kind, { verb: string; often: number; long: number; of: string[] }> = {
  show: { verb: 'Watched', often: 0.62, long: 70, of: ['saltglass', 'parallax-motel', 'kestrel-station', 'winterkeep'] },
  film: { verb: 'Watched', often: 0.2, long: 118, of: ['night-ferry', 'amber-route', 'understory', 'low-sun'] },
  game: { verb: 'Played', often: 0.24, long: 95, of: ['emberline'] },
  book: { verb: 'Read', often: 0.4, long: 34, of: ['paper-astronomers'] },
  comic: { verb: 'Read', often: 0.1, long: 24, of: ['glasshouse-nine'] },
  album: { verb: 'Listened', often: 0.55, long: 42, of: ['hollow-tide'] },
};
const kindOf = (id: string) => (Object.keys(kinds) as Kind[]).find((kind) => kinds[kind].of.includes(id))!;
export const nice = (minutes: number) => { const all = Math.round(minutes); return all < 60 ? `${all}m` : [`${Math.floor(all / 60)}h`, all % 60 && `${all % 60}m`].filter(Boolean).join(' '); };

/** `minutes` is what was spent on it. */
export type Thing = ChartThing & { title: string; minutes: number };
export type Day = Omit<ChartDay, 'things'> & { things: Thing[]; minutes: number };
const did = (day: number, title: string, minutes: number): Thing => ({ id: `${day}-${title}`, title, minutes, name: titleOf(title).name, line: `${kinds[kindOf(title)].verb} for ${nice(minutes)}`, art: titleOf(title).tall });
/** The last seven, told in the hub as well, so these are set. */
const lately: [string, number][][] = [
  [['saltglass', 52], ['hollow-tide', 24]], [['night-ferry', 112], ['emberline', 64]], [['emberline', 145], ['kestrel-station', 96], ['paper-astronomers', 35]],
  [['amber-route', 128], ['saltglass', 104]], [['paper-astronomers', 42]], [['kestrel-station', 48], ['hollow-tide', 38], ['glasshouse-nine', 18]], [['saltglass', 29], ['hollow-tide', 16]],
];
const face = (name: string) => { const { art } = friends.find((friend) => friend.name === name)!; return { name, art }; };
export const wait = (day: number, title: string, line: string, who: string[] = [], name = titleOf(title).name): Thing => ({ id: `${day}-${title}-wait`, title, minutes: 0, name, line, art: titleOf(title).tall, wait: true, faces: who.length ? who.map(face) : undefined });
const waits: Thing[][] = [];
for (const [away, title, line, who, name] of [
  [0, 'kestrel-station', '9 PM with Mira', ['Mira']], [2, 'night-ferry', '7 PM with everyone', ['Mira', 'Oskar', 'Ana']], [2, 'low-sun', 'In cinemas'], [3, 'winterkeep', 'Season 2, episode 1'],
  [5, 'glasshouse-nine', 'New issue'], [8, 'understory', '9 PM party', ['Oskar', 'Ana']], [9, 'amber-route', 'In cinemas', [], 'The Amber Route 2'], [10, 'winterkeep', 'Episode 2'], [12, 'parallax-motel', 'Season 2 starts'],
  [13, 'saltglass', '8 PM with Ana', ['Ana']], [16, 'hollow-tide', 'New album', [], 'Low Water Live'], [17, 'winterkeep', 'Episode 3'], [22, 'low-sun', 'On your server', [], 'High Moon'], [24, 'winterkeep', 'Episode 4'], [31, 'emberline', 'Out now', [], 'Emberline Ashfall'], [49, 'paper-astronomers', 'New book', [], 'Second Astronomers'],
] as [number, string, string, string[]?, string?][]) (waits[TODAY + away] ??= []).push(wait(TODAY + away, title, line, who, name));

const chance = seeded(41);
export const base: Day[] = Array.from({ length: LAST + 1 }, (_, at) => {
  const date = dateOf(at), month = date.getMonth(), weekday = date.getDay(), things: Thing[] = [], set = lately[at - TODAY + 6];
  const long = weekday === 0 || weekday === 6 ? 1.5 : weekday === 5 ? 1.25 : 0.85, mood = month === 6 || month === 7 ? 0.5 : month >= 10 || month === 0 ? 1.2 : 0.92;
  const rolled = Object.values(kinds).map((kind, i) => ({ kind, i, hit: chance() < kind.often * mood * (long > 1 ? 1.15 : 0.95), minutes: Math.round(kind.long * long * (0.45 + chance() * 1.1)) }));
  // Away for twelve days in August.
  if (set) for (const [title, minutes] of set) things.push(did(at, title, minutes));
  else if (at < TODAY && !(month === 7 && date.getDate() > 6 && date.getDate() < 19)) for (const { kind, i, minutes } of rolled.filter(({ hit }) => hit).sort((a, b) => b.minutes - a.minutes)) things.push(did(at, kind.of[Math.floor((date.getDate() + month * 3) / 9 + i) % kind.of.length], minutes));
  return { at, date, when: at < TODAY ? 'past' : at === TODAY ? 'today' : 'ahead', minutes: sum(things.map(({ minutes }) => minutes)), things: [...things, ...(waits[at] ?? [])] };
});
export const past = base.slice(0, TODAY + 1), values = base.slice(0, 365).map(({ minutes }) => minutes);
/** What a stretch of days was mostly made of. */
export function mostly(days: Day[], many = 3) {
  const by = new Map<string, number>();
  for (const { things } of days) for (const { title, minutes } of things) if (minutes) by.set(title, (by.get(title) ?? 0) + minutes);
  return [...by].sort((a, b) => b[1] - a[1]).slice(0, many).map(([title, minutes]) => ({ title, minutes, name: titleOf(title).name, art: titleOf(title).tall }));
}
export const total = (days: Day[]) => sum(days.map(({ minutes }) => minutes));
export const months = Array.from({ length: 12 }, (_, month) => past.filter(({ date }) => date.getMonth() === month));
/** Months count on from January 2026, so 12 is the one after December. */
export const monthOf = (day: number) => { const date = dateOf(day); return (date.getFullYear() - START.getFullYear()) * 12 + date.getMonth(); };
/** One ring for each week that is over. Three of them were a rest. */
export const weeks = Array.from({ length: 51 }, (_, week) => ([4, 12, 43].includes(week) ? 0 : total(past.slice(week * 7, week * 7 + 7))));
export const say = (date: Date, how: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }) => date.toLocaleDateString('en-GB', how);
export const dayMonth = (day: number) => say(dateOf(day), { day: 'numeric', month: 'long' });
/** How someone would say which day that is. */
export const called = (day: number) => ({ [TODAY - 1]: 'Yesterday', [TODAY]: 'Today', [TODAY + 1]: 'Tomorrow' })[day] ?? say(dateOf(day), Math.abs(day - TODAY) < 7 ? { weekday: 'long' } : { weekday: 'long', day: 'numeric', month: 'short' });
/** The same in the middle of a sentence. */
export const onDay = (day: number) => (Math.abs(day - TODAY) < 2 ? called(day).toLowerCase() : `on ${called(day)}`);

/** Minutes in each hour of a day: every day, weekdays, weekends. */
const work = [6, 2, 0, 0, 0, 0, 1, 7, 9, 2, 1, 1, 8, 5, 1, 1, 2, 5, 12, 19, 31, 44, 37, 19], rest = [21, 14, 6, 1, 0, 0, 0, 2, 8, 17, 22, 18, 14, 19, 27, 30, 26, 21, 24, 29, 41, 48, 46, 34];
export const hours = { all: work.map((one, i) => ((one * 5 + rest[i] * 2) / 7) * 0.56), week: work.map((one) => one * 0.56), end: rest.map((one) => one * 0.56) };
export const hourTitle = (hour: number) => titleOf(hour < 2 ? 'night-ferry' : hour < 5 ? 'hollow-tide' : hour < 8 ? 'glasshouse-nine' : hour < 11 ? 'paper-astronomers' : hour < 14 ? 'low-sun' : hour < 18 ? 'emberline' : hour < 21 ? 'kestrel-station' : 'saltglass');
export const hourName = (hour: number) => (hour === 0 ? 'Midnight' : hour === 12 ? 'Noon' : `${hour % 12} ${hour < 12 ? 'AM' : 'PM'}`);

export const stars = ['0.5', '1', '1.5', '2', '2.5', '3', '3.5', '4', '4.5', '5'];
const pick = seeded(9);
export const rated: Heaped[] = [1, 2, 2, 6, 9, 19, 31, 34, 18, 10].flatMap((many, pile) => Array.from({ length: many }, (_, i) => { const title = titles[Math.floor(pick() * titles.length)]; return { id: `${pile}-${i}`, pile, name: title.name, art: title.tall }; }));
export const average = (sum(rated.map(({ pile }) => Number(stars[pile]))) / rated.length).toFixed(1);

export const album: Track[] = ([['Hollow Tide', 252, 61, 0], ['Low Water', 208, 44, 0.05], ['Salt in the Wires', 231, 118, 0], ['Interval', 74, 9, 0.62], ['Ferry Lights', 287, 87, 0.02], ['Your Coat', 196, 36, 0.1], ['The Long Way Down', 344, 23, 0.41], ['Undertow', 219, 96, 0], ['Glass Harbour', 263, 52, 0.08], ['Morning, Finally', 311, 29, 0.12]] as const).map(([name, length, value, skips]) => ({ name, length, value, skips }));
export const plays = sum(album.map(({ value }) => value));

const names = ['The First Watch', 'Low Orbit', 'Quiet Hours', 'A Borrowed Sun', 'Drift', 'What the Crew Kept', 'Perigee', 'Salt and Static', 'The Long Dark', 'Tether', 'Small Weather', 'Return Leg', 'Night Shift', 'Ash on the Glass', 'The Third Signal', 'Umbra', 'A Room for Two', 'Slow Descent', 'Landfall', 'The Lock', 'Paper Moons', 'Half Light', 'The Quartermaster', 'Dead Reckoning', 'The Far Buoy', 'All Hands', 'Blackwater', 'Kestrel, Rising'];
export const seasons = [8, 10, 10], NEXT = 23;
export const episodes = names.map((name, i) => { const season = i < 8 ? 1 : i < 18 ? 2 : 3; return { name, code: `S${season} E${i - (season === 1 ? 0 : season === 2 ? 8 : 18) + 1}` }; });

/** What was played of the game in the last four weeks, and how much of it is left. */
export const game = { past: past.slice(-28).map(({ things }, i) => things.find(({ title }) => title === 'emberline')?.minutes ?? [0, 74, 0, 0, 96, 122, 0][i % 7]), left: 21 * 60 };

/** Whoever is closest first. */
export const taste = friends.filter(({ art }) => art).sort((a, b) => b.match - a.match).slice(0, 7).map(({ id, name, art, match }) => ({ id, name, art, match }));
const subjects: [string, string, number][] = [['Slow drama', 'saltglass', 88], ['Science fiction', 'kestrel-station', 81], ['Mystery', 'understory', 72], ['Survival games', 'emberline', 66], ['Ambient', 'hollow-tide', 74], ['Comedy', 'amber-route', 38], ['Horror', 'night-ferry', 22]];
/** The closer someone is, the closer they stand on each. */
export const between = (id: string): Share[] => { const roll = seeded([...id].reduce((all, letter) => all * 31 + letter.charCodeAt(0), 7)), { match } = taste.find((one) => one.id === id)!; return subjects.map(([name, title, a]) => ({ name, art: titleOf(title).wide, a, b: Math.max(4, Math.min(97, Math.round(a + (roll() - 0.5) * 3.4 * (100 - match)))) })); };

/** What Coast would put on next, the likeliest first: how long it takes, and why this one. */
export const picks = ([['understory', 'A film, 1h 41m', 'Ana gave it 5 stars'], ['parallax-motel', 'A series, 48m each', 'Close to Saltglass'], ['low-sun', 'A film, 2h 4m', 'On your list since May'], ['winterkeep', 'Season 2, 52m each', 'You asked for it'], ['glasshouse-nine', 'Issue 9, 20m', 'New this week']] as const).map(([id, line, why]) => ({ id, name: titleOf(id).name, art: titleOf(id).tall, wide: titleOf(id).wide, line, why }));
/** The last seven days by what was done with them. `doing` is how a sentence says it, `most` what it mostly was. */
export const split = ([['Watch', 'watching', ['show', 'film']], ['Play', 'playing', ['game']], ['Listen', 'listening', ['album']], ['Read', 'reading', ['book', 'comic']]] as [string, string, Kind[]][]).map(([name, doing, of]) => {
  const days = past.slice(-7).map((day) => ({ ...day, things: day.things.filter(({ title }) => of.includes(kindOf(title))) })), most = mostly(days, 3);
  return { name, doing, value: total(days.map((day) => ({ ...day, minutes: sum(day.things.map(({ minutes }) => minutes)) }))), art: most[0] ? titleOf(most[0].title).wide : '', most };
});

// What the widgets that grew out of For You show. The same friends, titles and party as the hub.
const hows: Record<Friend['how'], On['faces'][number]['status']> = { open: { label: 'Open', tone: 'info' }, online: { label: 'Online', tone: 'success' }, away: { label: 'Away', tone: 'warning' }, busy: { label: 'Busy', tone: 'danger' }, offline: undefined };
export const faceOf = (name: string) => { const { art, how } = friends.find((friend) => friend.name === name)!; return { name, art, status: hows[how] }; };
/** Everything a friend is on right now, one for each thing, and what can be joined first: Joss saved you a seat, and Mira is Open. */
export const around: (On & { line: string })[] = [...Map.groupBy(friends.filter(({ doing }) => doing), ({ doing }) => doing!.id)].map(([id, all]) => {
  const { name, medium, left } = all[0].doing!;
  return { id, name, faces: all.map(({ name }) => faceOf(name)), can: medium === 'watch', icon: medium === 'watch' ? undefined : signs[medium], line: left ? `${nice(left)} left` : { watch: 'Watching', read: 'Reading', play: 'Playing' }[medium] };
}).sort((a, b) => Number(!!b.can) - Number(!!a.can) || b.faces.length - a.faces.length);
export const and = (names: string[]) => (names.length < 2 ? names.join() : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

const who = (name: string) => ({ name, art: friends.find((friend) => friend.name === name)!.art });
/** The last thing watched together, and what the others made of it. Yours is still missing. */
export const watched = { title: 'low-sun', when: 'Monday', with: ['Joss', 'Devi'], lines: [
  { id: 'devi', text: '8 out of 10. That last shot', from: who('Devi') },
  { id: 'joss', text: 'Too long. Still cried', from: who('Joss'), signs: [{ sign: '😂', count: 1, by: [who('Devi')] }] },
] satisfies ChatLine[] };
/** What you are in the middle of, the shortest first, and how long someone can have. It is twenty to ten. */
export const carry: Fit[] = ([['emberline', 8], ['saltglass', 24], ['understory', 41], ['night-ferry', 72]] as const).map(([id, minutes]) => ({ id, name: titleOf(id).name, art: titleOf(id).wide, minutes }));
export const times = [{ value: '15', label: '15m', minutes: 15, long: 'A quarter of an hour' }, { value: '30', label: '30m', minutes: 30, long: 'Half an hour' }, { value: '60', label: '1h', minutes: 60, long: 'An hour' }, { value: '120', label: '2h', minutes: 120, long: 'Two hours' }];
const NOW = 21 * 60 + 40;
export const doneBy = (minutes: number) => { const at = NOW + minutes; return `${Math.floor(at / 60) % 12 || 12}:${String(at % 60).padStart(2, '0')} PM`; };
/** What you asked for, and how far each has come. */
export const asked: (Asked & { line: string })[] = ([['winterkeep', 1, 'Season 2 is here'], ['parallax-motel', 0.62, 'On its way, a little over half'], ['amber-route', 0, 'Waiting for an answer'], ['glasshouse-nine', 0, 'Asked for on Monday']] as const).map(([id, here, line]) => ({ id, name: titleOf(id).name, art: titleOf(id).tall, here, line }));
/** Who could watch along, and what each has saved. */
export const company = ['Mira', 'Joss', 'Devi', 'Ana', 'Theo'].map(faceOf);
const lists: Record<string, string[]> = { Mira: ['understory', 'winterkeep', 'glasshouse-nine'], Joss: ['amber-route', 'parallax-motel', 'low-sun'], Devi: ['understory', 'amber-route', 'parallax-motel'], Ana: ['parallax-motel', 'understory', 'winterkeep'], Theo: ['parallax-motel', 'low-sun', 'understory'] };
/** The first thing on your own list that all of them saved too. */
export const shared = (mine: string[], names: string[]) => { const id = names.length ? mine.find((one) => names.every((name) => lists[name]?.includes(one))) : undefined; return id ? titleOf(id) : undefined; };
/** What you watched, from lately to long ago. */
export const back: (Past & { line: string })[] = ([['kestrel-station', 'Last week', 'season 3, on your own'], ['amber-route', 'A month ago', 'with Joss'], ['emberline', 'Six months ago', 'season 2, in two days'], ['paper-astronomers', 'A year ago', 'with Ana, twice']] as const).map(([id, when, line]) => ({ id, name: titleOf(id).name, art: titleOf(id).wide, when, line }));

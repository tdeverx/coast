// All made up, and only here to have something to show: titles, people and what an app might say about them.
import moving from './art/saltglass-trailer.mp4?url';
import { lasts, type Bar, type Featured, type NoteContent, type Person, type Playing, type Told } from '../index';

const pictures = import.meta.glob('./art/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const drawings = import.meta.glob('./faces/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const title = (id: string, name: string) => ({ id, name, wide: pictures[`./art/${id}-wide.webp`]!, tall: pictures[`./art/${id}-tall.webp`]! });
export const titles = [
  title('saltglass', 'Saltglass'), title('night-ferry', 'Night Ferry'), title('amber-route', 'The Amber Route'),
  title('low-sun', 'Low Sun'), title('kestrel-station', 'Kestrel Station'), title('winterkeep', 'Winterkeep'),
];
export const [saltglass, ferry, amber, sun, kestrel, winter] = titles as [Title, Title, Title, Title, Title, Title];
type Title = (typeof titles)[number];

const person = (name: string, line: string, lock = false): Person => ({ id: name.toLowerCase(), name, line, lock, face: drawings[`./faces/${name.toLowerCase()}.svg`]! });
export const people = [person('Morgan', 'Owner'), person('Rowan', 'Linked', true), person('Pip', 'Managed'), person('June', 'Managed'), person('Sol', 'Managed')];
export const [morgan, rowan, pip, june, sol] = people as [Person, Person, Person, Person, Person];
const faces = (...who: Person[]) => who.map(({ name, face }) => ({ name, art: face }));

const none = () => {};
export const notes = {
  invite: { id: 'invite', title: 'June saved you a seat', line: 'Night Ferry, with Sol', faces: faces(june, sol), art: ferry.wide, left: 252, actions: [{ text: 'Join', tone: 'success', run: none }] },
  party: { id: 'party', title: 'Kestrel Station', line: 'With June and Sol', faces: faces(june, sol), art: kestrel.wide, big: true, actions: [{ text: 'Leave', tone: 'danger', run: none }] },
  now: { id: 'now', title: 'Night Ferry', line: 'With June and Sol', faces: faces(morgan, june, sol), art: ferry.wide, big: 'tall', actions: [{ text: 'See more', run: none }, { text: 'Leave', icon: 'logout', tone: 'danger', run: none }], open: none },
  asked: { id: 'asked', title: 'Rowan asked for a movie', line: 'The Amber Route', faces: faces(rowan), art: amber.wide, actions: [{ text: 'Approve', icon: 'check', tone: 'success', run: none }, { text: 'Turn down', icon: 'close', tone: 'danger', run: none }] },
  friend: { id: 'friend', title: 'Rowan', line: 'Saltglass', faces: [{ name: rowan.name, art: rowan.face, status: { label: 'Online', tone: 'success' } }], art: saltglass.wide, sign: 'film', open: none },
  coming: { id: 'coming', title: 'Winterkeep is coming', line: 'Downloading', art: winter.wide, done: 0.6 },
  ready: { id: 'ready', title: 'Low Sun is ready', line: 'You asked for it on Monday', art: sun.wide, stays: lasts.read },
  wrong: { id: 'wrong', title: 'Your rating didn’t save', line: 'The server didn’t answer', icon: 'warning', tone: 'danger', actions: [{ text: 'Try again', run: none }] },
  saved: { id: 'saved', title: 'Rating saved', icon: 'check', tone: 'success', stays: lasts.read },
} satisfies Record<string, NoteContent>;

/** What happened while someone was away. */
export const told: Told[] = [
  { id: 'seat', words: [{ name: june.name, art: june.face, someone: true, open: none }, ' saved you a seat for ', { name: 'Night Ferry', art: ferry.wide, open: none }, '.'], actions: [{ text: 'Join', tone: 'success', run: none }, { text: 'Not today', run: none }] },
  { id: 'ready', words: [{ name: 'Low Sun', art: sun.wide, open: none }, ' is ready. You asked for it on Monday.'], actions: [{ text: 'Play', icon: 'play', tone: 'success', run: none }] },
  { id: 'near', words: [{ name: rowan.name, art: rowan.face, someone: true, open: none }, ' is only one episode behind you on ', { name: 'Saltglass', art: saltglass.wide, open: none }, '.'] },
];
/** A week of evenings, and who takes how much of a line. */
export const days: Bar[] = titles.map(({ id, name, tall }, i) => ({ id, art: tall, short: 'MTWTFS'[i], label: `${name}, ${i + 1} hours`, much: [0.4, 0.6, 1, 0.8, 0.5, 0.2][i]! }));
export const shares: Bar[] = titles.slice(0, 3).map(({ id, name, wide }, i) => ({ id, art: wide, label: name, much: [0.6, 0.3, 0.1][i]! }));

export const film: Playing = { id: 'night-ferry', kind: 'film', title: 'Night Ferry', art: ferry.wide, at: 1710, length: 6840,
  chapters: [{ at: 0, title: 'The last boat' }, { at: 820, title: 'Fog' }, { at: 1850, title: 'Lights on the water' }, { at: 3150, title: 'The second bell' }, { at: 4650, title: 'Open sea' }],
  segments: [{ type: 'Recap', start: 0, end: 150 }, { type: 'Intro', start: 150, end: 290 }, { type: 'Outro', start: 6360, end: 6840 }] };
/** The record that song is on, and its words, which are ours. */
export const album = { name: 'Low Sun', art: sun.wide, on: 1, tracks: [{ name: 'First Light', length: 172 }, { name: 'Slow Harbour', length: 214 }, { name: 'Gulls', length: 148 }, { name: 'Tide Table', length: 251 }, { name: 'Lamp Oil', length: 190 }, { name: 'Low Sun', length: 305 }] };
export const verse = [{ at: 62, text: 'The boats come in on borrowed light' }, { at: 70, text: 'And no one asks them where they’ve been' }, { at: 78, text: 'Slow harbour, hold the rope for me' }, { at: 86, text: 'I’ll be along when the wind is thin' }, { at: 95, text: 'There’s salt on every windowsill' }, { at: 104, text: 'A kettle humming on its own' }, { at: 113, text: 'Slow harbour, keep the lantern lit' }, { at: 122, text: 'It’s only dark until we’re home' }];
export const song: Playing = { id: 'slow-harbour', kind: 'song', title: 'Slow Harbour', line: 'June Alder', art: sun.wide, at: 84, length: 214 };
export const statuses = [{ value: 'open', label: 'Open', tone: 'info' as const }, { value: 'online', label: 'Online', tone: 'success' as const }, { value: 'away', label: 'Away', tone: 'warning' as const }, { value: 'busy', label: 'Busy', tone: 'danger' as const }];
/** Any four digits will do, except four zeros, to see a wrong one. by hand: as long as a server takes */
export const unlock = async (_id: string, digits: string) => { await new Promise((done) => setTimeout(done, 300)); return digits !== '0000'; };

/** Six seconds of a drawing, with black bars like a real one has. */
export const trailer = { src: moving, part: { x: 0, y: 44, width: 640, height: 272 } };

/** The titles a hero has: one with a trailer, one with only a picture, and one with neither. */
export const featured: Featured[] = [
  { id: saltglass.id, name: saltglass.name, art: saltglass.wide, facts: [{ label: 'Movie', href: '#movies' }, '2026', '1 h 54', { label: 'Mystery', href: '#mystery' }], story: 'A lamp keeper finds the sea has kept a copy of every light she ever lit.', note: 'On your watchlist', trailer },
  { id: ferry.id, name: ferry.name, art: ferry.wide, path: [{ label: 'Harbour Light', href: '#show' }, { label: 'season 2', href: '#season' }, 'episode 3'], facts: ['12 October 2025', '48 min'], story: 'The last boat of the season leaves with one passenger too many.' },
  { id: 'without', name: 'The Lighthouse Keeper’s Almanac of Lost Ships', tint: 'var(--info)', facts: ['Show'] },
];

// Everybody and everything here is made up.
const files = import.meta.glob('./art/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const wide = (id: string) => files[`./art/${id}-wide.webp`];
export const tall = (id: string) => files[`./art/${id}-tall.webp`];

export type Kind = 'show' | 'film' | 'album' | 'game' | 'book' | 'comic';
export type Title = { id: string; name: string; kind: Kind; meta: string; glow: string; focus?: string };
const list: Title[] = [
  { id: 'saltglass', name: 'Saltglass', kind: 'show', meta: 'Drama, 2 seasons', glow: '#f08aa0' },
  { id: 'night-ferry', name: 'Night Ferry', kind: 'film', meta: 'Thriller, 1h 52m', glow: '#4d93b0' },
  { id: 'amber-route', name: 'The Amber Route', kind: 'film', meta: 'Adventure, 2h 8m', glow: '#f08a3c' },
  { id: 'understory', name: 'Understory', kind: 'film', meta: 'Mystery, 1h 41m', glow: '#86b56a' },
  { id: 'parallax-motel', name: 'Parallax Motel', kind: 'show', meta: 'Sci-fi, 1 season', glow: '#d63fa8' },
  { id: 'kestrel-station', name: 'Kestrel Station', kind: 'show', meta: 'Sci-fi, 3 seasons', glow: '#69b7dc' },
  { id: 'hollow-tide', name: 'Hollow Tide', kind: 'album', meta: 'Ines Vale', glow: '#ef8263' },
  { id: 'emberline', name: 'Emberline', kind: 'game', meta: 'Survival', glow: '#ef5a2d' },
  { id: 'paper-astronomers', name: 'Paper Astronomers', kind: 'book', meta: 'Tomas Reed', glow: '#e9c98f' },
  { id: 'glasshouse-nine', name: 'Glasshouse Nine', kind: 'comic', meta: 'Issue 6', glow: '#66c9a4' },
  { id: 'low-sun', name: 'Low Sun', kind: 'film', meta: 'Drama, 1h 36m', glow: '#f2a566' },
  { id: 'winterkeep', name: 'Winterkeep', kind: 'show', meta: 'Fantasy, 1 season', glow: '#4fc7a6' }
];
export const titles = Object.fromEntries(list.map(t => [t.id, t])) as Record<string, Title>;
export const allTitles = list;
export const kindIcon = { show: 'play', film: 'film', album: 'volume', game: 'gamepad', book: 'library', comic: 'layers' } as const;
export const doing = { show: 'Watching', film: 'Watching', album: 'Listening to', game: 'Playing', book: 'Reading', comic: 'Reading' } as const;

// Simple portraits, so a face is a face and not a coloured initial.
const hair: Record<string, string> = {
  short: 'M29 45c-2-19 9-29 22-29s23 9 21 28c-3-9-8-13-14-14-9 0-20 1-24 4-3 3-4 7-5 11z',
  long: 'M26 82c-5-24-5-43 2-54 5-8 13-12 23-12s18 4 23 12c7 12 6 31 2 54h-9V48c-5-3-10-9-12-15-5 6-14 9-21 11v38z',
  bun: 'M29 46c-2-18 8-28 21-28s23 10 21 28c-3-10-10-15-21-15s-18 5-21 15zM39 15c0-7 5-11 11-11s11 4 11 11c0 5-22 5-22 0z',
  curls: 'M27 50c-8-2-9-12-3-16-3-8 4-15 11-13 3-8 13-10 19-5 8-3 15 2 15 9 8 2 10 11 4 16 2 5 0 9-4 10-1-10-5-16-11-18-9 2-18 1-24-1-4 4-6 9-7 18z',
  shaved: 'M30 42c-1-16 8-24 20-24s21 8 20 24c-3-7-8-11-20-11s-17 4-20 11z',
  bob: 'M25 60c-3-28 5-43 25-43s28 15 25 43c-3 3-8 3-10 1 2-10 1-19-3-25-8 2-17 2-24 0-4 6-5 15-3 25-2 2-7 2-10-1z'
};
function portrait(a: string, b: string, skin: string, hairColour: string, style: string, top: string, extra = '') {
  return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><linearGradient id="s" x1="0" x2="1"><stop offset=".35" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-opacity=".22"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/>${style === 'long' ? `<path d="${hair.long}" fill="${hairColour}"/>` : ''}<path d="M14 104c2-20 16-28 36-28s34 8 36 28z" fill="${top}"/><path d="M41 62h18v16c0 7-18 7-18 0z" fill="${skin}"/><path d="M41 67c5 5 13 5 18 0v4c-5 6-13 6-18 0z" opacity=".22"/><ellipse cx="50" cy="48" rx="19.5" ry="23" fill="${skin}"/><ellipse cx="50" cy="48" rx="19.5" ry="23" fill="url(#s)"/><g fill="none" stroke="#22130f" stroke-width="2" stroke-linecap="round" opacity=".72"><path d="M42 49v1.5M58 49v1.5"/><path d="M45 60c3 2.6 7 2.6 10 0"/></g>${style === 'long' ? `<path d="M29 46c0-18 8-27 21-27s21 9 21 27c-7-3-13-8-16-14-6 7-16 12-26 14z" fill="${hairColour}"/>` : `<path d="${hair[style]}" fill="${hairColour}"/>`}${extra}</svg>`);
}
const glasses = '<g fill="none" stroke="#15161c" stroke-width="2"><circle cx="42" cy="50" r="6.5"/><circle cx="58" cy="50" r="6.5"/><path d="M48.500 50h3"/></g>';
const beard = '<path d="M31 53c1 13 8 21 19 21s18-8 19-21c-4 4-7 6-11 5-5-2-11-2-16 0-4 1-7-1-11-5z" fill="#2c1b17"/><path d="M45 61c3 2 7 2 10 0" stroke="#e7b99c" stroke-width="2" fill="none" stroke-linecap="round"/>';

export type Status = 'online' | 'away' | 'busy' | 'offline';
export type Person = { id: string; name: string; face: string; status: Status; title?: string; line?: string; progress?: number; seen?: string; party?: string; taste: number; hue: string; via?: string };
export const people: Record<string, Person> = {
  morgan: { id: 'morgan', name: 'Morgan', face: portrait('#ffb27d', '#e2587a', '#efc3a4', '#3a2226', 'bob', '#24304f'), status: 'online', taste: 100, hue: '#f08aa0' },
  mira: { id: 'mira', name: 'Mira', face: portrait('#8fd3ff', '#4b6cf0', '#8d5a43', '#1c1418', 'curls', '#f5c451'), status: 'online', title: 'saltglass', line: 'S2 E4', progress: .62, taste: 91, hue: '#7fb4ff', via: 'Living room' },
  joss: { id: 'joss', name: 'Joss', face: portrait('#7ee6c1', '#1b8f8a', '#f2cdb0', '#b8622f', 'short', '#f1f3f7', beard), status: 'online', title: 'night-ferry', line: '41 min in', progress: .37, party: 'ferry', taste: 78, hue: '#58d0b4' },
  devi: { id: 'devi', name: 'Devi', face: portrait('#ffd86f', '#f0803c', '#a56a48', '#231714', 'bun', '#5b2f6e'), status: 'online', title: 'night-ferry', line: '41 min in', progress: .37, party: 'ferry', taste: 84, hue: '#ffc05c' },
  oskar: { id: 'oskar', name: 'Oskar', face: portrait('#ff8f6b', '#7a2333', '#f0c7a8', '#d9b56c', 'shaved', '#1b2230', glasses), status: 'busy', title: 'emberline', line: '2h 10m', taste: 63, hue: '#ff7a50', via: 'Steam' },
  wren: { id: 'wren', name: 'Wren', face: portrait('#c7b2ff', '#6a45d8', '#fadbc8', '#e8e3f2', 'long', '#111827'), status: 'away', title: 'hollow-tide', line: 'Undertow', progress: .48, taste: 72, hue: '#b39bff' },
  ana: { id: 'ana', name: 'Ana', face: portrait('#ffe3b0', '#c98b5a', '#c98d68', '#442a20', 'long', '#2f6f63'), status: 'online', title: 'paper-astronomers', line: 'Page 142 of 310', progress: .46, taste: 88, hue: '#ecc998' },
  theo: { id: 'theo', name: 'Theo', face: portrait('#8a94a8', '#39415a', '#7a4a35', '#15110f', 'short', '#8b2f3f'), status: 'offline', title: 'understory', seen: '3h ago', taste: 69, hue: '#9fb0c9' },
  bea: { id: 'bea', name: 'Bea', face: portrait('#ff9ecb', '#b23a8a', '#f3cbb2', '#7b2d2d', 'bun', '#fff3dd', glasses), status: 'online', taste: 80, hue: '#ff9ecb' },
  rowan: { id: 'rowan', name: 'Rowan', face: portrait('#9ff0d0', '#287a9e', '#e8b994', '#22252e', 'shaved', '#d9603b'), status: 'online', taste: 74, hue: '#6fd6d0' },
  pip: { id: 'pip', name: 'Pip', face: portrait('#fff09a', '#7fcf6b', '#f7d3b8', '#c4702b', 'curls', '#3f6fe0'), status: 'offline', taste: 55, hue: '#b6e36b' }
};
export const friends = ['mira', 'joss', 'devi', 'ana', 'oskar', 'wren', 'theo'].map(id => people[id]);
export const party = { id: 'ferry', title: 'night-ferry', host: 'joss', people: ['joss', 'devi'], at: '41:08', length: '1:52:00', progress: .37 };
export const profiles = [
  { ...people.morgan, note: 'You', lock: false, art: 'saltglass' },
  { ...people.rowan, note: 'Linked', lock: true, art: 'kestrel-station' },
  { ...people.pip, note: 'Managed', lock: false, art: 'glasshouse-nine' }
];
/** Everyone in the home, in an order that never changes. */
export const household = [...profiles,
  { id: 'june', name: 'June', face: portrait('#ffc6a8', '#d8576b', '#d9a07a', '#2a1a18', 'long', '#3b2a5c'), status: 'offline' as Status, taste: 61, hue: '#ff9c8a', note: 'Managed', lock: true, art: 'low-sun' },
  { id: 'sol', name: 'Sol', face: portrait('#a8e6ff', '#3f7bd6', '#8a5a3f', '#17120f', 'curls', '#f0f2f6', glasses), status: 'offline' as Status, taste: 58, hue: '#7cc4ff', note: 'Managed', lock: false, art: 'winterkeep' }
];
export const next = [
  { title: 'saltglass', line: 'S2 E5, The Low Door', left: '23 min left', progress: .54 },
  { title: 'emberline', line: 'The Cinder Shelf', left: '31h played', progress: .4 },
  { title: 'paper-astronomers', line: 'Chapter 9', left: '118 pages left', progress: .62 },
  { title: 'hollow-tide', line: 'Undertow', left: '4 of 11', progress: .33 },
  { title: 'kestrel-station', line: 'S3 E6, Dead Reckoning', left: '48 min', progress: 0 }
];
export const news = [
  { id: 'n1', group: 'requests', who: undefined, title: 'winterkeep', text: 'Winterkeep is ready', line: 'You asked for it on Monday', when: '6m', unread: true },
  { id: 'n2', group: 'social', who: 'mira', title: 'saltglass', text: 'Mira loved your rating', line: 'Saltglass, 9 out of 10', when: '24m', unread: true },
  { id: 'n3', group: 'social', who: 'theo', title: 'understory', text: 'Theo thinks you’d like this', line: 'Understory', when: '2h', unread: true },
  { id: 'n4', group: 'system', who: undefined, title: 'parallax-motel', text: 'Trakt and Coast disagree', line: '2 ratings to check', when: '5h', unread: false },
  { id: 'n5', group: 'social', who: 'ana', title: 'paper-astronomers', text: 'Ana accepted your request', line: '88% match', when: 'Tue', unread: false }
] as const;
export const soon = [
  { title: 'kestrel-station', line: 'S3 E7 airs', time: '9:00 PM', day: 'Tonight' },
  { title: 'low-sun', line: 'In cinemas', time: 'Fri', day: 'Friday' },
  { title: 'parallax-motel', line: 'Season 2', time: '4 Jan', day: 'January' }
];
export const recent = ['winterkeep', 'amber-route', 'understory', 'glasshouse-nine', 'parallax-motel'];
export const requested = [
  { title: 'winterkeep', state: 'Ready', step: 3 }, { title: 'amber-route', state: 'Downloading', step: 2 }, { title: 'low-sun', state: 'Waiting', step: 1 }
];
// Minutes per title for the last seven days, oldest first.
export const week = [
  { day: 'T', name: 'Thursday', date: 17, items: [['saltglass', 52], ['hollow-tide', 24]] },
  { day: 'F', name: 'Friday', date: 18, items: [['night-ferry', 112], ['emberline', 64]] },
  { day: 'S', name: 'Saturday', date: 19, items: [['emberline', 145], ['kestrel-station', 96], ['paper-astronomers', 35]] },
  { day: 'S', name: 'Sunday', date: 20, items: [['amber-route', 128], ['saltglass', 104]] },
  { day: 'M', name: 'Monday', date: 21, items: [['paper-astronomers', 42]] },
  { day: 'T', name: 'Tuesday', date: 22, items: [['kestrel-station', 48], ['hollow-tide', 38], ['glasshouse-nine', 18]] },
  { day: 'W', name: 'Today', date: 23, items: [['saltglass', 29], ['hollow-tide', 16]] }
] as { day: string; name: string; date: number; items: [string, number][] }[];
export const minutes = (m: number) => m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60 ? `${m % 60}m` : ''}`.trim();
export const streams = [
  { who: 'mira', title: 'saltglass', line: 'S2 E4', device: 'Living room', mode: 'Direct', rate: 18, progress: .62 },
  { who: 'joss', title: 'night-ferry', line: 'Party of 2', device: 'Chrome', mode: 'Converting', rate: 9, progress: .37 },
  { who: 'pip', title: 'glasshouse-nine', line: 'Issue 6', device: 'iPad', mode: 'Direct', rate: 1, progress: .2 }
];

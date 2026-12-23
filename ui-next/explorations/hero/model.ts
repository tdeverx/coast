// One hero, one shape of data. Every medium, person, list and party is written into
// these slots, and the hero never asks what kind of thing it was given.
import type { IconName } from '../../components/internal/Icon.svelte';
import { people, type Person } from '../shared/data';

export type Shape = 'poster' | 'square' | 'circle' | 'wide';
export type Cover = { src?: string; shape: Shape; pieces?: string[] };
export type Line = {
  /** progress: part way. done: finished. live: happening now. date: not out yet. waiting: asked for, not here. */
  state: 'none' | 'progress' | 'done' | 'live' | 'date' | 'waiting';
  /** How full, 0 to 1. */
  at?: number;
  /** The thing's own divisions: seasons, tracks, chapters. Relative lengths. */
  parts?: number[];
  text?: string;
  riders?: Person[];
};
export type Action = { icon: IconName; label: string; on?: boolean };
export type Hero = {
  id: string; case: string; group: 'Media' | 'People' | 'Hard cases';
  title: string; logo?: string;
  art?: string; focus?: string; cover?: Cover; tint?: string; muted?: boolean;
  /** What it belongs to: the show, the author, the artist, the handle. */
  path?: string[];
  /** Short and most important first. Whatever does not fit on one line is left out. */
  facts?: string[];
  story?: string;
  line: Line;
  primary?: { text: string; icon?: IconName };
  /** Most used first. Three stay out, the rest go in More. */
  actions: Action[];
  /** Views of the same thing. */
  views?: string[];
  /** Its neighbours: seasons, issues, records. */
  near?: Partial<Hero>[]; here?: number;
};
/** The fixed rules. A direction may place slots differently, never change these. */
export const rules = { titleLines: 2, storyLines: 3, actionsOut: 3 };
export const split = (h: Hero, out = rules.actionsOut) => ({ out: h.actions.slice(0, out), more: h.actions.slice(out) });
export const lineLabel = (h: Hero) => h.line.text ?? '';

const files = import.meta.glob('./art/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const wide = (id: string) => files[`./art/${id}-wide.webp`], cover = (id: string) => files[`./art/${id}-cover.webp`], logo = (id: string) => files[`./art/${id}-logo.webp`];
const poster = (id: string): Cover => ({ src: cover(id), shape: 'poster' });
const face = (id: string): Cover => ({ src: people[id].face, shape: 'circle' });
const save: Action = { icon: 'bookmark', label: 'Watchlist' }, love: Action = { icon: 'heart', label: 'Favourite' }, rate: Action = { icon: 'star', label: 'Rate' };
const usual: Action[] = [save, love, rate, { icon: 'check', label: 'Mark as watched' }, { icon: 'list', label: 'Add to a list' }, { icon: 'share', label: 'Share' }];
const season = (n: number, src: string, at: number): Partial<Hero> => ({ title: `Season ${n}`, cover: poster(src), facts: [`${n * 2 + 6} episodes`, String(2022 + n)], line: at >= 1 ? { state: 'done', at: 1, text: 'Watched' } : at ? { state: 'progress', at, parts: Array(n * 2 + 6).fill(1), text: `${Math.round(at * (n * 2 + 6))} of ${n * 2 + 6} episodes` } : { state: 'none' } });

export const heroes: Hero[] = [
  { id: 'film', case: 'Film', group: 'Media', title: 'Night Ferry', logo: logo('night-ferry'), art: wide('night-ferry'), focus: '50% 50%', cover: poster('night-ferry'), tint: '#4d93b0',
    path: ['Ana Ruiz'], facts: ['Thriller', '2024', '15', '1h 52m'], story: 'The last crossing of the winter leaves with forty passengers and arrives with forty-one. The purser has until morning to work out who wasn’t on the list.',
    line: { state: 'progress', at: .57, text: '48 min left' }, primary: { text: 'Resume', icon: 'play' }, actions: [{ ...save, on: true }, love, rate, ...usual.slice(3)] },
  { id: 'show', case: 'Show', group: 'Media', title: 'Saltglass', logo: logo('saltglass'), art: wide('saltglass'), focus: '60% 40%', cover: poster('saltglass'), tint: '#c4597c',
    facts: ['Drama', '2023', '12', '2 seasons'], story: 'A lighthouse keeper’s daughter comes home to sell the light, and finds it has been signalling to someone every night since she left.',
    line: { state: 'progress', at: .667, parts: [8, 10], text: 'Season 2, 6 episodes left' }, primary: { text: 'Play S2 E5', icon: 'play' }, actions: [save, { ...love, on: true }, rate, ...usual.slice(3)],
    near: [season(1, 'saltglass', 1), {}, season(2, 'saltglass', .4)], here: 1 },
  { id: 'season', case: 'Season', group: 'Media', title: 'Season 3', art: wide('kestrel-station'), focus: '60% 40%', cover: poster('kestrel-station'), tint: '#3f86ad',
    path: ['Kestrel Station'], facts: ['Sci-fi', '2025', '12', '10 episodes'], story: 'The relay goes quiet, then answers in a voice the crew already buried.',
    line: { state: 'progress', at: .5, parts: Array(10).fill(1), text: '5 of 10 episodes' }, primary: { text: 'Play E6', icon: 'play' }, actions: usual, near: [season(1, 'kestrel-station', 1), season(2, 'kestrel-station', 1), {}], here: 2 },
  { id: 'episode', case: 'Episode', group: 'Media', title: 'The Low Door', art: wide('saltglass'), focus: '60% 40%', cover: { src: wide('saltglass'), shape: 'wide' }, tint: '#c4597c',
    path: ['Saltglass', 'Season 2'], facts: ['Episode 5', '12', '51m'], story: 'The tide is out further than anyone can remember. Something has been left on the sand.',
    line: { state: 'progress', at: .54, text: '23 min left' }, primary: { text: 'Resume', icon: 'play' }, actions: [{ icon: 'check', label: 'Mark as watched' }, love, rate, { icon: 'list', label: 'Add to a list' }, { icon: 'share', label: 'Share' }] },
  { id: 'boxset', case: 'Box set', group: 'Media', title: 'The Amber Route Trilogy', art: wide('amber-route'), focus: '50% 40%', cover: poster('amber-route'), tint: '#c4622a',
    facts: ['3 films', '2016 to 2022', '6h 41m'], story: 'Three caravans, three generations, one road that moves every time it is mapped.',
    line: { state: 'progress', at: .333, parts: [1, 1, 1], text: '1 of 3 watched' }, primary: { text: 'Play part two', icon: 'play' }, actions: usual,
    near: [{ title: 'The Amber Route', cover: poster('amber-route'), facts: ['2016', '2h 8m'], line: { state: 'done', at: 1, text: 'Watched' } }, {}, { title: 'Low Sun', cover: poster('low-sun'), facts: ['2019', '2h 14m'], line: { state: 'none' } }], here: 1 },
  { id: 'game', case: 'Game', group: 'Media', title: 'Emberline', logo: logo('emberline'), art: wide('emberline'), focus: '50% 60%', cover: poster('emberline'), tint: '#b03a1d',
    path: ['Cinder & Co'], facts: ['Survival', '2025', 'PEGI 16', 'About 40h'], story: 'Keep one fire alive across a mountain that is trying to put it out.',
    line: { state: 'progress', at: .4, text: '31h played, 40% complete' }, primary: { text: 'Check in', icon: 'userCheck' }, actions: [{ icon: 'bookmark', label: 'Want to play' }, love, rate, { icon: 'clock', label: 'Log time' }, { icon: 'gamepad', label: 'Platform' }, { icon: 'share', label: 'Share' }] },
  { id: 'book', case: 'Book', group: 'Media', title: 'Paper Astronomers', cover: poster('paper-astronomers'), tint: '#4b5cae',
    path: ['Tomas Reed'], facts: ['Fiction', '2019', '310 pages'], story: 'Two sisters chart a sky that only appears on paper, and start receiving letters from it.',
    line: { state: 'progress', at: .62, parts: [3, 2, 4, 3, 3, 2, 4, 3, 2, 3, 4, 2], text: '118 pages left' }, primary: { text: 'Read', icon: 'library' }, actions: [{ icon: 'bookmark', label: 'Want to read' }, love, rate, { icon: 'clock', label: 'Update page' }, { icon: 'share', label: 'Share' }] },
  { id: 'comic', case: 'Comic', group: 'Media', title: 'The Orchid Riot', cover: poster('glasshouse-nine'), tint: '#2f9d80',
    path: ['Glasshouse Nine', 'Issue 6'], facts: ['Comic', '2025', '32 pages'], story: 'The greenhouse votes. The gardeners lose.',
    line: { state: 'none' }, primary: { text: 'Read', icon: 'library' }, actions: [{ icon: 'bookmark', label: 'Want to read' }, love, rate, { icon: 'check', label: 'Mark as read' }],
    near: [{ title: 'Root Rot', path: ['Glasshouse Nine', 'Issue 5'], cover: poster('glasshouse-nine'), line: { state: 'done', at: 1, text: 'Read' } }, {}], here: 1 },
  { id: 'album', case: 'Album', group: 'Media', title: 'Hollow Tide', cover: { src: cover('hollow-tide'), shape: 'square' }, tint: '#b5563a',
    path: ['Ines Vale'], facts: ['Ambient', '2024', '11 tracks', '46m'],
    line: { state: 'live', at: .33, parts: [4, 5, 3, 6, 4, 5, 3, 4, 5, 4, 3], text: 'Playing Undertow, track 4' }, primary: { text: 'Pause', icon: 'pause' }, actions: [{ icon: 'shuffle', label: 'Shuffle' }, { ...love, on: true }, { icon: 'list', label: 'Add to a playlist' }, rate, { icon: 'share', label: 'Share' }] },
  { id: 'person', case: 'Cast or crew', group: 'People', title: 'Ana Ruiz', cover: face('ana'), tint: '#c98b5a',
    facts: ['Director', '14 credits', '5 in your library'], line: { state: 'progress', at: .357, parts: Array(14).fill(1), text: 'You’ve seen 5 of 14' }, actions: [love, { icon: 'share', label: 'Share' }], views: ['Known for', 'In your library', 'All credits'] },
  { id: 'profile', case: 'Your profile', group: 'People', title: 'Morgan', art: wide('low-sun'), focus: '50% 60%', cover: face('morgan'), tint: '#c06a4e',
    path: ['@morgan'], story: 'Mostly films about the sea. Will rate anything with a lighthouse in it.', facts: ['412 films', '61 shows', '38 books'],
    line: { state: 'none' }, primary: { text: 'Edit' }, actions: [{ icon: 'image', label: 'Change background' }, { icon: 'share', label: 'Copy link' }], views: ['Overview', 'Activity', 'Favourites', 'Lists', 'Taste'] },
  { id: 'friend', case: 'Friend, watching now', group: 'People', title: 'Mira', art: wide('saltglass'), focus: '60% 40%', cover: face('mira'), tint: '#4b6cf0',
    path: ['@mira'], facts: ['91% match', '204 films', '33 shows'], line: { state: 'live', at: .62, text: 'Watching Saltglass, S2 E4' }, primary: { text: 'Ask to join', icon: 'party' }, actions: [{ icon: 'heart', label: 'Taste and overlap' }, { icon: 'bell', label: 'Notify me' }, { icon: 'share', label: 'Copy link' }], views: ['Overview', 'Activity', 'Favourites'] },
  { id: 'party', case: 'Watch party', group: 'People', title: 'Night Ferry', logo: logo('night-ferry'), art: wide('night-ferry'), cover: poster('night-ferry'), tint: '#4d93b0',
    path: ['Joss’s party'], facts: ['3 people', '1h 52m'], line: { state: 'live', at: .37, text: '41 min in', riders: [people.joss, people.devi, people.ana] }, primary: { text: 'Join', icon: 'party' }, actions: [{ icon: 'friends', label: 'Invite' }, { icon: 'volume', label: 'Sound' }, { icon: 'share', label: 'Copy link' }] },
  { id: 'list', case: 'List', group: 'People', title: 'Films with weather in them', cover: { shape: 'square', pieces: ['night-ferry', 'whiteout', 'amber-route', 'understory'].map(cover) }, tint: '#5c7f8f',
    path: ['Morgan'], facts: ['24 titles', '38h', 'Shared with friends'], line: { state: 'progress', at: .458, parts: Array(24).fill(1), text: '11 of 24 watched' }, primary: { text: 'Play', icon: 'play' }, actions: [{ icon: 'shuffle', label: 'Shuffle' }, love, { icon: 'settings', label: 'Edit list' }, { icon: 'share', label: 'Share' }] },
  { id: 'nothing', case: 'No artwork at all', group: 'Hard cases', title: 'Harbour Lights (Super 8 transfer)', facts: ['Home video', '1987', '22m'], line: { state: 'none' }, primary: { text: 'Play', icon: 'play' }, actions: usual },
  { id: 'bare', case: 'Only a title', group: 'Hard cases', title: 'Untitled', line: { state: 'none' }, actions: [] },
  { id: 'poster', case: 'Only a poster', group: 'Hard cases', title: 'Understory', cover: poster('understory'), tint: '#5f8f45', facts: ['Mystery', '2022', '1h 41m'], story: 'A surveyor is paid to count the trees in a forest that keeps coming out one short.',
    line: { state: 'done', at: 1, text: 'Watched twice, last in March' }, primary: { text: 'Play again', icon: 'replay' }, actions: usual },
  { id: 'bright', case: 'Very bright art', group: 'Hard cases', title: 'Whiteout', art: wide('whiteout'), focus: '60% 50%', cover: poster('whiteout'), tint: '#7f9fc0', path: ['Elin Dahl'], facts: ['Survival', '2021', '15', '1h 34m'], story: 'One red coat, eleven kilometres, and a radio that only receives.',
    line: { state: 'progress', at: .22, text: '1h 13m left' }, primary: { text: 'Resume', icon: 'play' }, actions: usual },
  { id: 'long', case: 'Very long title', group: 'Hard cases', title: 'The Remarkable and Largely Unverified Account of How My Grandmother Crossed the Desert with Three Camels and a Piano', art: wide('amber-route'), cover: poster('amber-route'), tint: '#c4622a',
    path: ['The Collected Stories of the Amber Route', 'Volume Two'], facts: ['Adventure', 'Comedy', 'Documentary', 'Family', '1998', 'PG', '3h 21m', 'Restored in 4K'], story: 'It begins, as these things do, with an argument about the piano. By the second week the camels have stopped speaking to each other, by the fourth the map has been eaten, and by the sixth nobody in the party can agree on whether they have already arrived. A film in nine chapters, narrated by someone who was not there.',
    line: { state: 'progress', at: .08, parts: [2, 3, 1, 4, 2, 3, 3, 2, 4], text: 'Chapter 1, 3h 5m left' }, primary: { text: 'Resume from chapter 1', icon: 'play' }, actions: usual },
  { id: 'busy', case: 'Lots of actions', group: 'Hard cases', title: 'Parallax Motel', logo: logo('parallax-motel'), art: wide('parallax-motel'), focus: '40% 50%', cover: poster('parallax-motel'), tint: '#a53c96', facts: ['Sci-fi', '2024', '15', '1 season'], story: 'Every room is the same room. Checkout is at eleven, but not always the same eleven.',
    line: { state: 'progress', at: .25, parts: Array(8).fill(1), text: '2 of 8 episodes' }, primary: { text: 'Play S1 E3', icon: 'play' },
    actions: [...usual, { icon: 'party', label: 'Start a party' }, { icon: 'replay', label: 'Start rewatch' }, { icon: 'request', label: 'Request 4K' }, { icon: 'calendar', label: 'Plan to watch' }, { icon: 'layers', label: 'Choose version' }, { icon: 'image', label: 'Edit artwork' }] },
  { id: 'soon', case: 'Not out yet', group: 'Hard cases', title: 'Low Sun', art: wide('low-sun'), focus: '60% 60%', cover: poster('low-sun'), tint: '#c08152', path: ['Ana Ruiz'], facts: ['Drama', '2027'], story: 'One field, one tree, one last harvest.',
    line: { state: 'date', at: 0, text: 'In cinemas 14 March, 81 days to go' }, primary: { text: 'Remind me', icon: 'bell' }, actions: [save, { icon: 'request', label: 'Request' }, { icon: 'share', label: 'Share' }] },
  { id: 'missing', case: 'Not in your library', group: 'Hard cases', title: 'Winterkeep', art: wide('winterkeep'), focus: '40% 50%', tint: '#5d7f92', muted: true, facts: ['Fantasy', '2025', '12', '1 season'], story: 'The castle has one winter left and no spare rooms.',
    line: { state: 'waiting', at: .5, text: 'Requested on Monday, downloading' }, primary: { text: 'Requested', icon: 'request' }, actions: [save, love, { icon: 'bell', label: 'Notify me' }, { icon: 'share', label: 'Share' }] }
];
export const resolve = (h: Hero, i: number): Hero => {
  const n = h.near?.[i]; if (!n || i === h.here) return h;
  return { ...h, logo: undefined, story: undefined, views: undefined, primary: h.primary, path: h.path ?? [h.title], ...n, near: h.near, here: h.here };
};

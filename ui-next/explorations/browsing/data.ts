// Everything here is made up.
import type { IconName } from '../../components/internal/Icon.svelte';
import type { Hero } from '../../system/hero/hero';
import { titles } from '../shared/data';
import type { Medium } from '../demo/coast.svelte';
import { cover, large } from '../demo/heroes';

export type Pick = { id: string; medium: Medium; who?: string; why: string; icon?: IconName; facts: string[]; story: string; go: string; focus?: string };
export const picks: Pick[] = [
  { id: 'understory', medium: 'watch', who: 'theo', why: 'Theo thinks you’d like this', facts: ['Mystery', '2022', '1h 41m'], story: 'A surveyor is paid to count the trees in a forest that keeps coming out one short.', go: 'Play' },
  { id: 'kestrel-station', medium: 'watch', why: 'Because you loved Saltglass', icon: 'heart', facts: ['Sci-fi', '2023', '3 seasons'], story: 'The relay goes quiet, then answers in a voice the crew already buried.', go: 'Play', focus: '60% 40%' },
  { id: 'hollow-tide', medium: 'listen', who: 'wren', why: 'Wren has it on repeat', facts: ['Ambient', '2024', '46m'], story: 'Eleven pieces for harmonium and harbour, recorded in one night with the windows open.', go: 'Play' },
  { id: 'low-sun', medium: 'watch', why: 'Done before midnight', icon: 'clock', facts: ['Drama', '2024', '1h 36m'], story: 'One field, one tree, one last harvest.', go: 'Play', focus: '60% 60%' },
  { id: 'emberline', medium: 'play', who: 'oskar', why: 'Oskar is on now', facts: ['Survival', '2025', 'About 40h'], story: 'Keep one fire alive across a mountain that is trying to put it out.', go: 'Play', focus: '50% 60%' },
  { id: 'paper-astronomers', medium: 'read', who: 'ana', why: 'Ana is on page 142', facts: ['Fiction', '2019', '310 pages'], story: 'Two sisters chart a sky that only appears on paper, and start receiving letters from it.', go: 'Read' },
  { id: 'amber-route', medium: 'watch', why: 'On your list since March', icon: 'bookmark', facts: ['Adventure', '2016', '2h 8m'], story: 'Three caravans, three generations, one road that moves every time it is mapped.', go: 'Play', focus: '50% 40%' },
  { id: 'parallax-motel', medium: 'watch', why: 'Something strange', icon: 'sparkle', facts: ['Sci-fi', '2024', '1 season'], story: 'Every room is the same room. Checkout is at eleven, but not always the same eleven.', go: 'Play', focus: '40% 50%' },
  { id: 'glasshouse-nine', medium: 'read', why: 'Ten minutes, start to finish', icon: 'clock', facts: ['Comic', '2025', '32 pages'], story: 'The greenhouse votes. The gardeners lose.', go: 'Read' },
  { id: 'winterkeep', medium: 'watch', why: 'New since Monday', icon: 'plus', facts: ['Fantasy', '2026', '1 season'], story: 'The keep has stood for nine winters. The tenth has started early, and from the inside.', go: 'Play' },
  { id: 'night-ferry', medium: 'watch', who: 'joss', why: 'Joss and Devi are watching', facts: ['Thriller', '2024', '1h 52m'], story: 'The last crossing of the winter leaves with forty passengers and arrives with forty-one.', go: 'Play' }
];

export type Album = { id: string; art: string; name: string; by: string; facts: string[]; story?: string; src: string; tracks: string[] };
export const albums: Album[] = [
  { id: 'hollow-tide', art: 'hollow-tide', name: 'Hollow Tide', by: 'Ines Vale', facts: ['Ambient', '2024', '11 tracks'], story: 'Harmonium and harbour, recorded in one night with the windows open.', src: cover('hollow-tide'), tracks: ['Harbour Light', 'Slack Water', 'Bell Buoy', 'Undertow', 'The Long Groyne', 'Spring Tide'] },
  { id: 'saltglass-score', art: 'saltglass', name: 'Saltglass, the Score', by: 'Pell & Marrow', facts: ['Soundtrack', '2023', '18 tracks'], src: large('saltglass'), tracks: ['The Light', 'Every Night Since', 'Low Door', 'Kiln', 'She Sells It', 'Signal'] },
  { id: 'slack-water', art: 'winterkeep', name: 'Slack Water', by: 'Ines Vale', facts: ['Ambient', '2021', '9 tracks'], src: cover('hollow-tide-1'), tracks: ['Neap', 'A Foot of Mud', 'Heron', 'Slack', 'Ropewalk', 'Eight Knots'] },
  { id: 'relay', art: 'kestrel-station', name: 'The Relay Tapes', by: 'Kestrel Station', facts: ['Electronic', '2025', '10 tracks'], src: large('kestrel-station'), tracks: ['Carrier Wave', 'Say Again', 'Dead Reckoning', 'Airlock', 'Blue Shift', 'Answer'] },
  { id: 'neap', art: 'low-sun', name: 'Neap', by: 'Ines Vale', facts: ['Ambient', '2026', '8 tracks'], src: cover('hollow-tide-2'), tracks: ['Barley', 'Late', 'One Tree', 'Neap', 'Thresher', 'Home by Dark'] },
  { id: 'parallax', art: 'parallax-motel', name: 'Checkout at Eleven', by: 'Parallax Motel', facts: ['Synth', '2024', '12 tracks'], src: large('parallax-motel'), tracks: ['Vacancy', 'Room 9', 'Room 9', 'Ice Machine', 'Room 9', 'Eleven'] },
  { id: 'emberline-ost', art: 'emberline', name: 'Keep It Lit', by: 'Emberline', facts: ['Game', '2025', '22 tracks'], src: large('emberline'), tracks: ['Kindling', 'North Face', 'Cinder Shelf', 'Wind Gets In', 'Embers', 'Summit'] }
];
export type Collection = { id: string; art: string; name: string; facts: string[]; story: string; titles: string[]; next: string };
export const collections: Collection[] = [
  { id: 'amber', art: 'amber-route', name: 'The Amber Route Trilogy', facts: ['3 films', '6h 41m', '1 watched'], story: 'One road that moves every time it is mapped.', titles: ['amber-route', 'low-sun', 'understory'], next: 'Play part two' },
  { id: 'sea', art: 'night-ferry', name: 'By the Sea', facts: ['9 films', '4 shows', '6 watched'], story: 'Lighthouses, ferries, and people who should have stayed ashore.', titles: ['night-ferry', 'saltglass', 'low-sun', 'kestrel-station'], next: 'Play the next' },
  { id: 'space', art: 'kestrel-station', name: 'Nobody Can Hear You', facts: ['7 films', '2 shows'], story: 'Small crews, long corridors.', titles: ['kestrel-station', 'parallax-motel', 'glasshouse-nine'], next: 'Play the first' },
  { id: 'cold', art: 'winterkeep', name: 'Bring a Coat', facts: ['12 films', '3 shows', '2 watched'], story: 'Everything here is best with the heating on.', titles: ['winterkeep', 'emberline', 'night-ferry', 'understory'], next: 'Play the next' },
  { id: 'night', art: 'parallax-motel', name: 'After Midnight', facts: ['15 films', '1 watched'], story: 'Neon, motels and bad decisions.', titles: ['parallax-motel', 'night-ferry', 'emberline', 'saltglass'], next: 'Play the next' }
];

export type Turn = { key: string; name: string; art: string; focus: string; zoom: number; path: string[]; facts: string[]; story: string; done?: boolean; left?: number; id: string };
const shots: [string, number][] = [['18% 62%', 1.5], ['82% 30%', 1.7], ['50% 80%', 1.35], ['66% 55%', 2.1], ['60% 40%', 1], ['30% 24%', 1.8], ['92% 70%', 1.55], ['8% 40%', 2.2]];
const shows: Record<string, { seasons: string[][]; stories: string[] }> = {
  saltglass: { seasons: [['Every Night Since', 'The Keeper', 'Forty Steps', 'Oil', 'A Buyer from Inland', 'Fog Signal', 'The Second Light', 'For Sale'], ['The Tide Table', 'Salt in the Locks', 'A Borrowed Coat', 'Low Water', 'The Low Door', 'What the Kiln Kept', 'Three Short, One Long', 'Out']], stories: ['Marrow winds the lamp by hand and finds it already warm.', 'The tide is out further than anyone can remember. Something has been left on the sand.', 'The buyer comes back, and he has brought his mother.', 'Someone has been keeping the log up to date.'] },
  'kestrel-station': { seasons: [['Cold Start', 'Say Again', 'The Long Corridor', 'Ballast', 'Handover', 'No Reply'], ['Reply', 'Second Crew', 'Bulkhead', 'What Ferris Heard', 'Drift', 'Spare Parts'], ['Quiet Relay', 'The Voice', 'Buried', 'Airlock', 'Blue Shift', 'Dead Reckoning', 'Answer']], stories: ['The relay goes quiet on the coldest night of the year.', 'Ferris counts the crew twice and gets two numbers.', 'A door that has never opened, opens.', 'The voice asks for someone by name.'] }
};
export const seasonsOf = (id: string) => (shows[id] ?? shows.saltglass).seasons.length;
export const episodes = (id: string, season: number): Turn[] => { const s = shows[id] ?? shows.saltglass, latest = season === s.seasons.length - 1; return s.seasons[season].map((name, i) => { const done = !latest || i < 4, on = latest && i === 4; return { key: `${id}-${season}-${i}`, id, name, art: large(id), focus: shots[on ? 4 : (i + season * 3) % 8][0], zoom: shots[on ? 4 : (i + season * 3) % 8][1], path: [titles[id].name, `Season ${season + 1}`], facts: [`Episode ${i + 1}`, `${44 + (i * 7) % 13}m`, on ? '23 min left' : done ? 'Watched' : i === 7 ? 'The last one' : ''].filter(Boolean), story: s.stories[(i + season) % 4], done, left: on ? .54 : undefined }; }); };
const line = (a: number, t: number, len: string): Turn => { const r = albums[a]; return { key: `${r.id}-${t}`, id: r.id, name: r.tracks[t], art: large(r.art), focus: '50% 50%', zoom: 1, path: [r.name], facts: [r.by, len], story: '' }; };
export const queue: Turn[] = [line(0, 3, '4:22'), line(1, 1, '3:08'), line(3, 2, '5:41'), line(6, 0, '2:56'), line(2, 2, '4:03'), line(5, 0, '3:37'), line(4, 5, '6:12'), line(0, 0, '3:50')];
export const sleeve = Object.fromEntries(albums.map(a => [a.id, a.src])) as Record<string, string>;

export type List = { id: string; name: string; count: string; facts: string[]; people?: string[]; titles: string[]; go: string; icon: IconName; tint: string };
export const lists: List[] = [
  { id: 'weather', name: 'Films with weather in them', count: '24', facts: ['24 titles', '38h', '11 seen'], titles: ['night-ferry', 'winterkeep', 'amber-route', 'understory', 'low-sun', 'saltglass'], go: 'Play the next', icon: 'play', tint: '#5c7f8f' },
  { id: 'sunday', name: 'Sunday Night Queue', count: '18', facts: ['18 titles', '31h', 'Devi picks next'], people: ['joss', 'devi'], titles: ['parallax-motel', 'low-sun', 'kestrel-station', 'understory', 'night-ferry'], go: 'Vote', icon: 'checklist', tint: '#a53c96' },
  { id: 'train', name: 'For the train', count: '9', facts: ['9 titles', 'Fits a pocket'], titles: ['paper-astronomers', 'glasshouse-nine', 'hollow-tide', 'emberline'], go: 'Read the next', icon: 'library', tint: '#4b5cae' },
  { id: 'loud', name: 'Headphones only', count: '40', facts: ['40 albums', '29h'], titles: ['hollow-tide', 'kestrel-station', 'parallax-motel', 'emberline', 'saltglass'], go: 'Shuffle', icon: 'shuffle', tint: '#b5563a' },
  { id: 'mira', name: 'Things Mira was right about', count: '8', facts: ['8 titles', '8 seen'], people: ['mira'], titles: ['saltglass', 'glasshouse-nine', 'amber-route', 'paper-astronomers', 'winterkeep'], go: 'Play again', icon: 'replay', tint: '#c4597c' },
  { id: 'someday', name: 'One day, honestly', count: '61', facts: ['61 titles', '140h', 'None seen'], titles: ['emberline', 'kestrel-station', 'understory', 'night-ferry', 'low-sun', 'winterkeep'], go: 'Pick one', icon: 'sparkle', tint: '#b03a1d' }
];

/** The hero's slots, filled for the carousel. */
export const albumHero = (playing: (a: Album) => boolean): Hero => { const near = albums.map((a): Partial<Hero> => ({ title: a.name, path: [a.by], facts: a.facts, story: a.story, art: large(a.art), tint: titles[a.art].glow, cover: { shape: 'square', src: a.src }, primary: playing(a) ? { text: 'Pause', icon: 'pause' } : { text: 'Play', icon: 'play' } })); return { id: 'albums', ...near[0], title: albums[0].name, line: { state: 'none' }, actions: [{ icon: 'shuffle', label: 'Shuffle' }, { icon: 'heart', label: 'Favourite' }, { icon: 'list', label: 'Queue' }], near, here: 0 }; };
export const setHero = (): Hero => { const near = collections.map((c): Partial<Hero> => ({ title: c.name, facts: c.facts, story: c.story, path: undefined, art: large(c.art), tint: titles[c.art].glow, cover: { shape: 'poster', src: cover(c.art) }, primary: { text: c.next, icon: 'play' } })); return { id: 'collections', ...near[0], title: collections[0].name, line: { state: 'none' }, actions: [{ icon: 'bookmark', label: 'Watchlist' }, { icon: 'heart', label: 'Favourite' }, { icon: 'share', label: 'Share' }], near, here: 0 }; };

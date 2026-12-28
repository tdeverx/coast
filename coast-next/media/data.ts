// What stands on the pages. Titles are the real ones handed in, or made-up ones. How far someone is, their hours, friends and what they got in a game are always made up.
import real from 'virtual:media';
import type { ComicPage, Line } from '../../coastal';
import { from } from '../for-you/media';
import moby from '../reader/book/moby-dick.jpg';
import lighthouse from '../reader/book/last-lighthouse.jpg';

export type Book = { id: string; name: string; by: string; year: number; pages: number; hours: number; series: string | null; part: number; page: number; art: string; tint: string };
export type Album = { id: string; name: string; by: string; year: number; art: string; tint: string; single?: boolean };
export type Issue = { id: string; name: string; arc: string; number: number; year: number; art: string | null; tint: string | null };
export type Run = { id: string; name: string; art: string; tint: string };
export type Game = { id: string; name: string; year: number; /** Hours played, hours to go, days since. */ hours: number; left: number; days: number; tall: string; wide: string; logo?: string; tint?: string };
export type Film = { id: string; name: string; year: number; tall: string; wide: string; large: string | null; logo: string | null; tint: string | null };
export type Media = { books: Book[]; albums: Album[]; tracks: [string, number][]; issues: Issue[]; special: Issue; others: Issue[]; runs: Run[]; games: Game[]; artists: { name: string; art: string }[]; films: Film[]; /** What is played most by the artist on the page. */ songs: [string, number][]; /** Which books became something else, and the one of them that has a page. */ became: string[]; story: string };

const drawn = from(0), pick = (i: number) => drawn[i % drawn.length]!, tint = 'var(--info)';
const names = ['The Keeper', 'Salt and Glass', 'The Long Ferry', 'Understory', 'A Room by the Sea', 'Nine Kestrels', 'Low Water', 'The Cartographer', 'Winter Stock', 'Lamp Oil'];
const made = (): Media => ({
  books: names.map((name, i) => ({ id: `book-${i}`, name, by: ['Ada Finch', 'Ines Calder', 'Tomas Vale'][Math.floor(i / 3) % 3]!, year: 1990 + i * 3, pages: 240 + ((i * 97) % 340), hours: 8 + (i % 9), series: i < 6 ? ['The Keeper', 'Kestrel'][Math.floor(i / 3)]! : null, part: i < 6 ? (i % 3) + 1 : 0, page: [9999, 168, 0, 60, 0, 0, 120, 0, 9999, 40][i]!, art: pick(i).tall, tint })),
  albums: ['Slow Harbour', 'Glass Weather', 'Paper Lanterns', 'Room 9', 'First Frost', 'Tidewater', 'The Low Tides', 'Emberline', 'Signals', 'Open Sea'].map((name, i) => ({ id: `album-${i}`, name, by: i % 2 ? 'The Low Tides' : 'June Alder', year: 2012 + i, art: pick(i + 4).wide, tint })),
  tracks: [['The Last Boat', 214], ['Fog', 187], ['Lights on the Water', 242], ['Room 9', 201], ['The Second Bell', 226], ['Open Sea', 260], ['Morning', 198], ['Slow Harbour', 231]],
  issues: Array.from({ length: 12 }, (_, i) => ({ id: `issue-${i}`, name: `Part ${i < 6 ? i + 1 : i < 8 ? i - 5 : i - 7}`, arc: i < 6 ? 'The Lamp' : i < 8 ? 'Undertow' : 'Family of Four', number: i + 1, year: 2005, art: i ? pick(i).tall : null, tint })),
  special: { id: 'special', name: 'Special 1', arc: 'Special', number: 0, year: 2006, art: pick(5).tall, tint },
  others: Array.from({ length: 5 }, (_, i) => ({ id: `other-${i}`, name: `Issue ${i + 1}`, arc: 'Other', number: i + 1, year: 2022, art: pick(i + 6).tall, tint })),
  runs: ['Below the Trees', 'The Courier', 'Vacancy', 'Hollow Tide', 'Low Sun'].map((name, i) => ({ id: `run-${i}`, name, art: pick(i + 3).tall, tint })),
  games: ['Signal Lost', 'Undertow', 'Keeper', 'Kestrel Station', 'Amber Route', 'Winterkeep', 'Low Sun', 'Glasshouse', 'Night Ferry', 'Understory', 'Parallax'].map((name, i) => ({ id: `game-${i}`, name, year: 2014 + i, hours: [12, 9, 4, 2, 0, 0, 0, 0, 0, 3, 0][i]!, left: [18, 2, 14, 9, 2, 2, 5, 4, 3, 3, 40][i]!, days: [3, 1, 9, 40, 0, 0, 0, 0, 0, 12, 0][i]!, tall: pick(i).tall, wide: pick(i).wide, tint })),
  artists: ['June Alder', 'The Low Tides', 'Paper Choir', 'Ada Finch', 'Oskar Lind'].map((name, i) => ({ name, art: pick(i + 2).tall })),
  songs: [['Slow Harbour', 1204], ['Fog', 988], ['The Last Boat', 720], ['Lights on the Water', 611], ['Room 9', 540], ['Open Sea', 402], ['Morning', 377], ['The Second Bell', 214]],
  became: names.map((_, i) => `book-${i}`).slice(2), story: 'book-1',
  films: [0, 1].map((i) => ({ id: `film-${i}`, name: ['The Keeper', 'The Keeper Returns'][i]!, year: [1998, 2026][i]!, tall: pick(i).tall, wide: pick(i).wide, large: pick(i).wide, logo: null, tint })),
});
export const media: Media = real ?? made();
export const { books, albums, games, runs, issues, special, others, artists, films, songs, became } = media;
export const tracks = media.tracks.map(([name, length]) => ({ name, length }));
const minutes = (seconds: number) => Math.round(seconds / 60);
export const long = (all: number) => (all >= 60 ? `${Math.floor(all / 60)} h ${all % 60 ? `${all % 60} min` : ''}`.trim() : `${all} min`);

// Books
export const reading = (one: Book) => one.page > 0 && one.page < one.pages, read = (one: Book) => one.page >= one.pages;
/** The one its own page is about: the second of three, in the middle of it. */
export const book = books[1]!;
export const series = [...new Set(books.map(({ series }) => series).filter((name) => name !== null))].map((name) => ({ name, books: books.filter((one) => one.series === name) }));
export const inSeries = books.filter(({ series }) => series === book.series);
export const thick = (one: Book) => Math.min(1, Math.max(0, (one.pages - 180) / 400));
/** Books are not as high as each other. by hand: a few heights, always the same for the same one */
export const high = (one: Book) => [1, 0.94, 0.98, 0.9, 0.96][(one.pages + one.name.length) % 5]!;
export const chapters = Array.from({ length: 20 }, (_, i) => ({ at: Math.round((i * book.pages) / 20 + (i % 3) * 2), title: `Chapter ${i + 1}` }));
export const chapterAt = (page: number) => chapters.findLast(({ at }) => at <= page) ?? chapters[0]!;

/** A book that is read out, and its words: Moby-Dick, which belongs to everyone. */
const words = ['Call me Ishmael.', 'Some years ago, never mind how long precisely, having little or no money in my purse, and nothing particular to interest me on shore, I thought I would sail about a little and see the watery part of the world.', 'It is a way I have of driving off the spleen and regulating the circulation.', 'Whenever I find myself growing grim about the mouth; whenever it is a damp, drizzly November in my soul;', 'whenever I find myself involuntarily pausing before coffin warehouses, and bringing up the rear of every funeral I meet;', 'then, I account it high time to get to sea as soon as I can.', 'This is my substitute for pistol and ball.', 'With a philosophical flourish Cato throws himself upon his sword; I quietly take to the ship.', 'There is nothing surprising in this.', 'If they but knew it, almost all men in their degree, some time or other, cherish very nearly the same feelings towards the ocean with me.', 'There now is your insular city of the Manhattoes, belted round by wharves as Indian isles by coral reefs; commerce surrounds it with her surf.', 'Right and left, the streets take you waterward.', 'Its extreme downtown is the battery, where that noble mole is washed by waves, and cooled by breezes, which a few hours previous were out of sight of land.', 'Look at the crowds of water-gazers there.', 'Circumambulate the city of a dreamy Sabbath afternoon.', 'What do you see? Posted like silent sentinels all around the town, stand thousands upon thousands of mortal men fixed in ocean reveries.', 'But these are all landsmen; of week days pent up in lath and plaster, tied to counters, nailed to benches, clinched to desks.', 'How then is this? Are the green fields gone? What do they here?'];
let clock = 6;
/** by hand: someone who reads out says a little more than two words a second, and takes a breath */
const spoken: Line[] = words.map((text) => { const line = { at: Math.round(clock), text }; clock += text.split(' ').length / 2.4 + 0.9; return line; });
export const heard = { id: 'moby-dick', name: 'Moby-Dick', by: 'Herman Melville, read by June Alder', art: moby, length: 1284, at: 52, lines: spoken, chapters: ['Loomings', 'The Carpet-Bag', 'The Spouter-Inn', 'The Counterpane', 'Breakfast', 'The Street', 'The Chapel'].map((title, i) => ({ title, minutes: [21, 11, 38, 12, 6, 7, 9][i]!, number: i + 1 })) };

// Comics
export const arcs = [...new Set(issues.map(({ arc }) => arc))].map((name) => ({ name, issues: issues.filter(({ arc }) => arc === name) }));
export const run = runs[0]!;
/** The one after the last that was read. */
export const nextIssue = 4;
const page = Object.values(import.meta.glob('./comic/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>);
/** Where the panels are, measured from the pictures. */
const L = 30, R = 515, HALF = 456, FULL = 941, LOW = [30, 765], THIRD = [30, 520, 1010];
const two = (y: number, high: number): [number, number, number, number][] => [[L, y, HALF, high], [R, y, HALF, high]], one = (y: number, high: number): [number, number, number, number][] => [[L, y, FULL, high]];
const [a, b] = LOW as [number, number], [t1, t2, t3] = THIRD as [number, number, number];
const panels = [[], [...one(a, 706), ...two(b, 706)], [...two(t1, 461), ...two(t2, 461), ...two(t3, 461)], [...two(a, 706), ...two(b, 706)], [...one(t1, 461), ...one(t2, 461), ...two(t3, 461)], [...one(t1, 461), ...one(t2, 461), ...two(t3, 461)], [...one(t1, 461), ...two(t2, 461), ...two(t3, 461)], [...two(t1, 461), ...one(t2, 461), ...two(t3, 461)]];
export const comic: { name: string; art: string; pages: ComicPage[] } = { name: 'The Last Lighthouse', art: lighthouse, pages: page.map((art, i) => ({ art, wide: 1000, high: 1500, panels: panels[i] ?? [] })) };

// Music
export const album = albums[0]!;
export const full = albums.filter(({ single }) => !single);
export const lead = albums.find(({ by }) => albums.filter((one) => one.by === by).length > 3 && by !== album.by)?.by ?? album.by;
export const albumLong = minutes(tracks.reduce((sum, { length }) => sum + length, 0));
/** A song of our own, as nobody else's words belong here. */
export const song = { id: 'slow-harbour', name: 'Slow Harbour', by: 'June Alder', art: drawn.find(({ id }) => id === 'low-sun')!.wide, length: 214, at: 21,
  lines: ([[8, 'Morning on the slow harbour'], [13, 'Nobody is up but the gulls and me'], [19, 'I left a light on in the window'], [24, 'In case you came in from the sea'], [31, 'And the boats all lean together'], [36, 'Like they’re sharing something low'], [42, 'I could tell you what they’re saying'], [47, 'But I think you already know'], [55, 'Oh, slow down'], [59, 'Let the tide do the talking'], [64, 'Slow down'], [68, 'We were always good at walking'], [75, 'Out to where the lamp goes round'], [81, 'Out to where it can’t be found'], [89, 'Evening on the slow harbour'], [94, 'Somebody’s singing, a street away'], [100, 'I took the light out of the window'], [105, 'You were home by the end of the day'], [113, 'And the boats all lean together'], [118, 'Like they’ve nothing left to say'], [126, 'Oh, slow down'], [130, 'Let the tide do the talking'], [135, 'Slow down'], [139, 'We were always good at walking']] as const).map(([at, text]): Line => ({ at, text })) };
/** The record that song is on, made up too. Only that one song has words, so the others show it without. */
export const record = { name: 'Slow Harbour', art: song.art, tracks: [['The Last Boat', 214], ['Fog', 187], [song.name, song.length], ['Lights on the Water', 242], ['Lamp Oil', 201], ['The Second Bell', 226], ['Open Sea', 260], ['Morning', 198]].map(([name, length]) => ({ name: String(name), length: Number(length) })) };
export const stations = [['Late and quiet', 'For after midnight'], ['Loud in the kitchen', 'You know every word'], ['Long drive', 'Nothing under four minutes'], ['Never heard', 'In your library, not once played'], ['This time last year', 'What December sounded like'], ['Rain', 'It is raining'], ['Friends right now', 'Mira, Joss and Theo'], ['Straight through', 'A whole album, no skipping']].map(([name, line], i) => ({ id: name!, name: name!, line, art: full[[6, 15, 7, 11, 8, 5, 12, 0][i]! % full.length]!.art }));

// Games
export const game = games[0]!;
export const going = games.filter(({ hours, left }) => hours && left).sort((one, other) => one.days - other.days);
export const evening = games.filter(({ hours, left }) => !hours && left <= 5).sort((one, other) => one.left - other.left);
export const never = games.filter(({ hours }) => !hours);
export const since = (days: number) => (days === 1 ? 'Yesterday' : days < 14 ? `${days} days ago` : `${Math.round(days / 7)} weeks ago`);
const got = ['First steps', 'Unseen', 'A quiet word', 'High ground', 'Lost and found', 'Old friends', 'Out of the rain', 'Clean hands', 'Every key', 'The long way round', 'Lights out', 'No alarms', 'Good listener', 'Collector', 'Ghost', 'Without a scratch', 'Rooftops', 'Mercy', 'The whole map', 'Bookworm', 'Early riser', 'Two at once', 'Deep water', 'The last door', 'Nobody knew', 'Thirty floors', 'Patience', 'A better ending', 'Rich as a king', 'Again, but harder', 'Against the clock', 'All of it'];
/** What there is to get in one, how many people have it, and whether this person does. */
export const prizes = got.map((name, i) => { const share = Math.max(2, Math.round(88 - i * 2.8 - ((i * 7) % 9))); return { name, share, done: i < 11 || [13, 16, 19, 20].includes(i), line: `${share}% of players have it` }; });
export const nearest = prizes.filter(({ done }) => !done).slice(0, 3).map(({ name }, i) => ({ name, at: [41, 9, 22][i]!, of: [45, 10, 30][i]! }));

// One story in every form
export const forms = { book: books.find(({ id }) => id === media.story) ?? books[0]!, film: films[0]!, next: films[1] ?? films[0]! };

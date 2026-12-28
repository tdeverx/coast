// Books, comics, music and games. Titles are the real ones handed in, or made-up ones. How far someone is, their hours, friends and what they got in a game are always made up. No looks in here.
import real from 'virtual:media';
import { toGo, type Line } from '../../coastal';
import { row } from '../../src/next/title/lines';
import { wayBack } from '../../src/next/way-back';
import type { Held, Shelved } from '../../src/next/library/sentence';
import type { Item } from '../player/playback.svelte';
import { from } from '../for-you/media';
import * as pool from '../row-styles/pool';
import moby from '../reader/book/moby-dick.jpg';

export type Book = { id: string; name: string; by: string; year: number; pages: number; hours: number; series: string | null; part: number; page: number; art: string; tint: string; genre?: string };
export type Album = { id: string; name: string; by: string; year: number; art: string; tint: string; single?: boolean };
export type Issue = { id: string; name: string; arc: string; number: number; year: number; art: string | null; tint: string | null };
export type Run = { id: string; name: string; art: string; tint: string; genre?: string };
export type Game = { id: string; name: string; year: number; /** Hours played, hours to go, days since. */ hours: number; left: number; days: number; tall: string; wide: string; logo?: string; tint?: string; genre?: string };
export type Film = { id: string; name: string; year: number; tall: string; wide: string; large: string | null; logo: string | null; tint: string | null };
export type Media = { books: Book[]; albums: Album[]; tracks: [string, number][]; issues: Issue[]; others: Issue[]; runs: Run[]; games: Game[]; artists: { name: string; art: string }[]; films: Film[]; /** What is played most by the artist on the page. */ songs: [string, number][]; /** Background art without words on it, by the id of a title or a book. */ backs?: Record<string, string> };

const drawn = from(0), pick = (i: number) => drawn[i % drawn.length]!, tint = 'var(--info)';
const names = ['The Keeper', 'Salt and Glass', 'The Long Ferry', 'Understory', 'A Room by the Sea', 'Nine Kestrels', 'Low Water', 'The Cartographer', 'Winter Stock', 'Lamp Oil'];
const made = (): Media => ({
  books: names.map((name, i) => ({ id: `book-${i}`, name, by: ['Ada Finch', 'Ines Calder', 'Tomas Vale'][Math.floor(i / 3) % 3]!, year: 1990 + i * 3, pages: 240 + ((i * 97) % 340), hours: 8 + (i % 9), series: i < 6 ? ['The Keeper', 'Kestrel'][Math.floor(i / 3)]! : null, part: i < 6 ? (i % 3) + 1 : 0, page: [9999, 168, 0, 60, 0, 0, 120, 0, 9999, 40][i]!, art: pick(i).tall, tint })),
  albums: ['Slow Harbour', 'Glass Weather', 'Paper Lanterns', 'Room 9', 'First Frost', 'Tidewater', 'The Low Tides', 'Emberline', 'Signals', 'Open Sea'].map((name, i) => ({ id: `album-${i}`, name, by: i % 2 ? 'The Low Tides' : 'June Alder', year: 2012 + i, art: pick(i + 4).wide, tint })),
  tracks: [['The Last Boat', 214], ['Fog', 187], ['Lights on the Water', 242], ['Room 9', 201], ['The Second Bell', 226], ['Open Sea', 260], ['Morning', 198], ['Slow Harbour', 231]],
  issues: Array.from({ length: 12 }, (_, i) => ({ id: `issue-${i}`, name: `Part ${i < 6 ? i + 1 : i < 8 ? i - 5 : i - 7}`, arc: i < 6 ? 'The Lamp' : i < 8 ? 'Undertow' : 'Family of Four', number: i + 1, year: 2005, art: i ? pick(i).tall : null, tint })),
  others: Array.from({ length: 5 }, (_, i) => ({ id: `other-${i}`, name: `Issue ${i + 1}`, arc: 'Other', number: i + 1, year: 2022, art: pick(i + 6).tall, tint })),
  runs: ['Below the Trees', 'The Courier', 'Vacancy', 'Hollow Tide', 'Low Sun'].map((name, i) => ({ id: `run-${i}`, name, art: pick(i + 3).tall, tint })),
  games: ['Signal Lost', 'Undertow', 'Keeper', 'Kestrel Station', 'Amber Route', 'Winterkeep', 'Low Sun', 'Glasshouse', 'Night Ferry', 'Understory', 'Parallax'].map((name, i) => ({ id: `game-${i}`, name, year: 2014 + i, hours: [12, 9, 4, 2, 0, 0, 0, 0, 0, 3, 0][i]!, left: [18, 2, 14, 9, 2, 2, 5, 4, 3, 3, 40][i]!, days: [3, 1, 9, 40, 0, 0, 0, 0, 0, 12, 0][i]!, tall: pick(i).tall, wide: pick(i).wide, tint })),
  artists: ['June Alder', 'The Low Tides', 'Paper Choir', 'Ada Finch', 'Oskar Lind'].map((name, i) => ({ name, art: pick(i + 2).tall })),
  songs: [['Slow Harbour', 1204], ['Fog', 988], ['The Last Boat', 720], ['Lights on the Water', 611], ['Room 9', 540], ['Open Sea', 402], ['Morning', 377], ['The Second Bell', 214]],
  films: [0, 1].map((i) => ({ id: `film-${i}`, name: ['The Keeper', 'The Keeper Returns'][i]!, year: [1998, 2026][i]!, tall: pick(i).tall, wide: pick(i).wide, large: pick(i).wide, logo: null, tint })),
});
export const media: Media = real ?? made();
export const { games, artists } = media;
/** The background art of a title, if it has any. */
export const backOf = (title: { id: string; large?: string | null }) => title.large ?? media.backs?.[title.id];
/** A made-up library has a genre for each as well. */
const kindsOf = ['Fantasy', 'Adventure', 'Drama', 'Comedy'];
export const genreOf = (list: { id: string; genre?: string }[], id: string) => { const at = list.findIndex((one) => one.id === id); return list[at]?.genre ?? kindsOf[at % kindsOf.length]!; };
/** A book that is read out, and its words: Moby-Dick, which belongs to everyone. */
const words = ['Call me Ishmael.', 'Some years ago, never mind how long precisely, having little or no money in my purse, and nothing particular to interest me on shore, I thought I would sail about a little and see the watery part of the world.', 'It is a way I have of driving off the spleen and regulating the circulation.', 'Whenever I find myself growing grim about the mouth; whenever it is a damp, drizzly November in my soul;', 'whenever I find myself involuntarily pausing before coffin warehouses, and bringing up the rear of every funeral I meet;', 'then, I account it high time to get to sea as soon as I can.', 'This is my substitute for pistol and ball.', 'With a philosophical flourish Cato throws himself upon his sword; I quietly take to the ship.', 'There is nothing surprising in this.', 'If they but knew it, almost all men in their degree, some time or other, cherish very nearly the same feelings towards the ocean with me.', 'There now is your insular city of the Manhattoes, belted round by wharves as Indian isles by coral reefs; commerce surrounds it with her surf.', 'Right and left, the streets take you waterward.', 'Its extreme downtown is the battery, where that noble mole is washed by waves, and cooled by breezes, which a few hours previous were out of sight of land.', 'Look at the crowds of water-gazers there.', 'Circumambulate the city of a dreamy Sabbath afternoon.', 'What do you see? Posted like silent sentinels all around the town, stand thousands upon thousands of mortal men fixed in ocean reveries.', 'But these are all landsmen; of week days pent up in lath and plaster, tied to counters, nailed to benches, clinched to desks.', 'How then is this? Are the green fields gone? What do they here?'];
let clock = 6;
/** by hand: someone who reads out says a little more than two words a second, and takes a breath */
const spoken: Line[] = words.map((text) => { const line = { at: Math.round(clock), text }; clock += text.split(' ').length / 2.4 + 0.9; return line; });
export const heard = { id: 'moby-dick', name: 'Moby-Dick', by: 'Herman Melville, read by June Alder', art: moby, length: 1284, at: 52, lines: spoken, chapters: ['Loomings', 'The Carpet-Bag', 'The Spouter-Inn', 'The Counterpane', 'Breakfast', 'The Street', 'The Chapel'].map((title, i) => ({ title, minutes: [21, 11, 38, 12, 6, 7, 9][i]!, number: i + 1 })) };
/** A song of our own, as nobody else's words belong here. */
export const song = { id: 'slow-harbour', name: 'Slow Harbour', by: 'June Alder', art: drawn.find(({ id }) => id === 'low-sun')!.wide, length: 214, at: 21,
  lines: ([[8, 'Morning on the slow harbour'], [13, 'Nobody is up but the gulls and me'], [19, 'I left a light on in the window'], [24, 'In case you came in from the sea'], [31, 'And the boats all lean together'], [36, 'Like they’re sharing something low'], [42, 'I could tell you what they’re saying'], [47, 'But I think you already know'], [55, 'Oh, slow down'], [59, 'Let the tide do the talking'], [64, 'Slow down'], [68, 'We were always good at walking'], [75, 'Out to where the lamp goes round'], [81, 'Out to where it can’t be found'], [89, 'Evening on the slow harbour'], [94, 'Somebody’s singing, a street away'], [100, 'I took the light out of the window'], [105, 'You were home by the end of the day'], [113, 'And the boats all lean together'], [118, 'Like they’ve nothing left to say'], [126, 'Oh, slow down'], [130, 'Let the tide do the talking'], [135, 'Slow down'], [139, 'We were always good at walking']] as const).map(([at, text]): Line => ({ at, text })) };
/** The record that song is on, made up too. Only that one song has words, so the others show it without. */
export const record = { name: 'Slow Harbour', art: song.art, tracks: [['The Last Boat', 214], ['Fog', 187], [song.name, song.length], ['Lights on the Water', 242], ['Lamp Oil', 201], ['The Second Bell', 226], ['Open Sea', 260], ['Morning', 198]].map(([name, length]) => ({ name: String(name), length: Number(length) })) };

/** The two that can be heard with their words stand among the others. */
export const books: Book[] = [{ id: heard.id, name: heard.name, by: 'Herman Melville', year: 1851, pages: 635, hours: 24, series: null, part: 0, page: 4, art: heard.art, tint: 'var(--info)', genre: 'Adventure' }, ...media.books];
export const albums: Album[] = [media.albums[0]!, { id: 'slow-harbour-record', name: record.name, by: song.by, year: 2026, art: record.art, tint: 'var(--info)' }, ...media.albums.slice(1)];
/** Several of one name are one series here. */
export const runs = media.runs.filter(({ name }, i) => media.runs.findIndex((one) => one.name === name) === i);
export const plays = media.songs;
const byId = <One extends { id: string }>(list: One[]) => (id?: string) => list.find((one) => one.id === id) ?? list[0]!;
const long = (all: number) => (all >= 60 ? `${Math.floor(all / 60)} hr${all % 60 ? ` ${all % 60} min` : ''}` : `${all} min`);

// Books
export const bookOf = byId(books);
export const reading = (one: Book) => one.page > 0 && one.page < one.pages, read = (one: Book) => one.page >= one.pages;
export const thick = (one: Book) => Math.min(1, Math.max(0, (one.pages - 180) / 400));
/** The book and those of its series, in order. */
export const seriesOf = (book: Book) => (book.series ? books.filter(({ series }) => series === book.series).sort((one, other) => one.part - other.part) : []);
export const placeOf = (one: Book) => (read(one) ? 'Read' : reading(one) ? `Page ${one.page} of ${one.pages}` : `${one.pages} pages`);
export const CHAPTERS = 12;

// Comics. The first series has its real issues, the others only have a cover.
export const runOf = byId(runs);
const others = [6, 5, 7, 13, 4, 6];
export const issuesOf = (run: Run): Issue[] => (run.id === runs[0]!.id ? media.issues.map((one) => ({ ...one, art: one.art ?? run.art })) : Array.from({ length: others[runs.indexOf(run) % others.length]! }, (_, i) => ({ id: `${run.id} ${i + 1}`, name: `Issue ${i + 1}`, arc: '', number: i + 1, year: 2015, art: run.art, tint: run.tint })));
/** The issue after the last that was read. */
export const nextIn = (run: Run) => [4, 2, 1, 1, 3, 1][runs.indexOf(run)] ?? 1;

// Music
export const albumOf = byId(albums), full = albums.filter(({ single }) => !single);
const makers = [...new Set(albums.map(({ by }) => by))];
/** Everyone with an album here. */
export const makersHere = makers.map((name) => ({ id: String(makers.indexOf(name)), name, art: artists.find((one) => one.name === name)?.art }));
export const makerOf = byId(makersHere), recordsOf = (name: string) => albums.filter(({ by }) => by === name).sort((one, other) => other.year - one.year);
export const lead = makersHere.find(({ name }) => name !== albums[0]!.by && recordsOf(name).length > 3) ?? makersHere[0]!;
const own = ['The Last Boat', 'Fog', 'Lights on the Water', 'Lamp Oil', 'The Second Bell', 'Open Sea', 'Morning', 'Low Water', 'Glass Weather', 'Room 9'];
/** Only the first album has its real songs. The others have made-up ones. */
export const songsOf = (album: Album) => (album.id === 'slow-harbour-record' ? record.tracks : album.id === albums[0]!.id ? media.tracks.map(([name, length]) => ({ name, length })) : own.slice(0, album.single ? 1 : 10).map((name, i) => ({ name: album.single ? album.name : name, length: 180 + ((i * 37) % 80) })));
export const longOf = (album: Album) => long(Math.round(songsOf(album).reduce((sum, { length }) => sum + length, 0) / 60));
// Games
export const gameOf = byId(games);
export const hours = (many: number) => (many === 1 ? '1 hour' : `${many} hours`), since = (days: number) => (days === 1 ? 'Yesterday' : days < 14 ? `${days} days ago` : `${Math.round(days / 7)} weeks ago`);
const got = ['First steps', 'Unseen', 'A quiet word', 'High ground', 'Lost and found', 'Old friends', 'Out of the rain', 'Clean hands', 'Every key', 'The long way round', 'Lights out', 'No alarms', 'Good listener', 'Collector', 'Ghost', 'Without a scratch', 'Rooftops', 'Mercy', 'The whole map', 'Bookworm', 'Early riser', 'Two at once', 'Deep water', 'The last door', 'Nobody knew', 'Thirty floors', 'Patience', 'A better ending', 'Rich as a king', 'Again, but harder', 'Against the clock', 'All of it'];
/** What there is to get in one. The more someone played it, the more of it they have. */
export const prizesOf = (game: Game) => got.map((name, i) => { const share = Math.max(2, Math.round(88 - i * 2.8 - ((i * 7) % 9))); return { id: String(i), name, done: i < game.hours || (game.hours > 9 && [13, 16, 19, 20].includes(i)), line: `${share}% of players have it` }; });

// All of them, the same way
export type Kind = 'book' | 'comic' | 'album' | 'game';
export type Work = { id: string; kind: Kind; name: string; line: string; art: string; /** It is wide. */ wide?: string; done?: boolean; left?: number };
export const workBook = (one: Book, line = one.by): Work => ({ id: one.id, kind: 'book', name: one.name, line, art: one.art, done: read(one) });
export const workRun = (one: Run, line = `${issuesOf(one).length} issues`): Work => ({ id: one.id, kind: 'comic', name: one.name, line, art: one.art });
export const workAlbum = (one: Album, line = one.by): Work => ({ id: one.id, kind: 'album', name: one.name, line, art: one.art });
export const workGame = (one: Game, line = one.hours ? `${hours(one.left)} to go` : String(one.year)): Work => ({ id: one.id, kind: 'game', name: one.name, line, art: one.tall, wide: one.wide });
export const works: Record<Kind, Work[]> = { book: books.map((one) => workBook(one)), comic: runs.map((one) => workRun(one)), album: albums.map((one) => workAlbum(one)), game: games.map((one) => workGame(one)) };
export const workOf = (kind: Kind, id: string) => works[kind].find((one) => one.id === id)!;
/** What someone is in the middle of, and what waits. Music is never half done. */
export const going: Record<Exclude<Kind, 'album'>, { continue: Work[]; later: Work[]; favourites: Work[] }> = {
  book: { continue: books.filter(reading).map((one) => workBook(one, placeOf(one))), later: books.filter((one) => !one.page).map((one) => workBook(one)), favourites: books.filter(read).filter((_, i) => i % 2 === 0).map((one) => workBook(one)) },
  comic: { continue: runs.filter((one) => nextIn(one) > 1).map((one) => workRun(one, `Issue ${nextIn(one)} of ${issuesOf(one).length}`)), later: runs.filter((one) => nextIn(one) === 1).map((one) => workRun(one)), favourites: runs.slice(0, 2).map((one) => workRun(one)) },
  game: { continue: games.filter(({ hours, left }) => hours && left).sort((one, other) => one.days - other.days).map((one) => workGame(one)), later: games.filter(({ hours }) => !hours).slice(0, 8).map((one) => workGame(one)), favourites: games.slice(0, 3).map((one) => workGame(one)) },
};
const sorted = (name: string) => name.replace(/^the /i, '').toLowerCase();
export const heldOf: Record<Kind, Held> = { book: 'book', comic: 'comic', album: 'music', game: 'game' };
export const shelvedOf = (kind: Kind, titles: { id: string; name: string; year?: number }[] = kind === 'book' ? books : kind === 'comic' ? runs : kind === 'album' ? albums : games): Shelved[] =>
  titles.map((one, i): Shelved => ({ id: one.id, name: one.name, kind, genres: [], seen: workOf(kind, one.id).done ? 2 : 0, year: one.year, added: new Date(Date.UTC(2026, 11, 20) - ((i * 53) % 400) * 86_400_000).toISOString(), stars: i % 3 ? undefined : 1 + (i % 5) })).sort((one, other) => sorted(one.name).localeCompare(sorted(other.name)));

// What plays
const wordsOf = (names: { title: string; minutes: number }[]) => names.map((one, i) => ({ ...one, number: i + 1 }));
/** The parts of a book that is read out. Only one has the names of its chapters. */
export const chaptersOf = (book: Book) => (book.id === heard.id ? heard.chapters : wordsOf(Array.from({ length: CHAPTERS }, (_, i) => ({ title: `Chapter ${i + 1}`, minutes: Math.round((book.hours * 60) / CHAPTERS) + ((i * 7) % 11) - 5 }))));
/** Which chapter someone is in, counted from 0. */
export const chapterIn = (book: Book) => (book.id === heard.id ? 0 : Math.min(CHAPTERS - 1, Math.floor((book.page / book.pages) * CHAPTERS)));
export const itemsOfBook = (book: Book) => ({ title: 'Chapters', list: chaptersOf(book).map(({ number, title, minutes }): Item => { const first = book.id === heard.id && number === 1; return { id: first ? heard.id : `${book.id} ${number}`, kind: 'song', title: book.name, line: `${number}. ${title}`, one: 'chapter', art: book.art, at: first ? heard.at : 0, length: first ? heard.length : minutes * 60, short: { name: `${number}. ${title}`, line: `${minutes} min` } }; }) });
export const itemsOf = (album: Album) => ({ title: 'Up next', list: songsOf(album).map(({ name, length }, i): Item => { const sung = album.id === 'slow-harbour-record' && name === song.name; return { id: sung ? song.id : `${album.id} ${i}`, kind: 'song', title: name, line: album.by, art: album.art, at: sung ? song.at : 0, length }; }) });

// Along the foot
/** A series, a collection: one part for each, lit up to where someone is. */
export function alongOf({ id, name, one, list, at, look, onlook }: { id: string; name: string; one: string; list: { id: string; name: string; line?: string; art?: string }[]; at: number; look?: number; onlook: (at?: number) => void }) {
  const now = look ?? Math.min(list.length - 1, Math.floor(at));
  return {
    ...row(list.length, now, onlook),
    playing: { kind: 'page' as const, one, id, title: name, at, length: list.length, look: look === undefined ? undefined : look + 0.5, chapters: list.map(({ name }, at) => ({ at, title: name })), // by hand: in the middle of it, so the line lies on it
      what: (to: number) => { const at = Math.min(list.length - 1, Math.max(0, Math.floor(to))), rest = list.length - at - 1; return { ...list[at]!, at: `${at + 1} of ${list.length}`, rest: toGo(rest) }; } },
  };
}

/** The bar of what is one long thing: a book in its pages, a game in its hours. */
export function wholeOf({ id, name, one, at, length, look, onlook }: { id: string; name: string; /** What it counts in. */ one: string; at: number; length: number; look?: number; onlook: (at?: number) => void }) {
  const said = one[0]!.toUpperCase() + one.slice(1), go = (to: number) => onlook(Math.round(to) === Math.round(at) ? undefined : Math.round(to));
  return {
    onseek: go, pages: [wayBack(look !== undefined, () => onlook(undefined))],
    playing: { kind: 'page' as const, one, id, title: name, at, length, look, what: (to: number) => { const on = Math.round(to); return { id: `${one} ${on}`, name, at: on ? `${said} ${on}` : 'Not started', rest: toGo(length - on, one) }; } },
  };
}

// Collections: movies, in the order to see them
export const collectionOf = (name?: string) => { const at = Math.max(0, pool.collections.findIndex((one) => one.name === name)), one = pool.collections[at]!; return { ...one, titles: pool.pick(one.ids, one.ids.length, at * 3) }; };
/** by hand: how many of a collection someone has seen, in a demo */
export const seenIn = (many: number) => Math.min(many - 1, Math.max(1, Math.floor(many / 2)));

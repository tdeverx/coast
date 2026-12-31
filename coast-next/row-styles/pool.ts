// The titles the rows are filled with: a real library where one was handed to the build, else the made-up ones. No looks in here.
import real from 'virtual:library';
import type { Face } from '../../coastal';
import type { Shown } from '../card/titles';
import { from } from '../for-you/media';
import { friends } from '../friends/who';
import { titles as all, type Title } from '../search/brain/library';

type Named = { name: string; as?: string; art?: string };
type Kept = {
  houses: { kind: string; name: string; since: number; story: string; ids: string[] }[]; worlds: { name: string; ids: string[] }[];
  person: { name: string; born: string; from: string; story: string; face: string }; roles: { id: string; as: string; note?: string }[];
  set: { name: string; story: string; ids: string[] }; cast: Record<string, Named[]>; scenes: { name: string; art: string }[];
  /** By name, where a build was handed any. */
  logos?: Record<string, string>;
  next?: { name: string; line: string; href: string };
  books?: Work[]; comics?: Work[]; games?: Work[]; artists?: Named[];
  albums: { name: string; by: string; art: string; year?: number }[]; show: { seasons: { art: string; episodes: Episode[] }[] }; going: { episodes: Episode[] };
};
/** What is read or played. `wide` is what a page of it stands on. */
export type Work = { id: string; name: string; line: string; art: string; wide?: string };
export type Episode = { name: string; art: string; out?: string };
const kept = real?.pages?.rows as Kept | undefined;

/** The page that goes on with new uses, where a build was handed its address. */
export const next = kept?.next;

export const screen = all.filter(({ medium, tall, wide }) => medium === 'watch' && (tall || wide));
const lying = screen.filter(({ wide }) => wide);
export const movies = screen.filter(({ kind }) => kind === 'movie'), shows = screen.filter(({ kind }) => kind === 'show');
const at = <Item>(items: Item[], start: number, many: number) => Array.from({ length: Math.min(many, items.length) }, (_, i) => items[(start + i) % items.length]!);
/** These, or as many others where the library has none of them. */
export const pick = (ids: string[], many = ids.length, start = 0): Title[] => { const found = ids.flatMap((id) => screen.find((one) => one.id === id) ?? []); return found.length > 1 ? found.slice(0, many) : at(screen, start, many); };
export const one = (id: string, start = 0): Title => screen.find((title) => title.id === id) ?? lying[start % lying.length]!;
/** Ones with a wide picture. */
export const wides = (start: number, many: number, of = lying) => at(of, start, many);
/** What can be on television. */
export const aired = lying.filter(({ kind }) => kind === 'show');
export const ofGenre = (genre: string, start: number, many: number) => { const of = screen.filter(({ genres }) => genres.includes(genre)); return at(of.length >= 4 ? of : screen, start, many); };

export const wideOf = ({ wide, large, tall }: Title) => wide ?? large ?? tall ?? '';
export const tallOf = ({ tall, wide }: Title) => tall ?? wide ?? '';
/** As a card takes it. It is known to be here, and nothing else, so what a row looks like is not hidden under badges. */
export const card = (title: Title, line?: string, facts: Shown['facts'] = {}): Shown => ({ id: title.id, name: title.name, wide: title.large ?? wideOf(title), tall: tallOf(title), line, facts, logo: title.logo ?? undefined });
export const long = (minutes: number) => [minutes >= 60 && `${Math.floor(minutes / 60)} hr`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(' ');
export const lengthOf = ({ minutes, kind }: Title) => (kind === 'movie' ? long(minutes ?? 114) : 'Show');
export const factsOf = (title: Title) => [title.genres[0], lengthOf(title)].filter(Boolean).join(', ');

export const faces: Face[] = friends.filter(({ art }) => art).map(({ name, art }) => ({ name, art }));
export const some = (start: number, many: number) => at(faces, start, many);
export const houses = kept?.houses ?? [{ kind: 'Network', name: 'Tidewater', since: 1984, story: 'Small towns, and what the sea brings in.', ids: [] }, { kind: 'Studio', name: 'Low Lantern', since: 2003, story: 'Quiet movies about loud people.', ids: [] }];
export const worlds = kept?.worlds ?? [{ name: 'Saltglass', ids: [] }, { name: 'Night Ferry', ids: [] }, { name: 'Emberline', ids: [] }];
export const person = kept?.person ?? { name: 'June Alder', born: 'Born 4 May 1979', from: 'Harbour Town', story: 'On stage first, then in nearly everything by the sea.', face: friends[0]!.art! };
export const roles: { id: string; as: string; note?: string }[] = kept?.roles ?? movies.map(({ id }, i) => ({ id, as: ['The keeper', 'Ada', 'Captain Finch'][i % 3]! }));
export const set = kept?.set ?? { name: 'The Harbour Trilogy', story: 'One town, three winters.', ids: movies.slice(0, 5).map(({ id }) => id) };
/** What a collection has in it, in order. */
export const collections: { name: string; story?: string; ids: string[] }[] = [set, ...[['Toy boxes', 'toy-story,cars,bugs-life'], ['Pandora’s garage', 'wall-e,up,ratatouille'], ['Monster nights', 'monsters-inc,hotel-transylvania,casper'], ['Undercover', 'congeniality,heat,oceans-8'], ['Long roads', 'speed,lost-city,bullet-train'], ['Marvel, in order', 'agatha-all-along,visionquest,loki']].map(([name, ids]) => ({ name: name!, ids: ids!.split(',') }))];
export const castOf = (id: string): Named[] => kept?.cast[id] ?? faces.map(({ name, art }, i) => ({ name, art, as: ['The keeper', 'Ada', 'Captain Finch'][i % 3] }));
export const scenes = kept?.scenes ?? wides(0, 6).map((title) => ({ name: title.name, art: wideOf(title) }));
export const logoOf = (name: string) => kept?.logos?.[name];
const covers = ['Slow Harbour', 'Glass Weather', 'Paper Lanterns', 'First Frost', 'Long Wave', 'Night Desk'];
export const albums: { name: string; by: string; art: string; year?: number }[] = kept?.albums ?? wides(0, 6).map((title, i) => ({ name: covers[i]!, by: 'June Alder', art: tallOf(title) }));
const works = (names: string[], line: string, start: number): Work[] => wides(start, names.length).map((title, i) => ({ id: names[i]!, name: names[i]!, line, art: tallOf(title), wide: wideOf(title) }));
export const books = kept?.books ?? works(['The Tide Tables', 'Lamplighters', 'A Winter Inland', 'Salt and Paper', 'The Ferryman’s Year', 'North of the Pier'], 'Ada Finch', 0);
export const comics = kept?.comics ?? works(['Part 1', 'Part 2', 'Part 3', 'Part 4', 'Part 5'], 'Harbour Watch', 2);
export const games = kept?.games ?? works(['Low Water', 'Lighthouse Keeper', 'Signal Lost', 'Paper Boats', 'Undertow'], '12 hr', 4);
export const artists: Named[] = kept?.artists ?? faces;
export const songs = ['Slow Harbour', 'Glass Weather', 'Paper Lanterns', 'First Frost', 'Long Wave', 'Night Desk', 'Ferry Lights', 'Low Sun'];
/** What there is to get in a game, all made up. */
export const prizes = ['Early riser', 'Every key', 'Rooftops', 'Lights out', 'Collector', 'The long way round', 'Bookworm', 'No one saw', 'Second try', 'Clean sweep', 'Night shift', 'Old friends', 'Off the map', 'Quick hands', 'Last one standing', 'Home again'].map((name, i) => ({ name, line: `${72 - i * 4}% of players have it`, done: i % 3 !== 1 }));
/** What friends said, all made up. */
export const said = ['Went in for the jokes, left thinking about it for a week. The last half hour is perfect.', 'That ending. I had to sit in the dark for a while.', 'Not for me, but the music is wonderful.', 'I would watch all of it again tomorrow just to see how they got there.', 'Slow at first, then you can’t look away.'];
const drawn = (many: number, start: number): Episode[] => wides(start, many).map((title, i) => ({ name: ['The crossing', 'Low water', 'A light on', 'Second bell', 'Fog', 'The long way', 'Home', 'What was left'][i % 8]!, art: wideOf(title) }));
/** The show whose episodes there are, and the one someone is in the middle of. */
export const seasons = kept?.show.seasons ?? [{ art: wideOf(wides(0, 1)[0]!), episodes: drawn(6, 0) }, { art: wideOf(wides(3, 1)[0]!), episodes: drawn(6, 4) }];
export const going = kept?.going.episodes ?? drawn(8, 2);
/** What someone is in the middle of is made up, so real titles stand in for the made-up ones there, a movie for a movie. */
const doubles = real ? { film: movies.filter(({ wide }) => wide), series: shows.filter(({ wide }) => wide) } : undefined;
export const inProgress = (typeOf: (title: { id: string }) => 'film' | 'series') => { const turn = { film: 0, series: 0 }; return from(0).map((title) => { const type = typeOf(title), double = doubles?.[type][turn[type]++]; return double ? { id: title.id, name: double.name, wide: wideOf(double), tall: tallOf(double) } : title; }); };

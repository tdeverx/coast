// What each page is about, and who and what its rows are filled with. No looks in here.
import real from 'virtual:library';
import type { Face, Featured } from '../../coastal';
import type { Shown } from '../card/titles';
import * as pool from '../row-styles/pool';
import type { Title } from '../search/brain/library';
import { unapproved, type Design, type PlaceId, type Says } from './uses';

export type Made = { name: string; by: string; year?: number; art: string };
type Kept = { faces: Record<string, string>; allbooks: Made[]; allalbums: Made[] };
const kept = real?.pages?.rows as Kept | undefined;
const { pick, one, wideOf, tallOf } = pool;

/** As it stands on the page's top or between its rows. */
export const featured = (title: Title): Featured => ({ id: title.id, name: title.name, logo: title.logo ?? undefined, art: title.large ?? wideOf(title), tint: title.tint ?? undefined, story: title.story ?? undefined, facts: [pool.lengthOf(title), String(title.year ?? ''), ...title.genres].filter(Boolean) });

const drawn = (by: string): Made[] => pool.albums.map(({ name, art }, i) => ({ name, by, art, year: 2015 + i }));
const some = <Item>(all: Item[] | undefined, instead: Item[]) => (all?.length ? all : instead);
export const albums = kept?.allalbums ?? drawn('June Alder'), books = kept?.allbooks ?? drawn('Ada Finch');
const by = (all: Made[], name: string) => some(all.filter((made) => made.by === name && made.art), all.slice(0, 5));
export const cardOf = ({ name, by, art, year }: Made, line = by): Shown => ({ id: name, name, tall: art, wide: art, line: line || String(year ?? ''), facts: {} });

const faceOf = (name: string, i = 0): Face => ({ name, art: name === pool.person.name ? pool.person.face : kept?.faces[name] ?? pool.faces[i % pool.faces.length]?.art });
/** Anything a row can hold, whatever kind it is. */
export type Item = { id: string; name: string; kind: 'film' | 'album' | 'book'; shown: Shown; tall: string; wide?: string; here: boolean; minutes: number; show: boolean };
export const items = (titles: Title[], line: (title: Title, i: number) => string = pool.factsOf, name: (title: Title) => string = ({ name }) => name): Item[] => titles.map((title, i) => ({ id: title.id, name: name(title), kind: 'film', shown: { ...pool.card(title, line(title, i)), name: name(title) }, tall: tallOf(title), wide: title.large ?? title.wide ?? undefined, here: title.here, minutes: title.minutes || 110, show: title.kind === 'show' }));
export const things = (made: Made[], kind: 'album' | 'book', line: (made: Made, i: number) => string = ({ by }) => by): Item[] => made.map((one, i) => ({ id: one.name, name: one.name, kind, shown: cardOf(one, line(one, i)), tall: one.art, here: true, minutes: 0, show: false }));
const years = ({ year }: Title) => String(year ?? ''), madeIn = ({ year }: Made) => String(year ?? '');
export type Person = { name: string; face: string; titles: Title[] };
export type Someone = { name: string; face: Face; titles: Title[]; story?: string };
const bullock: Someone = { name: pool.person.name, face: { name: pool.person.name, art: pool.person.face }, story: pool.person.story, titles: pick(pool.roles.map(({ id }) => id), 21) };
const evans: Someone = { name: 'Chris Evans', face: faceOf('Chris Evans', 1), titles: pick(['avengers-endgame', 'avengers-infinity-war', 'the-avengers', 'avengers-age-of-ultron', 'avengers-doomsday', 'lightyear']) };
const hiddleston: Someone = { name: 'Tom Hiddleston', face: faceOf('Tom Hiddleston', 2), titles: pick(['loki', 'the-avengers', 'avengers-infinity-war', 'avengers-endgame', 'avengers-doomsday']) };
export const someoneOn = (on: PlaceId, look: string): Someone => (on === 'movie' ? evans : on === 'show' ? hiddleston : on === 'discover' && look === 'best' ? evans : bullock);
export const roleOf = (id: string) => pool.roles.find((role) => role.id === id)?.as;

/** The ones it has a wide picture of come up large, so those are what it counts. */
const LISTS: Partial<Record<PlaceId, [Says, string[]]>> = {
  discover: [['Top 10 this week in', 'Movies'], ['zootopia', 'avengers-endgame', 'practical-magic-2', 'forgotten-island', 'the-avengers', 'wildwood', 'other-mommy', 'avengers-infinity-war', 'wicker', 'gladiator']],
  movie: [['Best rated in', 'Adventure'], ['zootopia', 'the-lord-of-the-rings-the-fellowship-of-the-ring', 'forgotten-island', 'gladiator', 'wildwood', 'wonder-woman', 'the-hobbit-the-desolation-of-smaug', 'the-mummy-returns', 'star-trek-into-darkness']],
  show: [['Best rated in', 'Fantasy'], ['the-lord-of-the-rings-the-rings-of-power', 'lanterns', 'game-of-thrones', 'visionquest', 'black-mirror', 'the-legend-of-vox-machina', 'eternally-yours', 'raised-by-wolves']],
  studio: [['Best of', 'HBO'], ['lanterns', 'game-of-thrones', 'a-knight-of-the-seven-kingdoms', 'the-gilded-age', 'lovecraft-country']],
};
export const listOn = (on: PlaceId) => { const [name, ids] = LISTS[on] ?? LISTS.discover!; return { name, titles: pick(ids) }; };

export type House = { kind: string; name: string; story?: string; titles: Title[] };
const hbo: House = { ...pool.houses[0]!, titles: pick(pool.houses[0]!.ids, 18) }, pixar: House = { ...pool.houses[1]!, titles: pick(pool.houses[1]!.ids, 20, 4) };
const marvel: House = { kind: 'Studio', name: 'Marvel Studios', story: 'One long story, told in turns.', titles: pick(['avengers-endgame', 'loki', 'avengers-infinity-war', 'agatha-all-along', 'the-avengers', 'avengers-doomsday', 'avengers-age-of-ultron', 'visionquest']) };
const disney: House = { kind: 'Network', name: 'Disney+', story: 'Where the big universes go on at home.', titles: pick(['loki', 'agatha-all-along', 'visionquest', 'dream-productions', 'national-treasure-edge-of-history']) };
export const houseOn = (on: PlaceId, look: string): House => (on === 'movie' ? marvel : on === 'show' ? disney : look === 'network' ? hbo : pixar);

export type World = { name: string; story: string; facts: string[]; titles: Title[]; books: Made[] };
const middle: World = { name: pool.worlds[0]!.name, story: 'You stopped in the second season. The rest of it, in the order it happens.', facts: ['Universe', 'Movies, a show and a book'], titles: pick(['the-lord-of-the-rings-the-rings-of-power', 'the-hobbit-the-desolation-of-smaug', 'the-lord-of-the-rings-the-fellowship-of-the-ring']), books: books.filter(({ name }) => name === 'The Hobbit') };
const marvels: World = { name: 'Marvel', story: 'Where this one belongs, in the order it happens.', facts: ['Universe'], titles: pick(['the-avengers', 'avengers-age-of-ultron', 'avengers-infinity-war', 'avengers-endgame', 'loki', 'agatha-all-along', 'visionquest', 'avengers-doomsday']), books: [] };
const set: World = { name: pool.set.name, story: pool.set.story, facts: ['Collection', `${pool.set.ids.length} movies`], titles: pick(pool.set.ids), books: [] };
export const worldOn = (on: PlaceId, look: string): World => (look === 'set' || on === 'movie' ? set : on === 'show' ? marvels : middle);

export type Time = { name: string; place: string; story: string; titles: Title[] };
export const timeOn = (on: PlaceId): Time => on === 'person' ? { name: 'Sandra Bullock in the nineties', place: '90s', story: 'A bus, a computer, a sister with a temper.', titles: pick(['speed', 'practical-magic', 'net', 'time-to-kill', 'demolition', 'prince-of-egypt']) }
  : on === 'studio' ? { name: 'HBO in the 2010s', place: '10s', story: 'Thrones, robots, and a family business.', titles: pick(['game-of-thrones', 'succession', 'true-detective', 'westworld', 'silicon', 'boardwalk', 'chernobyl', 'euphoria']) }
  : { name: 'The nineties', place: '90s', story: 'You rate this decade higher than any other.', titles: pick(['speed', 'toy-story', 'practical-magic', 'casper', 'prince-of-egypt', 'net', 'bugs-life', 'time-to-kill', 'demolition']) };
export const genreOn = { name: 'Animation', story: 'You give these more stars than anything else.', titles: pick(['wildwood', 'zootopia', 'forgotten-island', 'big-mouth', 'inside-out-2', 'encanto', 'puss-in-boots', 'monsters-inc', 'cyberpunk-edgerunners']) };
export const walls = [['1990s', ['speed', 'toy-story', 'practical-magic', 'casper', 'net', 'bugs-life']], ['Animation', ['coco', 'zootopia', 'encanto', 'luca', 'elemental', 'wall-e']], ['2000s', ['gladiator', 'monsters-inc', 'ratatouille', 'two-weeks', 'nemo', 'up']], ['Horror', ['other-mommy', 'bird-box', 'send-help', 'the-walking-dead', 'last-of-us', 'resident-evil']], ['Romance', ['practical-magic', 'lake-house', 'the-proposal', 'stardust', 'wicker', 'heartstopper']]].map(([name, ids]) => ({ name: name as string, titles: pick(ids as string[]) }));

export const artistOn = (look: string) => { const name = look === 'wall' || look === 'tucked' ? 'Imagine Dragons' : 'Billie Eilish'; return { name, face: faceOf(name, 3), albums: by(albums, name) }; };
export const authorOn = (look: string) => { const name = look === 'numbers' ? 'Lev Grossman' : look === 'tucked' ? 'Anne Rice' : 'Philip Pullman'; return { name, books: by(books, name) }; };
export const topOf = (on: PlaceId) => (on === 'music' ? { name: ['Top 10', 'Albums'] as Says, kind: 'album' as const, made: albums } : { name: ['Top 10', 'Books'] as Says, kind: 'book' as const, made: books.slice(3) });

const pairs = (list: [string, string, string][]) => list.map(([name, ...ids]) => ({ name, titles: pick(ids) }));
export const eveningsOn = (on: PlaceId) => on === 'person' ? pairs([['Alone out there', 'gravity', 'net'], ['Badge and gun', 'congeniality', 'heat'], ['Out of time', 'lake-house', 'practical-magic'], ['Say yes', 'the-proposal', 'two-weeks']])
  : pairs([['The sisters are back', 'practical-magic', 'practical-magic-2'], ['Don’t slow down', 'speed', 'bullet-train'], ['The toy and the hero', 'toy-story', 'lightyear'], ['Two big cities', 'zootopia', 'elemental'], ['All that’s left', 'avengers-infinity-war', 'avengers-endgame'], ['Letting go', 'up', 'coco']]);
/** Face, then two of what they are in. */
export const casts = ([['Chris Evans', 'lightyear', 'avengers-endgame'], ['Idris Elba', 'zootopia', 'avengers-infinity-war'], ['Owen Wilson', 'cars', 'loki'], ['Jenny Slate', 'big-mouth', 'zootopia'], ['Joey King', 'bullet-train', 'despicable-me-4'], ['Tom Hiddleston', 'the-avengers', 'loki'], ['Robert Downey Jr.', 'the-avengers', 'avengers-endgame']] as const).map(([name, ...ids], i) => ({ name, face: faceOf(name, i).art!, titles: pick([...ids]) }));
export const castOn = (on: PlaceId) => (on === 'movie' ? casts.filter(({ name }) => ['Chris Evans', 'Idris Elba', 'Robert Downey Jr.'].includes(name)).concat(['Scarlett Johansson', 'Chris Hemsworth', 'Mark Ruffalo', 'Jeremy Renner'].map((name, i) => ({ name, face: faceOf(name, i + 4).art!, titles: pick(i % 2 ? ['avengers-endgame', 'the-avengers'] : ['the-avengers', 'avengers-endgame']) }))) : casts);
/** One after the other, each with who is also in the next. */
export const chainOn = (on: PlaceId) => (on === 'person' ? ['practical-magic Sandra Bullock', 'bullet-train Joey King', 'despicable-me-4 '] : ['big-mouth Jenny Slate', 'zootopia Idris Elba', 'avengers-infinity-war Tom Hiddleston', 'loki Owen Wilson', 'cars ']).map((step, i) => { const at = step.indexOf(' '), name = step.slice(at + 1); return { title: one(step.slice(0, at), i), who: name ? faceOf(name, i) : undefined }; });
export const lefts = (on: PlaceId) => (on === 'studio' ? ['a-knight-of-the-seven-kingdoms 2', 'chernobyl 3', 'silicon 9', 'westworld 14', 'wire 41'] : ['loki 2', 'lanterns 4', 'silo 8', 'fallout 11', 'big-mouth 26', 'archer 60']).map((step, i) => ({ title: pick(['loki', 'lanterns', step.split(' ')[0]!]).find(({ id }) => id === step.split(' ')[0]) ?? one(step, i), many: Number(step.split(' ')[1]) }));
/** Day of December it came out. */
export const daysOn = (on: PlaceId) => ([['bird-box', 13], ['the-hobbit-the-desolation-of-smaug', 13], ['prince-of-egypt', 18], ['the-lord-of-the-rings-the-fellowship-of-the-ring', 19], ['two-weeks', 20], ['congeniality', 22], ['soul', 25]] as const).filter(([id]) => on !== 'person' || roleOf(id)).map(([id, day], i) => ({ day, title: one(id, i) })).map((it, i, all) => ({ ...it, first: all[i - 1]?.day !== it.day }));
export const meetsOn = (on: PlaceId) => (on === 'movie' ? { who: 'Chris Evans', what: 'Animation', arts: ['avengers-endgame', 'lightyear'], titles: pick(['lightyear', 'zootopia', 'elio', 'ultraman-rising', 'wall-e', 'the-incredibles', 'inside-out-2']) } : { who: 'Sandra Bullock', what: 'Comedy', arts: ['practical-magic-2', 'wicker'], titles: pick(['congeniality', 'the-proposal', 'heat', 'two-weeks', 'lost-city', 'oceans-8', 'minions']) });
export const friendOn = (on: PlaceId) => { const face = pool.some(on === 'movie' ? 4 : on === 'studio' ? 2 : 1, 1)[0]!; return { face, titles: on === 'studio' ? pick(['game-of-thrones', 'white-lotus', 'the-gilded-age', 'succession', 'true-blood']) : pick(['wildwood', 'coco', 'practical-magic', 'silo', 'the-lego-movie', 'heartstopper', 'stardust', 'fallout']) }; };
export const voted = pick(['zootopia', 'encanto', 'stardust', 'silo', 'the-lego-movie']);

/** The rows there are today, for in between. */
const PLAIN: Record<PlaceId, [Says, string[]][]> = {
  discover: [['New to you', ['hexed', 'the-super-mario-galaxy-movie', 'the-devil-wears-prada-2', 'hoppers', 'jumanji-open-world', 'send-help', 'the-cat-in-the-hat', 'toy-story-5']], [['Because you liked', 'Stardust'], ['the-school-for-good-and-evil', 'practical-magic', 'the-mummy-returns', 'casper', 'wicker', 'lake-house', 'encanto', 'wonder-woman']], ['Shows to begin', ['heartstopper', 'silo', 'from-scratch', 'mayfair-witches', 'this-is-going-to-hurt', 'legacies', 'snowfall', 'killjoys']], ['For all of you', ['luca', 'turning-red', 'kubo-and-the-two-strings', 'the-lego-movie', 'strange-world', 'monsters-vs-aliens', 'puss-in-boots', 'brave']]],
  movie: [[['More like', 'Avengers: Age of Ultron'], ['wonder-woman', 'star-trek-into-darkness', 'ultraman-rising', 'code-8-part-ii', 'godzilla-x-kong-the-new-empire', 'aliens-vs-predator-requiem', 'gladiator']], [['More', 'Action'], ['the-mummy-returns', 'speed', 'bullet-train', 'demolition', 'heat', 'puss-in-boots', 'vixen-the-movie']]],
  show: [[['More like', 'Loki'], ['agatha-all-along', 'visionquest', 'silo', 'raised-by-wolves', 'black-mirror', 'the-man-in-the-high-castle', 'killjoys']], [['More', 'Fantasy'], ['mayfair-witches', 'legacies', 'lovecraft-country', 'the-passage', 'true-blood', 'hotd']]],
  person: [['Known for', ['speed', 'gravity', 'congeniality', 'blind-side', 'the-proposal', 'bird-box', 'practical-magic']], ['Newest', ['practical-magic-2', 'lost-city', 'bullet-train', 'bird-box', 'oceans-8', 'minions']]],
  studio: [['Newest', ['lanterns', 'a-knight-of-the-seven-kingdoms', 'last-of-us', 'hotd', 'the-gilded-age', 'white-lotus', 'euphoria']], [['More from', 'HBO'], ['westworld', 'true-detective', 'chernobyl', 'silicon', 'boardwalk', 'succession', 'wire']]],
  music: [], books: [],
};
export const plainOf = (on: PlaceId, turn: number): { title: Says; items: Item[] } => {
  if (on === 'music') return turn % 2 ? { title: 'Newly added', items: things(albums.slice(6, 15), 'album') } : { title: ['Because you play', 'Folklore'], items: things(albums.slice(8, 18), 'album') };
  if (on === 'books') return turn % 2 ? { title: 'New to you', items: things(books.slice(9, 18), 'book') } : { title: ['Because you liked', 'Circe'], items: things(books.slice(11), 'book') };
  const [title, ids] = PLAIN[on][turn % PLAIN[on].length]!;
  return { title, items: items(pick(ids)) };
};

/** What stands at the foot of a feature, whichever row draws it. */
export const footOf = (id: string, look: string, on: PlaceId): { title: Says; items: Item[]; people?: Person[]; votes?: boolean } => {
  if (id === 'ranked') { const list = listOn(on); return { title: list.name, items: items(list.titles, (_, i) => `Number ${i + 1}`), votes: true }; }
  if (id === 'maker') { const house = houseOn(on, look); return { title: ['Best of', house.name], items: items(house.titles, years), people: on === 'movie' ? castOn(on) : undefined }; }
  if (id === 'world') { const world = worldOn(on, look); return { title: ['The order of', world.name], items: [...items(world.titles, (title) => (title.kind === 'show' ? 'Show' : years(title))), ...things(world.books, 'book', () => 'Book')], people: world === middle ? undefined : castOn('movie') }; }
  if (id === 'decade') return { title: ['Begin with', look === 'genre' ? 'Animation' : timeOn(on).name], items: items(look === 'genre' ? genreOn.titles : timeOn(on).titles, years) };
  if (id === 'friend') { const { face, titles } = friendOn(on); return { title: ['Five stars from', face.name], items: items(titles) }; }
  if (id === 'artist') { const { name, albums } = artistOn(look); return { title: ['Albums by', name], items: things(albums, 'album', madeIn) }; }
  if (id === 'author') { const { name, books } = authorOn(look); return { title: ['Books by', name], items: things(books, 'book', madeIn) }; }
  const { name, titles } = someoneOn(on, look);
  return { title: ['Movies with', name], items: items(titles, years) };
};
/** Every kind of row that has what it needs for this one. by hand: how many titles each needs before it looks like what it is */
export const rowsOf = (id: string, look: string, on: PlaceId): Design[] => {
  const { items, people, votes } = footOf(id, look, on), many = items.length, films = items.every(({ kind }) => kind === 'film'), wide = items.filter(({ wide }) => wide).length;
  const has: Partial<Record<Design, boolean>> = {
    cards: true, numbers: many > 2, tucked: many > 2, records: items.every(({ kind }) => kind === 'album'), wide: wide > 3, lines: many > 4, people: !!people?.length, pairs: films && many > 5, votes: votes && many > 4, large: wide > 3 && wide === many, left: many > 3 && items.every(({ show }) => show), two: films && many > 9, first: many > 4 && (wide > 0 || !films),
  };
  return (Object.keys(has) as Design[]).filter((one) => has[one]).sort((a, b) => Number(unapproved.includes(a)) - Number(unapproved.includes(b)));
};

/** Those in front of a wall of posters, which stays dark. */
const walled = ['someone wall', 'maker network', 'maker studio', 'decade decade', 'artist wall'];
/** What a page picks from by itself: only what is approved, and over one bright picture nothing that needs a calm ground or is as large as that picture. */
export const suits = (id: string, look: string, on: PlaceId) => rowsOf(id, look, on).filter((one) => !unapproved.includes(one) && (walled.includes(`${id} ${look}`) || !['lines', 'first', 'large'].includes(one)));

/** How many of those a page has. */
export const plainsOf = (on: PlaceId) => PLAIN[on].length || 2;

export const topOn = (on: PlaceId): Featured => {
  if (on === 'person') return { id: 'person', name: bullock.name, face: bullock.face, wall: bullock.titles.map(tallOf), facts: [pool.person.born, pool.person.from], story: bullock.story };
  if (on === 'studio') return { id: 'studio', name: hbo.name, wall: hbo.titles.map(tallOf), facts: ['Network', `Since ${pool.houses[0]!.since}`], story: hbo.story };
  const made = on === 'music' ? albums.find(({ name }) => name === 'Folklore') ?? albums[0]! : on === 'books' ? books.find(({ name }) => name === 'Circe') ?? books[0]! : undefined;
  if (made) return { id: made.name, name: made.name, path: made.by, cover: { art: made.art, as: on === 'music' ? 'record' : 'book' }, facts: [on === 'music' ? 'Album' : 'Book', String(made.year ?? '')] };
  return featured(one(on === 'movie' ? 'avengers-age-of-ultron' : on === 'show' ? 'loki' : 'forgotten-island'));
};

// Two people and what they love, all made up: Morgan is you, Mira is a friend. The titles are whatever library the build was handed. No looks in here.
import media from 'virtual:media';
import type { Face } from '../../coastal';
import type { Yours } from '../card/yours.svelte';
import type { Title as Drawn } from '../for-you/media';
import { friends } from '../friends/who';
import { people } from '../hub/people';
import { goingOf, unseen } from '../progress/titles';
import * as pool from '../row-styles/pool';
import type { Title } from '../search/brain/library';

export type Kind = 'all' | 'screen' | 'music' | 'book' | 'game';
export const kinds: { value: Kind; label: string }[] = [{ value: 'all', label: 'Everything' }, { value: 'screen', label: 'Movies and shows' }, { value: 'music', label: 'Music' }, { value: 'book', label: 'Books' }, { value: 'game', label: 'Games' }];
/** One thing, whatever it is. `title` is there for what can be watched. */
export type Thing = { id: string; kind: Exclude<Kind, 'all'>; name: string; line: string; art: string; wide?: string; title?: Title; /** Hours to go. */ left?: number };

const stand = (kind: Thing['kind'], name: string, by: string, at: number): Thing => { const title = pool.wides(at, 1)[0]!; return { id: `${kind} ${at}`, kind, name, line: by, art: pool.tallOf(title), wide: pool.wideOf(title) }; };
export const books: Thing[] = media?.books.map(({ id, name, by, art }) => ({ id: `book ${id}`, kind: 'book', name, line: by, art })) ?? ['Low Tide', 'The Bell Keeper', 'Salt', 'Winter Harbour'].map((name, i) => stand('book', name, 'June Alder', i));
export const albums: Thing[] = media?.albums.map(({ id, name, by, art }) => ({ id: `music ${id}`, kind: 'music', name, line: by, art })) ?? pool.albums.map(({ name, by }, i) => stand('music', name, by, i + 4));
export const games: Thing[] = media?.games.map(({ id, name, left, tall, wide }) => ({ id: `game ${id}`, kind: 'game', name, line: 'Game', left, art: tall, wide: wide ?? tall })) ?? ['Undertow', 'Night Shift', 'Paper Boats'].map((name, i) => stand('game', name, 'Game', i + 7));
export const artists: Face[] = media?.artists ?? pool.faces;

export const thing = (title: Title, line = pool.factsOf(title)): Thing => ({ id: title.id, kind: 'screen', name: title.name, line, art: pool.tallOf(title), wide: pool.wideOf(title), title });
const all = [...books, ...albums, ...games];
/** By id. What the library doesn't have is left out, or stood in for when it has none of them. */
export const things = (...ids: string[]): Thing[] => {
  const found = ids.flatMap((id) => { const title = pool.screen.find((one) => one.id === id); return title ? thing(title) : all.find((one) => one.id === id) ?? []; });
  return found.length > 3 ? found : [...pool.wides(ids[0]!.length, 6).map((title) => thing(title)), ...books.slice(0, 2), ...albums.slice(0, 2)];
};

/** What someone lets their friends see. */
export const sections = ['progress', 'activity', 'ratings', 'favourites', 'lists', 'together', 'insights'] as const;
export type Part = (typeof sections)[number];
export type Shares = 'all' | 'some' | 'none';
/** by hand: what somebody careful might leave on */
const careful: Part[] = ['favourites', 'lists', 'together'];
export const shows = (part: Part, shares: Shares) => shares === 'all' || (shares === 'some' && careful.includes(part));

export type Person = {
  id: 'you' | 'mira'; name: string; face: Face; story: string; facts: string[]; /** Chosen by them, for the top of their page. */ behind: Title;
  now: { title: Title; line: string; left: string }; watching: Drawn[]; ten: Thing[]; loves: Thing[]; again: Title[]; stars: Record<number, Title[]>;
  lately: { days: number; did: { what: Thing; line: string }[] }[]; lists: { name: string; of: Thing[] }[]; reading: Thing[]; played: Thing[]; playing: Thing[]; actors: Face[]; waits: { title: Title; days: number }[];
  worlds: string[]; kept: { many: number; name: string; line: string; with?: number }[];
};

const known = (id: string, facts: Yours, at?: string) => { const title = pool.one(id, id.length); const own = `mira:${title.id}`; unseen[own] = { type: title.kind === 'show' ? 'series' : 'film', year: title.year ?? 2025, at, name: title.name, art: title.id, facts }; return { id: own, name: title.name, wide: pool.wideOf(title), tall: pool.tallOf(title) } as Drawn; };
const starred = (from: number): Record<number, Title[]> => ({ 5: pool.pick(from ? ['coco', 'silo', 'stardust', 'heartstopper', 'the-gilded-age', 'inside-out-2', 'practical-magic'] : ['the-lord-of-the-rings-the-fellowship-of-the-ring', 'heartstopper', 'wall-e', 'chernobyl', 'practical-magic', 'agatha-all-along', 'ratatouille']), ...Object.fromEntries([1, 2, 3, 4].map((many) => [many, pool.screen.slice(from + many * 9, from + many * 9 + 2 + many * 2)])) });
const day = (days: number, ...lots: { what: Thing; line: string }[][]) => ({ days, did: lots.flat() });
const one = (line: string, id: string) => { const title = pool.one(id, id.length); return [{ what: thing(title), line }]; };
const extra = (line: string, list: Thing[], at: number) => [{ what: list[at % list.length]!, line }];

const mira = friends[0]!, morgan = people[0]!;
export const persons: Record<Person['id'], Person> = {
  you: {
    id: 'you', name: morgan.name, face: { name: morgan.name, art: morgan.face, status: { label: 'Online', tone: 'success' } }, story: 'Fantasy on weekdays, anything animated on Sundays.', facts: ['Here since 2021', '9 friends'],
    behind: pool.one('wildwood', 5), now: { title: pool.one('lanterns', 2), line: 'Season 1, episode 4', left: '24 min left' },
    watching: pool.inProgress((title) => goingOf(title).type) as Drawn[],
    ten: things('zootopia', 'practical-magic', 'the-lord-of-the-rings-the-fellowship-of-the-ring', 'book circe', 'agatha-all-along', 'wall-e', 'music folklore', 'heartstopper', 'the-mummy-returns', 'stardust').slice(0, 10),
    loves: things('practical-magic', 'music folklore', 'agatha-all-along', 'book circe', 'the-lord-of-the-rings-the-fellowship-of-the-ring', 'game game-a-short-hike', 'heartstopper', 'music hit-me', 'wall-e', 'book hobbit', 'zootopia', 'stardust', 'game game-dishonored', 'encanto', 'the-mummy-returns', 'mayfair-witches'),
    again: pool.pick(['avengers-endgame', 'loki', 'zootopia', 'practical-magic-2']), stars: starred(0),
    lately: [day(0, one('Watched', 'zootopia'), extra('On repeat', albums, 5)), day(1, one('5 stars', 'agatha-all-along'), one('Watched', 'the-simpsons')), day(3, extra('Finished', books, 0), one('4 stars', 'puss-in-boots')), day(6, one('Watched', 'gladiator'), extra('Started', games, 0)), day(9, one('Saved for later', 'wicker'))],
    lists: [{ name: 'For rainy days', of: things('practical-magic', 'heartstopper', 'stardust', 'ratatouille') }, { name: 'Witches, all of them', of: things('agatha-all-along', 'mayfair-witches', 'practical-magic', 'book wicked') }, { name: 'Show this to Joss', of: things('gladiator', 'the-mummy-returns', 'silo', 'fallout') }, { name: 'Crying is fine', of: things('coco', 'up', 'soul', 'wall-e') }],
    reading: books.slice(1, 9), played: albums.slice(0, 9), playing: games.slice(0, 8), actors: [], waits: [], worlds: [],
    kept: [{ many: 9, name: 'Nights in a row', line: 'In November' }, { many: 14, name: 'Movie Sundays', line: 'With Mira and Joss', with: 0 }, { many: 6, name: 'Parties together', line: 'Since the summer', with: 3 }],
  },
  mira: {
    id: 'mira', name: mira.name, face: { name: mira.name, art: mira.art, status: { label: 'Online', tone: 'success' } }, story: 'Will watch anything with a castle in it.', facts: ['88% alike', 'Friends since 2022'],
    behind: pool.one('eternally-yours', 3), now: { title: pool.one('visionquest', 4), line: 'Season 1, episode 2', left: '31 min left' },
    watching: [
      known('visionquest', { left: 31 }, 'Season 1, episode 2'), known('the-gilded-age', { left: 12 }, 'Season 3, episode 6'), known('stardust', { left: 64 }), known('a-knight-of-the-seven-kingdoms', { left: 40 }, 'Season 1, episode 5'), known('black-mirror', { left: 22 }, 'Season 7, episode 3'),
      known('mayfair-witches', { queued: true }, 'Season 2, episode 1'), known('archer', { queued: true }, 'Season 5, episode 8'), known('legacies', { left: 18, paused: true }, 'Season 2, episode 4'), known('elio', { left: 51, paused: true }),
      known('wildwood', { saved: true }), known('wicker', { saved: true }), known('forgotten-island', { saved: true }),
      known('coco', { watched: true, rating: 5 }), known('silo', { watched: true, rating: 4.5 }), known('heartstopper', { watched: true, rating: 5 }), known('encanto', { watched: true }), known('love-death-robots', { hidden: true, left: 9 }, 'Season 1, episode 3'), known('resident-evil', { hidden: true, left: 30 }, 'Season 1, episode 2'),
    ],
    ten: things('eternally-yours', 'stardust', 'the-gilded-age', 'coco', 'book night-circus', 'silo', 'music kid-krow', 'the-school-for-good-and-evil', 'heartstopper', 'inside-out-2').slice(0, 10),
    loves: things('stardust', 'book night-circus', 'the-gilded-age', 'music kid-krow', 'coco', 'silo', 'game game-gone-home', 'the-school-for-good-and-evil', 'heartstopper', 'music superache', 'inside-out-2', 'book howl', 'a-knight-of-the-seven-kingdoms', 'encanto', 'puss-in-boots'),
    again: pool.pick(['forgotten-island', 'the-avengers', 'eternally-yours', 'wildwood']), stars: starred(12),
    lately: [day(0, one('Watched', 'the-gilded-age')), day(1, one('5 stars', 'stardust'), extra('On repeat', albums, 12), one('Watched', 'black-mirror')), day(4, one('Watched', 'coco'), extra('Finished', books, 16)), day(7, one('Dropped', 'resident-evil'), one('4 stars', 'silo'))],
    lists: [{ name: 'Castles', of: things('stardust', 'a-knight-of-the-seven-kingdoms', 'the-school-for-good-and-evil', 'book howl') }, { name: 'Good dresses', of: things('the-gilded-age', 'the-devil-wears-prada-2', 'encanto', 'mayfair-witches') }, { name: 'Under two hours', of: things('casper', 'elio', 'puss-in-boots', 'luca') }],
    reading: books.slice(11, 19), played: albums.slice(9, 18), playing: games.slice(5, 11), actors: [], waits: [], worlds: [],
    kept: [{ many: 21, name: 'Nights in a row', line: 'In August' }, { many: 14, name: 'Movie Sundays', line: 'With you and Joss', with: 0 }, { many: 8, name: 'Books in a summer', line: 'This year' }],
  },
};
persons.you.actors = (pool.castOf('avengers-age-of-ultron') as Face[]).filter(({ art }) => art).slice(0, 7);
persons.mira.actors = (pool.castOf('lanterns') as Face[]).filter(({ art }) => art).slice(0, 7);
persons.you.waits = pool.pick(['visionquest', 'practical-magic-2', 'avengers-doomsday', 'wildwood']).map((title, i) => ({ title, days: [2, 9, 16, 40][i]! }));
persons.mira.waits = pool.pick(['wildwood', 'practical-magic-2', 'avatar-seven-havens', 'jumanji-open-world']).map((title, i) => ({ title, days: [1, 5, 24, 40][i]! }));
persons.you.worlds = [0, 3, 1].map((at) => pool.worlds[at % pool.worlds.length]!.name);
persons.mira.worlds = [2, 0].map((at) => pool.worlds[at % pool.worlds.length]!.name);

/** What the two have between them. */
export const both = {
  /** They love it, you haven't seen it. */
  fresh: things('music kid-krow', 'silo', 'the-school-for-good-and-evil', 'book night-circus', 'a-knight-of-the-seven-kingdoms', 'the-gilded-age', 'music superache', 'puss-in-boots', 'black-mirror'),
  loved: things('stardust', 'heartstopper', 'coco', 'encanto', 'practical-magic', 'inside-out-2', 'book circe', 'casper', 'music folklore', 'game game-a-short-hike'),
  apart: pool.pick(['gladiator', 'love-death-robots', 'the-lord-of-the-rings-the-fellowship-of-the-ring', 'the-simpsons', 'resident-evil']).map((title, i) => ({ title, line: `You ${[5, 4, 5, 4, 3][i]}, Mira ${[2, 1, 3, 2, 1][i]}` })),
  /** Shows you both are in the middle of. */
  same: pool.pick(['lanterns', 'visionquest', 'loki', 'the-lord-of-the-rings-the-rings-of-power']).map((title, i) => ({ title, line: ['Same episode', 'Mira is 2 ahead', 'You are 1 ahead', 'Same episode'][i]! })),
};
export const around = friends.map(({ name, art, how, match }) => ({ name, art, match, here: how !== 'offline' }));

/** The parts the grid can show, for whoever's page it is. */
export type Of = 'favourites' | 'rated' | 'finished' | 'lately' | 'lists';
export const opens: { value: Of; label: string; part: Part }[] = [{ value: 'favourites', label: 'Favourites', part: 'favourites' }, { value: 'rated', label: 'Rated', part: 'ratings' }, { value: 'finished', label: 'Finished', part: 'progress' }, { value: 'lately', label: 'Lately', part: 'activity' }, { value: 'lists', label: 'In lists', part: 'lists' }];
const once = (list: Thing[]) => list.filter((one, at) => list.findIndex(({ id }) => id === one.id) === at);
export const inside = (who: Person, of: Of): Thing[] => {
  if (of === 'favourites') return once([...who.loves, ...who.ten]);
  if (of === 'rated') return once([5, 4, 3, 2, 1].flatMap((many) => who.stars[many]!.map((title) => thing(title, `${many} ${many === 1 ? 'star' : 'stars'}`))));
  if (of === 'finished') return once(pool.screen.slice(who.id === 'you' ? 20 : 45, who.id === 'you' ? 62 : 80).map((title) => thing(title)));
  if (of === 'lately') return once(who.lately.flatMap(({ did }) => did.map(({ what, line }) => ({ ...what, line }))));
  return once(who.lists.flatMap(({ of }) => of));
};

// The nine ways to split the library, with Types as the one that was picked. Each says what stands in the menu and what is behind it, so the pages, the menus, the search and the test all follow from here.
import type { IconName } from '../../coastal';
import { here, kinds, titles, type Kind, type Title } from './titles';

export type Place = {
  id: string; name: string; icon: IconName;
  /** What is in it, in a few words, where its name does not say it. */
  line?: string;
  has: (one: Title) => boolean;
  /** Smaller parts of it. In the menu with `opens`, else only a choice on its page. */
  parts?: Place[];
  opens?: boolean;
  /** What is not in the library, or not only. */
  out?: boolean;
  /** One of the pages a place has today, and no part of what is in it. */
  page?: boolean;
};
export type Split = { id: string; name: string; idea: string; good: string; bad: string; places: Place[]; /** The one that was picked. */ picked?: boolean; /** Every place has its own Discover and Later, as today. */ own?: boolean };

/** A book you can also listen to counts as both. */
const is = (one: Title, kind: Kind) => one.kind === kind || (kind === 'audiobook' && !!one.both);
const of = (kind: Kind): Place => ({ id: kind, name: kinds[kind].name, icon: kinds[kind].icon, has: (one) => is(one, kind) });
const all = Object.keys(kinds) as Kind[];
const types = all.map(of);
/** The kinds as parts of something larger. Only those that have something in it. */
const parted = (has: Place['has'], of: Place[] = types): Place[] => of.map((part) => ({ ...part, has: (one: Title) => has(one) && part.has(one) })).filter((part) => here.some(part.has));
const any = (...wanted: Kind[]): Place['has'] => (one) => wanted.some((kind) => is(one, kind));

/** In every one of them, and not part of the split. */
export const always: Place[] = [
  { id: 'discover', name: 'Discover', icon: 'discover', has: (one) => !!one.away, out: true },
  { id: 'later', name: 'Later', icon: 'bookmark', has: (one) => !!one.kept },
  { id: 'upcoming', name: 'Upcoming', icon: 'calendar', has: (one) => !!one.soon, out: true },
];
const world = (id: string, name: string, icon: IconName, ...inside: Kind[]): Place => {
  const has = any(...inside);
  return { id, name, icon, has, parts: inside.map(of), opens: true };
};
const worlds = [world('watch', 'Watch', 'play', 'film', 'series'), world('listen', 'Listen', 'headphones', 'music', 'audiobook'), world('read', 'Read', 'book', 'book', 'comic'), world('play', 'Play', 'gamepad', 'game')];
/** Its own Library, Discover, Later and Upcoming. The last only where there is something in it. */
const paged = (place: Place): Place => ({ ...place, opens: true, parts: [
  { id: `${place.id}-library`, name: 'Library', icon: 'library', has: place.has },
  ...always.map((one): Place => ({ ...one, id: `${place.id}-${one.id}`, has: (it) => place.has(it) && one.has(it), page: true })).filter(({ id, has }) => !id.endsWith('upcoming') || titles.some(has)),
] });
/** As in v0.1: every one has a For You of its own too. */
const today = worlds.map(paged).map((place): Place => ({ ...place, parts: [{ id: `${place.id}-home`, name: 'For You', icon: 'home', has: place.has, page: true }, ...place.parts!] }));
/** The types with a step inside, for the menu that has steps. */
export const stepped = types.map(paged);

const audio = any('music', 'audiobook');
/** One title is one thing, however many ways there are to take it in. */
const books: Place = {
  id: 'books', name: 'Books', icon: 'book', line: 'To read and to listen to', has: any('book', 'audiobook'),
  parts: [{ id: 'to-read', name: 'Read', icon: 'book', has: (one) => one.kind === 'book' }, { id: 'to-hear', name: 'Listen', icon: 'headphones', has: (one) => is(one, 'audiobook') }],
};
const states: Place[] = ([
  { id: 'on', name: 'Halfway', icon: 'clock', has: (one) => !!one.done && one.done < 1 },
  { id: 'new', name: 'Not started', icon: 'sparkle', has: (one) => !one.done },
  { id: 'over', name: 'Finished', icon: 'check', has: (one) => one.done === 1 },
] satisfies Place[]).map((place) => ({ ...place, parts: parted(place.has) }));
const SHORT = 60, EVENING = 180;
const times: Place[] = ([
  { id: 'short', name: 'Under an hour', icon: 'clock', has: (one) => one.long! < SHORT },
  { id: 'evening', name: 'An evening', icon: 'moon', has: (one) => one.long! >= SHORT && one.long! < EVENING },
  { id: 'weeks', name: 'For weeks', icon: 'calendar', has: (one) => one.long! >= EVENING },
  { id: 'hands', name: 'Hands free', icon: 'headphones', has: audio },
  { id: 'friends', name: 'With friends', icon: 'friends', has: (one) => one.kind === 'film' || one.kind === 'series' || !!one.together },
] satisfies Place[]).map((place) => ({ ...place, parts: parted(place.has) }));
const universe: Place = { id: 'saltglass', name: 'Saltglass', icon: 'orbit', line: 'Universe', has: (one) => one.universe === 'Saltglass' };
const inUniverse: Place = { ...universe, parts: parted(universe.has) };
const stories: Place[] = [
  inUniverse,
  { id: 'night-ferries', name: 'Night Ferry', icon: 'collection', line: 'Collection', has: (one) => one.collection === 'Night Ferry' },
  { id: 'makers', name: 'Artists and authors', icon: 'user', has: (one) => !!one.by, parts: ['Ada Finch', 'Harbour Choir', 'Ines Marlow', 'June Alder', 'Tom Arden'].map((by) => ({ id: by, name: by, icon: 'user', has: (one: Title) => one.by === by })) },
  { id: 'alone', name: 'On its own', icon: 'layers', has: (one) => !one.by && !one.universe && !one.collection, parts: parted((one) => !one.by && !one.universe && !one.collection) },
];
/** What someone can put in their own menu, from every other way. */
export const pool: Place[] = [...types.filter(({ id }) => id !== 'book'), books, worlds[1]!, states[0]!, times[0]!, inUniverse].map((place) => ({ ...place, opens: false }));
export const picked = ['film', 'series', 'audiobook', 'on', 'saltglass'];
/** Whatever they left out still has a place. */
export const yours = (ids: string[]): Place[] => {
  const mine = pool.filter(({ id }) => ids.includes(id)), rest = (one: Title) => !mine.some((place) => place.has(one));
  return [...mine, ...(here.some(rest) ? [{ id: 'rest', name: 'Everything else', icon: 'library' as const, has: rest, parts: parted(rest) }] : [])];
};

export const splits: Split[] = [
  { id: 'types', name: 'Types', idea: 'By what it is.', places: types, picked: true,
    good: 'You know the word before you open the menu.', bad: 'Seven lines, and the same book in two of them. Each new kind makes it longer.' },
  { id: 'today', name: 'Today', idea: 'By what you do.', places: today, own: true,
    good: 'Four words, and they fit whatever comes next.', bad: 'Audiobooks end up between the albums. A book you have twice is in Listen and in Read.' },
  { id: 'grouped', name: 'Grouped', idea: 'What you do, with the types inside.', places: worlds,
    good: 'Closest to today, and audiobooks get their own line.', bad: 'A group for two things, and Play for only one. A book you have twice is still in two places.' },
  { id: 'merged', name: 'Merged', idea: 'By what it is, each book once.', places: [of('film'), of('series'), of('music'), books, of('comic'), of('game')],
    good: 'One line per thing you own, and one page per book. Read and Listen are buttons there.', bad: 'Someone who only listens has to know that audiobooks are under Books.' },
  { id: 'one', name: 'One library', idea: 'You choose on the page.', places: [{ id: 'library', name: 'Library', icon: 'library', line: 'Everything you have', has: () => true, parts: types }],
    good: 'The shortest menu, and it never grows.', bad: 'The menu says nothing about where things live.' },
  { id: 'progress', name: 'Progress', idea: 'By how far you are.', places: states,
    good: 'Good for picking something up again.', bad: 'Things move by themselves. To find a movie you have to remember if you finished it.' },
  { id: 'time', name: 'Time', idea: 'By the time you have.', places: times,
    good: 'Good when you don’t know what you want.', bad: 'Useless when you do. Most things are in two places.' },
  { id: 'stories', name: 'Stories', idea: 'By what it belongs to.', places: stories,
    good: 'The show, the score, the comic and the game stand together.', bad: 'Most things belong to nothing, and those end up in a heap.' },
  { id: 'yours', name: 'Yours', idea: 'Everyone picks their own.', places: yours(picked),
    good: 'Only what you use, in your words.', bad: 'Nobody can say where something is on someone else’s Coast. It needs a good start.' },
];

/** What is hard to place, and which title stands for it. */
export const cases = [
  { id: 'long-mooring', name: 'An audiobook' }, { id: 'salt-and-lanterns', name: 'A book you have twice' }, { id: 'slow-harbour', name: 'An album' }, { id: 'choir-live', name: 'A filmed concert' },
  { id: 'below-the-trees', name: 'A comic' }, { id: 'signal-lost', name: 'A game' }, { id: 'keepers-log', name: 'A comic in a universe' }, { id: 'night-ferry-returns', name: 'A movie in a collection' },
];
export type Way = { place: Place; part?: Place };
/** Every way to it from the menu. */
export const waysTo = (one: Title, places: Place[]): Way[] => places.filter((place) => place.has(one)).flatMap((place): Way[] => {
  const parts = place.opens ? (place.parts ?? []).filter((part) => !part.page && part.has(one)) : [];
  return parts.length ? parts.map((part) => ({ place, part })) : [{ place }];
});
export const said = ({ place, part }: Way) => (part && !part.id.endsWith('-library') ? `${part.name} in ${place.name}` : place.name);
export const inside = ({ has, out }: Place) => (out ? titles : here).filter(has);

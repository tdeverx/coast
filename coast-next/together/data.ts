// Everyone, all made up: Morgan is you, the rest are friends. What they love is picked by its place in whatever library the build was handed, so no title is named in here. No looks in here.
import type { Face, Featured } from '../../coastal';
import { albums, backOf, books, games, runs, workAlbum, workBook, workGame, workRun, type Work } from '../core/media';
import { friends } from '../friends/who';
import { people } from '../hub/people';
import * as pool from '../row-styles/pool';
import type { Title } from '../search/brain/library';

/** One thing someone did something with: what can be watched, or a book, a comic, an album or a game. */
export type Thing = { id: string; title?: Title; work?: Work; line: string };
/** What someone did, and what they said about it. */
export type Did = Thing & { who: string[]; days: number; stars?: number; says?: string; /** What they did, for a sentence that starts with their name. */ did: string };

const TONES = { open: { label: 'Open', tone: 'info' }, online: { label: 'Online', tone: 'success' }, away: { label: 'Away', tone: 'warning' }, busy: { label: 'Busy', tone: 'danger' }, offline: undefined } as const;
export const YOU = people[0]!.name;
export const names = friends.map(({ name }) => name);
export const faceOf = (name: string, how = false): Face => { if (name === YOU) return { name, art: people[0]!.face, status: how ? TONES.online : undefined }; const one = friends.find((one) => one.name === name); return { name, art: one?.art, status: how && one ? TONES[one.how] : undefined }; };
export const facesOf = (all: string[], how = false) => all.map((name) => faceOf(name, how));
export const and = (all: string[]) => (all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0]!);

const once = <One extends { id: string }>(list: One[]) => list.filter((one, at) => list.findIndex(({ id }) => id === one.id) === at);
const at = <One>(list: One[], from: number, many: number) => Array.from({ length: Math.min(many, list.length) }, (_, i) => list[(from + i) % list.length]!);
export const seen = (title: Title, line = pool.factsOf(title)): Thing => ({ id: title.id, title, line });
export const held = (work: Work, line = work.line): Thing => ({ id: `${work.kind} ${work.id}`, work, line });
export const nameOf = ({ title, work }: Thing) => title?.name ?? work!.name;
export const artOf = ({ title, work }: Thing) => (title ? pool.wideOf(title) : work!.wide ?? work!.art);
const lying = pool.screen.filter(({ wide }) => wide), has = (kind: string) => lying.filter((one) => one.kind === kind);
const movies = has('movie'), shows = has('show');

type Taste = { story: string; since: number; genres: [string, string] };
/** by hand: a word about each of them, and what they mostly watch */
const tastes: Record<string, Taste> = {
  [YOU]: { story: 'Fantasy on weekdays, anything animated on Sundays.', since: 2021, genres: ['Fantasy', 'Animation'] }, Mira: { story: 'Will watch anything with a castle in it.', since: 2022, genres: ['Romance', 'Fantasy'] }, Joss: { story: 'Loud, fast, and preferably with a car.', since: 2021, genres: ['Action', 'Thriller'] },
  Devi: { story: 'One more episode is a lifestyle.', since: 2023, genres: ['Drama', 'Mystery'] }, Ana: { story: 'Cries at the trailers.', since: 2022, genres: ['Family', 'Animation'] }, Oskar: { story: 'Only the ones with robots.', since: 2024, genres: ['Science Fiction', 'Action'] }, Theo: { story: 'Comedies, and then the same comedies again.', since: 2023, genres: ['Comedy', 'Animation'] },
  Wren: { story: 'Under a blanket, with the lights on.', since: 2024, genres: ['Horror', 'Mystery'] }, Noor: { story: 'Anything, as long as it is long.', since: 2022, genres: ['Drama', 'Adventure'] }, Elio: { story: 'New here. Be kind.', since: 2026, genres: ['Adventure', 'Comedy'] }, Saskia: { story: 'Crime by night, cartoons by morning.', since: 2025, genres: ['Crime', 'Family'] },
};

export type Someone = {
  name: string; you: boolean; face: Face; story: string; since: number; match: number; genres: [string, string]; behind: Title;
  now?: { thing: Thing; left: number; at: string; open: boolean };
  movies: Thing[]; shows: Thing[]; albums: Thing[]; books: Thing[]; comics: Thing[]; games: Thing[];
  again: Title[]; waits: { title: Title; days: number }[]; lists: { name: string; line: string; of: Thing[] }[];
};
const LISTS = [['For rainy days', 'Show this to everyone'], ['Under two hours', 'With the lights off'], ['Better the second time', 'For Sundays'], ['Crying is fine', 'Not before bed']];
function made(name: string): Someone {
  const you = name === YOU, i = you ? 0 : names.indexOf(name) + 1, taste = tastes[name]!, friend = friends.find((one) => one.name === name);
  // Theirs by genre first, then others, so two people never have the very same.
  const own = (all: Title[], many: number) => once([...at(all.filter(({ genres }) => genres.includes(taste.genres[0])), i * 3, 5), ...at(all.filter(({ genres }) => genres.includes(taste.genres[1])), i * 2, 4), ...at(all, i * 11 + 4, many)]).slice(0, many);
  // What stands large behind someone, and what they are on now, has a picture of its own without words on it, so a name reads on it.
  const all = [...movies, ...shows], still = all.filter(({ large }) => large), plain = still.length > names.length ? still : all, behind = plain[i % plain.length]!, on = plain[(i + 6) % plain.length]!;
  const best = (kind: Title[]) => once([...(kind.includes(behind) ? [behind] : []), ...own(kind, 11).filter(({ id }) => id !== on.id)]).slice(0, 10), film = best(movies), show = best(shows), here = !you && friend?.doing;
  return {
    name, you, face: faceOf(name, true), story: taste.story, since: taste.since, match: friend?.match ?? 100, genres: taste.genres, behind,
    now: here || ['Theo', 'Wren'].includes(name) ? { thing: seen(on), left: 18 + i * 9, at: on.kind === 'show' ? `Episode ${2 + (i % 6)}` : 'Movie', open: i % 3 === 1 } : undefined,
    movies: film.map((one) => seen(one)), shows: show.map((one) => seen(one)),
    albums: at(albums, i * 4 + 2, 8).map((one) => held(workAlbum(one))), books: at(books, i * 5 + 1, 9).map((one) => held(workBook(one))), comics: at(runs, i, 4).map((one) => held(workRun(one))), games: at(games, i * 2, 8).map((one) => held(workGame(one, `${6 + ((i * 7 + one.year) % 60)} hours`))),
    again: [film[2]!, show[3]!, film[4]!, show[0]!].filter(Boolean), waits: at(lying, i * 13 + 7, 4).map((title, n) => ({ title, days: [2, 9, 17, 40][n]! + (i % 3) })),
    lists: LISTS[i % LISTS.length]!.map((list, n) => { const of = [...film.slice(n * 2 + 1, n * 2 + 4)].map((one) => seen(one)); return { name: list, line: `${9 + i + n * 5} titles`, of }; }),
  };
}
const all = Object.fromEntries([YOU, ...names].map((name) => [name, made(name)]));
export const someone = (name?: string) => all[name ?? YOU] ?? all[YOU]!;
export const watching = names.map(someone).filter(({ now }) => now);

/** by hand: fits whatever title it lands on */
const SAID = ['I had to sit down. I was already sitting.', 'Nobody warned me about the last ten minutes.', 'Fourth time. It still wins.', 'Everyone in it needs a nap.', 'I will not be talking about it. You know what about.', 'Snacks were the best decision I made today.', 'It was fine! Fine!', 'Come for the start, stay for the grandmother.', 'We paused it to clap.', 'I am moving in with these people.'];
/** Everything someone did in the last days, the newest first. */
const lately = (name: string): Did[] => {
  const one = someone(name), i = name === YOU ? 0 : names.indexOf(name) + 1, who = [name];
  const say = (n: number) => SAID[(i * 3 + n) % SAID.length]!;
  const list: Omit<Did, 'who'>[] = [
    { ...one.shows[1]!, days: i % 2, did: 'finished an episode' }, { ...one.movies[1]!, days: i % 3, did: 'gave it 5 stars', stars: 5, says: say(0) }, { ...one.albums[0]!, days: 1 + (i % 2), did: 'has it on repeat' },
    { ...one.shows[2]!, days: 2 + (i % 2), did: 'is all caught up', says: i % 2 ? say(1) : undefined }, { ...one.books[1]!, days: 3, did: 'finished it' }, { ...one.movies[3]!, days: 3 + (i % 2), did: 'gave it 4 stars', stars: 4 }, { ...one.games[0]!, days: 4 + (i % 2), did: 'started it' }, { ...one.movies[4]!, days: 5, did: 'watched it again', says: say(2) }, { ...one.movies[5]!, days: 6, did: 'saved it for later' },
  ];
  return list.map((did) => ({ ...did, who, line: said(did) }));
};
const large = (text: string) => text[0]!.toUpperCase() + text.slice(1);
const said = ({ says, did, stars }: Pick<Did, 'says' | 'did' | 'stars'>) => (says ? `“${says}”` : stars ? `${stars} stars` : large(did));
export const did: Record<string, Did[]> = Object.fromEntries([YOU, ...names].map((name) => [name, lately(name).sort((a, b) => a.days - b.days)]));
/** What all friends did. Whoever did something with the same one stands on one card. */
export const feed = once(names.slice(0, 7).flatMap((name) => did[name]!)).sort((a, b) => a.days - b.days);
export const words = feed.filter(({ says }) => says);
/** With their name before it, where it isn't clear whose it is. */
export const told = (one: Did) => `${and(one.who)}: ${one.says ? `“${one.says}”` : one.stars ? `${one.stars} stars` : one.did}`;

/** What more than one friend loves. */
export const loved = at(movies, 5, 3).concat(at(shows, 5, 3), at(movies, 21, 2)).map((title, i) => ({ thing: seen(title), who: at(names, i * 2, 4 - Math.floor(i / 2.5)) }));
/** Where someone and you are in the same show, or in the same book. */
export const same = at(shows, 1, 6).map((title, i) => ({ thing: seen(title, ['Same episode', '1 episode ahead of you', '2 behind you', 'Same episode', 'Just started', '3 ahead of you'][i]!), who: names[i]! }));
export const wanted = at(movies, 11, 7).map((title, i) => ({ thing: seen(title), who: at(names, i, 4 - (i % 3)) }));
const now = new Date(), day = (days: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
export const dateOf = (days: number) => day(days).getDate();
export const near = (days: number) => (days === 0 ? 'Today' : days === -1 ? 'Yesterday' : days === 1 ? 'Tomorrow' : day(days).toLocaleDateString('en-GB', Math.abs(days) < 7 ? { weekday: 'long' } : { month: 'long' }));
/** The same, after other words. */
export const nearly = (days: number) => near(days).replace(/^(Today|Yesterday|Tomorrow)$/, (word) => word.toLowerCase());
const spoken = (days: number) => day(days).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
export type Night = { thing: Thing; day: string; who: string[] };
export const planned: Night[] = at(movies, 15, 3).map((title, i) => ({ thing: seen(title), day: `${spoken([1, 4, 9][i]!)}, ${['20:00', '19:30', '21:00'][i]}`, who: [['Mira', 'Joss', 'Ana'], ['Theo', 'Wren'], ['Devi', 'Joss', 'Noor', 'Mira']][i]! }));
/** Evenings you had with them, or with anyone. */
export const nights = (name: string): Night[] => at(movies, 24 + name.length, 5).map((title, i) => ({ thing: seen(title), day: spoken(-4 - i * 11), who: name === YOU ? at(names, i * 2, 1 + (i % 3)) : [name, ...at(names.filter((one) => one !== name), i, i % 3)] }));

/** What the two of you have between you, each saying why it is there. */
export const between = (name: string) => {
  const one = someone(name), you = someone(YOU), from = names.indexOf(name), yours = new Set([...you.movies, ...you.shows].map(({ id }) => id)), fresh = [...one.movies, ...one.shows].filter(({ id }) => !yours.has(id));
  const other = lying.filter(({ id }) => !fresh.slice(0, 9).some((one) => one.id === id));
  return {
    fresh: [...fresh.slice(1, 5), one.albums[1]!, ...fresh.slice(5, 7), one.books[2]!, one.games[1]!],
    both: [...at(other, from * 5 + 3, 6).map((title) => seen(title)), you.albums[1]!, you.books[3]!],
    apart: at(other, from * 7 + 15, 5).map((title, i) => seen(title, `You ${[5, 2, 5, 1, 4][i]} stars, ${name} ${[2, 5, 3, 4, 1][i]}`)),
    along: at(shows.filter(({ id }) => id !== one.now?.thing.id), from * 3 + 2, 4).map((title, i) => seen(title, ['Same episode', `${name} is 2 ahead`, 'You are 1 ahead', 'Same episode'][i]!)),
    want: at(other, from * 4 + 22, 6).map((title) => seen(title)),
  };
};

/** Back through someone's time: what mattered in each stretch of it, always shorter ago first. */
export type Stretch = { key: string; title: string; /** Where a new day, or this whole stretch, begins in it, and what stands there. */ parts: { place?: string; label?: string; things: Thing[] }[] };
export const byDay = (all: Did[]) => [...Map.groupBy(all, ({ days }) => days)].map(([days, things]) => ({ place: String(dateOf(-days)), label: near(-days), things }));
export const back = (name: string): Stretch[] => {
  const one = someone(name), year = now.getFullYear(), month = now.toLocaleDateString('en-GB', { month: 'short' });
  const mix = (from: number, line: string) => { const lots = [one.movies, one.shows, one.albums, one.books, one.games]; return once([0, 1, 0, 2, 1, 3, 0, 4, 1].map((lot, n) => ({ ...lots[lot]![(from + n) % lots[lot]!.length]!, line: n % 3 === 1 ? '5 stars' : n % 3 === 2 ? 'Again and again' : line }))); };
  const stretch = (key: string, title: string, place: string, label: string, things: Thing[]): Stretch => ({ key, title, parts: [{ place, label, things }] });
  return [{ key: 'week', title: 'This week', parts: byDay(did[name]!) }, stretch('month', 'This month', month, 'Finished', mix(2, 'Finished')), stretch('year', 'This year', String(year), 'Loved most', mix(4, 'Loved it')),
    ...Array.from({ length: year - one.since }, (_, n) => year - 1 - n).map((then, n) => stretch(String(then), then === one.since ? 'Where it began' : n ? `${n + 1} years ago` : 'Last year', String(then), then === one.since ? 'The first ones' : 'Loved most', mix(n * 2 + 5, then === one.since ? 'One of the first' : 'Loved it')))];
};

/** What someone can have behind their name: their favourites that have a picture without words on it, the one they have now first. */
export const behindOf = (one: Someone) => once([one.behind, ...[...one.movies, ...one.shows].map(({ title }) => title!).filter((title) => backOf(title))]).slice(0, 8);
export const pictureOf = (title: Title) => backOf(title) ?? pool.wideOf(title);
/** Someone, as the top of their page. */
export const top = (one: Someone, more: Partial<Featured> = {}): Featured => ({ id: `top ${one.name}`, name: one.name, face: one.face, art: backOf(one.behind) ?? pool.wideOf(one.behind), tint: one.behind.tint ?? undefined, facts: one.you ? [`Here since ${one.since}`, `${names.length} friends`] : [`${one.match}% alike`, `Friends since ${one.since}`], story: one.story, ...more });
export const wallOf = (one: Someone) => { const arts = [...one.movies, ...one.shows].map(({ title }) => pool.tallOf(title!)).concat([...one.albums, ...one.books].map(({ work }) => work!.art)); return Array.from({ length: 18 }, (_, i) => arts[(i * 5) % arts.length]!); };
/** What someone is on, or what was said about it, as the top of a page. */
export const shown = (title: Title, more: Partial<Featured>): Featured => ({ id: `on ${title.id}`, name: title.name, logo: title.logo ?? undefined, art: backOf(title) ?? pool.wideOf(title), tint: title.tint ?? undefined, ...more });

// What was said. Everything someone says is said at a place in something: an episode, a minute, a page, an hour. Whoever hasn't got that far doesn't read it yet.
/** `where`: the place it was said at. `ahead`: you aren't there yet. `answers`: what others said to it. `to`: it was sent to you. */
export type Said = Did & { key: string; where: string; clock: string; ahead?: boolean; answers?: [who: string, text: string][]; felt?: [sign: string, who: string[]][]; to?: boolean };
/** What someone thinks of the whole of it: stars, and words if they had any. One for each of them. `sealed`: you haven't finished it, so the stars are there and the words wait. */
export type Review = Said & { review: true; stars: number; sealed?: boolean };
/** All that was said about one thing, in the order it happens in it. */
export type Talk = { key: string; thing: Thing; who: string[]; /** Where you are in it, and where they are. */ where: string; lines: Said[]; /** How many wait further on, and from where. */ hidden: number; till?: string; /** What one of those says, for whoever wants it anyway. */ ahead?: Said };

const clear = [...shows.filter(({ large }) => large), ...shows], plain = [...movies.filter(({ large }) => large), ...movies];
const say = (who: string, thing: Thing, where: string, says: string, more: Partial<Said> = {}): Said => ({ ...thing, key: `${who} ${thing.id} ${where}`, who: [who], days: 0, did: 'said something', where, says, clock: '21:40', line: `“${says}”`, ...more });
const round = (thing: Thing, where: string, lines: Said[], hidden = 0, till?: string, ahead?: Said): Talk => ({ key: thing.id, thing, who: [...new Set([...lines, ...(ahead ? [ahead] : [])].flatMap(({ who }) => who))], where, lines, hidden, till, ahead });
/** by hand: where you are in the show you just finished an episode of */
export const REACHED = 2;
export const finished = seen(clear[0]!, `You finished episode ${REACHED}`);
const second = seen(clear[2 % clear.length]!), film = seen(plain[3 % plain.length]!), novel = held(workBook(books.find(({ page, pages }) => page > 40 && page < pages) ?? books[1]!)), played = held(workGame(games[0]!));
export const talks: Talk[] = [
  round(finished, `They are at episode 5, you at ${REACHED}`, [
    say('Mira', finished, 'Episode 1', 'The two of them in the car is the whole show for me.', { clock: '20:12', felt: [['❤️', ['Joss', 'Ana']]], answers: [['Joss', 'I would watch ten hours of just the car.'], ['Ana', 'Wait until you see who is driving.']] }),
    say('Joss', finished, 'Episode 2', 'That was not a phone call. That was a goodbye.', { clock: '21:40', felt: [['😮', ['Mira']]] }),
    say('Devi', finished, 'Episode 2', 'I paused it to text all of you and then just sat there.', { clock: '22:05', days: 1 }),
  ], 4, 'from episode 3', say('Mira', finished, 'Episode 5', 'The clock was in the first episode the whole time.', { ahead: true })),
  round(film, 'You have all seen it', [
    say('Devi', film, 'The last ten minutes', 'Nobody warned me about the last ten minutes.', { days: 1, clock: '23:10', felt: [['😢', ['Ana', 'Theo']], ['👏', ['Joss']]], answers: [['Theo', 'Fourth time. It still wins.']] }),
    say('Ana', film, '1 hr 12 min in', 'We paused it to clap.', { days: 1, clock: '22:31' }),
  ]),
  round(novel, 'Noor is 90 pages ahead of you', [
    say('Noor', novel, 'Chapter 9', 'I had to put it down and walk around the flat.', { days: 2, clock: '08:15', felt: [['🔥', ['Wren']]] }),
  ], 2, 'from chapter 12'),
  round(second, 'Theo and you are at the same episode', [
    say('Theo', second, 'Episode 5', 'Everyone in it needs a nap. I love them.', { days: 2, clock: '19:02', answers: [['Wren', 'The aunt does not need a nap. The aunt is fine.']] }),
  ]),
  round(played, 'Oskar is 6 hours in, you 12', [say('Oskar', played, 'Hour 6', 'Do I open the door in the lighthouse? No hints. Maybe one hint.', { days: 3, clock: '00:40' })]),
];
/** Everything you can read now, the newest first. */
export const heard = talks.flatMap(({ lines }) => lines).sort((a, b) => a.days - b.days || b.clock.localeCompare(a.clock));
/** What friends sent to you, each with a word about why. */
export const sent: Said[] = [
  say('Mira', seen(plain[7 % plain.length]!), 'Sent to you', 'You will cry. Watch it anyway.', { to: true, did: 'sent it to you', days: 0 }),
  say('Joss', held(workAlbum(albums[3 % albums.length]!)), 'Sent to you', 'Track four. Loud.', { to: true, did: 'sent it to you', days: 1 }),
  say('Ana', held(workBook(books[4 % books.length]!)), 'Sent to you', 'This is the one I kept going on about.', { to: true, did: 'sent it to you', days: 2 }),
  say('Theo', seen(clear[5 % clear.length]!), 'Sent to you', 'Three episodes and you are in. Trust me.', { to: true, did: 'sent it to you', days: 4 }),
];
/** Where friends said something you can't read yet, and what gets you there. */
export const waiting = [
  { thing: finished, who: ['Mira', 'Joss', 'Devi'], line: '4 things said from episode 3' }, { thing: novel, who: ['Noor', 'Wren'], line: '2 things said from chapter 12' },
  ...at(clear, 6, 3).map((title, i) => ({ thing: seen(title), who: at(names, i * 2 + 1, 2 + (i % 2)), line: [`3 things said from episode ${5 + i}`, 'Said at the very end', `1 thing said from episode ${2 + i}`][i]! })),
];
/** What all of you watched most this week. */
export const week = at([...plain, ...clear], 9, 8).map((title, i) => ({ thing: seen(title, `${Math.max(2, 6 - i)} of you`), who: at(names, i, Math.max(2, 4 - Math.floor(i / 2))) }));
/** Where you are in it, which is where what you say about it is kept. */
export const placeOf = (thing: Thing) => { const kind = thing.work?.kind; return thing.id === finished.id ? `Episode ${REACHED}` : thing.title?.kind === 'show' ? 'Episode 4' : kind === 'book' || kind === 'comic' ? 'Chapter 9' : kind === 'game' ? 'Hour 12' : kind === 'album' ? 'The whole record' : 'The end'; };
/** What someone said at places in things, on their own page. */
export const saidBy = (name: string): Said[] => { const own = heard.filter(({ who }) => who[0] === name), one = someone(name), i = names.indexOf(name) + 1; return [...own, ...[one.shows[1]!, one.books[0]!, one.shows[3]!].map((thing, n) => say(name, thing, thing.title ? `Episode ${2 + ((i + n) % 6)}` : `Chapter ${3 + i + n}`, SAID[(i * 7 + n * 3) % SAID.length]!, { days: 2 + n * 2 }))]; };
/** What you said yourself, before today. */
export const yours: Said[] = [say(YOU, second, 'Episode 4', 'Snacks were the best decision I made today.', { days: 4 })];

/** by hand: fits whatever it lands on, and is longer than something said in passing */
const THOUGHT = ['Slow for an hour, and then it is all I can think about. The ending earns every minute before it.', 'I went in for the cast and stayed for the music. Not one scene is wasted, and the last one made the whole room go quiet.', 'It does not all work, but when it does there is nothing like it. I would rather have this than ten that play it safe.', 'Exactly as long as it should be. I laughed more than I expected to and I am still annoyed about the dog.', 'The first half is the best thing I saw this year. The second half is a different thing, and I liked that one less.'];
const reviewOf = (name: string, one: Did, n: number): Review => { const i = names.indexOf(name) + 1, words = (i + n) % 4 === 3 ? undefined : THOUGHT[(i * 2 + n) % THOUGHT.length]!; return { ...one, key: `review ${name} ${one.id}`, who: [name], where: 'All of it', clock: `${19 + ((i + n) % 5)}:${10 + i * 4}`, did: `gave it ${one.stars} stars`, says: words, line: words ? `“${words}”` : `${one.stars} stars`, review: true, stars: one.stars!, sealed: !!words && (i + n) % 3 === 2, felt: (i + n) % 2 ? [['❤️', at(names.filter((other) => other !== name), i, 1 + (n % 2))]] : undefined }; };
/** What someone thinks of the things they finished, the newest first. */
export const reviewsBy = (name: string): Review[] => (name === YOU ? [{ ...reviewOf(names[0]!, { ...seen(plain[5 % plain.length]!), who: [YOU], days: 2, stars: 5, did: 'gave it 5 stars' }, 0), key: `review ${YOU}`, who: [YOU], says: 'I am moving in with these people. I mean it. Two hours with them and my own flat felt too quiet.', sealed: false, felt: [['❤️', ['Mira', 'Ana', 'Theo']]], answers: [['Mira', 'There is a spare room. I checked.']] }] : did[name]!.filter(({ stars }) => stars).map((one, n) => reviewOf(name, one, n)));
/** What all friends think, the newest first. */
export const reviews = names.slice(0, 7).flatMap(reviewsBy).sort((a, b) => a.days - b.days);
/** What friends think of one thing. A show you are in the middle of keeps their words for the end. */
export const reviewsOf = (thing: Thing): Review[] => { const had = reviews.filter(({ id }) => id === thing.id), from = thing.id.length; return [...had, ...at(names.filter((name) => name !== 'Elio' && !had.some(({ who }) => who[0] === name)), from, 3 - Math.min(3, had.length)).map((name, n) => ({ ...reviewOf(name, { ...thing, who: [name], days: 3 + n * 4, stars: [5, 4, 3][(from + n) % 3]!, did: '' }, n + 1), sealed: thing.title?.kind === 'show' }))]; };
/** What you finished and haven't said anything about. */
export const unsaid = seen(plain[9 % plain.length]!, 'You watched it last night');

/** Further back, for as long as someone scrolls: what they did, what they thought, and what was said, a week at a time. */
export const older = (n: number) => {
  const label = ['Earlier this week', 'Last week'][n] ?? `${n} weeks ago`, days = 4 + n * 7, who = at(names, n * 2 + 1, 4), thing = seen(clear[(n + 3) % clear.length]!), a = who[0]!, b = who[1]!;
  return {
    label, days,
    did: who.flatMap((name, i) => did[name]!.filter(({ stars }) => !stars).slice((i + n) % 3, ((i + n) % 3) + 2)).map((one) => ({ ...one, says: undefined, line: large(one.did), days: one.days + days })),
    reviews: at(reviews, n * 3 + 2, 3).map((one) => ({ ...one, key: `${one.key} ${n}`, days: one.days + days })),
    talk: { ...round(thing, 'You have all finished it', [say(a, thing, 'Episode 3', SAID[(n * 3) % SAID.length]!, { days, answers: [[b, SAID[(n * 3 + 4) % SAID.length]!]] }), say(b, thing, 'The last episode', SAID[(n * 3 + 7) % SAID.length]!, { days: days + 1, felt: [['❤️', [a]]] })]), key: `${thing.id} ${n}` },
    quiet: at(names, n * 3 + 2, 2),
  };
};
/** When it was said, in a few words. */
export const when = ({ days, clock }: Said) => (days ? nearly(-days) : clock);

// The new uses, by number: what a row is about, the looks it can take, the pages it makes sense on, what decides whether it comes, and what it needs. No looks in here.
import type { IconName } from '../../coastal';

export type PlaceId = 'discover' | 'movie' | 'show' | 'person' | 'studio' | 'music' | 'books';
export const places: Record<PlaceId, { name: string; icon: IconName }> = {
  discover: { name: 'Discover', icon: 'search' }, movie: { name: 'Movie', icon: 'film' }, show: { name: 'Show', icon: 'tv' }, person: { name: 'Person', icon: 'user' },
  studio: { name: 'Studio or network', icon: 'layers' }, music: { name: 'Discover music', icon: 'music' }, books: { name: 'Discover books', icon: 'book' },
};
/** How a row draws its titles. Any of these stands by itself, or at the foot of a full-width feature. */
export type Design = 'cards' | 'numbers' | 'tucked' | 'wide' | 'lines' | 'pairs' | 'large' | 'two' | 'first' | 'people' | 'votes' | 'left' | 'records';
export const designs: Record<Design, string> = {
  cards: 'Posters', numbers: 'Large numbers', tucked: 'Overlapping', wide: 'Wide pictures', lines: 'Numbered lines', pairs: 'Two as one picture', large: 'Large pictures with large numbers', two: 'Two lines', first: 'Number one large',
  people: 'The people in them, as circles', votes: 'Friends’ votes', left: 'As thick as what is left', records: 'Records',
};
/** These are in the kit but not approved, so a page never picks them by itself. Which are is in the docs of `Rank`, `Deck` and `Section`. */
export const unapproved: Design[] = ['tucked', 'pairs', 'votes', 'left', 'two'];
/** A title of a row: plain words, or what is before a name, the name, and what is after it. */
export type Says = string | [before: string, name: string, after?: string];
export type Look = { id: string; name: string; /** Runs to both edges. */ across?: boolean; /** Drawn with a row that is not approved: only to look at by itself, never on a page. */ open?: boolean };
/** `ready`: what Coast has today for it. `yes`: all of it is there. `some`: it is there, but has to be put together on the server. */
export type Use = { n: number; id: string; name: string; looks: Look[]; on: PlaceId[]; taste: string; data: string; ready: 'yes' | 'some' };

const across = (id: string, name: string): Look => ({ id, name, across: true }), row = (id: string, name: string): Look => ({ id, name }), open = (id: string, name: string): Look => ({ id, name, open: true });
const all: Omit<Use, 'n'>[] = [
  { id: 'someone', name: 'Someone, with what they are in', looks: [across('wall', 'In front of their posters'), across('best', 'In front of their best'), row('numbers', 'Best of, with large numbers'), row('first', 'Best of, number one large'), row('roles', 'By who they play'), open('tucked', 'Every one, overlapping')], on: ['discover', 'movie', 'show', 'person'],
    taste: 'People in what you rate highest, and people you said you love. Never one you said you dislike. On a title it is someone in it.', data: 'Everyone’s credits are there. Which people you like has to be asked of your taste.', ready: 'some' },
  { id: 'ranked', name: 'A top list, one at a time', looks: [across('count', 'Large, the list under it'), row('first', 'Number one large'), row('numbers', 'Large numbers')], on: ['discover', 'movie', 'show', 'studio', 'music', 'books'],
    taste: 'The list is everyone’s, or the best of a genre, studio or person you like. Point at another one and it comes up.', data: 'What is popular and best rated is there, by genre, studio and network too.', ready: 'yes' },
  { id: 'maker', name: 'A studio or network', looks: [across('network', 'A network'), across('studio', 'A studio'), row('numbers', 'Best of, with large numbers')], on: ['discover', 'movie', 'show'],
    taste: 'Studios and networks behind what you rate highest. On a title it is the one that made it.', data: 'Its best, its newest and its logo are there.', ready: 'yes' },
  { id: 'world', name: 'A universe or collection, in order', looks: [across('world', 'A universe'), across('set', 'A collection'), row('lines', 'In order, as numbered lines'), open('tucked', 'Overlapping')], on: ['discover', 'movie', 'show'],
    taste: 'One you have started comes first, and it opens at the first you haven’t seen.', data: 'All there. Discover has the collection today, universes would be new.', ready: 'yes' },
  { id: 'decade', name: 'A decade or genre', looks: [across('decade', 'A decade'), across('genre', 'A genre'), row('walls', 'All of them, as picture walls')], on: ['discover', 'person', 'studio'],
    taste: 'The decades and genres you rate highest, and now and then one you never touch.', data: 'Decades and genres are there. A genre in one decade has to be asked for.', ready: 'some' },
  { id: 'friend', name: 'A friend, with their favourites', looks: [across('feature', 'Across the page'), row('loved', 'What friends love'), open('votes', 'What friends voted for')], on: ['discover', 'movie', 'studio'],
    taste: 'The friend whose taste is closest to yours, and only what they share.', data: 'Friends’ ratings and how well you match are there.', ready: 'some' },
  { id: 'artist', name: 'An artist, with their records', looks: [across('record', 'With the newest record'), across('wall', 'In front of their covers'), row('numbers', 'Most played, with large numbers'), row('records', 'As records'), open('tucked', 'Overlapping')], on: ['music'],
    taste: 'Who you play most, then who is like them.', data: 'Artists, albums and plays are there.', ready: 'yes' },
  { id: 'author', name: 'An author or series, with the books', looks: [across('book', 'With the first book'), row('numbers', 'In order, with large numbers'), row('lines', 'In order, as numbered lines'), open('tucked', 'Overlapping')], on: ['books'],
    taste: 'Who wrote what you finished and rated well. It opens at the next one.', data: 'Authors and series are there where your books say so.', ready: 'some' },
  { id: 'cast', name: 'The cast, and where else they are', looks: [row('circles', 'As circles, with where else'), open('person', 'A face between two posters')], on: ['movie', 'discover'],
    taste: 'Those with most you would like. On Discover: people you keep watching.', data: 'All there, from the credits of what you have.', ready: 'some' },
  { id: 'chain', name: 'From one to the next', looks: [row('said', 'Who leads to the next, under each'), open('joined', 'Joined by who is in both')], on: ['discover', 'movie', 'person'],
    taste: 'Begins at one you loved and goes on through people, to one you haven’t seen.', data: 'The credits are there. Finding a good chain is new work.', ready: 'some' },
  { id: 'evening', name: 'Two for one evening', looks: [row('pile', 'Two as a pile'), open('pair', 'Two as one picture')], on: ['discover', 'movie', 'person'],
    taste: 'Two you would like that share someone or a genre, and fit in the time you have.', data: 'Lengths, people and genres are there.', ready: 'some' },
  { id: 'left', name: 'How much is left', looks: [row('cards', 'Fewest episodes first'), open('stack', 'A pile as thick as what is left')], on: ['discover', 'studio'],
    taste: 'Shows you are in the middle of. The one with the least left first.', data: 'All there.', ready: 'yes' },
  { id: 'days', name: 'This month, years ago', looks: [row('days', 'By day, with large numbers')], on: ['discover', 'person'],
    taste: 'Only ones you would like or already love.', data: 'Release dates are there.', ready: 'some' },
  { id: 'meets', name: 'Someone meets a genre', looks: [row('cards', 'Both names cut out')], on: ['discover', 'person', 'movie'],
    taste: 'A person and a genre you rate high, together.', data: 'Credits and genres are there.', ready: 'some' },
];
/** The page of today’s rows ends at 40. */
const AFTER = 40;
export const uses: Use[] = all.map((one, i) => ({ n: AFTER + 1 + i, ...one }));
export const use = (id: string) => uses.find((one) => one.id === id)!;

export type Step = { key: string; plain?: number; id?: string; look?: string; across?: boolean; /** The row in a feature. */ row?: Design };
/** by hand: what comes one after the other as someone scrolls: `plain` is a row as there are today, `row` one with a look of its own, `across` a feature to both edges */
const BEAT = ['plain', 'row', 'across', 'row', 'plain', 'row', 'across'] as const;
/** What a page is about already is not a row on it, and some looks belong to one page. */
const not: Partial<Record<PlaceId, string[]>> = {
  movie: ['maker network', 'world world', 'someone wall', 'someone roles'], show: ['maker studio', 'world set', 'someone wall', 'someone roles'],
  person: ['someone wall', 'someone best', 'decade genre', 'decade walls'], studio: ['decade genre'], music: ['ranked count'], books: ['ranked count'],
};
/** Whether a look can stand on a page. One that is not approved can be put there to look at it. */
export const fits = (one: Use, look: string, on: PlaceId) => one.on.includes(on) && !not[on]?.includes(`${one.id} ${look}`);
/** by hand: as many looks of one subject as a visit shows. Another visit begins at another. */
const EACH = 2;
/** One visit to a page: every use and look that fits it, never the same look or subject twice in a row, and another order each visit. Between them come as many of today’s rows as the page has. */
export function mix(on: PlaceId, visit: number, plains: number, rowsOf: (id: string, look: string) => Design[]): Step[] {
  const left = { across: [] as Step[], row: [] as Step[] };
  for (const kind of ['across', 'row'] as const) {
    const lists = uses.map((one) => one.looks.filter((look) => !look.open && !!look.across === (kind === 'across') && fits(one, look.id, on)).map((look) => ({ key: `${one.id} ${look.id}`, id: one.id, look: look.id, across: kind === 'across' }))).filter(({ length }) => length);
    // Every subject once before any comes back in another look. A visit begins at another one, and at another look of it.
    const most = Math.min(EACH, Math.max(0, ...lists.map(({ length }) => length)));
    for (let i = 0; i < most; i++) for (let k = 0; k < lists.length; k++) { const list = lists[(k + visit) % lists.length]!; if (i < list.length) left[kind].push(list[(i + visit) % list.length]!); }
  }
  const steps: Step[] = [];
  let plain = 0, features = 0;
  for (let turn = 0; left.across.length || left.row.length; turn++) {
    const kind = BEAT[turn % BEAT.length]!;
    if (kind === 'plain') { if (plain < plains) steps.push({ key: `plain ${turn}`, plain: visit + plain++ }); continue; }
    const list = left[kind], near = steps.slice(-3);
    if (!list.length) continue;
    const at = list.findIndex((one) => !near.some(({ id, look }) => id === one.id || (!one.across && look === one.look)));
    const [step] = list.splice(Math.max(0, at), 1);
    // Each feature on the way down holds another kind of row.
    if (step!.across) { const rows = rowsOf(step!.id!, step!.look!); step!.row = rows[(features++ + visit) % rows.length]; }
    steps.push(step!);
  }
  return steps;
}

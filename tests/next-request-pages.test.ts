import { expect, test } from 'bun:test';
import type { RequestDestination } from '../src/lib/media/requests';
import type { RequestAbout, RequestEntry } from '../src/lib/media/request-pages';
import { answersOf, bumpOf, everyone, furthestOf, groupsOf, leftToAsk, lineOf, moviesOf, openSeasons, placeOf, roomSaid, said, seasonLine, stageOf, stateOf, stepsOf, untilOf, watchedSaid, when } from '../src/next/requests/words';
import { writeAs } from 'coastal/plain';

writeAs('en-GB');

const now = new Date(2026, 5, 10, 18, 0), at = (...time: [number, number, number, number]) => new Date(2026, ...time).toISOString();
const ask = (more: Partial<RequestEntry> = {}) => ({ id: 'one', item: { id: 'm', title: 'Winterkeep', kind: 'show' }, state: 'pending', seasons: [1], is4k: false, asked: at(5, 10, 14, 2), follows: false, sent: true, ...more }) as RequestEntry;
const season = (number: number, more: object = {}) => ({ number, requested: false, mine: false, available: false, ...more });
const home = (seasons: ReturnType<typeof season>[], more: object = {}) => ({ id: 'home', name: 'Home', variants: { standard: { serverId: 1, requestable: true, available: false, requested: false, seasons, ...more }, fourK: null } }) as RequestDestination;
const about = (more: object) => ({ item: { id: 'm', kind: 'show' }, seasons: [], follows: false, ...more }) as unknown as RequestAbout;

test('seasons are said the short way', () => {
  expect([[], [4], [5, 4], [1, 2, 3], [1, 3, 5]].map(said)).toEqual(['Movie', 'Season 4', 'Seasons 4 and 5', 'Seasons 1 to 3', 'Seasons 1, 3 and 5']);
});

test('a request stands where it is', () => {
  const moves = { done: 0.5 }, all = [ask(), ask({ state: 'approved' }), ask({ state: 'processing' }), ask({ state: 'available' })];
  expect(all.map((one) => stageOf(one))).toEqual([0, 2, 2, 4]);
  expect(stageOf(ask({ state: 'approved' }), moves)).toBe(3);
  // Let through, but nothing of it is out, or nobody knows when. Until someone says yes that is what it waits for, and what downloads anyway does.
  const later = { comes: '2026-06-20' };
  expect([ask({ state: 'approved', ...later }), ask({ state: 'processing', ...later }), ask({ state: 'processing', comes: null }), ask({ state: 'processing', comes: '2026-06-10' }), ask(later)].map((one) => stageOf(one, undefined, now))).toEqual([1, 1, 1, 2, 0]);
  expect(stageOf(ask({ state: 'processing', ...later }), moves, now)).toBe(3);
  expect([placeOf(all[0]!), placeOf(ask({ state: 'approved', comes: null })), placeOf(all[2]!), placeOf(all[2]!, moves), placeOf(all[3]!)]).toEqual([0.5, 2.5, 3.5, 4.5, 5.99]);
});

test('its steps say when, not who approved it, and nothing that is not known', () => {
  const steps = stepsOf(ask({ state: 'approved', answer: { at: at(5, 10, 14, 20), by: 'Morgan' } }), { done: 0.679, ends: at(5, 10, 18, 21) }, now);
  expect(steps.map(({ name, line }) => [name, line])).toEqual([['You asked', 'Today at 14:02'], ['Approved', 'Today at 14:20'], ['Released', undefined], ['Processing', undefined], ['Downloading', '67%, about 20 minutes'], ['Available', undefined]]);
  const at2 = (more: Partial<RequestEntry>) => stepsOf(ask({ state: 'processing', ...more }), undefined, now).slice(2, 4).map(({ name, line }) => [name, line]);
  expect(at2({ comes: '2026-06-20' })).toEqual([['Waiting for release', '20 June'], ['Processing', undefined]]);
  expect(at2({ comes: null })[0]).toEqual(['Waiting for release', 'No date yet']);
  expect(at2({})).toEqual([['Released', undefined], ['Processing', 'Coast is looking for it']]);
  expect(stepsOf(ask({ held: 'quiet hours' }), undefined, now)[1]).toMatchObject({ name: 'An answer', line: 'Coast holds on to it for now' });
  expect(stepsOf(ask({ state: 'approved' }), undefined, now)[1]).toMatchObject({ name: 'Approved', line: undefined });
});

test('times are said as people say them', () => {
  expect([at(5, 10, 17, 59), at(5, 10, 9, 5), at(5, 9, 23, 0), at(5, 1, 9, 0)].map((time) => when(time, now))).toEqual(['Today at 17:59', 'Today at 09:05', 'Yesterday at 23:00', '1 June']);
  expect(untilOf(undefined, now)).toBeUndefined();
  expect(untilOf(at(5, 10, 21, 0), now)).toBe('about 3 hours');
});

test('your list goes by what can be done, with what was just asked for on top', () => {
  const all = [ask({ id: 'waits' }), ask({ id: 'fresh' }), ask({ id: 'here', state: 'available' }), ask({ id: 'comes', state: 'processing' }), ask({ id: 'no', state: 'declined', answer: { at: at(5, 9, 9, 0), reason: 'No room right now' } })];
  expect(groupsOf(all, ['fresh']).map(({ name, all }) => [name, all.map(({ id }) => id)])).toEqual([['Now', ['fresh', 'here']], ['On its way', ['comes']], ['Waiting for a yes', ['waits']], ['Not this time', ['no']]]);
  expect(lineOf(all[4]!)).toBe('No room right now');
  expect(lineOf(all[3]!, { done: 0.67 })).toBe('Season 1, downloading 67%');
  expect(lineOf(all[3]!)).toBe('Season 1, processing');
  expect(lineOf(ask({ state: 'approved', comes: null }))).toBe('Season 1, waiting for release');
  expect(lineOf(ask({ state: 'failed' }))).toBe('It never arrived');
});

test('how much there is to ask for goes by what is there already', () => {
  const seasons = [1, 2, 3].map((number) => ({ number, episodes: 8 })), server = home([season(1, { available: true }), season(2), season(3)]);
  expect(answersOf(about({ seasons }), server, false).map(({ id, title, line, seasons }) => [id, title, line, seasons])).toEqual([
    ['auto', 'Automatic request', 'The next season, when you’re nearly there', []], ['all', 'All I don’t have', 'Seasons 2 and 3, and every new one', [2, 3]],
    ['new', 'Only new seasons', 'From season 4 on, each asks for itself', []],
  ]);
  // What is on already is not offered again, and Automatic begins with the season someone needs.
  expect(answersOf(about({ seasons, follows: 'new', needs: 2 }), server, false).map(({ id, line, seasons, follow }) => [id, line, seasons, follow])[0]).toEqual(['auto', 'Season 2 now, the next when you’re nearly there', [2], 'auto']);
  expect(answersOf(about({ seasons, follows: 'auto' }), home([season(1, { available: true })]), false).map(({ id }) => id)).toEqual(['new']);
  // One season is all of it as well.
  expect(answersOf(about({ seasons: seasons.slice(0, 1), needs: 1 }), home([season(1)]), false).map(({ title, line }) => [title, line])).toEqual([
    ['Automatic request', 'Season 1 now, the next when you’re nearly there'], ['All of it', 'Season 1, and every new one'], ['Only new seasons', 'From season 2 on, each asks for itself']]);
  // All of it is every new season too, and says nothing of that when it asks for those already. Each has the picture of what it asks for.
  const all = home([season(1), season(2), season(3)]), pictured = (more = {}) => answersOf(about({ seasons, needs: 1, ...more }), all, false).map(({ id, art, follow }) => [id, art, follow]);
  expect(pictured()).toEqual([['auto', 1, 'auto'], ['all', undefined, 'new'], ['new', 3, 'new']]);
  expect(pictured({ follows: 'new' })).toEqual([['auto', 1, 'auto'], ['all', undefined, undefined]]);
  expect(answersOf(about({ seasons, follows: 'new' }), all, false)[1]!.line).toBe('Seasons 1 to 3, 24 episodes');
  expect(openSeasons(home([season(1, { requested: true, mine: true }), season(2)]), false, [1])).toEqual([1, 2]);
});

test('what others asked for can be wanted too, but not moved into another request', () => {
  const server = home([season(1, { requested: true, joins: true }), season(2)], { quotaRemaining: 1 });
  expect(openSeasons(server, false)).toEqual([1, 2]);
  expect(openSeasons(server, false, [], true)).toEqual([2]);
  expect(answersOf(about({ seasons: [1, 2].map((number) => ({ number, episodes: 8 })) }), server, false).find(({ id }) => id === 'all')).toMatchObject({ line: 'Seasons 1 and 2, and every new one', seasons: [1, 2] });
  expect(answersOf(about({ seasons: [{ number: 1, episodes: 8 }] }), home([season(1, { requested: true, joins: true })]), false).find(({ id }) => id === 'all')!.line).toBe('Season 1, asked for already');
  // It takes none of what is left.
  expect(stateOf(server, false, true, [1, 2]).ready).toBe(true);
  expect(seasonLine({ number: 1, by: { id: 'b', name: 'Ben', avatar: null } }, undefined, false, now, true)).toBe('Ben asked');
  expect(everyone('Ann', [{ id: 'b', name: 'Ben', avatar: null }])).toBe('Ann and Ben');
});

test('a bump says when it can be used', () => {
  const early = ask({ bumps: at(5, 11, 14, 2) });
  expect(bumpOf(early, undefined, now)).toEqual({ can: false, line: 'It’s new. You can bump it tomorrow at 14:02' });
  expect(bumpOf(ask({ bumped: at(5, 10, 9, 0), bumps: at(5, 11, 9, 0) }), undefined, now)!.line).toBe('Bumped today at 09:00. You can bump it again tomorrow at 09:00');
  expect(bumpOf(ask({ bumps: at(5, 9, 14, 2) }), undefined, now)!.can).toBe(true);
  expect(bumpOf(early, { done: 0.4 }, now)).toBeUndefined();
  expect(bumpOf(ask({ state: 'available', bumps: at(5, 9, 14, 2) }), undefined, now)).toBeUndefined();
});

test('what isn’t out yet can’t be bumped, and says from when it can', () => {
  const old = at(5, 9, 14, 2);
  expect(bumpOf(ask({ bumps: old, comes: at(5, 20, 0, 0) }), undefined, now)).toEqual({ can: false, line: 'Not released yet. You can bump it from 20 June' });
  expect(bumpOf(ask({ bumps: old, comes: null }), undefined, now)).toEqual({ can: false, line: 'Not released yet. You can bump it once it is' });
  expect(bumpOf(ask({ bumps: old, comes: at(5, 9, 0, 0) }), undefined, now)!.can).toBe(true);
  // Out before a day has passed since asking: then the day is what it waits for.
  expect(bumpOf(ask({ bumps: at(5, 11, 14, 2), comes: at(5, 11, 0, 0) }), undefined, now)!.line).toBe('It’s new. You can bump it tomorrow at 14:02');
});

test('it is out when the server says so, wherever someone lives', () => {
  const zone = process.env.TZ, one = ask({ state: 'approved', bumps: '2026-06-08T00:00:00.000Z', comes: '2026-06-10' });
  try {
    for (const place of ['Pacific/Auckland', 'America/Los_Angeles']) {
      process.env.TZ = place;
      const before = new Date('2026-06-09T18:00:00Z'), after = new Date('2026-06-10T01:00:00Z');
      expect(bumpOf(one, undefined, before)!.can).toBe(false);
      expect(stageOf(one, undefined, before)).toBe(1);
      expect(bumpOf(one, undefined, after)!.can).toBe(true);
      expect(stageOf(one, undefined, after)).toBe(2);
    }
  } finally { process.env.TZ = zone ?? 'UTC'; }
});

test('what was asked for leads to the request that is furthest from done', () => {
  const show = (id: string, more: object) => ask({ id, item: { id: 's', kind: 'show', title: 'Tidefall' }, ...more } as never), whole = { id: 's', kind: 'show' }, season = (seasonNumber: number) => ({ id: `s${seasonNumber}`, kind: 'season', showId: 's', seasonNumber });
  const all = [show('ready', { state: 'available', seasons: [1] }), show('coming', { state: 'processing', seasons: [2] }), show('looking', { state: 'processing', seasons: [3] }), show('no', { state: 'declined', seasons: [4] })];
  const of = (item: object, more = all) => furthestOf(more, item as never, { coming: { done: 0.4 } })?.id;
  expect(of(whole)).toBe('looking');
  expect(of(whole, [...all, show('waits', { seasons: [5] })])).toBe('waits');
  expect(of(whole, [all[3]!])).toBeUndefined();
  // A season goes by its own request, and one that isn't in any is asked for.
  expect(of(season(2))).toBe('coming');
  expect(of(season(4))).toBeUndefined();
  expect(of({ id: 'other', kind: 'movie' })).toBeUndefined();
});

test('a movie brings the rest of its collection along', () => {
  const items = ['m', 'n', 'o'].map((id) => ({ id, available: false })), item = { id: 'm', kind: 'movie', year: 2024 };
  const all = answersOf(about({ item, collection: { id: 'c', title: 'Emberline', items } }), home([]), false);
  expect(all.map(({ title, items }) => [title, items])).toEqual([['Just this one', undefined], ['All three', ['m', 'n', 'o']]]);
  // What is here already can't be picked with the rest.
  expect(moviesOf(about({ item, collection: { id: 'c', title: 'Emberline', items: [items[0], { ...items[1], available: true }, items[2]] } }), home([]), false)).toEqual(['m', 'o']);
  expect(answersOf(about({ item }), home([]), false).map(({ title, line }) => [title, line])).toEqual([['This movie', 'Movie, 2024']]);
});

test('a season says when it comes, or what stands in the way', () => {
  expect(seasonLine({ number: 4, airs: '2027-03-12' }, undefined, false, now)).toBe('12 Mar 2027');
  expect(seasonLine({ number: 3, episodes: 8 }, undefined, false, now)).toBe('8 episodes');
});

test('whoever answers sees the room it takes and how earlier ones turned out', () => {
  expect(roomSaid({ 1: 20e9, 2: 18e9 }, 1.2e12, [1, 2])).toBe('About 38 GB of 1.2 TB');
  expect(roomSaid({ 1: 20e9 }, 1.2e12, [1, 2])).toBe('1.2 TB free');
  expect(roomSaid(undefined, undefined, [1])).toBeUndefined();
  expect([{ watched: 12, of: 14, before: true }, { watched: 3, of: 3, before: true }, { watched: 0, of: 0, before: true }, { watched: 0, of: 0, before: false }].map(watchedSaid)).toEqual(['Watched 12 of the last 14', 'Watched all of the last 3', undefined, 'First request']);
});

test('a title that is here is only asked for again while something is left', () => {
  const full = home([season(1, { available: true })], { available: true, requestable: false });
  expect(leftToAsk(about({ item: { id: 'm', kind: 'movie' } }), [home([], { available: true, requestable: false })])).toBe(false);
  expect(leftToAsk(about({ item: { id: 'm', kind: 'movie' } }), [home([])])).toBe(true);
  expect(leftToAsk(about({ seasons: [], follows: 'auto' }), [full])).toBe(true);
  expect(leftToAsk(about({}), [home([season(1, { available: true }), season(2)])])).toBe(true);
  expect(leftToAsk(about({}), [])).toBe(false);
});

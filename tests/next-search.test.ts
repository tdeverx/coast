import { describe, expect, test } from 'bun:test';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { MediaView } from '#lib/ui/types.js';
import { searchWords } from '../src/lib/topics';
import { about, answers, arrange, castOf, linesOf, lookOf, matches, noteOf, personOf, ranked, titleOf, trailed, wayOf, type Item, type Step } from '../src/next/search/found';

const film = (id: string, title: string, more: Partial<MediaView> = {}): MediaView => ({
  id, kind: 'movie', title, year: 2020, available: true, progress: 0, duration: 6000, watched: false, playCount: 0, watchlist: false, favourite: false, collected: false, dropped: false, rating: null, poster: `/${id}.jpg`, backdrop: `/${id}-wide.jpg`, tmdbId: '7', ...more,
});
const row = (view: MediaView): Item => { const title = titleOf(view); return { id: title.id, name: title.name, icon: 'film', kind: view.kind === 'collection' ? 'collection' : title.here ? 'title' : 'outside', fit: 'row', title }; };
const page = (name: string): Item => ({ id: `page-${name}`, name, icon: 'home', kind: 'page', fit: 'half', to: `/${name}` });
const person = (name: string): Item => ({ id: `person-${name}`, name, icon: 'user', kind: 'person', fit: 'row' });
const onward: Item = { id: 'elsewhere', name: 'Search', icon: 'external', kind: 'outside', fit: 'line' };
const ids = (list: Item[]) => list.map(({ id }) => id);

test('one round People entry per identity, library first, even if friends and titles share a name', () => {
  const cast = castOf('Lark', [
    { id: 51, name: 'Lark', here: false, knownFor: 'Near' },
    { id: 52, name: 'Lark Vale', here: true, knownFor: 'Far' },
    { id: 52, name: 'Lark Vale', here: false, portrait: '/portrait', knownFor: 'Elsewhere' },
  ]);
  expect(ids(cast)).toEqual(['credit-52', 'credit-51']);
  expect(cast[0]).toMatchObject({ person: { name: 'Lark Vale', art: '/portrait' }, note: 'Far', to: '/people/52' });
  const known = [person('Lark')], title = row(film('exact', 'Lark'));
  for (const here of [true, false]) {
    const list = arrange('Lark', { known, here: here ? [title] : [], away: here ? [] : [[title]], cast });
    expect(ids(list).indexOf('exact')).toBeLessThan(ids(list).indexOf('credit-52'));
    expect(list.filter(item => item.above === 'People')).toHaveLength(1);
    expect(ids(list).indexOf('exact')).toBeLessThan(ids(list).indexOf('person-Lark'));
    const people = list.filter(item => item.kind === 'credit' || item.kind === 'person');
    expect(ids(people)).toEqual(['person-Lark','credit-52','credit-51']);
    expect(people[0]?.above).toBe('People');
    expect(people[1]?.above).toBeUndefined();
  }
  const combined = arrange('Lark', { known: [...known,person('Lark East'),person('Lark West')], here:[], away:[], cast,
    more:(part,n) => page('more '+part+' '+n) });
  expect(combined.map(one=>one.name)).toContain('more People 5');
  expect(combined).toHaveLength(5);
  expect(arrange('Lark', { known: [], here: [row(film('partial','A Lark',{backdrop:null,poster:null}))], away: [], cast })[0]?.id).toBe('credit-52');
});

describe('what an answer of the server becomes', () => {
  test('a film in the library, half way through', () => {
    const title = titleOf(film('a', 'Glass Harbour', { progress: 1500, watchlist: true }));
    expect(title).toMatchObject({ here: true, medium: 'watch', done: 0.25, left: 75, saved: true, asks: false, href: '/media/a', tall: '/a.jpg', wide: '/a-wide.jpg' });
    expect(noteOf(title)).toBe('1 hr 15 min left');
    expect(about(title)).toBe('Movie, 2020');
  });
  test('only a film or a series that is not here and is known on TMDB can be asked for', () => {
    expect(titleOf(film('a', 'A', { available: false })).asks).toBe(true);
    expect(titleOf(film('a', 'A', { available: false, kind: 'show' })).asks).toBe(true);
    expect(titleOf(film('a', 'A', { available: false, tmdbId: undefined })).asks).toBe(false);
    expect(titleOf(film('a', 'A', { available: false, kind: 'collection' })).asks).toBe(false);
  });
  test('something seen to the end is not half way, and a series says no minutes', () => {
    expect(titleOf(film('a', 'A', { progress: 1500, watched: true })).done).toBeUndefined();
    expect(titleOf(film('a', 'A', { kind: 'show', progress: 4, duration: 10 })).left).toBeUndefined();
  });
  test('an album goes by who made it, to its own page', () => {
    const title = titleOf({ id: 'm', kind: 'album', title: 'Slow Tide', href: '/music/work/m', captionSubtitle: 'June Alder', year: 2021 } as ShelfItem);
    expect(title).toMatchObject({ medium: 'listen', by: 'June Alder', here: false, href: '/music/work/m', asks: false, saved: undefined });
    expect(about(title)).toBe('June Alder, 2021');
  });
  test('the look outside is the very page when it is known, else a search', () => {
    expect(lookOf(titleOf(film('a', 'A', { kind: 'show' })))).toBe('https://www.themoviedb.org/tv/7');
    expect(lookOf(titleOf(film('a', 'A & B', { tmdbId: undefined })))).toBe('https://www.themoviedb.org/search?query=A%20%26%20B');
  });
  test('a friend who is not there has no dot', () => {
    const friend = { userId: 'u', username: 'harbour', avatar: null };
    expect(personOf({ ...friend, activityStatus: 'offline' })).toEqual({ id: 'u', name: 'harbour', art: undefined, on: 'Offline', status: undefined });
    expect(personOf({ ...friend, activityStatus: 'busy' }).status).toEqual({ label: 'Busy', tone: 'danger' });
  });
});

describe('the order', () => {
  const here = [row(film('far', 'The Old Harbour')), row(film('best', 'Harbour'))], away = [row(film('out', 'Harbour Lights', { available: false }))];
  test('the best one is big, then the rest, then what is not in the library under its own words', () => {
    const list = arrange('harbour', { known: [page('Library'), person('harbour-master')], here, away: [away], onward });
    expect(ids(list)).toEqual(['best', 'person-harbour-master', 'far', 'out', 'elsewhere']);
    expect(list.map(({ fit }) => fit)).toEqual(['banner', 'row', 'row', 'row', 'line']);
    expect(list.map(({ above }) => above)).toEqual([undefined, 'People', 'Movies', 'Movies not in your library', undefined]);
  });
  test('without a wide picture nothing is big', () => {
    expect(arrange('harbour', { known: [], here: [row(film('a', 'Harbour', { poster: '/a.jpg', backdrop: null }))].map((item) => ({ ...item, title: { ...item.title!, wide: '' } })), away: [] })[0]!.fit).toBe('row');
  });
  test('no more than three of a type, four people and three of a type from outside, and then the way to all of them', () => {
    const many = (count: number, more?: Partial<MediaView>) => Array.from({ length: count }, (_, i) => row(film(`${more ? 'x' : 't'}${i}`, `Tide ${i}`, more)));
    const list = arrange('tide', { known: Array.from({ length: 7 }, (_, i) => person(`tide${i}`)), here: many(9), away: [many(9, { available: false })], onward, more: (part, many, out) => ({ id: `more ${part} ${many}${out ? ' out' : ''}`, name: part, icon: 'film', kind: 'page' }) });
    expect(['title', 'person', 'outside'].map((kind) => list.filter((item) => item.kind === kind).length)).toEqual([4, 4, 4]);
    expect(ids(list).filter((id) => id.startsWith('more')).sort()).toEqual(['more Movies 8', 'more Movies 9 out', 'more People 7']);
  });
  test('every type stands on its own, the one with the best answer first', () => {
    const list = arrange('tide', { known: [], here: [row(film('film', 'Tide')), row(film('book', 'Tide Books', { kind: 'book' as MediaView['kind'] })), row(film('comic', 'Tide Comics', { kind: 'comic' as MediaView['kind'] })), row(film('more', 'Tide Turns')), row(film('show', 'The Tide', { kind: 'show' }))], away: [] });
    expect(list.map(({ id, above }) => [id, above])).toEqual([['film', undefined], ['book', 'Books'], ['comic', 'Comics'], ['more', 'Movies'], ['show', 'Shows']]);
  });
  test('a title the server found by another name stays, until something else is typed', () => {
    const other = [row(film('a', 'Glass Harbour'))];
    expect(ids(arrange('verre', { known: [], here: other, away: [] }))).toEqual(['a']);
    expect(ids(arrange('verre', { known: [], here: other, away: [], before: true }))).toEqual([]);
    expect(ids(arrange('gla', { known: [], here: other, away: [], before: true }))).toEqual(['a']);
  });
  test('what is not here comes one medium after the other, each by type, in the order it came in', () => {
    const out = (id: string, kind: string) => row(film(id, `Harbour ${id}`, { available: false, kind: kind as MediaView['kind'] }));
    const list = arrange('harbour', { known: [], here, away: [[out('comic', 'comic'), out('book', 'book')], [out('film', 'movie'), out('show', 'show')]] });
    expect(ids(list)).toEqual(['best', 'far', 'comic', 'book', 'film', 'show']);
    expect(list.slice(2).map(({ above }) => above)).toEqual(['Comics not in your library', 'Books not in your library', 'Movies not in your library', 'Shows not in your library']);
  });
  test('their own come before what is only there, but not before the very name, and a poor answer stays last', () => {
    const one = (id: string, title: string, mine: boolean): Item => { const item = row(film(id, title)); return { ...item, title: { ...item.title!, mine } }; };
    const all = [one('name', 'Glass Harbour', false), one('there', 'Glass Harbour Two', false), one('mine', 'The Glass Harbour', true), one('poor', 'Glass', true)];
    expect(ids(ranked(all, 'glass harbour'))).toEqual(['name', 'mine', 'there', 'poor']);
    expect(ids(ranked([page('Glass Harbour Page'), ...all], 'glass harbour'))[1]).toBe('page-Glass Harbour Page');
  });
  test('a page takes a whole line once it is found', () => {
    expect(arrange('lib', { known: [page('Library'), page('Discover')], here: [], away: [] })).toMatchObject([{ name: 'Library', fit: 'line' }]);
  });
  test('only a good answer is the big one', () => {
    const wide = (name: string): Item => row(film(name, name, { available: true }));
    expect(arrange('quill', { known: [], here: [wide('A Quiet Orbit')], away: [] })).toMatchObject([{ name: 'A Quiet Orbit', above: 'Movies' }]);
    expect(arrange('quite', { known: [], here: [wide('Quiet')], away: [] })[0]).toMatchObject({ fit: 'banner' });
  });
  test('every word has to be there, give or take a slip', () => {
    expect(matches('The Glass Harbour', 'har gla')).toBe(true);
    expect(matches('The Glass Harbour', 'harbuur')).toBe(true);
    expect(matches('The Glass Harbour', 'glass tide')).toBe(false);
  });
});

test('lines are as they stand on the screen', () => {
  expect(linesOf([{ fit: 'banner' }, { fit: 'half' }, { fit: 'half' }, { fit: 'line' }, { fit: 'half' }, { fit: 'half', above: 'Else' }])).toEqual([[0], [1, 2], [3], [4], [5]]);
});

describe('where to ask', () => {
  const variant = (more = {}) => ({ serverId: 1, requestable: true, available: false, requested: false, seasons: [], ...more });
  test('the usual quality comes before 4K, also at a later place', () => {
    expect(wayOf([{ id: 'one', name: 'One', variants: { standard: null, fourK: variant() } }, { id: 'two', name: 'Two', variants: { standard: variant(), fourK: null } }])).toMatchObject({ instanceId: 'two', is4k: false });
  });
  test('a season someone has or asked for is not open', () => {
    const seasons = [{ number: 0, requested: false, mine: false, available: false }, { number: 1, requested: false, mine: false, available: true }, { number: 2, requested: false, mine: false, available: false }];
    expect(wayOf([{ id: 'one', name: 'One', variants: { standard: variant({ seasons }), fourK: null } }])).toMatchObject({ seasons: [{ number: 1, open: false, says: 'Available' }, { number: 2, open: true }] });
  });
  test('nothing left to ask for, or nowhere to ask', () => {
    expect(wayOf([{ id: 'one', name: 'One', variants: { standard: variant({ requestable: false, requested: true }), fourK: null } }])).toBe('asked');
    expect(wayOf([])).toBe('closed');
  });
});

describe('the way back', () => {
  const at = (href: string): Step => ({ href, name: href, top: 0 }), on = (trail: Step[], from: string, to: string) => trailed(trail, at(from), to, ['/for-you', '/library', '/discover']);
  test('going on adds a step, and going to where you came from takes it away', () => {
    const one = on([], '/library?kind=movie', '/media/a');
    expect(one.map(({ href }) => href)).toEqual(['/library?kind=movie']);
    const two = on(one, '/media/a', '/media/b');
    expect(two.map(({ href }) => href)).toEqual(['/library?kind=movie', '/media/a']);
    expect(on(two, '/media/b', '/media/a')).toEqual(one);
  });
  test('a page the menu leads to is where every way starts, wherever you came from, and the same page is no step', () => {
    expect(on([at('/library'), at('/discover')], '/media/a', '/for-you')).toEqual([]);
    expect(on([], '/for-you', '/library')).toEqual([]);
    expect(on([at('/library')], '/media/a', '/discover')).toEqual([]);
    expect(on([at('/library')], '/media/a', '/media/a?tab=cast').map(({ href }) => href)).toEqual(['/library']);
  });
});

describe('a collection by the name people call it', () => {
  test('the word that only says what it is goes from the end', async () => {
    const { nameOf } = await import('../src/next/titles');
    expect(nameOf({ kind: 'collection', title: 'Night Ferry Collection' })).toBe('Night Ferry');
    expect(nameOf({ kind: 'collection', title: 'Night Ferry (Collection)' })).toBe('Night Ferry');
    expect(nameOf({ kind: 'collection', title: 'Night Ferry - Collection' })).toBe('Night Ferry');
    expect(nameOf({ kind: 'collection', title: 'Collection' })).toBe('Collection');
    expect(nameOf({ kind: 'collection', title: 'The Collection Agency Saga' })).toBe('The Collection Agency Saga');
    expect(nameOf({ kind: 'movie', title: 'The Collection' })).toBe('The Collection');
    expect(nameOf({ kind: 'movie', title: 'Night Ferry Collection' })).toBe('Night Ferry Collection');
  });
});

test('a theme with narrower ones in it answers to each of their names, never to one word of a longer name', () => {
  const queer: Item = { ...page('Queer'), fit: 'row', also: 'genre theme', names: searchWords('Queer') };
  for (const text of ['queer', 'quee', 'gay', 'Lesbian', 'lesbien', 'LGBTQ+', 'trans', 'gay romance', 'coming out', 'drag q', 'gay fr']) expect([text, answers(queer, text)]).toEqual([text, true]);
  for (const text of ['friend', 'teen', 'history', 'love', 'club', 'black', 'pride', 'girls', 'the friend', 'coming', 'music', 'romance', 'horror']) expect([text, answers(queer, text)]).toEqual([text, false]);
  expect(ids(arrange('gay', { known: [queer, page('Home')], here: [], away: [] }))).toEqual(['page-Queer']);
});

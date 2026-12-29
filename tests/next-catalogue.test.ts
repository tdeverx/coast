import { afterEach, describe, expect, mock, test } from 'bun:test';
import { compileModule } from 'svelte/compiler';
import * as v from 'valibot';
import { ratingInputSchema } from '../src/lib/core/ratings/service.server';
import { readingProgressInputSchema } from '../src/lib/core/reading/service.server';
import { gameSessionInputSchema, markGamePlayedSchema, playthroughInputSchema, playthroughUpdateSchema, startGameReplaySchema } from '../src/lib/games/model';
import type { GameActionState, WorkActionState, WorkList } from '../src/lib/media/work-actions';
import type { ShelfItem } from '../src/lib/ui/shelves/types';
import { any, before, books, games, music } from '../src/next/card/menu/catalogue-asks';
import { offersOf, type CatalogueKind, type Offers, type Standing, type Thing, type Viewer } from '../src/next/card/menu/catalogue-offers';
import { editionsOf, gameOf, nowOf, pagesOf, pastOfListen, pastOfReading, pastOfSession, readingStateOf, roundsOf, statusOf, thingOf, type GameDetail, type RoundRow } from '../src/next/card/menu/catalogue-shape';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const kinds: CatalogueKind[] = ['game', 'book', 'comic', 'volume', 'album', 'track', 'artist'];
const viewer = (more: Partial<Viewer> = {}): Viewer => ({ user: { role: 'user' }, capabilities: { playback: true, social: true, reader: true, presence: true, personalisation: true, gaming: true, books: true, comics: true, music: true } as never, experiments: { planning: true }, experimentalMusic: true, experimentalGaming: true, experimentalBooks: true, experimentalComics: true, experimentalParties: true, playbackSharing: true, ...more });
const thing = (kind: CatalogueKind, more: Partial<Thing> = {}): Thing => ({ id: id(1), kind, name: 'Night Ferry', workId: id(1), connectionId: id(2), available: true, ...more });
const given = (offers: Offers) => Object.entries(offers).filter(([, on]) => on).map(([what]) => what);
const game = (status: NonNullable<GameActionState['playthrough']>['status'], more: Partial<NonNullable<GameActionState['playthrough']>> = {}): GameActionState => ({ gameId: id(1), releaseDate: '2020-05-01', platforms: ['PC', 'Switch'], playthrough: { id: id(10), status, progressPercent: 40, repeat: false, platform: 'PC', ...more } });
const state = (more: Partial<WorkActionState> = {}): WorkActionState => ({ reasons: [], rating: null, queued: false, game: null, reading: null, ...more });
const checkin = (mode: 'timed' | 'manual') => ({ id: id(30), workId: id(1), mode, expiresAt: '2026-01-02T12:00:00.000Z' });

describe('what is offered', () => {
  test('nothing without an account, on someone else’s profile, or with only a library', () => {
    for (const kind of kinds) {
      expect(given(offersOf(viewer({ user: null }), thing(kind)))).toEqual([]);
      expect(given(offersOf(viewer(), thing(kind), {}, true))).toEqual([]);
      expect(given(offersOf(viewer({ user: { role: 'user', access: { libraryOnly: true } } }), thing(kind)))).toEqual([]);
    }
  });
  test('nothing of a medium that is switched off', () => {
    const off = { experimentalMusic: false, experimentalGaming: false, experimentalBooks: false, experimentalComics: false };
    for (const kind of kinds) expect(given(offersOf(viewer(off), thing(kind)))).toEqual([]);
  });
  test('the parts for an admin only to an admin', () => {
    for (const kind of kinds) { const mine = offersOf(viewer(), thing(kind)); expect([mine.admin, mine.metadata, mine.refresh, mine.taste]).toEqual([false, false, false, false]); }
    const admin = viewer({ user: { role: 'admin' } });
    expect(offersOf(admin, thing('game'))).toMatchObject({ admin: true, metadata: true, refresh: true, taste: true });
    expect(offersOf(admin, thing('book')).refresh).toBe(false);
  });
  test('what is switched off for everyone is gone, one by one', () => {
    const without = (what: string) => viewer({ capabilities: { ...viewer().capabilities, [what]: false } });
    expect(offersOf(viewer(), thing('track'))).toMatchObject({ play: true, react: true, recommend: true, checkIn: true, plan: true, party: true, link: true, shuffle: false });
    expect(offersOf(without('playback'), thing('album'))).toMatchObject({ play: false, shuffle: false });
    expect(offersOf(without('social'), thing('book'))).toMatchObject({ react: false, recommend: false, rate: true });
    expect(offersOf(without('presence'), thing('game')).checkIn).toBe(false);
    expect(offersOf(without('reader'), thing('comic'))).toMatchObject({ read: false, link: false });
    expect(offersOf(viewer({ experiments: { planning: false } }), thing('track'))).toMatchObject({ plan: false, party: false });
    expect(offersOf(viewer({ experimentalParties: false }), thing('track'))).toMatchObject({ plan: true, party: false });
    expect(offersOf(viewer({ playbackSharing: false }), thing('track')).link).toBe(false);
  });
  test('music Coast does not know yet is played or looked up, and that is all', () => {
    expect(given(offersOf(viewer(), thing('album', { workId: undefined }))).sort()).toEqual(['lookUp', 'play', 'shuffle', 'use']);
  });
  test('a volume opens its issues and its history', () => {
    expect(given(offersOf(viewer(), thing('volume', { workId: undefined }))).sort()).toEqual(['history', 'issues', 'use']);
  });
  test('books are not queued', () => { expect(kinds.filter((kind) => offersOf(viewer(), thing(kind)).queue)).toEqual(['game', 'album', 'track', 'artist']); });

  type Row = [what: string, kind: CatalogueKind, now: Standing, on: (keyof Offers)[], off: (keyof Offers)[]];
  const rows: Row[] = [
    ['a game you never played', 'game', { game: { ...game('planned'), playthrough: null } }, ['mark', 'markOnRelease', 'again', 'start'], ['progress', 'session', 'pause', 'resume', 'hide', 'show', 'past', 'endAgain']],
    ['a game you are in', 'game', { game: game('in-progress') }, ['progress', 'session', 'pause', 'hide', 'past', 'again'], ['resume', 'show', 'endAgain']],
    ['a paused game', 'game', { game: game('paused') }, ['resume', 'hide'], ['session', 'pause', 'show']],
    ['a dropped game', 'game', { game: game('dropped') }, ['show', 'again'], ['session', 'pause', 'hide']],
    ['a finished game', 'game', { game: game('completed') }, ['again', 'past'], ['session', 'pause', 'endAgain']],
    ['a replay', 'game', { game: game('in-progress', { repeat: true }) }, ['endAgain'], ['again']],
    ['a replay that is over', 'game', { game: game('completed', { repeat: true }) }, ['again'], ['endAgain']],
    ['a game that has to come out', 'game', { game: { ...game('planned'), releaseDate: '2999-01-01' } }, ['mark'], ['markOnRelease']],
    ['a book you never opened', 'book', { reading: null }, ['mark', 'progress'], ['again', 'unread', 'forget', 'pause', 'hide']],
    ['a book you are in', 'book', { reading: { state: 'reading', page: 3, totalPages: 9 } }, ['pause', 'hide', 'unread', 'forget'], ['again', 'resume']],
    ['a finished book', 'book', { reading: { state: 'completed', page: 9, totalPages: 9 } }, ['again', 'unread'], ['endAgain', 'pause']],
    ['a book once more', 'book', { reading: { state: 'reading', page: 0, totalPages: 9, rereadId: id(4) } }, ['endAgain'], ['again']],
    ['checked in by hand', 'track', { activeCheckin: checkin('manual') }, ['checkOut', 'finishCheckIn'], ['checkIn']],
    ['checked in by itself', 'track', { activeCheckin: checkin('timed') }, ['checkOut'], ['checkIn', 'finishCheckIn']],
  ];
  test.each(rows)('%s', (_, kind, now, on, off) => {
    const offers = offersOf(viewer(), thing(kind), now);
    expect(on.filter((what) => !offers[what])).toEqual([]);
    expect(off.filter((what) => offers[what])).toEqual([]);
  });
});

describe('what is sent', () => {
  const past = new Date('2024-03-04T10:00:00.000Z'), later = new Date('2999-01-01T00:00:00.000Z');
  test('games: what the server takes', () => {
    v.parse(playthroughInputSchema, games.start(id(1), { platform: 'PC', again: true }).body);
    v.parse(markGamePlayedSchema, JSON.parse(JSON.stringify(games.played(id(1), { platform: '', at: past }).body)));
    v.parse(startGameReplaySchema, JSON.parse(JSON.stringify(games.replay(id(1), { at: past }).body)));
    v.parse(playthroughUpdateSchema, games.turn(id(10), 'paused').body);
    v.parse(playthroughUpdateSchema, games.progress(id(10), 'in-progress', 55).body);
    v.parse(gameSessionInputSchema, JSON.parse(JSON.stringify(games.session(id(10), id(11), { minutes: 90, at: past, note: '' }).body)));
    expect(games.turn(id(10), 'completed')).toEqual({ path: `game-playthroughs/${id(10)}`, body: { status: 'completed' }, method: 'PATCH', said: 'Playthrough marked finished.' });
  });
  test('books: what the server takes', () => {
    const all = [books.state(id(1), 'paused'), books.progress(id(1), { state: 'reading', page: 4, pages: 9 }), books.progress(id(1), { state: 'reading', page: 4 }), books.done(id(1)), books.done(id(1), past), books.again(id(1)), books.again(id(1), past), books.end(id(1), id(5)), books.unread(id(1)), books.forget(id(1))];
    for (const { path, body } of all) { expect(path).toBe(`reading/${id(1)}/progress`); v.parse(readingProgressInputSchema, body); }
  });
  test('ratings: what the server takes', () => {
    for (const value of [0.5, 5, null]) v.parse(ratingInputSchema, any.rate(id(1), value).body);
    expect([any.rate(id(1), 4.5).said, any.rate(id(1), null).said]).toEqual(['Rated 4.5 stars.', 'Rating removed.']);
  });
  test('what cannot be right is not sent', () => {
    expect(() => before(later, 'reading')).toThrow('Choose a valid reading date in the past.');
    expect(() => before(new Date('no'), 'start')).toThrow('Choose a valid start date in the past.');
    expect(() => books.progress(id(1), { state: 'reading', page: 10, pages: 9 })).toThrow('cannot exceed');
    expect(() => games.session(id(1), id(2), { minutes: 0, at: past })).toThrow('1440');
    expect(() => games.progress(id(1), 'planned', 101)).toThrow('100');
    expect(() => any.link(id(1), { from: id(2), hours: 25 }, false)).toThrow('24');
  });
  test('each relationship goes through its own door', () => {
    expect((['collected', 'queued', 'watchlist', 'favourite'] as const).map((what) => any.keep(id(1), what, true).path)).toEqual([`collection/${id(1)}`, 'up-next', 'tracking', 'tracking']);
    expect(any.keep(id(1), 'favourite', false)).toEqual({ path: 'tracking', body: { mediaId: id(1), action: 'favourite', value: false }, said: 'Relationship removed. History is preserved.' });
  });
  test('a list takes it out again, a playlist takes it once more', () => {
    const list: WorkList = { id: id(7), name: 'Evenings', playlist: false, entries: [{ id: id(8), position: 0 }], count: 1 };
    expect(any.list(id(1), list)).toMatchObject({ method: 'DELETE', body: { entryId: id(8) } });
    expect(any.list(id(1), { ...list, playlist: true })).toEqual({ path: `lists/${id(7)}/items`, body: { mediaId: id(1) }, said: 'List updated.' });
    expect(any.list(id(1), { ...list, entries: [], count: 0 }).method).toBeUndefined();
  });
  test('music and links', () => {
    expect(music.log(id(1), id(9), { album: true })).toEqual({ path: `music/${id(1)}/log`, body: { batchId: id(9) }, said: 'Album logged.' });
    expect(any.link(id(1), { from: id(2), hours: 6 }, true).body).toEqual({ workId: id(1), connectionId: id(2), hours: 6, target: 'website' });
    expect(any.link(id(1), { from: id(2), hours: 6 }, false).body).toMatchObject({ videoCodec: 'h264', autoRevoke: false, trackProgress: false });
    expect(any.forgetPast('game', id(10), id(12)).path).toBe(`game-playthroughs/${id(10)}/sessions/${id(12)}`);
  });
});

const detail: GameDetail = {
  id: id(1), releaseDate: '2020-05-01', selectedVersionId: id(3), selectedVersion: { id: id(3), title: 'Night Ferry Remastered', platforms: ['PC', 'PS5'], releaseDate: '2022-06-01' },
  versions: [{ id: id(1), title: 'Night Ferry', platforms: ['PC', 'Switch'] }, { id: id(3), title: 'Night Ferry Remastered', platforms: ['PC', 'PS5'], catalogueFacts: { editionTitle: 'Remastered' } }, { id: id(4), title: 'Night Ferry Beta', platforms: [], variantKind: 'playtest' }, { id: id(5), title: 'Night Ferry Gold', platforms: ['PC'] }],
  catalogueFacts: { releaseDates: [{ platform: 'PS5', date: '2023-07-01' }] }, playthroughs: [],
};
const row = (n: number, status: RoundRow['status'], more: Partial<RoundRow> = {}): RoundRow => ({ id: id(n), platform: 'PC', status, progressPercent: 40, createdAt: '2025-01-01T00:00:00.000Z', ...more });

describe('what the menu shows', () => {
  test('only what you did yourself counts', () => {
    const now = nowOf(state({ rating: 4, queued: true, reasons: [{ relationship: 'watchlist', origin: 'direct' }, { relationship: 'collected', origin: 'jellyfin' }] }));
    expect(now).toMatchObject({ rating: 4, saved: true, collected: false, liked: false, queued: true, unknown: false });
    expect(nowOf(undefined, { unknown: true })).toMatchObject({ unknown: true, saved: false, rounds: [] });
  });
  test('words go to the server and back', () => {
    expect(statusOf).toEqual({ planned: 'planned', playing: 'in-progress', paused: 'paused', done: 'completed', dropped: 'dropped' });
    expect(readingStateOf).toEqual({ planned: 'planned', reading: 'reading', paused: 'paused', done: 'completed', dropped: 'dropped' });
  });
  test('the time through a game that is going on is newer than the list', () => {
    const all = roundsOf([row(10, 'planned'), row(11, 'completed')], game('in-progress', { progressPercent: 60 }));
    expect(all.map(({ state, done }) => [state, done])).toEqual([['playing', 60], ['done', 40]]);
    expect(all[0].since).toEqual(new Date('2025-01-01T00:00:00.000Z'));
    // Further down than the first page of the list.
    expect(roundsOf([row(11, 'completed')], game('paused')).map(({ id }) => id)).toEqual([id(10), id(11)]);
  });
  test('a replay since the day it began, and a dropped one', () => {
    const played = { ...detail, playthroughs: [{ id: id(10), repeat: true, startedAt: '2025-02-01T00:00:00.000Z', completedAt: null }, { id: id(11), repeat: false, startedAt: null, completedAt: '2024-02-01T00:00:00.000Z' }] };
    const now = nowOf(state({ game: game('in-progress', { repeat: true }) }), { rows: [row(10, 'in-progress'), row(11, 'completed')], detail: played });
    expect(now).toMatchObject({ round: id(10), replaying: true, watched: true, again: new Date('2025-02-01T00:00:00.000Z'), last: new Date('2024-02-01T00:00:00.000Z') });
    expect(nowOf(state({ game: game('dropped', { repeat: true }) }))).toMatchObject({ hidden: true, replaying: false, again: undefined });
  });
  test('another version starts without a time through it, on its own platforms', () => {
    const base = game('in-progress');
    expect(gameOf(base, detail, { edition: id(3) })).toEqual({ gameId: id(3), releaseDate: '2022-06-01', platforms: ['PC', 'PS5'], playthrough: null });
    expect(gameOf(base, detail, { edition: id(3), platform: 'PS5' })).toMatchObject({ releaseDate: '2023-07-01', platforms: ['PS5', 'PC'] });
    expect(gameOf(base, undefined, { platform: 'Switch' })).toMatchObject({ releaseDate: '2020-05-01', platforms: ['Switch', 'PC'] });
    expect(gameOf(null, detail)).toBeNull();
  });
  test('versions by what sets them apart', () => {
    expect(editionsOf(detail).map(({ label }) => label)).toEqual(['Original', 'Remastered', 'Playtest', 'Night Ferry Gold']);
  });
  test('where you are in a book', () => {
    expect(nowOf(state({ reading: { state: 'paused', page: 12, totalPages: null, hasBookmark: true } }))).toMatchObject({ page: 12, pages: undefined, reading: 'paused', paused: true, bookmark: true, watched: false });
    const again = nowOf(state({ reading: { state: 'reading', page: 1, totalPages: 9, rereadId: id(5) } }), { reread: { startedAt: '2025-03-01T00:00:00.000Z', completedAt: null } });
    expect(again).toMatchObject({ replaying: true, watched: true, again: new Date('2025-03-01T00:00:00.000Z') });
  });
  test('each time, and when nobody knows the day', () => {
    const when = '2025-01-01T00:00:00.000Z';
    expect(pastOfReading({ id: '1', state: 'reading', page: 4, totalPages: 9, occurredAt: when }).what).toBe('Reading · Page 4 of 9');
    expect(pastOfSession({ id: '1', minutesPlayed: 45, playedAt: when, note: null })).toEqual({ id: '1', what: '45 minutes played', when: new Date(when), note: undefined });
    const heard = [pastOfListen({ id: '1', title: 'One', occurredAt: when, dateKnown: false }), pastOfListen({ id: '2', title: 'Two', occurredAt: when })];
    expect(heard[0].when).toBeUndefined();
    expect(nowOf(state(), { past: heard }).last).toEqual(new Date(when));
  });
  test('checked in', () => { expect(nowOf(state({ activeCheckin: checkin('manual') })).checkedIn).toMatchObject({ id: id(30), manual: true }); });
  test('which cards it is for', () => {
    const card = (kind: string, more = {}) => ({ id: 'x', kind, title: 'Night Ferry', href: `/media/${id(1)}`, workId: id(1), ...more }) as unknown as ShelfItem;
    expect(thingOf(card('album', { connectionId: id(2), available: true }))).toMatchObject({ kind: 'album', name: 'Night Ferry', workId: id(1), connectionId: id(2), available: true });
    expect(thingOf(card('collection', { id: `reading-group:${id(6)}`, href: `/media/reading-collection/${id(6)}` }))?.kind).toBe('volume');
    expect([thingOf(card('collection')), thingOf(card('movie')), thingOf({ id: 'x', kind: 'movie', title: 'x' } as unknown as ShelfItem)]).toEqual([undefined, undefined, undefined]);
    expect(pagesOf(thing('volume', { workId: undefined, href: '/media/reading-collection/a' }))).toEqual({ issues: '/media/reading-collection/a?section=issues', history: '/media/reading-collection/a?section=activity&relationship=consumed' });
    expect(pagesOf(thing('game')).history).toBe(`/media/${id(1)}?section=activity&relationship=consumed`);
  });
});

// The class itself, with a Coast that answers what a test tells it to.
type Sent = { path: string; body?: unknown; method: string };
const coast = { sent: [] as Sent[], answer: (_: Sent): unknown => ({}) };
const call = async (path: string, body?: unknown, method = 'POST') => { const one = { path, body, method }; coast.sent.push(one); return coast.answer(one); };
const root = new URL('../', import.meta.url);
Object.assign(globalThis, { nextCatalogueCoast: { api: call, change: call, refreshAfterChange: async () => {}, message: (cause: unknown) => (cause as Error).message, ApiError: class extends Error { constructor(why: string, public status: number) { super(why); } } } });
const asked = { now: undefined as { run: () => void } | undefined };
Object.assign(globalThis, { nextCatalogueAsker: asked });
const url = (code: string) => `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
const client = url('const all = globalThis.nextCatalogueCoast; export const { api, change, refreshAfterChange, message, ApiError } = all;');
/** The question before stars go is the real one, with a place to put it that a test can look at. */
const unrate = url(new Bun.Transpiler({ loader: 'ts' }).transformSync(await Bun.file(new URL('src/next/together/unrate.ts', root)).text())
  .replace(/(['"])#lib\/ui\/client\.js\1/, JSON.stringify(client)).replace(/(['"])\.\.\/ask\.svelte\1/, JSON.stringify(url('export const asker = globalThis.nextCatalogueAsker;'))));
async function built() {
  const source = await Bun.file(new URL('src/next/card/menu/catalogue.svelte.ts', root)).text();
  const elsewhere: Record<string, string> = { '#lib/ui/client.js': client, './changed.svelte': url('export const changed = { set() {} };'), '#lib/ui/controls/menu-read-retry.js': url('export const retryMenuRead = (read) => read();'), '../../notes/told': url('export const told = { failed() {} };'), '../../together/unrate': unrate };
  const at = (what: string) => elsewhere[what] ?? (what.startsWith('./') ? new URL(`src/next/card/menu/${what.slice(2)}.ts`, root).href : what.startsWith('#lib/') ? new URL(`src/lib/${what.slice(5).replace(/\.js$/, '.ts')}`, root).href : import.meta.resolve(what));
  const code = compileModule(new Bun.Transpiler({ loader: 'ts' }).transformSync(source), { filename: 'catalogue.svelte.js', generate: 'client' }).js.code;
  return (await import(url(code.replace(/(from\s+|import\s+)(['"])([^'"]+)\2/g, (_, word, __, what) => `${word}${JSON.stringify(at(what))}`)))) as typeof import('../src/next/card/menu/catalogue.svelte');
}
const { Catalogue } = await built();
const writes = () => coast.sent.filter(({ method }) => method !== 'GET');
afterEach(() => { coast.sent = []; coast.answer = () => ({}); asked.now = undefined; });
/** Answers reads with `now`, and anything else with `then`. */
const answers = (now: Partial<WorkActionState>, then: (sent: Sent) => unknown = () => ({})) => {
  coast.answer = (sent) => (sent.method !== 'GET' ? then(sent) : sent.path.startsWith('collection/') ? state(now) : sent.path.includes('playthroughs?') ? { items: [], hasMore: false } : sent.path.startsWith('games/') ? detail : sent.path.includes('/history') ? { items: [], pages: 1 } : {});
};

describe('the menu itself', () => {
  test('reads once, then does what is asked and reads again', async () => {
    answers({ rating: 3 });
    const menu = new Catalogue(thing('book'), { viewer });
    expect(menu.ready).toBe(false);
    expect(await menu.load()).toBe(true);
    expect(menu.now.rating).toBe(3);
    expect(await menu.rate(4)).toEqual({ ok: true, said: 'Rated 4 stars.' });
    expect(await menu.rate(0)).toEqual({ ok: true, said: 'Rating removed.' });
    expect(writes().map(({ body }) => body)).toEqual([{ mediaId: id(1), value: 4 }, { mediaId: id(1), value: null }]);
    expect(coast.sent.filter(({ path }) => path === `collection/${id(1)}`)).toHaveLength(3);
    expect(menu.busy).toBe(false);
  });
  test('stars that have words with them only go after a yes', async () => {
    answers({ rating: 3 });
    const read = coast.answer, said = (word: object) => (sent: Sent) => (sent.path.startsWith('social/words') ? { workId: id(1), words: [{ kind: 'review', mine: true, body: 'Loved it.', ...word }] } : read(sent));
    const menu = new Catalogue(thing('book'), { viewer });
    coast.answer = said({});
    expect(await menu.rate(0)).toEqual({ ok: false, why: '' });
    expect(writes()).toEqual([]);
    asked.now!.run();
    await Bun.sleep(0);
    expect(writes().map(({ body }) => body)).toEqual([{ mediaId: id(1), value: null }]);
    asked.now = undefined;
    for (const word of [{ body: '' }, { mine: false }, { kind: 'comment' }]) {
      coast.answer = said(word);
      expect((await menu.rate(0)).ok).toBe(true);
    }
    expect(asked.now).toBeUndefined();
  });
  test('stars stay when Coast cannot say whether words go with them', async () => {
    coast.answer = (sent) => { if (sent.path.startsWith('social/words')) throw new Error('Coast is busy.'); return {}; };
    const menu = new Catalogue(thing('book'), { viewer });
    expect(await menu.rate(0)).toEqual({ ok: false, why: 'Coast is busy.' });
    expect(writes()).toEqual([]);
  });
  test('finds out what it is about before it changes it, and goes on with what was made', async () => {
    answers({ game: game('completed') }, () => ({ id: id(20) }));
    const menu = new Catalogue(thing('game'), { viewer });
    expect(await menu.replay()).toEqual({ ok: true, said: 'Replay started. Earlier playthroughs are kept.' });
    expect(writes()).toEqual([{ path: `games/${id(1)}/replay`, body: { platform: 'PC', startedAt: undefined }, method: 'POST' }]);
    expect(coast.sent.map(({ path }) => path)).toContain(`collection/${id(1)}?playthrough=${id(20)}`);
  });
  test('says why it did not work, and a session tried again is the same one', async () => {
    let down = true;
    answers({ game: game('in-progress') }, () => { if (down) throw new Error('Coast is busy.'); return {}; });
    const menu = new Catalogue(thing('game'), { viewer }), session = { minutes: 30, at: new Date('2025-01-01T00:00:00.000Z') };
    expect(await menu.session(session)).toEqual({ ok: false, why: 'Coast is busy.' });
    down = false;
    expect((await menu.session(session)).ok).toBe(true);
    await menu.session(session);
    const ids = writes().map(({ body }) => (body as { id: string }).id);
    expect(ids[0]).toBe(ids[1]);
    expect(ids[2]).not.toBe(ids[1]);
    expect(await menu.session({ ...session, minutes: 0 })).toMatchObject({ ok: false, why: expect.stringContaining('1440') });
  });
  test('something saved stays saved when reading again fails', async () => {
    let reads = 0;
    answers({});
    const first = coast.answer;
    coast.answer = (sent) => { if (sent.path.startsWith('collection/') && ++reads > 1) throw new Error('Gone.'); return first(sent); };
    const menu = new Catalogue(thing('book'), { viewer });
    await menu.load();
    expect(await menu.save(true)).toEqual({ ok: true, said: 'Saved to Collection.' });
    expect(menu.failed).toBe('Saved. Actions could not refresh; reopen or retry loading them.');
  });
  test('picks another version and what is done next is about that', async () => {
    answers({ game: game('in-progress') }, () => ({ id: id(21) }));
    const menu = new Catalogue(thing('game'), { viewer });
    await menu.load();
    await menu.pickEdition(id(3));
    expect(menu.now).toMatchObject({ edition: id(3), round: undefined, platform: 'PC' });
    menu.pickPlatform('PS5');
    expect(menu.release).toEqual(new Date('2023-07-01T00:00:00.000Z'));
    await menu.start();
    expect(writes()).toEqual([{ path: `games/${id(3)}/playthroughs`, body: { platform: 'PS5', repeat: false, status: 'in-progress' }, method: 'POST' }]);
  });
  test('looks music up first', async () => {
    answers({});
    const rest = coast.answer;
    coast.answer = (sent) => (sent.path.startsWith('providers/') ? { item: { workId: id(9) } } : rest(sent));
    const onplay = mock(() => {}), menu = new Catalogue(thing('album', { id: 'a/b', workId: undefined }), { viewer, onplay });
    expect(menu.now.unknown).toBe(true);
    expect((await menu.lookUp()).ok).toBe(true);
    expect(coast.sent[0].path).toBe(`providers/${id(2)}/music/a%2Fb`);
    expect([menu.now.unknown, menu.thing.workId, menu.can.lookUp]).toEqual([false, id(9), false]);
    menu.play(true);
    expect(onplay).toHaveBeenCalledWith(menu.thing, { shuffle: true });
  });
  test('an artist is checked in to by a track, or says there is none', async () => {
    answers({});
    const rest = coast.answer;
    let tracks = [{ id: id(40), title: 'First' }];
    coast.answer = (sent) => (sent.path.startsWith('social/checkins/tracks') ? { items: tracks, hasMore: false, activeCheckin: null } : rest(sent));
    expect(await new Catalogue(thing('artist'), { viewer }).checkIn()).toEqual({ ok: true, said: 'Checked in.' });
    expect(writes()[0].body).toEqual({ workId: id(40), artistWorkId: id(1) });
    tracks = [];
    expect(await new Catalogue(thing('artist'), { viewer }).checkIn()).toEqual({ ok: false, why: 'No known tracks to check in to.' });
  });
  test('the lists come a page at a time', async () => {
    answers({});
    const rest = coast.answer, list = (n: number) => ({ id: id(n), name: `List ${n}`, playlist: false, entries: [], count: 0 });
    coast.answer = (sent) => (sent.path.includes('/lists?') ? { items: [list(sent.path.includes('page=1') ? 1 : 2)], page: 1, pages: 2, total: 2 } : rest(sent));
    const menu = new Catalogue(thing('comic'), { viewer });
    await menu.loadLists();
    expect(menu.lists.more).toBe(true);
    await menu.loadLists();
    expect(menu.lists.items.map(({ name }) => name)).toEqual(['List 1', 'List 2']);
    expect(menu.lists.more).toBe(false);
    expect(coast.sent[0].path).toBe(`collection/${id(1)}/lists?page=1&reading=true`);
  });
});

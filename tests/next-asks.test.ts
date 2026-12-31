import { afterEach, beforeEach, expect, test } from 'bun:test';
import type { SubtitleResult } from '#lib/playback/subtitles.js';
import * as words from '../src/next/card/asks/words';
import { compileRunes, moduleUrl, resourceUrl } from './fixtures/ui-script';

const now = new Date(2026, 11, 25, 21, 0);

test('a plan starts this evening, or tomorrow once that has passed, and only within what the server takes', () => {
  expect(words.evening(new Date(2026, 11, 25, 12))).toEqual({ date: '2026-12-25', time: '20:30' });
  expect(words.evening(now)).toEqual({ date: '2026-12-26', time: '20:30' });
  expect(words.planWrong(new Date('nothing'), now, [])).toBe('Choose a date and a time.');
  expect(words.planWrong(new Date(2026, 11, 25, 20), now, [])).toBe('Choose a time that is still to come.');
  expect(words.planWrong(new Date(2027, 11, 26), now, [])).toBe('Plan within the next year.');
  expect(words.planWrong(new Date(2026, 11, 26), now, Array.from({ length: 21 }, String))).toBe('Choose up to 20 friends.');
  expect(words.planWrong(new Date(2026, 11, 26), now, ['a'])).toBeUndefined();
  const at = new Date(2026, 11, 26, 20, 30);
  expect(words.planBody('w', at, false, ['a'])).toEqual({ workId: 'w', startsAt: at.toISOString(), party: false, friends: [] });
  expect(words.planBody('w', at, true, ['a']).friends).toEqual(['a']);
});

test('a link only sends what its kind can do', () => {
  const set = { source: 's', hours: '6', codec: 'hevc' as const, after: true, track: true, signed: true };
  expect(words.linkBody('w', 'film', 'vrchat', set)).toEqual({ workId: 'w', connectionId: 's', hours: 6, target: 'vrchat', videoCodec: 'hevc', autoRevoke: true, trackProgress: true });
  expect(words.linkBody('w', 'film', 'website', set).videoCodec).toBe('h264');
  expect(words.linkBody('w', 'track', 'vrchat', set)).toEqual({ workId: 'w', connectionId: 's', hours: 6, target: 'website', videoCodec: 'h264', autoRevoke: true, trackProgress: false, page: 'next', signed: true });
  expect(words.linkBody('w', 'book', 'vrchat', set)).toEqual({ workId: 'w', connectionId: 's', hours: 6, target: 'website', page: 'next', signed: true });
  // Together from a time on: later today, or else tomorrow. A song has nothing to watch.
  const now = new Date(2026, 11, 26, 20), later = (hours: number, day = 26) => new Date(2026, 11, day, hours).toISOString();
  expect(words.linkBody('w', 'film', 'website', { ...set, together: '21:00' }, now)).toMatchObject({ together: true, startsAt: later(21) });
  expect(words.linkBody('w', 'film', 'website', { ...set, together: '19:00' }, now)).toMatchObject({ startsAt: later(19, 27) });
  expect(words.linkBody('w', 'track', 'website', { ...set, together: '21:00' }, now)).not.toHaveProperty('together');
  expect(words.linkBody('w', 'film', 'vrchat', { ...set, together: '21:00' }, now)).not.toHaveProperty('together');
});

test('an empty line goes back to the providers, and locks nobody touched stay', () => {
  const written = words.writtenOf({ override: { title: 'Night Ferry', overview: null }, locks: ['genres'] });
  expect(words.writtenBody({ ...written, locks: words.locked(written.locks, 'title', true) })).toEqual({ values: { title: 'Night Ferry', overview: null, posterPath: null, backdropPath: null }, locks: ['genres', 'title'] });
  expect(words.locked(['title', 'genres'], 'title', false)).toEqual(['genres']);
});

test('a taste score is asked for as the classic dialog does, and says what it adds up from', () => {
  expect(words.tastePath('w', 'film', false)).toBe('profile/taste-match?workId=w&breakdown=true');
  expect(words.tastePath('w', 'collection', true)).toBe('admin/taste-score?workId=w&group=collection');
  expect(words.tastePath('reading-group:w', 'volume', true)).toBe('admin/taste-score?workId=w&group=reading-group');
  const signal = { id: 'g', dimension: 'genres', name: 'Drama', contribution: 3.14, works: 1, rated: 2, affinity: 80.4 };
  const match = { root: 'w', withheld: false, pending: false, score: 82, confidence: 60, native: 70, rule: 'exact-team', reason: 'From history', base: 50, signals: [signal, { ...signal, id: 'h', name: 'War', contribution: -4 }] } as unknown as words.Match;
  expect(words.partsOf(match, 'film').map(({ label, value }) => [label, value])).toEqual([['Starts at', '50%'], ['Drama', '+3.1'], ['War', '−4'], ['Before adjustment', '70%']]);
  expect(words.partsOf(match, 'film')[1]!.line).toBe('Genres · 1 title · 2 rated · 80% affinity');
  expect(words.madeFrom(match)).toEqual([{ id: 'sure', label: 'How sure', value: '60%' }]);
  const set: words.Match = { score: 71, members: { total: 40, sampled: 24, matched: 20 }, breakdown: { average: 68.25, bonus: 3, watched: 1, titles: [{ id: 'a', title: 'Low Sun', score: null, confidence: null }] } };
  expect(words.partsOf(set, 'collection').map(({ value }) => value)).toEqual(['68.3%', '+3']);
  expect(words.madeFrom(set)[0]).toMatchObject({ value: '20 of 24', line: 'Picked from 40' });
  expect(words.sampledOf(set)).toEqual([{ id: 'a', label: 'Low Sun', value: 'No match', line: undefined }]);
  expect(words.unscored(null, 'film')).toStartWith('Coast needs more');
});

test('each kind of history says what happened, and is taken out where it stands', () => {
  const seen = { eventId: 'e', title: 'Pilot', kind: 'episode' as const, seasonNumber: 2, episodeNumber: 4, action: 'watch' as const, dateKnown: false, watchedAt: '2026-01-02T10:00:00.000Z', source: 'playback', rewatched: false };
  const of = (whole: boolean) => words.screened({ page: 1, pages: 1, items: [seen] }, whole).items[0]!;
  expect([of(false).what, words.pastLine(of(false))]).toEqual(['Watched', 'Date unknown · Coast']);
  expect([of(true).what, words.pastLine(of(true))]).toEqual(['Pilot', 'Date unknown · Coast · Season 2, episode 4 · Watched']);
  expect(words.opened({ page: 1, pages: 1, items: [{ id: 'r', state: 'reading', page: 84, totalPages: 212, occurredAt: seen.watchedAt }] }).items[0]!.what).toBe('Reading · Page 84 of 212');
  expect(words.removalsOf('screen', 'm', ['e', 'f'], 'then')).toEqual([{ path: 'media/m/history', body: { eventIds: ['e', 'f'], all: false, excludedIds: [], expectedCount: 2, before: 'then' } }]);
  expect(words.removalsOf('game', 'p', ['e', 'f'], '').map(({ path }) => path)).toEqual(['game-playthroughs/p/sessions/e', 'game-playthroughs/p/sessions/f']);
  expect(words.removalsOf('reading', 'b', ['e'], '')).toEqual([{ path: 'reading/b/history/e', body: {} }]);
  expect([1, 3].map((removed) => words.removedSays('music', { removed }))).toEqual(['History entry removed. Current progress is preserved.', '3 history entries removed. Current progress is preserved.']);
  expect(words.removedSays('screen', { removed: 1, queued: 2 })).toBe('Removed 1 entry from history. Connected-service updates queued.');
});

const found = (id: string, more: Partial<SubtitleResult> = {}): SubtitleResult => ({ id, ticket: `ticket-${id}`, name: `Release.${id}`, exact: false, ...more });
test('a search is narrowed by its name, by fit and by what is forced', () => {
  const all = [found('one', { exact: true }), found('two', { forced: true, format: 'srt', downloads: 1200 })];
  const ids = (by: Partial<Parameters<typeof words.narrowed>[1]>) => words.narrowed(all, { name: '', exact: false, spoken: false, ...by }).map(({ id }) => id);
  expect([ids({}), ids({ name: ' TWO ' }), ids({ exact: true }), ids({ spoken: true })]).toEqual([['one', 'two'], ['two'], ['one'], ['one']]);
  expect(words.subtitleLine(all[1]!)).toBe('SRT · Forced · 1,200 downloads');
  expect(words.subtitlesPath('m', { edition: undefined, editionName: 'Final Cut' })).toBe('media/m/subtitles?editionName=Final+Cut');
});

// What asks the server, with a server that answers what a test says.
type Call = { path: string; body?: Record<string, unknown>; method: string };
const clientUrl = moduleUrl(`
  export const calls = []; export const server = { answer: () => { throw new Error('No answer') } };
  export class ApiError extends Error { constructor(text, status) { super(text); this.status = status; } }
  export const message = (error) => error.message;
  export const api = async (path, body, method = 'POST') => { calls.push({ path, body, method }); return server.answer({ path, body, method }); };
  export const change = api;
  export const changeMany = async (steps, _body, method, { onApplied } = {}) => { const all = []; for (const { path, body } of steps) { all.push(await api(path, body, method)); onApplied?.(all.length - 1); } return all; };
`);
const routeUrl = moduleUrl(`export const page = { data: { user: { id: 'me' } } };`);
const keptUrl = moduleUrl(compileRunes(`
  let kept = $state.raw({});
  export const about = $state({ edition: {} });
  export const all = () => kept, clear = () => { kept = {}; about.edition = {}; };
  export const rememberSubtitle = (id, edition, choice) => { kept = { ...kept, [id + JSON.stringify(edition)]: choice }; };
  export const pendingSubtitle = (id, edition) => kept[id + JSON.stringify(edition)];
`));
const load = async (file: string) => {
  const path = new URL(`../src/next/card/asks/${file}`, import.meta.url);
  return import(moduleUrl(compileRunes((await Bun.file(path).text())
    .replaceAll('$app/state', routeUrl).replaceAll('#lib/ui/client.js', clientUrl).replaceAll('#lib/ui/resource.svelte.js', resourceUrl)
    .replaceAll('#lib/playback/subtitle-selection.svelte.js', keptUrl).replaceAll('#lib/playback/subtitles.js', import.meta.resolve('../src/lib/playback/subtitles'))
    .replaceAll('#lib/ui/controls/menu-read-retry.js', moduleUrl('export const retryMenuRead = (read) => read();'))
    .replaceAll("'./words'", `'${import.meta.resolve('../src/next/card/asks/words')}'`))));
};
const { calls, server, ApiError } = await import(clientUrl) as { calls: Call[]; server: { answer: (call: Call) => unknown }; ApiError: new (text: string, status: number) => Error };
const kept = await import(keptUrl) as { about: { edition: words.Edition }; all: () => Record<string, unknown>; clear: () => void };
const { Subtitles } = await load('subtitles.svelte.ts') as typeof import('../src/next/card/asks/subtitles.svelte');
const { History } = await load('history.svelte.ts') as typeof import('../src/next/card/asks/history.svelte');
beforeEach(() => { calls.length = 0; kept.clear(); });
afterEach(() => { server.answer = () => { throw new Error('No answer'); }; });

const source = { availabilityId: 'a', sourceId: 's' }, options = { tracks: [{ index: 2, label: 'English' }], preferred: 'nl', version: 'Original', scope: 'scope', source };
const subtitles = (said: string[] = []) => new Subtitles({ id: () => 'm', edition: () => ({}), said: (text) => said.push(text) });

test('subtitles are asked for once, found per language, and the one that is fetched is chosen', async () => {
  const said: string[] = [], now = subtitles(said);
  server.answer = ({ method, body }) => (method === 'GET' ? options : body!.language ? [found('one')] : { tracks: [...options.tracks, { index: 5, label: 'Dutch' }], index: 5, source });
  await Promise.all([now.open(), now.open()]);
  expect(calls).toHaveLength(1);
  expect([now.languages[0]!.code, now.searchable, now.selected]).toEqual(['nl', true, undefined]);
  now.select(-1);
  expect([now.selected, kept.all()['m{}']]).toEqual([-1, { ...source, index: -1 }]);
  await now.look('nl'); await now.look('nl');
  expect(calls.slice(1)).toEqual([{ path: 'media/m/subtitles?', body: { language: 'nl', scope: 'scope' }, method: 'POST' }]);
  const one = now.results![0]!;
  await now.download(one);
  expect(calls.at(-1)!.body).toEqual({ ticket: 'ticket-one' });
  expect([now.selected, now.tracks.length, now.has(one), said]).toEqual([5, 2, true, ['Subtitle added and selected.']]);
  // Still there, so it is only chosen again.
  now.select(-1); await now.download(one);
  expect([calls.length, now.selected]).toEqual([3, 5]);
});

test('a menu that closes lets go of a search, unless the dialog is there', async () => {
  const now = subtitles();
  server.answer = ({ method }) => (method === 'GET' ? options : new Promise(() => {}));
  await now.open(); void now.look('fr'); await Bun.sleep(0);
  expect(now.searching).toBe(true);
  const letGo = now.hold(); now.close(); now.leave('fr');
  expect(now.searching).toBe(true);
  letGo();
  expect([now.searching, now.language]).toEqual([false, undefined]);
});

test('what went wrong is said, and asked again the next time', async () => {
  const said: string[] = [], now = subtitles(said);
  await now.open();
  expect([now.failed, now.busy]).toEqual(['No answer', false]);
  server.answer = ({ method, body }) => { if (method === 'GET') return options; if (body!.language) return [found('one')]; throw new Error('Not today'); };
  await now.look('nl');
  await now.download(now.results![0]!);
  expect([now.refused, said, now.selected, now.downloading]).toEqual(['Not today', ['Not today'], undefined, undefined]);
});

test('a subtitle that takes long is switched on when it is there, unless another one was chosen or the film changed', async () => {
  let waits = 1, during = () => {};
  kept.about.edition = { index: -1, session: 'one', film: 'm' } as never;
  const plays = kept.about.edition as unknown as { index: number; session: string; film: string };
  const said: string[] = [], given: { index: number; tracks: { url?: string }[] }[] = [];
  const now = new Subtitles({ id: () => plays.film, edition: () => ({}), said: (text) => said.push(text),
    now: { path: () => `playback/${plays.session}/subtitles`, index: () => plays.index, choose: (to) => { plays.index = to; }, added: (added) => { given.push(added); plays.index = added.index; } } });
  const track = { index: 5, label: 'Dutch', fingerprint: 'f' };
  server.answer = ({ path, method, body }) => {
    if (method === 'GET') return { ...options, tracks: [{ ...track, url: path }] };
    if (body!.language) return [found('one')];
    if (waits-- > 0) return { waiting: true };
    during(); return { tracks: [{ ...track, url: 'old' }], index: 5 };
  };
  const get = async () => { given.length = 0; said.length = 0; waits = 1; await now.download({ ...found('one'), id: crypto.randomUUID() }); };
  await get();
  expect(calls.map(({ path, body }) => [path, body])).toEqual([['playback/one/subtitles', { ticket: 'ticket-one' }], ['playback/one/subtitles', { ticket: 'ticket-one', waiting: true }]]);
  expect([plays.index, said]).toEqual([5, ['Subtitle added and selected.']]);
  plays.index = -1; during = () => { plays.index = 2; }; await get();
  expect([plays.index, given[0]!.index, said]).toEqual([2, 2, ['Subtitle added.']]);
  // Another sound track: the same film from another address.
  plays.index = -1; during = () => { plays.session = 'two'; }; await get();
  expect([plays.index, given[0]!.tracks[0]!.url]).toEqual([5, 'playback/two/subtitles']);
  // The next episode has nothing to do with it, and can have its own meanwhile.
  plays.index = -1; during = () => { plays.session = 'three'; plays.film = 'n'; expect(now.downloading).toBeUndefined(); }; await get();
  expect([plays.index, given, said]).toEqual([-1, [], []]);
});

test('another version does not show the subtitles of the one before', async () => {
  const now = new Subtitles({ id: () => 'm', edition: () => kept.about.edition });
  server.answer = () => options;
  await now.open(); now.select(2);
  expect([now.tracks.length, now.selected]).toEqual([1, 2]);
  kept.about.edition = { edition: '4K' };
  expect([now.tracks.length, now.selected]).toEqual([0, undefined]);
  await now.open();
  expect([calls.at(-1)!.path, now.tracks.length]).toEqual(['media/m/subtitles?edition=4K', 1]);
});

test('taking something out reads what is left again, from when the server read it', async () => {
  const entry = (id: string) => ({ eventId: id, title: 'Night Ferry', kind: 'movie', watchedAt: '2026-01-02T10:00:00.000Z', source: 'trakt', rewatched: false });
  let left = ['a', 'b', 'c'], read = 0;
  const said: string[] = [], history = new History('m', 'film', undefined, (text) => said.push(text));
  server.answer = ({ path, method, body }) => {
    if (method === 'DELETE') { left = left.filter((id) => id !== (body!.eventIds as string[])[0]); return { removed: 1, queued: 0 }; }
    const at = Number(new URLSearchParams(path.split('?')[1]).get('page') ?? 1), activity = { items: left.slice(at * 2 - 2, at * 2).map(entry), page: at, pages: Math.max(1, Math.ceil(left.length / 2)) };
    return path.startsWith('media/details') ? { data: { activity, historySnapshot: `read ${++read}` } } : activity;
  };
  await history.next();
  expect([history.all.map(({ id }) => id), history.more]).toEqual([['a', 'b'], true]);
  await history.next();
  expect(history.all).toHaveLength(3);
  await history.remove([history.all[0]!]);
  await Bun.sleep(5);
  expect(calls.find(({ method }) => method === 'DELETE')!.body!.before).toBe('read 1');
  expect([history.all.map(({ id }) => id), history.more, read, said]).toEqual([['b', 'c'], false, 2, ['Removed 1 entry from history.']]);
  server.answer = ({ method }) => { if (method === 'DELETE') throw new ApiError('History changed.', 409); return { data: { activity: { items: [entry('c')], page: 1, pages: 1 }, historySnapshot: 'later' } }; };
  await history.remove([history.all[0]!]);
  await Bun.sleep(5);
  expect([history.refused, history.all.map(({ id }) => id)]).toEqual(['History changed.', ['c']]);
});

test('several go in one, and everything is there before all of it is ticked', async () => {
  let left = ['a', 'b', 'c', 'd', 'e'];
  const said: string[] = [], history = new History('m', 'film', undefined, (text) => said.push(text));
  server.answer = ({ path, method, body }) => {
    if (method === 'DELETE') { const { eventIds } = body as { eventIds: string[] }; left = left.filter((id) => !eventIds.includes(id)); return { removed: eventIds.length, queued: 1 }; }
    const at = Number(new URLSearchParams(path.split('?')[1]).get('page') ?? 1), activity = { items: left.slice(at * 2 - 2, at * 2).map((id) => ({ eventId: id, title: 'Night Ferry', kind: 'movie', watchedAt: '2026-01-02T10:00:00.000Z', source: 'trakt', rewatched: false })), page: at, pages: Math.max(1, Math.ceil(left.length / 2)) };
    return path.startsWith('media/details') ? { data: { activity, historySnapshot: 'then' } } : activity;
  };
  await history.next();
  expect([await history.whole(), history.all.length, history.more]).toEqual([true, 5, false]);
  await history.remove(history.all.slice(1)); await Bun.sleep(5);
  expect(calls.filter(({ method }) => method === 'DELETE').map(({ body }) => body)).toEqual([{ eventIds: ['b', 'c', 'd', 'e'], all: false, excludedIds: [], expectedCount: 4, before: 'then' }]);
  expect([history.all.map(({ id }) => id), said]).toEqual([['a'], ['Removed 4 entries from history. Connected-service updates queued.']]);
});
test('one after the other, what went before one was refused stays gone', async () => {
  let left = ['a', 'b', 'c'];
  const said: string[] = [], history = new History('t', 'track', undefined, (text) => said.push(text));
  server.answer = ({ path, method }) => {
    if (method === 'DELETE') { const id = path.split('/').at(-1)!; if (id === 'b') throw new Error('Not today'); left = left.filter((one) => one !== id); return { removed: true }; }
    return { items: left.map((id) => ({ id, title: 'Tide', occurredAt: '2026-01-02T10:00:00.000Z', dateKnown: true, source: 'coast' })), page: 1, pages: 1 };
  };
  await history.next(); await history.remove(history.all); await Bun.sleep(5);
  expect([history.all.map(({ id }) => id), history.refused, said]).toEqual([['b', 'c'], 'Not today', ['History entry removed. Current progress is preserved.']]);
});

test('a game without a playthrough has no sessions to ask for', async () => {
  const history = new History('g', 'game', undefined, () => {});
  await history.next();
  expect([calls.length, history.all.length]).toEqual([0, 0]);
});

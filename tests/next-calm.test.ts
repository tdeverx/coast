import { afterEach, describe, expect, test } from 'bun:test';
import type { NotificationEntry } from '#lib/notifications/model.js';
import { heard, howOf, noticeKinds, setOf } from '../src/lib/notifications/calm';
import { lastTime } from '../src/lib/server/notifications/rounds.server';
import type { History, Ways } from '../src/next/notes/history.svelte';
import { Sent } from '../src/next/notes/fewer';
import { noteOf, together } from '../src/next/notes/kinds';
import { compileRunes, moduleUrl, svelteUrl } from './fixtures/ui-script';

const hour = 3_600_000, noon = new Date(2035, 5, 13, 12).getTime();
let made = 0;
const entry = (kind: string, title: string, more: Partial<NotificationEntry> = {}): NotificationEntry => ({
  id: `n${++made}`, kind, title, body: null, createdAt: new Date(noon).toISOString(), readAt: null, said: false, locked: false, actor: null, media: null, sourceLabel: null, destination: null, requestState: null, sessionState: null, actions: [], subjectId: null, ...more,
});
const at = (ago: number) => ({ createdAt: new Date(noon - ago).toISOString() });
const film = (title: string) => ({ id: title, title, href: `/media/${title}`, artwork: `/${title}.jpg`, availability: 'available', stale: false, card: {} as never });
const someone = (username: string) => ({ id: `id-${username}`, username, avatar: null, status: 'offline' as const });
const ready = (title: string, ago = 0) => entry('request', 'Your requested title is ready to watch', { media: film(title), subjectId: `r-${title}`, ...at(ago) });
const tip = (who: string, title: string, ago = 0) => entry('recommendation', 'x', { media: film(title), actor: someone(who), subjectId: `t-${who}-${title}`, ...at(ago) });

/** The real history, with a server that only hands over what it is given. */
async function load() {
  const root = new URL('../src/next/notes/', import.meta.url), source = (await Bun.file(new URL('history.svelte.ts', root)).text())
    .replace(/import \{ untrack \} from 'svelte';/, `import { flushSync, untrack } from '${new URL('index-client.js', svelteUrl)}'; export { flushSync }; let why = $state(); export const holds = () => why; export const hold = (to) => { why = to; flushSync(); };`)
    .replace(/import \{ lasts, .*? \} from 'coastal';/, `import { lasts, waits } from '${new URL('../coastal/tokens/hands.ts', import.meta.url)}';`)
    .replace("'../share/sent'", `'${new URL('../share/sent.ts', root)}'`)
    .replace(/import \{ api, .*?;/, `const { api, ApiError, message, refreshAfterChange } = globalThis.coastClient;`)
    .replace(/^import type .*$/gm, '').replace(/'\.\/(\w+)'/g, (_, name) => `'${new URL(`${name}.ts`, root)}'`);
  return await import(moduleUrl(compileRunes(source))) as { History: new (ways: Ways) => History; flushSync: () => void; holds: () => 'film' | undefined; hold: (why?: 'film') => void };
}
class ApiError extends Error { status = 0; }
const asked: [string, unknown][] = [];
let items: NotificationEntry[] = [];
Object.assign(globalThis, {
  coastClient: { ApiError, message: String, refreshAfterChange: async () => {}, api: async (path: string, body?: { ids?: string[] }) => { asked.push([path, body]); return path === 'notifications/seen' ? { ids: body!.ids } : { items, unread: items.length, hasMore: false, next: null, snapshot: new Date(noon - 9 * hour).toISOString() }; } },
  document: { hidden: false },
});
const { History: Told, flushSync, holds, hold } = await load();
let history: History | undefined;
afterEach(() => { history?.stop(); history = undefined; asked.length = 0; items = []; });
const open = async (first: NotificationEntry[], ways: Partial<Ways> = {}) => {
  items = first;
  history = new Told({ runs: () => false, news: () => ({ unread: 0, asks: 0 }), go: () => {}, ...ways });
  flushSync(); await Bun.sleep(5);
  return history;
};
const came = async (more: NotificationEntry[]) => { items = [...more, ...items]; await history!.refresh(); };
const said = () => history!.notes.map(({ title }) => title);
const rows = (moments = history!.own) => moments.toSorted((a, b) => a.at - b.at).map(({ note }) => note.title);

describe('while the sidebar is open', () => {
  test('joining a party from anywhere answers its invite', async () => {
    const told = await open([]), invite = () => told.invite?.title;
    await came([entry('synced-invite', 'Join a party', { actor: someone('wren'), media: film('Night Ferry'), subjectId: 's1', ...at(-1) })]);
    expect(invite()).toBe('wren saved you a seat');
    told.joined('another');
    expect(invite()).toBe('wren saved you a seat');
    told.joined('s1'); flushSync();
    expect([invite(), said()]).toEqual([undefined, ['You’re in']]);
  });
  test('Caption says what you just did there, to the end, and news waits for the pill', async () => {
    let away = true;
    const told = await open([], { away: () => away });
    const loud = () => told.notes.filter(told.loud).map(({ title }) => title);
    told.say({ id: 'play', title: 'No episode to play yet' });
    await came([ready('Low Sun', -1)]);
    expect(loud()).toEqual(['No episode to play yet']);
    away = false;
    expect(loud()).toEqual(['No episode to play yet']);
    told.say({ id: 'play', title: 'Playing didn’t work' });
    expect(said()).toContain('Playing didn’t work'); expect(loud()).toEqual([]);
  });
});

describe('looking for a part of it', () => {
  test('what is found is a list of its own, and the whole stays unread as it was', async () => {
    const told = await open([]);
    await came([ready('Low Sun', -1), tip('Theo', 'Understory', -2)]);
    const all = items; asked.length = 0;
    items = [all[1]!]; told.seek('activity', { segment: 'social' }); await Bun.sleep(5); flushSync();
    expect(asked).toEqual([['notifications?segment=social', undefined]]);
    expect([rows(told.found), rows()]).toEqual([['Theo thinks you’d like this'], ['Low Sun is ready', 'Theo thinks you’d like this']]);
    expect(told.news.activity).toBe(2);
    items = all; told.seek('activity'); flushSync();
    expect(told.found).toBeUndefined();
  });
  test('something else is looked for before the first answer came: only the last counts', async () => {
    const told = await open([ready('Low Sun')]);
    told.seek('activity', { period: 'week' }); items = []; told.seek('activity', { period: 'month' }); await Bun.sleep(5); flushSync();
    expect(told.found).toEqual([]);
  });
});

describe('what belongs together', () => {
  test('neighbours of a kind are one row that opens, and the order by time stays', async () => {
    const told = await open([ready('Low Sun', 1), ready('Emberline', 2), ready('Winterkeep', 3), tip('Theo', 'Understory', 4), ready('Early', 5)]);
    expect(rows()).toEqual(['Early is ready', 'Theo thinks you’d like this', '3 titles are ready']);
    const row = told.own.find(({ note }) => note.title === '3 titles are ready')!;
    expect(row.note).toMatchObject({ line: 'Low Sun, Emberline and Winterkeep', news: 3 });
    row.note.open!();
    expect(rows()).toEqual(['Early is ready', 'Theo thinks you’d like this', '3 titles are ready', 'Winterkeep is ready', 'Emberline is ready', 'Low Sun is ready']);
    told.own.find(({ note }) => note.id.endsWith(' all'))!.note.open!();
    expect(rows()).toHaveLength(3);
  });
  test('two days are two rows', async () => { await open([ready('A', hour), ready('B', 2 * hour), ready('C', 25 * hour), ready('D', 26 * hour)]); expect(rows()).toEqual(['2 titles are ready', '2 titles are ready']); });
  test('the number counts things, not rows', async () => { const told = await open([]); await came([ready('A', -2), ready('B', -1)]); expect(told.own).toHaveLength(1); expect(told.news.activity).toBe(2); });
  test('the words of each kind', async () => {
    await open([tip('Theo', 'A', 1), tip('Mira', 'A', 2)]);
    expect(rows()).toEqual(['Theo and Mira think you’d like this']);
    history!.stop();
    await open([tip('Theo', 'A', 1), tip('Theo', 'B', 2)]);
    expect(rows()).toEqual(['Theo sent you 2 titles']);
    history!.stop();
    const love = (who: string, title: string, ago: number) => entry('reaction', 'Reacted ❤️ to your activity', { reaction: '❤️', media: film(title), actor: someone(who), subjectId: title, ...at(ago) });
    await open([love('Theo', 'A', 1), love('Mira', 'A', 2), love('Theo', 'B', 3)]);
    expect(rows()).toEqual(['Theo and Mira loved 2 things of yours']);
  });
  test('what one automation says over and over is one row, another one stands by itself, and a question stays a question', async () => {
    const says = (id: string, title: string, ago: number, more: Partial<NotificationEntry> = {}) => entry('automation', title, { automation: { id, server: false }, ...at(ago), ...more });
    const told = await open([says('a', 'Dinner', 1), says('a', 'Dinner', 2), says('b', 'Bedtime', 3), says('b', 'Lights out', 4), entry('automation-keep', 'Still want to watch A?', { automation: { id: 'b', server: false }, subjectId: 'r', ...at(5) }), says('b', 'Bedtime', 6), entry('automation', 'Older', at(7)), entry('automation', 'Older', at(8))]);
    expect(rows()).toEqual(['Older', 'Older', 'Bedtime', 'Still want to watch A?', 'Bedtime', 'Dinner']);
    const [last, before] = told.own;
    expect(last!.note).toMatchObject({ line: '2 times', news: 2 }); expect(before!.note).toMatchObject({ line: 'And 1 more', news: 2 });
    last!.note.open!();
    expect(rows().slice(-3)).toEqual(['Dinner', 'Dinner', 'Dinner']);
  });
  test('in the pill the next one of an automation joins too, and about the server it comes out of Backstage', async () => {
    const failed = (server = true) => entry('automation', 'A task failed: Home · Changed items', { automation: { id: 'failed', server } });
    const told = await open([], { runs: () => true });
    await came([failed()]); await came([failed()]); await came([failed()]);
    expect(told.said.backstage).toHaveLength(1); expect(told.said.backstage[0]).toMatchObject({ title: 'A task failed: Home · Changed items', line: '3 times', news: 3 });
    expect(told.said.activity).toEqual([]); expect(told.own).toEqual([]); expect(told.backstage).toHaveLength(1);
    // Without Backstage it would be nowhere, so it stays with them.
    expect(noteOf(failed()).side).toBe('activity');
  });
  test('one still in the pill takes the next one in, and one that is gone does not come back', async () => {
    const told = await open([]);
    await came([ready('A')]); expect(said()).toEqual(['A is ready']);
    const { id } = told.notes[0]!;
    await came([ready('B')]); expect(said()).toEqual(['2 titles are ready']); expect(told.notes[0]!.id).toBe(id);
    told.leave(told.notes[0]!); expect(said()).toEqual([]);
    await came([ready('C')]); expect(said()).toEqual(['C is ready']);
  });
  test('a request moves along in one row, and says how long it took', () => {
    const now = new Date(2026, 5, 10, 13).getTime(), noon = now - hour, step = (title: string) => noteOf(entry('request', title, { media: film('Winterkeep'), subjectId: 'r' }));
    const asked = step('Request pending approval'), yes = step('Your request was accepted'), here = step('Your requested title is ready to watch');
    expect(new Set([asked, yes, here].map(({ same }) => same)).size).toBe(1);
    expect(together([here, yes, asked], [noon, noon - 24 * hour, noon - 48 * hour], now).words).toMatchObject({ title: 'Winterkeep is ready', line: 'Asked on Monday, here today' });
    expect(together([yes, asked], [noon, noon - hour], now).words.line).toBe('Coast tells you when it’s ready');
  });
});

describe('the right moment', () => {
  test('nothing is said during a movie, and then it is one note and one row', async () => {
    let shown = '';
    hold('film');
    const told = await open([], { holds, show: (side) => { shown = side; } });
    await came([ready('A', 3)]); await came([tip('Theo', 'B', 2)]); await came([ready('C', 1)]);
    expect(said()).toEqual([]);
    expect(told.news.activity).toBe(3);
    // An invite for right now comes through.
    await came([entry('synced-invite', 'Join a party', { media: film('D'), actor: someone('Joss'), subjectId: 'p' })]);
    expect(said()).toEqual(['Joss saved you a seat']);
    told.leave(told.notes[0]!);
    hold();
    await Bun.sleep(1050);
    expect(told.notes[0]).toMatchObject({ title: 'While you watched', line: 'C is ready, and 2 more', news: 3 });
    told.notes[0]!.open!();
    expect(shown).toBe('activity');
    expect(rows()).toEqual(['While you watched', 'A is ready', 'Theo thinks you’d like this', 'C is ready', 'Joss saved you a seat']);
  });
  test('Busy that is over when Coast opens says what came, and only that', async () => {
    const quiet = { since: new Date(Date.now() - 3 * hour).toISOString(), until: new Date(Date.now() - hour).toISOString(), was: 'automatic' as const }, ago = (hours: number) => ({ createdAt: new Date(Date.now() - hours * hour).toISOString() });
    await open([{ ...ready('Later'), ...ago(0.5) }, { ...ready('A'), ...ago(1.5) }, { ...tip('Theo', 'B'), ...ago(2) }, { ...ready('Before'), ...ago(5) }], { quiet: () => quiet });
    expect(history!.notes.map(({ title, news }) => [title, news])).toEqual([['While you were busy', 2]]);
    expect(asked.find(([path]) => path === 'notifications/toast-hidden')?.[1]).toMatchObject({ ids: { length: 2 } });
  });
  test('what is only to be kept is never said', async () => { await open([]); await came([{ ...ready('A'), said: true }]); expect(said()).toEqual([]); expect(rows()).toEqual(['A is ready']); });
});

describe('Backstage', () => {
  const job = (body: string, more = {}) => entry('external-action', 'Home · Shared library needs review', { body, subjectId: 'j', ...more });
  test('what fixes itself only counts, what cannot is said and stands on the row', async () => {
    const told = await open([], { runs: () => true });
    await came([job('The service is unavailable.')]);
    expect(said()).toEqual([]); expect(told.news.backstage).toBe(1); expect(told.needs).toBeUndefined();
    await came([entry('external-action', 'Comic Vine needs an API key')]);
    expect(said()).toEqual(['Comic Vine needs a key']); expect(told.news.backstage).toBe(1); expect(told.needs?.title).toBe('Comic Vine needs a key');
    expect(told.said.backstage.map(({ title }) => title)).toEqual(['Comic Vine needs a key']); expect(told.said.activity).toEqual([]);
    expect(noteOf(job('Authentication failed. Reconnect this account.')).waits).toBe(true);
  });
  test('the morning is said once, also to whoever comes later, and is no row', async () => {
    const told = await open([entry('backstage-day', 'Backstage, last night', { body: '41 jobs ran, 2 need you' })], { runs: () => true });
    expect(told.notes[0]).toMatchObject({ title: 'Backstage, last night', line: '41 jobs ran, 2 need you', news: 2 });
    expect(told.backstage).toEqual([]);
    expect(told.said.backstage).toHaveLength(1); expect(told.said.activity).toEqual([]);
    told.say({ id: 'mine', title: 'Yours' });
    expect(told.said.activity.map(({ title }) => title)).toEqual(['Yours']);
    await Bun.sleep(5);
    expect(asked.some(([path]) => path === 'notifications/seen')).toBe(true);
  });
});

test('new this week opens to its episodes, each with Play', async () => {
  const episodes = ['Saltglass', 'Hollow Tide'].map((title, i) => ({ id: `e${i}`, title, line: `S1 E${i + 4}`, href: `/media/e${i}`, artwork: null, at: '2026-06-03' })), played: string[] = [];
  const told = await open([entry('new-week', '2 new episodes this week', { episodes })], { onplay: (id) => { played.push(id); } });
  expect(said()).toEqual(['2 new episodes this week']);
  told.own[0]!.note.open!();
  expect(rows()).toEqual(['New this week', 'Saltglass', 'Hollow Tide']);
  told.own.find(({ note }) => note.title === 'Hollow Tide')!.note.actions![0]!.run();
  await Bun.sleep(5);
  expect(played).toEqual(['e1']);
  expect(rows()).toEqual(['New this week', 'Saltglass', 'Playing Hollow Tide']);
});
test('new this week in the pill opens Activity at its episodes, and one held back during a movie is only said after it', async () => {
  const episodes = ['S1 E5', 'S1 E6'].map((line) => ({ id: line, title: 'Saltglass', line, href: `/media/${line}`, artwork: null })) as unknown as NotificationEntry['episodes'];
  const hushed = () => asked.some(([path]) => path === 'notifications/toast-hidden');
  let shown = '';
  hold('film');
  const told = await open([entry('new-week', '2 new episodes this week', { episodes })], { holds, show: (side) => { shown = side; } });
  expect(said()).toEqual([]); expect(hushed()).toBe(false);
  hold(); await Bun.sleep(1050);
  expect(said()).toEqual(['2 new episodes this week']); expect(hushed()).toBe(true);
  told.notes[0]!.open!();
  expect(shown).toBe('activity'); expect(said()).toEqual([]);
  expect(told.own.length).toBeGreaterThan(2);
});
test('a friend near you can only be joined while they are Open', () => {
  const near = (step: 'same' | 'behind', open: boolean) => noteOf(entry('friend-near', 'x', { body: 'Saltglass · S1 E5', actor: someone('Mira'), near: { step, open, show: 'Saltglass' } }), { joins: true });
  expect(near('behind', true)).toMatchObject({ waits: true, words: { title: 'Mira has almost caught up', line: 'Saltglass, 1 episode behind you' }, answers: [{ text: 'Join' }] });
  expect(near('same', false)).toMatchObject({ words: { title: 'Mira is on your episode', line: 'Saltglass, S1 E5' } });
  expect(near('same', false).answers).toBeUndefined();
});

describe('a choice per kind', () => {
  test('sets, and what the classic interface switched off', () => {
    expect(setOf({})).toBe('everything');
    expect(howOf({ social: { notifications: { reaction: false } } }, 'reactions')).toBe('off');
    expect(setOf({ social: { notifications: { reaction: false } } })).toBeUndefined();
    expect(setOf({ notices: { how: Object.fromEntries(noticeKinds.map((kind) => [kind, 'keep'])) } })).toBe('silent');
    expect(heard({ notices: { fewer: [{ kind: 'tips', id: 'a', name: 'Theo' }] } }, 'recommendation', 'a')).toBe('keep');
    expect(heard({ notices: { fewer: [{ kind: 'tips', id: 'a', name: 'Theo' }] } }, 'recommendation', 'b')).toBe('say');
    expect(heard({ notices: { how: Object.fromEntries(noticeKinds.map((kind) => [kind, 'off'])) } }, 'synced-invite')).toBe('say');
  });
  test('three sent away in a day, and it is asked once', async () => {
    const kept = new Map<string, string>(), store = { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) };
    const sent = new Sent(() => 'me', () => store), theo = { kind: 'tips' as const, id: 'theo', name: 'Theo' };
    expect([1, 2, 3, 4].map((n) => sent.away(theo, noon + n))).toEqual([0, 0, 3, 0]);
    const other = { ...theo, id: 'mira' };
    expect([sent.away(other, noon), sent.away(other, noon), sent.away(other, noon + 24 * hour)]).toEqual([0, 0, 0]);
    Object.assign(globalThis, { localStorage: { ...store } }); kept.clear();
    const less: boolean[] = [], told = await open([], { me: () => 'me', fewer: (_, on) => { less.push(on); } });
    for (const title of ['A', 'B', 'C']) { await came([tip('Theo', title)]); told.leave(told.notes[0]!, true); }
    expect(told.notes[0]).toMatchObject({ title: 'Fewer from Theo?', line: 'You sent 3 away today' });
    told.notes[0]!.actions![0]!.run(); await Bun.sleep(1);
    expect(told.notes[0]).toMatchObject({ title: 'Only in Activity now', line: 'What Theo recommends' });
    told.notes[0]!.actions![0]!.run(); await Bun.sleep(1);
    expect(less).toEqual([true, false]);
  });
});
test('the last Friday, and the last morning', () => {
  expect(lastTime(new Date(2026, 5, 10, 12), 16, 5)).toEqual(new Date(2026, 5, 5, 16));
  expect(lastTime(new Date(2026, 5, 5, 12), 16, 5)).toEqual(new Date(2026, 4, 29, 16));
  expect(lastTime(new Date(2026, 5, 10, 6), 7)).toEqual(new Date(2026, 5, 9, 7));
});

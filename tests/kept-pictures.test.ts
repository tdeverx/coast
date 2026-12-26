import { expect, test } from 'bun:test';
import { createKeptPictures, isKept, type Store } from '../src/lib/media/kept-pictures';

const origin = 'https://coast.test', at = (name: string) => `${origin}/api/v1/artwork/tmdb/w1280/${name}.jpg?size=card`;
/** Cache Storage as far as this uses it. */
function shelf() {
  const kept = new Map<string, Response>(), full = (url: RequestInfo | URL) => new URL(typeof url === 'object' && 'url' in url ? url.url : url, origin).href;
  const store = { match: async url => kept.get(full(url))?.clone(), put: async (url, response) => void kept.set(full(url), response), delete: async url => kept.delete(full(url)), keys: async () => [...kept.keys()].map(url => new Request(url)) } as Store;
  return { store: async () => store, pictures: () => [...kept.keys()].filter(url => url.includes('/artwork/')) };
}
const headers = { 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=604800, immutable' };
function setup(answer = (_url: string) => new Response(new Uint8Array(100), { headers })) {
  const disk = shelf(), asked: string[] = [], clock = { now: 1000 };
  const make = () => createKeptPictures({ store: disk.store, now: () => clock.now, load: async request => { asked.push(request.url); return answer(request.url); } });
  let kept = make();
  const get = async (name: string) => { const work: Promise<unknown>[] = [], response = await kept.answer(new Request(at(name)), one => work.push(one)); clock.now++; const bytes = (await response.arrayBuffer()).byteLength; return { bytes, status: response.status, done: () => Promise.all(work) }; };
  /** Asks and waits until it is kept, but not for the note of a look. */
  const take = async (name: string) => { const before = asked.length, one = await get(name); if (asked.length > before) await one.done(); return one; };
  return { disk, asked, clock, get, take, kept: () => kept, restart: () => { kept = make(); } };
}

test('only versioned artwork of Coast itself goes through it', () => {
  const asks = (url: string, more = {}) => isKept({ method: 'GET', mode: 'no-cors', url, ...more } as Request, origin);
  expect(asks(at('a'))).toBe(true);
  expect(asks(at('a'), { method: 'HEAD' })).toBe(false);
  expect(asks(at('a'), { mode: 'navigate' })).toBe(false);
  for (const url of ['https://elsewhere.test/api/v1/artwork/tmdb/w780/a.jpg', `${origin}/api/v1/library`, `${origin}/api/v1/profile/avatar/a`, `${origin}/api/v1/playback/a/stream`]) expect(asks(url)).toBe(false);
});

test('a picture is fetched once, also after the worker was stopped', async () => {
  const one = setup();
  await one.take('a'); await one.take('a');
  one.restart();
  expect((await one.take('a')).bytes).toBe(100);
  expect(one.asked).toEqual([at('a')]);
});

test('it stays under its limit, and what was looked at longest ago goes first', async () => {
  const one = setup();
  await one.kept().set({ limit: 350, who: 'me' });
  for (const name of ['a', 'b', 'c', 'a', 'd']) await one.take(name);
  expect(one.disk.pictures().sort()).toEqual([at('a'), at('c'), at('d')].filter(url => url !== at('b')).sort());
  await one.kept().set({ limit: 100, who: 'me' });
  expect(one.disk.pictures().length).toBeLessThanOrEqual(1);
  await one.kept().set({ limit: 0, who: 'me' });
  expect((await one.take('e')).bytes).toBe(100);
  expect(one.disk.pictures()).toEqual([]);
});

test('someone else, signing out and clearing leave nothing, not even what was on its way', async () => {
  let open = () => {};
  const gate = new Promise<void>(resolve => { open = resolve; });
  const one = setup();
  await one.kept().set({ limit: 1000, who: 'me' });
  await one.take('a');
  await one.kept().set({ limit: 1000, who: 'them' });
  expect(one.disk.pictures()).toEqual([]);
  await one.take('a');
  await one.kept().empty();
  expect(one.disk.pictures()).toEqual([]);
  const slow = createKeptPictures({ store: one.disk.store, load: async () => new Response(new ReadableStream({ async start(to) { await gate; to.enqueue(new Uint8Array(10)); to.close(); } }), { headers }) });
  const work: Promise<unknown>[] = [];
  await slow.answer(new Request(at('late')), done => work.push(done));
  await slow.empty(); open(); await Promise.all(work);
  expect(one.disk.pictures()).toEqual([]);
});

test('an old one is shown at once and only goes when the server says it is gone', async () => {
  let status = 502;
  const one = setup(() => status ? new Response('no', { status }) : new Response(new Uint8Array(100), { headers }));
  status = 0; await one.take('a');
  one.clock.now += 8 * 24 * 3600 * 1000;
  status = 502; let seen = await one.get('a'); expect(seen.bytes).toBe(100); await seen.done();
  expect(one.disk.pictures()).toEqual([at('a')]);
  status = 404; seen = await one.get('a'); expect(seen.bytes).toBe(100); await seen.done();
  expect(one.disk.pictures()).toEqual([]);
}, 15_000);

test('an answer the server does not let the browser keep, or that failed, is only passed on', async () => {
  const one = setup(url => url.includes('/a.') ? new Response(new Uint8Array(5), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, no-store' } }) : new Response('no', { status: 404, headers }));
  expect((await one.take('a')).bytes).toBe(5);
  expect((await one.take('b')).status).toBe(404);
  expect(one.disk.pictures()).toEqual([]);
});

test('a browser that will not store anything still gets its pictures', async () => {
  const kept = createKeptPictures({ store: async () => { throw new Error('no storage'); }, load: async () => new Response(new Uint8Array(7), { headers }) });
  const work: Promise<unknown>[] = [];
  expect((await (await kept.answer(new Request(at('a')), one => work.push(one))).arrayBuffer()).byteLength).toBe(7);
  await Promise.all(work);
});

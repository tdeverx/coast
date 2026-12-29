import { afterAll, beforeAll, beforeEach, expect, setSystemTime, spyOn, test } from 'bun:test';
import sharp from 'sharp';
import { updateConfig } from '../src/lib/application/configuration.server';
import { streamComicCover } from '../src/lib/providers/comic-vine/artwork.server';
import type { SessionUser } from '../src/lib/server/auth';
import { getConfig } from '../src/lib/server/config';
import { getSql } from '../src/lib/server/db';
import { queueProviderRequest } from '../src/lib/server/security/request-priority';
import * as transport from '../src/lib/server/security/provider-fetch';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const user = crypto.randomUUID(), admin = { id: user, username: 'Comic covers', role: 'admin', settings: {} } as SessionUser;
let network: ReturnType<typeof spyOn>, asked: string[] = [], at = 0, most = 0, answer: () => Promise<Response>;
const cover = async () => new Response(new Uint8Array(await sharp({ create: { width: 600, height: 900, channels: 3, background: '#246' } }).jpeg().toBuffer()), { headers: { 'content-type': 'image/jpeg' } });
const ask = (name: string, size = '', signal?: AbortSignal) => streamComicCover(`scale_large/1/${name}.jpg`, new Request(`https://fixture.invalid/cover${size && `?size=${size}`}`, { signal }));
const heightOf = async (response: Response) => (await sharp(new Uint8Array(await response.arrayBuffer())).metadata()).height;

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  await getSql()`insert into users(id,username,role) values(${user},${'comic-covers-' + user},'admin')`;
  await updateConfig(admin, { ...await getConfig(), cacheServerArtwork: true });
  network = spyOn(transport, 'secureProviderFetch').mockImplementation(async (config, path, _init, options) => {
    const send = async () => {
      asked.push(`${config.baseUrl}${path}`);
      most = Math.max(most, ++at);
      try { await Bun.sleep(5); return await answer(); } finally { at--; }
    };
    // As the real one does: only a stream stays out of the line that facts about comics wait in.
    return options?.stream ? send() : queueProviderRequest(config.baseUrl, 0, send);
  });
});
beforeEach(() => { asked = []; most = 0; answer = cover; });
afterAll(async () => { if (process.env.COAST_DB_TEST !== '1') return; setSystemTime(); network.mockRestore(); await getSql()`delete from users where id=${user}`; });

run('a cover is fetched once and handed out from here in every size', async () => {
  const [whole, card, tiny] = await Promise.all([ask('one'), ask('one', 'card'), ask('one', 'tiny')]);
  expect([whole.status, card.status, tiny.status]).toEqual([200, 200, 200]);
  expect(whole.headers.get('content-type')).toBe('image/jpeg');
  expect(await Promise.all([whole, card, tiny].map(heightOf))).toEqual([900, 540, 32]);
  expect((await ask('one', 'card')).status).toBe(200);
  expect(asked).toEqual(['https://comicvine.gamespot.com/a/uploads/scale_large/1/one.jpg']);
});

run('a page full of covers waits its turn, and none is sent elsewhere', async () => {
  const all = await Promise.all(Array.from({ length: 30 }, (_, i) => ask(`page-${i}`, 'card')));
  expect(all.every(({ status }) => status === 200)).toBe(true);
  expect(most).toBe(4);
});

run('covers do not wait for the pause between two requests for facts about comics', async () => {
  await queueProviderRequest('https://comicvine.gamespot.com', 18_100, async () => {});
  const began = performance.now();
  expect((await ask('unpaced')).status).toBe(200);
  expect(performance.now() - began).toBeLessThan(5000);
});

run('whoever leaves while waiting frees the place', async () => {
  const gone = new AbortController(), leaving = Array.from({ length: 12 }, (_, i) => ask(`gone-${i}`, 'card', gone.signal).catch(() => 'gone'));
  await Bun.sleep(1);
  gone.abort();
  expect(await Promise.all(leaving)).toEqual(Array(12).fill('gone'));
  expect((await ask('after')).status).toBe(200);
});

run('without copies it still comes through here', async () => {
  await updateConfig(admin, { ...await getConfig(), cacheServerArtwork: false });
  try {
    expect(await heightOf(await ask('unkept', 'card'))).toBe(540);
    expect((await ask('unkept')).status).toBe(200);
    expect(asked.length).toBe(2);
  } finally { await updateConfig(admin, { ...await getConfig(), cacheServerArtwork: true }); }
});

run('what Coast is refused the browser may still get, and one that does not answer is left alone for a minute', async () => {
  answer = async () => new Response('no', { status: 403 });
  const refused = await ask('refused', 'card');
  expect([refused.status, refused.headers.get('location')]).toEqual([302, 'https://comicvine.gamespot.com/a/uploads/scale_large/1/refused.jpg']);
  expect((await ask('refused', 'tiny')).status).toBe(204);
  answer = async () => new Response('<html>', { headers: { 'content-type': 'text/html' } });
  expect((await ask('page')).status).toBe(302);
  answer = async () => { throw new DOMException('Too slow', 'TimeoutError'); };
  asked = [];
  expect((await ask('slow')).status).toBe(302);
  answer = cover;
  expect((await ask('next')).status).toBe(302);
  expect(asked.length).toBe(1);
  setSystemTime(new Date(Date.now() + 61_000));
  expect((await ask('next')).status).toBe(200);
});

import { afterAll, beforeAll, expect, spyOn, test } from 'bun:test';
import * as files from 'node:fs/promises';
import sharp from 'sharp';
import { updateConfig } from '../src/lib/application/configuration.server';
import { artworkSource, keepLibrary, keepPicked } from '../src/lib/media/artwork-copies.server';
import { streamArtwork } from '../src/lib/providers/artwork.server';
import { streamTmdbArtwork } from '../src/lib/providers/tmdb/artwork.server';
import type { SessionUser } from '../src/lib/server/auth';
import { getConfig } from '../src/lib/server/config';
import { getSql } from '../src/lib/server/db';
import { encryptCredential } from '../src/lib/server/security/credentials';
import * as transport from '../src/lib/server/security/provider-fetch';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const user = crypto.randomUUID(), source = crypto.randomUUID(), media = crypto.randomUUID(), item = crypto.randomUUID(), connection = crypto.randomUUID();
const movie = crypto.randomUUID().replaceAll('-', ''), base = `/api/v1/artwork/${source}/${movie}`;
const admin = { id: user, username: 'Copies fixture', role: 'admin', settings: {} } as SessionUser;
const signal = () => new AbortController().signal;
const reference = (type: string, tag: string) => `${base}/${type}?tag=${tag}&index=0`;
/** Each version of a picture has a height of its own, so what comes back says which one it is. */
const heights: Record<string, number> = { first: 600, second: 660, wide: 720, plain: 400 };
const picture = async (height: number, type: 'webp' | 'jpeg' = 'webp') => new Uint8Array(await sharp({ create: { width: 400, height, channels: 3, background: '#246' } })[type]().toBuffer());
const heightOf = async (response: Response) => (await sharp(new Uint8Array(await response.arrayBuffer())).metadata()).height;
let down = false, asked: string[] = [];
let network: ReturnType<typeof spyOn>;
const ask = (type: string, tag: string, size = '') => streamArtwork(user, source, movie, type, new Request(`https://fixture.invalid${reference(type, tag)}${size && `&size=${size}`}`));
const tmdb = (width: string, size = '') => streamTmdbArtwork(width, 'fixture.jpg', new Request(`https://fixture.invalid/art${size && `?size=${size}`}`));
const snapshot = (primary: string) => getSql()`update provider_items set snapshot=${{ artwork: { primary: reference('primary', primary), backdrop: reference('backdrop', 'wide') } }}::jsonb where id=${item}`;

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql(), credentials = await encryptCredential(JSON.stringify({ accessToken: 'fixture' }));
  await db`insert into users(id,username,role) values(${user},${'copies-' + user},'admin')`;
  await db`insert into provider_instances(id,provider,name,base_url,server_identity) values(${source},'jellyfin','Copies fixture','https://fixture.invalid','test-source')`;
  await db`insert into provider_connections(id,user_id,instance_id,external_user_id,credentials) values(${connection},${user},${source},${user},${credentials})`;
  await db`insert into media(id,kind,title) values(${media},'movie','Saltglass')`;
  await db`insert into provider_items(id,media_id,instance_id,external_id,kind,snapshot) values(${item},${media},${source},${movie},'movie','{}'::jsonb)`;
  await db`insert into availability(user_id,connection_id,media_id,provider_item_id,verified_at,source) select ${user},${connection},${media},${item},now(),
    jsonb_build_object('coastArtworkAccess',jsonb_build_object('generation',c.account_generation,'server','test-source')) from provider_connections c where c.id=${connection}`;
  await snapshot('first');
  await updateConfig(admin, { ...await getConfig(), cacheServerArtwork: true, cacheTmdbArtwork: true });
  network = spyOn(transport, 'secureProviderFetch').mockImplementation(async (_config, path) => {
    asked.push(path);
    if (down) throw Object.assign(new Error('Unable to connect'), { code: 'ConnectionRefused' });
    if (path.startsWith('/t/p/')) return new Response(await picture(heights.plain, 'jpeg'), { headers: { 'content-type': 'image/jpeg' } });
    return new Response(await picture(heights[new URL(path, 'https://fixture.invalid').searchParams.get('tag') ?? ''] ?? heights.plain), { headers: { 'content-type': 'image/webp' } });
  });
});
afterAll(async () => { if (process.env.COAST_DB_TEST !== '1') return; network.mockRestore(); await getSql()`delete from users where id=${user}`; });

run('the library is copied ahead of time, and is all there while its server is away, however long', async () => {
  expect(await keepLibrary(signal(), 0)).toBe(2);
  expect(asked.length).toBe(2);
  expect(await keepLibrary(signal(), 0)).toBe(0);
  // After a restart it goes over all of them again, and opens none that is there.
  const opened = spyOn(files, 'readFile');
  asked = [];
  for (const address of [reference('primary', 'first'), reference('backdrop', 'wide')]) {
    const answer = await artworkSource(address)!.load({ id: user, restricted: false }, `${address}&size=card`, signal(), true);
    expect([answer.status, (await answer.arrayBuffer()).byteLength]).toEqual([200, 0]);
  }
  expect([opened.mock.calls.filter(([file]) => `${file}`.endsWith('.image')).length, asked.length]).toEqual([0, 0]);
  opened.mockRestore();
  down = true;
  await getSql()`update availability set verified_at=now()-interval '9 days' where user_id=${user}`;
  try {
    expect(await heightOf(await ask('primary', 'first'))).toBe(600);
    expect(await heightOf(await ask('primary', 'first', 'card'))).toBe(540);
    expect(await heightOf(await ask('primary', 'first', 'tiny'))).toBe(32);
    expect(await heightOf(await ask('backdrop', 'wide'))).toBe(720);
    // Away for good for this account: what it may not see any more is not shown either.
    await getSql()`update availability set state='unavailable' where user_id=${user}`;
    expect((await ask('primary', 'first')).status).toBe(404);
  } finally { down = false; await getSql()`update availability set state='available',verified_at=now() where user_id=${user}`; }
});

run('a picked cover stays the picture it was when its server has another one, until another is picked', async () => {
  const pick = (address: string) => getSql()`insert into user_metadata_preferences(user_id,media_id,poster_path) values(${user},${media},${address})
    on conflict(user_id,media_id) do update set poster_path=excluded.poster_path`;
  await pick(reference('primary', 'first'));
  await keepPicked();
  await snapshot('second'); heights.first = 610; asked = [];
  expect(await heightOf(await ask('primary', 'first'))).toBe(600);
  expect(await heightOf(await ask('primary', 'second'))).toBe(660);
  await pick(reference('primary', 'second'));
  await keepPicked();
  // Nobody uses the first any more, so asking for it asks the server.
  asked = [];
  await ask('primary', 'first');
  expect(asked.length).toBe(1);
});

run('while TMDB is away any width of a picture stands in for another, and a stand-in is never sent elsewhere', async () => {
  asked = [];
  expect((await tmdb('original')).status).toBe(200);
  expect(await heightOf(await tmdb('w1280', 'card'))).toBe(400);
  expect(asked.length).toBe(1);
  down = true;
  try { expect((await tmdb('w1280')).status).toBe(200); } finally { down = false; }
  await updateConfig(admin, { ...await getConfig(), cacheTmdbArtwork: false });
  expect((await tmdb('w780', 'card')).status).toBe(302);
  expect((await tmdb('w780', 'tiny')).status).toBe(204);
});

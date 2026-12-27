import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { artworkSizes, sizedArtwork } from '../src/lib/media/artwork-sizes';
import { artworkCopies, copyKey, pickedArtwork, pickedCopy, sizeKey, sizedCopy } from '../src/lib/server/storage/artwork-copies.server';
import { createImageCache } from '../src/lib/server/storage/image-cache.server';

const before = process.env.COAST_DATA_DIR;
let directory: string;
beforeAll(async () => { directory = process.env.COAST_DATA_DIR = await mkdtemp(join(tmpdir(), 'coast-copies-')); });
afterAll(async () => { if (before === undefined) delete process.env.COAST_DATA_DIR; else process.env.COAST_DATA_DIR = before; await rm(directory, { recursive: true, force: true }); });
const signal = () => new AbortController().signal;
/** A picture with something in it, or every size of it would be tiny. */
const drawn = async (width: number, height: number) => new Uint8Array(await sharp({ create: { width, height, channels: 3, background: '#123', noise: { type: 'gaussian', mean: 120, sigma: 40 } } }).jpeg({ quality: 90 }).toBuffer());
const heightOf = async (bytes: Uint8Array) => (await sharp(bytes).metadata()).height;

test('a page can ask for a size of what Coast hands out, and of nothing else', () => {
  expect(sizedArtwork('/api/v1/artwork/tmdb/w1280/a.jpg', 'card')).toBe('/api/v1/artwork/tmdb/w1280/a.jpg?size=card');
  expect(sizedArtwork('/api/v1/artwork/05ef39fa-13b9-4c07-a1a6-fd355f852d46/i/primary?tag=a', 'tiny')).toBe('/api/v1/artwork/05ef39fa-13b9-4c07-a1a6-fd355f852d46/i/primary?tag=a&size=tiny');
  for (const other of ['https://image.tmdb.org/t/p/w780/a.jpg', '/api/v1/artwork/tmdb/w780/a.png?variant=logo-v1', '/api/v1/artwork/05ef39fa-13b9-4c07-a1a6-fd355f852d46/i/logo?tag=a', '/api/v1/artwork/tmdb/w780/a.jpg?size=card'])
    expect(sizedArtwork(other, 'card')).toBeUndefined();
});

test('both sizes come from one drawing, are kept, and a small picture is never blown up', async () => {
  const cache = artworkCopies(10), source = await drawn(1920, 1080), key = copyKey('one');
  const [card, tiny] = await Promise.all([sizedCopy(cache, key, 'card', source, signal()), sizedCopy(cache, key, 'tiny', source, signal())]);
  expect(await heightOf(card)).toBe(artworkSizes.card.height);
  expect(await heightOf(tiny)).toBe(artworkSizes.tiny.height);
  expect(card.byteLength).toBeLessThan(source.byteLength);
  expect(tiny.byteLength).toBeLessThan(2000);
  expect(await cache.get(sizeKey(key, 'card'))).toEqual(card);
  expect(await cache.get(sizeKey(key, 'tiny'))).toEqual(tiny);
  expect(await heightOf(await sizedCopy(undefined, copyKey('small'), 'card', await drawn(200, 300), signal()))).toBe(300);
  const odd = new TextEncoder().encode('not a picture');
  expect(await sizedCopy(cache, copyKey('odd'), 'card', odd, signal())).toEqual(odd);
});

test('a picked cover keeps its picture when its copies are gone', async () => {
  const source = await drawn(400, 600), key = copyKey('picked');
  expect(await pickedCopy('picked', signal())).toBeNull();
  await pickedArtwork().put(key, source);
  expect(await pickedCopy('picked', signal())).toEqual(source);
  expect(await heightOf((await pickedCopy('picked', signal(), 'card'))!)).toBe(540);
  await pickedArtwork().only(kept => kept !== key);
  expect(await pickedCopy('picked', signal())).toBeNull();
});

test('a smaller limit lets go of what was looked at longest ago, at once', async () => {
  const at = join(directory, 'limit'), limits = { bytes: 100, files: 20, freeBytes: 0 };
  const cache = createImageCache(at, limits);
  for (const one of ['a', 'b', 'c']) await cache.put(copyKey(one), new Uint8Array(30));
  await cache.get(copyKey('a'));
  limits.bytes = 65;
  await cache.fit();
  expect(await Promise.all(['a', 'b', 'c'].map(one => cache.has(copyKey(one))))).toEqual([true, false, true]);
  expect(cache.bytes).toBe(60);
});

test('what the separate stores held before moves into the one, and counts for its limit', async () => {
  const at = join(directory, 'moved'), old = [join(directory, 'old-a'), join(directory, 'old-b')];
  for (const [i, folder] of old.entries()) { await mkdir(folder, { recursive: true }); await writeFile(join(folder, copyKey(`${i}`)), new Uint8Array(10 + i)); }
  const cache = createImageCache(at, { bytes: 100, files: 20, freeBytes: 0 }, old);
  expect((await cache.get(copyKey('0')))?.byteLength).toBe(10);
  expect((await cache.get(copyKey('1')))?.byteLength).toBe(11);
  expect(cache.bytes).toBe(21);
  expect((await readdir(at)).length).toBe(2);
});

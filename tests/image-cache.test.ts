import { expect, spyOn, test } from 'bun:test';
import * as fs from 'node:fs/promises';
import { mkdir, mkdtemp, readdir, symlink, rm, unlink, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createImageCache } from '../src/lib/server/storage/image-cache.server';

const key = (i: number) => i.toString(16).padStart(64, '0') + '.image';
async function restoreFile(directory: string, i: number, bytes: number) {
  const file = join(directory, key(i));
  await writeFile(file, new Uint8Array(bytes));
  await utimes(file, i, i);
}

test('image cache bounds concurrent admissions, deduplicates keys and restores its disk budget', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'coast-image-cache-'));
  try {
    const cache = createImageCache(directory, { bytes: 12, files: 2, freeBytes: 0 });
    await Promise.all([cache.put(key(1), new Uint8Array(8)), cache.put(key(1), new Uint8Array(8)), cache.put(key(2), new Uint8Array(8))]);
    expect((await readdir(directory)).length).toBe(1);
    expect((await cache.get(key(2)))?.byteLength).toBe(8);
    expect(await cache.put(key(3), new Uint8Array(13))).toBe(false);
    expect((await cache.get(key(2)))?.byteLength).toBe(8);
    await writeFile(join(directory, key(4)), new Uint8Array(8));
    const restored = createImageCache(directory, { bytes: 12, files: 2, freeBytes: 0 });
    await restored.get(key(4));
    expect((await readdir(directory)).length).toBe(1);
    const noSpace = createImageCache(directory, { bytes: 12, files: 2, freeBytes: Number.MAX_SAFE_INTEGER });
    expect(await noSpace.put(key(5), new Uint8Array(2))).toBe(false);
    expect((await readdir(directory)).some(file => file.includes('.image.'))).toBe(false);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('image cache restores file-count and LRU limits and removes temporary files', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'coast-image-cache-'));
  try {
    for (const i of [1, 2, 3]) await restoreFile(directory, i, 1);
    await writeFile(join(directory, `${key(4)}.abcdef-1234`), new Uint8Array(1));
    const cache = createImageCache(directory, { bytes: 100, files: 2, freeBytes: 0 });
    expect(await cache.get(key(0))).toBeNull();
    expect((await readdir(directory)).sort()).toEqual([key(2), key(3)]);
    expect((await cache.get(key(2)))?.byteLength).toBe(1);
    expect(await cache.put(key(4), new Uint8Array(1))).toBe(true);
    expect((await readdir(directory)).sort()).toEqual([key(2), key(4)]);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('image cache reconciles changed file sizes on repeated reads without double counting', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'coast-image-cache-'));
  try {
    await restoreFile(directory, 1, 4);
    await restoreFile(directory, 2, 4);
    const cache = createImageCache(directory, { bytes: 12, files: 3, freeBytes: 0 });
    await cache.get(key(1));
    await writeFile(join(directory, key(1)), new Uint8Array(8));
    for (let i = 0; i < 2; i++) expect((await cache.get(key(1)))?.byteLength).toBe(8);
    expect(await cache.put(key(3), new Uint8Array(4))).toBe(true);
    expect((await readdir(directory)).sort()).toEqual([key(1), key(3)]);
    await writeFile(join(directory, key(1)), new Uint8Array(2));
    for (let i = 0; i < 2; i++) expect((await cache.get(key(1)))?.byteLength).toBe(2);
    expect(await cache.put(key(4), new Uint8Array(6))).toBe(true);
    expect((await readdir(directory)).sort()).toEqual([key(1), key(3), key(4)]);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('image cache releases a missing file budget once when reads return ENOENT', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'coast-image-cache-'));
  try {
    await restoreFile(directory, 1, 6);
    await restoreFile(directory, 2, 6);
    const cache = createImageCache(directory, { bytes: 12, files: 2, freeBytes: 0 });
    await cache.get(key(2));
    await unlink(join(directory, key(1)));
    expect(await cache.get(key(1))).toBeNull();
    expect(await cache.get(key(1))).toBeNull();
    expect(await cache.put(key(3), new Uint8Array(6))).toBe(true);
    expect((await readdir(directory)).sort()).toEqual([key(2), key(3)]);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('image cache releases a missing file budget during LRU eviction', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'coast-image-cache-'));
  try {
    for (const i of [1, 2, 3]) await restoreFile(directory, i, 4);
    const cache = createImageCache(directory, { bytes: 12, files: 3, freeBytes: 0 });
    await cache.get(key(3));
    await unlink(join(directory, key(1)));
    expect(await cache.put(key(4), new Uint8Array(4))).toBe(true);
    expect((await readdir(directory)).sort()).toEqual([key(2), key(3), key(4)]);
    expect(await cache.put(key(5), new Uint8Array(4))).toBe(true);
    expect((await readdir(directory)).sort()).toEqual([key(3), key(4), key(5)]);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('image cache accounts for externally restored files discovered by reads', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'coast-image-cache-'));
  try {
    await restoreFile(directory, 1, 4);
    await restoreFile(directory, 2, 4);
    const cache = createImageCache(directory, { bytes: 12, files: 4, freeBytes: 0 });
    await cache.get(key(2));
    await restoreFile(directory, 3, 4);
    for (let i = 0; i < 2; i++) expect((await cache.get(key(3)))?.byteLength).toBe(4);
    expect(await cache.put(key(4), new Uint8Array(4))).toBe(true);
    expect((await readdir(directory)).sort()).toEqual([key(2), key(3), key(4)]);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('invalid reads evict the file and release its indexed budget exactly once', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'coast-image-cache-'));
  try {
    const cache = createImageCache(directory, { bytes: 12, files: 3, freeBytes: 0 });
    await cache.put(key(1), new Uint8Array(6));
    await cache.put(key(2), new Uint8Array(6));
    expect(await cache.get(key(1), () => false)).toBeNull();
    expect(await cache.get(key(1), () => false)).toBeNull();
    expect((await readdir(directory)).sort()).toEqual([key(2)]);
    expect(await cache.put(key(3), new Uint8Array(6))).toBe(true);
    expect((await readdir(directory)).sort()).toEqual([key(2), key(3)]);
    expect(await cache.put(key(4), new Uint8Array(1))).toBe(true);
    expect((await readdir(directory)).sort()).toEqual([key(3), key(4)]);
    expect((await readdir(directory)).some(file => file.includes('.image.'))).toBe(false);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('validator exceptions preserve the file and immutable entry even when they resemble ENOENT', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'coast-image-cache-'));
  try {
    const cache = createImageCache(directory, { bytes: 12, files: 2, freeBytes: 0 });
    await cache.put(key(1), new Uint8Array([1, 2, 3, 4]));
    const cause = Object.assign(new Error('Validator failed'), { code: 'ENOENT' });
    await expect(cache.get(key(1), () => { throw cause; })).rejects.toBe(cause);
    expect((await readdir(directory)).sort()).toEqual([key(1)]);
    expect(await cache.put(key(1), new Uint8Array([9]))).toBe(true);
    expect(await cache.get(key(1), bytes => bytes[0] === 1)).toEqual(new Uint8Array([1, 2, 3, 4]));
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('serialized invalid readers cannot remove a queued replacement or overwrite a valid immutable hit', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'coast-image-cache-'));
  try {
    const cache = createImageCache(directory, { bytes: 12, files: 2, freeBytes: 0 });
    await cache.put(key(1), new Uint8Array([0]));
    const replacement = new Uint8Array([1, 2, 3, 4]);
    const results = await Promise.all([
      cache.get(key(1), bytes => bytes[0] === 1),
      cache.get(key(1), bytes => bytes[0] === 1),
      cache.put(key(1), replacement),
      cache.get(key(1), bytes => bytes[0] === 1),
    ]);
    expect(results).toEqual([null, null, true, replacement]);
    expect(await cache.put(key(1), new Uint8Array([9]))).toBe(true);
    expect(await cache.get(key(1), bytes => bytes[0] === 1)).toEqual(replacement);
    expect((await readdir(directory)).sort()).toEqual([key(1)]);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('a file the drive will not tell about, or a folder it will not read, never costs the other pictures', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'coast-image-cache-'));
  try {
    await restoreFile(directory, 1, 4);
    // A link to itself can't be looked at, and isn't simply gone either.
    await symlink(join(directory, key(2)), join(directory, key(2)));
    const heard: unknown[] = [], limits = { bytes: 100, files: 9, freeBytes: 0 };
    const cache = createImageCache(directory, limits, [], error => heard.push((error as NodeJS.ErrnoException).code));
    expect((await cache.get(key(1)))?.byteLength).toBe(4);
    expect(heard).toEqual(['ELOOP']);
    expect(await cache.get(key(2))).toBeNull();
    expect(await cache.put(key(3), new Uint8Array(4))).toBe(true);

    // A folder where the copies of an earlier version should be is in the way of reading at all.
    const old = join(directory, 'old');
    await mkdir(join(old, key(1)), { recursive: true });
    heard.length = 0;
    const stuck = createImageCache(directory, limits, [old], error => heard.push(error));
    const all = await Promise.all([1, 3, 4].map(i => stuck.get(key(i))));
    expect(all.map(bytes => bytes?.byteLength)).toEqual([4, 4, undefined]);
    expect(await stuck.put(key(5), new Uint8Array(4))).toBe(false);
    expect(heard.length).toBeGreaterThan(0);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

/** A cache that says which pictures it looked at by themselves, from what the system call would have been asked for. */
async function startAt(directory: string, limits = { bytes: 1e9, files: 1e6, freeBytes: 0 }) {
  const looked: string[] = [], before = { ...fs };
  const spies = (['stat', 'lstat', 'open', 'readFile', 'utimes'] as const).map(name => spyOn(fs, name).mockImplementation(((file: string, ...rest: unknown[]) => {
    if (`${file}`.endsWith('.image')) looked.push(`${file}`.slice(-70));
    return (before[name] as (...all: unknown[]) => unknown)(file, ...rest);
  }) as never));
  const cache = createImageCache(directory, limits);
  try { await cache.has(''); } finally { for (const spy of spies) spy.mockRestore(); }
  return { cache, looked };
}

test('a start with a list touches no picture, and still notices what is missing, new, left over or another size', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'coast-image-cache-'));
  try {
    for (const i of [1, 2, 3, 4]) await restoreFile(directory, i, 10 * i);
    const first = await startAt(directory);
    expect(first.looked.length).toBe(4);
    // Used last, so the next start has to know it by the list alone.
    await first.cache.get(key(1));
    await first.cache.save();

    const second = await startAt(directory);
    expect(second.looked).toEqual([]);
    expect(second.cache.bytes).toBe(100);
    await second.cache.save();

    await unlink(join(directory, key(3)));
    await restoreFile(directory, 5, 5);
    await writeFile(join(directory, key(2)), new Uint8Array(7));
    await writeFile(join(directory, `${key(6)}.abcdef-1234`), new Uint8Array(1));
    const limits = { bytes: 1000, files: 9, freeBytes: 0 };
    const third = await startAt(directory, limits);
    expect(third.looked).toEqual([key(5)]);
    expect(await third.cache.has(key(3))).toBe(false);
    expect(third.cache.bytes).toBe(10 + 20 + 40 + 5);
    expect((await readdir(directory)).sort()).toEqual([1, 2, 4, 5].map(key));
    // The list had another size for this one, and it is right once it is read.
    expect((await third.cache.get(key(2)))?.byteLength).toBe(7);
    expect(third.cache.bytes).toBe(10 + 7 + 40 + 5);
    expect(await third.cache.get(key(4), () => false)).toBeNull();
    limits.bytes = 20;
    await third.cache.fit();
    // The oldest go first: the one restored with an old date, then the rest by when they were read.
    expect((await readdir(directory)).sort()).toEqual([1, 2].map(key));
  } finally { await rm(directory, { recursive: true, force: true }); await rm(`${directory}.list`, { force: true }); }
});

test('a broken list counts as none', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'coast-image-cache-'));
  try {
    await restoreFile(directory, 1, 4);
    await restoreFile(directory, 2, 6);
    for (const text of ['', 'something else', `coast pictures 1\n${key(1).slice(0, 64)} -4 1\n${key(2).slice(0, 64)}`]) {
      await writeFile(`${directory}.list`, text);
      const { cache, looked } = await startAt(directory);
      expect(looked.length).toBe(2);
      expect(cache.bytes).toBe(10);
    }
  } finally { await rm(directory, { recursive: true, force: true }); await rm(`${directory}.list`, { force: true }); }
});

test('without a list only some are looked at, the rest count as the usual size, and the limit still holds', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'coast-image-cache-'));
  try {
    for (let i = 0; i < 1500; i++) await writeFile(join(directory, key(i)), new Uint8Array(100));
    const { cache, looked } = await startAt(directory, { bytes: 120_000, files: 1e6, freeBytes: 0 });
    expect(looked.length).toBe(1000);
    expect(cache.bytes).toBe(120_000);
    const names = await readdir(directory);
    expect(names.length).toBe(1200);
    // Nobody knows when the others were used, so they went before any that is known.
    expect(looked.every(file => names.includes(file))).toBe(true);
    await cache.save();
    const again = await startAt(directory);
    expect(again.looked).toEqual([]);
    expect(again.cache.bytes).toBe(120_000);
  } finally { await rm(directory, { recursive: true, force: true }); await rm(`${directory}.list`, { force: true }); }
});

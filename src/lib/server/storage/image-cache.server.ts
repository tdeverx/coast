import { mkdir, readdir, readFile, rename, rmdir, stat, utimes, statfs, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/** `bytes` is read afresh each time, so a limit someone changes counts from the next picture on, or at once with `fit`. */
export type ImageCacheLimits = { bytes: number; files: number; freeBytes: number; pendingBytes?: number; pendingWrites?: number };
export type ImageCache = ReturnType<typeof createImageCache>;
const defaults: ImageCacheLimits = { bytes: 1024 ** 3, files: 10_000, freeBytes: 128 * 1024 ** 2 };
const name = /^[a-f0-9]{64}\.image$/, temporaryName = /^[a-f0-9]{64}\.image\.[a-f0-9-]+$/;
/** How many files are looked at together while the folder is read. */
const together = 64;
/** A file read again after this long is dated anew, so what is used most is still known after a restart. */
const dated = 24 * 60 * 60_000;

/**
 * One app process owns the cache. Admission includes temporary-file allocation. Whatever was used longest ago goes
 * first. `adopts` are folders of an earlier version, whose files move in the first time. `troubled` hears why the folder,
 * or a file in it, could not be read.
 */
export function createImageCache(directory: string, limits: ImageCacheLimits = defaults, adopts: string[] = [], troubled: (error: unknown) => void = () => {}) {
  // Oldest use first: a file that is used goes to the end.
  const entries = new Map<string, { bytes: number; used: number }>();
  let totalBytes = 0;
  let pendingBytes = 0;
  let pendingWrites = 0;
  let ready: Promise<void> | undefined;
  const maxPendingBytes = limits.pendingBytes ?? 64 * 1024 ** 2;
  const maxPendingWrites = limits.pendingWrites ?? 16;
  let tail: Promise<unknown> = Promise.resolve();
  const serial = <T>(operation: () => Promise<T>): Promise<T> => {
    const next = tail.then(operation);
    tail = next.catch(() => {});
    return next;
  };
  /** One picture is read and written in turn, so nothing removes what just replaced it. Different ones do not wait for each other. */
  const turns = new Map<string, Promise<unknown>>();
  const inTurn = <T>(key: string, operation: (before: Promise<unknown> | undefined) => Promise<T>): Promise<T> => {
    const mine = operation(turns.get(key));
    const settled = mine.catch(() => {}).then(() => { if (turns.get(key) === settled) turns.delete(key); });
    turns.set(key, settled);
    return mine;
  };
  /** The first file of this round that could not be looked at. */
  let unread: unknown;
  const missing = (error: unknown) => (error as NodeJS.ErrnoException).code === 'ENOENT';
  const remove = (file: string) => unlink(file).catch(error => { if (!missing(error)) throw error; });

  function deleteEntry(key: string) {
    totalBytes -= entries.get(key)?.bytes ?? 0;
    entries.delete(key);
  }
  function setEntry(key: string, bytes: number, used: number) {
    deleteEntry(key);
    totalBytes += bytes;
    entries.set(key, { bytes, used });
  }
  async function adopt() {
    for (const old of adopts) {
      const files = await readdir(old).catch(error => { if (missing(error)) return []; throw error; });
      for (const file of files) {
        if (name.test(file)) await rename(join(old, file), join(directory, file));
        else if (temporaryName.test(file)) await remove(join(old, file));
      }
      // Something else in there is not ours to remove.
      await rmdir(old).catch(() => {});
    }
  }
  /** One file that is gone, or that the drive won't tell about, doesn't cost all the others. Read later, it counts from then on. */
  async function look(file: string) {
    try {
      return await stat(file);
    } catch (error) {
      if (!missing(error)) unread ??= error;
      return undefined;
    }
  }
  async function initialize() {
    unread = undefined;
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await adopt();
    const found: { key: string; bytes: number; used: number }[] = [];
    const files = await readdir(directory);
    for (let at = 0; at < files.length; at += together) {
      await Promise.all(files.slice(at, at + together).map(async file => {
        if (temporaryName.test(file)) await remove(join(directory, file));
        else if (name.test(file)) {
          const info = await look(join(directory, file));
          if (info) found.push({ key: file, bytes: info.size, used: info.mtimeMs });
        }
      }));
    }
    entries.clear();
    totalBytes = 0;
    for (const { key, bytes, used } of found.sort((a, b) => a.used - b.used)) setEntry(key, bytes, used);
    await trim(0, 0);
    if (unread) troubled(unread);
  }
  /** Reads the folder once. A folder that could not be read is tried again the next time. */
  function start() {
    ready ??= serial(initialize).catch(error => {
      ready = undefined;
      troubled(error);
      throw error;
    });
    return ready;
  }
  async function trim(bytes: number, files: number) {
    for (const key of entries.keys()) {
      if (totalBytes + bytes <= limits.bytes && entries.size + files <= limits.files) return;
      await remove(join(directory, key));
      deleteEntry(key);
    }
  }
  async function read(key: string) {
    try {
      return await readFile(join(directory, key));
    } catch (error) {
      // Its source may well have it while the drive doesn't.
      if (missing(error)) deleteEntry(key);
      else troubled(error);
      return null;
    }
  }
  function use(key: string, bytes: Uint8Array) {
    const now = Date.now(), before = entries.get(key)?.used ?? now;
    setEntry(key, bytes.byteLength, now);
    if (now - before > dated) void utimes(join(directory, key), now / 1000, now / 1000).catch(() => {});
    return bytes;
  }
  return {
    /** Reads of different pictures do not wait for each other, nor for what is being written. Without the list of what is there the file itself still says. */
    get(key: string, valid?: (bytes: Uint8Array) => boolean): Promise<Uint8Array | null> {
      return inTurn(key, async before => {
        await before;
        await start().catch(() => {});
        const bytes = await read(key);
        if (!bytes) return null;
        // A validator failure must propagate without being mistaken for a missing file.
        if (!valid || valid(bytes)) return use(key, bytes);
        await remove(join(directory, key));
        deleteEntry(key);
        return null;
      });
    },
    async has(key: string) {
      await start();
      return entries.has(key);
    },
    async put(key: string, bytes: Uint8Array): Promise<boolean> {
      // Decline optional persistence before retaining another body in the disk queue.
      const reservedBytes = bytes.byteLength;
      if (pendingWrites >= maxPendingWrites || reservedBytes > maxPendingBytes - pendingBytes) return false;
      pendingWrites++;
      pendingBytes += reservedBytes;
      try {
        // Keeping it is only for the next time, so whoever has the picture in hand gets it all the same.
        const up = start().then(() => true, () => false);
        return await inTurn(key, before => serial(async () => {
          if (!await up) return false;
          await before;
          if (entries.has(key)) return true;
          if (reservedBytes > limits.bytes || limits.files < 1) return false;
          await trim(reservedBytes, 1);
          const space = await statfs(directory);
          if (space.bavail * space.bsize - reservedBytes < limits.freeBytes) return false;
          const temporary = join(directory, `${key}.${crypto.randomUUID()}`);
          try {
            await writeFile(temporary, bytes, { mode: 0o600 });
            await rename(temporary, join(directory, key));
            setEntry(key, reservedBytes, Date.now());
            return true;
          } finally {
            await remove(temporary);
          }
        }));
      } finally {
        pendingWrites--;
        pendingBytes -= reservedBytes;
      }
    },
    /** Makes what is kept fit the limit now, after someone lowered it. */
    async fit() {
      await start();
      await serial(() => trim(0, 0));
    },
    /** Lets go of everything `keeps` says no to. */
    async only(keeps: (key: string) => boolean) {
      await start();
      await serial(async () => {
        for (const key of [...entries.keys()]) {
          if (keeps(key)) continue;
          await remove(join(directory, key));
          deleteEntry(key);
        }
      });
    },
    get bytes() { return totalBytes; },
    get room() { return limits.bytes - totalBytes; },
  };
}

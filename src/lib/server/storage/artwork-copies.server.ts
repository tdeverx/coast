import { createHash } from 'node:crypto';
import { join } from 'node:path';
import sharp from 'sharp';
import { artworkSizes, type ArtworkSize } from '#lib/media/artwork-sizes.js';
import { classifyFailure, diagnosticErrorCode, logDiagnostic } from '#lib/server/diagnostics/index.js';
import { dataDirectory } from '#lib/server/security/credentials.js';
import { createSharedFlights } from '#lib/server/utils/shared-flights.js';
import { createImageCache, type ImageCache, type ImageCacheLimits } from './image-cache.server';

const gib = 1024 ** 3;
/** What is always left free on the drive, whatever the limit says. */
const freeBytes = gib;
const files = 500_000;
const pending = { pendingBytes: 128 * 1024 ** 2, pendingWrites: 256 };

const told = new Set<string>();
/** Once for each reason, since a page asks for many pictures at once. */
function troubled(cause: unknown) {
  const failure = classifyFailure(cause), errorCode = diagnosticErrorCode(cause), why = errorCode ?? failure;
  if (told.has(why)) return;
  told.add(why);
  logDiagnostic('warn', 'application.failed', { operation: 'artwork', failure, errorCode });
}

type Copies = { limits: ImageCacheLimits; cache: ImageCache; picked: ImageCache };
const stores = new Map<string, Copies>();
function copies(): Copies {
  const root = join(dataDirectory(), 'artwork');
  let store = stores.get(root);
  if (!store) {
    const limits = { bytes: 10 * gib, files, freeBytes, ...pending };
    store = {
      limits,
      cache: createImageCache(join(root, 'copies'), limits, ['tmdb', 'servers', 'game-logos'].map(old => join(root, old)), troubled),
      // Someone chose these, so they stay until someone chooses again and count towards no limit.
      picked: createImageCache(join(root, 'picked'), { bytes: Number.MAX_SAFE_INTEGER, files, freeBytes, ...pending }, [], troubled),
    };
    stores.set(root, store);
  }
  return store;
}
/** Coast's own copies of artwork from every source, under the one limit an administrator sets. */
export function artworkCopies(limitGiB: number): ImageCache {
  const { limits, cache } = copies();
  const bytes = limitGiB * gib;
  if (limits.bytes !== bytes) {
    const less = bytes < limits.bytes;
    limits.bytes = bytes;
    if (less) void cache.fit().catch(() => {});
  }
  return cache;
}
/** Reads what is there before the first page asks for it: with tens of thousands of copies that takes a moment. */
export async function readCopies(limitGiB: number) {
  await Promise.all([artworkCopies(limitGiB), pickedArtwork()].map(one => one.has('')));
}
/** Writes down what is there, so the next start needn't look at every copy. */
export async function saveCopies() {
  await Promise.all([...stores.values()].flatMap(({ cache, picked }) => [cache.save(), picked.save()]));
}
/** The covers someone picked, as they were when they were picked. */
export const pickedArtwork = (): ImageCache => copies().picked;

export const copyKey = (scope: string) => `${createHash('sha256').update(scope).digest('hex')}.image`;
export const sizeKey = (key: string, size: ArtworkSize) => copyKey(`${key}/${size}/v1`);

// Drawing a picture smaller takes a processor core for a moment, so only a few are drawn at once and the rest wait.
const drawers = 3;
let drawing = 0;
const waiting: (() => void)[] = [];
async function drawn<T>(work: () => Promise<T>): Promise<T> {
  if (drawing >= drawers) await new Promise<void>(resolve => waiting.push(resolve));
  else drawing++;
  try {
    return await work();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else drawing--;
  }
}

/** Both sizes from one decoding, since a page asks for both. */
async function drawSizes(source: Uint8Array): Promise<Record<ArtworkSize, Uint8Array>> {
  const { card, tiny } = artworkSizes;
  const drawnCard = await sharp(source, { limitInputPixels: 40_000_000 }).rotate()
    .resize({ height: card.height, withoutEnlargement: true }).webp({ quality: card.quality }).toBuffer();
  const drawnTiny = await sharp(drawnCard).resize({ height: tiny.height }).blur(1.2).webp({ quality: tiny.quality, smartSubsample: true }).toBuffer();
  // A picture that was small already may well be lighter as it came.
  return { card: drawnCard.byteLength < source.byteLength ? drawnCard : source, tiny: drawnTiny };
}

const flights = createSharedFlights<Record<ArtworkSize, Uint8Array> | null>();
/**
 * A picture in the size asked for, made from the whole one and kept beside it. Without a store it is only made. One that
 * can't be drawn is handed out as it came.
 */
export async function sizedCopy(store: Pick<ImageCache, 'put'> | undefined, key: string, size: ArtworkSize, source: Uint8Array, signal: AbortSignal): Promise<Uint8Array> {
  const sizes = await flights.run(key, signal, owned => drawn(async () => {
    owned.throwIfAborted();
    const made = await drawSizes(source).catch(() => null);
    if (made && store) await Promise.all((Object.keys(made) as ArtworkSize[]).map(one => store.put(sizeKey(key, one), made[one])));
    return made;
  }));
  return sizes?.[size] ?? source;
}

/** What asking ahead of time gets for a picture that is kept already: that it is there, without opening it. */
export const keptAlready = () => new Response(null);
/** Whether `pickedCopy` would have this size of it ready. */
export async function pickedAlready(address: string, size?: ArtworkSize) {
  const { picked, cache } = copies(), key = copyKey(address);
  return await picked.has(key) && (!size || await cache.has(sizeKey(key, size)));
}

/** The cover someone picked, under the address it was picked by. Its sizes are ordinary copies, since they can be drawn again. */
export async function pickedCopy(address: string, signal: AbortSignal, size?: ArtworkSize): Promise<Uint8Array | null> {
  const { picked, cache } = copies();
  const key = copyKey(address);
  if (!await picked.has(key)) return null;
  const whole = await (size && cache.get(sizeKey(key, size))) || await picked.get(key);
  if (!whole || !size || await cache.has(sizeKey(key, size))) return whole;
  return sizedCopy(cache, key, size, whole, signal);
}

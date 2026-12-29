import { comicCoverSource } from '#lib/reading/cover.js';
import { artworkSize } from '#lib/media/artwork-sizes.js';
import { getConfig } from '#lib/server/config.js';
import { classifyFailure } from '#lib/server/diagnostics/index.js';
import { secureProviderFetch } from '#lib/server/security/provider-fetch.js';
import { artworkCopies, copyKey, pickedArtwork, sizeKey, sizedCopy } from '#lib/server/storage/artwork-copies.server.js';
import { createArtworkFlights } from '../artwork-flight.server';
import { artworkTimeoutMs } from '../artwork-timeout';
import { imageType } from '../tmdb/artwork.server';

const flights = createArtworkFlights();
const isImage = (bytes: Uint8Array) => imageType(bytes) !== null;
export const comicCopyKey = (source: string) => copyKey(source);

/** A page of comics asks for all its covers at once. A few are fetched at a time and the rest wait, since a cover the browser is sent elsewhere for can't be read by glass. */
const most = 4;
let busy = 0;
const waiting = new Set<() => void>();
async function inTurn<T>(signal: AbortSignal, work: () => Promise<T>): Promise<T> {
  if (busy >= most) await new Promise<void>((resolve, reject) => {
    const next = () => { signal.removeEventListener('abort', leave); resolve(); };
    const leave = () => { waiting.delete(next); reject(signal.reason); };
    waiting.add(next);
    signal.addEventListener('abort', leave, { once: true });
  });
  else busy++;
  try {
    return await work();
  } finally {
    const [next] = waiting;
    if (next) { waiting.delete(next); next(); }
    else busy--;
  }
}

/** After it didn't answer, nobody waits for it for a while. */
const rest = 60_000;
/** The whole of one cover, so a slow one gives its place back. */
const longest = 10_000;
let away = 0;

async function download(source: string, signal: AbortSignal): Promise<Uint8Array | null> {
  if (away > Date.now()) return null;
  const { origin, pathname } = new URL(source);
  try {
    // As a stream it stays out of the line for facts about comics, which leaves 18 seconds between two requests. This has its own turns.
    const response = await secureProviderFetch({ baseUrl: origin, approved: true, allowedPorts: [443], timeoutMs: artworkTimeoutMs }, pathname,
      { signal: AbortSignal.any([signal, AbortSignal.timeout(longest)]), headers: { accept: 'image/*', 'User-Agent': 'Coast' } }, { stream: true, maxBytes: 20 * 1024 * 1024 });
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 429 || response.status >= 500) away = Date.now() + rest;
      return null;
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    return isImage(bytes) ? bytes : null;
  } catch (error) {
    signal.throwIfAborted();
    if (['timeout', 'network'].includes(classifyFailure(error))) away = Date.now() + rest;
    return null;
  }
}

/** A cover from Comic Vine, through the copies this server keeps. When Coast can't get it the browser may still, as it did before. */
export async function streamComicCover(path: string, request: Request): Promise<Response> {
  const { signal } = request;
  signal.throwIfAborted();
  const source = comicCoverSource(path);
  if (!source) return new Response('Image not found.', { status: 404 });
  const size = artworkSize(new URL(request.url).searchParams.get('size')), key = comicCopyKey(source);
  const { cacheServerArtwork, artworkCopiesGiB } = await getConfig();
  signal.throwIfAborted();
  const store = cacheServerArtwork ? artworkCopies(artworkCopiesGiB) : undefined;
  let bytes = size ? await store?.get(sizeKey(key, size), isImage) : undefined;
  if (!bytes) {
    const whole = await store?.get(key, isImage) ?? await pickedArtwork().get(key, isImage) ?? await flights.run(key, signal, owned => inTurn(owned, async () => {
      const fetched = await download(source, owned);
      owned.throwIfAborted();
      if (fetched) await store?.put(key, fetched);
      return fetched;
    }));
    signal.throwIfAborted();
    // The small stand-in is only worth having while it is small.
    if (!whole) return new Response(null, size === 'tiny' ? { status: 204, headers: { 'Cache-Control': 'no-store' } } : { status: 302, headers: { Location: source, 'Cache-Control': 'no-store' } });
    bytes = size ? await sizedCopy(store, key, size, whole, signal) : whole;
  }
  signal.throwIfAborted();
  return new Response(new Uint8Array(bytes), { headers: { 'Content-Type': imageType(bytes)!, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' } });
}

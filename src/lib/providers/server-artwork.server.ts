import { artworkCopies, copyKey, keptAlready, sizeKey, sizedCopy } from '#lib/server/storage/artwork-copies.server.js';
import { getConfig } from '#lib/server/config.js';
import type { ArtworkSize } from '#lib/media/artwork-sizes.js';
import { createArtworkFlights } from './artwork-flight.server';
import { logoCropVariant, trimLogo } from '#lib/providers/logo-crop.server.js';

const flights = createArtworkFlights();
function valid(bytes: Uint8Array) {
  return bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
}
export function webpResponse(bytes: Uint8Array) {
  return new Response(new Uint8Array(bytes), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=3600', 'Vary': 'Cookie, Authorization', 'X-Content-Type-Options': 'nosniff' } });
}
/** `ahead` is for copying before anyone looks: a picture that is kept is not opened. */
type Options = { logo?: boolean; size?: ArtworkSize; ahead?: boolean };
const keyOf = (scope: string[], logo?: boolean) => copyKey(JSON.stringify(logo ? [...scope, logoCropVariant] : scope));

/** What Coast kept of a picture earlier, without asking its source. Call only for a scope this account may read. */
export async function keptArtwork(scope: string[], signal: AbortSignal, { logo, size }: Options = {}): Promise<Response | null> {
  const config = await getConfig();
  signal.throwIfAborted();
  if (!config.cacheServerArtwork) return null;
  const cache = artworkCopies(config.artworkCopiesGiB);
  const key = keyOf(scope, logo);
  const sized = size ? await cache.get(sizeKey(key, size), valid) : null;
  if (sized) return webpResponse(sized);
  const whole = await cache.get(key, valid);
  signal.throwIfAborted();
  if (!whole) return null;
  return webpResponse(size ? await sizedCopy(cache, key, size, whole, signal) : whole);
}

/** Call only after the relay verifies this account's current authorization/access. */
export async function serverArtwork(scope: string[], download: (signal: AbortSignal) => Promise<Response>, signal: AbortSignal, { logo, size, ahead }: Options = {}): Promise<Response> {
  signal.throwIfAborted();
  const config = await getConfig();
  signal.throwIfAborted();
  const enabled = config.cacheServerArtwork;
  const cache = enabled ? artworkCopies(config.artworkCopiesGiB) : undefined;
  const key = keyOf(scope, logo);
  if (ahead && await cache?.has(size ? sizeKey(key, size) : key)) return keptAlready();
  if (size) {
    const sized = await cache?.get(sizeKey(key, size), valid);
    signal.throwIfAborted();
    if (sized) return webpResponse(sized);
  }
  let bytes = await cache?.get(key, valid) ?? null;
  signal.throwIfAborted();
  if (!bytes) {
    const fetchBytes = async (owned: AbortSignal) => {
      owned.throwIfAborted();
      const response = await download(owned);
      if (owned.aborted) {
        await response.body?.cancel();
        owned.throwIfAborted();
      }
      if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) {
        await response.body?.cancel();
        return null;
      }
      const fetched = new Uint8Array(await response.arrayBuffer());
      owned.throwIfAborted();
      if (!valid(fetched)) return null;
      const output = logo ? await trimLogo(fetched) : fetched;
      owned.throwIfAborted();
      if (output && cache && (await getConfig()).cacheServerArtwork) {
        owned.throwIfAborted();
        await cache.put(key, output);
      }
      return output ?? fetched;
    };
    // Both sizes of one picture are asked for together and share this one download.
    bytes = enabled || logo || size ? await flights.run(key, signal, fetchBytes) : await fetchBytes(signal);
    signal.throwIfAborted();
    if (!bytes) return new Response('Image unavailable.', { status: 404 });
  }
  if (size) bytes = await sizedCopy(cache, key, size, bytes, signal);
  signal.throwIfAborted();
  return webpResponse(bytes);
}

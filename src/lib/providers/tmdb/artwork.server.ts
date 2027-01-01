import { artworkCopies, copyKey, keptAlready, pickedArtwork, sizeKey, sizedCopy } from '#lib/server/storage/artwork-copies.server.js';
import { artworkSize, type ArtworkSize } from '#lib/media/artwork-sizes.js';
import { getConfig } from '#lib/server/config.js';
import { secureProviderFetch } from '#lib/server/security/provider-fetch.js';
import { createArtworkFlights } from '../artwork-flight.server';
import { artworkTimeoutMs } from '../artwork-timeout';
import { classifyFailure } from '#lib/server/diagnostics/index.js';
import { logoCropVariant, trimLogo } from '#lib/providers/logo-crop.server.js';

const flights = createArtworkFlights();
const imagePath = /^\/(w342|w780|w1280|original)\/([a-zA-Z0-9_-]+\.(?:jpg|jpeg|png|webp))$/;

/** Keep stored metadata canonical; only route displayed TMDB artwork through the cache when enabled. */
export function tmdbArtworkUrl(url: string | null | undefined, cache: boolean, logo = false) {
  if (!url) return url;
  const crop = logo && /\.(?:png|webp)$/.test(url);
  if (!cache && !crop) return url;
  const match = /^https:\/\/image\.tmdb\.org\/t\/p(\/.*)$/.exec(url);
  return match && imagePath.test(match[1]) ? `/api/v1/artwork/tmdb${match[1]}${crop ? `?variant=${logoCropVariant}` : ''}` : url;
}
export const tmdbCopyKey = (path: string, logo = false) => copyKey(logo ? `${path}/${logoCropVariant}` : path);
export function imageType(bytes: Uint8Array) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((byte, i) => bytes[i] === byte)) return 'image/png';
  if (
    String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
  )
    return 'image/webp';
  return null;
}
/** `ahead` is for copying before anyone looks: a picture that is kept is not opened. */
export async function streamTmdbArtwork(width: string, filename: string, request: Request, ahead = false) {
  request.signal.throwIfAborted();
  const path = `/${width}/${filename}`;
  if (!imagePath.test(path)) return new Response('Image not found.', { status: 404 });
  const origin = 'https://image.tmdb.org';
  const config = await getConfig();
  request.signal.throwIfAborted();
  const redirectToOrigin = () => new Response(null, { status: 302, headers: { Location: `${origin}/t/p${path}`, 'Cache-Control': 'no-store' } });
  const params = new URL(request.url).searchParams;
  const logo = params.get('variant') === logoCropVariant && /\.(?:png|webp)$/.test(filename);
  const size = logo ? undefined : artworkSize(params.get('size'));
  // The stand-in is only worth having while it is small. Without it the page waits for the picture itself.
  const elsewhere = () => size === 'tiny' ? new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } }) : redirectToOrigin();
  if (!config.cacheTmdbArtwork && !logo) return elsewhere();
  const key = tmdbCopyKey(path, logo);
  const respond = (bytes: Uint8Array) => {
    const type = imageType(bytes);
    return type
      ? new Response(new Uint8Array(bytes), {
          headers: {
            'Content-Type': type,
            'Cache-Control': 'private, max-age=3600',
            'X-Content-Type-Options': 'nosniff',
          },
        })
      : new Response('Unsupported image.', { status: 502 });
  };
  const store = config.cacheTmdbArtwork ? artworkCopies(config.artworkCopiesGiB) : undefined;
  const isImage = (bytes: Uint8Array) => imageType(bytes) !== null;
  // The sizes are the same whichever width they are drawn from, so there is one set of them for each picture.
  const largest = tmdbCopyKey(`/original/${filename}`, logo), sized = (one: ArtworkSize) => sizeKey(largest, one);
  if (ahead && await store?.has(size ? sized(size) : key)) return keptAlready();
  const cached = await store?.get(size ? sized(size) : key, isImage);
  request.signal.throwIfAborted();
  if (cached) return respond(cached);
  const whole = async (bytes: Uint8Array) => respond(size ? await sizedCopy(store, largest, size, bytes, request.signal) : bytes);
  const larger = async () => key === largest ? null : await store?.get(largest, isImage) ?? await pickedArtwork().get(largest, isImage);
  const kept = size && await store?.get(key, isImage) || await pickedArtwork().get(key, isImage) || size && await larger();
  request.signal.throwIfAborted();
  if (kept) return whole(kept);
  const pendingKey = key;
  // Bound aggregate memory/network work. Saturation still delivers artwork via the CDN.
  if (!flights.has(pendingKey) && flights.active >= 4) return elsewhere();
  const bytes = await flights.run(pendingKey, request.signal, async signal => {
      const upstream = await secureProviderFetch({ baseUrl: origin, approved: true, timeoutMs: artworkTimeoutMs }, `/t/p${path}`, {signal}, { maxBytes: 20 * 1024 * 1024 });
      if (signal.aborted) { await upstream.body?.cancel(); signal.throwIfAborted(); }
      if (!upstream.ok || !upstream.headers.get('content-type')?.startsWith('image/')) {
        await upstream.body?.cancel();
        return null;
      }
      const bytes = new Uint8Array(await upstream.arrayBuffer());
      signal.throwIfAborted();
      if (!imageType(bytes)) return null;
      const output = logo ? await trimLogo(bytes) : bytes;
      signal.throwIfAborted();
      if (output && store && (await getConfig()).cacheTmdbArtwork) { signal.throwIfAborted(); await store.put(key, output); }
      return output ?? bytes;
  }).catch(async error => {
    if (request.signal.aborted) throw error;
    // The same picture in another width is better than none while its source is away.
    const instead = await larger();
    if (instead) return instead;
    // The browser may still get there when Coast doesn't.
    if (!['timeout', 'network'].includes(classifyFailure(error))) throw error;
    return undefined;
  });
  request.signal.throwIfAborted();
  if (bytes === undefined) return elsewhere();
  return bytes ? whole(bytes) : new Response('Image unavailable.', { status: 404 });
}

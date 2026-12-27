import { and, eq } from 'drizzle-orm';
import { getJellyfin } from '#lib/providers/jellyfin/connection.server.js';
import { jellyfinAuthorization } from '#lib/providers/jellyfin/adapter.server.js';
import { instanceFetchConfig } from '#lib/providers/instances.server.js';
import { artworkTimeoutMs } from '#lib/providers/artwork-timeout.js';
import { serverArtwork } from '#lib/providers/server-artwork.server.js';
import { artworkSize } from '#lib/media/artwork-sizes.js';
import { getDb } from '#lib/server/db/index.js';
import { availability, providerItems } from '#lib/server/db/schema.js';
import { requireFeature } from '#lib/server/features.js';
import { decryptCredential, encryptCredential } from '#lib/server/security/credentials.js';
import { secureProviderFetch } from '#lib/server/security/provider-fetch.js';
import { mapConcurrent } from '#lib/server/utils/async.js';
import { companionFrameCrop, type VideoCrop } from './crop';
import { openTrailer } from './service.server';
import { trailerNames } from './trailer-names';

export type LocalTrailer = { id: string; name: string; url: string; picture: string; crop: string };
/** A row of them, not an archive. */
const most = 12;

/** Every trailer beside a title in its library that a browser can play as it is. Their crops are asked for one at a time, since the companion may have to look at the video first. */
export async function getTrailers(userId: string, mediaId: string, signal?: AbortSignal): Promise<{ trailers: LocalTrailer[] }> {
  signal?.throwIfAborted();
  await requireFeature(userId, 'playback');
  await requireFeature(userId, 'screen');
  const rows = await getDb()
    .select({ connectionId: availability.connectionId, externalId: providerItems.externalId })
    .from(availability)
    .innerJoin(providerItems, eq(providerItems.id, availability.providerItemId))
    .where(and(eq(availability.userId, userId), eq(availability.mediaId, mediaId), eq(availability.state, 'available')));
  for (const row of rows)
    try {
      const { adapter, connection } = await getJellyfin(userId, row.connectionId);
      const account = connection.externalUserId!;
      const local = (await adapter.localTrailers(account, row.externalId, signal)).filter(({ id }) => /^[\w-]+$/.test(id)).slice(0, most);
      const playable = await mapConcurrent(local, 3, async (trailer) => {
        try {
          const info = await adapter.playbackInfo(trailer.id, account,
            { containers: ['mp4', 'm4v'], videoCodecs: ['h264'], audioCodecs: ['aac', 'mp3'], nativeHls: false, hlsJs: false }, 20_000_000, { signal });
          const source = info.sources.find((one) => one.directPlay && ['mp4', 'm4v'].includes(one.container || '') && one.streams.some(({ type, codec }) => type === 'Video' && codec === 'h264'));
          return source ? { ...trailer, source } : undefined;
        } catch {
          signal?.throwIfAborted();
          return undefined; // One that can't be read leaves the others in place.
        }
      });
      const found = playable.filter((one) => !!one);
      if (!found.length) continue;
      const names = trailerNames(found.map(({ name }) => name));
      return {
        trailers: await Promise.all(found.map(async ({ id, source }, at) => {
          const frame = source.streams.find(({ type }) => type === 'Video');
          const token = encodeURIComponent(await encryptCredential(JSON.stringify({
            userId, mediaId, connectionId: connection.id, trailerId: id, sourceId: source.id,
            frame: frame?.width && frame.height ? { width: frame.width, height: frame.height } : undefined,
            expiresAt: Date.now() + 24 * 3_600_000,
          })));
          const route = `/api/v1/trailer/${mediaId}`;
          return { id, name: names[at], url: `${route}?resource=${token}`, picture: `${route}/picture?resource=${token}`, crop: `${route}/crop?resource=${token}` };
        })),
      };
    } catch {
      signal?.throwIfAborted();
      /* Another library may still have them. */
    }
  return { trailers: [] };
}

/** The still its server took of a trailer. */
export async function trailerPicture(userId: string, mediaId: string, request: Request): Promise<Response> {
  const opened = await openTrailer(userId, mediaId, request);
  if (opened instanceof Response) return opened;
  const { connection, instance } = await getJellyfin(userId, opened.connectionId);
  const scope = [instance.id, instance.serverIdentity ?? '', instance.baseUrl, connection.id, String(connection.accountGeneration), 'trailer', opened.trailerId, 'Primary'];
  return serverArtwork(scope, async (signal) => {
    const { accessToken } = JSON.parse(await decryptCredential(connection.credentials!)) as { accessToken: string };
    return secureProviderFetch(
      { ...await instanceFetchConfig(instance), timeoutMs: artworkTimeoutMs },
      `/Items/${encodeURIComponent(opened.trailerId)}/Images/Primary/0?format=Webp&maxWidth=1280&quality=85`,
      { headers: { Authorization: jellyfinAuthorization(userId, accessToken) }, signal },
      { maxBytes: 10 * 1024 * 1024 }
    );
  }, request.signal, { size: artworkSize(new URL(request.url).searchParams.get('size')) });
}

/** Which part of a trailer is film. Without the companion there is nothing to say, and it plays as it is. */
export async function trailerCrop(userId: string, mediaId: string, request: Request): Promise<Response> {
  const opened = await openTrailer(userId, mediaId, request);
  if (opened instanceof Response) return opened;
  const { adapter } = await getJellyfin(userId, opened.connectionId);
  let crop: VideoCrop | null = null;
  try {
    const found = await adapter.mediaCrop(opened.trailerId, AbortSignal.any([request.signal, AbortSignal.timeout(22_000)]));
    crop = opened.frame ? companionFrameCrop(found, opened.frame.width, opened.frame.height) : found;
  } catch { request.signal.throwIfAborted(); }
  return Response.json({ crop }, { headers: { 'Cache-Control': 'private, no-store' } });
}

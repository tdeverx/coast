import { serverArtwork } from './server-artwork.server';
import { fallbackArtwork } from './tmdb/fallback.server';
import { artworkTypes, isArtworkType } from '#lib/artwork.js';
import { and, eq, sql } from 'drizzle-orm';
import { getDb } from '#lib/server/db/index.js';
import { availability, providerItems } from '#lib/server/db/schema.js';
import { getJellyfin } from './jellyfin/connection.server';
import { instanceFetchConfig } from './instances.server';
import { jellyfinAuthorization } from './jellyfin/adapter.server';
import { decryptCredential } from '#lib/server/security/credentials.js';
import { secureProviderFetch } from '#lib/server/security/provider-fetch.js';
import { artworkTimeoutMs } from './artwork-timeout';

/** Relay authorized Jellyfin artwork; use TMDB when the source image is missing. */
export async function streamArtwork(
  userId: string,
  instanceId: string,
  itemId: string,
  type: string,
  request: Request,
  restricted = false
) {
  request.signal.throwIfAborted();
  if (!isArtworkType(type) || !/^[-\w]{1,100}$/.test(itemId))
    return new Response('Image not found.', { status: 404 });
  const [record] = await getDb()
    .select({ connectionId: availability.connectionId, mediaId: providerItems.mediaId })
    .from(availability)
    .innerJoin(providerItems, eq(providerItems.id, availability.providerItemId))
    .where(
      and(
        eq(availability.userId, userId),
        eq(providerItems.instanceId, instanceId),
        eq(providerItems.externalId, itemId),
        eq(availability.state, 'available'),
        restricted ? sql`exists(select 1 from coast_managed_catalogue(${userId}::uuid) c
          where c.connection_id=${availability.connectionId} and c.instance_id=${providerItems.instanceId}
          and coast_managed_observation(${availability.source},${availability.verifiedAt},c.access_after))
          and coast_managed_work_visible(${userId}::uuid,${providerItems.mediaId})
          and coast_home_item_allowed(${userId}::uuid,${availability.connectionId},${providerItems.id})` : undefined,
        sql`exists(select 1 from works w where w.id=${providerItems.mediaId} and coast_category_enabled(${userId}::uuid,w.category))`
      )
    )
    .limit(1);
  if (!record) return new Response('Image unavailable.', { status: 404 });
  const { connection, instance } = await getJellyfin(userId, record.connectionId);
  const params = new URL(request.url).searchParams;
  const tag = params.get('tag') || '';
  const index = params.get('index') || '0';
  if (!/^\d{1,5}$/.test(index)) return new Response('Invalid image index.', { status: 400 });
  if (tag.length > 100) return new Response('Invalid image.', { status: 400 });
  const credentials = JSON.parse(await decryptCredential(connection.credentials!)) as {
    accessToken: string;
  };
  const query = new URLSearchParams({
    format: 'Webp',
    maxWidth: ['backdrop', 'banner', 'thumb', 'screenshot', 'chapter', 'menu'].includes(type)
      ? '1920'
      : '780',
    quality: '85',
    ...(tag ? { tag } : {}),
  });
  const unavailable = () =>
    record.mediaId
      ? fallbackArtwork(record.mediaId, type)
      : new Response('Image unavailable.', { status: 404 });
  let response: Response;
  try {
    response = await serverArtwork([instance.id,instance.serverIdentity??'',instance.baseUrl,connection.id,String(connection.accountGeneration),itemId,type,index,query.toString(),tag || String(Math.floor(Date.now()/3600000))],async signal=>secureProviderFetch(
      { ...await instanceFetchConfig(instance), timeoutMs: artworkTimeoutMs },
      `/Items/${encodeURIComponent(itemId)}/Images/${artworkTypes[type].jellyfin}/${Number(index)}?${query}`,
      {
        headers: { Authorization: jellyfinAuthorization(userId, credentials.accessToken) },
        signal,
      },
      { maxBytes: 10 * 1024 * 1024 }
    ),request.signal,type==='logo');
  } catch (error) {
    if (request.signal.aborted) throw error;
    return unavailable();
  }
  return response.ok ? response : unavailable();
}

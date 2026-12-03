import { requireFeature } from '#lib/server/features.js';
import { serverArtwork } from '#lib/providers/server-artwork.server.js';
import * as v from 'valibot';
import { getJellyfin } from '#lib/providers/jellyfin/connection.server.js';
import { jellyfinMusicIdSchema } from '#lib/providers/jellyfin/music.server.js';
import { instanceFetchConfig, instanceServerUrl } from '#lib/providers/instances.server.js';
import { decryptCredential } from '#lib/server/security/credentials.js';
import { secureProviderFetch } from '#lib/server/security/provider-fetch.js';
import { jellyfinAuthorization } from '#lib/providers/jellyfin/adapter.server.js';

export async function streamMusicArtwork(
  userId: string,
  connectionId: string,
  id: string,
  request: Request
) {
  request.signal.throwIfAborted();
  v.parse(jellyfinMusicIdSchema, id);
  await requireFeature(userId,'music');
  const { adapter, connection, instance } = await getJellyfin(userId, connectionId);
  // Verify music type and access through this account before fetching artwork.
  const item = await adapter.musicItem(connection.externalUserId!, id,request.signal);
  request.signal.throwIfAborted();
  const origin = [instance.id, instance.serverIdentity ?? '', instance.baseUrl];
  const scope = instance.serverIdentity && item.primaryImageTag
    ? [...origin, instanceServerUrl(instance), 'music-primary', item.id, item.primaryImageTag, '780', '85']
    : [...origin, connection.id, String(connection.accountGeneration), id, 'Primary', '780', String(Math.floor(Date.now() / 3_600_000))];
  return serverArtwork(scope, async signal => {
    const credentials = JSON.parse(await decryptCredential(connection.credentials!)) as { accessToken: string };
    return secureProviderFetch(
      await instanceFetchConfig(instance),
      `/Items/${encodeURIComponent(id)}/Images/Primary/0?format=Webp&maxWidth=780&quality=85`,
      { headers: { Authorization: jellyfinAuthorization(userId, credentials.accessToken) }, signal },
      { maxBytes: 10 * 1024 * 1024 }
    );
  },request.signal);
}

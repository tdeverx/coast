import { and, eq } from 'drizzle-orm';
import { getJellyfin } from '#lib/providers/jellyfin/connection.server.js';
import { versionedArtwork } from '#lib/providers/artwork.server.js';
import { getDb } from '#lib/server/db/index.js';
import { availability, providerItems } from '#lib/server/db/schema.js';
import { requireFeature } from '#lib/server/features.js';

export type Scene = { at: number; name?: string; picture?: string };
/** A name every file without names gets: a word and a number, or the time it begins at. It says nothing. */
const nameless = /^(?:\p{L}+\.?\s*)?[\d\s:.,-]+$/u;

/** The parts of a movie or an episode, as its own server cut it, with the picture that server took of each. Without any, or while the server can't be reached, there are none. */
export async function getScenes(userId: string, mediaId: string, signal?: AbortSignal): Promise<{ scenes: Scene[] }> {
  signal?.throwIfAborted();
  await requireFeature(userId, 'screen');
  const rows = await getDb()
    .select({ connectionId: availability.connectionId, externalId: providerItems.externalId, kind: providerItems.kind })
    .from(availability)
    .innerJoin(providerItems, eq(providerItems.id, availability.providerItemId))
    .where(and(eq(availability.userId, userId), eq(availability.mediaId, mediaId), eq(availability.state, 'available')));
  for (const row of rows) {
    if (row.kind !== 'movie' && row.kind !== 'episode') continue;
    try {
      const { adapter, connection, instance } = await getJellyfin(userId, row.connectionId);
      const found = await adapter.scenes(row.externalId, connection.externalUserId!, signal);
      const parts = found.filter(({ start }) => Number.isFinite(start) && start >= 0).sort((a, b) => a.start - b.start);
      if (parts.length < 2) continue;
      return { scenes: parts.map(({ start, name, tag, index }) => ({
        at: start,
        name: name && !nameless.test(name) ? name.slice(0, 200) : undefined,
        picture: tag && versionedArtwork(instance.id, row.externalId, 'chapter', tag, index),
      })) };
    } catch {
      signal?.throwIfAborted();
      /* Another library may still have them. */
    }
  }
  return { scenes: [] };
}

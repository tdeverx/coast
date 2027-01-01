import { and, eq } from 'drizzle-orm';
import type { Database } from '#lib/server/db/index.js';
import { removedTrackingSources, trackingEvents } from '#lib/server/db/schema.js';
import { APART } from './apart';

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/** Something was watched in a mix. It stands in the history like any other time, and nothing that says where someone is hears of it.
 * Gives the id of the event, or nothing when it was there already or was taken out of the history. The caller holds the lock of the user. */
export async function watchedApart(tx: Transaction, userId: string, watch: { mediaId: string; sourceEventId: string; durationSeconds?: number; editionId?: string; tells: boolean }) {
  const [gone] = await tx.select({ id: removedTrackingSources.sourceEventId }).from(removedTrackingSources).where(and(
    eq(removedTrackingSources.userId, userId), eq(removedTrackingSources.source, APART), eq(removedTrackingSources.sourceEventId, watch.sourceEventId)));
  if (gone) return;
  const { tells, ...one } = watch;
  const [event] = await tx.insert(trackingEvents).values({ ...one, userId, action: 'watch', source: APART, positionSeconds: 0, rewatch: true, value: tells || null })
    .onConflictDoNothing().returning({ id: trackingEvents.id });
  if (!event) return;
  const { emitWebhook } = await import('#lib/server/public-api/webhooks.server.js');
  await emitWebhook(tx, userId, 'tracking.changed', { workId: watch.mediaId, action: 'watch' });
  return event.id;
}

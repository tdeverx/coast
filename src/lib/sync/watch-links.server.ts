import { and, eq, sql } from 'drizzle-orm';
import type { Database } from '#lib/server/db/index.js';
import { providerConnections, watchProviderLinks } from '#lib/server/db/schema.js';

export type WatchTransaction = Parameters<Parameters<Database['transaction']>[0]>[0];

// Bind the receipt to the exact source play without retaining the watch
// time after deletion. All three readers alias the tracking event as e.
export const traktWatchHash = (when = sql`e.occurred_at`) =>
  sql`encode(sha256(convert_to(e.id::text||':'||e.media_id::text||':'||e.source_event_id||':'||
    to_char(${when} at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'UTF8')),'hex')`;

export const traktPlayReference = (id: unknown) =>
  typeof id === 'number' && Number.isSafeInteger(id) && id > 0 ? String(id) : undefined;

export function watchLink(tx: WatchTransaction, accountId: string, mediaId: string, reference: string) {
  return tx.select({ watchId: watchProviderLinks.watchId }).from(watchProviderLinks)
    .where(and(eq(watchProviderLinks.accountId, accountId), /^\d+$/.test(reference) ? sql`${watchProviderLinks.reference} ~ '^[0-9]+$'` : eq(watchProviderLinks.mediaId, mediaId),
      eq(watchProviderLinks.reference, reference))).limit(1);
}

/** A receipt cannot adopt a different account's play or resurrect a removed watch. */
export async function linkWatch(tx: WatchTransaction, userId: string, connectionId: string, generation: string,
  mediaId: string, reference: string, watchId: string,
  evidence: { jellyfin?: { playCount: number; positionSeconds: number }; traktAction?: string } = {}) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId}, 0))`);
  const [connection] = await tx.select({ accountId: providerConnections.syncAccountId }).from(providerConnections)
    .where(and(eq(providerConnections.id, connectionId), eq(providerConnections.userId, userId),
      eq(providerConnections.accountGeneration, generation), eq(providerConnections.status, 'connected'))).for('share');
  if (!connection?.accountId) return;
  if (/^\d+$/.test(reference)) {
    const [existing] = await watchLink(tx, connection.accountId, mediaId, reference);
    if (existing) return;
  }
  return tx.execute<{ watchId: string | null }>(sql`
    insert into watch_provider_links (account_id,media_id,reference,watch_id,jellyfin_observation,trakt_action)
    select ${connection.accountId}::uuid,${mediaId}::uuid,${reference}::text,e.id,${evidence.jellyfin ?? null}::jsonb,${evidence.traktAction ?? null}::text
    from tracking_events e
    where e.id=${watchId} and e.user_id=${userId} and e.media_id=${mediaId}
      and e.action='watch' and e.applied and e.merged_into is null
    union all
    select ${connection.accountId}::uuid,${mediaId}::uuid,${reference}::text,null::uuid,null::jsonb,null::text
    from removed_tracking_sources t where t.user_id=${userId} and t.source='removed-coast-event' and t.source_event_id=${watchId}
    on conflict do nothing returning watch_id as "watchId"`);
}

/** Match check-in and manual-watch clocks in either arrival order. Ambiguous matches stay separate. */
export async function nearbyUnlinkedWatch(tx: WatchTransaction, userId: string, accountId: string,
  mediaId: string, occurredAt: string, observation: { provider:'trakt'|'jellyfin'; kind:'movie'|'episode'; runtimeSeconds?:number; action?:string }) {
  const before = 5 * 60;
  const after = 30 * 60;
  const duration = Math.min(Math.max(observation.runtimeSeconds || (observation.kind === 'movie' ? 7200 : 2700),0),6 * 3600);
  const lower = observation.provider === 'trakt' && observation.action !== 'checkin' && observation.action !== 'scrobble'
    ? duration + after : observation.provider === 'jellyfin' ? duration + before : before;
  const upper = observation.provider === 'trakt' ? observation.action === 'checkin' ? duration + before : before : duration + after;
  const instant = sql`${occurredAt}::timestamptz`;
  const eligible = observation.provider === 'trakt' ? sql`true` : sql`case
    when e.source<>'trakt' then e.occurred_at between ${instant}-interval '5 minutes' and ${instant}+interval '5 minutes'
    when exists(select 1 from watch_provider_links l where l.watch_id=e.id and l.trakt_action='checkin')
      then e.occurred_at<=${instant}+interval '5 minutes'
    when exists(select 1 from watch_provider_links l where l.watch_id=e.id and l.trakt_action='scrobble')
      then e.occurred_at between ${instant}-interval '5 minutes' and ${instant}+interval '5 minutes'
    else e.occurred_at>=${instant}-interval '5 minutes' end`;
  const rows = await tx.execute<{ id: string }>(sql`
    select e.id from tracking_events e where e.user_id=${userId} and e.media_id=${mediaId}
      and e.action='watch' and e.applied and e.merged_into is null and e.occurred_at_known
      and e.occurred_at between ${instant}-make_interval(secs=>${lower}) and ${instant}+make_interval(secs=>${upper})
      and e.source <> ${observation.provider} and ${eligible}
      and not exists (select 1 from watch_provider_links link where link.account_id=${accountId} and link.watch_id=e.id)
    limit 2`);
  return rows.length === 1 ? rows[0].id : undefined;
}

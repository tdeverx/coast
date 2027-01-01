import { sql, type SQL } from 'drizzle-orm';
import { moves, told } from './apart';
import { historyScope } from './history-scope.server';
/** Ignore no-op watch observations while retaining explicit rewatches and watches after unwatch. */
export function recordedWatches(userId: string, mediaId?: string | string[], /** `told` leaves out what was watched in a mix and only counts in Coast, `moves` all that was watched in one. */ which: 'all' | 'told' | 'moves' = 'all') {
  return sql`select *, ((rewatch and not trakt_play) or prior_watches > 0) as rewatched from (
    select e.id as event_id, e.media_id, e.action, e.source, e.rewatch,
      (e.source='trakt' and coalesce(e.source_event_id like '%:history:%',false)) as trakt_play, e.occurred_at, e.occurred_at_known, e.edition_id, m.kind,
      lag(e.action) over (partition by e.media_id order by e.occurred_at, e.created_at, e.id) as prior,
      count(*) filter(where e.action = 'watch') over (partition by e.media_id order by e.occurred_at, e.created_at, e.id rows between unbounded preceding and 1 preceding) as prior_watches
    from tracking_events e join media m on m.id = e.media_id
    where e.user_id = ${userId} and e.applied and e.action in ('watch','unwatch') and m.kind in ('movie','episode') and e.merged_into is null ${which === 'all' ? sql`` : sql`and ${(which === 'told' ? told : moves)(sql`e`)}`} and ${Array.isArray(mediaId)
      ? sql`e.media_id in (select jsonb_array_elements_text(${JSON.stringify(mediaId)}::jsonb)::uuid)`
      : mediaId ? sql`e.media_id in (${historyScope(mediaId)})` : sql`true`}
  ) events where action = 'watch' and (trakt_play or rewatch or prior is distinct from 'watch')`;
}

/** Out-of-order arrivals can displace an earlier first play without rewriting
 * its stored event. Use the same tie break as recordedWatches on audit rows. */
export function eventRewatch(event: SQL) {
  return sql`case when ${event}.source='trakt' and ${event}.action='watch'
    and ${event}.source_event_id like '%:history:%' then exists(
      select 1 from tracking_events earlier where earlier.user_id=${event}.user_id
        and earlier.media_id=${event}.media_id and earlier.action='watch' and earlier.applied
        and (earlier.occurred_at,earlier.created_at,earlier.id)<(${event}.occurred_at,${event}.created_at,${event}.id)
    ) else ${event}.rewatch end`;
}

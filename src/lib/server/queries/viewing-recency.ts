import { sql, type SQL } from 'drizzle-orm';
import { moves } from '#lib/core/tracking/apart.js';
import { media } from '../db/schema';

export const regularProgressItem = (id: SQL) => sql`not exists (
  select 1 from episodes e where e.media_id=${id} and (e.is_special or e.season_number <= 0)
) and not exists (select 1 from seasons s where s.media_id=${id} and s.season_number <= 0)`;

/** Known, accepted viewing dates only; parent cards inherit episode activity. */
export function viewingRecency(userId: string, root: SQL = sql`${media.id}`) {
  // The title and its episodes are found once, and both dates are looked up from there one by one.
  // The same title twice changes nothing, so nothing is sorted to leave doubles out.
  return sql`(select greatest(max(t.last_watched_at),max(seen.at))
    from (select ${root} as id) root
    cross join lateral (
      select root.id
      union all select e.media_id from show_episodes e
        cross join lateral (select 1 from media child where child.id=e.media_id and not child.catalogue_excluded offset 0) kept
        where (e.show_id=root.id or e.season_id=root.id) and not e.is_special and e.season_number>0
    ) related
    left join tracking_state t on t.user_id=${userId} and t.media_id=related.id
    cross join lateral (select max(event.occurred_at) as at from tracking_events event
      where event.user_id=${userId} and event.media_id=related.id
        and event.applied and event.occurred_at_known and ${moves(sql`event`)}
        and (event.action='watch' or (event.action='progress' and event.position_seconds>0))) seen)`;
}

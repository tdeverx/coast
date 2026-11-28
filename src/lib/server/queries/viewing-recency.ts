import { sql, type SQL } from 'drizzle-orm';
import { media } from '../db/schema';

export const regularProgressItem = (id: SQL) => sql`not exists (
  select 1 from episodes e where e.media_id=${id} and (e.is_special or e.season_number <= 0)
) and not exists (select 1 from seasons s where s.media_id=${id} and s.season_number <= 0)`;

/** Known, accepted viewing dates only; parent cards inherit episode activity. */
export function viewingRecency(userId: string, root: SQL = sql`${media.id}`) {
  const related = sql`select ${root}
    union select e.media_id from episodes e join media child on child.id=e.media_id
    where (e.show_id = ${root} or e.season_id = ${root})
      and not child.catalogue_excluded and not e.is_special and e.season_number>0`;
  return sql`greatest(
    (select max(t.last_watched_at) from tracking_state t
      where t.user_id = ${userId} and t.media_id in (${related})),
    (select max(e.occurred_at) from tracking_events e
      where e.user_id = ${userId} and e.media_id in (${related})
        and e.applied and e.occurred_at_known
        and (e.action = 'watch' or (e.action = 'progress' and e.position_seconds > 0)))
  )`;
}

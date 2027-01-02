import { sql, type SQL } from 'drizzle-orm';
import { rewatchFields } from '#lib/core/tracking/rewatch.server.js';
import type { ProgressOrder } from '#lib/progress-experiment.js';

/** The name it stands under: an episode or a season by its show, and without the article in front. */
const nameOf = (id: SQL) => sql`lower(regexp_replace(coalesce(
  (select named.title from media named where named.id=coalesce((select part.show_id from episodes part where part.media_id=${id}),(select part.show_id from seasons part where part.media_id=${id}),${id})),
  (select named.title from reading_works named where named.id=${id}),(select named.title from games named where named.id=${id}),(select named.title from audiobooks named where named.id=${id})),'^(the|a|an) +','','i'))`;

/** Seconds until the end of what is under way in it. What nobody started takes as long as it is, and a show as long as one of its episodes.
 * The title and its episodes are found first and their state looked up one by one: asked the other way, all someone ever tracked was read for every title. */
export function leftOf(userId: string, id: SQL) {
  const { watched, progress } = rewatchFields(userId, sql`t.media_id`, sql`t`);
  return sql`coalesce((select greatest(coalesce(nullif(t.duration_seconds,0),lasts.runtime_minutes*60)-t.position_seconds,0)
      from (select ${id} as id union all select part.media_id from show_episodes part where part.show_id=${id} and not part.is_special and part.season_number>0) own
        join tracking_state t on t.user_id=${userId} and t.media_id=own.id join media lasts on lasts.id=t.media_id
      where t.position_seconds>0 and not ${watched} and ${progress}>0
      order by t.updated_at desc,t.media_id limit 1),
    (select coalesce(whole.runtime_minutes,(select avg(coalesce(one.runtime_minutes,part.runtime_minutes)) from show_episodes part join media one on one.id=part.media_id
        where part.media_id=whole.id or (part.show_id=whole.id and part.season_number>0)))*60
      from media whole where whole.id=${id}))`;
}

/** What is left is only known of movies and shows, so everything else comes after them. Without an order each part keeps the latest first. */
export const progressOrder = (order: ProgressOrder | undefined, userId: string, id: SQL): SQL | undefined =>
  order === 'title' ? sql`${nameOf(id)} asc nulls last` : order === 'left' ? sql`${leftOf(userId, id)} asc nulls last` : undefined;

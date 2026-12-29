import { sql } from 'drizzle-orm';
import { workCardsById } from '#lib/collection/query.server.js';
import { getDb } from '#lib/server/db/index.js';
import { withReadCancellation } from '#lib/server/db/read-cancellation.js';
import { requireFeature } from '#lib/server/features.js';
import { recommendations } from './service.server';
import type { Highlights } from './highlights';

/** The weekly ranking counts different people. A run of episodes is one person on the show. */
export function friendHighlights(viewer: string, signal?: AbortSignal) {
  return withReadCancellation(signal, async (): Promise<Highlights> => {
    const config = await requireFeature(viewer, 'social');
    const db = getDb();
    const [week, incoming, recent] = await Promise.all([
      config.features.screen ? db.execute<{ id: string; people: string[] }>(sql`
        with circle as (
          select ${viewer}::uuid as id
          union all select case when user_a = ${viewer} then user_b else user_a end from friendships
          where state = 'accepted' and ${viewer}::uuid in (user_a, user_b)
        ), shared as materialized (
          select u.id, u.username from circle c join users u on u.id = c.id
          where coast_feature_enabled(u.id, 'social')
            and social_visible(u.id, ${viewer}, 'activity', 'screen')
            and social_visible(u.id, ${viewer}, 'details', 'screen')
        ), seen as (
          select distinct coalesce(e.show_id, a.work_id) as id, s.username from shared s
          join social_activity a on a.user_id = s.id
          join media m on m.id = a.work_id and not m.catalogue_excluded
          left join episodes e on e.media_id = a.work_id
          where a.event_kind = 'watch' and a.section = 'activity' and a.date_known
            and a.occurred_at between now() - interval '7 days' and now()
        )
        select id, array_agg(username order by username) as people from seen
        group by id having count(*) > 1 order by count(*) desc, id limit 10`) : [],
      recommendations(viewer, 1, false, true),
      db.execute<{ id: string }>(sql`
        select a.work_id as id from social_activity a join works w on w.id = a.work_id
        where a.user_id = ${viewer} and a.date_known and a.occurred_at <= now()
          and (a.event_kind = 'watch' and w.kind = 'movie' or a.event_kind in ('game-completed','reading-completed'))
          and coast_category_enabled(${viewer}, w.category)
          and not exists (select 1 from social_words r where r.user_id = a.user_id
            and r.work_id = a.work_id and r.kind = 'review')
        order by a.occurred_at desc, a.id desc limit 1`),
    ]);
    const sent = incoming.slice(0, 60).map(({ id, workId, username }) => ({ id, workId, username }));
    const ids = new Set([...week.map(row => row.id), ...sent.map(row => row.workId), ...recent.map(row => row.id)]);
    const titles = await workCardsById(viewer, viewer, [...ids]);
    const ranking = week.map(({ id, people }) => ({ id, people }));
    return { week: ranking, sent, review: recent[0]?.id, titles: Object.fromEntries(titles) };
  });
}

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
    const [week, incoming, recent, near, nights] = await Promise.all([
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
      !config.features.screen ? [] : db.execute(sql`
        with friend as materialized (
          select u.id, u.username from friendships f
          join users u on u.id = case when f.user_a = ${viewer} then f.user_b else f.user_a end
          where f.state = 'accepted' and ${viewer}::uuid in (f.user_a, f.user_b)
            and coast_feature_enabled(u.id, 'social')
            and social_visible(u.id, ${viewer}, 'details', 'screen')
            and social_visible(u.id, ${viewer}, 'activity', 'screen')
            and social_visible(u.id, ${viewer}, 'progress', 'screen')
        ), mine as materialized (
          select distinct e.show_id from tracking_state t join episodes e on e.media_id = t.media_id
          where t.user_id = ${viewer} and (t.watched or t.position_seconds > 0) and not e.is_special
            and t.updated_at > now() - interval '60 days'
        ), eps as materialized (
          select e.show_id, e.media_id,
            row_number() over (partition by e.show_id order by e.season_number, e.episode_number) as place
          from episodes e join media m on m.id = e.media_id
          where e.show_id in (select show_id from mine) and not e.is_special and e.season_number > 0
            and not m.catalogue_excluded
        ), places as (
          -- The first after the last one finished, or one further on that has been begun.
          select t.user_id, eps.show_id, max(t.updated_at) as last, greatest(
            coalesce(max(eps.place) filter (where t.watched), 0) + 1,
            coalesce(max(eps.place) filter (where not t.watched and t.position_seconds > 0), 0)) as next
          from tracking_state t join eps on eps.media_id = t.media_id
          where (t.watched or t.position_seconds > 0)
            and (t.user_id = ${viewer} or t.user_id in (select id from friend))
            and not exists (select 1 from tracking_state gone
              where gone.user_id = t.user_id and gone.media_id = eps.show_id and gone.dropped)
          group by t.user_id, eps.show_id having max(t.updated_at) > now() - interval '60 days'
        ), ends as (select show_id, max(place) as last from eps group by show_id)
        select me.show_id as id, friend.username,
          case them.next - me.next when 0 then 'same' when 1 then 'ahead' else 'behind' end as step
        from places me join places them on them.show_id = me.show_id and them.user_id <> me.user_id
        join friend on friend.id = them.user_id join ends on ends.show_id = me.show_id
        where me.user_id = ${viewer} and them.next - me.next between -1 and 1
          and me.next <= ends.last and them.next <= ends.last
        order by them.next <> me.next, them.last desc, friend.username limit 12`),
      !config.features.screen ? [] : db.execute(sql`
        select * from (
          select distinct on (u.id) mine.media_id as id, u.username, mine.started_at as at
          from party_nights mine
          join party_nights theirs on theirs.room_id = mine.room_id and theirs.media_id = mine.media_id
            and theirs.user_id <> mine.user_id
          join friendships f on f.state = 'accepted' and f.user_a = least(mine.user_id, theirs.user_id)
            and f.user_b = greatest(mine.user_id, theirs.user_id)
          join users u on u.id = theirs.user_id and coast_feature_enabled(u.id, 'social')
          where mine.user_id = ${viewer}
          order by u.id, mine.started_at desc
        ) latest where at < now() - interval '21 days' order by at, username limit 12`),
    ]);
    const sent = incoming.slice(0, 60).map(({ id, workId, username, note }) => ({ id, workId, username, note }));
    const ids = new Set([...week.map(row => row.id), ...sent.map(row => row.workId), ...recent.map(row => row.id),
      ...near.map(row => row.id), ...nights.map(row => row.id)]);
    const titles = await workCardsById(viewer, viewer, [...ids]);
    const ranking = week.map(({ id, people }) => ({ id, people }));
    return { week: ranking, sent, review: recent[0]?.id, near: Array.from(near as Highlights['near']),
      nights: (nights as Highlights['nights']).map(row => ({ ...row, at: new Date(row.at).toISOString() })), titles: Object.fromEntries(titles) };
  });
}

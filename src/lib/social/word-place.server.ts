import { sql, type SQL } from 'drizzle-orm';
import { rewatchBoundary, rewatchFields } from '#lib/core/tracking/rewatch.server.js';

/**
 * The same places tell us where to write and what can be read. Each title in the request is
 * considered once, even if a hundred people commented at the same point. A later episode or
 * a different recording says nothing about how far someone got in this one.
 */
export function wordPlaces(reader: string, titles: SQL) {
  const screen = rewatchFields(reader, sql`s.media_id`, sql`s`, sql`again.since`);
  return sql`with titles as materialized (${titles}),
    screens as (
      select id as work_id, id as part from titles where kind in ('movie','show')
      union all
      select t.id, e.media_id from titles t join episodes e on e.show_id = t.id
        join media m on m.id = e.media_id and not m.catalogue_excluded where t.kind = 'show'
    ), tracks as (
      select t.id as work_id, child.id as part, p.position_seconds, p.play_count, p.updated_at
      from titles t join media_relationships r on r.parent_id = t.id and r.kind = 'contains'
      join music_works child on child.id = r.child_id and child.kind = 'track'
      left join music_progress p on p.track_id = child.id and p.user_id = ${reader}
      where t.kind = 'album'
    )
    select m.work_id, nullif(m.part, m.work_id) as place_id, floor(${screen.progress})::int as mark,
      ${screen.watched} as finished, s.updated_at as touched
    from screens m join tracking_state s on s.media_id = m.part and s.user_id = ${reader}
    cross join lateral (select ${rewatchBoundary(reader, sql`s.media_id`)} as since offset 0) again
    union all
    select t.id, null, r.page, r.state = 'completed', r.updated_at
    from titles t join reading_progress r on r.work_id = t.id and r.user_id = ${reader}
    union all
    select t.id, b.id, floor(a.seconds)::int, a.finished_at is not null, a.updated_at
    from titles t join audiobooks b on b.work_id = t.id
    join audiobook_progress a on a.audiobook_id = b.id and a.user_id = ${reader}
    union all
    select t.id, null, coalesce(sum(s.minutes_played), 0)::int, bool_or(p.status = 'completed'), max(p.updated_at)
    from titles t join games g on g.id = t.id or g.group_root_id = t.id
    join game_playthroughs p on p.game_id = g.id and p.user_id = ${reader}
    left join game_sessions s on s.playthrough_id = p.id group by t.id
    union all
    select work_id, part, floor(position_seconds)::int, play_count > 0, updated_at
    from tracks where updated_at is not null
    union all
    select work_id, null, 0, bool_and(coalesce(play_count, 0) > 0), max(updated_at)
    from tracks group by work_id
    union all
    select t.id, null, floor(p.position_seconds)::int, p.play_count > 0, p.updated_at
    from titles t join music_progress p on p.track_id = t.id and p.user_id = ${reader}
    where t.kind = 'track'`;
}

/** From the materialized places of one reader. The whole title takes precedence after completion. */
export const currentPlace = (work: SQL) => sql`
  select p.place_id, case when not p.finished then p.mark end as at, p.finished
  from places p where p.work_id = ${work} and (p.finished or p.mark > 0)
  order by (p.place_id is null and p.finished) desc, p.touched desc nulls last, p.place_id limit 1`;

/** For a root word. Answers are admitted only through this same root. */
export function reachedPlace(word: SQL) {
  return sql`(
    (${word}.kind = 'comment' and ${word}.place_id is null and not ${word}.finished and coalesce(${word}.at, 0) = 0)
    or exists (
      select 1 from places p where p.work_id = ${word}.work_id
        and p.place_id is not distinct from ${word}.place_id
        and (p.finished or (${word}.kind = 'comment' and not ${word}.finished and p.mark >= ${word}.at))
    )
  )`;
}

import { sql, type SQL } from 'drizzle-orm';
import { rewatchBoundary, rewatchFields } from '#lib/core/tracking/rewatch.server.js';
import { musicAlbumMembersSql } from '#lib/music/editions.server.js';

export type WordTitle = { workId: string; kind: string };

/**
 * A rewatch moves the pen, never the reader's limit. Only current places have a timestamp
 * for writing. Retained history contributes to reading, separately for each episode or edition.
 */
export function wordPlaces(reader: string | SQL, titles: SQL | WordTitle) {
  const screen = rewatchFields(reader, sql`s.media_id`, sql`s`, sql`again.since`);
  // On a title the kind was resolved with its access check. Let PostgreSQL
  // discard unrelated progress sources. Mixed feeds share their title set.
  const scope = 'workId' in titles
    ? sql`not materialized (select ${titles.workId}::uuid as id, ${titles.kind}::text as kind)`
    : sql`materialized (${titles})`;
  return sql`titles as ${scope},
    screens as (
      select id as work_id, id as part from titles where kind in ('movie','show')
      union all
      select t.id, e.media_id from titles t join show_episodes e on e.show_id = t.id
        join media m on m.id = e.media_id and not m.catalogue_excluded where t.kind = 'show'
    ), viewing as materialized (
      select m.work_id, nullif(m.part, m.work_id) as place_id, s.media_id, s.updated_at,
        s.position_seconds, s.watched or s.play_count > 0 and (m.part <> m.work_id or t.kind = 'movie') as completed,
        floor(${screen.progress})::int as mark, coalesce(${screen.watched}, false)
        and (again.since is null or m.part <> m.work_id or not exists (
          select 1 from show_episodes e join media ep on ep.id = e.media_id and not ep.catalogue_excluded
          left join tracking_state t on t.media_id = e.media_id and t.user_id = ${reader}
          where e.show_id = m.work_id and not e.is_special and e.season_number > 0
            and (t.last_watched_at >= again.since and t.watched) is not true
        )) as finished
      from screens m join titles t on t.id = m.work_id
      join tracking_state s on s.media_id = m.part and s.user_id = ${reader}
      cross join lateral (select ${rewatchBoundary(reader, sql`s.media_id`)} as since offset 0) again
    ), tracks as materialized (
      select title.id as work_id, child.id as part, p.position_seconds, p.play_count, p.updated_at,
        p.furthest_seconds, p.heard_through, child.position
      from titles title cross join lateral (
        select id, min(ordinal)::int as position from (
          select id, row_number() over (order by position, "entryId") as ordinal
          from (${musicAlbumMembersSql(sql`title.id`)}) members
        ) ordered group by id
      ) child
      left join music_progress p on p.track_id = child.id and p.user_id = ${reader}
      where title.kind = 'album'
      union all
      select t.id, null, p.position_seconds, p.play_count, p.updated_at, p.furthest_seconds, p.heard_through, null
      from titles t join music_progress p on p.track_id = t.id and p.user_id = ${reader}
      where t.kind = 'track'
    ), recordings as (
      select t.id as work_id, b.id as part, a.seconds, a.finished_at, a.updated_at, a.furthest_seconds, a.heard_through
      from titles t join audiobooks b on b.work_id = t.id
      join audiobook_progress a on a.audiobook_id = b.id and a.user_id = ${reader}
      where t.kind in ('book','comic')
    ), caught_up as (
      -- A show grows after someone finished it. What was said at its end stays open up to the first
      -- episode the reader has never seen, and only that. Plays of the show itself don't know which end they mean.
      select t.id as work_id, coalesce(min(coalesce(ep.release_date::timestamp, '-infinity')) filter (
        where seen.media_id is null), 'infinity') as until
      from titles t join show_episodes e on e.show_id = t.id and not e.is_special and e.season_number > 0
      join media ep on ep.id = e.media_id and not ep.catalogue_excluded
      left join tracking_state seen on seen.media_id = e.media_id and seen.user_id = ${reader}
        and (seen.watched or seen.play_count > 0)
      where t.kind = 'show' group by t.id having count(seen.media_id) > 0
    ), places as materialized (
    select work_id, place_id, mark, finished, updated_at as touched, null::timestamp as until from viewing
    union all
    select s.work_id, s.place_id, floor(greatest(s.position_seconds,
      case when not s.completed then (
        select max(e.position_seconds) from tracking_events e
        where e.user_id = ${reader} and e.media_id = s.media_id and e.applied
          and e.action = 'progress' and e.merged_into is null
      ) end))::int, s.completed, null, null
    from viewing s
    union all
    select work_id, null, null, false, null, until from caught_up
    union all
    select t.id, null, r.page, r.state = 'completed', r.updated_at, null
    from titles t join reading_progress r on r.work_id = t.id and r.user_id = ${reader}
    where t.kind in ('book','comic')
    union all
    select t.id, null, max(h.page), bool_or(h.state = 'completed'), null, null
    from titles t join reading_history h on h.work_id = t.id and h.user_id = ${reader}
    where t.kind in ('book','comic') group by t.id
    union all
    select work_id, part, floor(seconds)::int, finished_at is not null, updated_at, null from recordings
    union all
    select work_id, part, floor(furthest_seconds)::int, heard_through, null, null from recordings
    where heard_through or furthest_seconds > seconds
    union all
    select t.id, null, coalesce(sum(s.minutes_played), 0)::int, bool_or(p.status = 'completed'), max(p.updated_at), null
    from titles t join games g on g.id = t.id or g.group_root_id = t.id
    join game_playthroughs p on p.game_id = g.id and p.user_id = ${reader}
    left join game_sessions s on s.playthrough_id = p.id where t.kind = 'game' group by t.id
    union all
    select work_id, part, floor(position_seconds)::int, play_count > 0 and position_seconds = 0, updated_at, null
    from tracks where updated_at is not null
    union all
    select work_id, part, floor(furthest_seconds)::int, heard_through or play_count > 0, null, null from tracks
    where heard_through or furthest_seconds > position_seconds or play_count > 0 and position_seconds > 0
    union all
    select work_id, null, 0, bool_and(coalesce(heard_through or play_count > 0, false)),
      case when bool_and(play_count > 0 and position_seconds = 0) then max(updated_at) end, null
    from tracks where part is not null group by work_id
  )`;
}

/** Write at the most recent place. A complete title wins a tie with its final part. */
export const currentPlace = (work: SQL) => sql`
  select p.place_id, case when not p.finished then p.mark end as at, p.finished
  from places p where p.work_id = ${work} and p.touched is not null and (p.finished or p.mark > 0)
  order by p.touched desc, (p.place_id is null and p.finished) desc, p.place_id limit 1`;

/** For a root word. Answers are admitted only through this same root. */
export function reachedPlace(word: SQL) {
  return sql`(
    (${word}.kind = 'comment' and ${word}.place_id is null and not ${word}.finished and coalesce(${word}.at, 0) = 0)
    or exists (
      select 1 from places p where p.work_id = ${word}.work_id
        -- Finishing a linked recording completes the book for reviews. Comments stay with their edition.
        and (p.place_id is not distinct from ${word}.place_id
          or (${word}.kind = 'review' and ${word}.medium in ('book','comic')))
        and (p.finished or ((${word}.finished or ${word}.kind = 'review') and p.until > ${word}.said_at)
          or (${word}.kind = 'comment' and not ${word}.finished and p.mark >= ${word}.at))
    )
  )`;
}

/** All coordinates are derived from the same place used to admit the words. */
export function placeLabel(place: SQL, kind: SQL) {
  return sql`jsonb_build_object(
    'at', ${place}.at, 'finished', coalesce(${place}.finished, false),
    'unit', case when ${kind} = 'game' then 'minutes'
      when ${kind} in ('book','comic') and ${place}.place_id is null then 'pages' else 'seconds' end,
    'season', episode.season_number, 'episode', episode.episode_number, 'track', track.position)`;
}

/** Which part of the title a place is in. */
export const placePart = (place: SQL, work: SQL) => sql`
  left join show_episodes episode on episode.media_id = ${place}.place_id and episode.show_id = ${work}
  left join tracks track on track.part = ${place}.place_id and track.work_id = ${work}`;

/** In the order of the title itself. `a` is the word, or what has its place. */
export const placeOrder = sql`(a.place_id is null and a.finished), coalesce(episode.season_number, 0),
  coalesce(episode.episode_number, track.position, 0), a.finished, a.at nulls first, a.created_at, a.id`;

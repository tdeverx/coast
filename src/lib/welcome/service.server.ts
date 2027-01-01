import { sql } from 'drizzle-orm';
import { workCardsById } from '#lib/collection/query.server.js';
import { APART } from '#lib/core/tracking/apart.js';
import { recordedWatches } from '#lib/core/tracking/recorded-watches.server.js';
import { getDb } from '#lib/server/db/index.js';
import { withReadCancellation } from '#lib/server/db/read-cancellation.js';
import type { Away, Week } from './model';

/** In hours: what is watched after midnight still belongs to the evening before. */
const NIGHT_ENDS = 4;
/** This many marked in one minute were ticked off, not watched. */
const TICKED = 3;

/** In hours: gone for as long as this, someone is greeted. A night is enough, an evening out is not. */
const AWAY = 6;

type Seen = { away_at: Date | null; left_at: Date | null; back_at: Date | null };
const awayOf = (row?: Seen): Away | null => (row?.away_at && row.back_at ? { from: new Date(row.away_at).toISOString(), left: new Date(row.left_at ?? row.away_at).toISOString(), to: new Date(row.back_at).toISOString() } : null);

/** They are here. Long enough after the last time that ends an absence, which is kept until they skip its greeting. */
export async function visit(userId: string): Promise<Away | null> {
  const gone = sql`v.seen_at <= now() - make_interval(hours => ${AWAY})`;
  const [row] = Array.from(await getDb().execute(sql`
    insert into visits as v (user_id, seen_at) values (${userId}, now())
    on conflict (user_id) do update set seen_at = now(),
      away_at = case when ${gone} then coalesce(v.away_at, v.seen_at) else v.away_at end,
      left_at = case when ${gone} then v.seen_at else v.left_at end,
      back_at = case when ${gone} then now() else v.back_at end
    returning away_at, left_at, back_at`));
  return awayOf(row as Seen | undefined);
}
export async function skip(userId: string) {
  await getDb().execute(sql`update visits set away_at = null, left_at = null, back_at = null where user_id = ${userId}`);
}

type Day = { day: string; minutes: number; title: string | null };
/** How long someone watched, listened and played on each of the last seven days, by the clock where they live. */
export function week(userId: string, signal?: AbortSignal): Promise<Week> {
  return withReadCancellation(signal, async () => {
    const rows = Array.from(await getDb().execute<Day>(sql`
      with zone as (
        select coalesce((select name from pg_timezone_names where name = u.settings->>'timeZone'), 'UTC') as name from users u where u.id = ${userId}
      ), today as (
        select ((now() at time zone name) - make_interval(hours => ${NIGHT_ENDS}))::date as day, name from zone
      ), since as (
        select ((day - 6)::timestamp + make_interval(hours => ${NIGHT_ENDS})) at time zone name as at from today
      ), watched as (
        select w.media_id, w.occurred_at, count(*) over (partition by date_trunc('minute', w.occurred_at)) as together
        from (${recordedWatches(userId)}) w
        where w.occurred_at_known and w.occurred_at >= (select at from since) and w.occurred_at <= now()
          -- What Coast played counts below, on the day it began. The end of it can be in the next one.
          and not (w.source in ('playback', ${APART}) and exists (select 1 from tracking_events e join playback_sessions s
            on s.user_id = e.user_id and s.share_id is null and s.played_seconds > 0 and e.source_event_id = 'playback:' || coalesce(s.viewing_id, s.id)
            where e.id = w.event_id))
      ), parts as (
        select media_id as id, occurred_at as at, null::real as played, 1 as times from watched where together < ${TICKED}
        union all
        select media_id, created_at, played_seconds / 60, 0 from playback_sessions
        where user_id = ${userId} and share_id is null and played_seconds > 0 and created_at >= (select at from since)
        union all
        select track_id, occurred_at, null, 1 from music_listens
        where user_id = ${userId} and occurred_at_known and occurred_at >= (select at from since) and occurred_at <= now()
      ), spent as (
        -- What Coast played counts for as long as it ran. What was only marked, for as long as it is.
        select p.id, ((p.at at time zone t.name) - make_interval(hours => ${NIGHT_ENDS}))::date as day,
          greatest(coalesce(sum(p.played), 0), sum(p.times) * coalesce(max(e.runtime_minutes), max(m.runtime_minutes), max(k.duration_seconds) / 60, 0)) as minutes
        from parts p cross join today t join works w on w.id = p.id and coast_category_enabled(${userId}::uuid, w.category)
        left join media m on m.id = p.id left join episodes e on e.media_id = p.id left join music_works k on k.id = p.id
        group by p.id, 2
        union all
        select g.game_id, ((s.played_at at time zone t.name) - make_interval(hours => ${NIGHT_ENDS}))::date, sum(s.minutes_played)
        from game_sessions s join game_playthroughs g on g.id = s.playthrough_id and g.user_id = ${userId} cross join today t
        where s.played_at >= (select at from since) and s.played_at <= now() and coast_category_enabled(${userId}::uuid, 'game')
        group by g.game_id, 2
      ), titles as (
        select s.day, coalesce(e.show_id, s.id) as id, sum(s.minutes) as minutes from spent s left join episodes e on e.media_id = s.id group by 1, 2
      )
      select d.day::date::text as day, coalesce(round(sum(t.minutes)), 0)::int as minutes, (array_agg(t.id order by t.minutes desc, t.id) filter (where t.id is not null))[1] as title
      from today, generate_series(today.day - 6, today.day, interval '1 day') d(day) left join titles t on t.day = d.day
      group by d.day order by d.day`));
    const titles = await workCardsById(userId, userId, [...new Set(rows.flatMap(({ title }) => title ?? []))]);
    return { days: rows.map(({ day, minutes, title }) => ({ day, minutes, title: title && titles.has(title) ? title : undefined })), titles: Object.fromEntries(titles) };
  });
}

import { sql } from 'drizzle-orm';
import { recordedWatches } from '#lib/core/tracking/recorded-watches.server.js';
import type { Past, PastAnswer, PastKind } from '#lib/history-shelf.js';
import { getDb } from '#lib/server/db/index.js';
import { withReadCancellation } from '#lib/server/db/read-cancellation.js';
import { media } from '#lib/server/db/schema.js';
import { getFeatureConfig } from '#lib/server/features.js';
import { libraryGenres } from '#lib/server/queries/library.js';
import { genresOf } from '#lib/server/queries/shelf.server.js';
import { AppError } from '#lib/server/security/errors.js';
import { profileFor } from './top.server';

/** A day is as long as it is where someone looks. */
function zoneOf(asked: string | null) {
  try { return new Intl.DateTimeFormat('en', { timeZone: asked ?? 'UTC' }).resolvedOptions().timeZone; } catch { return 'UTC'; }
}

/** Your own never needs Social. Anybody else's does, and only has the kinds of media they share what they did with. */
export async function historyShelf(viewer: string, username: string, zone: string | null, signal?: AbortSignal): Promise<PastAnswer> {
  const db = getDb();
  const [me] = await db.execute<{ id: string; name: string }>(sql`select id, username as name from users where id = ${viewer}`);
  const mine = !username || me?.name.toLowerCase() === username.toLowerCase();
  const owner = mine ? { id: viewer, username: me!.name } : (await profileFor(viewer, username)).owner;
  const config = await getFeatureConfig(viewer), who = owner.id, day = zoneOf(zone);
  return withReadCancellation(signal, async () => {
    const shared = Array.from(await db.execute<{ c: string }>(sql`
      select c from unnest(array['screen','game','music','book','comic']) c
      where coast_category_enabled(${viewer}, c) and social_visible(${who}, ${viewer}, 'details', c)
        and social_visible(${who}, ${viewer}, case when c in ('book','comic') then 'progress' else 'activity' end, c)
        and (${mine} or coast_feature_enabled(${who}, 'social'))`), ({ c }) => c);
    if (!shared.length) throw new AppError(404, 'This content is private or unavailable.');
    const has = (category: string) => sql.raw(String(shared.includes(category)));
    type Row = { id: string; kind: PastKind; name: string; year: number | null; genres: string[] | null; at: Date | string | null; many: number; again: boolean; seasons: number; season: number | null; from: number | null; to: number | null; minutes: number | null; done: boolean };
    const rows = Array.from(await db.execute(sql`
      with events as (
        select coalesce(e.show_id, h.media_id) as id, h.occurred_at as at, h.occurred_at_known as known, h.rewatched as again,
          e.season_number as season, e.episode_number as part, null::int as minutes, false as done
        from (${recordedWatches(who)}) h left join episodes e on e.media_id = h.media_id where ${has('screen')}
        union all
        select coalesce(album.id, l.track_id), l.occurred_at, l.occurred_at_known, false, null, null, null, false
        from music_listens l left join lateral (
          select r.parent_id as id from media_relationships r join works w on w.id = r.parent_id and w.kind = 'album'
          where r.child_id = l.track_id and r.kind = 'contains' order by r.position, r.parent_id limit 1) album on true
        where l.user_id = ${who} and ${has('music')}
        union all
        select r.work_id, r.occurred_at, true, row_number() over (partition by r.work_id order by r.occurred_at, r.id) > 1, null, null, null, true
        from reading_history r where r.user_id = ${who} and r.state = 'completed'
        union all
        -- Books finished before Coast kept a history of them only have their last time.
        select p.work_id, p.completed_at, true, false, null, null, null, true from reading_progress p
        where p.user_id = ${who} and p.state = 'completed'
          and not exists (select 1 from reading_history r where r.user_id = ${who} and r.work_id = p.work_id and r.state = 'completed')
        union all
        select coast_game_root(p.game_id), n.played_at, true, p.repeat, null, null, n.minutes_played, false
        from game_sessions n join game_playthroughs p on p.id = n.playthrough_id where p.user_id = ${who} and ${has('game')}
        union all
        select coast_game_root(p.game_id), p.completed_at, true, p.repeat, null, null, null, true
        from game_playthroughs p where p.user_id = ${who} and p.status = 'completed' and ${has('game')}
        union all
        -- Something heard to its end that is no book Coast knows. Only its owner has a card of it.
        select b.id, p.finished_at, true, false, null, null, null, true from audiobook_progress p join audiobooks b on b.id = p.audiobook_id and b.work_id is null
        where p.user_id = ${who} and p.finished_at is not null and ${sql.raw(String(mine))} and ${has('book')}
      ), days as (
        select id, case when known then (at at time zone ${day})::date end as day, max(at) filter (where known) as at, count(*)::int as many, bool_and(again) as again,
          count(distinct season)::int as seasons, min(season) as season, min(part) as "from", max(part) as "to", count(distinct (season, part))::int as parts, sum(minutes)::int as minutes, bool_or(done) as done
        from events where at <= now() or not known group by 1, 2
      )
      select d.id, coalesce(w.kind, 'book') as kind, coalesce(${media.title}, g.title, a.title, b.title, heard.title) as name, coalesce(${media.year}, extract(year from g.release_date)::int, a.year, b.published_year, heard.year) as year,
        coalesce(case when ${media.id} is not null then ${libraryGenres(config)} end, g.genres, a.genres) as genres,
        d.at, case when w.kind = 'show' then d.parts else d.many end as many, d.again, d.seasons, d.season, d."from", d."to", d.minutes, d.done
      from days d left join works w on w.id = d.id left join media on ${media.id} = d.id left join games g on g.id = d.id left join music_works a on a.id = d.id left join reading_works b on b.id = d.id left join audiobooks heard on heard.id = d.id
      where w.id is null or w.kind in ('movie','show','album','track','book','comic','game') and w.category in (select value from jsonb_array_elements_text(${JSON.stringify(shared)}::jsonb))
      order by d.at desc nulls last, lower(coalesce(${media.title}, g.title, a.title, b.title, heard.title)), d.id`), row => row as Row);

    const works = new Map<string, Row>();
    for (const row of rows) if (!works.has(row.id)) works.set(row.id, row);
    const { genres, at } = genresOf([...works.values()]), place = new Map([...works.keys()].map((id, i) => [id, i]));
    return {
      name: owner.username, mine, genres,
      works: [...works.values()].map(({ id, kind, name, year, genres }) => ({ id, kind, name, year: year ?? undefined, genres: at(genres) })),
      past: rows.map((row): Past => ({
        work: place.get(row.id)!, at: row.at ? new Date(row.at).toISOString() : undefined, again: row.again || undefined, minutes: row.minutes ?? undefined, done: row.kind === 'game' && row.done || undefined,
        // How often a movie was put on, or a book finished, on one day says nothing.
        ...((row.kind === 'show' || row.kind === 'album' || row.kind === 'track') && row.many > 1 && { many: row.many }),
        ...(row.kind === 'show' && row.seasons === 1 && { season: row.season!, from: row.from!, to: row.to! }),
      })),
    };
  });
}

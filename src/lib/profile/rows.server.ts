import { sql } from 'drizzle-orm';
import { workCardsById } from '#lib/collection/query.server.js';
import { getDb } from '#lib/server/db/index.js';
import { withReadCancellation } from '#lib/server/db/read-cancellation.js';
import { PAGE_SIZE } from '#lib/server/queries/pagination.js';
import { requireVisible } from '#lib/social/privacy.server.js';
import { neutralRating } from '#lib/social/taste-rating-model.js';
import { wordPlaces } from '#lib/social/word-place.server.js';
import { AppError } from '#lib/server/security/errors.js';
import { inSight } from './home.server';
import { eyesOf, profileFor } from './top.server';
import type { ProfileRows } from './top';

type Pair = { id: string; part: 'both' | 'apart' | 'fresh' };

/** Sharing a collection admits forthcoming releases. Only friends who share insights can be compared. */
export function profileRows(viewer: string, username: string, signal?: AbortSignal, asFriend = false) {
  return withReadCancellation(signal, async (): Promise<ProfileRows> => {
    const { owner, home } = await profileFor(viewer, username);
    if (home && !home.parts) throw new AppError(404, 'This profile is outside its hours.');
    const who = owner.id;
    const eyes = await eyesOf(viewer, who, asFriend, home);
    await requireVisible(who, eyes, 'details');
    const db = getDb();
    const upcoming = db.execute<{ id: string; date: string }>(sql`
      with shared as materialized (
        select c from unnest(array['screen','game','music','book','comic']) c
        where social_visible(${who}, ${eyes}, 'collection', c)
          and social_visible(${who}, ${eyes}, 'details', c)
          and coast_category_enabled(${viewer}, c) and (${who === eyes} or coast_feature_enabled(${who}, 'social')) and ${!home || home.parts!.later}
      )
      select w.id, coalesce(m.release_date, g.release_date, b.release_date, a.release_date)::text as date
      from tracking_state t join works w on w.id = t.media_id join shared on c = w.category
      left join media m on m.id = w.id left join games g on g.id = w.id
      left join reading_works b on b.id = w.id left join music_works a on a.id = w.id
      where t.user_id = ${who} and t.watchlist and not coalesce(m.catalogue_excluded, false)
        and coalesce(m.release_date, g.release_date, b.release_date, a.release_date) >= current_date
      order by date, w.id limit ${PAGE_SIZE}`);

    // Use retained progress here too. A title someone has started or finished is never new to them on a rewatch.
    const compared = owner.canCompareTaste ? db.execute<Pair>(sql`
      with shared as materialized (
        select c, social_visible(${who}, ${viewer}, 'favourites', c) as favourites,
          social_visible(${who}, ${viewer}, 'ratings', c) as ratings
        from unnest(array['screen','game','music','book','comic']) c
        where social_visible(${who}, ${viewer}, 'details', c)
          and social_visible(${who}, ${viewer}, 'insights', c) and coast_category_enabled(${viewer}, c)
          and exists (select 1 from friendships where state = 'accepted'
            and user_a = least(${who}::uuid, ${viewer}::uuid) and user_b = greatest(${who}::uuid, ${viewer}::uuid))
      ), favourites as materialized (
        select w.id, w.kind, mine.favourite is true as both_like, theirs.updated_at
        from tracking_state theirs join works w on w.id = theirs.media_id
        join shared s on s.c = w.category and s.favourites
        left join tracking_state mine on mine.media_id = w.id and mine.user_id = ${viewer}
        where theirs.user_id = ${who} and theirs.favourite and w.kind in ('movie','show','game','album','track','book','comic')
        order by theirs.updated_at desc, w.id limit ${PAGE_SIZE}
      ), ${wordPlaces(viewer, sql`select id, kind from favourites where not both_like`)}
      select f.id, case when f.both_like then 'both' else 'fresh' end as part
      from favourites f where f.both_like or (
        not exists (select 1 from ratings r where r.user_id = ${viewer} and r.media_id = f.id)
        and not exists (select 1 from places p where p.work_id = f.id and (p.finished or p.mark > 0))
      )
      union all (
        select w.id, 'apart' from ratings mine join ratings theirs using (media_id)
        join works w on w.id = mine.media_id join shared s on s.c = w.category and s.ratings
        where mine.user_id = ${viewer} and theirs.user_id = ${who}
          and (mine.value - ${neutralRating}) * (theirs.value - ${neutralRating}) < 0
        order by abs(mine.value - theirs.value) desc, w.id limit ${PAGE_SIZE}
      )`) : [];
    const [releases, pairs, best] = await Promise.all([upcoming, compared, bestOf(who, eyes, viewer, !home || home.parts!.ratings)]);
    const ids = [...new Set([...releases, ...pairs, ...best].map(row => row.id))];
    const cards = await workCardsById(viewer, viewer, await inSight(viewer, home, ids));
    const group = (part: Pair['part']) => pairs.flatMap(row => row.part === part ? cards.get(row.id) ?? [] : []);
    return {
      upcoming: releases.flatMap(({ id, date }) => {
        const item = cards.get(id);
        return item ? [{ item, date }] : [];
      }),
      best: best.flatMap(({ id }) => cards.get(id) ?? []),
      both: group('both'), fresh: group('fresh'), apart: group('apart'),
    };
  });
}

/** by hand: a row of these, and no more */
const BEST = 20;
/**
 * What someone is most into, a row of each kind, without having marked anything: what they gave the most stars, then what they came back to, then what they had last.
 * Each sign of it counts only where they share it, so hidden stars never put a title in front.
 */
function bestOf(who: string, eyes: string, viewer: string, stars: boolean) {
  return getDb().execute<{ id: string }>(sql`
    with shared as materialized (
      select c, ${stars} and social_visible(${who}, ${eyes}, 'ratings', c) as ratings,
        social_visible(${who}, ${eyes}, 'activity', c) as activity, social_visible(${who}, ${eyes}, 'progress', c) as progress
      from unnest(array['screen','game','music','book','comic']) c
      where social_visible(${who}, ${eyes}, 'details', c) and coast_category_enabled(${viewer}, c)
        and (${who === eyes} or coast_feature_enabled(${who}, 'social'))
    ), signs as (
      select r.media_id as id, r.value as stars, 0 as times, r.updated_at as at
      from ratings r join works w on w.id = r.media_id join shared s on s.c = w.category and s.ratings where r.user_id = ${who}
      union all
      select t.media_id, null, greatest(t.play_count, 1), coalesce(t.last_watched_at, t.updated_at)
      from tracking_state t join works w on w.id = t.media_id and w.kind = 'movie' join shared s on s.c = 'screen' and s.activity
      where t.user_id = ${who} and t.watched
      union all
      select e.show_id, null, count(*)::int, max(coalesce(t.last_watched_at, t.updated_at))
      from tracking_state t join episodes e on e.media_id = t.media_id join shared s on s.c = 'screen' and s.activity
      where t.user_id = ${who} and t.watched and not e.is_special group by e.show_id
      union all
      select album.id, null, count(*)::int, max(l.occurred_at)
      from music_listens l join shared s on s.c = 'music' and s.activity
      cross join lateral (select r.parent_id as id from media_relationships r join works w on w.id = r.parent_id and w.kind = 'album'
        where r.child_id = l.track_id and r.kind = 'contains' order by r.position, r.parent_id limit 1) album
      where l.user_id = ${who} group by album.id
      union all
      select p.work_id, null, 1, p.updated_at
      from reading_progress p join works w on w.id = p.work_id join shared s on s.c = w.category and s.progress
      where p.user_id = ${who} and p.state in ('reading','completed')
      union all
      select g.game_id, null, 1 + (select count(*) from game_sessions n where n.playthrough_id = g.id)::int, g.updated_at
      from game_playthroughs g join shared s on s.c = 'game' and s.activity
      where g.user_id = ${who} and g.status in ('in-progress','completed')
    ), each_one as (
      select id, max(stars) as stars, sum(times) as times, max(at) as at from signs group by id
    ), placed as (
      select e.id, w.kind, row_number() over (
        partition by case when w.kind in ('book','comic') then 'reading' else w.kind end
        order by coalesce(e.stars, ${neutralRating}) desc, e.times desc, e.at desc, e.id) as place
      from each_one e join works w on w.id = e.id left join media m on m.id = e.id
      where w.kind in ('movie','show','album','book','comic','game') and not coalesce(m.catalogue_excluded, false)
        and coalesce(e.stars, ${neutralRating}) >= ${neutralRating}
    )
    select id from placed where place <= ${BEST} order by kind, place`);
}

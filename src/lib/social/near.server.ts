// A friend who starts the episode you are at, or the one right before it: there is still time to watch it together.
import { sql } from 'drizzle-orm';
import { getDb } from '#lib/server/db/index.js';
import { notifyMany } from '#lib/server/notifications/index.js';

/** Tells the friends who are at this episode, or one further. Each step is said once: a friend who starts the same one again is no news. */
export async function noteNear(userId: string, episodeId: string) {
  await getDb().transaction(async (tx) => {
    const [here] = await tx.execute<{ showId: string; show: string; season: number; episode: number }>(sql`select e.show_id as "showId",m.title as show,e.season_number as season,e.episode_number as episode
      from episodes e join media m on m.id=e.show_id where e.media_id=${episodeId}::uuid and not e.is_special and e.season_number>0`);
    if (!here) return;
    // Where someone is: the first after the last they finished, or one further on that they began. Whoever has not watched it for two months is not in it any more.
    const people = await tx.execute<{ id: string; step: 'same' | 'behind' }>(sql`with eps as (
        select e.media_id,row_number() over (order by e.season_number,e.episode_number) as place from episodes e join media m on m.id=e.media_id
        where e.show_id=${here.showId}::uuid and not e.is_special and e.season_number>0 and not m.catalogue_excluded),
      here as (select place from eps where media_id=${episodeId}::uuid),
      viewers as (select u.id from friendships f join users u on u.id=case when f.user_a=${userId}::uuid then f.user_b else f.user_a end join users me on me.id=${userId}::uuid
        where f.state='accepted' and (f.user_a=${userId}::uuid or f.user_b=${userId}::uuid) and not u.disabled and coalesce(me.settings->>'activityStatus','automatic')<>'invisible'
          and coast_feature_enabled(u.id,'social') and coast_category_enabled(u.id,'screen')
          and social_visible(${userId}::uuid,u.id,'presence','screen') and social_visible(${userId}::uuid,u.id,'progress','screen')),
      places as (select v.id,greatest(coalesce(max(eps.place) filter(where t.watched),0)+1,coalesce(max(eps.place) filter(where not t.watched and t.position_seconds>0),0)) as next
        from viewers v join tracking_state t on t.user_id=v.id and (t.watched or t.position_seconds>0) join eps on eps.media_id=t.media_id
        group by v.id having max(t.updated_at)>now()-interval '60 days')
      select places.id,case when here.place=places.next then 'same' else 'behind' end as step from places,here
      where here.place in (places.next,places.next-1) and places.next<=(select max(place) from eps)
        and not exists(select 1 from tracking_state t where t.user_id=places.id and t.media_id=${here.showId}::uuid and t.dropped)
        and not exists(select 1 from synced_participants mine join synced_participants theirs on theirs.room_id=mine.room_id join synced_rooms r on r.id=mine.room_id
          where mine.user_id=${userId}::uuid and theirs.user_id=places.id and mine.joined and theirs.joined and r.ended_at is null)`);
    const sourceKey = `near:${userId}:${here.showId}`, known = new Map((await tx.execute<{ user_id: string; step: string }>(sql`select user_id,(data->>'workId')||(data->>'step') as step from notifications where source_key=${sourceKey}`)).map((row) => [row.user_id, row.step]));
    const news = people.filter(({ id, step }) => known.get(id) !== `${episodeId}${step}`);
    if (!news.length) return;
    // The next step is news of its own, so it does not come as the old one with other words.
    await tx.execute(sql`delete from notifications where source_key=${sourceKey} and user_id in (${sql.join(news.map(({ id }) => sql`${id}::uuid`), sql`, `)})`);
    await notifyMany(news.map(({ id, step }) => ({
      userId: id, kind: 'friend-near', sourceKey, title: step === 'same' ? 'A friend is on your episode' : 'A friend has almost caught up with you', body: `${here.show} · S${here.season} E${here.episode}`,
      data: { actorId: userId, subjectId: here.showId, workId: episodeId, destination: `/media/${episodeId}`, step },
    })), tx);
  });
}

/** Whether a friend still is where a notice says, and may still be seen there. It is only for right now, so it goes by itself once they stop. `notice` is its row in a query. */
export const nearLiveSql = (notice: string) => `exists(select 1 from playback_sessions p join users friend on friend.id=p.user_id
  join friendships f on f.state='accepted' and f.user_a=least(p.user_id,${notice}.user_id) and f.user_b=greatest(p.user_id,${notice}.user_id)
  where p.user_id::text=${notice}.data->>'actorId' and p.media_id::text=${notice}.data->>'workId' and p.share_id is null and p.state in ('active','paused')
    and p.expires_at>now() and p.updated_at>now()-interval '10 minutes' and not friend.disabled and coalesce(friend.settings->>'activityStatus','automatic')<>'invisible'
    and social_visible(friend.id,${notice}.user_id,'presence','screen') and social_visible(friend.id,${notice}.user_id,'progress','screen'))`;

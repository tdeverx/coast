// "Automatic removal": whoever asked for something says that it may go once it is watched. When everyone who wants it has watched it,
// admins who answer requests get one note about it. Coast itself removes nothing: that is up to them.
import { levelOf } from '#lib/auth/admin-areas.js';
import type { SessionUser } from '#lib/server/auth/index.js';
import { getConfig } from '#lib/server/config.js';
import { getSql } from '#lib/server/db/index.js';
import { notifyMany } from '#lib/server/notifications/index.js';

// by hand: someone who hasn't gone on for two weeks isn't in the middle of it any more, and a few at a time keep the round short
const recent = 14, some = 50;
/** Season 2. Seasons 1 to 3. Seasons 1 and 3. */
export function seasonsSaid(seasons: readonly number[]): string {
  const all = [...seasons].sort((a, b) => a - b), last = all.at(-1);
  if (all.length < 2) return all.length ? `Season ${last}` : '';
  return `Seasons ${all.length > 2 && last === all[0]! + all.length - 1 ? `${all[0]} to ${last}` : `${all.slice(0, -1).join(', ')} and ${last}`}`;
}

/** Tells admins what may go. What someone saw before they asked for it doesn't count, and neither does a season that isn't out in full. */
export async function tellRemovals(): Promise<number> {
  return getSql().begin(async (tx) => {
    const due = await tx<{ id: string; mediaId: string; instanceId: string; is4k: boolean; seasons: number[]; title: string }[]>`
      with wanted as (select r.*, case when m.kind = 'show' then (
          select coalesce(bool_and(coalesce(t.watched, false)), false) and (array_agg(t.last_watched_at order by e.season_number desc, e.episode_number desc, e.media_id))[1] >= r.created_at
          from episodes e join media own on own.id = e.media_id and not own.catalogue_excluded left join tracking_state t on t.media_id = e.media_id and t.user_id = r.user_id
          where e.show_id = r.media_id and not e.is_special and e.season_number = any(r.seasons))
        else exists(select 1 from tracking_state t where t.media_id = r.media_id and t.user_id = r.user_id and t.watched and t.last_watched_at >= r.created_at) end as seen
        from media_requests r join media m on m.id = r.media_id where r.state in ('pending', 'approved', 'processing', 'available')
          and exists(select 1 from media_requests f where f.media_id = r.media_id and f.remove_watched and f.remove_told_at is null and f.state = 'available'))
      select f.id, f.media_id as "mediaId", f.instance_id as "instanceId", f.is_4k as "is4k", f.seasons, m.title from wanted f join media m on m.id = f.media_id
      where f.remove_watched and f.remove_told_at is null and f.state = 'available' and f.seen
        and not exists(select 1 from wanted other where other.media_id = f.media_id and other.instance_id = f.instance_id and other.is_4k = f.is_4k
          and (other.seasons && f.seasons or cardinality(f.seasons) = 0) and not (other.state = 'available' and coalesce(other.seen, false)))
        and not exists(select 1 from tracking_state t left join episodes e on e.media_id = t.media_id
          where t.last_watched_at > now() - make_interval(days => ${recent}) and not exists(select 1 from wanted w where w.media_id = f.media_id and w.user_id = t.user_id)
            and (t.media_id = f.media_id and m.kind <> 'show' and not t.watched
              or e.show_id = f.media_id and e.season_number = any(f.seasons) and exists(select 1 from episodes rest left join tracking_state theirs on theirs.media_id = rest.media_id and theirs.user_id = t.user_id
                where rest.show_id = f.media_id and not rest.is_special and rest.season_number = any(f.seasons) and not coalesce(theirs.watched, false))))
      order by f.ready_at nulls first, f.id limit ${some}`;
    if (!due.length) return 0;
    const people = await tx<Pick<SessionUser, 'id' | 'role' | 'owner'>[]>`select id, role, owner from users where role = 'admin' and not disabled and coalesce(membership_expires_at > now(), true)`;
    const { adminAreas } = await getConfig(tx), admins = people.filter((admin) => levelOf(admin as SessionUser, adminAreas, 'requests') === 'change');
    // Several people may have said it of the same, and that is one note.
    const each = [...Map.groupBy(due, ({ mediaId, instanceId, is4k, seasons }) => [mediaId, instanceId, is4k, [...seasons].sort((a, b) => a - b)].join()).values()].map(([one]) => one!);
    await notifyMany(each.flatMap(({ id, mediaId, seasons, title, is4k }) => admins.map((admin) => ({
      userId: admin.id, kind: 'request-remove', title: `${title} can be removed`, body: `${[seasonsSaid(seasons), is4k ? 'In 4K' : ''].filter(Boolean).map((part) => `${part}. `).join('')}Everyone who asked has watched it`,
      sourceKey: `request-remove:${id}`, data: { subjectId: id, workId: mediaId, destination: '/requests' },
    }))), tx);
    // For everyone who asked, so that each of them can ask again once it is gone.
    await tx`update media_requests r set remove_told_at = now() from media_requests f where f.id = any(${`{${due.map(({ id }) => id).join(',')}}`}::uuid[]) and r.state = 'available'
      and r.media_id = f.media_id and r.instance_id = f.instance_id and r.is_4k = f.is_4k and (r.id = f.id or r.seasons <@ f.seasons)`;
    return each.length;
  });
}

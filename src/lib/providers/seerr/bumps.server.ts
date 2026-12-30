// A bump: whoever asked says once a day that they still want it. It goes to the front of their own queue here, on top of what
// waits for an answer, and whoever answers requests hears of it. Where several people want the same it counts for the one request they share. Seerr has nothing like it, so nothing changes there.
import { levelOf } from '#lib/auth/admin-areas.js';
import type { SessionUser } from '#lib/server/auth/index.js';
import { getConfig } from '#lib/server/config.js';
import { getDb, getSql } from '#lib/server/db/index.js';
import { requireFeature } from '#lib/server/features.js';
import { notifyMany } from '#lib/server/notifications/index.js';
import { AppError } from '#lib/server/security/errors.js';
import { bumpHours } from '#lib/media/request-pages.js';
import { askHomeOwner } from './requests.server';

/**
 * Whether nothing of what a request is for is out yet, for a query with the request as `r` and its title as `m`. Null when some of it is, else the day it comes, or nothing (`''`) without one.
 * A show is out with the first season asked for that is. A season without a day isn't, unless none of its show has one: then nobody can tell, and the day of the title itself counts, also for a movie.
 */
export const comesOf = () => getSql()`(
  select case when bool_or(s.dated) then case when bool_or(s.wanted and s.airs <= t.today) or not bool_or(s.wanted) then null else coalesce(min(s.airs) filter (where s.wanted)::text, '') end
    when m.release_date > max(t.today) then m.release_date::text end
  from (select (now() at time zone 'utc')::date as today) t left join lateral (
    select coalesce(min(e.release_date), own.release_date) as airs, coalesce(min(e.release_date), own.release_date) is not null as dated, season.media_id = m.id or coalesce(cardinality(r.seasons), 0) = 0 or season.season_number = any(r.seasons) as wanted
    from seasons season join media own on own.id = season.media_id and not own.catalogue_excluded left join episodes part on part.season_id = season.media_id left join media e on e.id = part.media_id
    where (season.show_id = m.id or season.media_id = m.id) and season.season_number > 0 group by season.media_id, season.season_number, own.release_date) s on true)`;

export async function bumpRequest(userId: string, id: string) {
  await requireFeature(userId, 'requests');
  const home = await getSql().begin(async (tx) => {
    const [row] = await tx<{ mediaId: string; title: string; name: string; state: string; home: boolean }[]>`update media_requests r set bumped_at = now() from media m, users u
      where r.id = ${id} and r.user_id = ${userId} and m.id = r.media_id and u.id = r.user_id and r.state in ('pending', 'approved', 'processing')
        and greatest(r.created_at, r.bumped_at) <= now() - make_interval(hours => ${bumpHours}) and ${comesOf()} is null
      returning r.media_id as "mediaId", r.state, r.home_waits as home, m.title, coalesce(nullif(u.settings#>>'{profile,displayName}', ''), u.username) as name`;
    if (!row) {
      const [own] = await tx<{ state: string; comes: string | null }[]>`select r.state, ${comesOf()} as comes from media_requests r join media m on m.id = r.media_id where r.id = ${id} and r.user_id = ${userId}`;
      if (!own) throw new AppError(404, 'This request is no longer there.');
      throw new AppError(409, ['pending', 'approved', 'processing'].includes(own.state) ? own.comes === null ? 'You can bump a request once every 24 hours.' : 'It isn’t out yet. You can bump it once it is.' : 'This request no longer waits.');
    }
    // Until the owner of their home says yes nobody else hears of it.
    if (row.home) return row;
    await tx`update request_holds set turn = (select min(h.turn) from request_holds h join media_requests r on r.id = h.request_id where r.user_id = ${userId} and h.released_at is null) - interval '1 millisecond'
      where request_id = ${id} and released_at is null`;
    const admins = await tx<Pick<SessionUser, 'id' | 'role' | 'owner'>[]>`select id, role, owner from users where role = 'admin' and not disabled and coalesce(membership_expires_at > now(), true) and id <> ${userId}`;
    const { adminAreas } = await getConfig(tx);
    // What several people want is one request with one answer, which is with whoever asked first, so that is where the note leads.
    const everyone = await tx<{ id: string }[]>`select r.id from media_requests r join media_requests mine on mine.id = ${id} and (r.id = mine.id or (r.instance_id = mine.instance_id and r.external_id = mine.external_id))
      where r.state in ('pending', 'approved', 'processing') order by r.joined, r.created_at, r.id`;
    // One note for a request, and the newest bump is the one that is there.
    const shared = everyone[0]!.id, key = `request-bump:${shared}`;
    await tx`delete from notifications where source_key = ${key}`;
    await notifyMany(admins.filter((admin) => levelOf(admin as SessionUser, adminAreas, 'requests') === 'change').map((admin) => ({
      userId: admin.id, kind: 'request-bump', title: `${row.name} still wants ${row.title}`, body: everyone.length > 1 ? `${everyone.length} people want it` : row.title, sourceKey: key,
      data: { actorId: userId, subjectId: shared, workId: row.mediaId, destination: '/requests' },
    })), tx);
  });
  if (home) await askHomeOwner(getDb(), { id, userId, mediaId: home.mediaId }, true);
  return { ok: true };
}

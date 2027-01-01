// What comes round by itself: once a day what happened Backstage, for whoever runs the server, once a week the new episodes of the shows someone watches, and what may be removed now that it is watched.
import { sql } from 'drizzle-orm';
import { tellRemovals } from '#lib/providers/seerr/removals.server.js';
import { endBusy } from '#lib/social/status.server.js';
import { getDb } from '../db';
import { causeOpenSql, notificationJobSql, notifyMany } from './index';
import { followedAs } from '#lib/catalogue/show-links.server.js';

/** By the clock of the server. by hand: the morning, and the end of a week's work */
const morning = 7, friday = 5, evening = 16, most = 40;
const two = (part: number) => String(part).padStart(2, '0');
const dateOf = (at: Date) => `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
/** The last time it was that hour, on that weekday if there is one. */
export function lastTime(now: Date, hour: number, weekday?: number) {
  const at = new Date(now);
  at.setHours(hour, 0, 0, 0);
  if (weekday !== undefined) at.setDate(at.getDate() - ((at.getDay() - weekday + 7) % 7));
  if (at > now) at.setDate(at.getDate() - (weekday === undefined ? 1 : 7));
  return at;
}

/** What failed since yesterday and is still so. Nothing that needs anyone, nothing to say. */
export async function backstageDay(now = new Date()) {
  const due = lastTime(now, morning), key = `admin-attention:day:${dateOf(due)}`, from = new Date(due.getTime() - 86_400_000);
  // An evening is too late for what happened last night.
  if (now.getTime() - due.getTime() > 12 * 3_600_000) return 0;
  return getDb().transaction(async (tx) => {
    const admins = await tx.execute<{ id: string; needs: number }>(sql`select u.id,(select count(*)::int from notifications where notifications.user_id=u.id and notifications.kind='external-action' and notifications.dismissed_at is null
        and (notifications.source_key like 'job-attention:%' or notifications.source_key like 'admin-attention:%') and notifications.created_at>${from.toISOString()}::timestamptz
        and not exists(select 1 from outbox_actions job where job.id=${sql.raw(notificationJobSql('notifications'))} and job.state in ('cancelled','succeeded') and not ${sql.raw(causeOpenSql('notifications', 'job'))})) as needs
      from users u where u.role='admin' and not u.disabled and coalesce(u.membership_expires_at>now(),true) and not exists(select 1 from notifications n where n.user_id=u.id and n.source_key=${key})`);
    const waiting = admins.filter(({ needs }) => needs);
    if (!waiting.length) return 0;
    const [jobs] = await tx.execute<{ many: number }>(sql`select count(*)::int as many from outbox_actions where state in ('succeeded','failed') and updated_at>${from.toISOString()}::timestamptz`);
    // Yesterday's is only in the way once there is a new one.
    await tx.execute(sql`delete from notifications where kind='backstage-day' and source_key<>${key}`);
    return (await notifyMany(waiting.map(({ id, needs }) => ({ userId: id, kind: 'backstage-day', sourceKey: key, title: 'Backstage, last night', body: `${jobs.many} ${jobs.many === 1 ? 'job' : 'jobs'} ran, ${needs} ${needs === 1 ? 'needs' : 'need'} you` })), tx)).length;
  });
}

/** Episodes that came out this week and can be watched, of shows someone is in or kept for later. One notice for all of them. */
export async function newThisWeek(now = new Date()) {
  const due = lastTime(now, evening, friday), key = `week:${dateOf(due)}`;
  // Past the weekend it waits for the next one.
  if (now.getTime() - due.getTime() > 2 * 86_400_000) return 0;
  return getDb().transaction(async (tx) => {
    const people = await tx.execute<{ id: string; works: string[]; shows: string[] }>(sql`with fresh as (
        select e.media_id,e.show_id,m.release_date,e.season_number,e.episode_number,show.title from episodes e join media m on m.id=e.media_id join media show on show.id=e.show_id
        where m.release_date>${dateOf(due)}::date-7 and m.release_date<=${dateOf(due)}::date and not e.is_special and e.season_number>0 and not m.catalogue_excluded),
      theirs as (select distinct a.user_id,fresh.* from fresh join availability a on a.media_id=fresh.media_id and a.state='available'
        join provider_connections c on c.id=a.connection_id and c.status='connected' join provider_instances i on i.id=c.instance_id and i.enabled
        join users u on u.id=a.user_id and not u.disabled and coalesce(u.membership_expires_at>now(),true)
        where coast_category_enabled(a.user_id,'screen') and not exists(select 1 from notifications n where n.user_id=a.user_id and n.source_key=${key})
          and not exists(select 1 from tracking_state t where t.user_id=a.user_id and (t.media_id=fresh.media_id and t.watched or t.media_id=fresh.show_id and t.dropped))
          and (exists(select 1 from tracking_state t where t.user_id=a.user_id and t.media_id in ${followedAs(sql`fresh.show_id`, sql`a.user_id`)} and t.watchlist)
            or exists(select 1 from tracking_state t join episodes e on e.media_id=t.media_id where t.user_id=a.user_id and e.show_id in ${followedAs(sql`fresh.show_id`, sql`a.user_id`)} and t.watched)))
      select user_id as id,array_agg(media_id::text order by release_date,title,season_number,episode_number) as works,array_agg(distinct title) as shows from theirs group by user_id`);
    if (!people.length) return 0;
    return (await notifyMany(people.map(({ id, works, shows }) => ({
      userId: id, kind: 'new-week', sourceKey: key, title: works.length === 1 ? '1 new episode this week' : `${works.length} new episodes this week`, body: shows.join(', '),
      data: { workIds: works.slice(-most), destination: '/calendar' },
    })), tx)).length;
  });
}

let looked = 0;
/** Busy ends to the minute. For what comes once a day, every quarter of an hour is often enough. */
export async function noticeRounds(now = new Date()) {
  await endBusy();
  if (now.getTime() - looked < 15 * 60_000) return 0;
  looked = now.getTime();
  const told = await backstageDay(now) + await newThisWeek(now);
  await tellRemovals();
  return told;
}

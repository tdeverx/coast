// Shows whose seasons ask for themselves. `new`: every season that is new, looked at after a scan of someone's requests, once a day
// for each show. `auto`: one season at a time, the next one once they are nearly through the one they are at, looked at with Coast's
// own round. Either way it is a request like any other, so it waits its turn where requests do.
import * as v from 'valibot';
import { getSql } from '#lib/server/db/index.js';
import { visibleTitles } from '#lib/server/auth/home-limits.server.js';
import { requireFeature } from '#lib/server/features.js';
import { classifyFailure, diagnosticErrorCode, logDiagnostic } from '#lib/server/diagnostics/index.js';
import { track } from '#lib/core/tracking/service.server.js';
import { AppError } from '#lib/server/security/errors.js';
import { canRequestSeason } from '#lib/media/requests.js';
import { lastOut } from '#lib/media/request-pages.js';
import { rootSeasons } from '#lib/catalogue/show-links.server.js';
import { requestMedia, requestOptions } from './requests.server';

const uuid = v.pipe(v.string(), v.uuid());
// by hand: a season is announced weeks ahead, so once a day is soon enough, and a few at a time keep the scan short
const every = 20, some = 5;
/** by hand: the next season is asked for with this many episodes left, which gives it an evening or two to arrive */
const nearly = 3;
type Sql = ReturnType<typeof getSql>;

/** The season someone needs, for the user and the show those columns or values say: the first until they begin, the one they are at, and near its end the next. */
const needed = (db: Sql, user: Bun.SQL.Query<unknown>, show: Bun.SQL.Query<unknown>) => db`coalesce((select case when (select count(*) from show_episodes rest where rest.show_id = ${show} and not rest.is_special and rest.season_number = at.season_number and rest.episode_number > at.episode_number) <= ${nearly}
    then at.season_number + 1 else at.season_number end from show_episodes at join tracking_state seen on seen.media_id = at.media_id and seen.user_id = ${user} and seen.watched
    where at.show_id = ${show} and not at.is_special and at.season_number > 0 order by at.season_number desc, at.episode_number desc limit 1), 1)`;
/** Whether they have that season, or some of it. */
const has = (db: Sql, user: Bun.SQL.Query<unknown>, show: Bun.SQL.Query<unknown>, season: Bun.SQL.Query<unknown>) => db`exists(select 1 from availability a join show_episodes e on e.media_id = a.media_id
  where a.user_id = ${user} and a.state = 'available' and e.show_id = ${show} and e.season_number = ${season})`;

/** The season "Automatic" would ask for right away. None while they have the one they need. */
export async function seasonNeeded(userId: string, show: string): Promise<number | undefined> {
  const db = getSql(), user = () => db`${userId}::uuid`, of = () => db`${show}::uuid`;
  const [row] = await db<{ season: number; here: boolean }[]>`select n.season, ${has(db, user(), of(), db`n.season`)} as here from (select ${needed(db, user(), of())} as season) n`;
  return row && !row.here ? row.season : undefined;
}

/** Turns it on or off for a show, or from one way to the other. */
export async function followShow(userId: string, raw: unknown) {
  const { homeOwnerId } = await requireFeature(userId, 'requests');
  const { mediaId, on, mode, instanceId, is4k, watchlist, removeWatched } = v.parse(v.object({ mediaId: uuid, on: v.boolean(), mode: v.optional(v.picklist(['new', 'auto']), 'new'), instanceId: v.optional(uuid), is4k: v.optional(v.boolean(), false), watchlist: v.optional(v.boolean(), false), removeWatched: v.optional(v.boolean(), false) }), raw), db = getSql();
  if (!on) { await db`delete from request_follows where user_id = ${userId} and media_id = ${mediaId}`; return { follows: false }; }
  const [show] = await db`select 1 from media where id = ${mediaId} and kind = 'show'`;
  if (homeOwnerId && !(await visibleTitles(userId, [mediaId])).length) throw new AppError(404, 'This title is unavailable in your library.');
  const [instance] = await db<{ id: string }[]>`select i.id from provider_instances i join provider_connections c on c.instance_id = i.id and c.user_id = ${userId} and c.status = 'connected'
    where i.provider = 'seerr' and i.enabled and (${instanceId ?? null}::uuid is null or i.id = ${instanceId ?? null}::uuid) order by i.created_at limit 1`;
  if (!show || !instance) throw new AppError(409, 'New seasons of this can’t be asked for.');
  const seasons = await db<{ number: number; airs: string | null }[]>`select s.season_number as number, coalesce(min(m.release_date), own.release_date)::text as airs from show_seasons s join media own on own.id = s.media_id and not own.catalogue_excluded
    left join episodes e on e.season_id = s.media_id left join media m on m.id = e.media_id where s.show_id = ${mediaId} and s.season_number > 0 group by s.season_number, own.release_date`;
  // The first look comes with the next scan: a season that is announced already is new too.
  await db`insert into request_follows(user_id, media_id, instance_id, is_4k, mode, remove_watched, after_season, checked_at) values(${userId}, ${mediaId}, ${instance.id}, ${is4k}, ${mode}, ${removeWatched}, ${lastOut(seasons)}, now() - make_interval(hours => ${every}))
    on conflict (user_id, media_id) do update set instance_id = excluded.instance_id, is_4k = excluded.is_4k, mode = excluded.mode, remove_watched = excluded.remove_watched, after_season = excluded.after_season, looked_for = null, checked_at = excluded.checked_at, created_at = now()`;
  // With nothing asked for yet there is no request that would bring it to Later.
  if (watchlist && !homeOwnerId) await track(userId, { mediaId, action: 'watchlist', value: true });
  return { follows: mode };
}

/** Seasons that can be asked for and never were by them. One they took back or were refused is not asked for again. */
export const newSeasons = (open: readonly number[], before: readonly number[]) => { const last = Math.max(0, ...before); return open.filter((season) => season > last); };

const variantOf = async (options: typeof requestOptions, userId: string, mediaId: string, instanceId: string, is4k: boolean) => (await options(userId, mediaId)).find((one) => one.instanceId === instanceId)?.variants[is4k ? 'fourK' : 'standard'];
const failed = (cause: unknown) => logDiagnostic('warn', 'application.failed', { operation: 'requests', stage: 'request-options', provider: 'seerr', failure: classifyFailure(cause), errorCode: diagnosticErrorCode(cause) });

export async function askNewSeasons(userId: string, instanceId: string, options: typeof requestOptions = requestOptions, ask: typeof requestMedia = requestMedia) {
  const db = getSql(), due = await db<{ mediaId: string; is4k: boolean; after: number | null; removeWatched: boolean }[]>`update request_follows set checked_at = now() where (user_id, media_id) in (select user_id, media_id from request_follows
    where user_id = ${userId} and instance_id = ${instanceId} and mode = 'new' and checked_at <= now() - make_interval(hours => ${every}) order by checked_at limit ${some}) returning media_id as "mediaId", is_4k as "is4k", after_season as after, remove_watched as "removeWatched"`;
  for (const { mediaId, is4k, after, removeWatched } of due) try {
    const variant = await variantOf(options, userId, mediaId, instanceId, is4k);
    if (!variant?.requestable) continue;
    const before = await db<{ seasons: number[] }[]>`select ${rootSeasons(db, db`${mediaId}::uuid`)} as seasons from media_requests r where r.user_id = ${userId}
      and (r.media_id = ${mediaId} or exists(select 1 from show_links l where l.root_id = ${mediaId} and l.part_id = r.media_id and l.state = 'linked'))`;
    const open = variant.seasons.filter((season) => canRequestSeason(variant, season)).map(({ number }) => number), here = variant.seasons.filter(({ number }) => !open.includes(number)).map(({ number }) => number);
    const seasons = newSeasons(open, [after ?? 0, ...before.flatMap((one) => [...one.seasons]), ...here]);
    if (seasons.length) await ask(userId, { mediaId, instanceId, is4k, seasons, addToWatchlist: false, removeWatched });
  } catch (cause) {
    // No quota left, or Seerr away: it is looked at again tomorrow.
    void failed(cause);
  }
}

/** Asks for the next season of whoever is nearly through theirs. A season that is there or was asked for costs one read here, and Seerr only hears of what is needed. */
export async function askAhead(options: typeof requestOptions = requestOptions, ask: typeof requestMedia = requestMedia) {
  const db = getSql(), user = () => db`f.user_id`, show = () => db`f.media_id`;
  const due = await db<{ userId: string; mediaId: string; instanceId: string; is4k: boolean; season: number; removeWatched: boolean }[]>`with wanted as materialized (
      select f.*, ${needed(db, user(), show())} as season from request_follows f join provider_instances i on i.id = f.instance_id and i.enabled join users u on u.id = f.user_id and not u.disabled
      where f.mode = 'auto' and coast_feature_enabled(f.user_id, 'requests')), due as (
      select f.user_id, f.media_id, f.season from wanted f where (f.season is distinct from f.looked_for or f.checked_at <= now() - make_interval(hours => ${every})) and not ${has(db, user(), show(), db`f.season`)}
        and not exists(select 1 from media_requests r where r.user_id = f.user_id and f.season = any(${rootSeasons(db, show())}) and (r.created_at >= f.created_at or r.state in ('pending', 'approved', 'processing', 'available')))
      order by f.checked_at limit ${some})
    update request_follows f set checked_at = now(), looked_for = due.season from due where f.user_id = due.user_id and f.media_id = due.media_id
    returning f.user_id as "userId", f.media_id as "mediaId", f.instance_id as "instanceId", f.is_4k as "is4k", due.season, f.remove_watched as "removeWatched"`;
  let asked = 0;
  for (const { userId, mediaId, instanceId, is4k, season, removeWatched } of due) try {
    const variant = await variantOf(options, userId, mediaId, instanceId, is4k), one = variant?.seasons.find(({ number }) => number === season);
    // Not there to ask for yet, or on its way already: it is looked at again tomorrow.
    if (one && canRequestSeason(variant, one)) { await ask(userId, { mediaId, instanceId, is4k, seasons: [season], addToWatchlist: false, removeWatched }); asked += 1; }
  } catch (cause) {
    // No quota left, or Seerr away. It is tried again in an hour.
    await db`update request_follows set checked_at = now() - make_interval(hours => ${every - 1}) where user_id = ${userId} and media_id = ${mediaId}`;
    void failed(cause);
  }
  return asked;
}

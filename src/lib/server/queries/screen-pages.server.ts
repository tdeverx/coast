import * as v from 'valibot';
import { and, eq, inArray, sql, type SQL } from 'drizzle-orm';
import type { LaterAnswer, LaterTitle, ShelfAnswer } from '#lib/screen-pages.js';
import { collectionIds } from '#lib/collection/query.server.js';
import type { MediaView } from '#lib/ui/types.js';
import { getDb } from '../db';
import { withReadCancellation } from '../db/read-cancellation';
import * as s from '../db/schema';
import { requireFeature } from '../features';
import { homeLimit } from '../auth/home-limits.server';
import { libraryScreenSource, libraryTrackingCondition } from './library';
import { listCandidateIds } from './lists';
import { mediaViewsForIds, standsAlone } from './media';
import { PAGE_SIZE } from './pagination';
import { begunBy, keptOf, outOf, restOf, shelfOf, type Found } from './shelf.server';

const kindSchema = v.picklist(['movie', 'show']);
const idsSchema = v.pipe(v.array(v.pipe(v.string(), v.uuid())), v.maxLength(PAGE_SIZE));
const day = sql`current_date`;
/** How long it takes. Of a show, how long an episode of it does. */
export const minutes = sql`coalesce(${s.media.runtimeMinutes},(select round(avg(coalesce(part.runtime_minutes,e.runtime_minutes)))::int from show_episodes e join media part on part.id=e.media_id where ${s.media.kind}='show' and e.show_id=${s.media.id} and e.season_number>0))`;
/** Of a movie or a show: see `Seen`. */
export const seenOf = (userId: string) => sql`case when ${libraryTrackingCondition(userId, 'watched')} then 2
          when coalesce(${s.trackingState.watched} or ${s.trackingState.dropped} or ${s.trackingState.playCount}>0 or ${s.trackingState.positionSeconds}>0 or ${s.trackingState.lastWatchedAt} is not null,false)
            or ${s.media.kind}='show' and exists(select 1 from show_episodes e join tracking_state part on part.media_id=e.media_id and part.user_id=${userId} where e.show_id=${s.media.id} and (part.watched or part.position_seconds>0)) then 1 else 0 end`;
/** One of these, however many there are. */
export const among = (id: SQL, ids: string[]) => sql`${id} in (select value::uuid from jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb))`;
export const own = (userId: string) => and(eq(s.trackingState.mediaId, s.media.id), eq(s.trackingState.userId, userId));

/** The cards of these, in this order. */
export async function screenCards(userId: string, ids: string | null, signal?: AbortSignal): Promise<{ items: MediaView[] }> {
  await requireFeature(userId, 'screen');
  const asked = v.parse(idsSchema, (ids ?? '').split(',').filter(Boolean));
  return withReadCancellation(signal, async () => ({ items: await mediaViewsForIds(userId, asked) }));
}

/** Every movie or show someone can play, with only what it takes to choose and to sort. `kept`: all of them in their Collection instead and what else they began, and whether each can be played. */
export async function shelfTitles(userId: string, kind: string | null, signal?: AbortSignal, kept = false): Promise<ShelfAnswer> {
  const which = v.parse(kindSchema, kind);
  await requireFeature(userId, 'screen');
  return withReadCancellation(signal, async () => {
    const limit = await homeLimit(userId, sql`${s.media.id}`), here = libraryScreenSource(userId, 'all', which === 'show'), ids = kept ? await collectionIds(userId, 'screen', [which]) : undefined;
    const rows = Array.from(await getDb().execute(sql`
      select ${s.media.id} as id,${s.media.title} as name,${s.media.year} as year,${minutes} as minutes,${s.media.createdAt} as added,rated.value as stars,
        ${seenOf(userId)} as seen,${restOf} as rest,${keptOf(userId, sql`${s.media.id}`)} as kept${ids ? sql`,${here} as here` : sql``}
      from ${s.media} left join ${s.trackingState} on ${own(userId)} left join ratings rated on rated.media_id=${s.media.id} and rated.user_id=${userId}
      where ${and(eq(s.media.kind, which), eq(s.media.catalogueExcluded, false), which === 'show' ? standsAlone(sql`${s.media.id}`) : undefined, ids ? sql`(${among(sql`${s.media.id}`, ids)} or ${s.media.id}=any(array(${begunBy(userId, which)})))` : here, limit)}`), (row) => row as Found);
    return shelfOf(userId, ids ? outOf(rows, ids) : rows, 'screen');
  });
}

/** The movies and shows someone kept and has not seen: which can be played, which are on their way, which are not out and which are not here. */
export async function laterTitles(userId: string, signal?: AbortSignal): Promise<LaterAnswer> {
  await requireFeature(userId, 'screen');
  return withReadCancellation(signal, async () => {
    const kept = await listCandidateIds(userId, { view: 'watchlist', category: 'screen', scope: 'all' });
    if (!kept.length) return { titles: [] };
    const rows = await getDb().execute<{ id: string; name: string; kind: 'movie' | 'show'; minutes: number | null; here: boolean; soon: boolean; on: string | null; asked: LaterTitle['asked'] | null }>(sql`
      with titles as (
        select ${s.media.id} as id,${s.media.kind} as kind,${s.media.year} as year,${s.media.title} as title,${minutes} as minutes,${libraryScreenSource(userId, 'all', true)} as here,
          coalesce(${s.media.releaseDate},(select min(part.release_date) from episodes e join media part on part.id=e.media_id where e.show_id=${s.media.id} and e.season_number>0)) as out,
          (select r.state from media_requests r where r.user_id=${userId} and r.media_id=${s.media.id} and r.state in ('pending','approved','processing','available') order by r.created_at desc limit 1) as asked
        from ${s.media} where ${and(inArray(s.media.id, kept), inArray(s.media.kind, ['movie', 'show']), eq(s.media.catalogueExcluded, false))}
      )
      select id,title as name,kind,minutes,here,asked,not here and coalesce(out>${day} or out is null and coalesce(year>=extract(year from ${day}),true),false) as soon,case when out>${day} then out::text end as on
      from titles order by out nulls last,lower(title),id`);
    return { titles: Array.from(rows, ({ id, name, kind, minutes, here, soon, on, asked }) => ({ id, name, kind, minutes: minutes || undefined, here, soon, on: on ?? undefined, asked: asked ?? undefined })) };
  });
}

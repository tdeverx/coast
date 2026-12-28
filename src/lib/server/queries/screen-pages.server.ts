import * as v from 'valibot';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { byName, type LaterAnswer, type LaterTitle, type Seen, type ShelfAnswer } from '#lib/screen-pages.js';
import type { MediaView } from '#lib/ui/types.js';
import { getDb } from '../db';
import { withReadCancellation } from '../db/read-cancellation';
import * as s from '../db/schema';
import { requireFeature } from '../features';
import { libraryGenres, libraryScreenSource, libraryTrackingCondition } from './library';
import { listCandidateIds } from './lists';
import { mediaViewsForIds } from './media';
import { PAGE_SIZE } from './pagination';

const kindSchema = v.picklist(['movie', 'show']);
const idsSchema = v.pipe(v.array(v.pipe(v.string(), v.uuid())), v.maxLength(PAGE_SIZE));
const day = sql`current_date`;
/** How long it takes. Of a show, how long an episode of it does. */
export const minutes = sql`coalesce(${s.media.runtimeMinutes},(select round(avg(coalesce(part.runtime_minutes,e.runtime_minutes)))::int from episodes e join media part on part.id=e.media_id where ${s.media.kind}='show' and e.show_id=${s.media.id} and e.season_number>0))`;
/** Of a movie or a show: see `Seen`. */
export const seenOf = (userId: string) => sql`case when ${libraryTrackingCondition(userId, 'watched')} then 2
          when coalesce(${s.trackingState.watched} or ${s.trackingState.dropped} or ${s.trackingState.playCount}>0 or ${s.trackingState.positionSeconds}>0 or ${s.trackingState.lastWatchedAt} is not null,false)
            or ${s.media.kind}='show' and exists(select 1 from episodes e join tracking_state part on part.media_id=e.media_id and part.user_id=${userId} where e.show_id=${s.media.id} and (part.watched or part.position_seconds>0)) then 1 else 0 end`;
export const own = (userId: string) => and(eq(s.trackingState.mediaId, s.media.id), eq(s.trackingState.userId, userId));

/** The cards of these, in this order. */
export async function screenCards(userId: string, ids: string | null, signal?: AbortSignal): Promise<{ items: MediaView[] }> {
  await requireFeature(userId, 'screen');
  const asked = v.parse(idsSchema, (ids ?? '').split(',').filter(Boolean));
  return withReadCancellation(signal, async () => ({ items: await mediaViewsForIds(userId, asked) }));
}

/** One genre however a source writes it, the one with most titles first, and where those of a title are among them. */
export function genresOf(rows: { genres: string[] | null }[]) {
  const many = new Map<string, { name: string; many: number }>();
  for (const { genres } of rows) for (const name of new Set(genres ?? [])) { const key = name.toLowerCase(), had = many.get(key); if (had) had.many += 1; else many.set(key, { name, many: 1 }); }
  const genres = [...many].sort(([, a], [, b]) => b.many - a.many || a.name.localeCompare(b.name)), place = new Map(genres.map(([key], i) => [key, i]));
  return { genres: genres.map(([, { name }]) => name), at: (names: string[] | null) => [...new Set((names ?? []).map((name) => place.get(name.toLowerCase())!))] };
}

/** Every movie or show someone can play, with only what it takes to choose and to sort. */
export async function shelfTitles(userId: string, kind: string | null, signal?: AbortSignal): Promise<ShelfAnswer> {
  const which = v.parse(kindSchema, kind), config = await requireFeature(userId, 'screen');
  return withReadCancellation(signal, async () => {
    type Found = { id: string; name: string; year: number | null; minutes: number | null; added: Date | string; stars: number | null; seen: Seen; genres: string[] | null };
    const rows = Array.from(await getDb().execute(sql`
      select ${s.media.id} as id,${s.media.title} as name,${s.media.year} as year,${minutes} as minutes,${s.media.createdAt} as added,rated.value as stars,${libraryGenres(config)} as genres,
        ${seenOf(userId)} as seen
      from ${s.media} left join ${s.trackingState} on ${own(userId)} left join ratings rated on rated.media_id=${s.media.id} and rated.user_id=${userId}
      where ${and(eq(s.media.kind, which), eq(s.media.catalogueExcluded, false), libraryScreenSource(userId, 'all', which === 'show'))}`), (row) => row as Found);
    const { genres, at } = genresOf(rows);
    return {
      genres,
      titles: rows.map(({ id, name, year, minutes, added, stars, seen, genres }) => ({
        id, name, year: year ?? undefined, minutes: minutes || undefined, added: new Date(added).toISOString(), stars: stars ?? undefined, seen, genres: at(genres),
      })).sort(byName),
    };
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

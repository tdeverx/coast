import * as v from 'valibot';
import { sql } from 'drizzle-orm';
import { persistScreenListings } from '#lib/catalogue/service.server.js';
import { screenListings } from '#lib/providers/screen-discovery.server.js';
import { homeLimit } from '#lib/server/auth/home-limits.server.js';
import { getDb } from '#lib/server/db/index.js';
import { showLinks } from '#lib/server/db/schema.js';
import { withReadCancellation } from '#lib/server/db/read-cancellation.js';
import { getFeatureConfig } from '#lib/server/features.js';
import { mediaViewsForIds, onlyTogether, wholeShow } from '#lib/server/queries/media.js';
import { AppError } from '#lib/server/security/errors.js';
import type { ComingUpAnswer } from './your-rows';

/** by hand: in days, how far ahead it looks, how many titles that is at most, and how many milliseconds a catalogue elsewhere has to answer */
const AHEAD = 90, TITLES = 60, PATIENCE = 4000;
const kindSchema = v.picklist(['movie', 'show']);
const daySchema = v.pipe(v.string(), v.isoDate());

/**
 * Every movie, or every show, Coast knows a day for in the next 90 days, whoever follows it. The same for everyone, apart from what a managed profile may not know of.
 * A show stands there once, on the next day it has something: with an episode where Coast knows those, and else with the show itself.
 */
export async function comingUp(userId: string, url: URL, signal: AbortSignal): Promise<ComingUpAnswer> {
  const kind = v.parse(kindSchema, url.searchParams.get('kind')), from = v.parse(daySchema, url.searchParams.get('from'));
  const config = await getFeatureConfig(userId);
  if (config.libraryOnly && !config.homeParts?.discover) throw new AppError(404, 'This discovery medium is unavailable.', 'feature_disabled');
  // What TMDB and Trakt say comes out is part of what Coast knows from then on. Without their answer there is still the rest.
  try { await persistScreenListings((await screenListings(kind, 'upcoming', undefined, AbortSignal.any([signal, AbortSignal.timeout(PATIENCE)]))).items, signal); } catch { signal.throwIfAborted(); }
  return withReadCancellation(signal, async () => {
    // A show TMDB splits up stands there as the one its card shows. Both have to be allowed.
    const [limit, own] = await Promise.all([homeLimit(userId, sql`dated.title`), homeLimit(userId, sql`dated.home`)]);
    const rows = Array.from(await getDb().execute<{ id: string; on: string; many: number }>(sql`
      with dated as (
        select m.id,coalesce(e.show_id,m.id) as home,coalesce(${showLinks.rootId},e.show_id,${wholeShow(sql`m.id`)},m.id) as title,m.release_date as on,coalesce(${showLinks.seasonNumber},e.season_number,0) as season,coalesce(e.episode_number,0) as episode
        from media m left join episodes e on e.media_id=m.id left join media show on show.id=e.show_id left join ${showLinks} on ${onlyTogether(sql`e.show_id`, sql`e.season_number`)}
        where m.release_date>=${from}::date and m.release_date<=${from}::date+${AHEAD}::int and not m.catalogue_excluded and not coalesce(show.catalogue_excluded,false)
          and ${kind === 'movie' ? sql`m.kind='movie'` : sql`(e.show_id is not null or m.kind='show' and not exists(select 1 from episodes other join media part on part.id=other.media_id where other.show_id=m.id and part.release_date>=${from}::date))`}
      ), next as (
        select dated.*,row_number() over(partition by title order by "on",season,episode,id) as place,count(*) over(partition by title,"on")::int as many from dated where ${limit ?? sql`true`} and ${own ?? sql`true`}
      ) select case when id=home then title else id end as id,"on"::text as on,many from next where place=1 order by next."on",title limit ${TITLES}`));
    const cards = new Map((await mediaViewsForIds(userId, rows.map(({ id }) => id))).map((item) => [item.id, item]));
    return { coming: rows.flatMap(({ id, on, many }) => { const item = cards.get(id); return item ? [{ item, on, many }] : []; }) };
  });
}

import { sql, type SQL } from 'drizzle-orm';

/** Which title of ours a row of `universe_titles` is. TMDB's number decides, and only without a match by it IMDb's. */
export const titleMedia = (title: SQL) => sql`coalesce(
  (select x.media_id from external_ids x where x.provider='tmdb' and x.external_id=${title}.tmdb_id and x.media_kind=${title}.media_kind),
  (select x.media_id from external_ids x where x.provider='imdb' and x.external_id=${title}.imdb_id and x.media_kind in ('movie','show') order by x.media_kind=${title}.media_kind desc nulls last limit 1))`;

// What a managed profile gets to see of movies and shows. The rule is in the database: `coast_home_may_see` for one title, and the same in parts for lists.
import { sql, type SQL } from 'drizzle-orm';
import { getDb, getSql } from '../db';
import { getFeatureConfig } from '../features';

const managed = async (viewerId: string | null) => !!viewerId && !!(await getFeatureConfig(viewerId)).homeOwnerId;
/** The limits of a profile, read once for the whole query. */
const limits = (viewerId: string) => sql`(select coast_home_limits(${viewerId}::uuid))`;
/** For a list a managed profile looks at: only what its home allows. Nothing to add for anyone else. Its library is put together once, so a long list costs little more than a short one. */
export async function homeLimit(viewerId: string | null, title: SQL): Promise<SQL | undefined> {
  if (!viewerId || !(await managed(viewerId))) return;
  return sql`(${title} in (select coast_home_library(${viewerId}::uuid)) or coast_home_within(${limits(viewerId)},${title})
    or exists (select 1 from media whole where whole.id=${title} and whole.kind='collection' and coast_home_shows(${viewerId}::uuid,${limits(viewerId)},whole.id)))`;
}
/** Bun SQL counterpart for lists of movies and shows. They have no collections to expand.
 * Build the allowed library and read the profile once, even when there are thousands of titles. */
export function homeScreenLimit(viewerId: string, title: Bun.SQL.Query<unknown>) {
  const db = getSql();
  return db`(${title} in (select coast_home_library(${viewerId}::uuid))
    or coast_home_within((select coast_home_limits(${viewerId}::uuid)), ${title}))`;
}
/** Those of these titles someone may know of. */
export async function visibleTitles(viewerId: string, ids: string[]): Promise<string[]> {
  if (!ids.length || !(await managed(viewerId))) return ids;
  const seen = new Set(Array.from(await getDb().execute<{ id: string }>(sql`select asked.id from unnest(${`{${ids.join(',')}}`}::uuid[]) asked(id) where coast_home_shows(${viewerId}::uuid,${limits(viewerId)},asked.id)`), ({ id }) => id));
  return ids.filter((id) => seen.has(id));
}

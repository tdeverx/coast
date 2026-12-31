import { sql, type SQL } from 'drizzle-orm';
import { sourceOrder, sourcePreference, type MetadataFamily, type MetadataSource } from './resolve';

const overrideDate = (id: SQL) => sql`(select o.release_date from metadata_overrides o where o.media_id=${id})`;
const storedDate = (id: SQL) => sql`(select fallback.release_date from media fallback where fallback.id=${id})`;
const admittedEpisode = (id: SQL) => sql`exists (select 1 from media item where item.id=${id} and not item.catalogue_excluded)`;
export function snapshotRank(policy: MetadataSource, family: MetadataFamily, provider: SQL) {
  const sources = sourceOrder(policy, family);
  return sql`coalesce(array_position(${`{${sources.join(',')}}`}::text[],${provider}),${sources.length + 1})`;
}
const datePreference = (policy: MetadataSource) => sql`${snapshotRank(policy,'release',sql`snapshot.provider`)},
  snapshot.updated_at desc, snapshot.id`;

/** The same non-personal field precedence as resolveMetadata, usable before paging. */
export function effectiveReleaseDate(id: SQL, policy: MetadataSource, fallback = storedDate(id)) {
  return sql<string | null>`coalesce(
    ${overrideDate(id)},
    (select snapshot.release_date from metadata_snapshots snapshot
      where snapshot.media_id=${id} and snapshot.release_date is not null
        and (${sourcePreference(policy,'release') !== 'tmdb-only'} or snapshot.provider='tmdb')
      order by ${datePreference(policy)} limit 1),
    ${fallback})`.mapWith(
      value => value instanceof Date ? value.toISOString().slice(0, 10) : String(value)
    );
}

/** An unknown date is not evidence that an episode has aired. */
export function episodeHasAired(id: SQL, policy: MetadataSource, { includeToday = true } = {}) {
  // Episode dates have no broadcast time. Progress can require a full elapsed day.
  const comparison = includeToday ? sql`<=` : sql`<`;
  return sql<boolean>`(${admittedEpisode(id)} and coalesce(${effectiveReleaseDate(id, policy)} ${comparison} (now() at time zone 'UTC')::date, false))`;
}

/** Prefer the episode timestamp, then the series' zoned schedule.
 * Joined inputs already identify an admitted regular episode.
 */
export function episodeHasAiredForProgress(
  id: SQL, policy: MetadataSource,
  joined?: { releaseDate: SQL; showId: SQL }
) {
  const admitted = joined ? sql`true` : admittedEpisode(id);
  const fallback = joined?.releaseDate ?? storedDate(id);
  const today=sql`(now() at time zone 'UTC')::date`;
  if(sourcePreference(policy,'release')==='tmdb-only')
    return sql<boolean>`(${admitted} and coalesce(${effectiveReleaseDate(id,policy,fallback)} < ${today}, false))`;
  const showId = joined?.showId ?? sql`(select subject.show_id from episodes subject where subject.media_id=${id} and not subject.is_special)`;
  const series=sql`(select (resolved.air_date+(timing.raw->'airSchedule'->>'time')::time)
    at time zone (timing.raw->'airSchedule'->>'timeZone')
    from metadata_snapshots timing
    where timing.media_id=${showId}
      and (timing.raw->'airSchedule'->>'timeZone') in (select name from pg_timezone_names)
      and coalesce((timing.raw->'airSchedule'->>'weekday')::int,extract(dow from resolved.air_date))=extract(dow from resolved.air_date)
    order by ${snapshotRank(policy,'release',sql`timing.provider`)},timing.updated_at desc,timing.id limit 1)`;
  // Dates come from their own index, and so do the few snapshots with an exact time. Together they
  // would open the whole snapshot of every episode. A series schedule only needs checking around
  // the air date, including across UTC midnight.
  return sql<boolean>`(${admitted} and (select case
    when resolved.first_aired is not null and resolved.override_date is null then resolved.first_aired::timestamptz<=now()
    when resolved.air_date is null then false
    when resolved.air_date < ${today}-1 then true
    when resolved.air_date > ${today}+1 then false
    else coalesce(${series}<=now(),resolved.air_date<${today},false)
    end from (select manual.override_date,
      coalesce(manual.override_date,snapshot_timing.air_date,${fallback}) as air_date,snapshot_timing.first_aired
      from (select ${overrideDate(id)} as override_date offset 0) manual
      cross join (select
        (select snapshot.release_date from metadata_snapshots snapshot where snapshot.media_id=${id} and snapshot.release_date is not null
          order by ${datePreference(policy)} limit 1) as air_date,
        (select snapshot.raw->>'firstAiredAt' from metadata_snapshots snapshot where snapshot.media_id=${id} and snapshot.raw->>'firstAiredAt' is not null
          order by ${datePreference(policy)} limit 1) as first_aired) snapshot_timing
    ) resolved))`;
}

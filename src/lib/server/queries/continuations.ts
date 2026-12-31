import { nextSequenceEntries } from '../../core/lists/sequence.server';
import { rewatchBoundaries, rewatchFields } from '../../core/tracking/rewatch.server';
import { and, or, eq, sql, type SQL } from 'drizzle-orm';
import { getDb } from '../db';
import * as s from '../db/schema';
import { permittedMediaSources } from './media';
import { getConfig, type CoastConfig } from '../config';
import { effectiveReleaseDate, episodeHasAiredForProgress } from '#lib/catalogue/metadata/release-date.server.js';

type EpisodeEntry = {
  id: string;
  groupId: string;
  seasonId?: string | null;
  seasonNumber?: number;
  watched: boolean;
  progress: number;
  duration: number;
  dropped: boolean;
  available: boolean;
  rewatching?: boolean;
};
const active = (entry: EpisodeEntry) =>
  entry.progress > 0 && (!entry.duration || entry.progress < entry.duration * 0.9);
const started = (entry: EpisodeEntry) => entry.watched || entry.progress > 0;
/** Keep untouched seasons separate from continuations within an already-started season. */
export function planEpisodeContinuations(episodes: EpisodeEntry[], availableOnly = true, firstEpisode = false) {
  const nextIds = new Set<string>(),
    newSeasonIds = new Set<string>();
  for (const entries of Map.groupBy(episodes, (entry) => entry.groupId).values()) {
    const regular = entries.filter((entry) => (entry.seasonNumber ?? 0) > 0);
    const seasons = Map.groupBy(regular, (entry) => entry.seasonNumber!);
    const startedSeasons = [...seasons]
      .filter(([, items]) => items.some(started))
      .map(([number]) => number);
    if (!startedSeasons.length) {
      const first = regular.find(
        (entry) => entry.rewatching && !entry.dropped && (!availableOnly || entry.available)
      );
      if (first) nextIds.add(first.id);
      continue;
    }
    // The progress read model already includes in-progress episodes.
    if (regular.some((entry) => active(entry) && !entry.dropped)) continue;
    const currentNumber = Math.max(...startedSeasons);
    const current = seasons.get(currentNumber)!;
    if (!current.every((entry) => entry.watched)) {
      const next = current.find(
        (entry) => !entry.watched && !entry.dropped && (!availableOnly || entry.available)
      );
      if (next) nextIds.add(next.id);
      continue;
    }
    // Hand off to exactly the next season, without skipping unavailable seasons.
    const nextNumber = [...seasons.keys()]
      .sort((a, b) => a - b)
      .find((number) => number > currentNumber);
    const nextSeason = nextNumber === undefined ? undefined : seasons.get(nextNumber);
    const candidate = nextSeason?.find(
      (entry) => (!availableOnly || entry.available) && !entry.dropped && entry.seasonId
    );
    if (candidate?.seasonId) newSeasonIds.add(firstEpisode ? candidate.id : candidate.seasonId);
  }
  return { nextIds: [...nextIds], newSeasonIds: [...newSeasonIds] };
}

export async function continuationIds(userId: string, startedIds: string[] | SQL, availableOnly = true, includePrivatePlaylists = true, firstEpisode = false, policy?: CoastConfig['metadataSource'], finishingId?: string, includeUpcoming = false) {
  const db = getDb();
  const metadataSource = policy ?? (await getConfig()).metadataSource;
  // Expand the viewer's tracked show and rewatch keys through the episode indexes
  // before evaluating airtime or rewatch state on the resulting episode IDs.
  const allowedParent = (id: SQL) =>
    sql`not exists (select 1 from tracking_state parent_state where parent_state.media_id = ${id} and parent_state.user_id = ${userId} and (parent_state.dropped or parent_state.paused))`;
  // Whoever watched thousands of episodes passes a query for the shows, and never carries them all here and back.
  const startedShows = sql`${Array.isArray(startedIds) ? sql`select seed.show_id from show_episodes seed where seed.media_id=any(${`{${startedIds.join(',')}}`}::uuid[])` : startedIds}
    union select r.media_id from rewatches r where r.user_id=${userId}`;
  const eligibleEpisodes = sql`select episode.media_id, episode.show_id, episode.season_id, episode.season_number, episode.episode_number, episode.is_special, episode.home_id
    from started_shows started
    cross join lateral (select e.* from show_episodes e where e.show_id=started.show_id offset 0) episode
    union select episode.media_id, episode.show_id, episode.season_id, episode.season_number, episode.episode_number, episode.is_special, episode.show_id
      from rewatches r join episodes episode on episode.season_id=r.media_id where r.user_id=${userId}
    union select episode.media_id, episode.show_id, episode.season_id, episode.season_number, episode.episode_number, episode.is_special, episode.show_id
      from rewatches r join episodes episode on episode.media_id=r.media_id where r.user_id=${userId}`;
  // Filter blocked show and season branches before resolving episode airtime.
  const scopedEpisodes = sql`(select candidate.* from (${eligibleEpisodes}) candidate
    where not candidate.is_special and candidate.season_number>0
      and ${allowedParent(sql`candidate.show_id`)} and (candidate.home_id=candidate.show_id or ${allowedParent(sql`candidate.home_id`)}) and ${allowedParent(sql`candidate.season_id`)} offset 0)`;
  const episodeId = sql`e.media_id`;
  const admittedDate = episodeHasAiredForProgress(episodeId,metadataSource,{releaseDate:sql`item.release_date`,showId:sql`e.home_id`});
  const episodeDate = includeUpcoming
    ? sql`(${admittedDate} or ${effectiveReleaseDate(episodeId,metadataSource,sql`item.release_date`)} >= (now() at time zone 'UTC')::date)`
    : admittedDate;
  const { watched } = rewatchFields(userId, episodeId, sql`tracking_state`, sql`rewatch.started_at`);
  const { progress } = rewatchFields(userId, episodeId, sql`e`, sql`e.started_at`);
  const available = availableOnly
    ? sql`${episodeId} in (select permitted.media_id from (${permittedMediaSources(userId)}) permitted)`
    : sql`true`;
  // An aired, watched episode proves the current season cannot be earlier.
  // Keep the original first aired episode for ordering, plus all older resume
  // and rewatch rows. Uncertain air dates or blocked branches leave the show untrimmed.
  const seasonBounds = sql`select recent.show_id, recent.season_number, first_episode.media_id as first_id
    from (
      select distinct on (show_id) show_id,media_id,season_number from episode_states
      where watched and season_number>1
      order by show_id,season_number desc,episode_number desc
    ) recent
    join (
      select distinct on (show_id) show_id,media_id,season_number from episode_states
      order by show_id,season_number,episode_number
    ) first_episode on first_episode.show_id=recent.show_id and first_episode.season_number<recent.season_number
    join media recent_item on recent_item.id=recent.media_id and not recent_item.catalogue_excluded
    join media first_item on first_item.id=first_episode.media_id and not first_item.catalogue_excluded
    where ${episodeHasAiredForProgress(sql`recent.media_id`,metadataSource,{releaseDate:sql`recent_item.release_date`,showId:sql`recent.show_id`})}
      and ${episodeHasAiredForProgress(sql`first_episode.media_id`,metadataSource,{releaseDate:sql`first_item.release_date`,showId:sql`recent.show_id`})}`;
  const [episodes, collections] = await Promise.all([
    db.execute<EpisodeEntry>(sql`with started_shows as materialized (${startedShows}),
      episode_rewatches as materialized (${rewatchBoundaries(userId)}),
      episode_states as materialized (
        select e.*,${watched} as watched,tracking_state.position_seconds,rewatch.started_at,
          coalesce(tracking_state.duration_seconds,0) as duration,coalesce(tracking_state.dropped,false) as dropped
        from ${scopedEpisodes} e
        left join tracking_state on tracking_state.media_id=e.media_id and tracking_state.user_id=${userId}
        left join episode_rewatches rewatch on rewatch.media_id=e.media_id
      ), season_bounds as materialized (${seasonBounds})
      select e.media_id as id,e.show_id as "groupId",e.season_id as "seasonId",e.season_number as "seasonNumber",
        e.watched,${progress} as progress,e.started_at is not null as rewatching,e.duration,e.dropped,${available} as available
      from (
        select e.* from episode_states e
        left join season_bounds bound on bound.show_id=e.show_id
        where bound.season_number is null or e.season_number>=bound.season_number or e.media_id=bound.first_id
          or e.position_seconds>0 or e.started_at is not null
        offset 0
      ) e
      -- One lookup per episode: a plain join reads every title on the server, because the number of episodes is unknown in advance.
      cross join lateral (select release_date from media where id=e.media_id and not catalogue_excluded offset 0) item
      where ${episodeDate}
      order by e.season_number,e.episode_number`),
    db
      .select({ id: s.media.id, title: s.media.title })
      .from(s.media)
      .where(
        and(
          eq(s.media.kind, 'collection'),
          eq(s.media.catalogueExcluded, false),
          allowedParent(sql`${s.media.id}`),
          or(
            sql`exists(select 1 from rewatches r where r.user_id=${userId} and r.media_id=${s.media.id})`,
            sql`exists (with recursive descendants(id,path) as (
          select child_id,array[parent_id,child_id] from media_relationships where parent_id=${s.media.id} and kind in ('collection','franchise')
          union all select rel.child_id,d.path||rel.child_id from descendants d join media_relationships rel on rel.parent_id=d.id
            where rel.kind in ('collection','franchise') and not rel.child_id=any(d.path)
        ) select 1 from descendants d
          left join show_episodes e on (e.show_id=d.id or e.season_id=d.id) and not e.is_special and e.season_number>0
          join tracking_state t on t.media_id=coalesce(e.media_id,d.id) and t.user_id=${userId}
          where not t.dropped and (t.watched or t.position_seconds>0))`
          )
        )
      ),
  ]);
  const playlists = includePrivatePlaylists ? await db
    .select({ id: s.lists.id, title: s.lists.name })
    .from(s.lists)
    .where(
      and(
        eq(s.lists.userId, userId),
        eq(s.lists.playlist, true),
        sql`${s.lists.playbackStartedAt} is not null`
      )
    ) : [];
  const sources = [
    ...collections.map((row) => ({ ...row, kind: 'collection' as const })),
    ...playlists.map((row) => ({ ...row, kind: 'playlist' as const })),
  ];
  const next = await nextSequenceEntries(userId,sources,db,metadataSource);
  const sequenceNext = sources.flatMap(source => {
    const entry=next.get(`${source.kind}:${source.id}`);
    return entry ? [{entry,source:{id:source.id,kind:source.kind},title:source.title}] : [];
  });
  // Post-play projects only the currently finishing episode as complete. This is
  // a read, never a watch mutation; availability stays out of episode selection.
  const projected = (episodes as EpisodeEntry[]).map(entry=>entry.id===finishingId?{...entry,watched:true,progress:0}:entry);
  return { ...planEpisodeContinuations(projected, availableOnly, firstEpisode),
    resumeIds:[...new Set(projected.filter(entry=>active(entry)&&!entry.dropped).map(entry=>entry.id))], sequenceNext };
}

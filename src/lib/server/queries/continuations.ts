import { nextSequenceEntries } from '../../core/lists/sequence.server';
import { rewatchFields } from '../../core/tracking/rewatch.server';
import { and, or, eq, sql, type SQL } from 'drizzle-orm';
import { getDb } from '../db';
import * as s from '../db/schema';
import { permittedMediaSources } from './media';
import { getConfig, type CoastConfig } from '../config';
import { episodeHasAiredForProgress } from '#lib/catalogue/metadata/release-date.server.js';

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

export async function continuationIds(userId: string, startedIds: string[], availableOnly = true, includePrivatePlaylists = true, firstEpisode = false, policy?: CoastConfig['metadataSource']) {
  const db = getDb();
  const metadataSource = policy ?? (await getConfig()).metadataSource;
  // Expand the viewer's tracked show and rewatch keys through the episode indexes
  // before evaluating airtime or rewatch state on the resulting episode IDs.
  const allowedParent = (id: SQL) =>
    sql`not exists (select 1 from tracking_state parent_state where parent_state.media_id = ${id} and parent_state.user_id = ${userId} and (parent_state.dropped or parent_state.paused))`;
  const eligibleEpisodes = sql`select episode.media_id, episode.show_id, episode.season_id, episode.season_number, episode.episode_number, episode.is_special
    from episodes episode where episode.show_id in (
      select seed.show_id from episodes seed where seed.media_id=any(${`{${startedIds.join(',')}}`}::uuid[])
      union select r.media_id from rewatches r where r.user_id=${userId})
    union select episode.media_id, episode.show_id, episode.season_id, episode.season_number, episode.episode_number, episode.is_special
      from rewatches r join episodes episode on episode.season_id=r.media_id where r.user_id=${userId}
    union select episode.media_id, episode.show_id, episode.season_id, episode.season_number, episode.episode_number, episode.is_special
      from rewatches r join episodes episode on episode.media_id=r.media_id where r.user_id=${userId}`;
  // Filter blocked show and season branches before resolving episode airtime.
  const scopedEpisodes = sql`(select candidate.* from (${eligibleEpisodes}) candidate
    where not candidate.is_special and candidate.season_number>0
      and ${allowedParent(sql`candidate.show_id`)} and ${allowedParent(sql`candidate.season_id`)} offset 0)`;
  const episodeId = sql`e.media_id`;
  const { watched, progress } = rewatchFields(userId, episodeId, sql`tracking_state`, sql`rewatch.started_at`);
  const available = availableOnly
    ? sql`${episodeId} in (select permitted.media_id from (${permittedMediaSources(userId)}) permitted)`
    : sql`true`;
  const [episodes, collections] = await Promise.all([
    db.execute<EpisodeEntry>(sql`select e.media_id as id,e.show_id as "groupId",e.season_id as "seasonId",e.season_number as "seasonNumber",
      ${watched} as watched,${progress} as progress,rewatch.started_at is not null as rewatching,
      coalesce(tracking_state.duration_seconds,0) as duration,coalesce(tracking_state.dropped,false) as dropped,${available} as available
      from ${scopedEpisodes} e left join tracking_state on tracking_state.media_id=e.media_id and tracking_state.user_id=${userId}
      cross join lateral (
        select max(r.started_at) as started_at from rewatches r where r.user_id=${userId}
          and r.media_id in (e.media_id, e.show_id, e.season_id)
      ) rewatch
      where ${episodeHasAiredForProgress(episodeId,metadataSource)}
      order by e.season_number,e.episode_number`),
    db
      .select({ id: s.media.id, title: s.media.title })
      .from(s.media)
      .where(
        and(
          eq(s.media.kind, 'collection'),
          allowedParent(sql`${s.media.id}`),
          or(
            sql`exists(select 1 from rewatches r where r.user_id=${userId} and r.media_id=${s.media.id})`,
            sql`exists (with recursive descendants(id,path) as (
          select child_id,array[parent_id,child_id] from media_relationships where parent_id=${s.media.id} and kind in ('collection','franchise')
          union all select rel.child_id,d.path||rel.child_id from descendants d join media_relationships rel on rel.parent_id=d.id
            where rel.kind in ('collection','franchise') and not rel.child_id=any(d.path)
        ) select 1 from descendants d
          left join episodes e on (e.show_id=d.id or e.season_id=d.id) and not e.is_special and e.season_number>0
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
  return { ...planEpisodeContinuations(episodes as EpisodeEntry[], availableOnly, firstEpisode), sequenceNext };
}

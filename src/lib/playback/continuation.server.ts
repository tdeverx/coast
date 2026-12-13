import {applySequenceEntry,mediaViewsForIds} from '#lib/server/queries/media.js';
import {sequenceEntries} from '#lib/core/lists/sequence.server.js';
import type {SequenceContext} from '#lib/media/sequence.js';
import {AppError} from '#lib/server/security/errors.js';
import type {MediaView} from '#lib/ui/types.js';
import {getFeatureConfig} from '#lib/server/features.js';
import {getDb} from '#lib/server/db/index.js';
import {sql} from 'drizzle-orm';
import {sourcePreference} from '#lib/catalogue/metadata/resolve.js';
import {effectiveReleaseDate,episodeHasAiredForProgress,snapshotRank} from '#lib/catalogue/metadata/release-date.server.js';
import {episodeAirtime} from './upcoming';

// Post-play follows the current occurrence, even when later titles have already
// been watched. The separate Progress planner still owns the next unfinished item.
export async function playbackContinuation(userId:string,item:MediaView,sequence?:SequenceContext|null,after?:string|null) {
  if(sequence) {
    const entries=await sequenceEntries(userId,sequence);
    const current=entries.findIndex(entry=>entry.entryId===sequence.entryId&&entry.mediaId===item.id);
    const cursor=after?entries.findIndex(entry=>entry.entryId===after):current;
    if(current<0||cursor<current)throw new AppError(409,'The sequence changed. Open it again to continue.');
    const next=entries.find((entry,index)=>index>cursor&&!entry.dropped);
    if(!next)return null;
    const [candidate]=await mediaViewsForIds(userId,[next.mediaId]);
    return candidate?applySequenceEntry(candidate,next,sequence):null;
  }
  if(item.kind!=='episode'||!item.showId||!item.seasonNumber)return null;
  const config=await getFeatureConfig(userId);
  // Pick the canonical neighbour before checking air time or availability. A
  // hidden upcoming episode must not cause a jump to a later playable episode.
  const id=sql`e.media_id`, release=sql`e.release_date`;
  const aired=episodeHasAiredForProgress(id,config.metadataSource,{releaseDate:release,showId:sql`e.show_id`});
  const upcoming=config.features.planning?sql`or ${effectiveReleaseDate(id,config.metadataSource,release)} >= (now() at time zone 'UTC')::date`:sql``;
  const [next]=await getDb().execute<{id:string}>(sql`
    select e.media_id as id from (
      select candidate.media_id,candidate.show_id,m.release_date from episodes playing
      join episodes candidate on candidate.show_id=playing.show_id and not candidate.is_special
        and (candidate.season_number,candidate.episode_number)>(playing.season_number,playing.episode_number)
      join media m on m.id=candidate.media_id and not m.catalogue_excluded
      where playing.media_id=${item.id} and not playing.is_special and playing.season_number>0
        and not exists(select 1 from tracking_state t where t.user_id=${userId}
          and ((t.media_id in (candidate.show_id,candidate.season_id) and (t.dropped or t.paused))
            or (t.media_id=candidate.media_id and t.dropped)))
      order by candidate.season_number,candidate.episode_number,candidate.media_id limit 1
    ) e where ${aired} ${upcoming}`);
  if(!next)return null;
  const [candidate]=await mediaViewsForIds(userId,[next.id]);
  if(!candidate||candidate.kind!=='episode'||candidate.showId!==item.showId)return null;
  if(!candidate.available&&config.features.planning&&candidate.releaseDate&&candidate.releaseDate>=new Date().toISOString().slice(0,10)){
    const [timing]=await getDb().execute<{firstAiredAt:string|null}>(sql`select snapshot.raw->>'firstAiredAt' as "firstAiredAt"
      from metadata_snapshots snapshot where snapshot.media_id=${candidate.id} and snapshot.raw->>'firstAiredAt' is not null
        and (${sourcePreference(config.metadataSource,'release')!=='tmdb-only'} or snapshot.provider='tmdb')
        and not exists(select 1 from metadata_overrides o where o.media_id=snapshot.media_id and o.release_date is not null)
      order by ${snapshotRank(config.metadataSource,'release',sql`snapshot.provider`)},snapshot.updated_at desc,snapshot.id limit 1`);
    const airtime=episodeAirtime(timing?.firstAiredAt);
    if(airtime!==undefined)candidate.firstAiredAt=new Date(airtime).toISOString();
  }
  return candidate;
}

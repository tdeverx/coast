import {applySequenceEntry,asPartOf,mediaViewsForIds} from '#lib/server/queries/media.js';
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
  // A season that is a show of its own goes on within itself first, and then in the show it is a season of.
  const [next]=await getDb().execute<{id:string}>(sql`
    select e.media_id as id from (
      select candidate.media_id,candidate.home_id as show_id,m.release_date from show_episodes playing
      join show_episodes candidate on candidate.show_id=playing.show_id and not candidate.is_special
        and (candidate.season_number,candidate.episode_number)>(playing.season_number,playing.episode_number)
      join media m on m.id=candidate.media_id and not m.catalogue_excluded
      where playing.media_id=${item.id} and not playing.is_special and playing.season_number>0
        and not exists(select 1 from tracking_state t where t.user_id=${userId}
          and ((t.media_id in (candidate.show_id,candidate.home_id,candidate.season_id) and (t.dropped or t.paused))
            or (t.media_id=candidate.media_id and t.dropped)))
      order by playing.show_id<>playing.home_id,candidate.season_number,candidate.episode_number,candidate.media_id limit 1
    ) e where ${aired} ${upcoming}`);
  if(!next)return null;
  const [candidate]=await asPartOf(item.showId,item.showTitle,await mediaViewsForIds(userId,[next.id]));
  if(!candidate||candidate.kind!=='episode')return null;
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

/** How many of what came before and of what comes after stand in the queue. */
const QUEUE_BEFORE=20,QUEUE_AFTER=130;
/** Everything that comes one after the other round what plays: the list or the collection it plays from, or the episodes of its show. Nothing is left out for being seen, and nothing that has not aired yet is in it. */
export async function playbackQueue(userId:string,item:MediaView,sequence?:SequenceContext|null):Promise<MediaView[]> {
  if(sequence){
    const entries=(await sequenceEntries(userId,sequence)).filter(entry=>!entry.dropped||entry.entryId===sequence.entryId);
    const at=entries.findIndex(entry=>entry.entryId===sequence.entryId&&entry.mediaId===item.id);
    if(at<0)return [item];
    const near=entries.slice(Math.max(0,at-QUEUE_BEFORE),at+1+QUEUE_AFTER),views=new Map((await mediaViewsForIds(userId,near.map(entry=>entry.mediaId))).map(view=>[view.id,view]));
    return near.flatMap(entry=>{const view=views.get(entry.mediaId);return view?[applySequenceEntry(view,entry,sequence)]:[];});
  }
  if(item.kind!=='episode'||!item.showId||!item.seasonNumber)return [item];
  const config=await getFeatureConfig(userId),aired=episodeHasAiredForProgress(sql`e.media_id`,config.metadataSource,{releaseDate:sql`e.release_date`,showId:sql`e.show_id`});
  const rows=await getDb().execute<{id:string;before:boolean}>(sql`
    with others as (
      select distinct on (candidate.media_id) candidate.media_id,candidate.home_id as show_id,candidate.season_number,candidate.episode_number,m.release_date,
        playing.show_id<>playing.home_id as later,
        (candidate.season_number,candidate.episode_number)<(playing.season_number,playing.episode_number) as before
      from show_episodes playing join show_episodes candidate on candidate.show_id=playing.show_id and not candidate.is_special and candidate.season_number>0 and candidate.media_id<>playing.media_id
      join media m on m.id=candidate.media_id and not m.catalogue_excluded
      where playing.media_id=${item.id} and not playing.is_special
        -- After a season that is a show of its own comes the rest of the show it is a season of.
        and (playing.show_id=playing.home_id or candidate.season_number>playing.season_number)
        and not exists(select 1 from tracking_state t where t.user_id=${userId} and t.media_id=candidate.media_id and t.dropped)
      order by candidate.media_id,later
    ), near as (
      (select * from others where before order by season_number desc,episode_number desc,media_id desc limit ${QUEUE_BEFORE})
      union all (select * from others where not before order by later,season_number,episode_number,media_id limit ${QUEUE_AFTER})
    ) select e.media_id as id,e.before from near e where ${aired} order by e.before desc,e.later,e.season_number,e.episode_number,e.media_id`);
  const near=Array.from(rows),ids=[...near.filter(({before})=>before).map(({id})=>id),item.id,...near.filter(({before})=>!before).map(({id})=>id)];
  return asPartOf(item.showId,item.showTitle,await mediaViewsForIds(userId,ids));
}

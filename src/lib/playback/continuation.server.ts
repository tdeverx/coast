import {mediaViewsForIds} from '#lib/server/queries/media.js';
import {continuationIds} from '#lib/server/queries/continuations.js';
import type {MediaView} from '#lib/ui/types.js';
import {getFeatureConfig} from '#lib/server/features.js';
import {getDb} from '#lib/server/db/index.js';
import {sql} from 'drizzle-orm';
import {sourcePreference} from '#lib/catalogue/metadata/resolve.js';
import {snapshotRank} from '#lib/catalogue/metadata/release-date.server.js';
import {episodeAirtime} from './upcoming';

/** Match Progress, including its unavailable next episode and rewatch boundary. */
export async function playbackContinuation(userId:string,item:MediaView) {
  if(item.kind!=='episode'||!item.showId||!item.seasonNumber)return null;
  const config=await getFeatureConfig(userId);
  const plan=await continuationIds(userId,[item.id],false,false,true,config.metadataSource,item.id,config.features.planning);
  const ids=[...plan.resumeIds,...plan.nextIds,...plan.newSeasonIds].filter(id=>id!==item.id);
  if(!ids.length)return null;
  const candidate=(await mediaViewsForIds(userId,ids)).find(candidate=>candidate.kind==='episode'&&candidate.showId===item.showId)??null;
  if(candidate&&!candidate.available&&config.features.planning&&candidate.releaseDate&&candidate.releaseDate>=new Date().toISOString().slice(0,10)){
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

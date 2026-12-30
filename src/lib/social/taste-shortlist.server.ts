import {getSql} from '#lib/server/db/index.js';
import {assertJobLease} from '#lib/server/queue/execution.js';
import type {FeatureConfig} from '#lib/server/features.js';
import type {InterestWork} from '#lib/recommendations/interests.server.js';
import {tasteDimensions,type LifetimeTasteProfile,type TasteMedium,type TasteReference} from './taste-profile';
import {tasteReturnTieBreak} from './taste-rating-model';
import {rowMatcher} from './taste-personal-match.server';
import type {Publication} from './taste-personal-publish.server';
import {savedStatements} from './taste-said.server';
import {statedGenres, statementRatingMinimum} from './taste-said';

type WarmScore = {workId: string; score: number | null; confidence: number; returnTieBreak: number; trained: boolean};

/** Limit each read, not how many matching titles can receive a score. */
export async function warmTasteScores(userId:string,region:string,config:FeatureConfig,evidence:InterestWork[],
  profiles:Map<TasteMedium,{profile:LifetimeTasteProfile;reference:TasteReference}>, publication: Publication | null){
  const sql=getSql();
  const mature = [...profiles].filter(([,row]) => row.profile.ratings >= statementRatingMinimum).map(([medium]) => medium);
  const loved = mature.length ? statedGenres(await savedStatements(userId)) : [];
  const scoreable=[...profiles].filter(([medium,row])=>Object.keys(row.reference.dimensions).length>0||!!row.reference.selection
    || (loved.length > 0 && mature.includes(medium)));
  const candidateKinds=scoreable.map(([medium])=>medium==='music'?'album':medium);
  const probes=scoreable.flatMap(([medium,{profile}])=>tasteDimensions.flatMap(dimension=>{
   if(dimension==='ageRatings')return [];
   const selected=[];
   for(const [id,,value,samples] of profile.dimensions[dimension]??[]){
    if(value<=0)continue;
    if(dimension==='cast'&&samples<2)continue;
    selected.push({medium,features:{[dimension]:[{id}]}});
    if(selected.length===8)break;
   }
   return selected;
  }));
  const positive=evidence.filter(work=>work.weight>0),seedIds=positive.map(work=>work.id);
  const genreSeeds=positive.flatMap(work=>work.genres.map(genre=>({
   medium:work.category==='music'?'music':work.kind,genre,
  })));
  const candidates=candidateKinds.length?await sql<{id:string;medium:TasteMedium}[]>`with provider_ids as (
   select distinct unnest(s.items) as id from recommendation_sets s join provider_instances i on i.id=s.instance_id and i.enabled left join provider_connections c on c.id=s.connection_id and c.status='connected' and c.account_generation=s.account_generation
   where s.connection_id is null and s.seed_id=any(${sql.array(seedIds,'UUID')}::uuid[]) or c.user_id=${userId} and ${config.enableTrakt}
  ), feature_ids as (
   select distinct f.work_id as id from work_features f join works w on w.id=f.work_id
   where exists(select 1 from jsonb_to_recordset(${JSON.stringify(probes)}::text::jsonb) p(medium text,features jsonb)
    where f.features @> p.features and case when w.category='music' then 'music' else w.kind end=p.medium)
  ), genre_seeds as materialized (select distinct medium,genre from jsonb_to_recordset(${JSON.stringify(genreSeeds)}::text::jsonb) seed(medium text,genre text))
   select w.id,case when w.category='music' then 'music' else w.kind end as medium
   from works w left join media m on m.id=w.id left join games g on g.id=w.id left join music_works a on a.id=w.id left join reading_works b on b.id=w.id left join provider_ids p on p.id=w.id left join feature_ids fi on fi.id=w.id
   where w.kind=any(${sql.array(candidateKinds,'TEXT')}::text[])
   and coalesce(m.release_date,g.release_date,a.release_date,b.release_date,current_date)<=current_date
   and (p.id is not null or fi.id is not null or exists(select 1 from genre_seeds seed where seed.medium=case when w.category='music' then 'music' else w.kind end and seed.genre=any(coalesce(m.genres,g.genres,a.genres,b.subjects,'{}'::text[])))
    ${loved.length ? sql`or exists(select 1 from unnest(coalesce(m.genres,g.genres,a.genres,b.subjects,'{}'::text[])) word
      where lower(word)=any(${sql.array(loved,'TEXT')}::text[]))` : sql``})
   and not w.id=any(${sql.array(evidence.map(work=>work.id),'UUID')}::uuid[])
   and not exists(select 1 from tracking_state t where t.user_id=${userId} and t.media_id=w.id and (t.watched or t.dropped or t.collected or t.watchlist or t.favourite))
   ${config.homeOwnerId ? sql`and coast_home_shows(${userId}, (select coast_home_limits(${userId})), w.id)` : sql``}
   order by medium,w.id`:[];
  const match = rowMatcher(userId, config, region, publication);
  const scores: WarmScore[] = [];
  for (const [medium, titles] of Map.groupBy(candidates, t => t.medium)) {
    const weights = profiles.get(medium)!.reference.returnWeights;
    for (let offset = 0; offset < titles.length; offset += 300) {
      await assertJobLease(sql);
      const batch = titles.slice(offset, offset + 300);
      const { matches, features, trained } = await match(batch);
      for (const { id } of batch) {
        const item = matches.get(id);
        if (!item || item.pending) continue;
        scores.push({ workId: id, score: item.score, confidence: item.confidence, trained:trained.has(id),
          returnTieBreak: tasteReturnTieBreak(weights, features.get(id) ?? {}) });
      }
    }
  }
  return scores;
}

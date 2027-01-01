import {topicEvidence} from '#lib/catalogue/topics.server.js';
import { homeScreenLimit } from '#lib/server/auth/home-limits.server.js';
import {getSql} from '#lib/server/db/index.js';
import {assertJobLease} from '#lib/server/queue/execution.js';
import type {FeatureConfig} from '#lib/server/features.js';
import type {InterestWork} from '#lib/recommendations/interests.server.js';
import {tasteDimensions,type LifetimeTasteProfile,type TasteMedium,type TasteReference} from './taste-profile';
import {tasteReturnTieBreak} from './taste-rating-model';
import {rowMatcher} from './taste-personal-match.server';
import type {Publication} from './taste-personal-publish.server';
import {savedStatements} from './taste-said.server';
import {screenCredits} from '#lib/catalogue/screen-credits.server.js';
import {statedGenres, statedPeople, statementRatingMinimum} from './taste-said';
import type {SharedTopics} from './taste-transfer';
import {wordsFor} from '../topics';

type WarmScore = {workId: string; score: number | null; confidence: number; returnTieBreak: number; trained: boolean; from: string};
/** What has to be written for the saved scores to be right again. */
export type ScoreChanges = {write: WarmScore[]; remove: string[]};

/** On a provider-only refresh read just the borrowed terms. During the
 * original build only decode empty models, never the large training folds. */
async function borrowedTopics(userId: string, publication: Publication | null) {
  const active = new Set(publication?.members.map(m => m.medium));
  const rebuilt = (publication?.models ?? []).filter(m => m.fold === -1 && !active.has(m.medium))
    .map(m => ({medium:m.medium, shared:JSON.parse(m.model).shared as SharedTopics | undefined})).filter(m => m.shared);
  const saved = publication && !publication.kept.size ? []
    : await getSql()<{medium:TasteMedium; shared:SharedTopics}[]>`select medium, model->'shared' as shared
        from user_taste_match_models where user_id=${userId} and fold=-1 and model ? 'shared'`;
  const borrowed = [...rebuilt, ...saved.filter(m => !publication || publication.kept.has(m.medium))];
  const words = [...new Set(Object.keys(borrowed[0]?.shared ?? {}).flatMap(wordsFor))];
  return {media:borrowed.map(m => m.medium), words};
}

/** Limit each read, not how many matching titles can receive a score. Gives back only what differs from what is saved.
 * `current` says whether a saved row can still be read under the new publication. */
export async function warmTasteScores(userId:string,region:string,config:FeatureConfig,evidence:InterestWork[],
  profiles:Map<TasteMedium,{profile:LifetimeTasteProfile;reference:TasteReference}>, publication: Publication | null,
  current:(revision:string)=>boolean): Promise<ScoreChanges>{
  const sql=getSql();
  const mature = [...profiles].filter(([,row]) => row.profile.ratings >= statementRatingMinimum).map(([medium]) => medium);
  const statements = mature.length ? await savedStatements(userId) : [];
  const loved = statedGenres(statements);
  const people = statedPeople(statements);
  const borrowed = await borrowedTopics(userId, publication);
  const seeded = new Set(evidence.filter(work=>work.declared && work.weight>0).map(work=>work.category==='music'?'music':work.kind));
  const scoreable=[...profiles].filter(([medium,row])=>borrowed.media.includes(medium)||Object.keys(row.reference.dimensions).length>0||!!row.reference.selection||seeded.has(medium)
    || mature.includes(medium) && (loved.length > 0 || people.length > 0 && (medium === 'movie' || medium === 'show')));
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
  const topicMatches=(await Promise.all(candidateKinds.map(async kind=>{
   const category=kind==='movie'||kind==='show'?'screen':kind==='book'||kind==='comic'?'reading':kind==='album'?'music':'game';
   const names=positive.filter(work=>kind==='album'?work.category==='music':work.kind===kind).flatMap(work=>work.genres);
   const groups=await topicEvidence(category,[...names,...loved],kind);
   return groups.flatMap(group=>group.ids);
  }))).flat();
  const candidates=candidateKinds.length?await sql<{id:string;medium:TasteMedium}[]>`with provider_ids as (
   select distinct unnest(s.items) as id from recommendation_sets s join provider_instances i on i.id=s.instance_id and i.enabled left join provider_connections c on c.id=s.connection_id and c.status='connected' and c.account_generation=s.account_generation
   where s.connection_id is null and s.seed_id=any(${sql.array(seedIds,'UUID')}::uuid[]) or c.user_id=${userId} and ${config.enableTrakt}
  ), feature_ids as (
   select distinct f.work_id as id from work_features f join works w on w.id=f.work_id
   where exists(select 1 from jsonb_to_recordset(${JSON.stringify(probes)}::text::jsonb) p(medium text,features jsonb)
    where f.features @> p.features and case when w.category='music' then 'music' else w.kind end=p.medium)
  )
   select w.id,case when w.category='music' then 'music' else w.kind end as medium
   from works w left join media m on m.id=w.id left join games g on g.id=w.id left join music_works a on a.id=w.id left join reading_works b on b.id=w.id left join provider_ids p on p.id=w.id left join feature_ids fi on fi.id=w.id
   where w.kind=any(${sql.array(candidateKinds,'TEXT')}::text[])
   and coalesce(m.release_date,g.release_date,a.release_date,b.release_date,current_date)<=current_date
   and (p.id is not null or fi.id is not null or w.id in (select unnest(${sql.array(topicMatches,'UUID')}::uuid[]))
    ${borrowed.words.length ? sql`or (case when w.category='music' then 'music' else w.kind end=any(${sql.array(borrowed.media,'TEXT')}::text[])
      and (exists(select 1 from unnest(coalesce(m.genres,g.genres,a.genres,b.subjects,'{}'::text[])) word
        where lower(btrim(word))=any(${sql.array(borrowed.words,'TEXT')}::text[]))
      or exists(select 1 from work_features f where f.work_id=w.id and f.features ?| array['genres','tags','themes'])
      or w.kind='comic' and b.catalogue_facts ? 'comicVine'
      or w.kind='game' and exists(select 1 from game_variants v where v.game_id=w.id)
      or w.category='screen' and (exists(select 1 from metadata_overrides o where o.media_id=w.id and o.genres is not null)
        or exists(select 1 from metadata_snapshots s where s.media_id=w.id and cardinality(s.genres)>0))))` : sql``}
    ${people.length ? sql`or w.id in (select work_id from (${screenCredits({ids:people})}) people)` : sql``}
   )
   and not w.id=any(${sql.array(evidence.map(work=>work.id),'UUID')}::uuid[])
   and not exists(select 1 from tracking_state t where t.user_id=${userId} and t.media_id=w.id and (t.watched or t.dropped or t.collected or t.watchlist))
   ${config.homeOwnerId ? sql`and ${homeScreenLimit(userId, sql`w.id`)}` : sql``}
   order by medium,w.id`:[];
  const before = new Map((await sql<(WarmScore & {revision:string})[]>`select work_id as "workId",score,confidence,revision,
    (breakdown->>'returnTieBreak')::float8 as "returnTieBreak",breakdown->'trained'='true'::jsonb as trained,breakdown->>'from' as "from"
    from user_taste_scores where user_id=${userId}`).map(row => [row.workId,row]));
  let sameModel = false;
  const match = rowMatcher(userId, config, region, publication, (id, from) => {
    const row = before.get(id);
    return sameModel && !!row && row.from === from && current(row.revision);
  });
  const write: WarmScore[] = [];
  for (const [medium, titles] of Map.groupBy(candidates, t => t.medium)) {
    const weights = profiles.get(medium)!.reference.returnWeights;
    // A new model can score any title differently. What is saved only stands for the model it came from.
    sameModel = !publication || publication.kept.has(medium);
    for (let offset = 0; offset < titles.length; offset += 300) {
      await assertJobLease(sql);
      const batch = titles.slice(offset, offset + 300);
      const { matches, features, trained, from } = await match(batch);
      for (const { id } of batch) {
        const item = matches.get(id), old = before.get(id);
        if (item ? item.pending : !old) continue;
        const now = { workId: id, score: item ? item.score : old!.score, confidence: item ? item.confidence : old!.confidence,
          trained: item ? trained.has(id) : old!.trained, from: from.get(id)!,
          returnTieBreak: tasteReturnTieBreak(weights, features.get(id) ?? {}) };
        if (!old || !current(old.revision) || old.score !== now.score || old.confidence !== now.confidence
          || old.trained !== now.trained || old.returnTieBreak !== now.returnTieBreak || old.from !== now.from) write.push(now);
        before.delete(id);
      }
    }
  }
  return { write, remove: [...before.keys()] };
}

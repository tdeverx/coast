import {createHash} from 'node:crypto';
import {featureLabel} from '../topics';
import {visibleTasteEvidence} from './taste-history.server';
import {sql} from 'drizzle-orm';
import {getDb,getSql} from '#lib/server/db/index.js';
import {trackReadQuery} from '#lib/server/db/read-cancellation.js';
import {AppError} from '#lib/server/security/errors.js';
import {getFeatureConfig,requireFeature,type FeatureConfig} from '#lib/server/features.js';
import {visibleTitles} from '#lib/server/auth/home-limits.server.js';
import {maxTasteBatchSize} from './card-taste';
import {feedbackRevisionSql,personalMatchVersion,tasteRevisionSql,targetFeatures} from './taste-cache.server';
import {tasteRootJoin} from './taste-root.server';
import {workTasteFeatures} from './work-features.server';
import {familyKeys,familyFold,matchMetadata,readDonor,type MatchEvidence,type MatchMetadata} from './taste-personal-evidence.server';
import {scorePersonalTaste,type PersonalTasteProfile} from './taste-personal';
import type {TasteFeatures,TasteMedium} from './taste-profile';
import type {Publication} from './taste-personal-publish.server';
import {selectedLowerScore} from './taste-v2';
import {buildSelectedReference,scoreSelected,selectedWork} from './taste-selected-rules';
import type {SelectedRule} from './taste-selected';
import {withoutTitleAnswer,type TasteV2Result} from './taste-v2';
import {compactTraits,TraitNames} from './taste-compact';
import {BoundedStore} from './taste-store';
import type {Trait} from './taste-said';
import {measuredReasons,type MatchReason} from './taste-reasons';
import {withSaid} from './taste-said.server';
import {detailMatch,type DetailModel,type DetailReader} from './taste-details';
import {detailModel,titleFacts} from './taste-details.server';
import {favouritePattern} from './taste-patterns';
import {patternTraits} from './taste-feedback';

type Stored={stamp:string;reader?:DetailReader;updating?:boolean;model:PersonalTasteProfile;families:MatchEvidence['families'];reference:ReturnType<typeof buildSelectedReference>|null;
  residuals?:ReadonlyMap<string,number>;known:boolean;bytes:number};
type Key={medium:TasteMedium;fold:number};
type StoredRow=Key&{stamp:string;model:PersonalTasteProfile|null;evidence:MatchEvidence|null};
type Target={id:string;kind:string;root:string;medium:TasteMedium;fold:number|null;region:string;stamp:string|null};
export type PersonalItemMatch={root:string;withheld:boolean;pending:boolean;score:number|null;confidence:number;
  native:number|null;rule:SelectedRule|null;reason:string;signals:TasteV2Result['signals'];base?:number;
  /** What Coast learned by itself, before what they said counted. Only there when that changed it. */
  learned?:number|null;reasons?:MatchReason[]};

// A person's models are kept as numbers while that person looks at cards, and given back after
// that. The database keeps the whole publication: names of films behind a trait come from there.
// Each hit still verifies the owner's account, policy, model version and publication timestamp in SQL.
const cache=new BoundedStore<Stored>(128*1024*1024,10*60_000);
let names=new Map<TasteMedium,TraitNames>();
/** Trait names are shared between everyone, for as long as anything is held. */
function namesFor(medium:TasteMedium){
  if(!cache.size)names=new Map();
  let shared=names.get(medium);
  if(!shared)names.set(medium,shared=new TraitNames());
  return shared;
}
// A published model is megabytes of text and many times that as objects, so they are read one after another, for
// everyone together. Whoever waited looks again first: the one before may have read the same model.
let turn:Promise<unknown>=Promise.resolve();
function inTurn<T>(work:()=>Promise<T>):Promise<T>{
  const result=turn.then(work);
  turn=result.catch(()=>{});
  return result;
}
const cacheKey=(owner:string,k:Key)=>[owner,k.medium,k.fold].join('/');
const referenceKey=(k:Key)=>k.medium+'/'+k.fold;
const BYTES={signed:110,fitted:24,donor:1000,credit:128,name:130,vote:20_000};
function keep({model,evidence,stamp,fold,medium}:StoredRow,whole:boolean,localNames?:TraitNames,details?:DetailModel|null):Stored{
  const {affinities}=model!,compact=whole?undefined:compactTraits(affinities,localNames ?? namesFor(medium));
  // Measured per entry. The names are counted in as well, because they are only given back with the last model.
  const signed=Object.values(model!.signed?.dimensions??{}).reduce((sum,entries)=>sum+Object.keys(entries).length,0);
  const statementBytes = 2 * JSON.stringify([model!.statements, model!.patterns, model!.shared, model!.heldAnswers]).length;
  // Each retained identity also has a lookup key and an index entry.
  const peers=evidence!.donors.reduce((n,d)=>n+BYTES.donor+(d.people.length+d.credits.length)*BYTES.credit
    +(d.synopsis ? 384*8 : 0),0);
  const bytes=statementBytes+(compact?.bytes??0)+signed*BYTES.signed+Object.keys(model!.ordinal?.coefficients??{}).length*BYTES.fitted
    +peers+(evidence!.opinions?.length??0)*BYTES.vote+(fold===-1?affinities.length*BYTES.name:0);
  const reader=evidence!.opinions&&details?details.reader(evidence!.opinions):undefined;
  return {stamp,reader,known:affinities.length>0 || !!model!.statements || !!model!.patterns,bytes,
    model:compact?{...model!,affinities:[],traits:compact}:model!,families:evidence!.families,
    // Shares the full peer index across folds. Per-fold entries hold only independent predictions.
    reference:fold===-1?buildSelectedReference(evidence!.donors.map(readDonor)):null,
    residuals:evidence!.residuals?new Map(Object.entries(evidence!.residuals)):undefined};
}
/** `whole` reads the publication with its examples and keeps nothing of it. */
async function references(owner:string,keys:Key[],whole=false){
  const unique=new Map(keys.flatMap(k=>[{medium:k.medium,fold:-1},k]).map(k=>[referenceKey(k),k]));
  const result=new Map<string,Stored>();
  if(!unique.size)return result;
  const read=(wanted:Key[],full:boolean)=>getDb().execute<StoredRow & {updating:boolean}>(sql`
    select m.medium,m.fold,m.published_at::text as stamp,
      split_part(m.revision,':',2)<>${feedbackRevisionSql} as updating,
      case when ${full} then m.model end as model,case when ${full} then m.evidence end as evidence
    from jsonb_to_recordset(${JSON.stringify(wanted)}::text::jsonb) k(medium text,fold smallint)
    join user_taste_match_models m using(medium,fold) join users u on u.id=m.user_id
    where u.id=${owner}::uuid and not u.disabled and coast_feature_enabled(u.id,'personalisation')
    and coast_category_enabled(u.id,case when m.medium in ('movie','show') then 'screen' else m.medium end)
    and split_part(m.revision,':',1)=split_part(${tasteRevisionSql},':',1)
    and right(m.revision,length(${personalMatchVersion}::text)+1)=':'||${personalMatchVersion}::text
    order by m.fold`);
  for(const {medium,fold,stamp,updating} of Array.from(await read([...unique.values()],false))){
    const k={medium,fold},key=cacheKey(owner,k);
    const held = () => {
      const entry = whole ? undefined : cache.get(key);
      return entry?.stamp === stamp ? entry : undefined;
    };
    const entry=held()??await inTurn(async()=>{
      const waited=held();
      if(waited)return waited;
      const [row]=Array.from(await read([k],true),found=>found as StoredRow);
      if(!row?.model||!row.evidence)return;
      const fresh=keep(row,whole,undefined,row.evidence.opinions?await detailModel():null);
      if(!whole)cache.set(key,fresh);
      return fresh;
    });
    // An edit can arrive while the same publication is in memory.
    // Freshness belongs to this read, never to the cached object.
    if(entry)result.set(referenceKey(k),updating ? {...entry,updating} : entry);
  }
  return result;
}

/** Returns the owner's full model. Sharing needs a separate visibility-filtered projection. */
export async function personalModel(userId:string,medium:TasteMedium){
  const config = await getFeatureConfig(userId);
  if (config.homeOwnerId && !(await visibleTasteEvidence(userId))) return null;
  const entry = (await references(userId,[{medium,fold:-1}],true)).get(referenceKey({medium,fold:-1}));
  return entry?.updating ? null : entry?.model??null;
}

/** How well titles fit someone: what Coast learned, and on top of that what they said themselves, with why. */
export async function selectedItemMatches(userId:string,workIds:readonly string[],inspect=false,verified?:FeatureConfig){
  if (!workIds.length) return new Map<string,PersonalItemMatch>();
  if (workIds.length > maxTasteBatchSize) throw new AppError(400,`Choose up to ${maxTasteBatchSize} titles.`);
  const config = verified ?? await requireFeature(userId,'personalisation');
  if (!config.features.personalisation) return new Map<string,PersonalItemMatch>();
  const targets = await publishedTargets(userId, config.homeOwnerId ? await visibleTitles(userId, [...workIds]) : workIds);
  const permitted = !config.homeOwnerId || await visibleTasteEvidence(userId);
  const traces = new Map(targets.map(t => [t.id,new Map<Trait,number>()]));
  const { matches, trained } = await matchTargets(userId, targets, config, permitted, keys => references(userId, keys, inspect), traces);
  const told = await withSaid(userId, targets.map(({id, root, medium}) => {
    const {score, pending} = matches.get(id)!;
    return {id, root, medium, score, trace:traces.get(id), trained:trained.has(id) || (pending ? undefined : false)};
  }));
  const media = new Map(targets.map(({id,medium}) => [id,medium]));
  for (const [id,match] of matches) {
    const {score,reasons,prior,pattern,ratings,exception} = told.get(id) ?? {score:match.score,reasons:[]};
    if(score!==match.score)Object.assign(match,{learned:prior ?? match.score,score,
      ...(match.score===null&&{reason:prior === undefined ? 'From what you said' : 'Signed personal preferences'})});
    if (permitted && match.score !== null) {
      // The last fit may still contain a declaration the viewer has just
      // reversed. Never attribute those points to today's answer.
      const pulls = match.pending && trained.has(id) ? new Map<Trait,number>() : traces.get(id)!;
      match.reasons = measuredReasons(match,reasons,pulls,pattern,{medium:media.get(id),ratings,exception});
    }
    if (!inspect || !permitted) {
      match.signals = [];
      delete match.base;
    } else {
      match.signals = match.signals.map(signal => ({...signal, name:featureLabel(signal)}));
    }
  }
  return matches;
}

async function publishedTargets(userId: string, workIds: readonly string[]) {
  const db=getSql(),ids=[...new Set(workIds.map(i=>i.toLowerCase()))];
  return trackReadQuery(()=>db<Target[]>`
    select w.id,w.kind,root.id as root,case when w.category='music' then 'music' else root.kind end as medium,
      member.fold,coalesce(u.settings->>'region','GB') as region,publication.published_at::text as stamp
    from works w ${tasteRootJoin(db)} join users u on u.id=${userId}::uuid and not u.disabled
    left join user_taste_match_members member on member.user_id=u.id and member.root=root.id
    left join user_taste_match_models publication on publication.user_id=u.id and publication.fold=-1
      and publication.medium=case when w.category='music' then 'music' else root.kind end
    where w.id=any(${db.array(ids,'UUID')}::uuid[]) and w.kind in ('movie','show','episode','season','album','track','artist','game','book','comic')
    and coast_category_enabled(u.id,w.category)`);
}

type ReadModels = (keys: Key[]) => Promise<Map<string, Stored>>;
type Facts = {features: Map<string, TasteFeatures>; metadata: Map<string, MatchMetadata>};

async function targetFacts(userId: string, targets: readonly Target[], config: FeatureConfig): Promise<Facts> {
  const [features, metadata] = await Promise.all([
    workTasteFeatures([...new Set(targets.flatMap(t=>[t.id,t.root]))],config.metadataSource,undefined,targets[0].region,userId,true),
    matchMetadata([...new Set(targets.filter(t=>t.medium==='show'||t.medium==='movie').map(t=>t.root))])
  ]);
  return { features, metadata };
}

/** Both readers use the same features, independent family predictions and selected rules.
 * During a refresh the new publication is still private to the job until it commits. */
async function matchTargets(userId: string, targets: Target[], config: FeatureConfig, inspect: boolean, read: ReadModels, traces?:Map<string,Map<Trait,number>>, facts?: Facts) {
  const result = new Map<string, PersonalItemMatch>();
  const trained = new Set<string>();
  const primary = await read(targets.map(t => ({ medium: t.medium, fold: t.fold ?? -1 })));
  const active=targets.filter(t=>{
    const full=primary.get(referenceKey({medium:t.medium,fold:-1}));
    const entry=t.fold===null?full:primary.get(referenceKey({medium:t.medium,fold:t.fold}));
    const pending=!entry||entry.stamp!==full?.stamp||full?.stamp!==t.stamp;
    if(!pending&&(entry.model.works&&entry.known||entry.model.shared))return true;
    result.set(t.id,{root:t.root,withheld:t.fold!==null,pending:pending || !!entry?.updating,score:null,confidence:0,native:null,rule:null,signals:[],
      reason:pending?'Taste profile is being prepared':'Insufficient shared evidence'});
    return false;
  });
  if (!active.length) return { matches: result, trained, features: new Map<string, TasteFeatures>() };
  const { features, metadata } = facts ?? await targetFacts(userId, active, config);
  function keys(target:Target){
    const full=primary.get(referenceKey({medium:target.medium,fold:-1}));
    const aliases=full?.families??{};
    const linked=new Set(familyKeys(target.root,metadata.get(target.root)?.collections??[],features.get(target.root)??{})
      .flatMap(key=>Object.hasOwn(aliases,key)?[aliases[key]]:[]));
    const [family]=linked;
    return {full,family:family??target.root,ambiguous:linked.size>1,
      evidenceFold:target.fold??(family===undefined?-1:familyFold(family))};
  }
  const contexts=active.map(t=>({target:t,...keys(t)}));
  const missing=contexts.flatMap(({target:t,evidenceFold})=>{
    const key={medium:t.medium,fold:evidenceFold};
    return ['movie','show'].includes(t.medium)&&!primary.has(referenceKey(key))?[key]:[];
  });
  const related = await read(missing);
  const details = active.some(t => t.medium === 'movie' || t.medium === 'show') ? await detailModel() : null;
  for(const {target:t,full,family,ambiguous,evidenceFold} of contexts){
    const withheld=t.fold!==null;
    const entry=withheld?primary.get(referenceKey({medium:t.medium,fold:t.fold!})):full;
    const match:PersonalItemMatch={root:t.root,withheld,pending:!entry||entry.stamp!==full?.stamp,
      score:null,native:null,rule:null,confidence:0,signals:[],reason:'Taste profile is being prepared'};
    result.set(t.id,match);
    if(!entry||match.pending)continue;
    match.pending=!!entry.updating;
    const item=targetFeatures({...t,precise:t.id!==t.root},features);
    if (entry.model.statements) trained.add(t.id);
    const independent = withoutTitleAnswer(entry.model, t.root);
    if (independent !== entry.model) match.withheld = true;
    const { baseline, ...own } = scorePersonalTaste(independent,item,{details:inspect,trace:traces?.get(t.id)});
    Object.assign(match,{...own,native:baseline ?? own.score,rule:'personal'});
    if (baseline !== undefined && baseline !== own.score) {
      // Preserve the existing breakdown's separate "What you said" line.
      match.learned = baseline;
      if (baseline !== null && match.base !== undefined) match.base -= own.score! - baseline;
    }
    if(own.score===null||baseline===null||(t.medium!=='movie'&&t.medium!=='show'))continue;
    const reference = baseline ?? own.score;
    const key=referenceKey({medium:t.medium,fold:evidenceFold});
    const evidence=primary.get(key)??related.get(key);
    if(!ambiguous&&full?.reference&&evidence&&evidence.stamp===entry.stamp){
      const work=selectedWork(t.root,family,t.medium,item,metadata.get(t.root)??{});
      const overrides=evidence.residuals?{exact:evidence.residuals,public:evidence.residuals}:undefined;
      // Estimate the correction on the same scale as the donors. Neither its
      // eligibility nor its size can change just because a viewer added a like.
      const outcome=scoreSelected(full.reference,{...work,cast:item.cast},reference,()=>selectedLowerScore(independent,item),overrides);
      match.score = Math.max(0, Math.min(100, own.score + (outcome.score - reference)));
      if (baseline !== undefined && baseline !== own.score) match.learned = outcome.score;
      match.rule = outcome.rule;
    }
    if(!full?.reader||!details)continue;
    // A title they watched or rated is judged as if they had not said anything about it or its family yet. One they
    // only answered about loses just that answer, like in the personal fit.
    const except=match.withheld?[t.root,...(withheld?[family]:[])]:[];
    const title=details.title(details.details(titleFacts(item,metadata.get(t.root)))),stars=full.reader.stars(title,except);
    if(stars===null)continue;
    const opinions=full.reader.opinionsWithout(except);
    // By the labels themselves, and by what the tags mean.
    const floor=Math.max(favouritePattern(independent.patterns,patternTraits(t.medium,item,true))?.score??0,full.reader.proven(title,except));
    const learned=detailMatch(stars,opinions,match.learned??match.score!,0,floor);
    match.score=detailMatch(stars,opinions,match.score!,own.score-reference,floor);
    if(match.learned!==undefined)match.learned=learned;
    if(learned!==reference)match.rule='details';
  }
  return { matches: result, trained, features };
}

/** What a saved score was worked out from, next to the model: everything known about the title, as one short number. */
const factsOf = (id: string, { features, metadata }: Facts) =>
  createHash('md5').update(JSON.stringify([features.get(id) ?? null, metadata.get(id) ?? null])).digest('base64url').slice(0, 12);

/** Provider-only refreshes read the published models. New models are decoded on demand,
 * one medium at a time, without populating the request cache before the revision check.
 * `same` says whether a title still has the score it was given for these facts, by this very model. */
export function rowMatcher(userId: string, config: FeatureConfig, region: string, publication: Publication | null,
  same: (id: string, facts: string) => boolean = () => false) {
  type Candidate = { id: string; medium: TasteMedium };
  async function score(targets: Target[], read: ReadModels) {
    const facts = targets.length ? await targetFacts(userId, targets, config) : { features: new Map<string, TasteFeatures>(), metadata: new Map<string, MatchMetadata>() };
    const from = new Map(targets.map(({ id }) => [id, factsOf(id, facts)]));
    const changed = targets.filter(({ id }) => !same(id, from.get(id)!));
    const { matches, trained } = await matchTargets(userId, changed, config, false, read, undefined, facts);
    return { matches, trained, from, features: facts.features };
  }
  if (!publication) return async (batch: Candidate[]) =>
    score(await publishedTargets(userId, batch.map(t => t.id)), keys => references(userId, keys));
  const members = new Map(publication.members.map(m => [m.id, m.fold]));
  const saved = new Map(publication.models.map(m => [referenceKey(m), m]));
  const loaded = new Map<string, Stored>();
  let medium: TasteMedium;
  let localNames: TraitNames;
  const read: ReadModels = async keys => {
    // Every other model is only good next to the one from everything, so that comes along.
    for (const key of keys.length ? [{medium, fold: -1}, ...keys] : keys) {
      const id = referenceKey(key);
      if (loaded.has(id)) continue;
      const row = saved.get(id) ?? await keptModel(userId, key);
      loaded.set(id, keep({ ...row, model: JSON.parse(row.model), stamp: 'building' }, false, localNames, row.evidence.opinions ? await detailModel() : null));
    }
    return loaded;
  };
  return async (batch: Candidate[]) => {
    if (medium !== batch[0].medium) {
      loaded.clear();
      localNames = new TraitNames();
      medium = batch[0].medium;
    }
    return score(batch.map(({ id, medium }) => ({
      id, medium, root: id, kind: medium === 'music' ? 'album' : medium, region,
      fold: members.get(id) ?? null, stamp: 'building',
    })), read);
  };
}

/** A model that is as good for the new history as for the one it was made from. */
async function keptModel(userId: string, {medium, fold}: Key) {
  const [row] = await getSql()<{medium: TasteMedium; fold: number; model: string; evidence: MatchEvidence}[]>`
    select medium,fold,model::text as model,evidence from user_taste_match_models where user_id=${userId} and medium=${medium} and fold=${fold}`;
  return row;
}

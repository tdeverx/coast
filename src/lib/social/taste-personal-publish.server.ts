import {createHash} from 'node:crypto';
import {sql} from 'drizzle-orm';
import type {Database} from '#lib/server/db/index.js';
import {getSql} from '#lib/server/db/index.js';
import {categoryEnabled} from '#lib/experimental.js';
import type {FeatureConfig} from '#lib/server/features.js';
import {assertJobLease} from '#lib/server/queue/execution.js';
import {visibleTitles} from '#lib/server/auth/home-limits.server.js';
import {visitTasteObservations} from './taste-history.server';
import {tasteMedia,type TasteMedium} from './taste-profile';
import {tasteOpportunityIds} from './taste-selection.server';
import {workTasteFeatures} from './work-features.server';
import {personalMatchVersion,shortlistScoreFormat} from './taste-cache.server';
import {titleVotes, type PrivateTitleVote} from './taste-root.server';
import {savedStatements} from './taste-said.server';
import {sharedTopics} from './taste-transfer';
import type {Said, Statement} from './taste-said';
import {scorePersonalTaste,preparePersonalCatalogue,type PersonalTasteObservation} from './taste-personal';
import {fitWithTitleAnswers,type TasteV2Catalogue} from './taste-v2';
import {comparisonDonors,selectedWork,type SelectedDonor,type SelectedWork} from './taste-selected-rules';
import {ALONE,lentVotes,type DetailVote} from './taste-details';
import {detailModel,detailTasteOn,detailVotes,opinionsIn} from './taste-details.server';
import {buildFamilyAliases,familyFold,familyKeys,matchMetadata,packDonor,type FamilyAliases,type MatchEvidence,type MatchMetadata} from './taste-personal-evidence.server';

type Tx=Parameters<Parameters<Database['transaction']>[0]>[0];
type Member={id:string;medium:TasteMedium;fold:number};
/** `model` is JSON. A large account has twelve models; as objects they take several times the memory. */
type StoredModel={medium:TasteMedium;fold:number;model:string;evidence:MatchEvidence};
/** `kept` are the media whose saved models were worked out from just the same: they have members here, but no models. */
export type Publication={members:Member[];models:StoredModel[];kept:ReadonlySet<TasteMedium>};

async function catalogueCounts(userId:string, media:TasteMedium[],config:FeatureConfig,region:string,
  history:Map<TasteMedium,PersonalTasteObservation[]>){
  // The viewer can only use frequencies for people in their history. Do not
  // keep a catalogue-wide dictionary of millions of unrelated performers.
  const actors = new Set<string>();
  for (const rows of history.values()) for (const row of rows) {
    for (const actor of row.features.cast ?? []) actors.add(actor.id);
    for (const credit of row.credits ?? []) {
      for (const actor of credit.features.cast ?? []) actors.add(actor.id);
    }
  }
  const counts=new Map(media.map(m=>[m,preparePersonalCatalogue(m,[])]));
  if(!media.length)return counts;
  const titles=await tasteOpportunityIds(userId,media,config.libraryOnly);
  for(let start=0;start<titles.length;start+=300){
    await assertJobLease(getSql());
    const batch=titles.slice(start,start+300);
    const features=await workTasteFeatures(batch.map(r=>r.id),config.metadataSource,undefined,region,undefined,true);
    for(const [medium,rows] of Map.groupBy(batch,r=>r.medium)){
      const total=counts.get(medium)!;
      const part=preparePersonalCatalogue(medium,rows.map(r=>features.get(r.id)??{}),actors);
      total.size+=part.size;
      for (const [k,v] of Object.entries(part.counts)) {
        total.counts[k] = (total.counts[k] ?? 0) + v;
      }
      for(const k of Object.keys(part.known) as (keyof typeof part.known)[])total.known[k]=(total.known[k]??0)+(part.known[k]??0);
    }
  }
  return counts;
}

const onlyAnswer = ({work,answer,credits}:PersonalTasteObservation) =>
  !!answer && work.rating === null && !work.explicit && !work.implicit && !work.consumed && !credits?.length;

type Families={aliases:FamilyAliases;members:Member[]};
function findFamilies(medium:TasteMedium,observations:PersonalTasteObservation[],metadata:Map<string,MatchMetadata>):Families{
  const history=observations.filter(row=>!onlyAnswer(row));
  const aliases=buildFamilyAliases(history.map(({work,features})=>({id:work.id,
    keys:familyKeys(work.id,metadata.get(work.id)?.collections??[],features)})));
  for (const row of history) row.family = aliases[row.work.id];
  return {aliases,members:history.map(({work})=>({id:work.id,medium,fold:familyFold(aliases[work.id]??work.id)}))};
}

/** One number for everything about someone that a model is worked out from. The catalogue and the passing of time count
 * as well, but hardly move in a week, and every model is worked out again after that. */
function sourceOf(observations:PersonalTasteObservation[],metadata:Map<string,MatchMetadata>){
  // The database gives the titles in any order.
  const rows=observations.map(row=>createHash('md5').update(JSON.stringify([row,metadata.get(row.work.id)??null])).digest('hex')).sort();
  return createHash('md5').update(rows.join()).digest('hex');
}

/** A target family and a donor family must both be hidden from the model that estimates donor errors. */
async function prepareMedium(medium:TasteMedium,observations:PersonalTasteObservation[],metadata:Map<string,MatchMetadata>,
  {aliases,members}:Families,catalogue:TasteV2Catalogue,asOf:number, statements: readonly Statement[], lent: readonly DetailVote[]):Promise<StoredModel[]>{
  const answers = observations.filter(onlyAnswer);
  const history = answers.length ? observations.filter(row => !onlyAnswer(row)) : observations;
  const foldById=new Map(members.map(m=>[m.id,m.fold]));
  const folds=[...new Set(members.map(m=>m.fold))].sort();
  const direct:{work:SelectedWork;stars:number;features:PersonalTasteObservation['features'];fold:number}[]=[];
  if(medium==='movie'||medium==='show')for(const {work,features} of history){
    const meta=metadata.get(work.id);
    if(meta?.stars==null)continue;
    direct.push({work:selectedWork(work.id,aliases[work.id],medium,features,meta),stars:meta.stars,features,fold:foldById.get(work.id)!});
  }
  const independent=new Map<number,Map<string,number|null>>();
  for(const fold of [-1,...folds])independent.set(fold,new Map());
  async function fit(excluded:number[]){
    // Yield between CPU fits, including on Bun's in-process web/queue deployment.
    await new Promise<void>(resolve=>setImmediate(resolve));
    await assertJobLease(getSql());
    const rows = excluded.length ? history.filter(r => !excluded.includes(foldById.get(r.work.id)!)) : history;
    // Two-fold fits are only used to estimate declaration-independent peer errors.
    const votes = excluded.length > 1 ? [] : answers.filter(row =>
      !excluded.length || !familyKeys(row.work.id,metadata.get(row.work.id)?.collections ?? [],row.features)
        .some(key => aliases[key] && excluded.includes(familyFold(aliases[key]))));
    return fitWithTitleAnswers(medium, rows, votes, {catalogue, asOf, statements:excluded.length < 2 ? statements : undefined}, !excluded.length);
  }
  const saved:{fold:number;model:string}[]=[];
  saved.push({fold:-1,model:JSON.stringify((await fit([])).model)});
  for(const fold of folds){
    const {base,model}=await fit([fold]);
    saved.push({fold,model:JSON.stringify(model)});
    for(const item of direct)if(item.fold===fold){
      // Keep the peer correction independent of declarations. A like must never
      // turn into a larger donor error that lowers another title by the same team.
      const score=scorePersonalTaste(base,item.features,{details:false,baseline:true}).score;
      independent.get(-1)!.set(item.work.id,score);
      // One held-out fold covers both families when unrelated titles land in the same fold.
      independent.get(fold)!.set(item.work.id,score);
    }
  }
  if(direct.length)for(const [position,left] of folds.entries()){
    for(const right of folds.slice(position+1)){
      const targets=direct.filter(r=>r.fold===left||r.fold===right);
      if(!targets.length)continue;
      const {base:both}=await fit([left,right]);
      for(const r of targets)independent.get(r.fold===left?right:left)!.set(r.work.id,
        scorePersonalTaste(both,r.features,{details:false,baseline:true}).score);
    }
  }
  const donors:SelectedDonor[]=direct.map(item=>{
    const score=independent.get(-1)!.get(item.work.id)??null;
    return {...item.work,stars:item.stars,native:score,publicNative:score};
  });
  const said=medium==='movie'||medium==='show'?await detailVotes(observations,metadata,aliases):undefined;
  const opinions=said&&[...said,...lent];
  return saved.map(({fold,model})=>{
    const scores=independent.get(fold)!;
    const evidence:MatchEvidence=fold===-1?{families:aliases,donors:comparisonDonors(donors).map(packDonor),...(opinions?.length&&{opinions})}:
      {families:{},donors:[],residuals:Object.fromEntries([...scores].filter((entry):entry is [string,number]=>entry[1]!==null))};
    return {medium,fold,model,evidence};
  });
}

/** The private label belongs to the same canonical work as a rating.
 * Never put a refusal in shared history or in the set of rated correction peers. */
async function addTitleVotes(userId: string, config: FeatureConfig, region: string, history: Map<TasteMedium, PersonalTasteObservation[]>, roots:PrivateTitleVote[]) {
  const sql = getSql();
  const vote = (how:Said|null) => how === null ? {refused:true} : {answer:how};
  if (!roots.length) return;
  const known = new Map([...history.values()].flat().map(row => [row.work.id, row]));
  const missing = roots.filter(({id, medium, how}) => {
    if (!history.has(medium)) return false;
    const existing = known.get(id);
    if (existing && existing.work.rating === null) Object.assign(existing, vote(how));
    return !existing;
  });
  for (let start = 0; start < missing.length; start += 300) {
    await assertJobLease(sql);
    const batch = missing.slice(start, start + 300);
    const features = await workTasteFeatures(batch.map(row => row.id), config.metadataSource, undefined, region, userId, true);
    for (const {id, kind, medium, how} of batch) {
      history.get(medium)!.push({...vote(how), features:features.get(id) ?? {},
        work:{id, kind, medium, rating:null, implicit:0, explicit:0, consumed:false, chosen:false, repeated:false}});
    }
  }
}

export async function buildPersonalMatches(userId:string,config:FeatureConfig,region:string,votes?:PrivateTitleVote[],reuse=false):Promise<Publication>{
  const media=tasteMedia.filter(m=>categoryEnabled(config,m.category));
  const history=new Map<TasteMedium,PersonalTasteObservation[]>(media.map(m=>[m.value,[]]));
  await visitTasteObservations(userId,[...new Set(media.map(m=>m.category))],config.metadataSource,region,
    ({work,features,credits})=>{history.get(work.medium)?.push({work,features,credits});},true,true);
  const statements = await savedStatements(userId);
  if (config.homeOwnerId) {
    // Preserve the historical numeric match. A hidden credit cannot teach
    // a preference for a person or supply an example for an explanation.
    const rows = [...history.values()].flat();
    const allowed = new Set(await visibleTitles(userId, rows.map(row => row.work.id)));
    for (const row of rows) if (!allowed.has(row.work.id)) {
      row.statementEligible = false;
      row.features = {genres:row.features.genres};
      row.credits = [];
    }
  }
  await addTitleVotes(userId, config, region, history, votes ?? await titleVotes(userId));
  const nonempty=media.filter(m=>history.get(m.value)!.length).map(m=>m.value);
  const tracked = nonempty.filter(m => history.get(m)!.some(row => !onlyAnswer(row)));
  const sharing = tracked.length >= 2 && tracked.length < media.length;
  const facts=new Map<TasteMedium,Map<string,MatchMetadata>>(),families=new Map<TasteMedium,Families>(),sources=new Map<TasteMedium,string>();
  for(const {value:medium} of media){
    const observations=history.get(medium)!;
    const metadata=new Map<string,MatchMetadata>();
    for(let start=0;start<observations.length;start+=300){
      const batch=await matchMetadata(observations.slice(start,start+300).filter(r => r.statementEligible !== false).map(r=>r.work.id),userId);
      for(const [i,m] of batch)metadata.set(i,m);
    }
    sources.set(medium,sourceOf(observations,metadata));
    families.set(medium,findFamilies(medium,observations,metadata));
    facts.set(medium,metadata);
  }
  const common=JSON.stringify([shortlistScoreFormat,detailTasteOn,config,region,statements]);
  // A few opinions about shows are helped by those about movies, and the other way around. With enough of its own, a
  // medium has nothing to do with the other one, and is not worked out again for it.
  const lenders=new Map<TasteMedium,TasteMedium>();
  for(const [medium,other] of [['movie','show'],['show','movie']] as const){
    const own=opinionsIn(history.get(medium)??[]);
    if(detailTasteOn&&own>0&&own<ALONE&&history.get(other)?.length)lenders.set(medium,other);
  }
  const alone=new Map(sources);
  for(const {value:medium} of media){
    // What someone likes elsewhere stands in for a medium they have no history in.
    const borrowed=sharing&&!tracked.includes(medium)?tracked.map(m=>alone.get(m)):[],lender=lenders.get(medium);
    if(lender)borrowed.push(alone.get(lender));
    sources.set(medium,createHash('md5').update([common,sources.get(medium),...borrowed].join()).digest('hex'));
  }
  const saved=reuse?await getSql()<{medium:TasteMedium}[]>`
    select m.medium from jsonb_to_recordset(${JSON.stringify([...sources].map(([medium,source])=>({medium,source})))}::text::jsonb) now(medium text,source text)
    join user_taste_match_models m on m.user_id=${userId} and m.fold=-1 and m.medium=now.medium and m.evidence->>'source'=now.source
    where m.published_at>now()-interval '7 days' and split_part(m.revision,':',-1)=${personalMatchVersion}`:[];
  const kept=new Set(saved.map(row=>row.medium)),due=media.map(m=>m.value).filter(medium=>!kept.has(medium));
  const lent=new Map<TasteMedium,DetailVote[]>(),known=lenders.size?await detailModel():null;
  for(const [medium,other] of lenders)if(known&&!kept.has(medium)){
    const votes=async(m:TasteMedium)=>await detailVotes(history.get(m)!,facts.get(m)!,families.get(m)!.aliases)??[];
    lent.set(medium,lentVotes(known,await votes(medium),await votes(other)));
  }
  const shared = sharing && due.some(medium=>!tracked.includes(medium)) ? sharedTopics() : undefined;
  const counts=await catalogueCounts(userId,nonempty.filter(medium=>!kept.has(medium)),config,region,
    new Map([...history].filter(([medium])=>!kept.has(medium))));
  const result={members:[] as Member[],models:[] as StoredModel[],kept};
  const asOf=Date.now();
  for(const {value:medium} of media){
    const observations=history.get(medium)!,family=families.get(medium)!;
    result.members.push(...family.members);
    if(!kept.has(medium)){
      const models=await prepareMedium(medium,observations,facts.get(medium)!,family,counts.get(medium)??preparePersonalCatalogue(medium,[]),asOf,statements,lent.get(medium)??[]);
      for(const model of models)if(model.fold===-1)model.evidence.source=sources.get(medium);
      result.models.push(...models);
    }
    shared?.absorb(medium, observations);
    history.delete(medium);
    facts.delete(medium);
  }
  const hints = shared?.result();
  if (hints) for (const row of result.models) {
    // Never fill a withheld fold with evidence from outside its training set.
    if (row.fold === -1 && !tracked.includes(row.medium)) {
      row.model = JSON.stringify({...JSON.parse(row.model), shared:hints});
    }
  }
  return result;
}

export async function savePersonalMatches(tx:Tx,userId:string,revision:string,publication:Publication){
  const kept=JSON.stringify([...publication.kept]),members=publication.members.filter(member=>!publication.kept.has(member.medium));
  await tx.execute(sql`delete from user_taste_match_members where user_id=${userId}::uuid and not ${kept}::text::jsonb ? medium`);
  await tx.execute(sql`delete from user_taste_match_models where user_id=${userId}::uuid and not ${kept}::text::jsonb ? medium`);
  // The same model is just as good for the newer history. Its date stays, so it is still worked out again within a week.
  if(publication.kept.size)await tx.execute(sql`update user_taste_match_models set revision=${revision} where user_id=${userId}::uuid and revision<>${revision}`);
  // Serialize one model at a time; a large account can have many materialised folds.
  for(const {medium,fold,model,evidence} of publication.models)
    await tx.execute(sql`insert into user_taste_match_models(user_id,medium,fold,revision,model,evidence)
      values(${userId}::uuid,${medium},${fold},${revision},${model}::text::jsonb,${JSON.stringify(evidence)}::text::jsonb)`);
  for(let start=0;start<members.length;start+=500){
    const rows=members.slice(start,start+500);
    await tx.execute(sql`insert into user_taste_match_members(user_id,medium,root,fold)
      select ${userId}::uuid,member.medium,member.id,member.fold from jsonb_to_recordset(${JSON.stringify(rows)}::text::jsonb)
      as member(id uuid,medium text,fold smallint)`);
  }
}

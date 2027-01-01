import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {DetailModel,type DetailVote,type TitleFacts} from './taste-details';
import {familyKeys,type MatchMetadata} from './taste-personal-evidence.server';
import type {PersonalTasteObservation} from './taste-personal';
import {isOwnTag} from './own-tags';
import type {TasteFeature,TasteFeatures} from './taste-profile';

/** `COAST_TASTE=personal` goes back to matches from the personal fit alone. */
export const detailTasteOn=process.env.COAST_TASTE!=='personal';
const file=()=>process.env.COAST_TASTE_MODEL??join(process.cwd(),'assets/taste-details.bin');
let model:Promise<DetailModel|null>|undefined;
/** Read once, when the first match is asked for. Without it every match stays what the personal fit says. */
export function detailModel(){
  if(!detailTasteOn)return Promise.resolve(null);
  return model??=readFile(file()).then(bytes=>new DetailModel(bytes)).catch(error=>{
    console.error('[taste] The taste model could not be read. Matches use the personal fit only.',error);
    return null;
  });
}

const names=(list?:TasteFeature[])=>(list??[]).map(item=>item.name);
const ids=(list?:TasteFeature[])=>(list??[]).map(item=>item.id);
export function titleFacts(features:TasteFeatures,meta?:Pick<MatchMetadata,'year'|'audience'>):TitleFacts{
  const audience=meta?.audience;
  return {genres:names(features.genres),tags:[...names(features.tags),...names(features.themes)],own:names(features.tags?.filter(isOwnTag)),year:meta?.year??null,
    audience:audience&&audience.votes>0&&audience.scale>0?{score:audience.score,scale:audience.scale,votes:audience.votes}:null,
    directors:ids(features.directors),writers:ids(features.writers),cast:ids(features.cast),studios:[...ids(features.studios),...ids(features.networks)],
    series:ids(features.franchises),composers:ids(features.composers)};
}

const answerStars={2:5,1:4,[-1]:2,[-2]:1} as const;
type Opinion=Pick<PersonalTasteObservation,'work'|'answer'|'refused'|'statementEligible'>;
function opinionOf({work,answer,refused,statementEligible}:Opinion){
  // What a managed profile may no longer see stays out.
  if(statementEligible===false)return;
  if(work.rating!==null)return {stars:work.rating,trust:1};
  if(answer)return {stars:answerStars[answer],trust:.5};
  if(refused)return {stars:2,trust:.2};
}
/** How many opinions someone has, each as far as it is trusted. */
export const opinionsIn=(observations:readonly Opinion[])=>observations.reduce((sum,row)=>sum+(opinionOf(row)?.trust??0),0);
/** Stars count in full. An answer about a title and a refusal weigh what they weigh in the personal fit. */
export async function detailVotes(observations:readonly PersonalTasteObservation[],metadata:ReadonlyMap<string,MatchMetadata>,
  families:Readonly<Record<string,string>>):Promise<DetailVote[]|undefined>{
  const known=await detailModel();
  if(!known)return;
  return observations.flatMap(row=>{
    const {work,features}=row,opinion=opinionOf(row);
    if(!opinion)return [];
    // The families are those of what someone watched or rated. An answer alone joins the one it belongs to.
    const family=families[work.id]??familyKeys(work.id,metadata.get(work.id)?.collections??[],features).map(key=>families[key]).find(Boolean);
    return [{root:work.id,family:family??work.id,...opinion,title:known.details(titleFacts(features,metadata.get(work.id)))}];
  });
}

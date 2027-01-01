import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {CrowdModel,type CrowdMovie,type CrowdVote} from './taste-crowd';
import {familyKeys,type MatchMetadata} from './taste-personal-evidence.server';
import type {PersonalTasteObservation} from './taste-personal';
import type {TasteFeatures} from './taste-profile';

/** `COAST_TASTE=personal` goes back to matches from someone's own history alone. */
export const crowdTasteOn=process.env.COAST_TASTE!=='personal';
const file=()=>process.env.COAST_TASTE_MODEL??join(process.cwd(),'assets/taste-movies.bin');
let model:Promise<CrowdModel|null>|undefined;
/** Read once, when the first match is asked for. Without it every match stays what it was from someone's own history. */
export function crowdModel(){
  if(!crowdTasteOn)return Promise.resolve(null);
  return model??=readFile(file()).then(bytes=>new CrowdModel(bytes)).catch(error=>{
    console.error('[taste] The movie model could not be read. Matches use personal history only.',error);
    return null;
  });
}

export function crowdMovie(features:TasteFeatures,meta?:Pick<MatchMetadata,'tmdb'|'year'|'audience'>):CrowdMovie{
  const audience=meta?.audience;
  return {tmdb:meta?.tmdb??null,genres:(features.genres??[]).map(genre=>genre.name),year:meta?.year??null,
    audience:audience&&audience.votes>0&&audience.scale>0?{score:audience.score,scale:audience.scale,votes:audience.votes}:null};
}

const answerStars={2:5,1:4,[-1]:2,[-2]:1} as const;
/** Stars count in full. An answer about a title and a refusal weigh what they weigh in the personal fit. */
export async function crowdVotes(observations:readonly PersonalTasteObservation[],metadata:ReadonlyMap<string,MatchMetadata>,
  families:Readonly<Record<string,string>>):Promise<CrowdVote[]|undefined>{
  const known=await crowdModel();
  if(!known)return;
  return observations.flatMap(({work,features,answer,refused,statementEligible})=>{
    // What a managed profile may no longer see stays out.
    if(statementEligible===false)return [];
    const [stars,trust]=work.rating!==null?[work.rating,1]:answer?[answerStars[answer],.5]:refused?[2,.2]:[];
    if(stars===undefined||trust===undefined)return [];
    const movie=crowdMovie(features,metadata.get(work.id));
    // The families are those of what someone watched or rated. An answer alone joins the one it belongs to.
    const family=families[work.id]??familyKeys(work.id,metadata.get(work.id)?.collections??[],features).map(key=>families[key]).find(Boolean);
    return [{root:work.id,family:family??work.id,stars,trust,
      movie:known.knows(movie)?{tmdb:movie.tmdb,genres:[],year:null,audience:null}:movie}];
  });
}

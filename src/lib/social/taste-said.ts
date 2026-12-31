// Shared statement vocabulary, explanations, suggestion controls and cold-start scoring.
import {isPerson, majorRole, type PersonTrait} from './taste-people';
import {canonicalTrait,pageTopics,subtopicOf,topicOf,wordsFor,type TopicInput} from '../topics';
import {favouritePattern,fitPatterns} from './taste-patterns';

/** Hate, dislike, like, love. Nothing said is not there at all. */
export type Said=-2|-1|1|2;
export type TraitOf='genre'|'tag'|'studio'|'by';
export type Trait=`${TraitOf}:${string}` | PersonTrait;
export type TasteWork = {id: string; traits: readonly Trait[]; unsure?: readonly Trait[]; roles?: ReadonlyMap<Trait, number>};
export type Statement={trait:Trait;name:string;how:Said;/** Asked, and still true. */sure:boolean};
export const statementRatingMinimum = 12;
/** Input order is newest first. One opinion per concept, even when different
 * catalogues used different spellings. Keep the saved rows editable as given. */
export function statementSources(statements:readonly Statement[]) {
 const resolved=new Map<Trait,Statement>();
 for(const one of statements){
  const trait=canonicalTrait(one.trait);
  if(!resolved.has(trait))resolved.set(trait,one);
 }
 return resolved;
}
export function distinctStatements(statements:readonly Statement[]) {
 return Array.from(statementSources(statements),([trait,one])=>trait===one.trait?one:{...one,trait});
}
export const statedPeople = (statements: readonly Statement[]) => statements
  .filter(({trait, how}) => how > 0 && isPerson(trait)).map(({trait}) => trait.slice(7));
export const statedGenres = (statements: readonly Statement[]) => distinctStatements(statements)
  .filter(({trait, how}) => how > 0 && ofOf(trait) === 'genre')
  .flatMap(({trait}) => wordsFor(trait));
export type Rated={id:string;title:string;stars:number;traits:readonly Trait[];family?:string;medium?:string};
/** What someone gave everything that has one thing in common. `usual`: what they give on average. */
export type Ratings={many:number;stars:number;usual:number;/** The one they gave most, and the one they gave least, by name. */best:{title:string;stars:number};worst:{title:string;stars:number}};
export type Exception={from:Trait;because:Trait;/** 0 to 1. */strength:number;stars?:number;many:number;said?:Said};
export type Doubt={trait:Trait;how:Said;many:number;stars:number};
export type SaidMatch={score:number|null;/** Never suggested by itself. */hidden:boolean;/** Something they do not like counts in it. */against:boolean;said:{trait:Trait;how:Said;left:number}[];exception?:Exception};
/** One thing that speaks for or against a title. */
export type Reason={trait:Trait;name:string;good:boolean;short:string;line:string;how?:Said;/** The title of theirs that says so, where they did not say it themselves. */like?:string};

/** The narrower it is, the more it says. A theme is inside a genre, and whoever made it is narrower than both. */
const WIDTH:Record<TraitOf,number>={genre:0,tag:1,studio:2,by:3};
export const narrower = (child: Trait, parent: Trait) => subtopicOf(child, parent)
 || (WIDTH[ofOf(child)] > WIDTH[ofOf(parent)] && !subtopicOf(parent, child));
/** by hand: where each answer pulls a match, and how hard. */
const PULL:Record<Said,{to:number;hard:number}>={[-2]:{to:2,hard:.9},[-1]:{to:20,hard:.65},1:{to:80,hard:.45},2:{to:96,hard:.65}};
/** by hand: from this many titles on it can be an exception. One can be chance. */
const ENOUGH=2;
/** by hand: against what someone said, from this many makers on, it is no exception any more: then they may have changed their mind. */
const SPREAD=3;
/** by hand: below this an exception is too weak to say anything, and so is what titles have in common. */
const WEAK=.3;

export const ofOf=(trait:Trait)=>isPerson(trait) ? 'by' : trait.slice(0,trait.indexOf(':')) as TraitOf;

export const isTrait=(value:string):value is Trait=>isPerson(value) || /^(genre|tag|studio|by):\S.*$/.test(value)&&value.length<=200&&value===value.toLowerCase();
/** In the middle of a sentence: who made something keeps its capitals. */
export const wordOf=(trait:Trait,name:string)=>{const of=ofOf(trait);return of==='studio'||of==='by'||topicOf.get(trait)?.proper?name:name.charAt(0).toLowerCase()+name.slice(1);};
export const saidWords:Record<Said,string>={[-2]:'hate',[-1]:'dislike',1:'like',2:'love'};

/** What a title is about, in the words people pick from. A genre of its own that no topic has stays one. */
export function traitsOf(work:TopicInput & {studios?:readonly string[];by?:readonly string[]},names?:Map<Trait,string>,unsure?:Trait[]):Trait[]{
 const all=new Set<Trait>();
 const add=(trait:Trait,name:string)=>{all.add(trait);if(names&&!names.has(trait))names.set(trait,topicOf.get(trait)?.name??name);};
 for(const topic of pageTopics(work)){
  if(topic.unsure)unsure?.push(topic.trait);
  else if(topic.name.length<=100)add(topic.trait,topic.name);
 }
 for(const [of,list] of [['studio',work.studios],['by',work.by]] as const)for(const raw of list??[]){const name=raw.trim();if(name&&name.length<=120)add(`${of}:${name.toLowerCase()}`,name);}
 return [...all];
}

/** Stars as a direction: 3 says nothing, 5 is 1, 1 is -1. */
const leans=(stars:number)=>Math.max(-1,Math.min(1,(stars-3)/2));
const against=(how:Said,stars:number)=>Math.sign(leans(stars))===-Math.sign(how);
const starsOf=(many:number)=>many.toFixed(1).replace('.0','');
const given=(stars:number)=>`${starsOf(stars)} ${stars===1?'star':'stars'}`;

// Preserve the old single-statement pull, including the evidence from
// contrary ratings. Express it as a share of a full pull in that direction.
// An exception can release a preference, never turn it into the opposite one.
function remaining(start:number,how:Said,share:number,exception:Exception){
 if(exception.said)return share*(1-exception.strength);
 const {to,hard}=PULL[how],full=(to-start)*hard;
 if(full*how<=0)return 0;
 const next=start+full*share*(1-exception.strength);
 const target=50+50*leans(exception.stars!);
 const change=next-start+(target-next)*exception.strength/2;
 return Math.max(0,Math.min(share,change/full));
}

export function tasteOf(statements:readonly Statement[],rated:readonly Rated[],nameOf:(trait:Trait)=>string){
 statements=distinctStatements(statements);
 const said=new Map(statements.map(one=>[one.trait,one])),byTrait=new Map<Trait,Rated[]>();
 for (const one of rated) for (const trait of one.traits) {
   const examples = byTrait.get(trait);
   if (examples) examples.push(one);
   else byTrait.set(trait, [one]);
 }
 const word=(trait:Trait)=>wordOf(trait,nameOf(trait));

 /** What they rated against what they said, over many makers. */
 const doubts=statements.flatMap(({trait,how,sure}):Doubt[]=>{
  const inside=byTrait.get(trait)??[],off=inside.filter(({stars})=>against(how,stars));
  if(sure||off.length<=inside.length/2)return [];
  const makers=new Set(off.map(({id,traits})=>traits.find(one=>ofOf(one)==='studio')??traits.find(one=>ofOf(one)==='by')??id));
  return makers.size>=SPREAD?[{trait,how,many:off.length,stars:off.reduce((sum,{stars})=>sum+stars,0)/off.length}]:[];
 });
 const doubted=new Map(doubts.map(one=>[one.trait,1/(1+one.many/4)]));

 // What they rated of both a wide thing and each narrower thing in it, added up once for all titles.
 const patterns=fitPatterns(rated);
 type Totals={sum:number;many:number};
 const both=new Map<Trait,Map<Trait,{sum:number;votes:Map<string,Totals>}>>();
 const inside=(from:Trait)=>{
  let sums=both.get(from);
  if(!sums){
   both.set(from,sums=new Map());
   for(const {id,family=id,stars,traits} of byTrait.get(from)??[])for(const trait of traits)if(narrower(trait,from)||patterns?.[from]?.[trait]){
    const one=sums.get(trait)??{sum:0,votes:new Map<string,Totals>()};
    const vote=one.votes.get(family)??{many:0,sum:0};
    vote.many++;vote.sum+=stars;one.votes.set(family,vote);sums.set(trait,one);
   }
   for(const one of sums.values())for(const vote of one.votes.values())one.sum+=vote.sum/vote.many;
  }
  return sums;
 };
 const own=new Map(rated.map(one=>[one.id,one]));
 const pendingPattern = (work:TasteWork) => own.has(work.id) ? undefined
  : favouritePattern(patterns, work.roles ? work.traits.filter(t => majorRole(work.roles, t)) : work.traits);
 const pendingRating = (work:TasteWork) => pendingPattern(work)?.score;
 const patternName = (work:TasteWork) => {
  const pair = pendingPattern(work);
  return pair && [pair.topic,pair.other].map(t => nameOf(t as Trait)).join(' + ');
 };
 /** The strongest narrower thing that goes against what they said about something wide. `self`: a title is no reason for itself. */
 function exceptionTo({trait:from,how}:Statement,traits:readonly Trait[],self?:Rated,visit?:(one:Exception)=>void, roles?: TasteWork['roles']):Exception|undefined{
  const mine=self?.traits.includes(from)?self:undefined;
  let best:Exception|undefined;
  const better=(one:Exception)=>{
   visit?.(one);
   if(!best||one.strength>best.strength||(one.strength===best.strength&&(one.many>best.many||(one.many===best.many&&WIDTH[ofOf(one.because)]<WIDTH[ofOf(best.because)]))))best=one;
  };
  for(const because of traits){
   if (!majorRole(roles, because)) continue;
   if(!narrower(because,from)&&!patterns?.[from]?.[because])continue;
   const told=said.get(because);
   if(told&&Math.sign(told.how)===Math.sign(how))continue;
   // Only what they rated of both counts: a director's other work says nothing about this kind.
   const found=inside(from).get(because),out=mine&&found?.votes.get(mine.family??mine.id);
   const many=(found?.votes.size??0)-(out?1:0);
   const stars=many>=ENOUGH?(found!.sum-(out?out.sum/out.many:0))/many:3;
   const strength=Math.max(0,-Math.sign(how)*leans(stars))*many/(many+.5);
   // Keep both limits. Saying what the ratings already show cannot
   // replace the stronger of them with a weaker exception.
   if(strength>WEAK) {
    const rated={from,because,strength,stars,many};
    if(told)visit?.(rated);
    else better(rated);
   }
   if(told)better({from,because,strength:Math.max(strength,Math.abs(told.how)===2?1:.8),many:0,said:told.how});
  }
  return best;
 }

 /** `base`: what Coast learned by itself. `leave`: what the page is about already, so it says nothing about the title. */
 function matchOf(work:TasteWork,base:number|null,leave?:ReadonlySet<Trait>, trained=false, trace?:Map<Trait, number>):SaidMatch{
  if (!trained && base === null) base = pendingRating(work) ?? null;
  let exception:Exception|undefined;
  const start = base ?? 50;
  const pulls:{trait:Trait;how:Said;left:number}[]=[];
  const counts=statements.filter(({trait}) => !leave?.has(trait) && (isPerson(trait) && work.roles
    ? work.roles.has(trait) : work.traits.includes(trait))).map(one=>{
   const share = (doubted.get(one.trait) ?? 1) * (work.roles?.get(one.trait) ?? 1);
   let left = share;
   const but=exceptionTo(one,work.traits,own.get(work.id),ex=>{
    left=Math.min(left,remaining(start,one.how,share,ex));
   }, work.roles);
   if(left>0)pulls.push({trait:one.trait,how:one.how,left});
   if(but&&(!exception||but.strength>exception.strength))exception=but;
   return {trait:one.trait,how:one.how,left:(1-(but?.strength??0))*share};
  }).sort((a,b)=>PULL[b.how].hard*b.left-PULL[a.how].hard*a.left);
  if(!counts.length)return {score:base,hidden:false,against:false,said:[]};
  const controls = {hidden:counts.some(({how,left})=>how===-2&&left>.5),against:counts.some(({how,left})=>how<0&&left>WEAK),said:counts,exception};
  // An unresolved half can only reinforce an independent answer in the
  // same direction. It cannot supply the initial score or decide visibility.
  const supported = (value:number|null) => {
   if(value===null || !work.unsure?.length)return value;
   let result=value;
   for(const trait of work.unsure){
    const how=said.get(trait)?.how;
    if(!how || leave?.has(trait) || !counts.some(c=>c.how*how>0 && c.left>WEAK))continue;
    const {to,hard}=PULL[how];
    if((to-result)*how<=0)continue;
    const change=(to-result)*hard/10;
    trace?.set(trait,change);
    result+=change;
   }
   return Math.round(result);
  };
  if (trained) return {score:supported(base), ...controls};
  // A partial statement only takes up a place for its remaining share.
  // Without exceptions or doubt this is the ordinary strongest-first pass.
  pulls.sort((a,b)=>PULL[b.how].hard-PULL[a.how].hard);
  let score = start, previous = 0;
  const levels = [...new Set(pulls.map(one => one.left))].sort((a, b) => a - b);
  for (const level of levels) {
    if (!level) continue;
    const active = pulls.filter(one => one.left >= level);
    let value = start;
    for (let i = active.length - 1; i >= 0; i--) {
      const {trait,how} = active[i]!;
      const {to, hard} = PULL[how];
      if ((to - value) * how > 0) {
        const delta = (to - value) * hard / 2 ** i;
        value += delta;
        if (trace) trace.set(trait,(trace.get(trait) ?? 0) + delta * (level - previous));
      }
    }
    score += (value - start) * (level - previous);
    previous = level;
  }
  return {score:supported(Math.round(score)), ...controls};
 }
 /** Whether Coast may suggest it: nothing they hate, and nothing that what they dislike brings under the middle. */
 const suggests=({score,hidden,against}:SaidMatch)=>!hidden&&!(against&&(score??50)<50);

 /** What there is an exception to, once each: the one that rests on most. */
 function exceptions(){
  const best=new Map<Trait,Exception>();
  for(const one of statements){
   if(doubted.has(one.trait))continue;
   for(const because of inside(one.trait).keys()){
    const but=exceptionTo(one,[because]),had=best.get(one.trait);
    // What they said outright is clearer than what their ratings say.
    if(but&&(!had||(but.said&&!had.said)||(!had.said&&but.many>had.many)))best.set(one.trait,but);
   }
  }
  return [...best.values()];
 }

 /** For and against one title, the strongest first. */
 function reasonsOf(work:TasteWork,match:SaidMatch, onlySaid=false):Reason[]{
  const all:Reason[]=[],{exception}=match;
  if(exception){
   const {because,from,many,stars,said:told}=exception,name=nameOf(because),good=(told??leans(stars!))>0;
   all.push({trait:because,name,good,how:told,short:told?`You ${saidWords[told]} ${word(because)}`:`You rate ${word(because)} ${good?'high':'low'}`,line:told?`An exception to ${word(from)}`:`${many} rated ${starsOf(stars!)}, an exception to ${word(from)}`});
  }
  for(const {trait,how,left} of match.said)if(trait!==exception?.because)all.push({trait,name:nameOf(trait),good:how>0,how,short:`You ${saidWords[how]} ${word(trait)}`,line:left<WEAK&&exception&&how>0!==all[0]!.good?'Hardly counts here, because of the exception':left<1?'Counts for less here':'You said so yourself'});
  if (onlySaid) return all;
  const learned=work.traits.flatMap(trait=>{
   if(said.has(trait)||trait===exception?.because)return [];
   const like=(byTrait.get(trait)??[]).filter(({id})=>id!==work.id);
   if(!like.length)return [];
   const lean=leans(like.reduce((sum,{stars})=>sum+stars,0)/like.length)*like.length/(like.length+1);
   if(Math.abs(lean)<WEAK)return [];
   // What is in nearly everything they rated tells little, and who made it tells most.
   const rare=1-.6*like.length/rated.length,as=like.filter(({stars})=>against(lean>0?-1:1,stars)).sort((a,b)=>Math.abs(b.stars-3)-Math.abs(a.stars-3)||a.title.localeCompare(b.title)).slice(0,3).sort((a,b)=>a.title.length-b.title.length)[0];
   return as?[{trait,lean,as,weight:Math.abs(lean)*rare*(1+WIDTH[ofOf(trait)]/6)*(work.roles?.get(trait)??1)}]:[];
  }).sort((a,b)=>b.weight-a.weight);
  for(const {trait,lean,as} of learned)all.push({trait,name:nameOf(trait),good:lean>0,short:`${nameOf(trait)}, like ${as.title}`,line:`You gave it ${given(as.stars)}`,like:as.title});
  return all;
 }
 const usual=new Map<string|undefined,number>();
 const usually=(medium?:string)=>{
  let mean=usual.get(medium);
  if(mean===undefined){
   const all=rated.filter(one=>!medium||one.medium===medium);
   usual.set(medium,mean=all.reduce((sum,{stars})=>sum+stars,0)/Math.max(1,all.length));
  }
  return mean;
 };
 /** What they gave whatever has this, of one medium or of all. `but`: a title is no reason for itself. */
 function ratingsOf(trait:Trait,medium?:string,but?:string):Ratings|undefined{
  const all=(byTrait.get(trait)??[]).filter(one=>one.id!==but&&(!medium||one.medium===medium));
  if(!all.length)return;
  const order=[...all].sort((a,b)=>b.stars-a.stars||a.title.length-b.title.length||a.title.localeCompare(b.title));
  const low=order.at(-1)!.stars,name=({title,stars}:Rated)=>({title,stars});
  return {many:all.length,stars:all.reduce((sum,{stars})=>sum+stars,0)/all.length,usual:usually(medium),best:name(order[0]!),worst:name(order.find(({stars})=>stars===low)!)};
 }
 return {matchOf,pendingRating,patternName,suggests,reasonsOf,exceptions,doubts,ratingsOf};
}
export type Taste=ReturnType<typeof tasteOf>;

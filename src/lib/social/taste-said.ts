// Shared statement vocabulary, explanations, suggestion controls and cold-start scoring.
import {topicOf,topicsFor} from './taste-topics';

/** Hate, dislike, like, love. Nothing said is not there at all. */
export type Said=-2|-1|1|2;
export type TraitOf='genre'|'tag'|'studio'|'by';
export type Trait=`${TraitOf}:${string}`;
export type Statement={trait:Trait;name:string;how:Said;/** Asked, and still true. */sure:boolean};
export const statementRatingMinimum = 12;
export const statedGenres = (statements: readonly Statement[]) => statements
  .filter(({trait, how}) => how > 0 && ofOf(trait) === 'genre')
  .flatMap(({trait}) => topicOf.get(trait)?.words ?? [trait.slice('genre:'.length)]);
export type Rated={id:string;title:string;stars:number;traits:readonly Trait[]};
export type Exception={from:Trait;because:Trait;/** 0 to 1. */strength:number;stars?:number;many:number;said?:Said};
export type Doubt={trait:Trait;how:Said;many:number;stars:number};
export type SaidMatch={score:number|null;/** Never suggested by itself. */hidden:boolean;/** Something they do not like counts in it. */against:boolean;said:{trait:Trait;how:Said;left:number}[];exception?:Exception};
/** One thing that speaks for or against a title. */
export type Reason={trait:Trait;name:string;good:boolean;short:string;line:string;how?:Said;/** The title of theirs that says so, where they did not say it themselves. */like?:string};

/** The narrower it is, the more it says. A theme is inside a genre, and whoever made it is narrower than both. */
const WIDTH:Record<TraitOf,number>={genre:0,tag:1,studio:2,by:3};
export const narrower = (child: Trait, parent: Trait) => WIDTH[ofOf(child)] > WIDTH[ofOf(parent)];
/** by hand: where each answer pulls a match, and how hard. */
const PULL:Record<Said,{to:number;hard:number}>={[-2]:{to:2,hard:.9},[-1]:{to:20,hard:.65},1:{to:80,hard:.45},2:{to:96,hard:.65}};
/** by hand: from this many titles on it can be an exception. One can be chance. */
const ENOUGH=2;
/** by hand: against what someone said, from this many makers on, it is no exception any more: then they may have changed their mind. */
const SPREAD=3;
/** by hand: below this an exception is too weak to say anything, and so is what titles have in common. */
const WEAK=.3;

export const ofOf=(trait:Trait)=>trait.slice(0,trait.indexOf(':')) as TraitOf;
export const isTrait=(value:string):value is Trait=>/^(genre|tag|studio|by):\S.*$/.test(value)&&value.length<=200&&value===value.toLowerCase();
const upper=(text:string)=>text.charAt(0).toUpperCase()+text.slice(1);
/** In the middle of a sentence: who made something keeps its capitals. */
export const wordOf=(trait:Trait,name:string)=>{const of=ofOf(trait);return of==='studio'||of==='by'||topicOf.get(trait)?.proper?name:name.charAt(0).toLowerCase()+name.slice(1);};
export const saidWords:Record<Said,string>={[-2]:'hate',[-1]:'dislike',1:'like',2:'love'};

/** What a title is about, in the words people pick from. A genre of its own that no topic has stays one. */
export function traitsOf(work:{genres?:readonly string[];tags?:readonly string[];studios?:readonly string[];by?:readonly string[]},names?:Map<Trait,string>):Trait[]{
 const all=new Set<Trait>();
 const add=(trait:Trait,name:string)=>{all.add(trait);if(names&&!names.has(trait))names.set(trait,topicOf.get(trait)?.name??name);};
 for(const word of work.genres??[]){
  const found=topicsFor(word),name=word.trim();
  if(found.length)for(const topic of found)add(topic.trait,topic.name);
  else if(name&&name.length<=60)add(`genre:${name.toLowerCase()}`,upper(name));
 }
 for(const word of work.tags??[])for(const topic of topicsFor(word))add(topic.trait,topic.name);
 for(const [of,list] of [['studio',work.studios],['by',work.by]] as const)for(const raw of list??[]){const name=raw.trim();if(name&&name.length<=120)add(`${of}:${name.toLowerCase()}`,name);}
 return [...all];
}

/** Stars as a direction: 3 says nothing, 5 is 1, 1 is -1. */
const leans=(stars:number)=>Math.max(-1,Math.min(1,(stars-3)/2));
const against=(how:Said,stars:number)=>Math.sign(leans(stars))===-Math.sign(how);
const starsOf=(many:number)=>many.toFixed(1).replace('.0','');
const given=(stars:number)=>`${starsOf(stars)} ${stars===1?'star':'stars'}`;

export function tasteOf(statements:readonly Statement[],rated:readonly Rated[],nameOf:(trait:Trait)=>string){
 const said=new Map(statements.map(one=>[one.trait,one])),byTrait=new Map<Trait,Rated[]>();
 for(const one of rated)for(const trait of one.traits)byTrait.set(trait,[...(byTrait.get(trait)??[]),one]);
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
 const both=new Map<Trait,Map<Trait,{many:number;sum:number}>>();
 const inside=(from:Trait)=>{
  let sums=both.get(from);
  if(!sums){
   both.set(from,sums=new Map());
   for(const {stars,traits} of byTrait.get(from)??[])for(const trait of traits)if(narrower(trait,from)){
    const one=sums.get(trait)??{many:0,sum:0};
    one.many+=1;one.sum+=stars;sums.set(trait,one);
   }
  }
  return sums;
 };
 const own=new Map(rated.map(one=>[one.id,one]));
 /** The strongest narrower thing that goes against what they said about something wide. `self`: a title is no reason for itself. */
 function exceptionTo({trait:from,how}:Statement,traits:readonly Trait[],self?:Rated):Exception|undefined{
  const mine=self?.traits.includes(from)?self:undefined;
  let best:Exception|undefined;
  const better=(one:Exception)=>{if(!best||one.strength>best.strength||(one.strength===best.strength&&(one.many>best.many||(one.many===best.many&&WIDTH[ofOf(one.because)]<WIDTH[ofOf(best.because)]))))best=one;};
  for(const because of traits){
   if(!narrower(because,from))continue;
   const told=said.get(because);
   if(told){if(Math.sign(told.how)!==Math.sign(how))better({from,because,strength:Math.abs(told.how)===2?1:.8,many:0,said:told.how});continue;}
   // Only what they rated of both counts: a director's other work says nothing about this kind.
   const found=inside(from).get(because),out=mine?.traits.includes(because)?mine.stars:undefined;
   const many=(found?.many??0)-(out===undefined?0:1);
   if(many<ENOUGH)continue;
   const stars=(found!.sum-(out??0))/many,strength=Math.max(0,-Math.sign(how)*leans(stars))*many/(many+.5);
   if(strength>WEAK)better({from,because,strength,stars,many});
  }
  return best;
 }

 /** `base`: what Coast learned by itself. `leave`: what the page is about already, so it says nothing about the title. */
 function matchOf(work:{id:string;traits:readonly Trait[]},base:number|null,leave?:ReadonlySet<Trait>, trained=false):SaidMatch{
  let exception:Exception|undefined;
  const counts=statements.filter(({trait})=>work.traits.includes(trait)&&!leave?.has(trait)).map(one=>{
   const but=exceptionTo(one,work.traits,own.get(work.id));
   if(but&&(!exception||but.strength>exception.strength))exception=but;
   return {trait:one.trait,how:one.how,left:(1-(but?.strength??0))*(doubted.get(one.trait)??1)};
  }).sort((a,b)=>PULL[b.how].hard*b.left-PULL[a.how].hard*a.left);
  if(!counts.length)return {score:base,hidden:false,against:false,said:[]};
  const controls = {hidden:counts.some(({how,left})=>how===-2&&left>.5),against:counts.some(({how,left})=>how<0&&left>WEAK),said:counts,exception};
  if (trained) return {score:base, ...controls};
  let score = base ?? 50;
  // The strongest counts whole and every next one half of the one before, so ten small likes are not one love.
  for (let i = counts.length - 1; i >= 0; i--) {
    const { trait, how, left } = counts[i]!;
    const { to, hard } = PULL[how];
    let next = score + (to - score) * hard * left / 2 ** i;
    // With no learned match yet, a rated exception can supply the first prediction.
    if (exception?.from === trait && exception.stars !== undefined) {
      next += (50 + 50 * leans(exception.stars) - next) * exception.strength / 2;
      if (base === null) {
        score = next;
        continue;
      }
    }
    score = how > 0 ? Math.max(score, next) : Math.min(score, next);
  }
  return {score:Math.round(score), ...controls};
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
 function reasonsOf(work:{id:string;traits:readonly Trait[]},match:SaidMatch):Reason[]{
  const all:Reason[]=[],{exception}=match;
  if(exception){
   const {because,from,many,stars,said:told}=exception,name=nameOf(because),good=(told??leans(stars!))>0;
   all.push({trait:because,name,good,how:told,short:told?`You ${saidWords[told]} ${word(because)}`:`You rate ${word(because)} ${good?'high':'low'}`,line:told?`An exception to ${word(from)}`:`${many} rated ${starsOf(stars!)}, an exception to ${word(from)}`});
  }
  for(const {trait,how,left} of match.said)if(trait!==exception?.because)all.push({trait,name:nameOf(trait),good:how>0,how,short:`You ${saidWords[how]} ${word(trait)}`,line:left<WEAK&&exception&&how>0!==all[0]!.good?'Hardly counts here, because of the exception':left<1?'Counts for less here':'You said so yourself'});
  const learned=work.traits.flatMap(trait=>{
   if(said.has(trait)||trait===exception?.because)return [];
   const like=(byTrait.get(trait)??[]).filter(({id})=>id!==work.id);
   if(!like.length)return [];
   const lean=leans(like.reduce((sum,{stars})=>sum+stars,0)/like.length)*like.length/(like.length+1);
   if(Math.abs(lean)<WEAK)return [];
   // What is in nearly everything they rated tells little, and who made it tells most.
   const rare=1-.6*like.length/rated.length,as=like.filter(({stars})=>against(lean>0?-1:1,stars)).sort((a,b)=>Math.abs(b.stars-3)-Math.abs(a.stars-3)||a.title.localeCompare(b.title)).slice(0,3).sort((a,b)=>a.title.length-b.title.length)[0];
   return as?[{trait,lean,as,weight:Math.abs(lean)*rare*(1+WIDTH[ofOf(trait)]/6)}]:[];
  }).sort((a,b)=>b.weight-a.weight);
  for(const {trait,lean,as} of learned)all.push({trait,name:nameOf(trait),good:lean>0,short:`${nameOf(trait)}, like ${as.title}`,line:`You gave it ${given(as.stars)}`,like:as.title});
  return all;
 }
 return {matchOf,suggests,reasonsOf,exceptions,doubts};
}
export type Taste=ReturnType<typeof tasteOf>;

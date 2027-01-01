import {readFileSync} from 'node:fs';
import {expect,test} from 'bun:test';
import {CrowdModel,crowdMatch,starsToMatch,type CrowdMovie,type CrowdVote} from '../src/lib/social/taste-crowd';
import {crowdVotes} from '../src/lib/social/taste-crowd.server';
import {measuredReasons} from '../src/lib/social/taste-reasons';
import {buildFamilyAliases,familyKeys,type MatchMetadata} from '../src/lib/social/taste-personal-evidence.server';
import type {PersonalTasteObservation} from '../src/lib/social/taste-personal';

const model=new CrowdModel(readFileSync('assets/taste-movies.bin'));
const known=(tmdb:number):CrowdMovie=>({tmdb,genres:[],year:null,audience:null});
const vote=(tmdb:number,stars:number,trust=1,family=String(tmdb)):CrowdVote=>({root:String(tmdb),family,stars,trust,movie:known(tmdb)});
// Alien, Aliens, The Thing, The Shining, Halloween against The Notebook, Titanic, Pretty Woman, Love Actually, Dirty Dancing.
const horror=[348,679,1091,694,948],romance=[11036,597,114,508,88];
const ask=(votes:CrowdVote[],movie:CrowdMovie,except?:string[])=>model.reader(votes).stars(model.title(movie),except)!;

test('what someone rates high decides which of two movies fits them',()=>{
  const fan=(loved:number[],other:number[])=>[...loved.slice(0,4).map(id=>vote(id,5)),...other.slice(0,4).map(id=>vote(id,2))];
  const gap=(votes:CrowdVote[])=>ask(votes,known(horror[4]))-ask(votes,known(romance[4]));
  expect(gap(fan(horror,romance))).toBeGreaterThan(gap(fan(romance,horror))+1);
});
test('more stars never lower a movie that is like it',()=>{
  const rest=[...horror.slice(1,4),...romance.slice(0,3)].map((id,i)=>vote(id,2.5+i%3));
  const scores=[1,2,3,3.5,4,4.5,5].map(stars=>ask([...rest,vote(348,stars)],known(679)));
  for(let i=1;i<scores.length;i++)expect(scores[i]).toBeGreaterThanOrEqual(scores[i-1]-.02);
});
test('a movie someone knows is judged without their own stars for it or its family',()=>{
  const rest=[694,948,597,114,508].map(id=>vote(id,4));
  const without=ask(rest,known(348));
  for(const stars of [1,5])expect(ask([...rest,vote(348,stars),vote(679,stars,1,'348')],known(348),['348'])).toBeCloseTo(without,4);
  expect(model.reader([vote(348,5)]).stars(model.title(known(348)),['348'])).toBeNull();
});
test('a long history leaves a title out as well as a short one does',()=>{
  const ids=Array.from({length:3000},(_,i)=>i+2).filter(id=>model.knows(known(id))&&id!==679).slice(0,150);
  const rest=ids.map((id,i)=>vote(id,1+i%9/2)),reader=model.reader([...rest,vote(679,3.5)]);
  expect(reader.stars(model.title(known(679)),['679'])).toBeCloseTo(ask(rest,known(679)),1);
  expect(reader.opinionsWithout(['679'])).toBeCloseTo(150,6);
  expect(reader.opinions).toBe(151);
});
test('an opinion counts as far as it is trusted',()=>{
  const rest=[694,948,597].map(id=>vote(id,3)),from=ask(rest,known(679));
  const moved=[.2,.5,1].map(trust=>Math.abs(ask([...rest,vote(348,1,trust)],known(679))-from));
  expect(moved[0]).toBeLessThan(moved[1]);
  expect(moved[1]).toBeLessThan(moved[2]);
});
test('a movie it has never seen is read from its facts, whatever is missing',()=>{
  const votes=horror.map(id=>vote(id,5));
  const facts=(movie:Partial<CrowdMovie>)=>ask(votes,{tmdb:null,genres:[],year:null,audience:null,...movie});
  expect(facts({})).toBeFinite();
  expect(facts({audience:{score:8.2,scale:10,votes:4000}})).toBeGreaterThan(facts({audience:{score:4.1,scale:10,votes:4000}}));
  expect(facts({genres:['Science Fiction']})).toBeCloseTo(facts({genres:['Sci-Fi']}),5);
  expect(facts({audience:{score:82,scale:100,votes:4000}})).toBeCloseTo(facts({audience:{score:8.2,scale:10,votes:4000}}),5);
});
test('a match goes under the middle only when their own history says so too',()=>{
  expect([3,4,5].map(starsToMatch)).toEqual([50,80,100]);
  expect(crowdMatch(2,20,60)).toBe(50);
  expect(crowdMatch(2,20,40)).toBe(30);
  expect(crowdMatch(2.9,20,40)).toBe(50);
  // With a few opinions their own history still counts, and with none it is all there is.
  expect(crowdMatch(4,0,62)).toBe(62);
  expect(crowdMatch(4,2,60)).toBe(68);
  expect(crowdMatch(3,0,47)).toBe(47);
  // Their own words still count, and a combination they proved to love keeps its match.
  expect(crowdMatch(4,20,70,-15)).toBe(65);
  expect(crowdMatch(2,20,40,0,82)).toBe(82);
});
test('stars count in full, an answer by half, a refusal a little, and nothing else is an opinion',async()=>{
  const row=(id:string,more:Partial<PersonalTasteObservation>,rating:number|null=null)=>({features:{genres:[{id:'horror',name:'Horror'}]},...more,
    work:{id,kind:'movie',medium:'movie',rating,implicit:0,explicit:0,consumed:true,chosen:true,repeated:false}}) as PersonalTasteObservation;
  const meta=new Map([['a',{tmdb:348,year:1979,audience:null} as MatchMetadata]]);
  const votes=await crowdVotes([row('a',{},4.5),row('b',{answer:2}),row('c',{refused:true}),row('d',{}),row('e',{statementEligible:false},5)],meta,{b:'series'});
  expect(votes?.map(({root,family,stars,trust})=>[root,family,stars,trust])).toEqual([['a','a',4.5,1],['b','series',5,.5],['c','c',2,.2]]);
  expect(votes![0].movie).toEqual(known(348));
  expect(votes![1].movie.genres).toEqual(['Horror']);
});
test('an answer alone is held out with the family of a movie they rated',async()=>{
  const row=(id:string,more:Partial<PersonalTasteObservation>,rating:number|null)=>({features:{},...more,
    work:{id,kind:'movie',medium:'movie',rating,implicit:0,explicit:0,consumed:rating!==null,chosen:true,repeated:false}}) as PersonalTasteObservation;
  const meta=new Map(['first','sequel','apart'].map((id,i)=>[id,{tmdb:[348,679,597][i],year:null,audience:null,collections:id==='apart'?[]:['saga']} as unknown as MatchMetadata]));
  // Only what someone rated has a place in the saved families.
  const families=buildFamilyAliases([{id:'first',keys:familyKeys('first',['saga'],{})}]);
  const votes=await crowdVotes([row('first',{},4),row('sequel',{answer:2},null),row('apart',{answer:-2},null)],meta,families);
  const [rated,answered,apart]=votes!;
  expect(answered.family).toBe(rated.family);
  expect(apart.family).toBe('apart');
  expect(model.reader(votes!).opinionsWithout(['first',rated.family])).toBe(.5);
});
test('the reasons say how much comes from people who rate alike',()=>{
  const reasons=measuredReasons({score:78,native:60,rule:'crowd',signals:[]},[],new Map());
  expect(reasons).toEqual([expect.objectContaining({as:'crowd',points:18,good:true})]);
});

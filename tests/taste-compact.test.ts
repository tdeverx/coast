import {expect,test} from 'bun:test';
import {compactTraits,TraitNames} from '../src/lib/social/taste-compact';
import {preparePersonalCatalogue,scorePersonalTaste,trainPersonalTaste,type PersonalTasteObservation} from '../src/lib/social/taste-personal';
import {fingerprint,selectedLowerScore,type TasteV2Profile} from '../src/lib/social/taste-v2';
import type {TasteMedium} from '../src/lib/social/taste-profile';

const pick=(seed:number,of:number)=>Math.floor(Math.abs(Math.sin(seed*7.13+1.7))*of);
const features=(n:number)=>({genres:[{id:'g'+pick(n,5),name:'Genre '+pick(n,5)}],
  tags:[1,2,3].map(i=>pick(n*i+i,40)).map(id=>({id:'tmdb:'+id,name:'Tag '+id})),
  cast:[1,2,3,4].map(i=>pick(n*i+9*i,60)).map(id=>({id:'tmdb:'+id,name:id%9?'Person '+id:'Person '+id+' of '+n}))});
const history=Array.from({length:120},(_,n):PersonalTasteObservation=>({features:features(n),
  work:{id:'work-'+String(n).padStart(3,'0'),medium:'movie',rating:n%4?1+pick(n+3,9)/2:null,explicit:Number(n%11===0),consumed:n%5!==0,
    dropped:n%13===0,repeated:n%7===0,completion:n%3===0} as PersonalTasteObservation['work']}));
const compacted=(profile:TasteV2Profile<TasteMedium>,names:TraitNames):TasteV2Profile<TasteMedium>=>({...profile,affinities:[],traits:compactTraits(profile.affinities,names)});

test('compact taste traits score exactly like the published ones, and folds share their names',()=>{
  const options={catalogue:preparePersonalCatalogue('movie',history.map(row=>row.features)),asOf:Date.UTC(2026,11,28)};
  const names=new TraitNames();
  let scored=0;
  // The last one is trained on titles the first has not seen, so its own names join the shared ones.
  for(const rows of [history.slice(0,100),history.slice(0,70),history.slice(50)]){
    const profile:TasteV2Profile<TasteMedium>=trainPersonalTaste('movie',rows,options),compact=compacted(profile,names);
    expect(profile.affinities.length).toBeGreaterThan(20);
    for(const trait of profile.affinities){
      const key=fingerprint(trait.dimension,trait.id);
      expect(compact.traits!.has(key)).toBe(true);
      expect(compact.traits!.get(key)).toEqual({...trait,supporting:[],contradicting:[]});
    }
    expect(compact.traits!.has(fingerprint('tags','unknown'))).toBe(false);
    expect(compact.traits!.get(fingerprint('tags','unknown'))).toBeUndefined();
    for(let n=0;n<200;n++){
      const target=features(n*3),expected=scorePersonalTaste(profile,target,{details:false});
      if(expected.score!==null)scored++;
      expect(scorePersonalTaste(compact,target,{details:false})).toEqual(expected);
      expect(selectedLowerScore(compact,target)).toBe(selectedLowerScore(profile,target));
    }
  }
  expect(scored).toBeGreaterThan(300);
});

test('names are shared between people, and one person never gets the traits of another',()=>{
  const options={catalogue:preparePersonalCatalogue('movie',history.map(row=>row.features)),asOf:Date.UTC(2026,11,28)};
  const people=[history.slice(0,60),history.slice(60)].map((rows):TasteV2Profile<TasteMedium>=>trainPersonalTaste('movie',rows,options));
  const alone=new TraitNames();
  compactTraits(people[0].affinities,alone);
  const names=new TraitNames(),compact=people.map(profile=>compacted(profile,names));
  expect(names.size).toBeLessThan(people[0].affinities.length+people[1].affinities.length);
  expect(names.size).toBeGreaterThan(alone.size);
  const keys=people.map(profile=>new Set(profile.affinities.map(trait=>fingerprint(trait.dimension,trait.id))));
  for(const [i,own] of keys.entries())for(const key of keys[1-i])expect(compact[i].traits!.has(key)).toBe(own.has(key));
  for(const [i,profile] of people.entries())for(let n=0;n<100;n++)
    expect(scorePersonalTaste(compact[i],features(n*3),{details:false})).toEqual(scorePersonalTaste(profile,features(n*3),{details:false}));
});

test('counts too large for the small form are kept exactly',()=>{
  const profile:TasteV2Profile<TasteMedium>=trainPersonalTaste('movie',history,
    {catalogue:preparePersonalCatalogue('movie',history.map(row=>row.features)),asOf:Date.UTC(2026,11,28)});
  const [first,...rest]=profile.affinities,played={...first,returns:70_000};
  const key=fingerprint(first.dimension,first.id);
  expect(compactTraits([played,...rest],new TraitNames()).get(key)!.returns).toBe(70_000);
});

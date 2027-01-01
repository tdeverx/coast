import {readFileSync} from 'node:fs';
import {expect,test} from 'bun:test';
import {DetailModel,detailMatch,lentVotes,starsToMatch,tagWords,type DetailVote,type TitleFacts} from '../src/lib/social/taste-details';
import {detailVotes} from '../src/lib/social/taste-details.server';
import {measuredReasons} from '../src/lib/social/taste-reasons';
import {buildFamilyAliases,familyKeys,type MatchMetadata} from '../src/lib/social/taste-personal-evidence.server';
import type {PersonalTasteObservation} from '../src/lib/social/taste-personal';

const bytes=readFileSync('assets/taste-details.bin'),model=new DetailModel(bytes);
const facts=(more:Partial<TitleFacts>={}):TitleFacts=>({genres:[],tags:[],year:2005,audience:{score:6.8,scale:10,votes:900},
  directors:[],writers:[],cast:[],studios:[],series:[],composers:[],...more});
let made=0;
const vote=(more:Partial<TitleFacts>,stars:number,{trust=1,root=String(++made),family=root}:{trust?:number;root?:string;family?:string}={}):DetailVote=>
  ({root,family,stars,trust,title:model.details(facts(more))});
const ask=(votes:DetailVote[],more:Partial<TitleFacts>,except?:string[])=>model.reader(votes).stars(model.title(model.details(facts(more))),except)!;
const horror={genres:['Horror'],tags:['haunted house','ghost','supernatural']},romance={genres:['Romance','Comedy'],tags:['wedding','love','friendship']};

test('the file holds words and what kinds of details mean, and no titles',()=>{
  const header=JSON.parse(new TextDecoder().decode(bytes.subarray(4,4+bytes.readUInt32LE(0))));
  expect(Object.keys(header).sort()).toEqual(['genres','heads','layers','size','version','wordSize','words']);
  expect(bytes.length).toBeLessThan(2_500_000);
});
test('what someone rates high decides which of two titles fits them',()=>{
  const fan=(loved:Partial<TitleFacts>,other:Partial<TitleFacts>)=>[5,4.5,5,5].map(s=>vote(loved,s)).concat([2,2,1.5,2].map(s=>vote(other,s)));
  const gap=(votes:DetailVote[])=>ask(votes,horror)-ask(votes,romance);
  expect(gap(fan(horror,romance))).toBeGreaterThan(gap(fan(romance,horror))+1);
});
test('a tag counts for titles that say the same in other words',()=>{
  const votes=['gay','lgbt','homosexuality','gay'].map(tag=>vote({genres:['Drama'],tags:[tag]},5)).concat(['police','bank','trial','police'].map(tag=>vote({genres:['Drama'],tags:[tag]},2)));
  expect(ask(votes,{genres:['Drama'],tags:['queer']})).toBeGreaterThan(ask(votes,{genres:['Drama'],tags:['lawyer']})+.05);
});
test('two liked details in one title beat either alone',()=>{
  const votes=[...[5,4.5,5].map(s=>vote({genres:['Romance','Horror'],tags:['queer']},s)),...[2.5,3,2.5].map(s=>vote({genres:['Romance'],tags:['wedding']},s)),
    ...[2.5,3,2.5].map(s=>vote({genres:['Horror'],tags:['zombies']},s))];
  const both=ask(votes,{genres:['Romance','Horror'],tags:['gay']});
  expect(both).toBeGreaterThan(ask(votes,{genres:['Romance'],tags:['gay']}));
  expect(both).toBeGreaterThan(ask(votes,{genres:['Horror'],tags:['zombies']})+.3);
});
test('the people who made it count, whoever they are',()=>{
  const rest=[2,3,2.5,3].map(s=>vote({genres:['Drama'],directors:['tmdb:9']},s)),loved=[5,5,4.5].map(s=>vote({genres:['Drama'],directors:['tmdb:123456789']},s));
  expect(ask([...rest,...loved],{genres:['Drama'],directors:['tmdb:123456789']})).toBeGreaterThan(ask([...rest,...loved],{genres:['Drama'],directors:['tmdb:5']}));
});
test('more stars never lower a title that is like it',()=>{
  const rest=[...[2.5,3.5,4.5].map(s=>vote(horror,s)),...[3.5,2.5].map(s=>vote(romance,s))];
  const scores=[1,2,3,3.5,4,4.5,5].map(stars=>ask([...rest,vote(horror,stars)],horror));
  for(let i=1;i<scores.length;i++)expect(scores[i]).toBeGreaterThanOrEqual(scores[i-1]-.02);
});
test('a title someone knows is judged without their own stars for it or its family',()=>{
  const rest=[4,3,2,5,4].map((s,i)=>vote(i%2?horror:romance,s)),without=ask(rest,horror);
  for(const stars of [1,5])expect(ask([...rest,vote(horror,stars,{root:'a'}),vote(horror,stars,{root:'b',family:'a'})],horror,['a'])).toBeCloseTo(without,4);
  expect(model.reader([vote(horror,5,{root:'a'})]).stars(model.title(model.details(facts(horror))),['a'])).toBeNull();
});
test('a long history leaves a title out as well as a short one does',()=>{
  const rest=Array.from({length:150},(_,i)=>vote({...(i%3?horror:romance),year:1960+i%60},1+i%9/2)),reader=model.reader([...rest,vote(horror,3.5,{root:'x'})]);
  expect(reader.stars(model.title(model.details(facts(horror))),['x'])).toBeCloseTo(ask(rest,horror),1);
  expect(reader.opinionsWithout(['x'])).toBeCloseTo(150,6);
  expect(reader.opinions).toBe(151);
});
test('an opinion counts as far as it is trusted',()=>{
  const rest=[horror,horror,romance].map(title=>vote(title,3)),from=ask(rest,horror);
  const moved=[.2,.5,1].map(trust=>Math.abs(ask([...rest,vote(horror,1,{trust})],horror)-from));
  expect(moved[0]).toBeLessThan(moved[1]);
  expect(moved[1]).toBeLessThan(moved[2]);
});
test('any detail may be missing, and names from different providers mean the same',()=>{
  const votes=[5,4,2].map((s,i)=>vote(i?romance:horror,s)),none={year:null,audience:null};
  expect(ask(votes,none)).toBeFinite();
  expect(ask([vote(none,4)],none)).toBeFinite();
  expect(model.details(facts({genres:['Science Fiction']})).genres).toEqual(model.details(facts({genres:['Sci-Fi']})).genres);
  expect(model.details(facts({genres:['Action & Adventure']})).genres).toHaveLength(2);
  expect(model.details(facts({audience:{score:82,scale:100,votes:40}})).audience).toEqual([8.2,40]);
  expect(tagWords('Based on the werewolf stories')).toEqual(tagWords('werewolf story'));
});
test('a match goes under the middle only when their own history says so too',()=>{
  expect([3,4,5].map(starsToMatch)).toEqual([50,80,100]);
  expect(detailMatch(2,20,60)).toBe(50);
  expect(detailMatch(2,20,40)).toBe(30);
  expect(detailMatch(2.9,20,40)).toBe(50);
  // With a few opinions their own history still counts, and with none it is all there is.
  expect(detailMatch(4,0,62)).toBe(62);
  expect(detailMatch(4,2,60)).toBe(68);
  expect(detailMatch(3,0,47)).toBe(47);
  // Their own words still count, and a combination they proved to love keeps its match.
  expect(detailMatch(4,20,70,-15)).toBe(65);
  expect(detailMatch(2,20,40,0,82)).toBe(82);
});
test('stars count in full, an answer by half, a refusal a little, and nothing else is an opinion',async()=>{
  const row=(id:string,more:Partial<PersonalTasteObservation>,rating:number|null=null)=>({features:{genres:[{id:'horror',name:'Horror'}],cast:[{id:'tmdb:7',name:'Someone'}]},...more,
    work:{id,kind:'movie',medium:'movie',rating,implicit:0,explicit:0,consumed:true,chosen:true,repeated:false}}) as PersonalTasteObservation;
  const meta=new Map([['a',{year:1979,audience:null} as MatchMetadata]]);
  const votes=await detailVotes([row('a',{},4.5),row('b',{answer:2}),row('c',{refused:true}),row('d',{}),row('e',{statementEligible:false},5)],meta,{b:'series'});
  expect(votes?.map(({root,family,stars,trust})=>[root,family,stars,trust])).toEqual([['a','a',4.5,1],['b','series',5,.5],['c','c',2,.2]]);
  expect(votes![0].title).toMatchObject({year:1979,cast:[['tmdb:7',1]]});
});
test('an answer alone is held out with the family of a title they rated',async()=>{
  const row=(id:string,more:Partial<PersonalTasteObservation>,rating:number|null)=>({features:{},...more,
    work:{id,kind:'movie',medium:'movie',rating,implicit:0,explicit:0,consumed:rating!==null,chosen:true,repeated:false}}) as PersonalTasteObservation;
  const meta=new Map(['first','sequel','apart'].map(id=>[id,{year:null,audience:null,collections:id==='apart'?[]:['saga']} as unknown as MatchMetadata]));
  // Only what someone watched or rated has a place in the saved families.
  const families=buildFamilyAliases([{id:'first',keys:familyKeys('first',['saga'],{})}]);
  const votes=await detailVotes([row('first',{},4),row('sequel',{answer:2},null),row('apart',{answer:-2},null)],meta,families);
  const [rated,answered,apart]=votes!;
  expect(answered.family).toBe(rated.family);
  expect(apart.family).toBe('apart');
  expect(model.reader(votes!).opinionsWithout(['first',rated.family])).toBe(.5);
});
test('the reasons say how much comes from the details together',()=>{
  const reasons=measuredReasons({score:78,native:60,rule:'details',signals:[]},[],new Map());
  expect(reasons).toEqual([expect.objectContaining({as:'details',points:18,good:true})]);
});

test('a tag nobody else uses still tells their favourites apart, and a theme counts under each of its names',()=>{
  const own=(tag:string)=>({genres:['Drama'],tags:[tag,'paris'],own:[tag]}),plain={genres:['Drama'],tags:['paris']};
  for(const tag of ['zorblax','comfort watch']){
    const votes=[...[5,5,4.5,5].map(s=>vote(own(tag),s)),...[2.5,2,2.5,3].map(s=>vote(plain,s))];
    expect(ask(votes,own(tag))).toBeGreaterThan(ask(votes,plain)+.2);
    expect(model.reader(votes).proven(model.title(model.details(facts(own(tag)))))).toBeGreaterThanOrEqual(0);
  }
  const theme=(tag:string)=>model.traits(model.details(facts({tags:[tag]})));
  const queer=theme('queer')[0]!;
  for(const tag of ['lgbtqia+','transgender woman','bisexual','sapphic','nonbinary'])expect(theme(tag)).toContain(queer);
  expect(theme('drag racing')).not.toContain(queer);
  expect(model.details(facts({tags:['queer']})).themes).toEqual([]);
});

test('opinions about the other kind help out lightly, less with every one of its own, and stop at fifteen',()=>{
  const other=[...[5,4.5,5,5].map(s=>vote(horror,s)),...[2,2,3].map(s=>vote(romance,s))],own=(many:number)=>Array.from({length:many},()=>vote({genres:['Western'],tags:['desert']},3.5));
  const share=(many:number)=>lentVotes(model,own(many),other)[0]?.trust??0;
  expect(lentVotes(model,own(1),other)).toHaveLength(other.length);
  expect(share(1)).toBeCloseTo(.28,6);
  expect(share(8)).toBeCloseTo(.14,6);
  expect([0,15,40].map(share)).toEqual([0,0,0]);
  expect(lentVotes(model,own(3),Array.from({length:200},()=>vote(horror,4)))).toHaveLength(80);
  const alone=own(2),helped=[...alone,...lentVotes(model,alone,other)];
  expect(ask(helped,horror)-ask(helped,romance)).toBeGreaterThan(ask(alone,horror)-ask(alone,romance)+.2);
});
test('a lone opinion against a pattern of the other kind leaves that pattern behind, and nothing else',()=>{
  const loved=[5,4.5,5,5].map(s=>vote(horror,s)),other=[...loved,...[2,2.5,2].map(s=>vote(romance,s))];
  const against=[vote(horror,1),vote({genres:['Western'],tags:['desert']},4)],left=lentVotes(model,against,other).map(({root})=>root);
  expect(left).toEqual(other.slice(4).map(({root})=>root));
  expect(lentVotes(model,[vote(horror,4.5),vote({genres:['Western'],tags:['desert']},3)],other)).toHaveLength(other.length);
});
test('own opinions that disagree about a pattern only leave it behind when most go against it',()=>{
  const other=[...[5,4.5,5,5].map(s=>vote(horror,s)),...[2,2.5,2].map(s=>vote(romance,s))],kept=(stars:number[])=>lentVotes(model,stars.map(s=>vote(horror,s)),other).length;
  expect(kept([1,5])).toBe(7);
  expect(kept([1,5,5])).toBe(7);
  expect(kept([1,1,5])).toBe(3);
});

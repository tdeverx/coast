import { expect, test } from 'bun:test';
import { creditRoles } from '../src/lib/media/credits';
import {personInsightPanels,personCreditStatistics,personStatisticsPanels} from '../src/lib/media/person-insights';

test('person insights omit missing facts and keep aliases distinct from a legal name',()=>{
 const panels=personInsightPanels({id:42,name:'An Actor',biography:'Biography',birthday:'1970-09-16',birthplace:'A city',aliases:['Alias','Alias','-',' An Actor ']});
 expect(panels.map(panel=>panel.title)).toEqual(['About','Details']);
 expect(panels[1].content).toEqual({kind:'facts',props:{items:[{label:'Born',value:'16 September 1970'},{label:'Birthplace',value:'A city'},{label:'Also known as',value:'Alias'}]}});
 expect(personInsightPanels({id:42,name:'An Actor',biography:' '})).toEqual([]);
});

test('person statistics count a credited title once per medium and genre across repeated roles',()=>{
 const credit=(kind:'movie'|'show',id:string,genres:string[])=>({metadata:{provider:'tmdb',kind,externalId:id,title:'Title',genres},role:'Role',department:'acting' as const,popularity:1});
 const statistics=personCreditStatistics([credit('movie','1',['Drama','Drama']),credit('movie','1',['Drama','Comedy']),credit('show','1',['Drama'])],{total:1,genres:[{label:'Adventure',value:1}]});
 expect(statistics.totals).toEqual({movie:1,show:1,game:1});
 expect(statistics.genres).toEqual([{label:'Drama',value:2},{label:'Adventure',value:1},{label:'Comedy',value:1}]);
 const panels=personStatisticsPanels(statistics);
 expect(panels.map(panel=>panel.content.kind==='chart'&&panel.content.model.rows.length)).toEqual([3,3]);
});

test('TMDB filmography maps medium-specific genre dictionaries without title detail requests',async()=>{
 const {tmdbPerson}=await import('../src/lib/providers/tmdb/details.server');const requests:string[]=[];
 const request=async(path:string)=>{requests.push(path);if(path.includes('/genre/movie/'))return {genres:[{id:18,name:'Drama'}]};if(path.includes('/genre/tv/'))return {genres:[{id:18,name:'TV drama'}]};return {id:43,name:'Actor',combined_credits:{cast:[{id:1,media_type:'movie',genre_ids:[18,999999]},{id:2,media_type:'tv',genre_ids:[18]}],crew:[]}};};
 const person=await tmdbPerson(request,43,'en-GB');
 expect(person.credits.map(credit=>credit.metadata.genres)).toEqual([['Drama'],['TV drama']]);
 expect(requests).toHaveLength(3);
 await tmdbPerson(request,43,'en-GB');expect(requests).toHaveLength(4);
});

test('cast roles discard blanks and merge repeated voice and non-voice names', () => {
  const roles = creditRoles(
    'Caleb (voice) / Caleb / / Teacher (voice) / Teacher (voice) / IUD (voice) / caleb'
  );
  expect(roles.names).toEqual(['Caleb', 'Teacher', 'IUD']);
  expect(roles.preview).toBe('Caleb, Teacher');
  expect(roles.remaining).toBe(1);
  expect(roles.voice).toBe(true);
  expect(roles.full).toBe('Caleb, Teacher, IUD · Voice');
});
test('mixed credits retain voice annotations in the complete list', () => {
  const roles = creditRoles('Self / Caleb (voice)');
  expect(roles.voice).toBe(false);
  expect(roles.full).toBe('Self, Caleb (voice)');
  expect(roles.remaining).toBe(0);
});
test('empty credits and combined crew jobs normalize without phantom roles', () => {
  expect(creditRoles(' / / ').names).toEqual([]);
  expect(creditRoles(undefined).full).toBe('');
  expect(creditRoles('Director · Writer · Director').names).toEqual(['Director', 'Writer']);
});

test('person enrichment keeps sourced aliases/links and rejects unsafe website protocols',async()=>{
 const {tmdbPerson}=await import('../src/lib/providers/tmdb/details.server');let path='';
 const result=await tmdbPerson(async url=>{path=url;return {id:42,name:'An Actor',biography:'Bio',also_known_as:['Alias','Alias','An Actor'],homepage:'javascript:alert(1)',imdb_id:'nm0000042',external_ids:{wikidata_id:'Q42',instagram_id:'actor.name'},combined_credits:{cast:[],crew:[]}};},42,'en-US');
 expect(new URL(path,'https://api.themoviedb.org').searchParams.get('append_to_response')).toBe('combined_credits,external_ids');
 expect(result.aliases).toEqual(['Alias']);expect(result.imdbId).toBe('nm0000042');
 expect(result.links).toEqual([{label:'Wikidata',href:'https://www.wikidata.org/wiki/Q42'},{label:'Instagram',href:'https://www.instagram.com/actor.name'}]);
});

import {test,expect} from 'bun:test';
import {igdbEnrichmentBatch,igdbEnrichment,safeGameWebsite} from '../src/lib/providers/igdb/enrichment.server';
import {mapSteamReviews} from '../src/lib/providers/steam/reviews.server';
test('IGDB enrichment retains platform-specific modes, languages and separate game relations through optional outages',async()=>{
 const result=await igdbEnrichment(async(_query,endpoint)=>{
  if(endpoint==='award_entries')throw new Error('optional outage');
  return [{id:42,slug:'game',language_supports:[{language:{name:'English'},language_support_type:{name:'Audio'}}],multiplayer_modes:[{platform:{name:'PC'},onlinecoop:true,onlinecoopmax:4}],involved_companies:[{developer:true,company:{id:9,name:'Studio',parent:{id:10,name:'Parent'}}}],remasters:[{id:43,name:'Remaster'}],dlcs:[{id:44,name:'DLC'}],websites:[{url:'javascript:alert(1)'},{url:'https://game.example',type:{type:'Official'}}]}];
 },'42');
 expect(result.languages).toEqual([{name:'English',type:'Audio'}]);expect(result.multiplayer[0]).toMatchObject({platform:'PC',onlineCoop:true,onlineCoopPlayers:4});
 expect(result.relationships.map(r=>r.type)).toEqual(['DLC','Remasters']);expect(result.companies[0].parents?.[0].id).toBe('10');
 expect(result.websites).toHaveLength(1);expect(result.incomplete).toContain('Awards');
 expect(safeGameWebsite('https://user:secret@example.com')).toBeUndefined();
});
test('Steam reviews retain recommendation semantics and opaque pagination cursors',()=>{
 const result=mapSteamReviews({response:{cursor:'next+page=',query_summary:{total_positive:8,total_negative:2,total_reviews:10},reviews:[{recommendationid:'7',review:'Useful review',timestamp_created:1000,voted_up:false,author:{steamid:'76561198000000000'}}]}},'42');
 expect(result.cursor).toBe('next+page=');expect(result.summary?.total).toBe(10);expect(result.items[0].recommendation).toBe(false);expect(result.items[0].rating).toBeUndefined();
 expect(mapSteamReviews({response:{query_summary:{num_reviews:0},reviews:[],cursor:'end'}},'42')).toMatchObject({cursor:undefined,summary:undefined,items:[]});
});

test('grouped IGDB enrichment joins unordered awards by game and retries only missing games',async()=>{
 const queries:string[]=[];
 const result=await igdbEnrichmentBatch(async(query,endpoint)=>{
  queries.push(query);
  if(endpoint==='award_entries')return query.includes('game=(')?[{game:2,id:21,winner:true,award_category:{name:'Winner'}}]:[];
  return query.includes('id=(')?[{id:2,slug:'second'},{id:1,slug:'first'}]:[{id:3,slug:'third'}];
 },['1','2','3']);
 expect(queries).toHaveLength(4);
 expect(result.get('1')?.awards).toEqual([]);
 expect(result.get('2')?.awards[0].id).toBe('21');
 expect(result.get('3')?.slug).toBe('third');
});

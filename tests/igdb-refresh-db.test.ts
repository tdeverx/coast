import { afterAll, expect, spyOn, test } from 'bun:test';
import { sql } from 'drizzle-orm';
import { closeDb, getDb } from '../src/lib/server/db';
import { providerInstances } from '../src/lib/server/db/schema';
import { ProviderHttpError } from '../src/lib/server/security/provider-fetch';
import { IgdbAdapter, mapIgdbGame } from '../src/lib/providers/igdb/adapter.server';
import * as igdb from '../src/lib/providers/igdb/service.server';
import * as steam from '../src/lib/providers/steam/reviews.server';
import { importIgdbMetadata } from '../src/lib/core/games/service.server';
import { syncSteamMetadata } from '../src/lib/providers/steam/sync.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
afterAll(async()=>{if(process.env.COAST_DB_TEST==='1')await closeDb();});

run('expired details refresh independently, retain the gallery through an outage and review new Steam aliases immediately',async()=>{
  const db=getDb();
  const [instance]=await db.insert(providerInstances).values({
    provider:'igdb',name:'Fixture',baseUrl:'https://igdb.fixture.invalid',credentials:'fixture',
  }).returning();
  const refresh=()=>syncSteamMetadata({id:crypto.randomUUID(),userId:crypto.randomUUID(),connectionId:null,
    kind:'igdb.steam-metadata',payload:{instanceId:instance.id},attempts:0,correlationId:crypto.randomUUID()});
  const [first,second]=await Promise.all([1,2].map(id=>importIgdbMetadata(mapIgdbGame({id,name:'Old title'}))));
  await db.execute(sql`update games set catalogue_facts=catalogue_facts || jsonb_build_object(
    'detailsVersion',2,'detailsCheckedAt',now()-interval '8 days','gallery','[{"label":"Original"}]'::jsonb,
    'enrichment',jsonb_build_object('checkedAt',now())) where id in (${first.id},${second.id})`);
  let recovering=false;
  const adapter=new IgdbAdapter({clientId:'fixture',clientSecret:'fixture'},async path=>{
    if(path==='/v4/games')return (recovering?[1]:[1,2]).map(id=>({
      id,name:'Refreshed '+id,cover:{image_id:'fresh'},
      external_games:recovering||id===2?[{uid:'10'+id,url:'https://store.steampowered.com/app/10'+id+'/'}]:[],
    }));
    if(path==='/v4/logos'){
      if(!recovering)throw new ProviderHttpError(503);
      return [{image_id:'logo'}];
    }
    return [];
  },async()=>({access_token:'fixture',expires_in:3600,token_type:'bearer'}));
  const page=spyOn(igdb,'igdbDetailsBatch').mockImplementation((_instance,ids)=>adapter.detailsBatch(ids));
  const single=spyOn(igdb,'igdbDetails').mockImplementation((_instance,id)=>adapter.details(id));
  const reviews=spyOn(steam,'steamReviews').mockResolvedValue({items:[]});
  const snapshot=async()=>Array.from(await db.execute(sql`select title,catalogue_facts->'detailsIncomplete' as missing,
    catalogue_facts#>>'{gallery,0,label}' as cover from games order by title`));
  try {
    expect((await refresh()).catalogueRefreshed).toBe(2);
    expect(page).toHaveBeenCalledTimes(1);
    expect(single).not.toHaveBeenCalled();
    expect(reviews.mock.calls.map(call=>call[0])).toEqual(['102']);
    expect(await snapshot()).toEqual([1,2].map(id=>({title:'Refreshed '+id,missing:['logos'],cover:'Original'})));
    expect((await refresh()).catalogueRefreshed).toBe(0);
    await db.execute(sql`update games set catalogue_facts=catalogue_facts ||
      jsonb_build_object('detailsCheckedAt',now()-interval '2 hours') where id=${first.id}`);
    recovering=true;
    expect((await refresh()).catalogueRefreshed).toBe(1);
    expect(single).toHaveBeenCalledTimes(1);
    expect(reviews.mock.calls.map(call=>call[0])).toEqual(['102','101']);
    expect((await snapshot())[0]).toMatchObject({missing:[],cover:'Refreshed 1 · Cover'});
    expect((await refresh()).catalogueRefreshed).toBe(0);
  } finally {
    page.mockRestore(); single.mockRestore(); reviews.mockRestore();
  }
});

import {importCost} from './support/import-cost';
import {importIgdbMatches} from '../src/lib/core/games/igdb-batch.server';
import {refreshGameInsightsBatch} from '../src/lib/games/insights.server';
import {igdbEnrichmentBatch} from '../src/lib/providers/igdb/enrichment.server';

run('game insights group requests, keep sixty reviews and avoid unchanged work',async()=>{
 const ids=Array.from({length:100},(_,i)=>String(3000+i));
 const game=(id:string)=>mapIgdbGame({id:Number(id),name:'Title '+id,
  external_games:[{uid:id,url:'https://store.steampowered.com/app/'+id+'/'}]});
 for(let i=0;i<ids.length;i+=50)expect(await importIgdbMatches(ids.slice(i,i+50).map(game))).toBe(true);
 let requests=0;
 const reads=spyOn(igdb,'igdbEnrichmentBatch').mockImplementation((_instance,group)=>igdbEnrichmentBatch(async(_query,resource)=>{
  requests++;
  return resource==='games'?group.map(id=>({id:Number(id),slug:'game-'+id})).reverse():[];
 },group));
 const pages=spyOn(steam,'steamReviews').mockImplementation(async(appId)=>{
  requests++;
  return {items:Array.from({length:60},(_,i)=>({id:appId+'-'+i,author:'QA',text:'Fixture',spoiler:false,url:'https://fixture.invalid'})),cursor:'next'};
 });
 try{
  for(const [start,end] of [[0,5],[5,25],[25,100]]){
   const size=end-start;
   for(const fresh of [false,true]){
    requests=0;
    const started=performance.now();
    const count=await importCost('Game insights '+size+(fresh?' unchanged':' due'),async()=>{
     for(let i=start;i<end;i+=5)expect(await refreshGameInsightsBatch('fixture',ids.slice(i,i+5),new AbortController().signal,
       ()=>{throw new Error('unexpected outage');})).toBe(0);
    });
    expect(requests).toBe(fresh?0:size+2*size/5);
    expect(count).toBeLessThanOrEqual((fresh?1:2)*size/5);
    console.info('INSIGHT_COST',JSON.stringify({size,fresh,count,requests,ms:performance.now()-started}));
   }
  }
  const [row]=await getDb().execute(sql`select count(*)::int as total from games g join game_external_ids x
    on x.game_id=g.id and x.provider='igdb' where g.catalogue_facts#>>'{enrichment,slug}'='game-'||x.external_id
      and jsonb_array_length(g.catalogue_facts#>'{reviews,items}')=60`);
  expect(row.total).toBe(100);
 }finally{pages.mockRestore();reads.mockRestore();}
});

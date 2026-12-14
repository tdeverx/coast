import { JobYield } from '#lib/server/queue/execution.js';
import { ProviderHttpError } from '#lib/server/security/provider-fetch.js';
import { ProviderQueueBusyError } from '#lib/server/security/request-priority.js';
import * as v from 'valibot';
import type {GameEnrichment,GameReference,GameRelationship} from '#lib/games/enrichment.js';
const text=v.pipe(v.string(),v.maxLength(50000)),id=v.pipe(v.number(),v.safeInteger(),v.minValue(1));
const name=v.object({id:v.optional(id),name:v.string(),url:v.optional(v.string())}),image=v.object({image_id:v.pipe(v.string(),v.regex(/^[A-Za-z0-9_-]{1,100}$/))});
const list=<T extends v.BaseSchema<unknown,unknown,v.BaseIssue<unknown>>>(schema:T)=>v.optional(v.pipe(v.array(schema),v.maxLength(1000)),[]);
const link=v.object({url:v.string(),type:v.optional(v.object({type:v.string()}))});
const relation=v.object({id,name:v.string(),cover:v.optional(image),first_release_date:v.optional(v.number()),platforms:list(name),genres:list(name)});
const ref=(entry:v.InferOutput<typeof name>):GameReference=>({id:String(entry.id??''),name:entry.name,url:safeGameWebsite(entry.url??'')});
export const safeGameWebsite=(value:string)=>{try{const url=new URL(value);return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password?url.href:undefined;}catch{return undefined;}};
const date=(seconds:number|undefined)=>seconds!==undefined&&Number.isFinite(seconds)&&seconds>=-62135596800&&seconds<=253402300799?new Date(seconds*1000).toISOString().slice(0,10):undefined;
const relations=['dlcs','expansions','standalone_expansions','remakes','remasters','bundles','expanded_games','similar_games'] as const;
const names:Record<typeof relations[number],string>={dlcs:'DLC',expansions:'Expansions',standalone_expansions:'Standalone expansions',remakes:'Remakes',remasters:'Remasters',bundles:'Bundles',expanded_games:'Expanded editions',similar_games:'Similar games'};
const schema=v.object({id,slug:v.optional(v.string()),storyline:v.optional(text),alternative_names:list(name),game_modes:list(name),player_perspectives:list(name),themes:list(name),keywords:list(name),franchises:list(name),collections:list(name),game_engines:list(name),
  websites:list(link),external_games:list(v.object({uid:v.string(),url:v.optional(v.string()),external_game_source:v.optional(name)})),
  involved_companies:list(v.object({developer:v.optional(v.boolean()),publisher:v.optional(v.boolean()),porting:v.optional(v.boolean()),supporting:v.optional(v.boolean()),company:v.object({id,name:v.string(),description:v.optional(text),url:v.optional(v.string()),logo:v.optional(image),parent:v.optional(name)})})),
  language_supports:list(v.object({language:name,language_support_type:v.optional(name)})),
  multiplayer_modes:list(v.object({platform:v.optional(name),campaigncoop:v.optional(v.boolean()),dropin:v.optional(v.boolean()),lancoop:v.optional(v.boolean()),offlinecoop:v.optional(v.boolean()),onlinecoop:v.optional(v.boolean()),splitscreen:v.optional(v.boolean()),splitscreenonline:v.optional(v.boolean()),offlinemax:v.optional(v.number()),onlinemax:v.optional(v.number()),offlinecoopmax:v.optional(v.number()),onlinecoopmax:v.optional(v.number())})),
  release_dates:list(v.object({id,date:v.optional(v.number()),human:v.optional(v.string()),platform:v.optional(name),release_region:v.optional(v.object({region:v.string()})),status:v.optional(name),date_format:v.optional(v.object({format:v.string()}))})),
  ...Object.fromEntries(relations.map(key=>[key,list(relation)])) as Record<typeof relations[number],ReturnType<typeof list<typeof relation>>>,
});
 const fields=['slug','storyline','alternative_names.name',...['game_modes','player_perspectives','themes','keywords','franchises','collections','game_engines'].flatMap(key=>[`${key}.id`,`${key}.name`]),'franchises.url','collections.url','game_engines.url','websites.url','websites.type.type','external_games.uid','external_games.url','external_games.external_game_source.name','involved_companies.company.id','involved_companies.company.name','involved_companies.company.description','involved_companies.company.url','involved_companies.company.logo.image_id','involved_companies.company.parent.id','involved_companies.company.parent.name','involved_companies.developer','involved_companies.publisher','involved_companies.porting','involved_companies.supporting','language_supports.language.name','language_supports.language_support_type.name',...['platform.name','campaigncoop','dropin','lancoop','offlinecoop','onlinecoop','splitscreen','splitscreenonline','offlinemax','onlinemax','offlinecoopmax','onlinecoopmax'].map(key=>`multiplayer_modes.${key}`),...['date','human','platform.name','release_region.region','status.name','date_format.format'].map(key=>`release_dates.${key}`),...relations.flatMap(key=>['id','name','cover.image_id','first_release_date','platforms.name','genres.name'].map(field=>`${key}.${field}`))];
const award=v.object({id,winner:v.boolean(),award_category:v.object({name:v.optional(v.string()),award_category_type:v.optional(name),award_ceremony:v.optional(v.object({award_series:v.optional(name),event:v.optional(v.object({name:v.optional(v.string()),start_time:v.optional(v.number())}))}))})});
const awardFields='winner,award_category.name,award_category.award_category_type.name,award_category.award_ceremony.award_series.name,award_category.award_ceremony.event.name,award_category.award_ceremony.event.start_time';
const mapAwards=(entries:v.InferOutput<typeof award>[])=>entries.map(entry=>({id:String(entry.id),winner:entry.winner,category:entry.award_category.name??entry.award_category.award_category_type?.name??'Award',ceremony:entry.award_category.award_ceremony?.event?.name??entry.award_category.award_ceremony?.award_series?.name,year:entry.award_category.award_ceremony?.event?.start_time?new Date(entry.award_category.award_ceremony.event.start_time*1000).getUTCFullYear():undefined}));
type Read=(query:string,endpoint:string)=>Promise<unknown>;
function checkFailure(error:unknown){
 if(error instanceof JobYield || error instanceof ProviderQueueBusyError ||
    error instanceof Error && error.name==='AbortError' ||
    error instanceof ProviderHttpError && [401,403,429].includes(error.status))throw error;
}
function mapFacts(game:v.InferOutput<typeof schema>):GameEnrichment{
 const facts:GameEnrichment={version:1,checkedAt:new Date().toISOString(),slug:game.slug,storyline:game.storyline,alternativeNames:game.alternative_names.map(x=>x.name),modes:game.game_modes.map(x=>x.name),perspectives:game.player_perspectives.map(x=>x.name),themes:game.themes.map(x=>x.name),keywords:game.keywords.map(x=>x.name),franchises:game.franchises.map(ref),collections:game.collections.map(ref),engines:game.game_engines.map(ref),
  companies:game.involved_companies.map(entry=>({...ref(entry.company),description:entry.company.description,url:safeGameWebsite(entry.company.url??''),image:entry.company.logo?`https://images.igdb.com/igdb/image/upload/t_logo_med/${entry.company.logo.image_id}.png`:undefined,parents:entry.company.parent?[ref(entry.company.parent)]:[],roles:[...entry.developer?['Developer']:[],...entry.publisher?['Publisher']:[],...entry.porting?['Porting']:[],...entry.supporting?['Support']:[]]})),
  languages:game.language_supports.map(entry=>({name:entry.language.name,type:entry.language_support_type?.name??'Unspecified'})),
  multiplayer:game.multiplayer_modes.map(entry=>({platform:entry.platform?.name,campaignCoop:entry.campaigncoop,dropIn:entry.dropin,lanCoop:entry.lancoop,offlineCoop:entry.offlinecoop,onlineCoop:entry.onlinecoop,splitScreen:entry.splitscreen,splitScreenOnline:entry.splitscreenonline,offlinePlayers:entry.offlinemax,onlinePlayers:entry.onlinemax,offlineCoopPlayers:entry.offlinecoopmax,onlineCoopPlayers:entry.onlinecoopmax})),
  releases:game.release_dates.map(entry=>({id:String(entry.id),date:date(entry.date),label:entry.human,platform:entry.platform?.name,region:entry.release_region?.region,status:entry.status?.name,format:entry.date_format?.format})),
  websites:game.websites.flatMap(entry=>{const url=safeGameWebsite(entry.url);return url?[{name:entry.type?.type??new URL(url).hostname,url}]:[];}),
  externalIds:game.external_games.map(entry=>({source:entry.external_game_source?.name??'Other',id:entry.uid,url:safeGameWebsite(entry.url??'')})),
  relationships:relations.flatMap(key=>(game[key]??[]).map((entry):GameRelationship=>({...ref(entry),id:String(entry.id),type:names[key],releaseDate:date(entry.first_release_date),image:entry.cover?`https://images.igdb.com/igdb/image/upload/t_cover_big/${entry.cover.image_id}.jpg`:undefined,platforms:entry.platforms.map(x=>x.name),genres:entry.genres.map(x=>x.name)}))),awards:[],incomplete:[],
 };
 return facts;
}
export async function igdbEnrichment(read:(query:string,endpoint:string)=>Promise<unknown>,gameId:string):Promise<GameEnrichment>{
 if(!/^[1-9][0-9]{0,14}$/.test(gameId))throw new Error('Invalid IGDB game ID.');
 const [game]=v.parse(v.array(schema),await read(`fields ${fields.join(',')}; where id=${gameId}; limit 1;`,'games'));
 if(!game||String(game.id)!==gameId)throw new Error('IGDB game not found.');
 const facts=mapFacts(game);
 try {
  facts.awards=mapAwards(v.parse(v.array(award),await read(`fields ${awardFields}; where game=${gameId}; limit 100;`,'award_entries')));
 } catch(error){checkFailure(error);facts.incomplete!.push('Awards');}
 return facts;
}

/** An omitted or duplicate ID cannot borrow another game's data. A full
 * awards page may be truncated, so retain the individual query in that case. */
export async function igdbEnrichmentBatch(read:Read,ids:string[]){
 const wanted=new Set(ids);
 if(wanted.size>10||ids.some(x=>!/^[1-9][0-9]{0,14}$/.test(x)))throw new Error('Invalid IGDB page.');
 const results=new Map<string,GameEnrichment>();
 if(!wanted.size)return results;
 const group=`(${[...wanted].join(',')})`;
 if(wanted.size>1)try{
  const games=v.parse(v.array(schema),await read(`fields ${fields.join(',')}; where id=${group}; limit ${wanted.size};`,'games'));
  if(games.some(game=>!wanted.has(String(game.id)))||new Set(games.map(g=>g.id)).size!==games.length)
   throw new Error('Ambiguous game response.');
  const rows=v.parse(v.array(v.object({...award.entries,game:id})),
   await read(`fields game,${awardFields}; where game=${group}; limit 500;`,'award_entries'));
  if(rows.length<500&&rows.every(row=>wanted.has(String(row.game)))){
   for(const game of games){
    const facts=mapFacts(game);
    facts.awards=mapAwards(rows.filter(row=>row.game===game.id).slice(0,100));
    results.set(String(game.id),facts);
   }
  }
 }catch(error){
  checkFailure(error);
  if(error instanceof ProviderHttpError&&error.status>=500)throw error;
 }
 for(const key of wanted)if(!results.has(key)){
  try{results.set(key,await igdbEnrichment(read,key));}catch(error){checkFailure(error);}
 }
 return results;
}

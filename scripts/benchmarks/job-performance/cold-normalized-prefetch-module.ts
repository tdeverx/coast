/** RESEARCH ONLY. Normalized public metadata lookahead, never resolved Coast identities. */
import {and,eq,inArray,isNull,sql} from 'drizzle-orm';
import {getDb} from '#lib/server/db/index.js';
import {externalIds,media,metadataSnapshots} from '#lib/server/db/schema.js';
import {jobExecution,assertJobFeaturePolicy} from '#lib/server/queue/execution.js';
import {ProviderHttpError} from '#lib/server/security/provider-fetch.js';
import type {Metadata} from '#lib/providers/contracts.js';
import type {TraktRecord} from '#lib/providers/trakt/adapter.server.js';
import {traktEntry} from '#lib/sync/trakt-identity.server.js';

type Target={kind:'movie'|'show';id:string;firstUse:number};
type Adapter={cacheScope?:string;details:(kind:'movie'|'show',id:string,includeRecommendations?:boolean)=>Promise<Metadata>};
type Reservation={target:Target;task?:Promise<void>;pending?:Promise<void>;json?:string;bytes:number;missing?:404|410;failure?:unknown;hadSnapshot?:boolean;applicationReads:number};
type State={closed:boolean;scope:string;language:string;region:string;adapter:Adapter;plans:Target[];next:number;reservations:Map<string,Reservation>;started:Reservation[];bytes:number;peakBytes:number;peakReservations:number;publicLoads:number;applicationHits:number};
export type ImportWindow={before:(index:number)=>Promise<void>;after:(index:number)=>void;close:(reason?:string)=>Promise<void>};
const owners=new WeakMap<object,State>(),definitiveMisses=new WeakMap<object,Map<string,404|410>>(),maxReservations=4,softByteWatermark=8*1024**2;
const missingKey=(scope:string,language:string,region:string,kind:string,id:string)=>JSON.stringify([scope,language,region,kind,id,false]);
function rememberMissing(owner:object,key:string,status:404|410){let values=definitiveMisses.get(owner);if(!values){values=new Map();definitiveMisses.set(owner,values);}values.delete(key);values.set(key,status);while(values.size>128)values.delete(values.keys().next().value!);}
const noop:ImportWindow={before:async()=>{},after:()=>{},close:async()=>{}};
const key=(kind:string,id:string)=>`${kind}:${id}`;
const missing=(error:unknown):error is ProviderHttpError=>error instanceof ProviderHttpError&&(error.status===404||error.status===410);

/** Only active staged-import lookahead uses this cache. Normal UI and manual refresh bypass it. */
export async function memoTmdbImportDetails(
 scope:string|undefined,language:string,region:string,kind:'movie'|'show',id:string,includeRecommendations:boolean,
 load:()=>Promise<Metadata>
):Promise<Metadata>{
 const owner=jobExecution.getStore(),state=owner&&owners.get(owner);
 if(!state||state.closed||!scope||scope!==state.scope||language!==state.language||region!==state.region||includeRecommendations)return load();
 const entry=state.reservations.get(key(kind,id));if(!entry)return load();
 await assertJobFeaturePolicy();
 const priorMissing=definitiveMisses.get(owner!)?.get(missingKey(scope,language,region,kind,id));if(priorMissing)throw new ProviderHttpError(priorMissing);
 if(entry.missing)throw new ProviderHttpError(entry.missing);
 if(!entry.json&&!entry.pending){
  state.publicLoads++;
  const pending=Promise.resolve().then(load).then(value=>{
   // Metadata here comes straight from the TMDB adapter, before catalogue resolution.
   const json=JSON.stringify(value),bytes=new TextEncoder().encode(json).byteLength;
   entry.json=json;entry.hadSnapshot=true;entry.bytes=bytes;state.bytes+=bytes;state.peakBytes=Math.max(state.peakBytes,state.bytes);
  },error=>{if(missing(error)){entry.missing=error.status as 404|410;rememberMissing(owner!,missingKey(scope,language,region,kind,id),entry.missing);}throw error;});
  entry.pending=pending;
  const release=()=>{if(entry.pending===pending)entry.pending=undefined;};void pending.then(release,release);
 }
 const wasReady=entry.json!==undefined;
 if(entry.pending)await entry.pending;
 await assertJobFeaturePolicy();
 if(wasReady){entry.applicationReads++;state.applicationHits++;}
 if(entry.missing)throw new ProviderHttpError(entry.missing);
 if(!entry.json)throw new Error('A public metadata reservation completed without its snapshot.');
 return JSON.parse(entry.json) as Metadata;
}

/** Exposed only inside this isolated experiment so no-DB tests can exercise the window. */
export function openPreparedTmdbWindow(plans:readonly Target[],adapter:Adapter,language='en-US',region='GB'):ImportWindow{
 const owner=jobExecution.getStore();if(!owner||!adapter.cacheScope||!plans.length)return noop;
 const state:State={closed:false,scope:adapter.cacheScope,language,region,adapter,plans:[...plans].sort((a,b)=>a.firstUse-b.firstUse),next:0,reservations:new Map(),started:[],bytes:0,peakBytes:0,peakReservations:0,publicLoads:0,applicationHits:0};
 owners.set(owner,state);
 const pump=()=>{
  while(!state.closed&&state.next<state.plans.length&&state.reservations.size<maxReservations&&state.bytes<softByteWatermark){
   const target=state.plans[state.next++],entry:Reservation={target,bytes:0,applicationReads:0};
   const priorMissing=definitiveMisses.get(owner)?.get(missingKey(state.scope,language,region,target.kind,target.id));if(priorMissing)entry.missing=priorMissing;
   state.reservations.set(key(target.kind,target.id),entry);state.started.push(entry);state.peakReservations=Math.max(state.peakReservations,state.reservations.size);
   entry.task=adapter.details(target.kind,target.id,false).then(()=>{},error=>{entry.failure=error;});
  }
 };
 pump();
 return {
  async before(index){
   const target=state.plans.find(plan=>plan.firstUse===index);if(!target)return;
   pump();const entry=state.reservations.get(key(target.kind,target.id));
   if(!entry)throw new Error('Public metadata lookahead did not reserve the current record.');
   await entry.task;if(entry.failure&&!missing(entry.failure))throw entry.failure;
  },
  after(index){
   for(const [id,entry]of state.reservations)if(entry.target.firstUse===index){state.reservations.delete(id);state.bytes-=entry.bytes;entry.json=undefined;entry.bytes=0;}
   pump();
  },
  async close(reason='done'){
   state.closed=true;await Promise.all(state.started.map(entry=>entry.task));
   if(owners.get(owner)===state)owners.delete(owner);
   const symbol=Symbol.for('coast.cold-public-prefetch.metrics'),shared=globalThis as typeof globalThis&{[symbol]?:unknown[]};
   (shared[symbol]??=[]).push({reason,publicLoads:state.publicLoads,applicationHits:state.applicationHits,peakReservations:state.peakReservations,peakNormalizedBytes:state.peakBytes,softByteWatermark,unusedPrefetched:state.started.filter(entry=>entry.hadSnapshot&&entry.applicationReads===0).length,missingPrefetched:state.started.filter(entry=>entry.missing).length});
   state.reservations.clear();state.bytes=0;
  },
 };
}

/** Read-only eligibility hints drive speculative public reads. Application rechecks IDs and permissions. */
export async function openTmdbImportWindow(records:readonly TraktRecord[]):Promise<ImportWindow>{
 if(!jobExecution.getStore()||!records.length)return noop;
 const db=getDb(),entries=records.map((record,index)=>({record,index,entry:traktEntry(record)})).filter(row=>row.entry!=null);
 if(!entries.length)return noop;
 const traktIds=[...new Set(entries.flatMap(({record,entry})=>[String(entry!.item.ids.trakt),...(record.show?[String(record.show.ids.trakt)]:[])]))];
 const known=await db.select({kind:externalIds.mediaKind,id:externalIds.externalId}).from(externalIds)
  .innerJoin(media,eq(media.id,externalIds.mediaId)).where(and(eq(externalIds.provider,'trakt'),eq(media.catalogueExcluded,false),inArray(externalIds.externalId,traktIds)));
 const knownKeys=new Set(known.map(row=>`${row.kind}:${row.id}`));
 const targets=new Map<string,Target&{imdb?:string}>();
 for(const {record,index,entry:present}of entries){
  const entry=present!;if(knownKeys.has(`${entry.kind}:${entry.item.ids.trakt}`))continue;
  const child=entry.kind==='episode'||entry.kind==='season';if(child&&(!record.show||knownKeys.has(`show:${record.show.ids.trakt}`)))continue;
  const kind=child?'show':entry.kind;if(kind!=='movie'&&kind!=='show')continue;
  const item=child?record.show!:entry.item,id=item.ids.tmdb==null?undefined:String(item.ids.tmdb);
  // External-ID fallback stays serial. It needs no speculative identity selection.
  if(!id||!/^\d+$/.test(id))continue;
  const targetKey=key(kind,id);if(!targets.has(targetKey))targets.set(targetKey,{kind,id,firstUse:index,imdb:item.ids.imdb??undefined});
 }
 if(!targets.size)return noop;
 const movieIds=[...targets.values()].filter(row=>row.kind==='movie').map(row=>row.id);
 if(movieIds.length){
  const complete=await db.select({id:externalIds.externalId,refreshed:sql<string|null>`${metadataSnapshots.raw}->>'detailsUpdatedAt'`,imdb:sql<string|null>`${metadataSnapshots.raw}->'externalIds'->>'imdb'`})
   .from(externalIds).innerJoin(media,eq(media.id,externalIds.mediaId)).innerJoin(metadataSnapshots,eq(metadataSnapshots.mediaId,media.id))
   .where(and(eq(externalIds.provider,'tmdb'),eq(externalIds.mediaKind,'movie'),inArray(externalIds.externalId,movieIds),eq(media.catalogueExcluded,false),eq(metadataSnapshots.provider,'tmdb'),
    isNull(metadataSnapshots.instanceId),eq(metadataSnapshots.language,'en-US'),eq(metadataSnapshots.region,'GB'),
    sql`${metadataSnapshots.raw}->>'externalId'=${externalIds.externalId}`,sql`${metadataSnapshots.raw}->'detailLoaded'='true'::jsonb`,sql`${metadataSnapshots.raw}->'detailVersion'='3'::jsonb`));
  for(const row of complete){const target=targets.get(key('movie',row.id));if(target&&row.refreshed&&Date.now()-Date.parse(row.refreshed)<7*86400000&&(!target.imdb||row.imdb===target.imdb))targets.delete(key('movie',row.id));}
 }
 if(!targets.size)return noop;
 const {getTmdb}=await import('./connection.server');const adapter=await getTmdb();if(!adapter)return noop;
 return openPreparedTmdbWindow([...targets.values()],adapter);
}

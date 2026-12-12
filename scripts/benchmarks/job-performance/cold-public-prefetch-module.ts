/** RESEARCH ONLY. Copied into an isolated snapshot by cold-public-prefetch-candidate.ts.
 * Cache provider JSON, never canonical UUIDs or resolved matches. */
import {and,eq,inArray,isNull,sql} from 'drizzle-orm';
import {getDb} from '#lib/server/db/index.js';
import {externalIds,media,metadataSnapshots} from '#lib/server/db/schema.js';
import {jobExecution,assertJobFeaturePolicy} from '#lib/server/queue/execution.js';
import {ProviderHttpError} from '#lib/server/security/provider-fetch.js';
import {mapConcurrent} from '#lib/server/utils/async.js';
import type {ProviderTransport} from '#lib/providers/contracts.js';
import type {TraktRecord} from '#lib/providers/trakt/adapter.server.js';
import {traktEntry} from '#lib/sync/trakt-identity.server.js';

type Entry={json:string;bytes:number}|{missing:404|410;bytes:0};
type State={values:Map<string,Entry>;pending:Map<string,Promise<Entry>>;bytes:number};
const owners=new WeakMap<object,State>();
const maxEntries=64,maxTotalBytes=8*1024**2,maxEntryBytes=2*1024**2;
function state(){
 const owner=jobExecution.getStore();if(!owner)return;
 let current=owners.get(owner);if(!current){current={values:new Map(),pending:new Map(),bytes:0};owners.set(owner,current);}
 return current;
}
function store(current:State,key:string,value:Entry){
 const prior=current.values.get(key);if(prior)current.bytes-=prior.bytes;
 current.values.delete(key);current.values.set(key,value);current.bytes+=value.bytes;
 while(current.values.size>maxEntries||current.bytes>maxTotalBytes){const first=current.values.keys().next().value!;current.bytes-=current.values.get(first)!.bytes;current.values.delete(first);}
}
function consume(value:Entry){if('missing'in value)throw new ProviderHttpError(value.missing);return JSON.parse(value.json);}
/** Only public GET payloads; the credential-specific scope is a hash, never a credential. */
export function memoTmdbImportReads(request:ProviderTransport,scope:string,language:string,region:string):ProviderTransport{
 return async(path,init={})=>{
  const current=state(),url=new URL(path,'https://tmdb-public.invalid');
  const publicPath=/^\/3\/(?:movie\/\d+|tv\/\d+(?:\/season\/\d+)?|find\/(?:tt\d+|\d+))$/.test(url.pathname);
  if(!current||!publicPath||(init.method??'GET').toUpperCase()!=='GET'||init.body!=null||[...new Headers(init.headers)].length)return request(path,init);
  init.signal?.throwIfAborted();await assertJobFeaturePolicy();
  url.searchParams.delete('api_key');
  const key=JSON.stringify([scope,language,region,url.pathname+url.search]);
  const cached=current.values.get(key);if(cached)return consume(cached);
  let pending=current.pending.get(key);
  if(!pending){
   pending=Promise.resolve().then(async()=>{
    try{
     const value=await request(path,init),json=JSON.stringify(value),bytes=new TextEncoder().encode(json).byteLength;
     const entry={json,bytes};if(bytes<=maxEntryBytes)store(current,key,entry);
     return entry;
    }catch(error){
     if(error instanceof ProviderHttpError&&(error.status===404||error.status===410)){
      const entry:Entry={missing:error.status,bytes:0};store(current,key,entry);return entry;
     }
     throw error;
    }
   });
   current.pending.set(key,pending);
   const owned=pending;const release=()=>{if(current.pending.get(key)===owned)current.pending.delete(key);};
   void pending.then(release,release);
  }
  const value=await pending;init.signal?.throwIfAborted();await assertJobFeaturePolicy();return consume(value);
 };
}

/** Read-only eligibility hints control speculative public reads, never application identity. */
export async function prepareTmdbImportBatch(records:readonly TraktRecord[]){
 const db=getDb(),entries=records.map(record=>({record,entry:traktEntry(record)})).filter(row=>row.entry!=null);
 if(!entries.length)return;
 const traktIds=[...new Set(entries.flatMap(({record,entry})=>[String(entry!.item.ids.trakt),...(record.show?[String(record.show.ids.trakt)]:[])]))];
 const known=await db.select({kind:externalIds.mediaKind,id:externalIds.externalId}).from(externalIds)
  .innerJoin(media,eq(media.id,externalIds.mediaId)).where(and(eq(externalIds.provider,'trakt'),eq(media.catalogueExcluded,false),inArray(externalIds.externalId,traktIds)));
 const knownKeys=new Set(known.map(row=>`${row.kind}:${row.id}`));
 const targets=new Map<string,{kind:'movie'|'show';ids:Record<string,unknown>}>();
 for(const {record,entry:present}of entries){
  const entry=present!;if(knownKeys.has(`${entry.kind}:${entry.item.ids.trakt}`))continue;
  const child=entry.kind==='episode'||entry.kind==='season';if(child&&(!record.show||knownKeys.has(`show:${record.show.ids.trakt}`)))continue;
  const kind=child?'show':entry.kind;if(kind!=='movie'&&kind!=='show')continue;
  const item=child?record.show!:entry.item,ids=item.ids as Record<string,unknown>;
  const tmdb=ids.tmdb==null?undefined:String(ids.tmdb);
  const key=tmdb?`${kind}:tmdb:${tmdb}`:JSON.stringify([kind,ids.imdb,ids.tvdb]);
  targets.set(key,{kind,ids});
 }
 if(!targets.size)return;
 const movieIds=[...new Set([...targets.values()].filter(row=>row.kind==='movie'&&row.ids.tmdb!=null).map(row=>String(row.ids.tmdb)))];
 if(movieIds.length){
  // Mirrors the current resolver's public movie-completeness eligibility only.
  // UUIDs are neither selected nor retained; actual application rechecks all IDs.
  const complete=await db.select({id:externalIds.externalId,refreshed:sql<string|null>`${metadataSnapshots.raw}->>'detailsUpdatedAt'`,imdb:sql<string|null>`${metadataSnapshots.raw}->'externalIds'->>'imdb'`})
   .from(externalIds).innerJoin(media,eq(media.id,externalIds.mediaId)).innerJoin(metadataSnapshots,eq(metadataSnapshots.mediaId,media.id))
   .where(and(eq(externalIds.provider,'tmdb'),eq(externalIds.mediaKind,'movie'),inArray(externalIds.externalId,movieIds),eq(media.catalogueExcluded,false),eq(metadataSnapshots.provider,'tmdb'),
    isNull(metadataSnapshots.instanceId),eq(metadataSnapshots.language,'en-US'),eq(metadataSnapshots.region,'GB'),
    sql`${metadataSnapshots.raw}->>'externalId'=${externalIds.externalId}`,sql`${metadataSnapshots.raw}->'detailLoaded'='true'::jsonb`,sql`${metadataSnapshots.raw}->'detailVersion'='3'::jsonb`));
  for(const row of complete){
   const key=`movie:tmdb:${row.id}`,target=targets.get(key);
   if(target&&row.refreshed&&Date.now()-Date.parse(row.refreshed)<7*86400000&&(!target.ids.imdb||row.imdb===target.ids.imdb))targets.delete(key);
  }
 }
 if(!targets.size)return;
 const {getTmdb}=await import('./connection.server');const adapter=await getTmdb();if(!adapter)return;
 await mapConcurrent([...targets.values()],4,async target=>{
  try{
   if(target.ids.tmdb!=null){if(/^\d+$/.test(String(target.ids.tmdb)))await adapter.details(target.kind,String(target.ids.tmdb),false);return;}
   const matches=new Set<string>();
   for(const source of ['imdb','tvdb'] as const){
    const value=target.ids[source];if(value==null)continue;const id=String(value);
    if(!(source==='imdb'?/^tt\d+$/:/^\d+$/).test(id))continue;
    for(const found of await adapter.findExternalId(source,id,target.kind))matches.add(found.id);
   }
   if(matches.size===1)await adapter.details(target.kind,[...matches][0],false);
  }catch(error){if(!(error instanceof ProviderHttpError)||![404,410].includes(error.status))throw error;}
 });
}

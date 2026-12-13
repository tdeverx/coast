/** Synthetic remote responses; actual staged Trakt matching, TMDB mapping and Coast commits.
 * Run only through cold-matrix.ts against a fresh disposable database. */
import {mock} from 'bun:test';
import {AsyncLocalStorage} from 'node:async_hooks';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const input=JSON.parse(process.argv[2]??'{}');
const target=new URL(process.env.DATABASE_URL??'');
if(!/^\/coast_job_bench_[a-f0-9]+$/.test(target.pathname)||!['localhost','127.0.0.1','[::1]'].includes(target.hostname))throw new Error('Use a dedicated disposable cold benchmark database.');
const root=resolve(input.sourceRoot??resolve(import.meta.dir,'../../..'));
const load=(file:string)=>import(pathToFileURL(resolve(root,file)).href);
const probeContext=new AsyncLocalStorage<boolean>();
const phaseContext=new AsyncLocalStorage<string>();
const functionSpans=new Map<string,{calls:number;inclusiveMs:number}>(),queryPhases=new Map<string,{queries:number;clientObservedMs:number}>();
(globalThis as any).__coastColdSpan=async(name:string,work:()=>Promise<unknown>)=>{
 const started=performance.now(),count=measuring;
 try{return await phaseContext.run(name,work);}
 finally{if(count){const row=functionSpans.get(name)??{calls:0,inclusiveMs:0};row.calls++;row.inclusiveMs+=performance.now()-started;functionSpans.set(name,row);}}
};
let measuring=false,queryCount=0,queryMs=0,transactionCount=0,measureStart=0,firstUsableMs:number|null=null;const sqlShapes=new Map<string,number>();
function observeQuery(query:any,shape:string):any {
 let observed:any;
 return new Proxy(query,{
  get(target,key){
   if(key==='values')return(...args:any[])=>observeQuery(target.values(...args),shape);
   if(key==='then')return(fulfilled:any,rejected:any)=>{
    if(!observed){
     const start=performance.now(),count=measuring&&!probeContext.getStore(),phase=phaseContext.getStore()??'staging-or-import';
     if(count){queryCount++;const label=shape.replace(/\s+/g,' ').slice(0,160);sqlShapes.set(label,(sqlShapes.get(label)??0)+1);}
     observed=Promise.resolve(target).finally(()=>{if(count){const elapsed=performance.now()-start;queryMs+=elapsed;const row=queryPhases.get(phase)??{queries:0,clientObservedMs:0};row.queries++;row.clientObservedMs+=elapsed;queryPhases.set(phase,row);}});
    }
    return observed.then(fulfilled,rejected);
   };
   const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value;
  }
 });
}
const wrappedClients=new WeakMap<object,any>();
function observeSql(client:any):any {
 if(wrappedClients.has(client))return wrappedClients.get(client);
 const wrapped=new Proxy(client,{
  apply(target,_receiver,args){const shape=Array.isArray(args[0])?args[0].join('$'):String(args[0]);return observeQuery(Reflect.apply(target,target,args),shape);},
  get(target,key){
   if(key==='unsafe')return(text:string,...args:any[])=>observeQuery(target.unsafe(text,...args),text);
   const value=Reflect.get(target,key,target);
   if(key==='begin'||key==='reserve')return(...args:any[])=>{if(key==='begin'&&measuring&&!probeContext.getStore())transactionCount++;return Reflect.apply(value,target,args.map(arg=>typeof arg==='function'?(tx:any)=>arg(observeSql(tx)):arg));};
   return typeof value==='function'?value.bind(target):value;
  }
 });
 wrappedClients.set(client,wrapped);return wrapped;
}
const native=new Bun.SQL(target.toString(),{max:10,idleTimeout:0,connection:{jit:'off'}});
(globalThis as any)[Symbol.for('coast.database.pool')]=observeSql(native);
const network=await load('src/lib/server/security/provider-fetch.ts');
const transport=network.createProviderTransport;
mock.module(resolve(root,'src/lib/server/security/provider-fetch.ts'),()=>({...network,createProviderTransport:(config:any)=>transport(config.provider==='tmdb'?{...config,baseUrl:'https://1.1.1.1:8847',allowedPorts:[8847]}:config)}));
const {encryptCredential}=await load('src/lib/server/security/credentials.ts');
const {getDb,getSql,closeDb}=await load('src/lib/server/db/index.ts');
const s=await load('src/lib/server/db/schema.ts');
const {importTraktFromAdapter}=await load('src/lib/sync/trakt-import.server.ts');
const groupedImport=input.groupMode?(await load('src/lib/sync/grouped-import-experiment.server.ts')).runGroupedTraktImport:null;
const {TraktAdapter}=await load('src/lib/providers/trakt/adapter.server.ts');
const {jobExecution,JobYield}=await load('src/lib/server/queue/execution.ts');
const db=getDb(),sql=getSql();
const [user]=await db.insert(s.users).values({username:'cold-benchmark',role:'admin'}).returning();
const [instance]=await db.insert(s.providerInstances).values({provider:'trakt',name:'Synthetic Trakt',baseUrl:'https://trakt.fixture.invalid'}).returning();
const largeCombined = input.workload === 'combined-large';
const combined = input.workload === 'combined' || largeCombined;
const combinedCount = largeCombined ? 1200 : 24;
const crossCategory=combined || input.workload==='show-activity';
const sync={history:input.workload!=='progress-no-runtime',progress:combined || input.workload==='progress-no-runtime',collection:crossCategory,ratings:crossCategory,watchlist:crossCategory,lists:combined,scrobble:false,trackingStatus:false,rewatch:false};
const [connection]=await db.insert(s.providerConnections).values({userId:user.id,instanceId:instance.id,externalUserId:'synthetic-only',status:'connected',settings:{traktSync:{import:sync,export:{}}}}).returning();
await db.insert(s.providerInstances).values({provider:'tmdb',name:'Synthetic TMDB',baseUrl:'https://api.themoviedb.org',credentials:await encryptCredential(JSON.stringify({accessToken:'synthetic-only'})),enabled:true});
const base=1800000000,records:any[]=[],movieCount=input.workload==='many-movies'?48:['movies','imdb-only','activity-during-apply'].includes(input.workload)?12:1;
const seasonCount=largeCombined?combinedCount/12:input.workload==='wide-show'?30:input.workload==='large-show'?Math.ceil(Number(input.episodeCount??400)/12):2;
const date=(i:number)=>new Date(Date.UTC(2024,0,1+i,12)).toISOString();
const episode=(season:number,n:number)=>({id:base+1000+season*100+n,name:'Episode '+n,season_number:season,episode_number:n,runtime:input.workload==='progress-no-runtime'?undefined:42,air_date:'2020-01-01'});
if(['show','show-activity','combined','combined-large','wide-show','large-show','mixed-show','progress-no-runtime','missing-parent'].includes(input.workload)){
 for(let i=0;i<(input.workload==='large-show'?Number(input.episodeCount??400):input.workload==='progress-no-runtime'?1:input.workload==='mixed-show'?3:combinedCount);i++){const season=1+Math.floor(i/12),n=i%12+1;records.push({id:i+1,watched_at:date(i),action:'watch',show:{title:'New show',ids:{trakt:base,tmdb:base,tvdb:base+1}},episode:{title:'Episode '+n,season,number:n,runtime:42,ids:{trakt:base+2000+i,tmdb:episode(season,n).id}}});}
}else{
 const count=['repeated','many-movies'].includes(input.workload)?48:12;
 for(let i=0;i<count;i++){
  const slot=['movies','many-movies','imdb-only','activity-during-apply'].includes(input.workload)?i:0;
  const ids:any={trakt:base+slot};
  if(input.workload==='imdb-only'||input.workload==='ambiguous')ids.imdb='tt'+(base+slot);
  else ids.tmdb=base+slot;
  records.push({id:i+1,watched_at:date(i),action:'watch',movie:{title:'New movie '+slot,runtime:110,ids}});
 }
}
if(input.workload==='progress-no-runtime')for(const record of records){record.progress=50;record.paused_at=record.watched_at;delete record.watched_at;}
const cast=Array.from({length:40},(_,i)=>({id:base+10000+i,name:'Actor '+i,character:'Character '+i,profile_path:'/actor.png'}));
const crew=Array.from({length:12},(_,i)=>({id:base+11000+i,name:'Crew '+i,job:i<3?'Director':'Writer'}));
const common={genres:[{name:'Drama'},{name:'Comedy'},{name:'Adventure'}],credits:{cast,crew},keywords:{keywords:Array.from({length:25},(_,i)=>({id:base+12000+i,name:'Tag '+i}))},poster_path:'/poster.png',backdrop_path:'/backdrop.png',original_language:'en'};
let providerCalls=0,providerMs=0,activeProviders=0,peakProviders=0;const endpoints=new Map<string,number>(),providerStarts:number[]=[];
let activityAdvanced=false;
const originalFetch=globalThis.fetch;
globalThis.fetch=Object.assign(async(raw:any,init?:RequestInit)=>{
 const url=new URL(String(raw));
 if(url.hostname!=='1.1.1.1'||url.port!=='8847'||(init?.method??'GET').toUpperCase()!=='GET')throw new Error('Benchmark attempted an unexpected external request.');
 if(input.workload==='activity-during-apply'&&!activityAdvanced){activityAdvanced=true;records.push({...records[0],id:records.length+1,watched_at:date(records.length+1)});}
 providerCalls++;activeProviders++;peakProviders=Math.max(peakProviders,activeProviders);providerStarts.push(performance.now());endpoints.set(url.pathname,(endpoints.get(url.pathname)??0)+1);
 const started=performance.now();await Bun.sleep(input.latencyMs??80);providerMs+=performance.now()-started;activeProviders--;
 if(['missing','missing-parent'].includes(input.workload))return Response.json({status_message:'not found'},{status:404});
 const find=url.pathname.match(/^\/3\/find\/tt(\d+)$/);
 if(input.workload==='mixed-show'&&url.pathname===`/3/tv/${base}/season/1`){return Response.json({id:base+3001,season_number:1,name:'Season 1',episodes:[episode(1,1),episode(1,3)]});}
 if(find){const id=Number(find[1]);return Response.json({movie_results:input.workload==='ambiguous'?[{id},{id:id+1}]:[{id}]});}
 const movie=url.pathname.match(/^\/3\/movie\/(\d+)$/);
 if(movie){const id=Number(movie[1]);return Response.json({...common,id,title:'New movie '+(id-base),runtime:110,external_ids:{imdb_id:'tt'+id}});}
 const show=url.pathname.match(/^\/3\/tv\/(\d+)$/);
 if(show){
  const appended:Record<string,unknown>={};
  const keys=url.searchParams.get("append_to_response")?.split(",")??[];
  if(keys.length>20)throw new Error("Too many TMDB append paths");
  for(const key of keys){
   const parts=key.match(/^season\/(\d+)(\/credits)?$/); if(!parts)continue;
   const n=Number(parts[1]);
   if(input.workload==="mixed-show")continue;
   appended[key]=parts[2]?{cast:[],crew:[]}:{season_number:n,name:"Season "+n,episodes:Array.from({length:12},(_,i)=>episode(n,i+1))};
  }
  return Response.json({...appended,...common,id:base,name:'New show',number_of_seasons:seasonCount,number_of_episodes:seasonCount*12,external_ids:{tvdb_id:base+1},seasons:Array.from({length:seasonCount},(_,i)=>({id:base+3000+i,season_number:i+1,name:'Season '+(i+1)}))});
 }
 const season=url.pathname.match(/^\/3\/tv\/\d+\/season\/(\d+)$/);
 if(season){const n=Number(season[1]);return Response.json({id:base+3000+n,season_number:n,name:'Season '+n,episodes:Array.from({length:12},(_,i)=>episode(n,i+1))});}
 throw new Error('Unexpected TMDB endpoint '+url.pathname);
},{preconnect:originalFetch.preconnect});
if(input.workload==='preexisting-complete'){
 const {importTmdb}=await load('src/lib/catalogue/service.server.ts');
 await importTmdb('movie',String(base),{includeRecommendations:false});
}
if(input.workload==='preexisting-shell'){
 const {ingestMetadata}=await load('src/lib/catalogue/service.server.ts');
 await ingestMetadata({provider:'tmdb',externalId:String(base),kind:'movie',title:'New movie 0'});
}
let traktReads=0,yields=0;
const adapter=new TraktAdapter(async(path:string,init?:RequestInit)=>{
 if((init?.method??'GET')!=='GET')throw new Error('Trakt benchmark write blocked.');
 traktReads++;const url=new URL(path,'https://trakt.fixture.invalid');
 const original='2024-01-01T00:00:00Z';
 if(combined && url.pathname==='/sync/last_activities'){
  const stamp=activityAdvanced?'2025-02-02T00:00:00Z':original;
  const stats={watched_at:stamp,paused_at:original,watchlisted_at:original,rated_at:stamp,collected_at:original};
  return {all:stamp,movies:stats,shows:stats,seasons:stats,episodes:stats,watchlist:{updated_at:original},lists:{updated_at:original},collaborations:{updated_at:original}};
 }
 if(url.pathname==='/sync/last_activities'){const stamp=activityAdvanced?'2024-02-02T00:00:00Z':'2024-01-01T00:00:00Z';return {all:stamp,movies:{watched_at:stamp,paused_at:stamp},episodes:{watched_at:stamp,paused_at:stamp}};}
 if(crossCategory){
  if(url.pathname==='/sync/collection/movies')return [];
  const offset=(Number(url.searchParams.get('page'))-1)*100;
  const activities=records.slice(0,combinedCount).map(({show,episode})=>({show,episode}));
  if(combined && url.pathname==='/sync/playback')return [{...activities[2],progress:25,paused_at:date(26)}];
  if(combined && url.pathname==='/users/me/lists')return [1,2].map(n=>({name:'Test '+n,ids:{slug:'test-'+n,trakt:n}}));
  if(combined && url.pathname.startsWith('/users/me/lists/'))return (url.pathname.includes('/1/')?activities.slice().reverse():activities.slice(0,10)).slice(offset,offset+100);
  if(url.pathname==='/sync/collection/episodes')return activities.slice(offset,offset+100).map((item,i)=>({...item,collected_at:date(offset+i)}));
  if(url.pathname==='/sync/ratings')return activities.slice(0,6).map((item,i)=>({...item,rated_at:date(i),rating:activityAdvanced && i===0 ? 3 : 10-i}));
  if(url.pathname==='/sync/watchlist')return activities.slice(-2).map((item,i)=>({...item,listed_at:date(i)}));
 }
 if(url.pathname==='/sync/playback')return Number(url.searchParams.get('page'))===1?records:[];
 if(url.pathname==='/sync/history'){
   const page=Number(url.searchParams.get('page')),limit=Number(url.searchParams.get('limit')??100);
   return records.slice((page-1)*limit,page*limit);
 }
 throw new Error('Unexpected Trakt endpoint '+url.pathname);
},'fixture-client');
async function runImport(phase:string){
 const purpose = phase === 'cold' && process.env.COAST_COLD_MANUAL !== '1' ? 'bootstrap'
   : phase === 'cold' || phase === 'warm' ? 'manual' : 'scheduled';
 const [job]=await db.insert(s.outboxActions).values({userId:user.id,connectionId:connection.id,accountGeneration:connection.accountGeneration,kind:'trakt.import',state:'running',attempts:1,payload:{_jobPurpose:purpose}}).returning();
 for(let chunk=0;chunk<500;chunk++){
  try{return await jobExecution.run({id:job.id,attempts:1,purpose,started:performance.now(),checkpoints:0},()=>groupedImport?groupedImport(user.id,connection.id,{adapter,sync,accountGeneration:connection.accountGeneration},input.groupMode):importTraktFromAdapter(user.id,connection.id,{adapter,sync}));}
  catch(error){if(!(error instanceof JobYield))throw error;yields++;}
 }
 throw new Error('Import did not finish within bounded chunks.');
}
const probes:number[]=[];let probing=true,peakRss=process.memoryUsage().rss,maxLoopLag=0,last=performance.now();
const timer=setInterval(()=>{const now=performance.now();maxLoopLag=Math.max(maxLoopLag,now-last-20);last=now;peakRss=Math.max(peakRss,process.memoryUsage().rss);},20);
const probe=probeContext.run(true,async()=>{while(probing){const started=performance.now();const [ready]=await sql`select exists(select 1 from tracking_events where action='watch' and applied) as ready`;if(measuring&&firstUsableMs===null&&ready.ready)firstUsableMs=performance.now()-measureStart;probes.push(performance.now()-started);await Bun.sleep(25);}});
const measurements:any[]=[];
try{
 for (const phase of combined ? ['cold','warm','unchanged','edited','steady'] : ['cold','warm']) {
  if (phase === 'edited') {
   activityAdvanced=true;
   records.push({...records[0],id:records.length+1,watched_at:date(records.length+1)});
  }
  providerCalls=0;providerMs=0;peakProviders=0;endpoints.clear();providerStarts.length=0;queryCount=0;queryMs=0;transactionCount=0;firstUsableMs=null;sqlShapes.clear();traktReads=0;yields=0;functionSpans.clear();queryPhases.clear();(globalThis as any)[Symbol.for('coast.cold-public-prefetch.metrics')]=[];
  const start=performance.now(),cpu=process.cpuUsage();measureStart=start;measuring=true;
  const outcome=await runImport(phase);measuring=false;
  const used=process.cpuUsage(cpu),elapsedMs=performance.now()-start;
  const [counts]=await sql`select (select count(*)::int from tracking_events where action='watch' and applied) as watches,(select count(*)::int from media) as media,(select count(*)::int from trakt_catalogue_issues) as issues,(select count(*)::int from outbox_actions where kind <> 'trakt.import') as outbound,(select count(*)::int from watch_provider_links where watch_id is not null) as "linkedWatches",(select coalesce(sum(restarts),0)::int from trakt_import_stages) as "censusRestarts"`;
  const expected=['missing','missing-parent','ambiguous','progress-no-runtime'].includes(input.workload)?0:input.workload==='mixed-show'?2:records.length;
  const expectedMedia=['missing','missing-parent','ambiguous'].includes(input.workload)?0:['show','show-activity','combined','combined-large','wide-show','large-show','mixed-show','progress-no-runtime'].includes(input.workload)?1+seasonCount+seasonCount*12-(input.workload==='mixed-show'?10:0):movieCount;
  if(counts.watches!==expected||counts.linkedWatches!==expected||counts.media!==expectedMedia||counts.outbound!==0)throw new Error('History or outbound invariant failed: '+JSON.stringify(counts));
  const facts=await sql`select m.kind,m.title,e.action,regexp_replace(e.source_event_id,'^[^:]+:','') as source_event_id,e.occurred_at,e.rewatch,e.applied from tracking_events e join media m on m.id=e.media_id order by m.kind,m.title,e.action,source_event_id,e.occurred_at`;
  const states=await sql`select m.kind,m.title,(select string_agg(x.external_id,',' order by x.external_id) from external_ids x where x.media_id=m.id and x.provider='tmdb' and x.media_kind=m.kind) as tmdb_id,t.watched,t.play_count,t.position_seconds,t.watchlist,t.favourite,t.collected,t.paused,t.dropped,t.completed_episodes,t.total_episodes,t.last_watched_at from tracking_state t join media m on m.id=t.media_id order by m.kind,m.title,tmdb_id`;
  if(crossCategory){
   const [totals]=await sql`select (select count(*)::int from ratings) as ratings,(select count(*)::int from tracking_state where collected) as collected,(select count(*)::int from tracking_state where watchlist) as listed`;
   if(totals.ratings!==6||totals.collected!==combinedCount||totals.listed!==2)throw new Error('Cross-category records missing: '+JSON.stringify(totals));
  }
  if (combined) {
   const ordered = await sql`select l.external_id, x.external_id as episode from lists l join list_items i on i.list_id=l.id
     join external_ids x on x.media_id=i.media_id and x.provider='trakt' order by l.external_id,i.position`;
   const expectedOrder = [...records.slice(0,combinedCount).reverse(), ...records.slice(0,10)];
   if (ordered.some((row,i)=>row.episode!==String(expectedOrder[i].episode.ids.trakt))) throw new Error('List position mismatch');
   const [rating]=await sql`select r.value from ratings r join external_ids x on r.media_id=x.media_id
     where x.provider='trakt' and x.external_id=${String(records[0].episode.ids.trakt)}`;
   if(Number(rating?.value)!==(activityAdvanced ? 1.5 : 5)) throw new Error('Rating mismatch');
   const [facts]=await sql`select (select count(*) from list_items)::int as members,
     (select count(*) from tracking_state where position_seconds=630)::int as resumed`;
   if (facts.members !== combinedCount + 10 || !facts.resumed) throw new Error('Missing list or progress observations: '+JSON.stringify(facts));
  }
  const snapshots=await sql`select provider,count(*)::int as rows from metadata_snapshots group by provider order by provider`;
  const snapshotStatements=[...sqlShapes].filter(([shape])=>shape.includes('metadata_snapshots')).map(([shape,count])=>({operation:shape.trim().split(' ',1)[0],shape,count}));
  const identities=await sql`select m.kind,m.title,e.provider,e.external_id,e.media_kind from external_ids e join media m on m.id=e.media_id order by m.kind,m.title,e.provider,e.external_id`;
  const links=await sql`select l.reference,l.trakt_action,regexp_replace(e.source_event_id,'^[^:]+:','') as source_event_id from watch_provider_links l join tracking_events e on e.id=l.watch_id order by l.reference`;
  const values=await sql`select x.external_id,x.media_kind,v.category,v.remote,v.agreed,v.conflict from sync_values v join external_ids x on x.media_id=v.media_id and x.provider='tmdb' order by x.media_kind,x.external_id,v.category`;
  const bulkRows=((globalThis as any)[Symbol.for('coast.grouped.metrics')]??[]).filter((entry:any)=>entry.phase==='bulk-private').reduce((sum:number,e:any)=>sum+e.observations,0);
  (globalThis as any)[Symbol.for('coast.grouped.metrics')]=[];
  measurements.push({phase,bulkRows,linkFingerprint:Bun.hash(JSON.stringify(links)).toString(),valueFingerprint:Bun.hash(JSON.stringify(values)).toString(),elapsedMs,transactionCount,firstUsableMs,snapshots,snapshotStatements,stateRows:states,factFingerprint:Bun.hash(JSON.stringify(facts)).toString(),stateFingerprint:Bun.hash(JSON.stringify(states)).toString(),identityFingerprint:Bun.hash(JSON.stringify(identities)).toString(),cpuMs:(used.user+used.system)/1000,queryCount,clientObservedQueryMs:queryMs,providerCalls,providerOperationMs:providerMs,peakProviderInflight:peakProviders,minProviderStartGapMs:providerStarts.length>1?Math.min(...providerStarts.slice(1).map((value,i)=>value-providerStarts[i])):null,traktReads,yields,outcome,counts,endpoints:Object.fromEntries(endpoints),publicPrefetchWindows:(globalThis as any)[Symbol.for('coast.cold-public-prefetch.metrics')],functionSpans:Object.fromEntries(functionSpans),sqlByDeepestFunction:Object.fromEntries(queryPhases),topSqlShapes:[...sqlShapes].sort((a,b)=>b[1]-a[1]).slice(0,12)});
 }
}finally{measuring=false;probing=false;await probe;clearInterval(timer);globalThis.fetch=originalFetch;await closeDb({timeout:2});}
probes.sort((a,b)=>a-b);
console.log(JSON.stringify({...input,records:records.length,uniqueMovieCount:movieCount,queueDriver:'Valid running lease; direct immediate resume of staged import. Scheduler claiming/advisory account lane and poll delays excluded.',latencyBoundary:'Synthetic public TMDB responses, actual secure provider queue, adapter, matcher, durable staging and history reconciliation. Trakt reads are synthetic and unpaced. Client query time includes driver/pool wait; observed query calls exclude native driver-internal BEGIN/COMMIT. Nested/concurrent timings must not be summed into elapsed time.',measurements,peakRssBytes:Math.max(peakRss,process.memoryUsage().rss),maxLoopLagMs:Math.max(0,maxLoopLag),foregroundProbeCount:probes.length,foregroundProbeP95Ms:probes[Math.min(probes.length-1,Math.floor(probes.length*.95))]??null}));

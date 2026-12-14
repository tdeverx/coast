import { readFile, writeFile, appendFile, mkdir, rename } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { providerMeter } from './provider-meter';

const controlPath=resolve(process.argv[2]??'');
if(!controlPath.startsWith('/private/tmp/coast-real-cold/'))throw new Error('Use a private prepared cold-import control.');
const control=JSON.parse(await readFile(controlPath,'utf8'));
const url=new URL(control.databaseUrl);
if(url.hostname!=='127.0.0.1'||url.port!=='55433'||!/^\/coast_job_bench_real_(trakt|jellyfin)_[a-f0-9]{32}$/.test(url.pathname))throw new Error('The cold import requires its own dedicated benchmark database.');
if(!['trakt','jellyfin'].includes(control.provider))throw new Error('Unknown benchmark provider.');
const payloadOnly=process.argv.includes('--payload-only');
const followups=process.argv.includes('--followups')||payloadOnly;
if(followups){
  if(control.provider!=='trakt')throw new Error('Follow-ups require the completed Trakt benchmark.');
  const previous=JSON.parse(await readFile(join(control.runDirectory,'progress.json'),'utf8'));
  if(previous.status!=='finished')throw new Error('Finish the full Trakt cold baseline before running these separate follow-ups.');
  control.parentRunDirectory=control.runDirectory;control.runDirectory=join(control.runDirectory,'followups-'+new Date().toISOString().replace(/[^0-9T]/g,''));
  await mkdir(control.runDirectory,{recursive:true,mode:0o700});
}
process.env.DATABASE_URL=control.databaseUrl;
process.env.COAST_DATA_DIR=control.dataDirectory;
const source=(path:string)=>import(pathToFileURL(join(control.source,path)).href);
const started=performance.now(),cpuStarted=process.cpuUsage();
let maxRss=process.memoryUsage().rss,sqlCalls=0,sqlMethods:Record<string,number>={},blockedWrites=0,blockedOrigins=0,additionalTraktPacingMs=0,nextTrakt=0;
let stage='preflight',currentJob='none',lastError:Record<string,unknown>|null=null,finished=false,progressBusy=false,yields=0,attempts=0,retries=0;
const requests:Record<string,{count:number;statuses:Record<string,number>;bytes:number;headerMs:number[];bodyMs:number[];failed:number;rateSamples?:Record<string,unknown>[];errorBodySamples?:Record<string,unknown>[]}>={};
const diagnostic:Record<string,{count:number;durationMs:number[];waitMs:number[];statuses:Record<string,number>}>={};
const spans:Record<string,{count:number;failed:number;totalMs:number;maxMs:number}>={};
const requestKeys=new Map<string,number>();
const captureDirectory=join(control.runDirectory,'capture');await mkdir(captureDirectory,{recursive:true,mode:0o700});
const captures=new Set<Promise<void>>();let captured=0,captureErrors=0,capturedBytes=0,captureWriteMs=0;
function captureResponse(provider:string,key:string,repeat:number,status:number,headers:Headers,chunks:Uint8Array[]) {
  const bytes=Buffer.concat(chunks);const name=provider+'-'+key+'-'+repeat+'.json';const before=performance.now();
  let pending:Promise<void>;pending=writeFile(join(captureDirectory,name),bytes,{mode:0o600}).then(()=>appendFile(join(captureDirectory,'index.jsonl'),JSON.stringify({provider,key,repeat,status,filename:name,decodedBytes:bytes.byteLength,headers:Object.fromEntries([...headers].filter(([key])=>key==='content-type'||key.startsWith('x-pagination-'))),observedAt:new Date().toISOString()})+'\n',{mode:0o600})).then(()=>{captured++;capturedBytes+=bytes.byteLength;}).catch(()=>{captureErrors++;}).finally(()=>{captureWriteMs+=performance.now()-before;captures.delete(pending);});captures.add(pending);
}
const completedJobs:Record<string,unknown>[]=[];
const payloadComparison:Record<string,unknown>[]=[];
let latestHistoryHeaders:Record<string,unknown>={};
const probes:number[]=[];
const backoffs:Record<string,unknown>[]=[];
const median=(xs:number[])=>{const a=[...xs].sort((a,b)=>a-b);return a.length?a[Math.floor(a.length/2)]:null;};
const p95=(xs:number[])=>{const a=[...xs].sort((a,b)=>a-b);return a.length?a[Math.min(a.length-1,Math.floor(a.length*.95))]:null;};
(globalThis as any).__coastRealColdSpan=async(name:string,work:()=>unknown)=>{
  const before=performance.now();let failed=false;
  try{return await work();}catch(error){failed=true;throw error;}
  finally{const elapsed=performance.now()-before;const row=spans[name]??={count:0,failed:0,totalMs:0,maxMs:0};row.count++;row.failed+=Number(failed);row.totalMs+=elapsed;row.maxMs=Math.max(row.maxMs,elapsed);}
};
(globalThis as any).__coastRealColdDiagnostic=(_level:string,event:string,fields:Record<string,any>)=>{
  if(!['provider.complete','provider.failed'].includes(event))return;
  const provider=fields.provider??'unknown';const row=diagnostic[provider]??={count:0,durationMs:[],waitMs:[],statuses:{}};row.count++;
  if(Number.isFinite(fields.durationMs)&&row.durationMs.length<200000)row.durationMs.push(fields.durationMs);
  if(Number.isFinite(fields.providerWaitMs)&&row.waitMs.length<200000)row.waitMs.push(fields.providerWaitMs);
  if(fields.status)row.statuses[String(fields.status)]=(row.statuses[String(fields.status)]??0)+1;
};
const origins=new Set(control.readOnlyOrigins);
const jellyfinOrigin=control.provider==='jellyfin' ? process.env.COAST_BENCH_JELLYFIN_ORIGIN : undefined;
if(control.provider==='jellyfin' && (!jellyfinOrigin || jellyfinOrigin!==control.jellyfinOrigin || !origins.has(jellyfinOrigin)))
  throw new Error('The prepared Jellyfin benchmark requires its approved read-only proxy origin.');
for(const origin of ['https://api.trakt.tv','https://api.themoviedb.org','https://openlibrary.org','https://covers.openlibrary.org','https://comicvine.gamespot.com'])origins.add(origin);
function providerFor(url:URL){if(url.hostname==='api.trakt.tv')return 'trakt';if(url.hostname==='api.themoviedb.org')return 'tmdb';if(url.origin===jellyfinOrigin)return 'jellyfin';if(url.hostname.includes('openlibrary.org'))return 'openlibrary';if(url.hostname==='comicvine.gamespot.com')return 'comic-vine';return 'other';}
function safeRateHeaders(headers:Headers) {
  const result:Record<string,unknown>={};
  const contentType=headers.get('content-type');if(contentType)result.contentType=contentType.split(';')[0].slice(0,80);
  const date=headers.get('date');if(date&&Number.isFinite(Date.parse(date)))result.serverDate=new Date(date).toISOString();
  const retry=headers.get('retry-after');if(retry)result.retryAfter=/^\d+$/.test(retry)?Number(retry):Number.isFinite(Date.parse(retry))?new Date(retry).toISOString():'unrecognized';
  const filter=(value:unknown,depth=0):unknown=>{
    if(depth>2)return undefined;
    if(typeof value==='number'&&Number.isFinite(value))return value;
    if(typeof value==='string')return /^\d+(?:\.\d+)?$/.test(value)?Number(value):/^\d{4}-\d{2}-\d{2}T/.test(value)&&Number.isFinite(Date.parse(value))?new Date(value).toISOString():undefined;
    if(value&&typeof value==='object'&&!Array.isArray(value))return Object.fromEntries(Object.entries(value).filter(([key])=>['limit','period','remaining','reset','until','used'].includes(key)).map(([key,value])=>[key,filter(value,depth+1)]).filter(([,value])=>value!==undefined));
    return undefined;
  };
  for(const [key,value] of headers)if(/^(?:x-)?ratelimit(?:-|$)/i.test(key)){
    try{const parsed=filter(JSON.parse(value));if(parsed!==undefined)result[key]=parsed;}catch{const parsed=filter(value);if(parsed!==undefined)result[key]=parsed;}
  }
  return result;
}
const nativeFetch=globalThis.fetch;
globalThis.fetch=Object.assign(async(input:RequestInfo|URL,init?:RequestInit)=>{
  const method=String(init?.method??(input instanceof Request?input.method:'GET')).toUpperCase();
  const target=new URL(input instanceof Request?input.url:String(input));
  if(!['GET','HEAD'].includes(method)){blockedWrites++;throw new Error('Read-only benchmark blocked an outgoing mutation.');}
  const logical=new URL(target);const host=new Headers(init?.headers??(input instanceof Request?input.headers:undefined)).get('host');
  if(host)logical.host=host;
  const tlsName=(init as any)?.tls?.serverName;
  if(tlsName&&logical.hostname!==tlsName)throw new Error('Read-only benchmark blocked an inconsistent TLS authority.');
  if(!origins.has(logical.origin)||logical.origin===jellyfinOrigin&&target.origin!==jellyfinOrigin){blockedOrigins++;throw new Error('Read-only benchmark blocked an unapproved origin.');}
  const provider=providerFor(logical);
  if(provider==='trakt'){
    const before=performance.now();
    while(performance.now()<nextTrakt)await Bun.sleep(Math.max(1,nextTrakt-performance.now()));
    additionalTraktPacingMs+=performance.now()-before;nextTrakt=performance.now()+650;
  }
  const route=logical.pathname.replace(/\/[a-f0-9]{32}(?=\/|$)/gi,'/:id').replace(/\/(?:tt|nm)[0-9]+(?=\/|$)/g,'/:imdb').replace(/\/[0-9]+(?=\/|$)/g,'/:id');
  const group=provider+':'+route;
  const row=requests[group]??={count:0,statuses:{},bytes:0,headerMs:[],bodyMs:[],failed:0};row.count++;
  // Hash exact URL including noncredential query values; never write tokens or raw IDs.
  const safe=new URL(logical);for(const key of ['api_key','access_token','token'])safe.searchParams.delete(key);
  const key=createHash('sha256').update(method+' '+safe.href).digest('hex');requestKeys.set(key,(requestKeys.get(key)??0)+1);const repeat=requestKeys.get(key)!;
  const before=performance.now();
  try{
    const response=await nativeFetch(input,init);if(provider==='trakt'&&logical.pathname==='/sync/history')latestHistoryHeaders={status:response.status,pagination:Object.fromEntries(['page','limit','item-count','page-count'].map(key=>[key,response.headers.get('x-pagination-'+key)])),rate:safeRateHeaders(response.headers)};if(response.status===429||row.count%10===1)(row.rateSamples??=[]).push({at:new Date().toISOString(),status:response.status,...safeRateHeaders(response.headers)});row.headerMs.push(performance.now()-before);row.statuses[String(response.status)]=(row.statuses[String(response.status)]??0)+1;
    if(!response.body){row.bodyMs.push(performance.now()-before);return response;}
    const reader=response.body.getReader();let ended=false;const capture=['trakt','tmdb','jellyfin'].includes(provider),chunks:Uint8Array[]=[];
    const finish=()=>{if(ended)return;ended=true;row.bodyMs.push(performance.now()-before);};
    const body=new ReadableStream<Uint8Array>({
      async pull(output){try{const next=await reader.read();if(next.done){finish();reader.releaseLock();if(capture){if(!response.ok){const bytes=Buffer.concat(chunks),prefix=bytes.subarray(0,256).toString('utf8').trimStart();let classification=prefix.startsWith('<')?'html':bytes.length?'other':'empty',fields:string[]=[];try{const json=JSON.parse(bytes.toString('utf8'));classification='json';if(json&&typeof json==='object'&&!Array.isArray(json))fields=Object.keys(json).filter(key=>['error','error_description','message','status','code','type','title','detail'].includes(key));}catch{}(row.errorBodySamples??=[]).push({at:new Date().toISOString(),status:response.status,classification,fields,decodedBytes:bytes.byteLength});}captureResponse(provider,key,repeat,response.status,response.headers,chunks);if(captures.size>=8)await Promise.race(captures);}output.close();}else{row.bytes+=next.value.byteLength;if(capture)chunks.push(new Uint8Array(next.value));output.enqueue(next.value);}}catch(error){row.failed++;finish();try{reader.releaseLock();}catch{}output.error(error);}},
      async cancel(reason){finish();try{await reader.cancel(reason);}finally{try{reader.releaseLock();}catch{}}},
    });
    return new Response(body,{status:response.status,statusText:response.statusText,headers:response.headers});
  }catch(error){row.failed++;throw error;}
},{preconnect:nativeFetch.preconnect});

const attribution=providerMeter();
const dbModule=await source('src/lib/server/db/index.ts');
const raw=dbModule.getSql();
const wrappers=new WeakMap<object,any>();
function wrapSql(client:any):any{
  if(wrappers.has(client))return wrappers.get(client);
  const count=(kind:string)=>{attribution.count(kind);sqlCalls++;sqlMethods[kind]=(sqlMethods[kind]??0)+1;};
  const proxy=new Proxy(client,{
    apply(target,_receiver,args){count('tag');return Reflect.apply(target,target,args);},
    get(target,key){
      const value=Reflect.get(target,key,target);
      if(key==='unsafe')return(...args:unknown[])=>{count('unsafe');return Reflect.apply(value,target,args);};
      if(key==='begin'||key==='transaction')return(...args:unknown[])=>{count(String(key));return Reflect.apply(value,target,args.map(arg=>typeof arg==='function'?(tx:any)=>arg(wrapSql(tx)):arg));};
      if(key==='reserve')return async(...args:unknown[])=>wrapSql(await Reflect.apply(value,target,args));
      return typeof value==='function'?value.bind(target):value;
    },
  });
  wrappers.set(client,proxy);return proxy;
}
(globalThis as any)[Symbol.for('coast.database.pool')]=wrapSql(raw);
const sql=dbModule.getSql();
const {jobExecution,JobYield}=await source('src/lib/server/queue/execution.ts');
attribution.bind(()=>jobExecution.getStore());
const {requestPriority}=await source('src/lib/server/security/request-priority.ts');
const {decryptCredential}=await source('src/lib/server/security/credentials.ts');
const observer=new Bun.SQL(control.databaseUrl,{max:1,connection:{default_transaction_read_only:'on'}});
const [initial]=await observer`select (select count(*) from works)::int as works,(select count(*) from tracking_events)::int as history,(select count(*) from outbox_actions)::int as jobs`;
if(!followups&&(initial.works||initial.history||initial.jobs))throw new Error('Prepared cold database was already used.');
if(control.provider==='trakt'){
  const [account]=await observer`select credentials from provider_connections where id=${control.connectionId}`;
  const token=JSON.parse(await decryptCredential(account.credentials));
  if((token.created_at+token.expires_in)*1000<Date.now()+60000)throw new Error('The approved Trakt token needs refresh; no outgoing refresh was permitted.');
}
if(control.provider==='trakt') {
  const {getTrakt}=await source('src/lib/providers/trakt/connection.server.ts');
  const verified=await getTrakt(control.userId,control.connectionId);
  for(const key of ['history','progress','collection','ratings','watchlist','trackingStatus','rewatch','lists'])
    if(control.traktImport?.[key]&&!verified.sync[key])throw new Error('The isolated connection did not retain its selected import scope.');
}else{
  const {getJellyfin}=await source('src/lib/providers/jellyfin/connection.server.ts');
  await getJellyfin(control.userId,control.connectionId);
}
const {getFeatureConfig}=await source('src/lib/server/features.ts');
const featureConfig=await getFeatureConfig(control.userId);
control.enabledMedia={screen:featureConfig.features.screen,music:featureConfig.features.music,book:featureConfig.features.book,comic:featureConfig.features.comic,game:featureConfig.features.game};
if(process.argv.includes('--preflight-only')) {
  if(process.argv.includes('--test-barrier')) {
    let rejected=0;
    for(const [target,method] of [['https://api.trakt.tv/sync/history','POST'],['http://127.0.0.1:1/','GET']]) {
      try {await globalThis.fetch(target,{method});} catch {rejected++;}
    }
    if(rejected!==2||blockedWrites!==1||blockedOrigins!==1||Object.values(requests).some(row=>row.count))throw new Error('Read-only outbound barrier failed its preflight test.');
  }
  console.log(JSON.stringify({preflight:true,provider:control.provider,empty:initial,enabledMedia:control.enabledMedia,readOnlyBarrier:true,providerRequests:Object.values(requests).reduce((sum,row)=>sum+row.count,0)}));
  await observer.close();await dbModule.closeDb({timeout:2});globalThis.fetch=nativeFetch;process.exit(0);
}
async function progress(){
  if(progressBusy)return;progressBusy=true;
  try{
    maxRss=Math.max(maxRss,process.memoryUsage().rss);
    const [counts]=await observer`select (select count(*) from works)::int as works,(select count(*) from tracking_events where action='watch' and applied)::int as watches,(select count(*) from availability)::int as availability,(select count(*) from trakt_catalogue_issues)::int as trakt_issues,(select count(*) from jellyfin_catalogue_issues)::int as jellyfin_issues,(select count(*) from outbox_actions where kind in ('trakt.export','trakt.progress','trakt.scrobble','trakt.checkin','trakt.list-export','trakt.list-delete','jellyfin.user-state','jellyfin.reconcile','jellyfin.scrobble','history.remove'))::int as outbound_jobs`;
    const stages=await observer`select category,phase,next_page,imported,review,unmatched,(select count(*)::int from trakt_import_records r where r.stage_id=s.id) as records,(select count(*)::int from trakt_import_records r where r.stage_id=s.id and applied) as applied from trakt_import_stages s order by category`;
    const checkpoints=await observer`select kind,cursor is not null as has_cursor,completed_at is not null as complete from sync_checkpoints order by kind`;
    const probeAt=performance.now();await sql`select 1`;probes.push(performance.now()-probeAt);
    const used=process.cpuUsage(cpuStarted);
    const report={at:new Date().toISOString(),provider:control.provider,baseline:control.baselineCommit,status:finished?'finished':lastError?'failed':'running',stage,currentJob,elapsedMs:performance.now()-started,cpuMs:(used.user+used.system)/1000,peakRssBytes:maxRss,sqlCalls,sqlMethods,attribution:attribution.finish(sqlCalls),yields,attempts,retries,backoffs,additionalTraktPacingMs,blockedWrites,blockedOrigins,capture:{completed:captured,pending:captures.size,failed:captureErrors,bytes:capturedBytes,writeMs:captureWriteMs},counts,stages,checkpoints,completedJobs,payloadComparison,error:lastError,foreground:{samples:probes.length,medianMs:median(probes),p95Ms:p95(probes)},http:Object.fromEntries(Object.entries(requests).map(([name,row])=>[name,{count:row.count,statuses:row.statuses,bytes:row.bytes,headerMedianMs:median(row.headerMs),bodyMedianMs:median(row.bodyMs),bodyP95Ms:p95(row.bodyMs),failed:row.failed,rateSamples:row.rateSamples??[],errorBodySamples:row.errorBodySamples??[]}])),providerTiming:Object.fromEntries(Object.entries(diagnostic).map(([name,row])=>[name,{count:row.count,statuses:row.statuses,durationMedianMs:median(row.durationMs),durationP95Ms:p95(row.durationMs),waitMedianMs:median(row.waitMs),waitP95Ms:p95(row.waitMs)}])),spans,requestIdentities:{unique:requestKeys.size,total:[...requestKeys.values()].reduce((a,b)=>a+b,0),repeated:[...requestKeys.values()].filter(n=>n>1).length}};
    const next=join(control.runDirectory,'progress.next.json');
    await writeFile(next,JSON.stringify(report,null,2)+'\n',{mode:0o600});
    await rename(next,join(control.runDirectory,'progress.json'));
    await appendFile(join(control.runDirectory,'timeline.jsonl'),JSON.stringify({at:report.at,stage,currentJob,elapsedMs:report.elapsedMs,sqlCalls,yields,counts,stages,httpCount:report.requestIdentities.total})+'\n',{mode:0o600});
    console.log(JSON.stringify({at:report.at,stage,currentJob,elapsedMs:Math.round(report.elapsedMs),works:counts.works,watches:counts.watches,requests:report.requestIdentities.total,yields,blockedWrites,error:lastError}));
  }catch(error){console.log(JSON.stringify({progressError:error instanceof Error?error.name:'unknown'}));}
  finally{progressBusy=false;}
}
const timer=setInterval(()=>{void progress();},10000);
async function drive(kind:string,work:(action:Record<string,any>)=>Promise<unknown>,payload:Record<string,unknown>={_jobPurpose:'bootstrap'}){
  currentJob=kind;
  const [action]=await sql`insert into outbox_actions(user_id,connection_id,account_generation,kind,payload,state,attempts,locked_at) values(${control.userId},${control.connectionId},${control.accountGeneration},${kind},${payload}::jsonb,'running',1,now()) returning id`;
  const jobStarted=performance.now();let chunks=0;
  for(;;){
    attempts++;chunks++;
    try{
      const value=await jobExecution.run({id:action.id,userId:control.userId,kind,payload,attempts:1,purpose:'bootstrap',started:performance.now(),checkpoints:0},()=>requestPriority.run(0,()=>work({...action,kind,payload,userId:control.userId,connectionId:control.connectionId,accountGeneration:control.accountGeneration,attempts:1})));
      await sql`update outbox_actions set state='succeeded',updated_at=now(),locked_at=null where id=${action.id}`;
      completedJobs.push({kind,chunks,elapsedMs:performance.now()-jobStarted,value});
      break;
    }catch(error){
      if(error instanceof JobYield){yields++;if(chunks>100000)throw new Error('Cold import exceeded its bounded chunk count.');continue;}
      const status=error&&typeof error==='object'&&'status'in error?Number(error.status):null;
      const rawRetryAfter=error&&typeof error==='object'&&'retryAfterSeconds'in error?error.retryAfterSeconds:null;
      const retryAfter=typeof rawRetryAfter==='number'&&Number.isFinite(rawRetryAfter)&&rawRetryAfter>=0?rawRetryAfter:null;
      if((status===429||status!==null&&status>=500||error instanceof Error&&['TimeoutError','AbortError'].includes(error.name))&&retries<20){
        retries++;const sleepMs=Math.max(1000,(retryAfter??(status===429?60:2))*1000);backoffs.push({at:new Date().toISOString(),status,name:error instanceof Error?error.name:'unknown',retryAfterSeconds:retryAfter,retryAfterSource:retryAfter===null?(status===429?'fallback60s':'fallback2s'):'header',appliedSleepMs:sleepMs});await progress();for(let remaining=sleepMs;remaining>0;remaining-=Math.min(60000,remaining))await Bun.sleep(Math.min(60000,remaining));continue;
      }
      await sql`update outbox_actions set state='failed',updated_at=now(),locked_at=null,last_error='Read-only cold benchmark failed; see sanitized local receipt.' where id=${action.id}`;
      throw error;
    }
  }
  await progress();
}
try{
  await progress();
  if(followups){
    const [account]=await sql`select instance_id from provider_connections where id=${control.connectionId}`;
    if(control.traktImport?.live&&!payloadOnly){
      // Source modern preferences explicitly selected live reads; no scheduler is started.
      await sql`update provider_connections set settings=jsonb_set(settings,'{liveRead}','true'::jsonb,true) where id=${control.connectionId}`;
      const {pollLive}=await source('src/lib/social/trakt.server.ts');stage='separate Trakt live observation';await drive('trakt.live',()=>pollLive(control.userId,control.connectionId));
    }
    if(control.traktImport?.recommendations&&!payloadOnly){const {refreshProviderRecommendations}=await source('src/lib/recommendations/providers.server.ts');stage='separate Trakt recommendations';await drive('trakt.recommendations',action=>refreshProviderRecommendations(action),{_jobPurpose:'bootstrap',instanceId:account.instance_id});}
    stage='separate history payload comparison';currentJob='source payload';
    const {getTrakt}=await source('src/lib/providers/trakt/connection.server.ts');const {traktRecordSchema}=await source('src/lib/providers/trakt/adapter.server.ts');const v=await import('valibot');
    const {adapter}=await getTrakt(control.userId,control.connectionId);let firstIds:string[]|null=null;
    for(const {variant,limit} of [{variant:'full',limit:100},{variant:'base',limit:250},{variant:'full',limit:250},{variant:'base',limit:100}]){
      const byteBefore=Object.values(requests).reduce((sum,row)=>sum+row.bytes,0),before=performance.now();
      const result=await (adapter as any).call('/sync/history?page=1&limit='+limit+(variant==='full'?'&extended=full':''));
      const checked=v.safeParse(v.array(traktRecordSchema),result);const rows=Array.isArray(result)?result:[];
      const ids=rows.map((record:any)=>String(record.id));if(firstIds===null)firstIds=ids;
      const fields={movies:0,episodes:0,exactWatchId:0,watchedAt:0,episodeSeason:0,episodeNumber:0,movieRuntime:0,showRuntime:0,episodeRuntime:0,primaryTraktId:0,primaryTmdbId:0,primaryImdbId:0,primaryTvdbId:0,showTraktId:0,showTmdbId:0,showImdbId:0,showTvdbId:0};
      for(const record of rows){const primary=record.movie??record.episode??record.show;if(record.movie)fields.movies++;if(record.episode)fields.episodes++;if(Number.isSafeInteger(record.id)&&record.id>0)fields.exactWatchId++;if(typeof record.watched_at==='string'&&Number.isFinite(Date.parse(record.watched_at)))fields.watchedAt++;if(Number.isInteger(record.episode?.season))fields.episodeSeason++;if(Number.isInteger(record.episode?.number))fields.episodeNumber++;if(Number.isFinite(record.movie?.runtime))fields.movieRuntime++;if(Number.isFinite(record.show?.runtime))fields.showRuntime++;if(Number.isFinite(record.episode?.runtime))fields.episodeRuntime++;for(const [name,field,showField] of [['trakt','primaryTraktId','showTraktId'],['tmdb','primaryTmdbId','showTmdbId'],['imdb','primaryImdbId','showImdbId'],['tvdb','primaryTvdbId','showTvdbId']]){if(primary?.ids?.[name]!=null)(fields as any)[field]++;if(record.show?.ids?.[name]!=null)(fields as any)[showField]++;}}
      payloadComparison.push({variant,requestedLimit:limit,responseHeaders:latestHistoryHeaders,elapsedMs:performance.now()-before,decodedBytes:Object.values(requests).reduce((sum,row)=>sum+row.bytes,0)-byteBefore,schemaValid:checked.success,records:rows.length,sameWatchIdsAsFirst:JSON.stringify(ids)===JSON.stringify(firstIds),samePrefixWatchIdsAsFirst:JSON.stringify(ids.slice(0,Math.min(ids.length,firstIds!.length)))===JSON.stringify(firstIds!.slice(0,Math.min(ids.length,firstIds!.length))),fields});
      await progress();
    }
  }else if(control.provider==='trakt'){
    const {importTrakt}=await source('src/lib/sync/trakt-import.server.ts');
    stage='trakt tracking import';await drive('trakt.import',()=>importTrakt(control.userId,control.connectionId,'tracking'));
    if(control.traktImport?.lists){stage='trakt list import';await drive('trakt.lists-import',()=>importTrakt(control.userId,control.connectionId,'lists'));}
  }else{
    const {scanJellyfinLibrary,syncJellyfinUser}=await source('src/lib/sync/jellyfin.server.ts');
    stage='jellyfin shared catalogue';await drive('jellyfin.library',()=>scanJellyfinLibrary(control.userId,control.connectionId,true,(name:string)=>{stage='jellyfin catalogue: '+name;}));
    stage='jellyfin account availability and activity';await drive('jellyfin.sync',()=>syncJellyfinUser(control.userId,control.connectionId,(name:string)=>{stage='jellyfin account: '+name;}));
  }
  finished=true;stage='complete';
}catch(error){
  await writeFile(join(control.runDirectory,'error-stack.txt'),error instanceof Error?error.stack??error.message:'Unknown error',{mode:0o600});
  lastError={name:error instanceof Error?error.name:'unknown',status:error&&typeof error==='object'&&'status'in error?error.status:null,code:error&&typeof error==='object'&&'code'in error?error.code:null};
  process.exitCode=1;
}finally{
  clearInterval(timer);await Promise.all(captures);while(progressBusy)await Bun.sleep(10);await progress();
  await writeFile(join(control.runDirectory,'samples.json'),JSON.stringify({http:requests,providerTiming:diagnostic,spans,foreground:probes},null,2)+'\n',{mode:0o600});
  await observer.close();await dbModule.closeDb({timeout:2});globalThis.fetch=nativeFetch;
}

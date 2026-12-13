import {readFile,writeFile,appendFile,mkdir,rename} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {logicalRequest,type ColdReplayManifest,type RecordedResponse} from './real-cold-replay';
const [controlArg,manifestArg,missArg]=process.argv.slice(2);
const controlPath=resolve(controlArg??''),manifestPath=resolve(manifestArg??''),missPath=resolve(missArg??'');
if([controlPath,manifestPath,missPath].some(path=>!path.startsWith('/private/tmp/coast-real-cold/')))throw new Error('Keep exact replay misses and source credentials private.');
const control=JSON.parse(await readFile(controlPath,'utf8')),target=new URL(control.databaseUrl);
if(target.hostname!=='127.0.0.1'||target.port!=='55433'||!/^\/coast_job_bench_real_trakt_[a-f0-9]{32}$/.test(target.pathname))throw new Error('Read only the accepted isolated baseline credential.');
const completed=JSON.parse(await readFile(join(control.runDirectory,'progress.json'),'utf8'));
if(completed.status!=='finished')throw new Error('Actual baseline must finish before supplemental capture.');
const receipt=JSON.parse(await readFile(join(dirname(missPath),'progress.json'),'utf8'));
if(receipt.status!=='failed'||!(receipt.offlineReplay?.misses>0)||receipt.offlineReplay.networkRequests!==0)throw new Error('Require an actual failed strict-offline replay receipt beside its miss log.');
const original=await readFile(manifestPath),manifest:ColdReplayManifest=JSON.parse(original.toString('utf8'));
const previousManifestSha256=createHash('sha256').update(original).digest('hex');
const observed=(await readFile(missPath,'utf8')).trim().split('\n').filter(Boolean).map(line=>JSON.parse(line));
const unique=new Map<string,{url:URL;key:string}>();
for(const miss of observed){
 const request=logicalRequest(miss.url,{method:miss.method});
 if(request.method!=='GET'||request.url.origin!=='https://api.themoviedb.org'||request.key!==miss.key||request.url.username||request.url.password||request.url.hash)throw new Error('A replay miss is not an exact approved public TMDB read.');
 if(!/^\/3\/(?:movie\/[0-9]+|collection\/[0-9]+|tv\/[0-9]+(?:\/season\/[0-9]+(?:\/episode\/[0-9]+)?)?|find\/(?:tt[0-9]+|[0-9]+))$/.test(request.url.pathname))throw new Error('Unexpected public metadata endpoint.');
 if(!manifest.selected[request.key])unique.set(request.key,{url:request.url,key:request.key});
}
if(unique.size>6)throw new Error('This exact-miss supplement exceeds its six-GET bound.');
if(unique.size&&receipt.offlineReplay.manifestSha256!==previousManifestSha256)throw new Error('The failed replay used a different manifest; probe the current shared dataset before filling it.');
process.env.DATABASE_URL=control.databaseUrl;process.env.COAST_DATA_DIR=control.dataDirectory;
const source=(path:string)=>import(pathToFileURL(join(control.source,path)).href);
const native=globalThis.fetch;let requests=0,blockedWrites=0;
globalThis.fetch=Object.assign(async(input:RequestInfo|URL,init?:RequestInit)=>{
 const method=String(init?.method??(input instanceof Request?input.method:'GET')).toUpperCase();
 if(!['GET','HEAD'].includes(method)){blockedWrites++;throw new Error('Exact miss capture rejects outgoing mutations.');}
 const request=logicalRequest(input,init);
 if(request.url.origin!=='https://api.themoviedb.org'||!unique.has(request.key)||++requests>6)throw new Error('Exact miss capture rejected an unobserved request or exceeded its bound.');
 return native(input,init);
},{preconnect:native.preconnect});
const sql=new Bun.SQL(control.databaseUrl,{max:1,connection:{default_transaction_read_only:'on'}});
const added:RecordedResponse[]=[];let failure:Record<string,unknown>|undefined;
try{
 if(unique.size){
  const [instance]=await sql`select credentials from provider_instances where provider='tmdb' and enabled and credentials is not null order by id limit 1`;
  if(!instance)throw new Error('Approved metadata credentials are unavailable.');
  const {decryptCredential}=await source('src/lib/server/security/credentials.ts');
  const {authenticatedTmdbTransport}=await source('src/lib/providers/tmdb/connection.server.ts');
  const {secureProviderFetch}=await source('src/lib/server/security/provider-fetch.ts');
  const transport=authenticatedTmdbTransport((path:string,init?:RequestInit)=>secureProviderFetch({provider:'tmdb',baseUrl:'https://api.themoviedb.org',approved:true,allowedPorts:[443]},path,init),JSON.parse(await decryptCredential(instance.credentials)));
  await mkdir(join(manifest.sourceDirectory,'supplements'),{recursive:true,mode:0o700});
  for(const request of unique.values()){
   const response:Response=await transport(request.url.pathname+request.url.search);
   const bytes=Buffer.from(await response.arrayBuffer()),observedAt=new Date().toISOString(),stamp=observedAt.replace(/[^0-9T]/g,'');
   const filename='supplements/'+request.key+'-'+stamp+'.json';await writeFile(join(manifest.sourceDirectory,filename),bytes,{mode:0o600});
   let json:any;try{json=JSON.parse(bytes.toString('utf8'));}catch{}
   const verified=[404,410].includes(response.status)||response.status===200&&json&&typeof json==='object';
   const audit={observedAt,requestKey:request.key,url:request.url.href,status:response.status,filename,sha256:createHash('sha256').update(bytes).digest('hex'),decodedBytes:bytes.byteLength,verified:!!verified,capturedAfterBaseline:true,historicalBodyUnavailable:true,newPositiveResponse:response.status===200,bodyClassification:json?'json':response.headers.get('content-type')?.includes('html')?'html':'other',boundary:'Current response to exact observed ReplayMiss; no historical status/body invented. Both accepted implementations must rerun against the same supplemented manifest.'};
   await appendFile(join(manifest.sourceDirectory,'supplement-captures.jsonl'),JSON.stringify(audit)+'\n',{mode:0o600});
   if(!verified){failure={status:response.status,bodyClassification:audit.bodyClassification,retryAfter:response.headers.get('retry-after')??null};break;}
   const entry:RecordedResponse={provider:'tmdb',key:request.key,filename,status:response.status,headers:{'content-type':response.headers.get('content-type')??'application/json'},repeat:(manifest.versions[request.key]?.length??0)+1,observedAt,decodedBytes:bytes.byteLength,sha256:audit.sha256,source:'captured-post-baseline-exact-miss'};
   manifest.selected[entry.key]=entry;(manifest.versions[entry.key]??=[]).push(entry);added.push(entry);
  }
 }
 if(added.length){
  manifest.sourceBoundary+=' Supplemental public TMDB responses were captured after the actual baseline from exact failed-offline-replay reads; their current status/body is preserved, including200, with no invented historical negatives. Both accepted cases must use this same supplemented manifest.';
  const temporary=manifestPath+'.'+crypto.randomUUID()+'.tmp';await writeFile(temporary,JSON.stringify(manifest,null,2)+'\n',{mode:0o600});await rename(temporary,manifestPath);
 }
 const next=await readFile(manifestPath);
 console.log(JSON.stringify({supplemented:added.length,requests,blockedWrites,statuses:added.reduce((all,row)=>(all[row.status]=(all[row.status]??0)+1,all),{} as Record<number,number>),newPositiveResponses:added.filter(row=>row.status===200).length,previousManifestSha256,manifestSha256:createHash('sha256').update(next).digest('hex'),acceptedCasesMustRerun:added.length>0,failure:failure??null}));
 if(failure)process.exitCode=1;
}catch(error){console.log(JSON.stringify({failed:true,name:error instanceof Error?error.name:'unknown',status:(error as any)?.status??null,code:(error as any)?.code??null,requests,blockedWrites}));process.exitCode=1;}finally{globalThis.fetch=native;await sql.close();const database=await source('src/lib/server/db/index.ts');await database.closeDb({timeout:2});}

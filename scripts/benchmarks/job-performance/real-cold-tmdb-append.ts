import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const controlPath=resolve(process.argv[2]??'');
if(!controlPath.startsWith('/private/tmp/coast-real-cold/'))throw new Error('Use a private completed cold-import control.');
const control=JSON.parse(await readFile(controlPath,'utf8'));
const progress=JSON.parse(await readFile(join(control.runDirectory,'progress.json'),'utf8'));
if(progress.status!=='finished')throw new Error('Wait for the complete actual baseline.');
const dbUrl=new URL(control.databaseUrl);
if(dbUrl.hostname!=='127.0.0.1'||dbUrl.port!=='55433'||!/^\/coast_job_bench_real_trakt_[a-f0-9]{32}$/.test(dbUrl.pathname))throw new Error('Unexpected benchmark database.');
process.env.DATABASE_URL=control.databaseUrl;process.env.COAST_DATA_DIR=control.dataDirectory;
const source=(path:string)=>import(pathToFileURL(join(control.source,path)).href);
const out=join(control.runDirectory,'tmdb-append-'+new Date().toISOString().replace(/[^0-9T]/g,''));
await mkdir(out,{mode:0o700});
let blockedWrites=0,requests=0;const http:Record<string,unknown>[]=[];
const native=globalThis.fetch;
globalThis.fetch=Object.assign(async(input:RequestInfo|URL,init?:RequestInit)=>{
 const method=String(init?.method??(input instanceof Request?input.method:'GET')).toUpperCase();
 if(!['GET','HEAD'].includes(method)){blockedWrites++;throw new Error('Public metadata comparison rejects outgoing mutations.');}
 const logical=new URL(input instanceof Request?input.url:String(input));
 const host=new Headers(init?.headers??(input instanceof Request?input.headers:undefined)).get('host');if(host)logical.host=host;
 if(logical.origin!=='https://api.themoviedb.org'||(init as any)?.tls?.serverName&&logical.hostname!==(init as any).tls.serverName)throw new Error('Public comparison rejects an unexpected origin.');
 if(++requests>3)throw new Error('The public comparison exceeded its three-GET bound.');
 const before=performance.now(),response=await native(input,init),bytes=await response.arrayBuffer();
 http.push({status:response.status,decodedBytes:bytes.byteLength,elapsedMs:performance.now()-before,contentType:response.headers.get('content-type')?.split(';')[0]??null});
 return new Response(bytes,{status:response.status,headers:{'content-type':response.headers.get('content-type')??'application/json','content-length':String(bytes.byteLength)}});
},{preconnect:native.preconnect});
const sql=new Bun.SQL(control.databaseUrl,{max:1,connection:{default_transaction_read_only:'on'}});
let database:any;
try{
 const [instance]=await sql`select credentials from provider_instances where provider='tmdb' and enabled and credentials is not null order by id limit 1`;
 if(!instance)throw new Error('Approved metadata credentials are unavailable.');
 const {decryptCredential}=await source('src/lib/server/security/credentials.ts');
 const {authenticatedTmdbTransport}=await source('src/lib/providers/tmdb/connection.server.ts');
 const {createProviderTransport}=await source('src/lib/server/security/provider-fetch.ts');
 const transport=authenticatedTmdbTransport(createProviderTransport({provider:'tmdb',baseUrl:'https://api.themoviedb.org',approved:true,allowedPorts:[443]}),JSON.parse(await decryptCredential(instance.credentials)));
 const appends=['external_ids','keywords','videos','release_dates','content_ratings','images','recommendations','aggregate_credits','credits','season/1','season/1/credits','season/2','season/2/credits'];
 const bundle:any=await transport('/3/tv/1396?language=en-US&append_to_response='+appends.join(','));
 const canonical=(value:any):string=>JSON.stringify(value&&typeof value==='object'?Array.isArray(value)?value.map(v=>JSON.parse(canonical(v))):Object.fromEntries(Object.keys(value).sort().map(k=>[k,JSON.parse(canonical(value[k]))])):value??null);
 const checks:Record<string,unknown>[]=[];
 for(const season of [1,2]){
  const standalone:any=await transport('/3/tv/1396/season/'+season+'?language=en-US&append_to_response=credits');
  await writeFile(join(out,'public-season-'+season+'.json'),JSON.stringify(standalone),{mode:0o600});
  const rawAppended=bundle?.['season/'+season],separateCredits=bundle?.['season/'+season+'/credits'];
  const appended=rawAppended?{...rawAppended,...(rawAppended.credits==null&&separateCredits?{credits:separateCredits}:{})}:undefined;
  const descriptors=Array.isArray(bundle?.seasons)?bundle.seasons.filter((row:any)=>row.season_number===season):[];
  const descriptor=descriptors.length===1?descriptors[0]:null;
  const authoritativeId=Number.isSafeInteger(descriptor?.id)&&descriptor.id>0?descriptor.id:null;
  const normalized=appended?{...appended,...(appended.id==null&&authoritativeId?{id:authoritativeId}:{})}:undefined;
  const creditShape=(value:any)=>value?{cast:(value.cast??[]).map((v:any)=>({id:v.id,name:v.name,character:v.character??null,profile_path:v.profile_path??null,roles:v.roles??[]})),crew:(value.crew??[]).map((v:any)=>({id:v.id,name:v.name,job:v.job??''})),guest_stars:(value.guest_stars??[]).map((v:any)=>({id:v.id,name:v.name,character:v.character??null,profile_path:v.profile_path??null,roles:v.roles??[]}))}:null;
  const keys=[...new Set([...Object.keys(appended??{}),...Object.keys(standalone??{})])].sort();
  const fields=Object.fromEntries(keys.map(key=>[key,{inAppended:appended!=null&&Object.hasOwn(appended,key),inStandalone:standalone!=null&&Object.hasOwn(standalone,key),equal:canonical(appended?.[key])===canonical(standalone?.[key])}]));
  const identities=(value:any)=>Array.isArray(value?.episodes)?value.episodes.map((e:any)=>[e.id,e.season_number,e.episode_number]):null;
  const appendedIds=identities(appended),standaloneIds=identities(standalone);
  const differingEpisodeFields:Record<string,number>={};
  for(let i=0;i<(standalone?.episodes?.length??0);i++)for(const key of new Set([...Object.keys(appended?.episodes?.[i]??{}),...Object.keys(standalone.episodes[i])]))if(canonical(appended?.episodes?.[i]?.[key])!==canonical(standalone.episodes[i][key]))differingEpisodeFields[key]=(differingEpisodeFields[key]??0)+1;
  checks.push({season,rootDescriptorIdentityMatchesStandalone:authoritativeId!==null&&authoritativeId===standalone?.id,normalizedFromAuthoritativeRootDescriptor:appended?.id==null&&authoritativeId!==null,normalizedAllMetadataEqual:canonical(normalized)===canonical(standalone),creditsLocation:{insideSeason:rawAppended?.credits!=null,separateRootKey:Object.hasOwn(bundle??{},'season/'+season+'/credits')},rawCreditsEqual:canonical(appended?.credits)===canonical(standalone?.credits),adapterConsumedCreditsEqual:canonical(creditShape(appended?.credits))===canonical(creditShape(standalone?.credits)),nestedKeyPresent:Object.hasOwn(bundle??{},'season/'+season),appendedEpisodes:appendedIds?.length??null,standaloneEpisodes:standaloneIds?.length??null,seasonIdentityEqual:appended?.id===standalone?.id&&appended?.season_number===standalone?.season_number,exactEpisodeIdentityAndOrderEqual:appendedIds!==null&&JSON.stringify(appendedIds)===JSON.stringify(standaloneIds),allMetadataEqual:canonical(appended)===canonical(standalone),fields,differingEpisodeFields});
 }
 await writeFile(join(out,'public-bundle.json'),JSON.stringify(bundle),{mode:0o600});
 const report={at:new Date().toISOString(),purpose:'Bounded actual public TMDB nested-season append verification after cold headline.',boundary:'Three GETs using approved isolated credentials and native provider transport; no import, canonical writes or source account mutations. One public two-season example; not proof for every show, append combination or future response. Dynamic metadata can change between calls. HTTP timing excludes native provider-queue wait. This sequential single sample is schema evidence, not a controlled production speedup claim.',requests,blockedWrites,appendSlots:appends.length,http,seasons:checks};
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{mode:0o600});console.log(JSON.stringify({complete:true,directory:out,requests,blockedWrites,seasons:checks.map(({season,nestedKeyPresent,seasonIdentityEqual,exactEpisodeIdentityAndOrderEqual,allMetadataEqual,creditsLocation,rawCreditsEqual,adapterConsumedCreditsEqual})=>({season,nestedKeyPresent,seasonIdentityEqual,exactEpisodeIdentityAndOrderEqual,allMetadataEqual,creditsLocation,rawCreditsEqual,adapterConsumedCreditsEqual}))}));
}catch(error){await writeFile(join(out,'error.json'),JSON.stringify({name:error instanceof Error?error.name:'unknown',status:(error as any)?.status??null,requests,blockedWrites}),{mode:0o600});console.log(JSON.stringify({failed:true,name:error instanceof Error?error.name:'unknown',status:(error as any)?.status??null,requests,blockedWrites}));process.exitCode=1;}
finally{globalThis.fetch=native;await sql.close();database=await source('src/lib/server/db/index.ts');await database.closeDb({timeout:2});}

import {readFile,writeFile,mkdir,cp,lstat,copyFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
const [controlArg,sourceArg,label,engine='ordinary',pacing='unpaced',groupMode='grouped',manifestArg]=process.argv.slice(2);
const controlPath=resolve(controlArg??''),sourceRoot=resolve(sourceArg??'');
if(!controlPath.startsWith('/private/tmp/coast-real-cold/')||!/^\/private\/tmp\/coast-(?:real-cold|cold-benchmark)\//.test(sourceRoot))throw new Error('Keep the offline control and snapshot private.');
if(!label||!/^[a-z0-9-]{1,64}$/.test(label)||!['ordinary','grouped'].includes(engine)||!['native','unpaced'].includes(pacing))throw new Error('Choose a safe label, ordinary/grouped engine and native/unpaced profile.');
const control=JSON.parse(await readFile(controlPath,'utf8'));
const target=new URL(control.databaseUrl);
if(target.hostname!=='127.0.0.1'||target.port!=='55433'||!/^\/coast_job_bench_real_trakt_[a-f0-9]{32}$/.test(target.pathname))throw new Error('Use a freshly prepared isolated Trakt database.');
const base='/private/tmp/coast-real-cold/offline-'+label+'-'+Date.now(),snapshot=join(base,'source'),run=join(base,'run');
await mkdir(base,{mode:0o700});await mkdir(run,{mode:0o700});
await cp(sourceRoot,snapshot,{recursive:true,dereference:false,verbatimSymlinks:true});
const edits:Record<string,unknown>[]=[];
async function edit(path:string,transform:(source:string)=>string){
 const file=join(snapshot,path);if((await lstat(file)).isSymbolicLink())throw new Error('Do not patch symlinked source files.');
 const before=await readFile(file,'utf8'),after=transform(before);if(after===before)throw new Error('Offline transform did not apply: '+path);
 await writeFile(file,after);edits.push({path,beforeSha256:createHash('sha256').update(before).digest('hex'),afterSha256:createHash('sha256').update(after).digest('hex')});
}
const replace=(source:string,from:string,to:string)=>{if(source.split(from).length!==2)throw new Error('Unknown or duplicated private benchmark transform boundary.');return source.replace(from,to);};
await edit('src/lib/server/security/provider-fetch.ts',source=>replace(source,"import { lookup } from 'node:dns/promises';","const lookup = async (_host: string, _options?: unknown) => { (globalThis as any).__coastColdReplayDnsCalls=((globalThis as any).__coastColdReplayDnsCalls??0)+1; return [{address:'1.1.1.1',family:4}]; }; // Private offline DNS only."));
await edit('src/lib/server/security/request-priority.ts',source=>{
 const anchor='  if (signal?.aborted) return Promise.reject(signal.reason);';
 return replace(source,anchor,"  if ((globalThis as any).__coastColdReplayUnpaced) interval=0; // Private offline ceiling only.\n"+anchor);
});
const scriptDir=join(snapshot,'scripts/benchmarks');await mkdir(scriptDir,{recursive:true});
for(const name of ['real-cold-offline-preload.ts','real-cold-replay.ts'])await copyFile(join(import.meta.dir,name),join(scriptDir,name));
let driver=await readFile(join(import.meta.dir,'real-cold-case.ts'),'utf8');
driver="import './real-cold-offline-preload';\n"+driver;
driver=replace(driver,'nextTrakt=performance.now()+650;','nextTrakt=performance.now()+((globalThis as any).__coastColdReplayUnpaced?0:650);');
driver=replace(driver,"const capture=['trakt','tmdb','jellyfin'].includes(provider)","const capture=false /* immutable fixture already captured; no replay body recopy */");
driver=replace(driver,'const count=(kind:string)=>{sqlCalls++;','const count=(kind:string)=>{(globalThis as any).__coastColdReplayAssert();sqlCalls++;');
driver=replace(driver,'const completedJobs:Record<string,unknown>[]=[];','const completedJobs:Record<string,unknown>[]=((globalThis as any).__coastColdReplayResume?.completedJobs??[]).map((job:any)=>({...job,fromPriorDiagnostic:true}));');
driver=replace(driver,'if(!followups&&(initial.works||initial.history||initial.jobs))','if(!followups&&!control.offlineReplay?.resumeFromControl&&(initial.works||initial.history||initial.jobs))');
const insertAction="  const [action]=await sql`insert into outbox_actions(user_id,connection_id,account_generation,kind,payload,state,attempts,locked_at) values(${control.userId},${control.connectionId},${control.accountGeneration},${kind},${payload}::jsonb,'running',1,now()) returning id`;";
const resumeAction="  if(control.offlineReplay.resumeFromControl&&completedJobs.some(job=>job.kind===kind))return;\n  let action:any;\n  if(control.offlineReplay.resumeFromControl)[action]=await sql`select id from outbox_actions where user_id=${control.userId} and connection_id=${control.connectionId} and account_generation=${control.accountGeneration} and kind=${kind} and state='running' and attempts=1 order by created_at desc limit 1`;\n  if(!action)[action]=await sql`insert into outbox_actions(user_id,connection_id,account_generation,kind,payload,state,attempts,locked_at) values(${control.userId},${control.connectionId},${control.accountGeneration},${kind},${payload}::jsonb,'running',1,now()) returning id`;";
driver=replace(driver,insertAction,resumeAction);

driver=replace(driver,'const probeAt=performance.now();await sql`select 1`;probes.push(performance.now()-probeAt);','if(!(globalThis as any).__coastColdReplayMetrics().terminalFailure&&!(globalThis as any).__coastColdReplayMetrics().budgetExceeded){const probeAt=performance.now();await sql`select 1`;probes.push(performance.now()-probeAt);}');
driver=replace(driver,'const report={at:new Date().toISOString(),','const report={offlineReplay:(globalThis as any).__coastColdReplayMetrics(),at:new Date().toISOString(),');
driver=replace(driver,"      await sql`update outbox_actions set state='succeeded'","      (globalThis as any).__coastColdReplayAssert();\n      await sql`update outbox_actions set state='succeeded'");
driver=replace(driver,'      if(error instanceof JobYield){yields++;','      (globalThis as any).__coastColdReplayAssert();\n      if(error instanceof JobYield){yields++;');
driver=replace(driver,"  finished=true;stage='complete';","  (globalThis as any).__coastColdReplayAssert();\n  finished=true;stage='complete';");
if(engine==='grouped'){
 const ordinary="    const {importTrakt}=await source('src/lib/sync/trakt-import.server.ts');\n    stage='trakt tracking import';await drive('trakt.import',()=>importTrakt(control.userId,control.connectionId,'tracking'));\n    if(control.traktImport?.lists){stage='trakt list import';await drive('trakt.lists-import',()=>importTrakt(control.userId,control.connectionId,'lists'));}";
 const grouped="    const {getTrakt}=await source('src/lib/providers/trakt/connection.server.ts');\n    const {adapter,sync}=await getTrakt(control.userId,control.connectionId);\n    const {runGroupedTraktImport}=await source('src/lib/sync/grouped-import-experiment.server.ts');\n    stage='offline grouped Trakt import';await drive('trakt.import',()=>runGroupedTraktImport(control.userId,control.connectionId,{adapter,sync,accountGeneration:control.accountGeneration},control.offlineReplay.groupMode));";
 driver=replace(driver,ordinary,grouped);
}
await writeFile(join(scriptDir,'real-cold-offline-case.ts'),driver);
const manifest=resolve(manifestArg??process.env.COAST_FROZEN_MANIFEST??'');
if(!manifest.startsWith('/private/tmp/coast-real-cold/'))throw new Error('Supply the exact shared frozen manifest.');
await readFile(manifest);
const identityPaths=['src/lib/catalogue/service.server.ts','src/lib/catalogue/trakt-identity.server.ts','src/lib/providers/trakt/adapter.server.ts','src/lib/sync/trakt-import.server.ts','src/lib/sync/trakt-staging.server.ts','src/lib/server/security/provider-fetch.ts','src/lib/server/security/request-priority.ts'];
if(engine==='grouped')identityPaths.push('src/lib/sync/grouped-import-experiment.server.ts');
const sourceIdentity=createHash('sha256').update(JSON.stringify(await Promise.all(identityPaths.map(async path=>[path,createHash('sha256').update(await readFile(join(snapshot,path))).digest('hex')])))).digest('hex');
const offlineControl={...control,source:snapshot,runDirectory:run,offlineReplay:{manifest,missFile:join(run,'misses.jsonl'),engine,pacing,groupMode,label,maxElapsedMs:Number(process.env.COAST_OFFLINE_MAX_MS??0),resumeFromControl:process.env.COAST_OFFLINE_RESUME_FROM?resolve(process.env.COAST_OFFLINE_RESUME_FROM):null,sourceIdentity}};
const outputControl=join(base,'control.json');await writeFile(outputControl,JSON.stringify(offlineControl,null,2)+'\n',{mode:0o600});
await writeFile(join(base,'transform.json'),JSON.stringify({sourceRoot,label,engine,pacing,groupMode,edits,driverSha256:createHash('sha256').update(driver).digest('hex'),boundary:'Private benchmark snapshot only. Fake public DNS+strict frozen fetch; provider intervals/extra650ms disabled only for unpaced profile. No production source edits or database work.'},null,2)+'\n',{mode:0o600});
console.log(JSON.stringify({prepared:true,control:outputControl,source:snapshot,entrypoint:'scripts/benchmarks/real-cold-offline-case.ts',engine,pacing,label,databaseRequests:0,providerRequests:0}));

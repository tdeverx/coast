/** Use a dedicated local PostgreSQL server; every case creates/drops a fresh database. */
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdir,mkdtemp,rm,appendFile,writeFile} from 'node:fs/promises';
const project=resolve(import.meta.dir,'../../..'),sourceRoot=resolve(process.argv[2]??project),variant=process.argv[3]??'current';
const cases=process.argv.slice(4);if(!cases.length)cases.push('movies','show','wide-show','repeated','imdb-only','missing','missing-parent','ambiguous','preexisting-complete','preexisting-shell');
const url=new URL(process.env.TEST_DATABASE_URL??'');
if(!['localhost','127.0.0.1','[::1]'].includes(url.hostname))throw new Error('Use a dedicated local PostgreSQL server.');
const output=resolve(process.env.COAST_JOB_BENCH_OUTPUT??'/private/tmp/coast-cold-benchmark');await mkdir(output,{recursive:true});
const file=join(output,'cold-'+variant+'.jsonl');if(process.env.COAST_BENCH_APPEND!=='1')await writeFile(file,'');
const admin=new Bun.SQL(url.toString(),{max:1});
try{
 for(let repeat=0;repeat<Number(process.env.COAST_BENCH_REPEATS??1);repeat++)for(const workload of cases){
  const name='coast_job_bench_'+crypto.randomUUID().replaceAll('-',''),directory=await mkdtemp(join(tmpdir(),'coast-cold-case-'));
  const childUrl=new URL(url);childUrl.pathname='/'+name;
  const input={variant,sourceRoot,workload,repeat:repeat+Number(process.env.COAST_BENCH_REPEAT_OFFSET??0),latencyMs:Number(process.env.COAST_BENCH_LATENCY_MS??80),groupMode:process.env.COAST_COLD_GROUP_MODE||undefined,episodeCount:Number(process.env.COAST_COLD_EPISODES??400)};
  const env={...process.env,DATABASE_URL:childUrl.toString(),COAST_DATA_DIR:directory};
  await admin.unsafe('CREATE DATABASE '+name+" TEMPLATE template0 ENCODING 'UTF8'");
  try{
   const migration=Bun.spawn([process.execPath,'scripts/migrate.ts'],{cwd:sourceRoot,env,stdout:'ignore',stderr:'pipe'});
   if(await migration.exited)throw new Error('Cold benchmark migration failed: '+await new Response(migration.stderr).text());
   const child=Bun.spawn([process.execPath,resolve(import.meta.dir,'cold-case.ts'),JSON.stringify(input)],{cwd:sourceRoot,env,stdout:'pipe',stderr:'pipe'});
   let timedOut=false;const timer=setTimeout(()=>{timedOut=true;child.kill();},90_000);
   const [stdout,stderr,code]=await Promise.all([new Response(child.stdout).text(),new Response(child.stderr).text(),child.exited]);clearTimeout(timer);
   if(timedOut||code!==0)throw new Error('Cold benchmark failed '+workload+': '+stderr+'\n'+stdout);
   const result=JSON.parse(stdout.trim().split('\n').at(-1)!);await appendFile(file,JSON.stringify(result)+'\n');
   console.log(JSON.stringify({variant,workload,repeat,measurements:result.measurements.map((row:any)=>({phase:row.phase,ms:Math.round(row.elapsedMs),requests:row.providerCalls,queries:row.queryCount,yields:row.yields}))}));
  }finally{await admin.unsafe('DROP DATABASE '+name+' WITH (FORCE)');await rm(directory,{recursive:true,force:true});}
 }
}finally{await admin.close();}

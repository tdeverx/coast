import {tmpdir} from 'node:os';
import {mkdirSync} from 'node:fs';
mkdirSync(process.env.COAST_JOB_BENCH_OUTPUT??new URL('../../../.data-job-performance',import.meta.url),{recursive:true});
import {resolve,join} from 'node:path';
import {mkdtemp,rm,appendFile,writeFile} from 'node:fs/promises';
const target=new URL(process.env.TEST_DATABASE_URL??'');
if(!['localhost','127.0.0.1','[::1]'].includes(target.hostname))throw new Error('Use an isolated local PostgreSQL server.');
const admin=new Bun.SQL(target.toString(),{max:1}),out=join(process.env.COAST_JOB_BENCH_OUTPUT??resolve(import.meta.dir,'../../../.data-job-performance'),'queue-matrix.jsonl');
await writeFile(out,'');
try{
 for(let repeat=0;repeat<3;repeat++)for(const scope of ['many-accounts','one-account'])for(const workers of [1,2,3,4,6,8,10,12]){
  const name='coast_job_bench_'+crypto.randomUUID().replaceAll('-',''),directory=await mkdtemp(join(tmpdir(),'coast-job-bench-'));
  const destination=new URL(target);destination.pathname='/'+name;const url=destination.toString();
  const input={scope,workers,purpose:'interactive',repeat,syntheticWork:'60ms delay plus10ms database transaction; actual Coast queue, locks and10-session pool'};
  const env={...process.env,DATABASE_URL:url,COAST_DATA_DIR:directory};
  await admin.unsafe('CREATE DATABASE '+name+" TEMPLATE template0 ENCODING 'UTF8'");
  try{
   const migration=Bun.spawn([process.execPath,'scripts/migrate.ts'],{cwd:resolve(import.meta.dir,'../../..'),env,stdout:'ignore',stderr:'pipe'});
   if(await migration.exited)throw new Error('Benchmark migration failed');
   const child=Bun.spawn([process.execPath,resolve(import.meta.dir,'queue-case.ts'),JSON.stringify(input)],{cwd:resolve(import.meta.dir,'../../..'),env,stdout:'pipe',stderr:'pipe'});
   let timedOut=false;const timer=setTimeout(()=>{timedOut=true;child.kill();},12000);
   const [stdout,stderr,code]=await Promise.all([new Response(child.stdout).text(),new Response(child.stderr).text(),child.exited]);clearTimeout(timer);
   const result=timedOut?{...input,timedOut:true,deadlineMs:12000}:code===0?JSON.parse(stdout.trim()):{...input,error:'case-failed',code,detail:stderr.slice(0,300)};
   await appendFile(out,JSON.stringify(result)+'\n');console.log(JSON.stringify(result));
  }finally{await admin.unsafe('DROP DATABASE '+name+' WITH (FORCE)');await rm(directory,{recursive:true,force:true});}
 }
}finally{await admin.close();}

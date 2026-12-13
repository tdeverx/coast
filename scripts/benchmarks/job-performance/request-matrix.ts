import {mkdirSync} from 'node:fs';
mkdirSync(process.env.COAST_JOB_BENCH_OUTPUT??new URL('../../../.data-job-performance',import.meta.url),{recursive:true});
import {resolve,join} from 'node:path';
import {appendFileSync,writeFileSync} from 'node:fs';
const cases=[
 {id:'self-hosted-fast',latencyMs:80,intervalMs:0,count:20},
 {id:'self-hosted-slow',latencyMs:400,intervalMs:0,count:20},
 {id:'igdb-slow',latencyMs:700,intervalMs:260,count:12},
 {id:'trakt-conservative-read',latencyMs:700,intervalMs:650,count:12},
 {id:'tmdb-moderate',latencyMs:250,intervalMs:100,count:16},
];
const out=join(process.env.COAST_JOB_BENCH_OUTPUT??resolve(import.meta.dir,'../../../.data-job-performance'),'request-matrix.jsonl');writeFileSync(out,'');
for(let repeat=0;repeat<3;repeat++)for(const sample of cases)for(const variant of ['baseline','start-paced-1','start-paced-2','start-paced-4','start-paced-8']){
 const concurrency=variant==='baseline'?1:Number(variant.split('-').at(-1));
 const input={...sample,variant:variant==='baseline'?'baseline':'candidate',concurrency,repeat};
 const child=Bun.spawn([process.execPath,resolve(import.meta.dir,'request-case.ts'),JSON.stringify(input)],{env:{...process.env,COAST_BENCH_CONCURRENCY:String(concurrency)},stdout:'pipe',stderr:'pipe'});
 const [stdout,stderr,code]=await Promise.all([new Response(child.stdout).text(),new Response(child.stderr).text(),child.exited]);
 if(code!==0)throw new Error('Local request benchmark failed: '+stderr);
 const result=JSON.parse(stdout.trim());
 if(result.failed||result.uniqueApplied!==sample.count+1||result.outstandingAtEnd)throw new Error('Local request accounting failed');
 appendFileSync(out,JSON.stringify(result)+'\n');
 console.log(JSON.stringify({id:sample.id,variant,repeat,elapsedMs:Math.round(result.elapsedMs),peakActive:result.peakActive}));
}

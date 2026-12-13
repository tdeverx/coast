/** Controlled generated-provider comparisons. Requires explicit release of the real Trakt baseline. */
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
const project=resolve(import.meta.dir,'../../..'),root='/private/tmp/coast-cold-benchmark';
const mode=process.argv[2]??'fixes',output=resolve(process.env.COAST_JOB_BENCH_OUTPUT??join(root,'comparisons-'+mode+'-'+Date.now()));
const release=async()=>{
 const sequence=JSON.parse(await readFile('/private/tmp/coast-real-cold/sequence.json','utf8'));
 const controlPath=resolve(sequence.traktControl??'');if(!controlPath.startsWith('/private/tmp/coast-real-cold/'))throw new Error('Unknown actual Trakt control.');
 const control=JSON.parse(await readFile(controlPath,'utf8'));if(control.provider!=='trakt')throw new Error('Actual benchmark control is not Trakt.');
 const progress=JSON.parse(await readFile(join(control.runDirectory,'progress.json'),'utf8'));
 if(sequence.phase!=='complete'||sequence.exclusiveBenchmarkWindowReleased!==true||progress.status!=='finished')throw new Error('The full real Trakt baseline has not released the benchmark database.');
};
await release();await mkdir(output,{recursive:true});
const profiles=mode==='fixes'?[
 {latency:80,cases:['movies','show','wide-show','repeated','imdb-only','missing','missing-parent','ambiguous','preexisting-complete','preexisting-shell'],variants:[['57cb-baseline',join(root,'baseline')],['fixes-serial250',join(root,'fixes-serial250-final')]]},
 {latency:400,cases:['movies','show','missing-parent'],variants:[['57cb-baseline',join(root,'baseline')],['fixes-serial250',join(root,'fixes-serial250-final')]]},
]:mode==='prefetch'?[
 {latency:80,cases:['movies','show','repeated','missing-parent','preexisting-complete','preexisting-shell'],variants:[['fixes-serial250',join(root,'fixes-serial250-final')],['normalized-prefetch250',join(root,'normalized-prefetch250-v2')]]},
 {latency:400,cases:['movies','show','repeated','missing-parent'],variants:[['fixes-serial250',join(root,'fixes-serial250-final')],['normalized-prefetch250',join(root,'normalized-prefetch250-v2')]]},
]:mode==='intensity'?[
 {latency:80,cases:['movies','show','missing-parent'],variants:[['fixes-serial50',join(root,'fixes-serial50')],['normalized-prefetch50',join(root,'normalized-prefetch50')]]},
 {latency:400,cases:['movies','show','missing-parent'],variants:[['fixes-serial50',join(root,'fixes-serial50')],['normalized-prefetch50',join(root,'normalized-prefetch50')]]},
]:[];
if(!profiles.length)throw new Error('Choose fixes, prefetch or intensity.');
await writeFile(join(output,'protocol.json'),JSON.stringify({mode,repeats:3,balancedOrder:'baseline/candidate, candidate/baseline, baseline/candidate',profiles,boundary:'Fresh disposable database and app process per case; synthetic read-only Trakt/TMDB transports. No production/live provider writes.'},null,2)+'\n');
for(const profile of profiles)for(let repeat=0;repeat<3;repeat++)for(const workload of profile.cases){
 const variants=repeat%2?[...profile.variants].reverse():profile.variants;
 for(const [variant,sourceRoot]of variants){
  await release();
  const name=variant+'-'+profile.latency;
  const child=Bun.spawn([process.execPath,resolve(import.meta.dir,'cold-matrix.ts'),sourceRoot,name,workload],{cwd:project,env:{...process.env,COAST_JOB_BENCH_OUTPUT:output,COAST_BENCH_APPEND:'1',COAST_BENCH_REPEATS:'1',COAST_BENCH_REPEAT_OFFSET:String(repeat),COAST_BENCH_LATENCY_MS:String(profile.latency)},stdout:'pipe',stderr:'pipe'});
  const [stdout,stderr,code]=await Promise.all([new Response(child.stdout).text(),new Response(child.stderr).text(),child.exited]);
  if(code)throw new Error('Controlled cold case failed: '+stderr+stdout);
  console.log(stdout.trim());
 }
 if(mode==='prefetch'){
  const recent=await Promise.all(profile.variants.map(async([variant])=>JSON.parse((await readFile(join(output,'cold-'+variant+'-'+profile.latency+'.jsonl'),'utf8')).trim().split('\n').at(-1)!)));
  const [serial,candidate]=recent.map(row=>row.measurements.find((entry:any)=>entry.phase==='cold'));
  if(candidate.providerCalls>serial.providerCalls)throw new Error('Meaningful research failure: prefetch increased remote reads for '+workload+' at'+profile.latency+'ms. Results preserved; review before continuing.');
 }
}
console.log('Controlled cold results: '+output);

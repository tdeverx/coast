import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const input=JSON.parse(process.argv[2]);
const module=await import(pathToFileURL(input.variant==='baseline'?resolve(import.meta.dir,'../../../src/lib/server/security/request-priority.ts'):resolve(import.meta.dir,'candidate-request-priority.ts')).href);
const {queueProviderRequest,requestPriority,providerRequestMetrics}=module;
const origin='fixture-'+crypto.randomUUID(),times:number[]=[],seen=new Set<number>();
let active=0,peakActive=0,peakRss=process.memoryUsage().rss,maxLoopLag=0,urgentStarted=0;
const payload=JSON.stringify(Array.from({length:64},(_,id)=>({id,title:'Title '+id,genres:['Drama','Comedy'],tags:['sample','metadata','fixture']})));
const cpu=process.cpuUsage(),started=performance.now();
let tick=performance.now();
const timer=setInterval(()=>{const now=performance.now();maxLoopLag=Math.max(maxLoopLag,now-tick-25);tick=now;peakRss=Math.max(peakRss,process.memoryUsage().rss);},25);
const work=async(id:number)=>{
 times.push(performance.now()-started);active++;peakActive=Math.max(peakActive,active);
 try{
  if(id<0)urgentStarted=performance.now();
  await Bun.sleep(input.latencyMs);
  const values=JSON.parse(payload);values.sort((a:any,b:any)=>b.id-a.id);
  if(values.length!==64||seen.has(id))throw new Error('Corrupt or duplicated local work');
  seen.add(id);
 }finally{active--;}
};
const tasks=Array.from({length:input.count},(_,id)=>requestPriority.run(3,()=>queueProviderRequest(origin,input.intervalMs,()=>work(id),undefined,120000)));
await Bun.sleep(Math.max(1,Math.floor(input.latencyMs/2)));
const urgentQueued=performance.now();
tasks.push(requestPriority.run(0,()=>queueProviderRequest(origin,input.intervalMs,()=>work(-1),undefined,120000)));
const outcomes=await Promise.allSettled(tasks);
clearInterval(timer);
const elapsedMs=performance.now()-started,used=process.cpuUsage(cpu);
const gaps=times.slice(1).map((v,i)=>v-times[i]);
console.log(JSON.stringify({...input,elapsedMs,throughputPerSecond:tasks.length/(elapsedMs/1000),peakActive,minStartGapMs:gaps.length?Math.min(...gaps):0,urgentWaitMs:urgentStarted-urgentQueued,cpuMs:(used.user+used.system)/1000,peakRssBytes:Math.max(peakRss,process.memoryUsage().rss),maxLoopLagMs:Math.max(0,maxLoopLag),fulfilled:outcomes.filter(v=>v.status==='fulfilled').length,failed:outcomes.filter(v=>v.status==='rejected').length,uniqueApplied:seen.size,outstandingAtEnd:providerRequestMetrics().providerOutstanding}));

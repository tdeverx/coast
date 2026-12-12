import {appendFileSync,mkdirSync} from 'node:fs';
import {afterAll} from 'bun:test';
const entries=new Map<string,{count:number;failed:number;totalMs:number;minMs:number;maxMs:number;samples:number[]}>();
const begun=performance.now(),cpu=process.cpuUsage(),startMemory=process.memoryUsage();
let peakRss=startMemory.rss;
(globalThis as any).__coastJobBenchSpan=async(name:string,work:()=>unknown)=>{
 const started=performance.now();let failed=false;
 try{return await work();}catch(cause){failed=true;throw cause;}
 finally{
  const duration=performance.now()-started;
  const row=entries.get(name)??{count:0,failed:0,totalMs:0,minMs:Infinity,maxMs:0,samples:[]};
  row.count++;row.failed+=Number(failed);row.totalMs+=duration;row.minMs=Math.min(row.minMs,duration);row.maxMs=Math.max(row.maxMs,duration);
  if(!failed&&row.samples.length<10000)row.samples.push(duration);
  entries.set(name,row);
 }
};
const timer=setInterval(()=>{peakRss=Math.max(peakRss,process.memoryUsage().rss);},50);timer.unref();
let flushed=false;
function flush(){
 if(flushed)return;flushed=true;
 clearInterval(timer);const output=process.env.COAST_JOB_BENCH_DIR;if(!output)return;
 mkdirSync(output,{recursive:true});const used=process.cpuUsage(cpu);
 appendFileSync(output+'/spans.jsonl',JSON.stringify({pid:process.pid,elapsedMs:performance.now()-begun,cpuUserMs:used.user/1000,cpuSystemMs:used.system/1000,peakRssBytes:Math.max(peakRss,process.memoryUsage().rss),instrumentation:'nested fixture spans; do not sum timings; sampling overhead shared across variants',entries:Object.fromEntries(entries)})+'\n');
}
afterAll(flush);
process.on('exit',flush);

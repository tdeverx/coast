import {getSql,closeDb} from '../../../src/lib/server/db/index.ts';
import {enqueueAction,registerActionHandler,runQueueOnce} from '../../../src/lib/server/queue/index.ts';
const input=JSON.parse(process.argv[2]);
if(!new URL(process.env.DATABASE_URL??'').pathname.startsWith('/coast_job_bench_'))throw new Error('This case requires its own disposable benchmark database.');
const db=getSql(),count=24,users=Array.from({length:input.scope==='one-account'?1:count},()=>crypto.randomUUID());
for(const id of users)await db`insert into users(id,username,role) values(${id},${'fixture-'+id},'admin')`;
const kind='benchmark.probe';let active=0,maxActive=0,completed=0;
registerActionHandler(kind,async()=>{
 active++;maxActive=Math.max(maxActive,active);
 try{await Bun.sleep(60);await db.begin(async tx=>{await tx`select pg_sleep(0.01)`;});completed++;}
 finally{active--;}
});
for(let i=0;i<count;i++)await enqueueAction({userId:users[i%users.length],kind,purpose:input.purpose,payload:{}});
let peakRss=process.memoryUsage().rss,maxLoopLag=0,tick=performance.now();
const timer=setInterval(()=>{const now=performance.now();maxLoopLag=Math.max(maxLoopLag,now-tick-25);tick=now;peakRss=Math.max(peakRss,process.memoryUsage().rss);},25);
let probing=true;const probes:number[]=[];
const probe=(async()=>{while(probing){const t=performance.now();await db`select 1`;probes.push(performance.now()-t);await Bun.sleep(20);}})();
const cpu=process.cpuUsage(),started=performance.now();
await Promise.all(Array.from({length:input.workers},(_,index)=>(async()=>{
 while(completed<count){const worked=await runQueueOnce(index===0&&input.workers>1);if(!worked)await Bun.sleep(20);}
})()));
probing=false;await probe;clearInterval(timer);
const [states]=await db`select count(*) filter(where state='succeeded')::int as succeeded,count(*) filter(where state='failed')::int as failed from outbox_actions`;
const elapsedMs=performance.now()-started,used=process.cpuUsage(cpu);probes.sort((a,b)=>a-b);
const result={...input,count,elapsedMs,maxActive,completed,...states,cpuMs:(used.user+used.system)/1000,peakRssBytes:Math.max(peakRss,process.memoryUsage().rss),maxLoopLagMs:Math.max(0,maxLoopLag),probeSamples:probes.length,probeMedianMs:probes[Math.floor(probes.length/2)]??null,probeP95Ms:probes[Math.min(probes.length-1,Math.floor(probes.length*.95))]??null,probeMaxMs:probes.at(-1)??null};
await closeDb({timeout:2});console.log(JSON.stringify(result));
if(states.succeeded!==count||states.failed||completed!==count)process.exitCode=1;

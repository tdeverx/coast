import {test,expect,beforeEach,afterAll} from 'bun:test';
import {queueProviderRequest,providerRequestMetrics,requestPriority,deferProviderRequests} from './candidate-request-priority';
const originalConcurrency=process.env.COAST_BENCH_CONCURRENCY;
beforeEach(()=>{process.env.COAST_BENCH_CONCURRENCY='4';});
afterAll(()=>{if(originalConcurrency===undefined)delete process.env.COAST_BENCH_CONCURRENCY;else process.env.COAST_BENCH_CONCURRENCY=originalConcurrency;});
test('four parallel slots retain start spacing and return every slot',async()=>{
 const origin=crypto.randomUUID(),starts:number[]=[];let active=0,max=0;
 await Promise.all(Array.from({length:20},()=>queueProviderRequest(origin,10,async()=>{
  starts.push(performance.now());active++;max=Math.max(max,active);try{await Bun.sleep(45);}finally{active--;}
 })));
 expect(max).toBe(4);
 expect(starts.slice(1).every((t,i)=>t-starts[i]>=8)).toBe(true);
 expect(providerRequestMetrics().providerOutstanding).toBe(0);
});
test('cooldown stops new dispatches even while earlier requests finish',async()=>{
 const origin=crypto.randomUUID(),starts:number[]=[];let until=0,atFence=0;
 await Promise.all(Array.from({length:14},(_,i)=>queueProviderRequest(origin,2,async()=>{
  starts.push(performance.now());
  await Bun.sleep(20);
  if(i===0){until=performance.now()+80;atFence=starts.length;deferProviderRequests(origin,80);}
 })));
 expect(starts.length).toBe(14);
 expect(starts.slice(atFence).every(t=>t>=until-3)).toBe(true);
 expect(providerRequestMetrics().providerOutstanding).toBe(0);
});
test('queued cancellations and deadlines cannot acquire active slots',async()=>{
 const origin=crypto.randomUUID(),releases:(()=>void)[]=[];let called=0;
 const active=Array.from({length:4},()=>queueProviderRequest(origin,0,()=>new Promise<void>(r=>releases.push(r))));
 expect(providerRequestMetrics().providerOutstanding).toBe(4);
 const controller=new AbortController();
 const aborted=queueProviderRequest(origin,0,async()=>{called++;},controller.signal).catch(e=>e);
 const expired=queueProviderRequest(origin,0,async()=>{called++;},undefined,10).catch(e=>e);
 controller.abort();await Bun.sleep(20);await Promise.all([aborted,expired]);
 expect(called).toBe(0);expect(providerRequestMetrics().providerOutstanding).toBe(4);
 releases.forEach(r=>r());await Promise.all(active);
 expect(providerRequestMetrics().providerOutstanding).toBe(0);
});
test('foreground work takes the next free slot without exceeding the cap',async()=>{
 const origin=crypto.randomUUID(),releases:(()=>void)[]=[],order:string[]=[];
 const active=Array.from({length:4},()=>queueProviderRequest(origin,0,()=>new Promise<void>(r=>releases.push(r))));
 const background=Array.from({length:12},()=>requestPriority.run(3,()=>queueProviderRequest(origin,0,async()=>{order.push('background');await Bun.sleep(2);})));
 const urgent=requestPriority.run(0,()=>queueProviderRequest(origin,0,async()=>{order.push('urgent');}));
 releases[0]();await urgent;expect(order[0]).toBe('urgent');
 releases.slice(1).forEach(r=>r());await Promise.all([...active,...background]);
 expect(providerRequestMetrics().providerOutstanding).toBe(0);
});

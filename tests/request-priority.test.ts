import {test,expect} from 'bun:test';
import {idlePacingUntil,deferProviderRequests,queueProviderRequest,requestPriority,providerJob,registerJobRequestPriority,updateJobRequestPriority,releaseJobRequestPriority} from '../src/lib/server/security/request-priority';
test('requests serialize and urgent work slots between background requests',async()=>{
 const origin=crypto.randomUUID(),order:string[]=[];
 let release!:()=>void,entered!:()=>void;
 const ready=new Promise<void>(r=>entered=r),gate=new Promise<void>(r=>release=r);
 const first=requestPriority.run(3,()=>queueProviderRequest(origin,0,async()=>{order.push('first');entered();await gate;}));await ready;
 const background=requestPriority.run(3,()=>queueProviderRequest(origin,0,async()=>{order.push('background');}));
 const interactive=requestPriority.run(1,()=>queueProviderRequest(origin,0,async()=>{order.push('interactive');}));
 const initial=requestPriority.run(0,()=>queueProviderRequest(origin,0,async()=>{order.push('initial');}));
 release();await Promise.all([first,background,interactive,initial]);expect(order).toEqual(['first','initial','interactive','background']);
});
test('cancelled queued requests never call the provider',async()=>{
 const origin=crypto.randomUUID(),controller=new AbortController();let release!:()=>void,called=false;
 const first=queueProviderRequest(origin,0,()=>new Promise<void>(r=>release=r));
 const next=queueProviderRequest(origin,0,async()=>{called=true;},controller.signal);
 controller.abort(new Error('cancelled'));await expect(next).rejects.toThrow('cancelled');release();await first;expect(called).toBe(false);
});
test('queued calls retain their own task context',async()=>{
 const origin=crypto.randomUUID();let release!:()=>void;
 const first=requestPriority.run(3,()=>queueProviderRequest(origin,0,()=>new Promise<void>(r=>release=r)));
 const next=requestPriority.run(0,()=>queueProviderRequest(origin,0,async()=>requestPriority.getStore()));release();await first;expect(await next).toBe(0);
});

test('promoting an active job reorders its already queued HTTP request',async()=>{
 const origin=crypto.randomUUID(),id=crypto.randomUUID(),order:string[]=[];
 let release!:()=>void;
 const active=queueProviderRequest(origin,0,()=>new Promise<void>(resolve=>release=resolve));
 registerJobRequestPriority(id,3);
 try{
  const promoted=providerJob.run(id,()=>requestPriority.run(3,()=>queueProviderRequest(origin,0,async()=>{order.push('promoted');})));
  const live=requestPriority.run(2,()=>queueProviderRequest(origin,0,async()=>{order.push('live');}));
  updateJobRequestPriority(id,1);
  release();await Promise.all([active,promoted,live]);
  expect(order).toEqual(['promoted','live']);
 }finally{releaseJobRequestPriority(id);}
});

test('background admission reserves per-origin slots for urgent calls and releases cancelled ownership',async()=>{
 const {ProviderQueueBusyError,providerRequestLimits:limits,providerRequestMetrics}=await import('../src/lib/server/security/request-priority');
 const origin=crypto.randomUUID(),controllers:AbortController[]=[],pending:Promise<unknown>[]=[];let release!:()=>void,calls=0;
 const first=queueProviderRequest(origin,0,()=>new Promise<void>(r=>release=r));
 const enqueue=(priority:0|3)=>{const controller=new AbortController();controllers.push(controller);pending.push(requestPriority.run(priority,()=>queueProviderRequest(origin,0,async()=>{calls++;},controller.signal)).catch(error=>error));};
 try{
  for(let i=1;i<limits.perOrigin-limits.urgentPerOrigin;i++)enqueue(3);
  const rejected=await requestPriority.run(3,()=>queueProviderRequest(origin,0,async()=>{calls++;})).catch(error=>error);
  expect(rejected).toBeInstanceOf(ProviderQueueBusyError);expect(rejected).toMatchObject({status:503,code:'provider_queue_busy'});
  for(let i=0;i<limits.urgentPerOrigin;i++)enqueue(0);
  await expect(requestPriority.run(0,()=>queueProviderRequest(origin,0,async()=>{calls++;}))).rejects.toBeInstanceOf(ProviderQueueBusyError);
  expect(providerRequestMetrics().providerWaiting).toBe(limits.perOrigin-1);
 }finally{for(const c of controllers)c.abort();release();await Promise.all([first,...pending]);}
 expect(calls).toBe(0);expect(providerRequestMetrics().providerOutstanding).toBe(0);
 // Released admission can be reused immediately.
 await queueProviderRequest(origin,0,async()=>{calls++;});expect(calls).toBe(1);
});

test('global admission counts running work and reserves urgent capacity across origins',async()=>{
 const {ProviderQueueBusyError,providerRequestLimits:limits,providerRequestMetrics}=await import('../src/lib/server/security/request-priority');
 const releases:(()=>void)[]=[],controllers:AbortController[]=[],pending:Promise<unknown>[]=[];
 const origins=Array.from({length:5},()=>crypto.randomUUID());let calls=0;
 const queue=(origin:string,priority:0|3,active=false)=>{
  const controller=new AbortController();controllers.push(controller);
  pending.push(requestPriority.run(priority,()=>queueProviderRequest(origin,0,async()=>{
   if(active)await new Promise<void>(r=>releases.push(r));else calls++;
  },controller.signal,undefined,'start',4)).catch(error=>error));
 };
 try{
  for(const origin of origins){for(let i=0;i<4;i++)queue(origin,3,true);for(let i=4;i<96;i++)queue(origin,3);}
  expect(providerRequestMetrics().providerOutstanding).toBe(limits.overall-limits.urgentOverall);
  await expect(requestPriority.run(3,()=>queueProviderRequest(crypto.randomUUID(),0,async()=>{calls++;}))).rejects.toBeInstanceOf(ProviderQueueBusyError);
  for(let i=0;i<limits.urgentOverall;i++)queue(origins[i%origins.length],0);
  expect(providerRequestMetrics().providerOutstanding).toBe(limits.overall);
  await expect(queueProviderRequest(crypto.randomUUID(),0,async()=>{calls++;})).rejects.toBeInstanceOf(ProviderQueueBusyError);
 }finally{for(const c of controllers)c.abort();for(const release of releases)release();await Promise.all(pending);}
 expect(calls).toBe(0);expect(providerRequestMetrics().providerOutstanding).toBe(0);
});

test('idle lanes expire after pacing, while reusing a lane retains its cooldown',async()=>{
 const {deferProviderRequests,providerRequestMetrics}=await import('../src/lib/server/security/request-priority');
 const origins=providerRequestMetrics().providerOrigins,origin=crypto.randomUUID();
 const order:string[]=[];let release!:()=>void;
 const first=queueProviderRequest(origin,5,()=>new Promise<void>(r=>release=r));
 deferProviderRequests(origin,25);
 const second=queueProviderRequest(origin,0,async()=>{order.push('second');});
 release();await first;
 expect(order).toEqual([]);expect(providerRequestMetrics().providerOrigins).toBe(origins+1);
 await second;expect(order).toEqual(['second']);
 await Bun.sleep(10);expect(providerRequestMetrics().providerOrigins).toBe(origins);
});

test('an entirely cancelled cooldown wait releases its waiting timer without losing the cooldown',async()=>{
 const {deferProviderRequests,providerRequestMetrics}=await import('../src/lib/server/security/request-priority');
 const origin=crypto.randomUUID();let release!:()=>void;
 const active=queueProviderRequest(origin,0,()=>new Promise<void>(r=>release=r));
 deferProviderRequests(origin,30);
 const controller=new AbortController();let called=false;
 const cancelled=queueProviderRequest(origin,0,async()=>{called=true;},controller.signal);
 release();await active;controller.abort();await expect(cancelled).rejects.toBeDefined();
 expect(providerRequestMetrics().providerOutstanding).toBe(0);
 const next=queueProviderRequest(origin,0,async()=>{called=true;});expect(called).toBe(false);await next;expect(called).toBe(true);
});

test('reserved urgent admission keeps oldest background work progressing between urgent bursts',async()=>{
 const origin=crypto.randomUUID(),order:string[]=[];let release!:()=>void;
 const active=queueProviderRequest(origin,0,()=>new Promise<void>(r=>release=r));
 const background=requestPriority.run(3,()=>queueProviderRequest(origin,0,async()=>{order.push('background');}));
 const urgent=Array.from({length:10},(_,index)=>requestPriority.run(0,()=>queueProviderRequest(origin,0,async()=>{order.push(`urgent-${index}`);})));
 release();await Promise.all([active,background,...urgent]);
 expect(order.slice(0,8)).toEqual(Array.from({length:8},(_,index)=>`urgent-${index}`));
 expect(order[8]).toBe('background');
});

test('queue wait expires independently of provider I/O and releases admission',async()=>{
 const {ProviderQueueTimeoutError,providerRequestMetrics}=await import('../src/lib/server/security/request-priority');
 const origin=crypto.randomUUID();let release!:()=>void,called=false;
 const running=queueProviderRequest(origin,0,()=>new Promise<void>(r=>release=r));
 try{
  const queued=queueProviderRequest(origin,0,async()=>{called=true;},undefined,20);
  await expect(queued).rejects.toBeInstanceOf(ProviderQueueTimeoutError);
  expect(called).toBe(false);expect(providerRequestMetrics().providerWaiting).toBe(0);
 }finally{release();await running;}
 await queueProviderRequest(origin,0,async()=>{called=true;});expect(called).toBe(true);
});

test('queue deadline is cleared on admission and does not time out active work',async()=>{
 let release!:()=>void;const origin=crypto.randomUUID();
 const request=queueProviderRequest(origin,0,()=>new Promise<string>(r=>release=()=>r('completed')),undefined,10);
 await Bun.sleep(25);release();expect(await request).toBe('completed');
});

test('start-paced reads absorb elapsed I/O while preserving serial ownership',async()=>{
 const origin=crypto.randomUUID();let active=0,peak=0;
 const first=queueProviderRequest(origin,80,async()=>{
  active++;peak=Math.max(peak,active);await Bun.sleep(100);active--;
 },undefined,undefined,'start');
 await first;
 // A completion-paced gap would exceed this admission deadline. Slow network
 // I/O has already satisfied the start-paced gap, so the next read can run.
 await queueProviderRequest(origin,0,async()=>{
  active++;peak=Math.max(peak,active);active--;
 },undefined,30,'start');
 expect(peak).toBe(1);
});

test('an upstream cooldown survives long start-paced I/O and a cancelled queue wait',async()=>{
 const {deferProviderRequests,ProviderQueueTimeoutError}=await import('../src/lib/server/security/request-priority');
 const origin=crypto.randomUUID();let calls=0;
 await queueProviderRequest(origin,10,async()=>{
  await Bun.sleep(20);deferProviderRequests(origin,80);
 },undefined,undefined,'start');
 await expect(queueProviderRequest(origin,0,async()=>{calls++;},undefined,20,'start')).rejects.toBeInstanceOf(ProviderQueueTimeoutError);
 expect(calls).toBe(0);
 await queueProviderRequest(origin,0,async()=>{calls++;},undefined,200,'start');
 expect(calls).toBe(1);
});

test('fast start-paced reads retain their minimum spacing',async()=>{
 const origin=crypto.randomUUID(),starts:number[]=[];
 for(let i=0;i<3;i++)await queueProviderRequest(origin,30,async()=>{starts.push(Date.now());},undefined,undefined,'start');
 expect(starts[1]-starts[0]).toBeGreaterThanOrEqual(30);
 expect(starts[2]-starts[1]).toBeGreaterThanOrEqual(30);
});

test('known long cooldowns release waiting and new admission without timing out or attempting I/O',async()=>{
 const {deferProviderRequests,providerRequestMetrics}=await import('../src/lib/server/security/request-priority');
 const origin=crypto.randomUUID();let release!:()=>void,calls=0;
 const running=queueProviderRequest(origin,0,()=>new Promise<void>(resolve=>release=resolve));
 const cooldown=(remainingMs:number)=>Object.assign(new Error('Upstream cooldown'),{remainingMs});
 const controller=new AbortController();
 const waiting=queueProviderRequest(origin,0,async()=>{calls++;},controller.signal,25,'start',4,cooldown);
 deferProviderRequests(origin,80);
 expect(providerRequestMetrics().providerWaiting).toBe(0);
 await expect(waiting).rejects.toMatchObject({message:'Upstream cooldown'});
 await expect(queueProviderRequest(origin,0,async()=>{calls++;},undefined,25,'start',4,cooldown)).rejects.toMatchObject({message:'Upstream cooldown'});
 controller.abort();release();await running;
 expect(calls).toBe(0);
 expect(providerRequestMetrics().providerOutstanding).toBe(0);
 await queueProviderRequest(origin,0,async()=>{calls++;},undefined,200,'start',4,cooldown);
 expect(calls).toBe(1);
});

test('bounded reads overlap four at a time, retain spacing and preserve their task contexts',async()=>{
 const {providerRequestMetrics}=await import('../src/lib/server/security/request-priority');
 const origin=crypto.randomUUID(),starts:number[]=[],contexts:number[]=[];let active=0,peak=0;
 await Promise.all(Array.from({length:16},(_,index)=>requestPriority.run((index%4) as 0|1|2|3,
  ()=>queueProviderRequest(origin,10,async()=>{
   starts.push(performance.now());contexts.push(requestPriority.getStore()!);active++;peak=Math.max(peak,active);
   try{await Bun.sleep(45);expect(requestPriority.getStore()).toBe((index%4) as 0|1|2|3);}finally{active--;}
  },undefined,undefined,'start',4))));
 expect(peak).toBe(4);
 expect(starts.slice(1).every((value,index)=>value-starts[index]>=8)).toBe(true);
 expect(contexts).toHaveLength(16);
 expect(providerRequestMetrics().providerOutstanding).toBe(0);
});

test('foreground reads take the next free parallel slot ahead of queued background reads',async()=>{
 const origin=crypto.randomUUID(),releases:(()=>void)[]=[],order:string[]=[];
 const first=Array.from({length:4},()=>queueProviderRequest(origin,0,()=>new Promise<void>(resolve=>releases.push(resolve)),undefined,undefined,'start',4));
 const background=Array.from({length:8},()=>requestPriority.run(3,()=>queueProviderRequest(origin,0,async()=>{order.push('background');},undefined,undefined,'start',4)));
 const urgent=requestPriority.run(0,()=>queueProviderRequest(origin,0,async()=>{order.push('foreground');},undefined,undefined,'start',4));
 try{releases[0]();await urgent;expect(order[0]).toBe('foreground');}
 finally{releases.forEach(release=>release());await Promise.all([...first,...background,urgent]);}
});

test('exclusive entries wait for active reads and prevent later equal-priority reads from passing',async()=>{
 const origin=crypto.randomUUID(),releases:(()=>void)[]=[],order:string[]=[];
 let active=0,releaseWrite!:()=>void,writeStarted!:()=>void;
 const ready=new Promise<void>(resolve=>writeStarted=resolve);
 const first=Array.from({length:4},()=>queueProviderRequest(origin,0,async()=>{
  active++;await new Promise<void>(resolve=>releases.push(resolve));active--;
 },undefined,undefined,'start',4));
 const write=queueProviderRequest(origin,0,async()=>{
  active++;order.push('write');expect(active).toBe(1);writeStarted();
  await new Promise<void>(resolve=>releaseWrite=resolve);active--;
 });
 const later=queueProviderRequest(origin,0,async()=>{active++;order.push('later-read');expect(active).toBe(1);active--;},undefined,undefined,'start',4);
 try{
  releases[0]();await first[0];expect(order).toEqual([]);
  releases.slice(1).forEach(release=>release());await ready;
  expect(order).toEqual(['write']);releaseWrite();await Promise.all([write,later]);
  expect(order).toEqual(['write','later-read']);
 }finally{releases.forEach(release=>release());releaseWrite?.();await Promise.allSettled([...first,write,later]);}
});

test('direct metadata reads do not overtake a queued exclusive write at equal priority',async()=>{
 const origin=crypto.randomUUID(),order:string[]=[];let release!:()=>void;
 const active=queueProviderRequest(origin,0,()=>new Promise<void>(resolve=>release=resolve),undefined,undefined,'dispatch',4);
 const write=queueProviderRequest(origin,0,async()=>{order.push('write');});
 const read=queueProviderRequest(origin,0,async()=>{order.push('read');},undefined,undefined,'dispatch',4);
 release();await Promise.all([active,write,read]);
 expect(order).toEqual(['write','read']);
});

test('a rolling second still limits metadata dispatches when spacing alone would allow a burst',async()=>{
 const origin=crypto.randomUUID(),controller=new AbortController(),starts:number[]=[];
 const read=()=>queueProviderRequest(origin,1,async gate=>{
  await gate!(controller.signal,async()=>{starts.push(Date.now());});
 },undefined,undefined,'dispatch',4);
 await Promise.all(Array.from({length:40},read));
 // A briefly idle lane must retain its dispatch history.
 await Bun.sleep(15);await read();
 expect(starts[40]-starts[0]).toBeGreaterThanOrEqual(1000);
});

test('cooldowns remain authoritative while other parallel responses finish',async()=>{
 const {deferProviderRequests,providerRequestMetrics}=await import('../src/lib/server/security/request-priority');
 const origin=crypto.randomUUID(),releases:(()=>void)[]=[];
 const first=Array.from({length:4},()=>queueProviderRequest(origin,0,()=>new Promise<void>(resolve=>releases.push(resolve)),undefined,undefined,'start',4));
 let began=0;
 const next=queueProviderRequest(origin,0,async()=>{began=Date.now();},undefined,undefined,'start',4);
 const until=Date.now()+60;deferProviderRequests(origin,60);
 try{
  releases[0]();await first[0];expect(began).toBe(0);
  releases[1]();await first[1];expect(began).toBe(0);
  await next;expect(began).toBeGreaterThanOrEqual(until);
 }finally{releases.forEach(release=>release());await Promise.allSettled([...first,next]);}
 expect(providerRequestMetrics().providerOutstanding).toBe(0);
});

test('parallel active reads count toward per-origin admission and cancelled waits return ownership',async()=>{
 const {ProviderQueueBusyError,ProviderQueueTimeoutError,providerRequestLimits:limits,providerRequestMetrics}=await import('../src/lib/server/security/request-priority');
 const origin=crypto.randomUUID(),releases:(()=>void)[]=[],controllers:AbortController[]=[],waiting:Promise<unknown>[]=[];
 let calls=0;
 const active=Array.from({length:4},()=>requestPriority.run(3,()=>queueProviderRequest(origin,0,()=>new Promise<void>(resolve=>releases.push(resolve)),undefined,undefined,'start',4)));
 const expired=queueProviderRequest(origin,0,async()=>{calls++;},undefined,10,'start',4);
 await expect(expired).rejects.toBeInstanceOf(ProviderQueueTimeoutError);
 try{
  for(let i=4;i<limits.perOrigin;i++){
   const controller=new AbortController();controllers.push(controller);
   waiting.push(requestPriority.run(i<limits.perOrigin-limits.urgentPerOrigin?3:0,()=>queueProviderRequest(origin,0,async()=>{calls++;},controller.signal,undefined,'start',4)).catch(error=>error));
  }
  expect(providerRequestMetrics().providerOutstanding).toBe(limits.perOrigin);
  expect(providerRequestMetrics().providerWaiting).toBe(limits.perOrigin-4);
  await expect(queueProviderRequest(origin,0,async()=>{},undefined,undefined,'start',4)).rejects.toBeInstanceOf(ProviderQueueBusyError);
 }finally{controllers.forEach(controller=>controller.abort());releases.forEach(release=>release());await Promise.all([...active,...waiting]);}
 expect(calls).toBe(0);expect(providerRequestMetrics().providerOutstanding).toBe(0);
});

test('queued job and resource promotions immediately reconsider spare parallel capacity',async()=>{
 const {providerResource,registerResourcePriority,promoteResourcePriority,releaseResourcePriority}=await import('../src/lib/server/security/request-priority');
 for(const kind of ['job','resource']){
  const origin=crypto.randomUUID(),id=crypto.randomUUID();let release!:()=>void,started=false;
  const active=queueProviderRequest(origin,0,()=>new Promise<void>(resolve=>release=resolve),undefined,undefined,'start',4);
  const write=requestPriority.run(1,()=>queueProviderRequest(origin,0,async()=>{}));
  if(kind==='job')registerJobRequestPriority(id,3);
  else requestPriority.run(3,()=>registerResourcePriority(id));
  const run=()=>requestPriority.run(3,()=>queueProviderRequest(origin,0,async()=>{started=true;},undefined,undefined,'start',4));
  const read=kind==='job'?providerJob.run(id,run):providerResource.run(id,run);
  try{
   expect(started).toBe(false);
   if(kind==='job')updateJobRequestPriority(id,0);
   else requestPriority.run(0,()=>promoteResourcePriority(id));
   expect(started).toBe(true);await read;
  }finally{
   release();await Promise.allSettled([active,write,read]);
   if(kind==='job')releaseJobRequestPriority(id);else releaseResourcePriority(id);
  }
 }
});

test('only an idle ordinary pacing interval can be spent on other work',async()=>{
 const origin=crypto.randomUUID();
 expect(idlePacingUntil(origin)).toBe(0);
 await queueProviderRequest(origin,5000,async()=>{});
 expect(idlePacingUntil(origin)).toBeGreaterThan(Date.now());
 const controller=new AbortController();
 const waiting=queueProviderRequest(origin,0,async()=>{},controller.signal);
 expect(idlePacingUntil(origin)).toBe(0);
 controller.abort();
 await expect(waiting).rejects.toBeDefined();
 deferProviderRequests(origin,10000);
 expect(idlePacingUntil(origin)).toBe(0);
});

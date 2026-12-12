/** No database/provider network. Real TMDB normalization with isolated lookahead hooks. */
import {test,expect,spyOn} from 'bun:test';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=resolve(process.env.COAST_COLD_NORMALIZED_SNAPSHOT??'/private/tmp/coast-cold-benchmark/normalized-prefetch250');
if(!root.startsWith('/private/tmp/'))throw new Error('Test only an isolated snapshot.');
const load=(file:string)=>import(pathToFileURL(resolve(root,file)).href);
const {openPreparedTmdbWindow}=await load('src/lib/providers/tmdb/import-prefetch-experiment.server.ts');
const {TmdbAdapter}=await load('src/lib/providers/tmdb/adapter.server.ts');
const execution=await load('src/lib/server/queue/execution.ts');
const {ProviderHttpError}=await load('src/lib/server/security/provider-fetch.ts');
const owner=(work:()=>Promise<void>)=>execution.jobExecution.run({id:crypto.randomUUID(),attempts:1,purpose:'manual',started:performance.now(),checkpoints:0},work);
const stats=()=>((globalThis as any)[Symbol.for('coast.cold-public-prefetch.metrics')]??[]).at(-1);

test('a >2MiB raw cast response normalizes once and is cloned through serial application',async()=>{
 const raw={id:1,title:'Large credits',credits:{cast:Array.from({length:12000},(_,id)=>({id:id+1,name:'Actor '+id,character:'C'.repeat(220)}))}};
 expect(new TextEncoder().encode(JSON.stringify(raw)).byteLength).toBeGreaterThan(2*1024**2);
 let reads=0;const adapter=new TmdbAdapter(async()=>{reads++;return raw;},'en-US','GB','scope');
 await owner(async()=>{
  const window=openPreparedTmdbWindow([{kind:'movie',id:'1',firstUse:0}],adapter);
  await window.before(0);
  const a=await adapter.details('movie','1',false),b=await adapter.details('movie','1',false);
  expect(a.cast).toHaveLength(40);expect(new TextEncoder().encode(JSON.stringify(a)).byteLength).toBeLessThan(100_000);
  a.cast[0].name='Changed';expect(b.cast[0].name).toBe('Actor 0');expect(reads).toBe(1);
  window.after(0);await window.close();
  expect(stats().unusedPrefetched).toBe(0);
  await adapter.details('movie','1',false);expect(reads).toBe(2);
 });
});

test('oversized normalized payloads pause lookahead and remain pinned until consumed',async()=>{
 const overview='X'.repeat(3*1024**2),reads=new Map<string,number>();
 const adapter=new TmdbAdapter(async(path:string)=>{const id=new URL(path,'https://fixture.invalid').pathname.split('/').at(-1)!;reads.set(id,(reads.get(id)??0)+1);return {id:Number(id),title:'Large overview',overview};},'en-US','GB','scope');
 await owner(async()=>{
  const targets=Array.from({length:6},(_,index)=>({kind:'movie',id:String(index+1),firstUse:index}));
  const window=openPreparedTmdbWindow(targets,adapter);
  for(let i=0;i<targets.length;i++){
   await window.before(i);const metadata=await adapter.details('movie',targets[i].id,false);expect(metadata.overview.length).toBe(overview.length);window.after(i);
  }
  await window.close();expect([...reads.values()]).toEqual([1,1,1,1,1,1]);
  expect(stats().peakReservations).toBeLessThanOrEqual(4);expect(stats().peakNormalizedBytes).toBeGreaterThan(8*1024**2);expect(stats().unusedPrefetched).toBe(0);
 });
});

test('cache hits recheck native job policy and manual reads outside the window remain fresh',async()=>{
 let reads=0,checks=0,denied=false;
 const adapter=new TmdbAdapter(async()=>{reads++;return {id:1,title:'One'};},'en-US','GB','scope');
 const policy=spyOn(execution,'assertJobFeaturePolicy').mockImplementation(async()=>{checks++;if(denied)throw new execution.JobYield();});
 try{
  await adapter.details('movie','1',false);await adapter.details('movie','1',false);expect(reads).toBe(2);
  await owner(async()=>{
   const window=openPreparedTmdbWindow([{kind:'movie',id:'1',firstUse:0}],adapter);await window.before(0);
   const before=checks;await adapter.details('movie','1',false);expect(checks).toBeGreaterThan(before);expect(reads).toBe(3);
   denied=true;await expect(adapter.details('movie','1',false)).rejects.toBeInstanceOf(execution.JobYield);denied=false;
   window.after(0);await window.close();
  });
 }finally{policy.mockRestore();}
});

test('404s reuse a cloned denial; a failed transient window does not poison its retry',async()=>{
 let calls=0;const absent=new TmdbAdapter(async()=>{calls++;throw new ProviderHttpError(404);},'en-US','GB','scope');
 await owner(async()=>{
  const window=openPreparedTmdbWindow([{kind:'movie',id:'1',firstUse:0}],absent);await window.before(0);
  const a=await absent.details('movie','1',false).catch((e:unknown)=>e),b=await absent.details('movie','1',false).catch((e:unknown)=>e);
  expect(a.status).toBe(404);expect(b.status).toBe(404);expect(a).not.toBe(b);expect(calls).toBe(1);window.after(0);await window.close();
  const nextBatch=openPreparedTmdbWindow([{kind:'movie',id:'1',firstUse:0}],absent);await nextBatch.before(0);await expect(absent.details('movie','1',false)).rejects.toHaveProperty('status',404);expect(calls).toBe(1);nextBatch.after(0);await nextBatch.close();
 });
 let attempts=0;const flaky=new TmdbAdapter(async()=>{if(++attempts===1)throw new ProviderHttpError(503);return {id:2,title:'Recovered'};},'en-US','GB','scope');
 await owner(async()=>{
  const target=[{kind:'movie',id:'2',firstUse:0}];
  const failed=openPreparedTmdbWindow(target,flaky);await expect(failed.before(0)).rejects.toHaveProperty('status',503);await failed.close('failure');
  const retried=openPreparedTmdbWindow(target,flaky);await retried.before(0);expect((await flaky.details('movie','2',false)).title).toBe('Recovered');retried.after(0);await retried.close();expect(attempts).toBe(2);
 });
});

test('yield cleanup counts unused speculative work rather than hiding its cost',async()=>{
 let reads=0;const adapter=new TmdbAdapter(async(path:string)=>{reads++;return {id:Number(new URL(path,'https://fixture.invalid').pathname.split('/').at(-1)),title:'One'};},'en-US','GB','scope');
 await owner(async()=>{
  const targets=Array.from({length:8},(_,index)=>({kind:'movie',id:String(index+1),firstUse:index})),window=openPreparedTmdbWindow(targets,adapter);
  await window.before(0);await adapter.details('movie','1',false);window.after(0);await window.close('yield');
  expect(stats().reason).toBe('yield');expect(stats().unusedPrefetched).toBeGreaterThan(0);expect(stats().peakReservations).toBeLessThanOrEqual(4);expect(reads).toBeLessThanOrEqual(5);
 });
});

/** No database or provider network. Tests the isolated public-response prototype. */
import {test,expect} from 'bun:test';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=resolve(process.env.COAST_COLD_PUBLIC_SNAPSHOT??'/private/tmp/coast-cold-benchmark/public-prefetch250');
if(!root.startsWith('/private/tmp/'))throw new Error('Test only the isolated snapshot.');
const {memoTmdbImportReads}=await import(pathToFileURL(resolve(root,'src/lib/providers/tmdb/import-prefetch-experiment.server.ts')).href);
const {jobExecution}=await import(pathToFileURL(resolve(root,'src/lib/server/queue/execution.ts')).href);
const {ProviderHttpError}=await import(pathToFileURL(resolve(root,'src/lib/server/security/provider-fetch.ts')).href);
const owner=(work:()=>Promise<void>)=>jobExecution.run({id:crypto.randomUUID(),attempts:1,purpose:'manual',started:performance.now(),checkpoints:0},work);

test('public reads coalesce by exact scope and clone payloads on every consumption',async()=>{
 let calls=0,release!:()=>void;
 const ready=new Promise<void>(resolve=>release=resolve);
 const read=memoTmdbImportReads(async()=>{calls++;await ready;return {id:42,nested:{title:'Original'}};},'scope','en-US','GB');
 await owner(async()=>{
  const first=read('/3/movie/42?language=en-US'),second=read('/3/movie/42?language=en-US');
  release();const [a,b]=await Promise.all([first,second]);
  expect(calls).toBe(1);expect(a).not.toBe(b);a.nested.title='Changed';
  expect(b.nested.title).toBe('Original');expect((await read('/3/movie/42?language=en-US')).nested.title).toBe('Original');
  const abort=new AbortController();abort.abort(new Error('left'));
  await expect(read('/3/movie/42?language=en-US',{signal:abort.signal})).rejects.toThrow('left');
  expect(calls).toBe(1);
 });
 await owner(async()=>{await read('/3/movie/42?language=en-US');});expect(calls).toBe(2);
});

test('definitive misses are cloned while transient failures remain retryable',async()=>{
 await owner(async()=>{
  let calls=0;const missing=memoTmdbImportReads(async()=>{calls++;throw new ProviderHttpError(404);},'scope','en-US','GB');
  const a=await missing('/3/tv/42').catch((e:unknown)=>e),b=await missing('/3/tv/42').catch((e:unknown)=>e);
  expect(calls).toBe(1);expect(a).not.toBe(b);expect(a.status).toBe(404);expect(b.status).toBe(404);
 });
 for(const status of [401,429,503])await owner(async()=>{
  let calls=0;const read=memoTmdbImportReads(async()=>{if(++calls===1)throw new ProviderHttpError(status);return {id:42};},'scope','en-US','GB');
  await expect(read('/3/movie/42')).rejects.toHaveProperty('status',status);
  expect(await read('/3/movie/42')).toEqual({id:42});expect(calls).toBe(2);
 });
});

test('private routes and mutations bypass the cache; scopes and query fields stay distinct',async()=>{
 let calls=0;const request=async()=>{calls++;return {id:42};};
 await owner(async()=>{
  const read=memoTmdbImportReads(request,'first','en-US','GB');
  await read('/3/account/42');await read('/3/account/42');
  await read('/3/movie/42',{method:'POST'});await read('/3/movie/42',{method:'POST'});expect(calls).toBe(4);
  await read('/3/movie/42?language=en-US');await read('/3/movie/42?language=fr-FR');
  await memoTmdbImportReads(request,'second','en-US','GB')('/3/movie/42?language=en-US');
  await memoTmdbImportReads(request,'first','fr-FR','GB')('/3/movie/42?language=en-US');
  await memoTmdbImportReads(request,'first','en-US','US')('/3/movie/42?language=en-US');
  expect(calls).toBe(9);
 });
});

test('per-execution response count is bounded',async()=>{
 let calls=0;const read=memoTmdbImportReads(async()=>{calls++;return {id:42};},'scope','en-US','GB');
 await owner(async()=>{
  for(let id=0;id<65;id++)await read('/3/movie/'+id);
  await read('/3/movie/0');expect(calls).toBe(66);
 });
});

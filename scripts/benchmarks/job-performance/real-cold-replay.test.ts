import {test,expect,afterAll} from 'bun:test';
import {mkdir,writeFile,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createColdReplay,logicalRequest,ColdReplayMiss,ColdReplayIncomplete,type ColdReplayManifest,type RecordedResponse} from './real-cold-replay';
const root='/private/tmp/coast-real-cold/replay-fixture-'+crypto.randomUUID();
await mkdir(root,{recursive:true,mode:0o700});
const url='https://api.themoviedb.org/3/movie/1?language=en-US';
const key=logicalRequest(url).key;
const entries:RecordedResponse[]=[];
for(let repeat=1;repeat<=2;repeat++){
 const data=JSON.stringify({id:repeat});const filename='response-'+repeat+'.json';await writeFile(root+'/'+filename,data,{mode:0o600});
 entries.push({provider:'tmdb',key,filename,status:200,headers:{'content-type':'application/json'},repeat,observedAt:new Date(repeat*1000).toISOString(),decodedBytes:data.length,sha256:createHash('sha256').update(data).digest('hex'),source:'captured'});
}
const manifest:ColdReplayManifest={version:1,baselineCommit:'fixture',sourceDirectory:root,sourceBoundary:'Generated fixture; no account data.',selected:{[key]:entries[1]},versions:{[key]:entries}};
await writeFile(root+'/manifest.json',JSON.stringify(manifest),{mode:0o600});
afterAll(()=>rm(root,{recursive:true,force:true}));
test('replay keys use logicalTLS authority and strip credentials',async()=>{
 const replay=await createColdReplay(root+'/manifest.json');
 const response=await replay.fetch('https://1.1.1.1/3/movie/1?api_key=fixture-secret&language=en-US',{headers:{Host:'api.themoviedb.org'},tls:{serverName:'api.themoviedb.org'}} as any);
 expect(await response.json()).toEqual({id:2});expect(replay.metrics()).toMatchObject({requests:1,misses:0,networkRequests:0});
});
test('unknown reads reject and write attempts never replay or call a network fallback',async()=>{
 const replay=await createColdReplay(root+'/manifest.json',{missFile:root+'/misses.jsonl'});
 await expect(replay.fetch('https://api.themoviedb.org/3/movie/999?api_key=fixture-secret')).rejects.toBeInstanceOf(ColdReplayMiss);
 await expect(replay.fetch(url,{method:'POST'})).rejects.toThrow('mutations');
 const misses=await Bun.file(root+'/misses.jsonl').text();expect(misses).not.toContain('fixture-secret');expect(replay.metrics()).toMatchObject({requests:1,misses:1,networkRequests:0});
});
test('recorded sequence preserves versions while frozenmode remains stable',async()=>{
 const sequential=await createColdReplay(root+'/manifest.json',{mode:'sequence'});
 expect(await(await sequential.fetch(url)).json()).toEqual({id:1});expect(await(await sequential.fetch(url)).json()).toEqual({id:2});expect(await(await sequential.fetch(url)).json()).toEqual({id:2});
 const frozen=await createColdReplay(root+'/manifest.json');expect(await(await frozen.fetch(url)).json()).toEqual({id:2});expect(await(await frozen.fetch(url)).json()).toEqual({id:2});
});
test('a swallowed missing read fails its durable chunk and latches later reads',async()=>{
 const replay=await createColdReplay(root+'/manifest.json');
 await expect(replay.runChunk(async()=>{try{await replay.fetch('https://api.themoviedb.org/3/movie/999');}catch{}return {unmatched:1};})).rejects.toBeInstanceOf(ColdReplayIncomplete);
 await expect(replay.fetch(url)).rejects.toBeInstanceOf(ColdReplayIncomplete);
 expect(()=>replay.assertNoMisses()).toThrow(ColdReplayIncomplete);
 expect(replay.metrics()).toMatchObject({requests:1,misses:1,blockedAfterFailure:1,networkRequests:0});
 replay.reset();expect(await(await replay.fetch(url)).json()).toEqual({id:2});
});
test('modified response bytes fail integrity checks',async()=>{
 const replay=await createColdReplay(root+'/manifest.json');await writeFile(root+'/response-2.json','tampered',{mode:0o600});
 try{await expect(replay.fetch(url)).rejects.toThrow('changed');}finally{await writeFile(root+'/response-2.json',JSON.stringify({id:2}),{mode:0o600});}
});

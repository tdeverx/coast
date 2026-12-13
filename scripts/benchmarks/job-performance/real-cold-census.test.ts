import {test,expect,afterAll} from 'bun:test';
import {mkdir,writeFile,rm} from 'node:fs/promises';
import {chooseColdHistoryCensus,coldHistoryKey,coldActivityKey} from './real-cold-census';
import type {RecordedResponse} from './real-cold-replay';
const root='/private/tmp/coast-real-cold/census-fixture-'+crypto.randomUUID();await mkdir(root,{recursive:true,mode:0o700});
afterAll(()=>rm(root,{recursive:true,force:true}));
test('freeze rejects changed fences and partial censuses, and keeps the final stable exact-page versions',async()=>{
 const entries:RecordedResponse[]=[];let time=0;
 const add=async(key:string,value:unknown)=>{const data=JSON.stringify(value),filename=String(++time)+'.json';await writeFile(root+'/'+filename,data,{mode:0o600});entries.push({provider:'trakt',key,filename,status:200,headers:{},repeat:entries.filter(e=>e.key===key).length+1,observedAt:new Date(time*1000).toISOString(),decodedBytes:data.length});};
 const activity=(value:string)=>({all:value,movies:{watched_at:'fixed'},episodes:{watched_at:value}});
 await add(coldActivityKey,activity('a'));await add(coldHistoryKey(1),[{id:1}]);await add(coldHistoryKey(2),[]);await add(coldActivityKey,activity('b'));
 await add(coldHistoryKey(1),[{id:2},{id:1}]);await add(coldHistoryKey(2),[]);await add(coldActivityKey,activity('b'));
 // A partial newer page1 cannot replace the completed selected census.
 await add(coldHistoryKey(1),[{id:3},{id:2},{id:1}]);
 const result=await chooseColdHistoryCensus(entries,root,JSON.stringify(['fixed','b']));
 expect(result.records).toBe(2);expect(result.entries.map(e=>e.filename)).toEqual(['5.json','6.json']);expect(entries).toHaveLength(8);
 const withoutDeletedStage=await chooseColdHistoryCensus(entries,root);expect(withoutDeletedStage.entries).toEqual(result.entries);
 await expect(chooseColdHistoryCensus(entries,root,JSON.stringify(['fixed','unseen']))).rejects.toThrow('No complete');
});
test('a short populated page is retained until a later empty page despite a retried429',async()=>{
 const entries:RecordedResponse[]=[];let time=100;
 const add=async(key:string,value:unknown,status=200)=>{const data=JSON.stringify(value),filename=String(++time)+'.json';await writeFile(root+'/'+filename,data,{mode:0o600});entries.push({provider:'trakt',key,filename,status,headers:{},repeat:1,observedAt:new Date(time*1000).toISOString(),decodedBytes:data.length});};
 await add(coldActivityKey,{all:'stable'});await add(coldHistoryKey(1),[{id:1}]);await add(coldHistoryKey(2),{error:'rate limit'},429);await add(coldHistoryKey(2),[{id:2}]);await add(coldHistoryKey(3),[]);await add(coldActivityKey,{all:'stable'});
 const result=await chooseColdHistoryCensus(entries,root,'stable');expect(result.records).toBe(2);expect(result.entries).toHaveLength(3);
});

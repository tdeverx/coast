import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const input=resolve(process.argv[2]??''),output=resolve(process.argv[3]??'');
if(!input.startsWith('/private/tmp/coast-real-cold/')||input===output)throw new Error('Use a private benchmark receipt and separate output file.');
const raw=JSON.parse(await readFile(input,'utf8'));
const normalized=(name:string)=>name.replace(/\/[a-f0-9]{32}(?=\/|$)/gi,'/:id').replace(/\/(?:tt|nm)[0-9]+(?=\/|$)/g,'/:imdb').replace(/\/:id[a-f0-9]+(?=\/|$)/gi,'/:id').replace(/\/[0-9]+(?=\/|$)/g,'/:id');
const http:Record<string,{count:number;bytes:number;failed:number;statuses:Record<string,number>}>={};
for(const [name,value]of Object.entries(raw.http??{}) as [string,any][]){
 const row=http[normalized(name)]??={count:0,bytes:0,failed:0,statuses:{}};
 row.count+=value.count;row.bytes+=value.bytes;row.failed+=value.failed;
 for(const [status,count]of Object.entries(value.statuses))row.statuses[status]=(row.statuses[status]??0)+Number(count);
}
const allowed=['at','provider','baseline','status','stage','currentJob','elapsedMs','cpuMs','peakRssBytes','sqlCalls','sqlMethods','yields','attempts','retries','additionalTraktPacingMs','blockedWrites','blockedOrigins','capture','counts','checkpoints','completedJobs','payloadComparison','error','foreground','providerTiming','spans','requestIdentities'];
const result=Object.fromEntries(allowed.filter(key=>key in raw).map(key=>[key,raw[key]]));
result.http=http;
result.stages=(raw.stages??[]).map((stage:any)=>({...stage,category:String(stage.category).startsWith('list:')?'list':stage.category}));
result.boundary={source:'Actual isolated cold import; private origin captures retained separately.',transport:'HTTP table statuses are upstream. Provider timing can also include local queue errors.',sql:'Client API calls include control/probe/transaction calls; database trigger-internal statements are not counted.',timing:'Nested spans overlap. Span failed counts include intentional durable JobYield control flow, not only errors. Route timings omitted when coalescing identifiers; provider-level timing remains available.',runtime:'Direct durable engines, immediately resumed yields, no production worker claim/reacquisition delay.',first429:'First running Trakt baseline did not retain rate headers/error body; exact Retry-After/reason unavailable. Its retry count includes local queue deadlines during native cooldown.'};
await writeFile(output,JSON.stringify(result,null,2)+'\n',{mode:0o600});
console.log(JSON.stringify({sanitized:true,output,provider:raw.provider,status:raw.status}));

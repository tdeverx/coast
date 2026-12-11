import {secureProviderFetch} from '#lib/server/security/provider-fetch.js';
import {assertJobLease} from '#lib/server/queue/execution.js';
import {getDb} from '#lib/server/db/index.js';
/** Streams through gzip and discards unrelated rows. Never buffer the full IMDb files. */
export async function readImdbDataset(dataset:'title.principals'|'name.basics',wanted:ReadonlySet<string>,signal:AbortSignal){
 if(!wanted.size)return {rows:[],modified:null};
 const response=await secureProviderFetch({baseUrl:'https://datasets.imdbws.com',approved:true,allowedPorts:[443],timeoutMs:30000},`/${dataset}.tsv.gz`,{signal},{stream:true,maxBytes:2*1024**3});
 if(!response.ok||!response.body){await response.body?.cancel();throw new Error(`IMDb dataset could not load (${response.status}).`);}
 const result=await scanImdbRows(dataset,response.body,wanted,signal);
 return {...result,modified:response.headers.get('last-modified')};
}
/** Kept separate from transport so chunking/corruption can be verified without a download. */
export async function scanImdbRows(dataset:'title.principals'|'name.basics',body:NonNullable<Response['body']>,wanted:ReadonlySet<string>,signal:AbortSignal){
 const reader=body.pipeThrough(new DecompressionStream('gzip')).pipeThrough(new TextDecoderStream()).getReader();
 const rows:string[]=[];let buffer='',header=true,dataRows=0,total=0,checked=performance.now(),yielded=checked;
 try{while(true){signal.throwIfAborted();const {value,done}=await reader.read();if(done)break;total+=value.length;if(total>20*1024**3)throw new Error('IMDb dataset exceeded its decompressed bound.');buffer+=value;let start=0,next:number;
  while((next=buffer.indexOf('\n',start))!==-1){const line=buffer.slice(start,next);start=next+1;if(header){header=false;if(!line.startsWith(dataset==='title.principals'?'tconst\tordering\tnconst\tcategory\tjob\tcharacters':'nconst\tprimaryName\t'))throw new Error('IMDb dataset columns changed.');continue;}
   dataRows++;const tab=line.indexOf('\t');if(wanted.has(line.slice(0,tab)))rows.push(line);
  }
  buffer=buffer.slice(start);if(buffer.length>1024*1024)throw new Error('IMDb dataset row exceeded its bound.');
  // Keep the main event loop responsive while scanning unrelated public rows.
  if(performance.now()-yielded>8){await new Promise(resolve=>setTimeout(resolve,0));yielded=performance.now();}
  if(performance.now()-checked>10000){await assertJobLease(getDb());checked=performance.now();}
 }
 if(header||!dataRows)throw new Error('IMDb dataset is empty. Keeping saved credits.');
 if(buffer.trim())throw new Error('IMDb dataset ended with an incomplete row.');
 return {rows};
 }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}

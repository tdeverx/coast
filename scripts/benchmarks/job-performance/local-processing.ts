import {compactTraktHistory} from '../../../src/lib/sync/trakt-history.ts';
import {scanImdbRows} from '../../../src/lib/providers/imdb/stream.server.ts';
import {closeDb} from '../../../src/lib/server/db/index.ts';
const rows=20000,results:any[]=[];
for(let repeat=0;repeat<5;repeat++){
 let peak=process.memoryUsage().rss,lag=0,last=performance.now();const timer=setInterval(()=>{const now=performance.now();lag=Math.max(lag,now-last-10);last=now;peak=Math.max(peak,process.memoryUsage().rss);},10);
 const start=performance.now(),cpu=process.cpuUsage(),titles=new Map();
 const history=Array.from({length:rows},(_,id)=>compactTraktHistory({id:id+1,watched_at:new Date(1600000000000+((id*97)%rows)*1000).toISOString(),action:'watch',movie:{title:'Fixture '+id%2000,runtime:100,ids:{trakt:id%2000+1,tmdb:id%2000+1}}},titles));
 history.sort((a,b)=>a.watched_at!.localeCompare(b.watched_at!));
 await Bun.sleep(0);clearInterval(timer);const used=process.cpuUsage(cpu);
 results.push({kind:'actual-history-compaction-and-sort',repeat,rows,elapsedMs:performance.now()-start,cpuMs:(used.user+used.system)/1000,peakRssBytes:Math.max(peak,process.memoryUsage().rss),maxLoopLagMs:Math.max(0,lag),appliedRows:history.length,uniqueInternedTitles:titles.size});
}
for(let repeat=0;repeat<3;repeat++){
 const total=1000000,wanted=new Set(Array.from({length:100},(_,i)=>'tt'+((i+1)*10000)));let cursor=0,header=false;
 const bytes=new ReadableStream<Uint8Array>({pull(controller){
  if(!header){header=true;controller.enqueue(new TextEncoder().encode('tconst\tordering\tnconst\tcategory\tjob\tcharacters\n'));return;}
  if(cursor>=total){controller.close();return;}
  let text='';for(let end=Math.min(cursor+1000,total);cursor<end;cursor++){const i=cursor+1;text+='tt'+i+'\t1\tnm'+i+'\tactor\t\\N\t["Hero"]\n';}
  controller.enqueue(new TextEncoder().encode(text));
 }}).pipeThrough(new CompressionStream('gzip'));
 let peak=process.memoryUsage().rss,lag=0,last=performance.now();const timer=setInterval(()=>{const now=performance.now();lag=Math.max(lag,now-last-10);last=now;peak=Math.max(peak,process.memoryUsage().rss);},10);
 const start=performance.now(),cpu=process.cpuUsage();
 const result=await scanImdbRows('title.principals',bytes,wanted,AbortSignal.timeout(60000));clearInterval(timer);const used=process.cpuUsage(cpu);
 if(result.rows.length!==wanted.size)throw new Error('Incomplete streamed dataset');
 results.push({kind:'actual-imdb-streaming-gzip-filter',repeat,rows:total,matchedRows:result.rows.length,elapsedMs:performance.now()-start,cpuMs:(used.user+used.system)/1000,peakRssBytes:Math.max(peak,process.memoryUsage().rss),maxLoopLagMs:Math.max(0,lag)});
}
console.log(JSON.stringify(results,null,2));await closeDb({timeout:2});

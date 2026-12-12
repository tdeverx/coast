import {readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {logicalRequest,type RecordedResponse} from './real-cold-replay';
const directory=resolve(process.argv[2]??'');
if(!directory.startsWith('/private/tmp/coast-real-cold/'))throw new Error('Read only private benchmark captures.');
const entries:RecordedResponse[]=(await readFile(join(directory,'capture/index.jsonl'),'utf8')).trim().split('\n').filter(Boolean).map(line=>JSON.parse(line));
const latest=new Map<string,RecordedResponse>();
for(const entry of entries)if(entry.provider==='trakt'&&entry.status===200)latest.set(entry.key,entry);
const reports:Record<string,unknown>={};
async function count(name:string,path:(page:number)=>string){
 let pages=0,records=0,tail:number|null=null;const rows:any[]=[];
 for(let page=1;page<=10000;page++){
  const entry=latest.get(logicalRequest('https://api.trakt.tv'+path(page)).key);if(!entry)break;
  const result=JSON.parse(await readFile(join(directory,'capture',entry.filename),'utf8'));
  if(!Array.isArray(result))throw new Error('A source response is not an array.');
  pages++;records+=result.length;tail=result.length;rows.push(...result);if(!tail)break;
 }
 reports[name]={capturedPages:pages,records,lastCapturedPageSize:tail};return rows;
}
await count('history',page=>`/sync/history?page=${page}&limit=100&extended=full`);
await count('progress',page=>`/sync/playback?page=${page}&limit=100&extended=full`);
await count('collectionMovies',page=>`/sync/collection/movies?page=${page}&limit=100&extended=full`);
await count('collectionEpisodes',page=>`/sync/collection/episodes?extended=full&page=${page}&limit=100`);
await count('ratings',page=>`/sync/ratings?page=${page}&limit=100&extended=full`);
await count('watchlist',page=>`/sync/watchlist?page=${page}&limit=100&extended=full`);
await count('trackingStatus',page=>`/users/hidden/dropped?page=${page}&limit=100`);
await count('rewatch',page=>`/sync/progress/watched?only_rewatching=true&page=${page}&limit=100`);
const lists=await count('listCatalogue',page=>`/users/me/lists?page=${page}&limit=100`);
let capturedLists=0,listEntries=0,listPages=0;
for(const list of lists){
 const name='privateList';await count(name,page=>`/users/me/lists/${encodeURIComponent(list.ids.trakt)}/items/movie,show,season,episode?extended=full&page=${page}&limit=100`);
 const row=reports[name] as any;if(row.capturedPages){capturedLists++;listEntries+=row.records;listPages+=row.capturedPages;}delete reports[name];
}
reports.listItems={capturedLists,capturedPages:listPages,records:listEntries};
const report={at:new Date().toISOString(),boundary:'Offline counts of the latest captured successful version of each requested source page. Not an independent absence proof, and latest pages must not replace verified history-census selection. No raw titles, IDs, ratings or watch timestamps are exposed. No API or database requests.',counts:reports};
await writeFile(join(directory,'source-counts.json'),JSON.stringify(report,null,2)+'\n',{mode:0o600});
console.log(JSON.stringify(report));

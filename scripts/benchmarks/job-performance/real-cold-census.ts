import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {logicalRequest,type RecordedResponse} from './real-cold-replay';
export type VerifiedHistoryCensus={entries:RecordedResponse[];records:number;startedAt:string;completedAt:string;activity:RecordedResponse};
export const coldHistoryKey=(page:number)=>logicalRequest('https://api.trakt.tv/sync/history?page='+page+'&limit=100&extended=full').key;
export const coldActivityKey=logicalRequest('https://api.trakt.tv/sync/last_activities').key;
const fence=(value:any)=>value.movies?.watched_at&&value.episodes?.watched_at?JSON.stringify([value.movies.watched_at,value.episodes.watched_at]):value.all;
/** Select only a contiguous page1-through-empty census verified by the completed
 * durable stage's own watched fence. Keep invalidated/partial versions untouched. */
export async function chooseColdHistoryCensus(entries:RecordedResponse[],directory:string,expectedFence?:string):Promise<VerifiedHistoryCensus>{
 const ordered=[...entries].sort((a,b)=>Date.parse(a.observedAt)-Date.parse(b.observedAt));
 const pageForKey=new Map(Array.from({length:10000},(_,index)=>[coldHistoryKey(index+1),index+1]));
 const activities=await Promise.all(ordered.filter(entry=>entry.status===200&&entry.key===coldActivityKey).map(async entry=>({entry,value:JSON.parse(await readFile(join(directory,entry.filename),'utf8'))})));
 let current:RecordedResponse[]=[],sizes:number[]=[],chosen:VerifiedHistoryCensus|undefined;
 for(const entry of ordered){
  const page=pageForKey.get(entry.key);if(!page||entry.status!==200)continue;
  if(page===1){current=[];sizes=[];}
  if(page!==current.length+1&&page!==current.length)continue;
  const data=JSON.parse(await readFile(join(directory,entry.filename),'utf8'));
  if(!Array.isArray(data))throw new Error('A history page is not an array.');
  if(page===current.length){current[page-1]=entry;sizes[page-1]=data.length;}
  else{current.push(entry);sizes.push(data.length);}
  if(data.length)continue;
  const before=activities.filter(a=>Date.parse(a.entry.observedAt)<=Date.parse(current[0].observedAt)).at(-1);
  const after=activities.find(a=>Date.parse(a.entry.observedAt)>=Date.parse(entry.observedAt));
  if(!before||!after||fence(before.value)!==fence(after.value)||expectedFence!==undefined&&fence(before.value)!==expectedFence)continue;
  chosen={entries:[...current],records:sizes.reduce((sum,n)=>sum+n,0),startedAt:current[0].observedAt,completedAt:entry.observedAt,activity:before.entry};
 }
 if(!chosen)throw new Error('No complete page1-through-empty census matches the completed history activity fence.');
 return chosen;
}

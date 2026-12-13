import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {logicalRequest,type ColdReplayManifest,type RecordedResponse} from './real-cold-replay';
import {chooseColdHistoryCensus,coldActivityKey} from './real-cold-census';

const controlPath=resolve(process.argv[2]??''),out=resolve(process.argv[3]??'');
if(!controlPath.startsWith('/private/tmp/coast-real-cold/')||!out.startsWith('/private/tmp/coast-real-cold/'))throw new Error('Keep the source/control and frozen data private.');
const control=JSON.parse(await readFile(controlPath,'utf8'));
const progress=JSON.parse(await readFile(join(control.runDirectory,'progress.json'),'utf8'));
if(progress.status!=='finished'||control.provider!=='trakt')throw new Error('Freeze only a completed actual Trakt baseline.');
const target=new URL(control.databaseUrl);
if(target.hostname!=='127.0.0.1'||target.port!=='55433'||!/^\/coast_job_bench_real_trakt_[a-f0-9]{32}$/.test(target.pathname))throw new Error('Unexpected completed benchmark database.');
const sourceDirectory=join(control.runDirectory,'capture');
const entries:RecordedResponse[]=(await readFile(join(sourceDirectory,'index.jsonl'),'utf8')).trim().split('\n').filter(Boolean).map(line=>JSON.parse(line));
entries.sort((a,b)=>Date.parse(a.observedAt)-Date.parse(b.observedAt));
const byKey:Record<string,RecordedResponse[]>={};
for(const entry of entries)(byKey[entry.key]??=[]).push(entry);
const sql=new Bun.SQL(control.databaseUrl,{max:1,connection:{default_transaction_read_only:'on'}});
let expected:string|undefined,completedAt:string;
try{const [receipt]=await sql`select a.updated_at as completed_at,s.activity from outbox_actions a left join trakt_import_stages s on s.action_id=a.id and s.category='history' and s.phase='done' where a.connection_id=${control.connectionId} and a.kind='trakt.import' and a.state='succeeded' order by a.updated_at desc limit 1`;if(!receipt)throw new Error('No successful full tracking-import engine receipt is available.');completedAt=new Date(receipt.completed_at).toISOString();if(receipt.activity)expected=String(receipt.activity).replace(/^history-through-empty-page:/,'');}finally{await sql.close();}
// Migration0045 deletes durable staging on successful outbox completion. When
// that happened, use the last complete before/after-watched-fence-stable census
// captured before the successful engine receipt, and state that weaker provenance.
const timeline=(await readFile(join(control.runDirectory,'timeline.jsonl'),'utf8')).trim().split('\n').filter(Boolean).map(line=>JSON.parse(line));
const historyDone=timeline.find(row=>row.at<=completedAt&&row.stages?.some((stage:any)=>stage.category==='history'&&stage.phase==='done'));
const historyObservedAt=historyDone?.at??completedAt;
const chosen=await chooseColdHistoryCensus(entries.filter(entry=>entry.observedAt<=historyObservedAt),sourceDirectory,expected);
const activityKey=coldActivityKey;
await mkdir(out,{recursive:true,mode:0o700});await mkdir(join(out,'responses'),{recursive:true,mode:0o700});
const selected:Record<string,RecordedResponse>={};
for(const [key,versions]of Object.entries(byKey))selected[key]=versions.at(-1)!;
for(let page=1;page<=10000;page++)delete selected[logicalRequest('https://api.trakt.tv/sync/history?page='+page+'&limit=100&extended=full').key];
for(const entry of chosen.entries)selected[entry.key]=entry;
selected[activityKey]=chosen.activity;
// Preserve every captured version, and hash the actual bytes. No payload or ID is printed.
const versions:Record<string,RecordedResponse[]>={};
for(const [key,values]of Object.entries(byKey)){
 versions[key]=[];
 for(const entry of values){const path=join(sourceDirectory,entry.filename),data=await readFile(path);const frozen={...entry,filename:'responses/'+entry.filename,sha256:createHash('sha256').update(data).digest('hex'),source:'captured' as const};await copyFile(path,join(out,frozen.filename));versions[key].push(frozen);}
 if(selected[key])selected[key]=versions[key].find(v=>v.repeat===selected[key].repeat&&v.filename==='responses/'+selected[key].filename)!;
}
// Explicitly derived250-item pages contain the same final verified exact play records.
// Prepare them before timing, so repagination is not charged to either implementation.
await mkdir(join(out,'derived'),{recursive:true,mode:0o700});
let buffer:any[]=[],derivedPage=1,derivedRecords=0;
const sourceIdentities=createHash('sha256'),derivedIdentities=createHash('sha256');
const addIdentities=(hash:ReturnType<typeof createHash>,rows:any[])=>{for(const row of rows)hash.update(JSON.stringify([row.id,row.watched_at])+'\n');};
const saveDerived=async(rows:any[])=>{const url='https://api.trakt.tv/sync/history?page='+derivedPage+'&limit=250&extended=full',key=logicalRequest(url).key;const data=Buffer.from(JSON.stringify(rows)),filename='derived/history250-'+derivedPage+'.json';await writeFile(join(out,filename),data,{mode:0o600});const entry:RecordedResponse={provider:'trakt',key,filename,status:200,headers:{'content-type':'application/json','x-pagination-page':String(derivedPage),'x-pagination-limit':'250','x-pagination-item-count':String(chosen.records),'x-pagination-page-count':String(Math.ceil(chosen.records/250))},repeat:1,observedAt:chosen.completedAt,decodedBytes:data.byteLength,sha256:createHash('sha256').update(data).digest('hex'),source:'derived-frozen-history'};selected[key]=entry;versions[key]=[entry];derivedPage++;};
for(const entry of chosen.entries){const rows=JSON.parse(await readFile(join(sourceDirectory,entry.filename),'utf8'));addIdentities(sourceIdentities,rows);buffer.push(...rows);while(buffer.length>=250){const next=buffer.splice(0,250);addIdentities(derivedIdentities,next);derivedRecords+=next.length;await saveDerived(next);}}
if(buffer.length){addIdentities(derivedIdentities,buffer);derivedRecords+=buffer.length;await saveDerived(buffer);}
await saveDerived([]);
const sourceIdentitySha256=sourceIdentities.digest('hex'),derivedIdentitySha256=derivedIdentities.digest('hex');
if(derivedRecords!==chosen.records||sourceIdentitySha256!==derivedIdentitySha256)throw new Error('Derived history pages changed exact play identities, timestamps or ordering.');
const manifest:ColdReplayManifest={version:1,baselineCommit:control.baselineCommit,sourceDirectory:out,sourceBoundary:'Final complete before/after-watched-fence-stable history census captured before its first history-done timeline observation (or successful full tracking-import engine receipt if that observation is unavailable); all captured page versions retained. Native completion may have deleted durable stages, so completed-stage provenance is reported separately. Other endpoints use their latest captured response. Activity is fixed to the chosen history fence for explicitly frozen replay; this is not a claim of an atomic live account-wide snapshot. Derived250 pages repaginate the exact same final history records. Missing reads reject; no real network fallback.',selected,versions,historyCensus:{pages:chosen.entries.length,records:chosen.records,verifiedAgainstCompletedStage:expected!==undefined,verification:expected===undefined?'completed-engine-receipt-and-captured-watched-fences':'completed-durable-stage',startedAt:chosen.startedAt,completedAt:chosen.completedAt,historyDoneObservedAt:historyDone?.at??null,derived250IdentityAndTimestampVerified:true,identityAndTimeSha256:sourceIdentitySha256}};
await writeFile(join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{mode:0o600});
console.log(JSON.stringify({frozen:true,manifest:join(out,'manifest.json'),historyRecords:chosen.records,historyPages:chosen.entries.length,capturedVersions:entries.length,selectedResponses:Object.keys(selected).length,networkRequests:0}));

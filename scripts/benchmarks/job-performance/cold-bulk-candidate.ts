/** Apply only to an isolated cold-grouped-candidate snapshot with batched receipts. */
import { realpathSync, readFileSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';
const root=realpathSync(process.argv[2]);
if (!root.startsWith('/private/tmp/coast-cold-benchmark/')) throw new Error('Expected a disposable snapshot');
const manifestFile=realpathSync(join(root,'cold-snapshot.json'));
if(!manifestFile.startsWith(root+sep)) throw new Error('Unexpected manifest path');
const manifest=JSON.parse(readFileSync(manifestFile,'utf8'));
if(manifest.mode!=='grouped-research'||!manifest.batchReceipts||manifest.bulkRows)
  throw new Error('Expected a fresh grouped snapshot with batched receipts');
function edit(path:string,before:string,after:string) {
  const file=realpathSync(join(root,path));
  if (!file.startsWith(root+sep)) throw new Error('Unexpected symlink');
  const source=readFileSync(file,'utf8');
  if (source.split(before).length!==2) throw new Error('Review changed fixture: '+path);
  writeFileSync(file,source.replace(before,after));
}
const stage='src/lib/sync/grouped-import-experiment.server.ts';
edit(stage,'for(const source of batch){let acknowledged=false;',`
     const category=batch[0].category;
     const bulk=(category==='history'||category==='collection') &&
       batch.every(s=>s.category===category&&s.status==='ready') &&
       await applyFreshBatch(tx,userId,connectionId,category,batch.map(s=>({
         mediaId:activeReady!.get(identity(s.row.record))!.item.id,record:s.row.record,generation:s.stage.accountGeneration
       })));
     if (bulk) {
       stamp({phase:'bulk-private',category,observations:batch.length});
       for(const source of batch)receipts.push({source,mediaId:activeReady!.get(identity(source.row.record))!.item.id,decision:'remote',unmatched:0});
     } else for(const source of batch){let acknowledged=false;`);
edit(stage,'/** RESEARCH ONLY:',"import {applyFreshBatch} from './bulk-private-experiment';\n/** RESEARCH ONLY:");
writeFileSync(join(root,'src/lib/sync/bulk-private-experiment.ts'), readFileSync(join(import.meta.dir,'cold-bulk-private.ts')), {flag:'wx'});
const limit=Number(process.env.COAST_BULK_ROWS??20);
if(![20,50,100].includes(limit)) throw new Error('Choose a bounded private batch');
edit(stage,'offset+=20){const batch=orderedRows.slice(offset,offset+20);',`offset+=${limit}){const batch=orderedRows.slice(offset,offset+${limit});`);
if(process.env.COAST_BULK_APPEND==='1') {
  const connection='src/lib/providers/tmdb/connection.server.ts';
  writeFileSync(join(root,'src/lib/providers/tmdb/bulk-seasons.ts'),readFileSync(join(import.meta.dir,'cold-bulk-seasons.ts')),{flag:'wx'});
  edit(connection,"import { createHash }", "import {bundleTransport} from './bulk-seasons';\nimport { createHash }");
  edit(connection,'    authenticatedTmdbTransport(request, credentials),',
    "    bundleTransport(authenticatedTmdbTransport(request, credentials),JSON.stringify([instance.id,createHash('sha256').update(instance.credentials).digest('hex'),language,region])),");
  edit(stage,'import {applyFreshBatch}',"import {withSeasons} from '#lib/providers/tmdb/bulk-seasons.js';\nimport {applyFreshBatch}");
  edit(stage,'const publish=async(group:typeof plan.groups[number])=>{','const publish=async(group:typeof plan.groups[number])=>withSeasons(group,async()=>{');
  edit(stage,'\n  };\n  for(let cursor=state.cursor;','\n  });\n  for(let cursor=state.cursor;');
}
// Drain the ready prefix in source order, only after complete root groups.
// Never walk past a blocked source, reorder list members or publish half a show.
if(process.env.COAST_BULK_STREAM==='1'){
  const path=realpathSync(join(root,stage)), code=readFileSync(path,'utf8');
  const metadata=code.indexOf(" if(state.phase==='metadata'){");
  const helpers=code.indexOf(' const statusByIdentity=');
  const apply=code.indexOf(" if(state.phase==='apply'){",helpers);
  const loop=code.indexOf("   for(let offset=0;offset<orderedRows.length;",apply);
  const finish=code.indexOf("  state={phase:'cleanup',cursor:0};",loop);
  if(!(metadata>0&&metadata<helpers&&helpers<apply&&apply<loop&&loop<finish))throw new Error('Unknown grouped source order');
  const prefix=code.slice(0,metadata).replace('cache.clear();cache.set(execution.id,prepared);',
    "if(state.phase==='metadata')state.cursor=0;cache.clear();cache.set(execution.id,prepared);");
  const privateLoop=code.slice(loop,finish).replace('for(let offset=0;offset<orderedRows.length;offset+='+limit+'){const batch=orderedRows.slice(offset,offset+'+limit+');',
    `for(let offset=0;offset<orderedRows.length;){
      const start=offset, first=orderedRows[start];
      while(offset<orderedRows.length && offset<start+${limit} &&
        orderedRows[offset].category===first.category && orderedRows[offset].status===first.status) offset++;
      const batch=orderedRows.slice(start,offset);`);
  const drain=`
 let frontier=0;
 async function drainReady(){
   const rows=prepared!.sources;
   while(frontier<rows.length && rows[frontier].row.applied)frontier++;
   let end=frontier;
   while(end<rows.length && rows[end].status)end++;
   if(end===frontier)return;
   const orderedRows=rows.slice(frontier,end).filter(s=>!s.row.applied);
   for(const source of orderedRows)statusByIdentity.set(identity(source.row.record),source.status);
   ${privateLoop}
   frontier=end;
 }
`;
  const publish=code.slice(metadata,helpers).replace("await saveState(state);await jobCheckpoint();}",
    "await saveState(state);if(mode==='grouped' && (cursor===0||cursor%20===0))await drainReady();await jobCheckpoint();}");
  writeFileSync(path,prefix+code.slice(helpers,apply)+drain+publish+
    " if(state.phase==='apply'){await drainReady();if(prepared!.sources.some(s=>!s.row.applied))throw new Error('Blocked private frontier');\n"+code.slice(finish));
}

Object.assign(manifest,{
  bulkRows:limit,
  seasonAppends:process.env.COAST_BULK_APPEND==='1',
  streamReadyPrefix:process.env.COAST_BULK_STREAM==='1',
  boundary:'Isolated grouped research. Bounded private batches with ordinary reconciliation fallback and original final census cleanup.'
});
writeFileSync(manifestFile,JSON.stringify(manifest,null,2)+'\n');

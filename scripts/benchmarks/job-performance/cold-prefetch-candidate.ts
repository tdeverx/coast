/** Research candidate only: prefetch canonical metadata; apply watch history in original order. */
import {resolve,join} from 'node:path';
import {existsSync,cpSync,readFileSync,writeFileSync} from 'node:fs';
const source=resolve(process.argv[2]??''),destination=resolve(process.argv[3]??'');
if(!source.startsWith('/private/tmp/')||!destination.startsWith('/private/tmp/')||existsSync(destination))throw new Error('Use a fresh isolated source snapshot in /private/tmp.');
cpSync(source,destination,{recursive:true,dereference:false});
let path=join(destination,'src/lib/sync/trakt-import.server.ts'),text=readFileSync(path,'utf8');
text="import {mapConcurrent} from '#lib/server/utils/async.js';\n"+text;
text=text.replace('const match = createTraktImportMatcher(userId, connectionId);',`const resolveMatch = createTraktImportMatcher(userId, connectionId);
  const matches = new Map<string, ReturnType<typeof resolveMatch>>();
  const match = (record: TraktRecord) => {
    const key = JSON.stringify([record.movie,record.show,record.season,record.episode]);
    let pending = matches.get(key);
    if (!pending) { pending = resolveMatch(record); matches.set(key,pending); }
    return pending;
  };`);
text=text.replace('readPage:isTraktShowTrackingFeature(category)?readPage:undefined,','readPage:isTraktShowTrackingFeature(category)?readPage:undefined,\n        prepare: records => mapConcurrent(records,4,match).then(()=>{}),');
writeFileSync(path,text);
path=join(destination,'src/lib/sync/trakt-staging.server.ts');text=readFileSync(path,'utf8');
text=text.replace('apply:(record:TraktRecord, commit:StageCommit)=>Promise<boolean|void>;','apply:(record:TraktRecord, commit:StageCommit)=>Promise<boolean|void>;\n  prepare?:(records:TraktRecord[])=>Promise<void>;');
text=text.replace('for(const record of batch){','await options.prepare?.(batch.map(row=>row.record));\n      for(const record of batch){');
writeFileSync(path,text);
if(process.env.COAST_COLD_PARALLEL_HTTP==='1'){
 const prototype=readFileSync(resolve(import.meta.dir,'candidate-request-priority.ts'),'utf8').replace("'../../../src/lib/server/security/errors'","'./errors'");
 writeFileSync(join(destination,'src/lib/server/security/request-priority.ts'),prototype);
}
console.log('Isolated metadata-prefetch candidate: '+destination);

/** Research only: overlay current fixes into a disposable snapshot, optionally prefetch public reads. */
import {resolve,join} from 'node:path';
import {existsSync,cpSync,readFileSync,writeFileSync,rmSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
const project=resolve(import.meta.dir,'../../..'),source=resolve(process.argv[2]??''),destination=resolve(process.argv[3]??''),mode=process.argv[4]??'prefetch';
const interval=Number(process.env.COAST_COLD_PUBLIC_INTERVAL_MS??250);
if(!['serial','prefetch'].includes(mode)||![25,50,250].includes(interval))throw new Error('Choose serial/prefetch and a 25, 50 or 250 ms research interval.');
if(!source.startsWith('/private/tmp/')||!destination.startsWith('/private/tmp/')||existsSync(destination))throw new Error('Use a fresh isolated source snapshot in /private/tmp.');
cpSync(source,destination,{recursive:true,dereference:false});
const changed=Bun.spawnSync(['git','diff','--name-only','--','src'],{cwd:project,stdout:'pipe',stderr:'pipe'});
const added=Bun.spawnSync(['git','ls-files','--others','--exclude-standard','--','src'],{cwd:project,stdout:'pipe',stderr:'pipe'});
if(changed.exitCode||added.exitCode)throw new Error('Cannot enumerate current source overlay.');
const files=[...new Set((changed.stdout.toString()+'\n'+added.stdout.toString()).trim().split('\n').filter(Boolean))],hashes:Record<string,string>={};
for(const file of files){
 const actual=join(project,file),target=join(destination,file);if(!existsSync(actual)){rmSync(target,{force:true});continue;}
 mkdirSync(resolve(target,'..'),{recursive:true});const content=readFileSync(actual);writeFileSync(target,content);hashes[file]=createHash('sha256').update(content).digest('hex');
}
let path=join(destination,'src/lib/server/security/provider-fetch.ts'),text=readFileSync(path,'utf8');
const pacing='const interval = tmdbRead ? 0 :';
if(text.split(pacing).length!==2)throw new Error('Review the TMDB pacing boundary before benchmarking.');
text=text.replace(pacing,`const interval = tmdbRead ? ${interval} :`);
writeFileSync(path,text);
if(mode==='prefetch'){
 const helper=join(destination,'src/lib/providers/tmdb/import-prefetch-experiment.server.ts');
 writeFileSync(helper,readFileSync(join(import.meta.dir,'cold-public-prefetch-module.ts')));
 path=join(destination,'src/lib/providers/tmdb/connection.server.ts');text=readFileSync(path,'utf8');
 text="import {memoTmdbImportReads} from './import-prefetch-experiment.server';\n"+text;
 const before=`  return new TmdbAdapter(
    authenticatedTmdbTransport(request, credentials),
    language,
    region,
    \`\${instance.id}:\${createHash('sha256').update(instance.credentials).digest('hex')}\`
  );`;
 const after=`  const scope = \`\${instance.id}:\${createHash('sha256').update(instance.credentials).digest('hex')}\`;
  return new TmdbAdapter(
    memoTmdbImportReads(authenticatedTmdbTransport(request, credentials),scope,language,region),
    language,
    region,
    scope
  );`;
 if(!text.includes(before))throw new Error('TMDB construction changed; review the experiment transform.');
 writeFileSync(path,text.replace(before,after));
 path=join(destination,'src/lib/sync/trakt-staging.server.ts');text=readFileSync(path,'utf8');
 text="import {prepareTmdbImportBatch} from '#lib/providers/tmdb/import-prefetch-experiment.server.js';\n"+text;
 if(!text.includes('for(const record of pending){'))throw new Error('Stage application changed; review the experiment transform.');
 writeFileSync(path,text.replace('for(const record of pending){','await prepareTmdbImportBatch(pending.map(row=>row.record));\n      for(const record of pending){'));
}
writeFileSync(join(destination,'cold-snapshot.json'),JSON.stringify({mode,tmdbStartIntervalMs:interval,tmdbReadCapacity:4,overlayHashes:hashes,boundary:'Research only. Public JSON prefetch covers the residual per-record path after current application batching.'},null,2)+'\n');
console.log('Isolated current-source public-read experiment: '+destination);

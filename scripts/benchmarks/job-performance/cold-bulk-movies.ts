/** Isolated post-build transform. Apply after cold-bulk-catalogue.ts. */
import {realpathSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
const root=resolve(process.argv[2]??'');
if(!root.startsWith('/private/tmp/coast-cold-benchmark/')||realpathSync(root)!==root)
  throw new Error('Use a disposable grouped benchmark directory.');
function file(name:string) {
  const path=join(root,name);
  if(realpathSync(path)!==path)throw new Error('Unexpected symlink in candidate snapshot.');
  return path;
}
const manifestFile=file('cold-snapshot.json'),manifest=JSON.parse(readFileSync(manifestFile,'utf8'));
if(!manifest.bulkEpisodes||manifest.bulkMovies)throw new Error('Expected a fresh cold-bulk-catalogue build.');
function replace(source:string,needle:string,after:string){
  if(source.split(needle).length!==2)throw new Error('Review grouped source changes: '+needle);
  return source.replace(needle,after);
}
const stage=file('src/lib/sync/grouped-import-experiment.server.ts');
const service=file('src/lib/catalogue/service.server.ts');
const serviceSource=replace(readFileSync(service,'utf8'),
  'const snapshot = await adapter.details(kind, id, options.includeRecommendations !== false);',
  `const prepared = kind==='movie' && options.includeRecommendations===false && adapter.cacheScope
     ? coldMovieReads.getStore()?.get(adapter.cacheScope+':'+id):undefined;
  const snapshot = await (prepared ?? adapter.details(kind,id,options.includeRecommendations !== false));`);
let source=replace(readFileSync(stage,'utf8'),'const publish=async(group:',
  'const prepareMovies=createColdMovieBatch();let publishedMovies=new Set<string>();\n  const publish=async(group:');
source=replace(source,'const item=resolved.has(target.key)||(misses.has(target.key)?null:await match(target.record))',
  'const item=publishedMovies.has(target.key)||resolved.has(target.key)||(misses.has(target.key)?null:await match(target.record))');
source=replace(source,'await mapConcurrent(plan.groups.slice(cursor,cursor+4),4,publish);',`
    const wave=plan.groups.slice(cursor,cursor+4);
    await coldMovieReads.run(new Map(),async()=>{
      publishedMovies=await prepareMovies(wave.filter(g=>g.references.some(r=>!referenceSources[r.index].status)));
      await mapConcurrent(wave,4,publish);
    });`);
const helper=readFileSync(join(import.meta.dir,'cold-bulk-movies-module.ts'),'utf8');
writeFileSync(stage,helper+'\n'+source);
writeFileSync(service,`import {AsyncLocalStorage} from 'node:async_hooks';
export const coldMovieReads=new AsyncLocalStorage<Map<string,Promise<Metadata>>>();
`+serviceSource);
manifest.bulkMovies='Cold standalone TMDB movies, up to four at once. Fall back to normal imports with the same provider response.';
// Let a first title become usable before waiting on the rest of a cold queue.
manifest.firstTitleAlone=process.env.COAST_BULK_FIRST==='1';
if(manifest.firstTitleAlone) {
  let code=readFileSync(stage,'utf8');
  code=replace(code,'cursor<plan.groups.length;cursor+=4){','cursor<plan.groups.length;){');
  code=replace(code,'const wave=plan.groups.slice(cursor,cursor+4);','const wave=plan.groups.slice(cursor,cursor+(cursor===0?1:4));');
  code=replace(code,"state={phase:'metadata',cursor:cursor+4};","state={phase:'metadata',cursor:cursor+wave.length};");
  code=replace(code,"cursor===0||cursor%20===0))await drainReady();await jobCheckpoint();}",
    "cursor===0||cursor%20===17))await drainReady();cursor+=wave.length;await jobCheckpoint();}");
  writeFileSync(stage,code);
}
writeFileSync(manifestFile,JSON.stringify(manifest,null,2)+'\n');

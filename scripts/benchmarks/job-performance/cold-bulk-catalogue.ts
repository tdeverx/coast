/** Post-build experiment only. Apply to an isolated copy produced by cold-grouped-candidate. */
import { realpathSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(process.argv[2] ?? '');
if (!root.startsWith('/private/tmp/') || realpathSync(root) !== root)
  throw new Error('Use a disposable grouped snapshot under /private/tmp.');
function file(name: string) {
  const path = join(root,name);
  if (realpathSync(path) !== path) throw new Error('Refusing a symlinked snapshot file.');
  return path;
}
function patch(name:string, from:string, to:string) {
  const path = file(name), source = readFileSync(path,'utf8');
  if (source.split(from).length !== 2) throw new Error('Review grouped source change in '+name);
  return {path, text:source.replace(from,to)};
}
const manifestPath = file('cold-snapshot.json');
const manifest = JSON.parse(readFileSync(manifestPath,'utf8'));
if (manifest.mode !== 'grouped-research' || manifest.genericStrategy !== 'existing-identityOnly+season-memo' || manifest.bulkEpisodes)
  throw new Error('Build a fresh grouped identityOnly candidate first.');
const stage = 'src/lib/sync/grouped-import-experiment.server.ts';
const changes = [
  patch('src/lib/catalogue/service.server.ts','function snapshotValues(', 'export function snapshotValues('),
  patch('src/lib/catalogue/tmdb-match.server.ts','const remoteSeason = providerCache','export const remoteSeason = providerCache'),
  patch(stage,'   if(!group.deferred)for(const target of group.targets.filter(target=>!target.implicit)){',`   const misses = new Set<string>();
   const resolved = await publishColdEpisodes(group, new Set(pending.map(ref => ref.index)), match, misses, async keys=>{
     for(const ref of pending)if(!ref.deferredReason && ref.targetKey && keys.has(ref.targetKey))completed.set(ref.index,'ready');
     await flush();
   });
   if(!group.deferred)for(const target of group.targets.filter(target=>!target.implicit)){`),
];
const experiment = changes.at(-1)!;
const needle = 'const item=await match(target.record),status:Status=';
if (experiment.text.split(needle).length !== 2) throw new Error('Review grouped matcher changes.');
const helper = readFileSync(join(import.meta.dir,'cold-bulk-catalogue-module.ts'),'utf8');
experiment.text = helper + '\n' + experiment.text.replace(needle, 'const item=resolved.has(target.key)||(misses.has(target.key)?null:await match(target.record)),status:Status=');
for (const change of changes) writeFileSync(change.path,change.text);
manifest.bulkEpisodes = 'One ordinary anchor per season, then batches of up to 64 new verified TMDB slots with Trakt aliases. No extra provider reads.';
writeFileSync(manifestPath, JSON.stringify(manifest,null,2)+'\n');
console.log('Cold catalogue experiment enabled in '+root);

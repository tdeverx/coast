import {resolve,join} from 'node:path';
import {mkdirSync,existsSync,symlinkSync} from 'node:fs';
const projectRoot=resolve(import.meta.dir,'../../..');
const output=resolve(process.env.COAST_JOB_BENCH_OUTPUT??join(projectRoot,'.data-job-performance'));
import ts from 'typescript';
import {readFileSync,writeFileSync} from 'node:fs';
const root=join(output,'baseline');
if(existsSync(root))throw new Error('Choose a fresh benchmark output directory.');
mkdirSync(root,{recursive:true});
const archive=Bun.spawnSync(['git','archive','HEAD'],{cwd:projectRoot,stdout:'pipe'});
if(archive.exitCode!==0)throw new Error('Cannot snapshot the current source');
const unpack=Bun.spawn(['tar','-x','-C',root],{stdin:'pipe',stdout:'ignore',stderr:'inherit'});
unpack.stdin.write(archive.stdout);unpack.stdin.end();if(await unpack.exited)throw new Error('Cannot unpack benchmark source');
for(const path of ['node_modules','.tools','build'])if(existsSync(join(projectRoot,path)))symlinkSync(join(projectRoot,path),join(root,path),'dir');
const fixturePatch=join(projectRoot,'docs/audits/2026-12-11-job-performance/focused-fixtures.patch');
const patched=Bun.spawnSync(['patch','-p1','-i',fixturePatch],{cwd:root,stdout:'pipe',stderr:'pipe'});
if(patched.exitCode!==0)throw new Error('Cannot apply isolated fixture additions: '+patched.stderr.toString());
const actions=readFileSync(root+'/src/lib/providers/actions.server.ts','utf8');
const modules=new Set([...actions.matchAll(/(?:from\s+|import\()'(#lib\/[^']+)'/g)].map(m=>m[1].replace('#lib/','src/lib/').replace(/\.js$/,'.ts')));
for(const path of ['src/lib/providers/maintenance.server.ts','src/lib/server/security/request-priority.ts','src/lib/analytics/maintenance.server.ts','src/lib/backups/service.server.ts','src/lib/server/storage/retention.server.ts','src/lib/core/profile/avatar-storage.server.ts','src/lib/server/auth/account-management.server.ts','src/lib/sharing/leases.server.ts','src/lib/reading/cache.server.ts','src/lib/sync/trakt-import-match.server.ts','src/lib/catalogue/trakt-identity.server.ts','src/lib/sync/trakt-staging.server.ts','src/lib/sync/values.server.ts','src/lib/sync/list-values.server.ts','src/lib/social/checkins.server.ts'])modules.add(path);
modules.add('src/lib/providers/actions.server.ts');
const names:string[]=[];
for(const path of modules){
 let source:string;try{source=readFileSync(root+'/'+path,'utf8');}catch{continue;}
 const sf=ts.createSourceFile(path,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
 const edits:{start:number;end:number;text:string}[]=[];
 for(const node of sf.statements){
  if(!ts.isFunctionDeclaration(node)||!node.body||!node.name||node.asteriskToken)continue;
  if(!node.modifiers?.some(x=>x.kind===ts.SyntaxKind.AsyncKeyword))continue;
  const label=path+'#'+node.name.text;
  edits.push({start:node.body.getStart(sf),end:node.body.end,text:'{ return await ((globalThis as any).__coastJobBenchSpan??((_name:string,work:()=>unknown)=>work()))('+JSON.stringify(label)+',async()=>'+node.body.getText(sf)+'); }'});
  names.push(label);
 }
 for(const edit of edits.reverse())source=source.slice(0,edit.start)+edit.text+source.slice(edit.end);
 if(path.endsWith('actions.server.ts'))source=source.replace('return await handler(action);',"return await ((globalThis as any).__coastJobBenchSpan??((_name:string,work:()=>unknown)=>work()))('job:'+action.kind,()=>handler(action));");
 writeFileSync(root+'/'+path,source);
}
const runner=root+'/scripts/test-database.ts';
writeFileSync(runner,readFileSync(runner,'utf8').replace("[process.execPath, 'test',", "[process.execPath, 'test', '--preload', '"+join(import.meta.dir,'observe.ts')+"',"));
writeFileSync(join(output,'instrumented-owners.json'),JSON.stringify(names,null,2));
console.log(JSON.stringify({modules:modules.size,asyncOwners:names.length}));

const queue=root+'/src/lib/server/queue/index.ts';writeFileSync(queue,readFileSync(queue,'utf8')+'\nexport function benchmarkRegisteredHandler(kind:string){return handlers.get(kind); }\n');
console.log('Isolated fixture checkout: '+root);

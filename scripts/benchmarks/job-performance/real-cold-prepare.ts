import { mkdir, chmod, copyFile, writeFile, access, symlink, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

const project = resolve(import.meta.dir, '../../..');
const home = '/private/tmp/coast-real-cold';
const baseline = join(home, 'baseline');
const baselineCommit = '57cb0b2469d7f3d73d002174e565348ed866339c';
const provider = process.argv[2];
if (!['trakt','jellyfin'].includes(provider)) throw new Error('Choose trakt or jellyfin.');
const jellyfinOrigin=provider==='jellyfin' ? process.env.COAST_BENCH_JELLYFIN_ORIGIN : undefined;
if(provider==='jellyfin' && !jellyfinOrigin)throw new Error('Set COAST_BENCH_JELLYFIN_ORIGIN before preparing the read-only benchmark.');
await mkdir(home, { recursive: true, mode: 0o700 });
await chmod(home, 0o700);
try { await access(join(baseline, 'package.json')); }
catch {
  await mkdir(baseline, { recursive: true, mode: 0o700 });
  const archive = Bun.spawnSync(['git','archive',baselineCommit], { cwd: project, stdout: 'pipe', stderr: 'pipe' });
  if (archive.exitCode) throw new Error('Cannot create the committed benchmark baseline.');
  const unpack = Bun.spawn(['tar','-x','-C',baseline], { stdin: 'pipe', stdout: 'ignore', stderr: 'pipe' });
  unpack.stdin.write(archive.stdout); unpack.stdin.end();
  if (await unpack.exited) throw new Error('Cannot unpack the benchmark baseline.');
  for (const name of ['node_modules','.tools','build']) {
    try { await access(join(project,name)); await symlink(join(project,name),join(baseline,name),'dir'); } catch {}
  }
  // Observe only: function bodies and diagnostic delivery retain their ordinary semantics.
  const owners = [
    ['src/lib/catalogue/trakt-identity.server.ts',['resolveTrakt']],
    ['src/lib/catalogue/tmdb-match.server.ts',['matchRoot','matchChild']],
    ['src/lib/catalogue/service.server.ts',['ingestMetadata','importTmdbTitle']],
    ['src/lib/sync/trakt-staging.server.ts',['stagedTraktCategory','stagedTraktLists']],
    ['src/lib/sync/values.server.ts',['reconcileProviderValue']],
  ] as const;
  const instrumented: string[] = [];
  for (const [file,names] of owners) {
    let source = await readFile(join(baseline,file),'utf8');
    const parsed = ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
    const edits: {start:number;end:number;text:string}[] = [];
    for (const node of parsed.statements) {
      if (!ts.isFunctionDeclaration(node)||!node.name||!node.body||!names.some(n=>n===node.name!.text)) continue;
      const name = file+'#'+node.name.text;
      edits.push({start:node.body.getStart(parsed),end:node.body.end,text:'{ return await ((globalThis as any).__coastRealColdSpan??((_name:string,work:()=>unknown)=>work()))('+JSON.stringify(name)+',async()=>'+node.body.getText(parsed)+'); }'});
      instrumented.push(name);
    }
    for (const edit of edits.reverse()) source=source.slice(0,edit.start)+edit.text+source.slice(edit.end);
    await writeFile(join(baseline,file),source);
  }
  const diagnosticPath=join(baseline,'src/lib/server/diagnostics/index.ts');
  const diagnostic=await readFile(diagnosticPath,'utf8');
  const original='export const logDiagnostic = diagnosticStore.write.bind(diagnosticStore);';
  if(!diagnostic.includes(original))throw new Error('Unknown diagnostic instrumentation boundary.');
  await writeFile(diagnosticPath,diagnostic.replace(original,`const originalDiagnostic = diagnosticStore.write.bind(diagnosticStore);
export const logDiagnostic: typeof originalDiagnostic = (...args) => {
  (globalThis as any).__coastRealColdDiagnostic?.(...args);
  return originalDiagnostic(...args);
};`));
  await writeFile(join(home,'source.json'),JSON.stringify({baselineCommit,instrumentation:'Timing wrappers and passive diagnostic hook only; runtime algorithms are unchanged.',instrumented},null,2)+'\n',{mode:0o600});
}
const run = join(home, provider+'-'+new Date().toISOString().replace(/[^0-9T]/g,''));
await mkdir(join(run,'data','secrets'),{recursive:true,mode:0o700});
await copyFile(join(project,'.data-playback-dev/secrets/credentials.key'),join(run,'data/secrets/credentials.key'));
await chmod(join(run,'data/secrets/credentials.key'),0o600);
const name='coast_job_bench_real_'+provider+'_'+crypto.randomUUID().replaceAll('-','');
const target='postgres://postgres@127.0.0.1:55433/'+name;
const admin=new Bun.SQL('postgres://postgres@127.0.0.1:55433/postgres',{max:1});
await admin.unsafe('CREATE DATABASE '+name+" TEMPLATE template0 ENCODING 'UTF8'");
await admin.close();
const migration=Bun.spawn([process.execPath,'scripts/migrate.ts'],{cwd:baseline,env:{...process.env,DATABASE_URL:target,COAST_DATA_DIR:join(run,'data')},stdout:'ignore',stderr:'pipe'});
if(await migration.exited)throw new Error('The isolated benchmark migration failed.');
const source=new Bun.SQL('postgres://postgres@127.0.0.1:55432/postgres',{max:1,connection:{default_transaction_read_only:'on'}});
const dest=new Bun.SQL(target,{max:1});
try {
  const [actor] = await source`select * from users where lower(username)='admin' and role='admin' and not disabled`;
  if(!actor)throw new Error('The approved dev administrator is unavailable.');
  const accounts=await source`select c.* from provider_connections c join provider_instances i on i.id=c.instance_id where c.user_id=${actor.id} and c.status='connected' and i.enabled and i.provider=${provider}`;
  if(accounts.length!==1)throw new Error('Expected exactly one approved administrator connection for this provider.');
  const account=accounts[0];
  const instances=await source`select * from provider_instances where enabled and (id=${account.instance_id} or provider in ('tmdb','comic-vine'))`;
  if(provider==='jellyfin') {
    const instance=instances.find(row=>row.id===account.instance_id);
    if(new URL(instance.base_url).origin!==jellyfinOrigin)
      throw new Error('Set COAST_BENCH_JELLYFIN_ORIGIN to the exact origin of the protected read-only proxy.');
  }
  const [configuration]=await source`select value from system_settings where key='coast'`;
  if(!configuration)throw new Error('Source configuration is unavailable.');
  const config={...configuration.value,developerMode:true};
  // No automatic scheduler is started. Delivery stays disabled in the isolated copy.
  await dest`insert into system_settings(key,value) values('coast',${config}::jsonb)`;
  const actorCopy={...actor,password_hash:null,email:null};
  await dest.unsafe('insert into users select * from jsonb_populate_record(null::users,$1::text::jsonb)',[JSON.stringify(actorCopy)]);
  for(const original of instances) {
    const instance={...original,settings:{...original.settings},linked_media_instance_id:null};
    for(const field of ['libraryScan','metadataScan','companion','screenLibraryCensus','requestOptionsCache','jobsRetryAt'])delete instance.settings[field];
    if(instance.provider==='jellyfin')delete instance.settings.lanUrl;
    await dest.unsafe('insert into provider_instances select * from jsonb_populate_record(null::provider_instances,$1::text::jsonb)',[JSON.stringify(instance)]);
  }
  let syncAccountId: string|null=null;
  if(account.sync_account_id){
    const [original]=await source`select * from sync_accounts where id=${account.sync_account_id}`;
    if(!original)throw new Error('Source sync identity is unavailable.');
    const identity={...original,settings:{},baselines:{}};
    await dest.unsafe('insert into sync_accounts select * from jsonb_populate_record(null::sync_accounts,$1::text::jsonb)',[JSON.stringify(identity)]);
    syncAccountId=identity.id;
  }
  const settings={...account.settings,reconcileTracking:false,propagateRemovals:false};
  for(const key of ['initialSync','userSync','traktInitialImport','collectionProjection','requestsVerifiedAt'])delete settings[key];
  if(provider==='trakt') {
    const access=await import(pathToFileURL(join(baseline,'src/lib/providers/trakt/access.ts')).href);
    const prefs=access.traktPreferences(account.settings);
    settings.traktSync={import:prefs.import,export:Object.fromEntries(Object.keys(prefs.export).map(key=>[key,false]))};
    delete settings.sync;delete settings.traktAccess;settings.liveRead=false;
  }
  const copied={...account,settings,sync_account_id:syncAccountId};
  await dest.unsafe('insert into provider_connections select * from jsonb_populate_record(null::provider_connections,$1::text::jsonb)',[JSON.stringify(copied)]);
  // INSERT reconnect provenance can restore sync_accounts.settings; explicitly
  // publish this isolated copy's selected read preferences after the identity link.
  await dest`update provider_connections set settings=${settings}::jsonb where id=${account.id}`;
  const [empty]=await dest`select (select count(*) from works)::int as works,(select count(*) from tracking_events)::int as history,(select count(*) from sync_checkpoints)::int as checkpoints`;
  if(empty.works||empty.history||empty.checkpoints)throw new Error('Benchmark database is not cold.');
  const control={provider,jellyfinOrigin,baselineCommit,source:baseline,databaseUrl:target,dataDirectory:join(run,'data'),runDirectory:run,userId:actor.id,connectionId:account.id,accountGeneration:account.account_generation,enabledMedia:{screen:config.features?.screen??true,music:config.experimentalMusic,book:config.experimentalBooks,comic:config.experimentalComics},traktImport:settings.traktSync?.import??null,initialCounts:empty,readOnlyOrigins:instances.map(i=>new URL(i.base_url).origin),sourcePreparedAt:new Date().toISOString()};
  await writeFile(join(run,'control.json'),JSON.stringify(control,null,2)+'\n',{mode:0o600});
  await writeFile(join(home,provider+'-latest.txt'),join(run,'control.json')+'\n',{mode:0o600});
  console.log(JSON.stringify({prepared:true,provider,baselineCommit,controlPath:join(run,'control.json'),initialCounts:empty,enabledMedia:control.enabledMedia,selectedTraktImports:control.traktImport}));
} finally {await source.close();await dest.close();}

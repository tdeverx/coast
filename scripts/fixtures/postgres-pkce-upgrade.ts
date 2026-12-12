// Synthetic populated PG17 fixtures only, run inside the disposable shipping image.
import {mkdtempSync,mkdirSync,chmodSync,readFileSync,rmSync,existsSync,openSync,closeSync} from 'node:fs';
import {dirname} from 'node:path';
import {createHash} from 'node:crypto';
const root=dirname(import.meta.path),pg17='/usr/lib/postgresql/17/bin',pg19='/usr/lib/postgresql/19/bin';
const assert=(ok:unknown,why:string)=>{if(!ok)throw Error(why);};
async function run(args:string[],env:Record<string,string>={}){
 const p=Bun.spawn(args,{cwd:'/app',env:{...process.env,DATABASE_URL:'',...env},stdout:'pipe',stderr:'pipe'});
 const [out,err,code]=await Promise.all([new Response(p.stdout).text(),new Response(p.stderr).text(),p.exited]);
 if(code)throw Error(args[0]+': '+out+'\n'+err);return out.trim();
}
async function sql(query:string){return run(['gosu','postgres',pg19+'/psql','-XqAt','-h','/var/run/postgresql','-U','postgres','-d','coast','-v','ON_ERROR_STOP=1','-c',query]);}
const data=mkdtempSync('/tmp/coast-pkce-upgrade-');chmodSync(data,0o755);
const origin='http://127.0.0.1:3975',password='c'.repeat(64),database=`postgres://coast:${password}@127.0.0.1:5432/coast`;
let running:string|undefined,child:Bun.Subprocess|undefined;
async function start(path:string,bin:string){await run(['gosu','postgres',bin+'/pg_ctl','-D',path,'-l',path+'/fixture.log','-o','-c listen_addresses=127.0.0.1 -c unix_socket_directories=/var/run/postgresql','-w','start']);running=path;}
async function stop(){if(running){await run(['gosu','postgres',pg19+'/pg_ctl','-D',running,'-m','fast','-w','stop']);running=undefined;}}
const journal=JSON.parse(readFileSync('/app/drizzle/meta/_journal.json','utf8'));
const pkceHash=createHash('sha256').update(readFileSync('/app/drizzle/0113_trakt_pkce_reauth.sql')).digest('hex');
try{
 for(const migrated of [false,true]){
  const dir=data+(migrated?'/reconnected':'/legacy');mkdirSync(dir);mkdirSync(dir+'/postgres');mkdirSync(dir+'/secrets',{mode:0o700});
  await run(['chown','postgres:postgres',dir+'/postgres']);await run(['mkdir','-p','/var/run/postgresql']);await run(['chown','postgres:postgres','/var/run/postgresql']);
  await run(['gosu','postgres',pg17+'/initdb','-D',dir+'/postgres','--username=postgres','--encoding=UTF8','--locale=C.UTF-8','--auth-local=trust','--auth-host=scram-sha-256','--data-checksums']);
  await Bun.write(dir+'/secrets/database-password',password+'\n');process.env.COAST_DATA_DIR=dir;await Bun.write(dir+'/credentials.ts',Bun.file(root+'/credentials.ts'));const {encryptCredential,decryptCredential}=await import(dir+'/credentials.ts');
  const encrypted=await encryptCredential(migrated?'synthetic-reconnected-pkce':'synthetic-legacy-token'),key=readFileSync(dir+'/secrets/credentials.key').toString('hex');
  await start(dir+'/postgres',pg17);
  await run(['gosu','postgres',pg17+'/psql','-XqAt','-h','/var/run/postgresql','-U','postgres','-v','ON_ERROR_STOP=1','-c',`CREATE ROLE coast LOGIN PASSWORD '${password}'`]);
  await run(['gosu','postgres',pg17+'/createdb','-h','/var/run/postgresql','-U','postgres','-O','coast','coast']);
  const folder=dir+'/migrations';mkdirSync(folder);mkdirSync(folder+'/meta');
  const initial={...journal,entries:journal.entries.filter((entry:{idx:number})=>entry.idx<=(migrated?113:112))};
  await Bun.write(folder+'/meta/_journal.json',JSON.stringify(initial));
  for(const entry of initial.entries)await Bun.write(folder+'/'+entry.tag+'.sql',Bun.file('/app/drizzle/'+entry.tag+'.sql'));
  await run(['bun','--eval',`import {migrate} from 'drizzle-orm/bun-sql/migrator';import{getDb,closeDb}from'/app/src/lib/server/db/index.ts';await migrate(getDb(),{migrationsFolder:${JSON.stringify(folder)}});await closeDb();`],{DATABASE_URL:database,COAST_DATA_DIR:dir});
  const [user,instance,account,connection,work,event]=Array.from({length:6},()=>crypto.randomUUID());
  await sql(`INSERT INTO users(id,username) VALUES('${user}','pkce-fixture');INSERT INTO media(id,kind,title) VALUES('${work}','movie','Migration fixture');
   INSERT INTO provider_instances(id,provider,name,base_url,server_identity,enabled) VALUES('${instance}','trakt','Disabled synthetic fixture','https://api.trakt.tv','trakt',false);
   INSERT INTO sync_accounts(id,user_id,instance_id,provider,server_identity,external_user_id) VALUES('${account}','${user}','${instance}','trakt','trakt','synthetic-account');
   INSERT INTO provider_connections(id,user_id,instance_id,sync_account_id,external_user_id,username,credentials,status,settings) VALUES('${connection}','${user}','${instance}','${account}','synthetic-account','fixture','${encrypted}','connected','{"traktSync":{"import":{"history":false},"export":{"history":false}}}');
   INSERT INTO user_identities(instance_id,external_user_id,user_id) VALUES('${instance}','synthetic-account','${user}');
   INSERT INTO tracking_events(id,user_id,media_id,action,source,source_event_id) VALUES('${event}','${user}','${work}','watch','trakt','fixture-watch');
   INSERT INTO watch_provider_links(account_id,media_id,reference,watch_id) VALUES('${account}','${work}','123','${event}');
   INSERT INTO outbox_actions(user_id,connection_id,kind,payload,state) VALUES('${user}','${connection}','trakt.import','{"fixture":"inbound"}','failed'),('${user}','${connection}','trakt.export','{"fixture":"outbound"}','failed');`);
  const retained=()=>sql(`SELECT jsonb_build_object('history',(SELECT jsonb_agg(t) FROM tracking_events t WHERE user_id='${user}'),'links',(SELECT jsonb_agg(t) FROM watch_provider_links t WHERE account_id='${account}'),'identities',(SELECT jsonb_agg(t) FROM user_identities t WHERE user_id='${user}'),'account',(SELECT to_jsonb(t)-'verified_at' FROM sync_accounts t WHERE id='${account}'),'outbound',(SELECT to_jsonb(t) FROM outbox_actions t WHERE connection_id='${connection}' AND kind='trakt.export'))::text`);
  const before=await retained();await stop();
  const fd=openSync(dir+'/supervisor.log','w',0o600);child=Bun.spawn(['/usr/local/bin/coast-entrypoint'],{cwd:'/app',env:{...process.env,DATABASE_URL:'',COAST_DATA_DIR:dir,ORIGIN:origin,HOST:'127.0.0.1',PORT:'3975'},stdout:fd,stderr:fd});
  try{
   let ready=false;for(let i=0;i<600;i++){if(child.exitCode!==null)throw Error(readFileSync(dir+'/supervisor.log','utf8'));try{ready=(await fetch(origin+'/api/v1/health',{signal:AbortSignal.timeout(1000)})).ok;}catch{}if(ready)break;await Bun.sleep(100);}assert(ready,'PKCE fixture readiness failed');
   child.kill('SIGTERM');assert(await child.exited===143,'PKCE fixture shutdown failed');child=undefined;
  }finally{closeSync(fd);}
  assert(readFileSync(dir+'/postgres/19/PG_VERSION','utf8').trim()==='19','not a real17→19 upgrade');
  assert(readFileSync(dir+'/secrets/credentials.key').toString('hex')===key,'credential key changed');
  await start(dir+'/postgres/19',pg19);assert(await retained()===before,'history, links, identity or outbound intent changed');
  const state=JSON.parse(await sql(`SELECT jsonb_build_object('credentials',credentials,'status',status,'external',external_user_id,'account',sync_account_id)::text FROM provider_connections WHERE id='${connection}'`));
  assert(state.external==='synthetic-account'&&state.account===account,'linked connection identity changed');
  if(migrated){assert(state.credentials===encrypted&&state.status==='connected','0113 reset a synthetic reconnected account');assert(await decryptCredential(state.credentials)==='synthetic-reconnected-pkce','reconnected credential cannot decrypt');}
  else assert(state.credentials===null&&state.status==='disconnected','0113 did not require intentional reconnect');
  assert(await sql(`SELECT state FROM outbox_actions WHERE connection_id='${connection}' AND kind='trakt.import'`)===(migrated?'failed':'cancelled'),'inbound migration policy changed');
  assert(await sql(`SELECT count(*) FROM drizzle.__drizzle_migrations WHERE hash='${pkceHash}'`)==='1','0113 not applied exactly once');
  const applied=await sql('SELECT count(*) FROM drizzle.__drizzle_migrations');
  await run(['bun','/app/scripts/migrate.ts'],{DATABASE_URL:database,COAST_DATA_DIR:dir});
  assert(await sql('SELECT count(*) FROM drizzle.__drizzle_migrations')===applied,'repeated startup reapplied migrations');
  assert(await retained()===before,'repeat migration altered retained data');
  assert(await sql(`SELECT coalesce(credentials,'NULL')||':'||status FROM provider_connections WHERE id='${connection}'`)===(migrated?encrypted+':connected':'NULL:disconnected'),'repeat migration changed credential state');
  await stop();console.log('PASS populated PG17→19 '+(migrated?'already0113 reconnected; no repeat reset':'pre132;0113 once with intentional reconnect')+'; history/links/outbound/key retained');
 }
 console.log('DISPOSABLE_PKCE_POSTGRES_UPGRADE_PASSED');
}finally{if(child){child.kill('SIGTERM');await child.exited;}await stop();rmSync(data,{recursive:true,force:true});}

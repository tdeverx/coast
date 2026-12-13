import { readFile, appendFile } from 'node:fs/promises';
const root='/private/tmp/coast-real-cold';
const sql=new Bun.SQL('postgres://postgres@127.0.0.1:55433/postgres',{max:1,connection:{default_transaction_read_only:'on'}});
const deadline=Date.now()+24*3600000;
try{while(Date.now()<deadline){
  const sequence=JSON.parse(await readFile(root+'/sequence.json','utf8'));
  const controls=await Promise.all([sequence.traktControl,sequence.jellyfinControl].map(async(path:string)=>JSON.parse(await readFile(path,'utf8'))));
  const names=controls.map(control=>new URL(control.databaseUrl).pathname.slice(1));
  if(names.some(name=>!/^coast_job_bench_real_(trakt|jellyfin)_[a-f0-9]{32}$/.test(name)))throw new Error('Unexpected resource sample database.');
  const child=Bun.spawn(['/opt/homebrew/bin/container','stats','coast-job-benchmark','--no-stream','--format','json'],{stdout:'pipe',stderr:'ignore'});
  const output=await new Response(child.stdout).text();if(await child.exited)break;
  const [container]=JSON.parse(output);
  const [activity]=await sql`select count(*) filter(where state='active')::int as active,count(*) filter(where wait_event_type='Lock')::int as locks,count(*) filter(where state='idle in transaction')::int as idle_transactions from pg_stat_activity where backend_type='client backend' and datname=any(${sql.array(names,'TEXT')}::text[])`;
  const databases=await sql`select xact_commit,xact_rollback,blks_read,blks_hit,tup_inserted,tup_updated,tup_deleted,temp_files,temp_bytes,deadlocks from pg_stat_database where datname=any(${sql.array(names,'TEXT')}::text[]) order by datname`;
  const [wal]=await sql`select wal_records,wal_fpi,wal_bytes,wal_buffers_full from pg_stat_wal`;
  await appendFile(root+'/resources.jsonl',JSON.stringify({at:new Date().toISOString(),phase:sequence.phase,container,activity,databases,wal,boundary:'Dedicated2CPU2GiB PostgreSQL only; app process is measured separately; first sample begins during Trakt apply.'})+'\n',{mode:0o600});
  if(['complete','stopped'].includes(sequence.phase))break;
  await Bun.sleep(10000);
}}finally{await sql.close();}

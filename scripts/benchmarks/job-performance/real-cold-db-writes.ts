import {readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
const path=resolve(process.argv[2]??'');
if(!path.startsWith('/private/tmp/coast-real-cold/'))throw new Error('Use a private completed benchmark control.');
const control=JSON.parse(await readFile(path,'utf8')),target=new URL(control.databaseUrl);
if(target.hostname!=='127.0.0.1'||target.port!=='55433'||!/^\/coast_job_bench_real_trakt_[a-f0-9]{32}$/.test(target.pathname))throw new Error('Unexpected dedicated benchmark database.');
const progress=JSON.parse(await readFile(join(control.runDirectory,'progress.json'),'utf8'));
if(progress.status!=='finished')throw new Error('Keep the actual baseline uninterrupted until completion.');
const sql=new Bun.SQL(control.databaseUrl,{max:1,connection:{default_transaction_read_only:'on'}});
try{
 const rows=await sql`select relname,n_tup_ins,n_tup_upd,n_tup_del,n_dead_tup from pg_stat_user_tables where schemaname='public' order by n_tup_ins+n_tup_upd+n_tup_del desc,relname`;
 const tables=rows.map((row:any)=>Object.fromEntries(Object.entries(row).map(([name,value])=>[name,name==='relname'?value:Number(value)])));
 const totals=Object.fromEntries(['n_tup_ins','n_tup_upd','n_tup_del','n_dead_tup'].map(name=>[name,tables.reduce((n:number,row:any)=>n+row[name],0)]));
 const report={at:new Date().toISOString(),boundary:'Read-only PostgreSQL per-table counters after completed actual cold import. A fresh database also includes schema/configuration seed writes; statistics may lag slightly. n_dead_tup is an autovacuum-maintained estimate, not a cumulative delete counter. These are physical table-row changes, not instrumented client SQL calls or provider HTTP requests.',totals,tables};
 await writeFile(join(control.runDirectory,'database-write-counters.json'),JSON.stringify(report,null,2)+'\n',{mode:0o600});
 console.log(JSON.stringify({saved:true,totalTables:tables.length,totals,topTables:tables.slice(0,12)}));
}finally{await sql.close();}

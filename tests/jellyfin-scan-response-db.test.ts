import {afterAll,expect,test} from 'bun:test';
import {getSql,closeDb} from '../src/lib/server/db';
import {handleProviders} from '../src/lib/server/api/providers.server';
import type {ApiContext} from '../src/lib/server/api/context.server';
const run=process.env.COAST_DB_TEST==='1'?test:test.skip;
afterAll(()=>closeDb());
run('idle Jellyfin scan API returns null and a queued scan returns numeric counters',async()=>{
 const sql=getSql(),user=crypto.randomUUID(),instance=crypto.randomUUID(),connection=crypto.randomUUID();
 await sql`insert into users(id,username) values(${user},${'scan-response-'+user})`;
 await sql`insert into provider_instances(id,provider,name,base_url) values(${instance},'jellyfin','Scan response fixture','https://fixture.invalid')`;
 await sql`insert into provider_connections(id,user_id,instance_id,external_user_id,status,credentials) values(${connection},${user},${instance},'fixture','connected','synthetic-unused')`;
 const url=new URL('http://localhost/api/v1/providers/'+connection+'/scan');
 const context:ApiContext={uid:user,subjectId:user,user:{id:user,username:'fixture',email:null,role:'user',settings:{}},path:['providers',connection,'scan'],method:'GET',request:new Request(url),url,locals:{} as App.Locals,cookies:{} as ApiContext['cookies'],body:{}};
 try{
  const idle=await handleProviders(context);expect(idle?.status).toBe(200);expect(await idle!.json()).toBeNull();
  await sql`insert into outbox_actions(user_id,connection_id,account_generation,kind,payload,state) select ${user},id,account_generation,'jellyfin.sync','{}'::jsonb,'pending' from provider_connections where id=${connection}`;
  const queued=await handleProviders(context);expect(await queued!.json()).toMatchObject({state:'pending',processed:0,total:null,stageProcessed:0,stageTotal:null,attempts:0});
 }finally{await sql`delete from users where id=${user}`;await sql`delete from provider_instances where id=${instance}`;}
});

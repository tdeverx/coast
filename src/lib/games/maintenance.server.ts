import {sql} from 'drizzle-orm';
import {providerSchedule} from '#lib/providers/schedule.js';
import {getConfig} from '#lib/server/config.js';
import type {Database} from '#lib/server/db/index.js';
type Tx=Parameters<Parameters<Database['transaction']>[0]>[0];
/** Metadata services do not have per-viewer connections; schedule one shared instance job. */
export async function scheduleGameMetadata(tx:Tx,options:{instanceId?:string;force?:boolean;task?:string;kind?:string;adminId?:string},waits?:(kind:string,due:number|undefined,now:number)=>boolean){
 if(options.task&&!['all','metadata'].includes(options.task)||options.kind&&!['igdb.steam-metadata','igdb.game-credits'].includes(options.kind))return {queued:0,active:0};
 const config=await getConfig();if(config.developerMode&&!options.force)return {queued:0,active:0};
 const instances=await tx.execute<{id:string;settings:{schedule?:unknown}}>(sql`select id,settings from provider_instances where provider='igdb' and enabled and credentials is not null and coast_job_allowed(null,'igdb.game-credits','{}'::jsonb) and (${options.instanceId??null}::uuid is null or id=${options.instanceId??null}::uuid) order by id`);
 let queued=0,active=0;
 const [admin]=await tx.execute<{id:string}>(sql`select id from users where role='admin' and not disabled and (${options.adminId??null}::uuid is null or id=${options.adminId??null}::uuid) order by created_at,id limit 1`);
 if(!admin||!(await tx.execute(sql`select id from games limit 1`)).length)return {queued,active};
 for(const instance of instances){const schedule=providerSchedule('igdb',instance.settings.schedule);if((!schedule.enabled||!schedule.libraryEnabled)&&!options.force)continue;
  for(const kind of ['igdb.steam-metadata','igdb.game-credits']){if(options.kind&&options.kind!==kind)continue;
   const [existing]=await tx.execute<{id:string}>(sql`select id from outbox_actions where kind=${kind} and payload->>'instanceId'=${instance.id} and state in ('pending','running','failed') limit 1`);
   if(existing){active++;continue;}
   const [last]=await tx.execute<{at:Date|null}>(sql`select max(updated_at) as at from outbox_actions where kind=${kind} and payload->>'instanceId'=${instance.id} and state='succeeded'`);
   if(!options.force&&last?.at&&Date.now()-last.at.getTime()<schedule.intervalMinutes*60000)continue;
   if(!options.force&&waits?.(kind,last?.at?last.at.getTime()+schedule.intervalMinutes*60000:undefined,Date.now()))continue;
   await tx.execute(sql`insert into outbox_actions(user_id,kind,payload,compaction_key) values(${admin.id}::uuid,${kind},${{instanceId:instance.id,_manual:!!options.force,_jobPurpose:options.force?'manual':'scheduled'}}::jsonb,${kind})`);queued++;
  }
 }
 return {queued,active};
}

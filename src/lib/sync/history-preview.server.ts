import { and, eq, sql } from 'drizzle-orm';
import { getDb, type Database } from '#lib/server/db/index.js';
import { historyPreviews, providerConnections, providerInstances } from '#lib/server/db/schema.js';
import { recordedWatches } from '#lib/core/tracking/recorded-watches.server.js';
import { AppError } from '#lib/server/security/errors.js';

type Tx=Parameters<Parameters<Database['transaction']>[0]>[0];
type Connection=typeof providerConnections.$inferSelect;
type Provider='trakt'|'jellyfin';
type Summary={eligible:number;existing:number;conflicts:number;waiting:number;undated:number;fingerprint:string};
const changed=()=>new AppError(409,'The account or history changed. Preview the initial sync again.');

// Preview is read-only at the destination. Bind consent to the actual candidate
// set and the last local observations, including changes that leave counts equal.
async function summary(tx:Tx,c:Connection,provider:Provider){
 const candidates=provider==='trakt'?sql`
   select w.event_id id,w.media_id,w.occurred_at stamp,w.occurred_at_known known,
     l.reference evidence,l.reference is not null matched,true available
   from (${recordedWatches(c.userId, undefined, 'told')}) w
   join tracking_events e on e.id=w.event_id and e.merged_into is null
   join media m on m.id=w.media_id and not m.catalogue_excluded
   left join watch_provider_links l on l.account_id=${c.syncAccountId} and l.watch_id=w.event_id
     and l.media_id=w.media_id and l.reference ~ '^[0-9]+$'`:sql`
   select t.media_id id,t.media_id,t.last_watched_at stamp,true known,
     jsonb_build_array(t.play_count,t.position_seconds,a.evidence) evidence,false matched,a.media_id is not null available
   from tracking_state t join media m on m.id=t.media_id and not m.catalogue_excluded
   left join (
     select a.media_id,jsonb_agg(jsonb_build_array(a.provider_item_id,a.source->'coastUserData')
       order by a.provider_item_id) evidence from availability a
     where a.user_id=${c.userId} and a.connection_id=${c.id} and a.state='available'
     group by a.media_id
   ) a on a.media_id=t.media_id
   where t.user_id=${c.userId} and t.watched and m.kind in ('movie','episode')`;
 const [result]=await tx.execute<Summary>(sql`
   with candidates as (${candidates})
   select count(*) filter(where available and known and not matched and not coalesce(s.conflict,false))::int eligible,
    count(*) filter(where matched)::int existing,count(*) filter(where s.conflict)::int conflicts,
    count(*) filter(where not available)::int waiting,count(*) filter(where not known)::int undated,
    md5(coalesce(string_agg(md5(jsonb_build_array(q,s.conflict,s.remote)::text),'' order by q.id),'')) fingerprint
   from candidates q left join sync_values s on s.connection_id=${c.id} and s.media_id=q.media_id and s.category='history'`);
 return result as Summary;
}

export async function previewHistory(userId:string,connectionId:string,generation:string){
 return getDb().transaction(async tx=>{
  const [owner]=await tx.select({c:providerConnections,provider:providerInstances.provider})
   .from(providerConnections).innerJoin(providerInstances,eq(providerInstances.id,providerConnections.instanceId))
   .where(and(eq(providerConnections.userId,userId),eq(providerConnections.id,connectionId),
     eq(providerConnections.status,'connected'),eq(providerConnections.accountGeneration,generation),
     eq(providerInstances.enabled,true))).for('update',{of:providerConnections});
  if(!owner||!owner.c.syncAccountId||!owner.c.externalUserId||
     (owner.provider!=='trakt'&&owner.provider!=='jellyfin'))throw changed();
  const {fingerprint,...counts}=await summary(tx,owner.c,owner.provider);
  const values={connectionId,accountGeneration:generation,accountId:owner.c.syncAccountId,
    id:crypto.randomUUID(),fingerprint,approved:false,createdAt:new Date()};
  const saved=await tx.insert(historyPreviews).values(values).onConflictDoUpdate({
    target:historyPreviews.connectionId,set:values,setWhere:sql`not history_previews.approved
     or history_previews.account_generation<>excluded.account_generation
     or history_previews.account_id<>excluded.account_id`}).returning();
  if(!saved.length)throw new AppError(409,'Initial sync is already approved for this account.');
  return {...counts,id:values.id,destination:owner.c.username||owner.c.externalUserId};
 });
}

export async function approveHistory(tx:Tx,c:Connection,provider:Provider,id?:string){
 if(!id||!c.syncAccountId)throw changed();
 const {fingerprint}=await summary(tx,c,provider);
 const saved=await tx.update(historyPreviews).set({approved:true}).where(and(
  eq(historyPreviews.connectionId,c.id),eq(historyPreviews.accountGeneration,c.accountGeneration),
  eq(historyPreviews.accountId,c.syncAccountId),eq(historyPreviews.fingerprint,fingerprint),
  eq(historyPreviews.id,id),eq(historyPreviews.approved,false))).returning();
 if(!saved.length)throw changed();
}
export async function revokeHistory(tx:Tx,connectionId:string){
 await tx.delete(historyPreviews).where(eq(historyPreviews.connectionId,connectionId));
}

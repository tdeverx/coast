import * as v from 'valibot';
import { sql } from 'drizzle-orm';
import { getDb } from '#lib/server/db/index.js';
import { assertJobLease, jobLeaseValidSql } from '#lib/server/queue/execution.js';
import { PermanentActionError } from '#lib/server/queue/index.js';
import { recordedWatches } from '#lib/core/tracking/recorded-watches.server.js';
import { jellyfinCatalogueIdentity } from '#lib/catalogue/tmdb-match.server.js';
import { jellyfinItemKey } from '#lib/providers/jellyfin/paging.js';
import { episodePlacement } from './jellyfin-catalogue.server';
import type { JellyfinSyncContext } from './jellyfin.server';
import { lockSyncUser } from './values.server';

const uuid=v.pipe(v.string(),v.uuid());
const request=v.object({previewId:uuid,historyBatch:v.pipe(v.array(v.object({workId:uuid,version:uuid})),v.minLength(1),v.maxLength(50))});
type Candidate={
  work:string;version:string;item:string;proof:string|null;plays:number;latest:string|null;event:string;
  state:string;pending:{item:string;key:string;plays:number;latest:string|null}|null;
};
const changed=()=>new PermanentActionError('Jellyfin identity or tracking changed. Review the connection before retrying.');

/** Only the local account's recorded plays count. A provider summary cannot
 * create dates or add plays to the ledger. Reserve each POST durably before
 * dispatch, then acknowledge the group from a separate authenticated read. */
export async function fillJellyfinHistory(context:JellyfinSyncContext,input:unknown){
  const {historyBatch,previewId}=v.parse(request,input);
  const {connection:c,instance,adapter}=context;
  const {userId,externalUserId:viewer,syncAccountId:account}=c;
  if(!viewer||!account||!instance.serverIdentity||c.settings.reconcileTracking!==true)throw changed();
  const db=getDb();
  const permission=sql`exists(select 1 from provider_connections c
    join history_previews h on h.connection_id=c.id and h.account_id=c.sync_account_id and h.account_generation=c.account_generation
    join provider_instances i on i.id=c.instance_id and i.enabled and i.server_identity=${instance.serverIdentity}
    join users u on u.id=c.user_id and not u.disabled and coast_feature_enabled(c.user_id,'screen')
    where c.id=${c.id} and c.status='connected' and c.user_id=${userId} and c.sync_account_id=${account}
      and c.account_generation=${c.accountGeneration} and c.settings->>'reconcileTracking'='true'
      and h.approved and h.id=${previewId})`;
  const candidates=sql`with plays as (
    select w.media_id,count(*)::int plays,
      to_char(max(w.occurred_at) filter(where w.occurred_at_known) at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') latest,
      (array_agg(w.event_id order by w.occurred_at_known desc,w.occurred_at desc,w.event_id))[1] event
    from (${recordedWatches(userId,historyBatch.map(i=>i.workId),'moves')}) w group by w.media_id
  ), targets as (
    select distinct t.media_id work,r.version,p.external_id item,p.snapshot->>'catalogueMatch' proof,
      w.plays,w.latest,w.event,t.updated_at::text state,r.delivery pending
    from jsonb_to_recordset(${JSON.stringify(historyBatch)}::jsonb) b("workId" uuid,version uuid)
    join reconciliation_intents r on r.work_id=b."workId" and r.version=b.version and r.connection_id=${c.id}
      and r.category='history' and r.value->>'value'='true'
      and (r.account_generation is null or r.account_generation=${c.accountGeneration})
    join tracking_state t on t.user_id=${userId} and t.media_id=r.work_id and t.watched and t.position_seconds=0
    join plays w on w.media_id=t.media_id and w.plays=t.play_count
    join media m on m.id=t.media_id and m.kind in ('movie','episode') and not m.catalogue_excluded
    join availability a on a.user_id=t.user_id and a.media_id=t.media_id and a.connection_id=r.connection_id and a.state='available'
    join provider_items p on p.id=a.provider_item_id and p.instance_id=${instance.id} and p.media_id=t.media_id and p.kind=m.kind
    join external_ids x on x.media_id=m.id and x.provider='jellyfin:'||p.instance_id::text and x.external_id=p.external_id and x.media_kind=m.kind
    where ${permission} and (p.kind='movie' or p.snapshot->>'cataloguePlacement'=${episodePlacement(sql`p.media_id`)})
      and not exists(select 1 from sync_values s where s.connection_id=r.connection_id and s.media_id=r.work_id
        and s.category in ('history','progress') and s.conflict)
      and not exists(select 1 from availability other where other.connection_id=a.connection_id and other.media_id=a.media_id
        and other.state='available' and other.provider_item_id<>a.provider_item_id)
  ) select * from targets order by work`;
  const rows=await db.execute(candidates) as Candidate[];
  const outcome={checked:rows.length,applied:0,review:0,skipped:0,deferred:historyBatch.length-rows.length};
  if(!rows.length)return outcome;
  const identity=await adapter.accessIdentity(viewer);
  if(identity.ServerId!==instance.serverIdentity||identity.Policy.IsDisabled===true)throw changed();
  const observe=async (batch:Candidate[])=>{
    const keys=new Map<string,string>();
    const items=await adapter.items(viewer,batch.map(r=>r.item),keys);
    const seen=new Set<string>(),duplicates=new Set<string>();
    for(const key of keys.values()){
      const id=jellyfinItemKey(key);
      if(seen.has(id))duplicates.add(id);
      seen.add(id);
    }
    return new Map(items.map(item=>{
      const key=keys.get(item.id);
      const valid=key&&!duplicates.has(jellyfinItemKey(key))&&item.userData;
      return [item.id,valid?{...valid,key,proof:jellyfinCatalogueIdentity(item)}:undefined] as const;
    }));
  };
  const before=await observe(rows);
  const confirmed:Candidate[]=[],sent:Candidate[]=[];
  const conflicts:{work:string;remote:Record<string,unknown>}[]=[];
  const matches=(row:Candidate,data:NonNullable<ReturnType<typeof before.get>>)=>
    data.played&&data.playCount===row.plays&&data.positionSeconds===0&&
    (data.lastPlayedAt ? Date.parse(data.lastPlayedAt)===Date.parse(row.latest??'') : !row.latest);
  for(const row of rows){
    const remote=before.get(row.item);
    if(!remote||!row.proof||remote.proof!==row.proof){
      if(row.pending)throw changed();
      outcome.deferred++;
      continue;
    }
    if(row.pending&&(row.pending.item!==row.item||row.pending.plays!==row.plays||row.pending.latest!==row.latest||
       (row.pending.key!==remote.key&&jellyfinItemKey(remote.key)!==jellyfinItemKey(row.item))))throw changed();
    if(matches(row,remote)){confirmed.push(row);outcome.skipped++;continue;}
    if(row.pending)throw new PermanentActionError('Jellyfin delivery is unconfirmed. Check this title before sending again.');
    if(remote.played||remote.positionSeconds||remote.playCount||remote.lastPlayedAt){
      conflicts.push({work:row.work,remote:{value:remote.played,playCount:remote.playCount,
        positionSeconds:remote.positionSeconds,lastPlayedAt:remote.lastPlayedAt}});
      continue;
    }
    const marker={item:row.item,key:remote.key,plays:row.plays,latest:row.latest};
    const claimed=await db.execute(sql`update reconciliation_intents r set delivery=${JSON.stringify(marker)}::jsonb,
      account_generation=${c.accountGeneration} where r.connection_id=${c.id} and r.work_id=${row.work}
      and r.version=${row.version} and r.category='history' and r.delivery is null and ${permission} and ${jobLeaseValidSql()}
      and exists(select 1 from tracking_state t where t.user_id=${userId} and t.media_id=r.work_id and t.updated_at::text=${row.state})
      and exists(select 1 from availability a join provider_items p on p.id=a.provider_item_id
        where a.connection_id=r.connection_id and a.media_id=r.work_id and a.state='available' and p.media_id=r.work_id
          and p.external_id=${row.item} and p.snapshot->>'catalogueMatch'=${row.proof})
      and not exists(select 1 from availability a join provider_items p on p.id=a.provider_item_id
        where a.connection_id=r.connection_id and a.media_id=r.work_id and a.state='available' and p.external_id<>${row.item})
      and not exists(select 1 from sync_values s where s.connection_id=r.connection_id and s.media_id=r.work_id
        and s.category in ('history','progress') and s.conflict) returning version`);
    if(!claimed.length)throw changed();
    await adapter.setViewingSummary(viewer,row.item,{watched:true,playCount:row.plays,positionSeconds:0,lastWatchedAt:row.latest});
    sent.push(row);
  }
  if(sent.length){
    const after=await observe(sent);
    for(const row of sent){
      const remote=after.get(row.item);
      if(!remote||remote.proof!==row.proof||!matches(row,remote)||
         remote.key!==before.get(row.item)?.key&&jellyfinItemKey(remote.key)!==jellyfinItemKey(row.item))
        throw new Error('Jellyfin summary is awaiting verification. Retry will check the existing delivery.');
      confirmed.push(row);
    }
  }
  await db.transaction(async tx=>{
    await lockSyncUser(tx,userId);
    await assertJobLease(tx,true);
    const current=await tx.execute(candidates) as Candidate[];
    for(const row of [...confirmed,...conflicts]){
      const original=rows.find(r=>r.work===row.work)!;
      if(!current.some(r=>r.work===row.work&&r.state===original.state&&r.item===original.item&&r.proof===original.proof
        &&r.latest===original.latest&&r.plays===original.plays))throw changed();
    }
    if(conflicts.length)await tx.execute(sql`insert into sync_values(connection_id,media_id,category,remote,conflict)
      select ${c.id},q.work,'history',q.remote,true from jsonb_to_recordset(${JSON.stringify(conflicts)}::jsonb) q(work uuid,remote jsonb)
      on conflict(connection_id,media_id,category) do update set remote=excluded.remote,conflict=true,updated_at=now()`);
    if(confirmed.length)await tx.execute(sql`with verified as (
       select * from jsonb_to_recordset(${JSON.stringify(confirmed)}::jsonb) q(work uuid,version uuid,plays int,event uuid,latest text)
      ), links as (
       insert into watch_provider_links(account_id,media_id,reference,watch_id,jellyfin_observation)
       select ${account},work,coalesce('observed:'||latest,'delivery:'||event::text),event,
          jsonb_build_object('playCount',plays,'positionSeconds',0) from verified on conflict do nothing
      ), baseline as (
       insert into sync_values(connection_id,media_id,category,remote,agreed)
       select ${c.id},work,'history','{"value":true}','{"value":true}' from verified
       on conflict(connection_id,media_id,category) do update set remote=excluded.remote,agreed=excluded.agreed,updated_at=now()
       where not sync_values.conflict
      ) delete from reconciliation_intents r using verified v where r.connection_id=${c.id}
       and r.work_id=v.work and r.version=v.version and r.category='history'`);
  });
  return {...outcome,applied:sent.length,review:conflicts.length};
}

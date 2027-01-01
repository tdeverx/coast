import { and, eq, inArray, sql } from 'drizzle-orm';
import * as v from 'valibot';
import { getDb, type Database } from '#lib/server/db/index.js';
import * as s from '#lib/server/db/schema.js';
import { getSteam } from './connection.server';
import { steamOwnedGameSchema, type SteamOwnedGame } from './adapter.server';
import { ProviderHttpError } from '#lib/server/security/provider-fetch.js';
import { ProviderQueueBusyError } from '#lib/server/security/request-priority.js';
import { PermanentActionError, enqueueAction, tagDiagnosticStage, type OutboxAction } from '#lib/server/queue/index.js';
import { AppError } from '#lib/server/security/errors.js';
import { DomainError } from '#lib/core/errors.js';
import { classifyFailure, diagnosticErrorCode, logDiagnostic } from '#lib/server/diagnostics/index.js';
import { requireFeatureInTransaction, lockFeaturePolicyInTransaction } from '#lib/server/features.js';
import { importIgdbMatches } from '#lib/core/games/igdb-batch.server.js';
import { importIgdbMetadata } from '#lib/core/games/service.server.js';
import { linkGameVariant } from '#lib/core/games/groups.server.js';
import { readSteamAppInfo, type SteamAppMetadata } from './pics.server';
import {gameArtwork} from '#lib/media/gallery.js';
import { igdbDetails,igdbDetailsBatch,igdbSteamMatches } from '../igdb/service.server';
import { jobExecution, JobYield, jobCheckpoint, readJobCheckpoint, saveJobCheckpoint } from '#lib/server/queue/execution.js';
type Tx=Parameters<Parameters<Database['transaction']>[0]>[0];
async function assertAccount(tx:Tx, action:OutboxAction, accountId:string) {
  // Reconnect/reset holds the connection before cancelling its outbox rows.
  // Keep the same lock order while fencing this worker's current attempt.
  const [connection]=await tx.select().from(s.providerConnections).where(and(eq(s.providerConnections.id,action.connectionId!),eq(s.providerConnections.userId,action.userId))).for('update');
  if(!connection||connection.status!=='connected'||connection.accountGeneration!==action.accountGeneration||connection.syncAccountId!==accountId)throw new PermanentActionError('The Steam account changed. Run the job for the current account.');
  const execution=jobExecution.getStore();
  if(execution?.id===action.id){
    const [lease]=await tx.select({id:s.outboxActions.id}).from(s.outboxActions)
      .where(and(eq(s.outboxActions.id,action.id),eq(s.outboxActions.state,'running'),eq(s.outboxActions.attempts,execution.attempts))).for('update');
    if(!lease)throw new JobYield();
  }
  const [enabled]=await tx.select({id:s.providerInstances.id}).from(s.providerInstances)
    .innerJoin(s.users,eq(s.users.id,action.userId)).where(and(eq(s.providerInstances.id,connection.instanceId),
      eq(s.providerInstances.enabled,true),eq(s.users.disabled,false)));
  if(!enabled)throw new PermanentActionError('This account or Steam integration is disabled.');
  return connection;
}
// Lock identities in a stable order, then read in a fresh statement so a
// competing IGDB import that committed while we waited is visible.
async function steamGames(tx: Tx, items: SteamOwnedGame[]) {
  const ids = items.map(item => String(item.appid));
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended('game:steam:' || app_id,0))
    from jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb) as apps(app_id) order by app_id`);
  const existing = await tx.select().from(s.gameExternalIds)
    .where(and(eq(s.gameExternalIds.provider, 'steam'), inArray(s.gameExternalIds.externalId, ids)));
  const games = new Map(existing.map(row => [row.externalId, row.gameId]));
  const missing = items.filter(item => !games.has(String(item.appid)));
  if (missing.length) {
    const fresh = missing.map(item => ({id: crypto.randomUUID(), title: item.name, platforms: ['PC (Steam)']}));
    await tx.insert(s.games).values(fresh);
    await tx.insert(s.gameExternalIds).values(missing.map((item, index) => ({
      gameId: fresh[index].id, provider: 'steam', externalId: String(item.appid),
    })));
    missing.forEach((item, index) => games.set(String(item.appid), fresh[index].id));
  }
  return games;
}

// Match trackInTransaction's collection semantics: one receipt per original
// AppID, one projection and notification per newly collected group root.
async function collectNewGames(tx: Tx, userId: string, accountId: string, rows: {gameId:string;appId:string}[]) {
  if (!rows.length) return 0;
  await requireFeatureInTransaction(tx,userId,'game');
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId},0))`);
  const incoming = rows.map(({gameId,appId}) => ({id:gameId, receipt:`${accountId}:${appId}:owned`}));
  const eligible = await tx.execute<{id:string;receipt:string;collected:boolean}>(sql`
    select coast_game_root(i.id) as id,i.receipt,coalesce(t.collected,false) as collected
    from jsonb_to_recordset(${JSON.stringify(incoming)}::jsonb) i(id uuid,receipt text)
    left join tracking_state t on t.user_id=${userId} and t.media_id=coast_game_root(i.id)
    where not exists(select 1 from tracking_events e where e.user_id=${userId}
      and e.source='steam' and e.source_event_id=i.receipt)
    and not exists(select 1 from removed_tracking_sources r where r.user_id=${userId}
      and r.source='steam' and r.source_event_id=i.receipt)`);
  if (!eligible.length) return 0;
  await tx.insert(s.trackingEvents).values(eligible.map(row=>({
    userId,mediaId:row.id,source:'steam',sourceEventId:row.receipt,action:'collect' as const,value:true,occurredAtKnown:false,
  })));
  const changed = [...new Set(eligible.filter(row=>!row.collected).map(row=>row.id))];
  if (changed.length) {
    await tx.insert(s.trackingState).values(changed.map(mediaId=>({userId,mediaId,collected:true})))
      .onConflictDoUpdate({target:[s.trackingState.userId,s.trackingState.mediaId],set:{collected:true,updatedAt:new Date()}});
    const {emitWebhooks}=await import('#lib/server/public-api/webhooks.server.js');
    await emitWebhooks(tx,userId,'relationship.changed',changed.map(workId=>({workId,action:'collect',value:true})));
  }
  return changed.length;
}

/** Complete ownership evidence is published only after every owned title was persisted. */
export async function syncSteam(action:OutboxAction) {
  if(!action.connectionId)throw new PermanentActionError('Choose a Steam account.');
  const {adapter,connection,instance}=await getSteam(action.userId,action.connectionId);
  if(!connection.syncAccountId)throw new PermanentActionError('Reconnect Steam to establish account provenance.');
  const accountId=connection.syncAccountId;
  await getDb().transaction(tx=>assertAccount(tx,action,accountId));
  const snapshotSchema=v.object({items:v.array(steamOwnedGameSchema),scanId:v.pipe(v.string(),v.uuid()),
    observedAt:v.pipe(v.string(),v.isoTimestamp()),next:v.pipe(v.number(),v.integer(),v.minValue(0)),added:v.pipe(v.number(),v.integer(),v.minValue(0))});
  const durable=jobExecution.getStore()?.id===action.id;
  const [stored]=durable?await getDb().select().from(s.providerJobSnapshots).where(eq(s.providerJobSnapshots.actionId,action.id)):[];
  if(stored && (stored.connectionId!==connection.id || stored.accountGeneration!==connection.accountGeneration))throw new PermanentActionError('The Steam account changed.');
  const snapshot=stored?v.parse(snapshotSchema,stored.data):{
    items:await adapter.ownedGames(connection.externalUserId!),scanId:crypto.randomUUID(),observedAt:new Date().toISOString(),next:0,added:0};
  const cursorSchema=v.object({task:v.literal('steam-ownership'),scanId:v.pipe(v.string(),v.uuid()),
    next:v.pipe(v.number(),v.integer(),v.minValue(0)),added:v.pipe(v.number(),v.integer(),v.minValue(0))});
  const saved=stored&&durable?await readJobCheckpoint():null;
  const cursor=saved?v.parse(cursorSchema,saved):null;
  const next=cursor?.next??snapshot.next;
  if(cursor&&cursor.scanId!==snapshot.scanId||next>snapshot.items.length||(cursor?.added??snapshot.added)>next)throw new PermanentActionError('The Steam ownership checkpoint is invalid. Run a new ownership import.');
  if(!stored && durable)await getDb().transaction(async tx=>{
    await assertAccount(tx,action,accountId);
    await tx.insert(s.providerJobSnapshots).values({actionId:action.id,connectionId:connection.id,accountGeneration:connection.accountGeneration,data:snapshot});
    await saveJobCheckpoint({task:'steam-ownership',scanId:snapshot.scanId,next:0,added:0},tx);
  });
  const owned=snapshot.items,now=new Date(snapshot.observedAt),scanId=snapshot.scanId;
  let added=cursor?.added??snapshot.added;
  for(let start=next;start<owned.length;start+=100){
  await getDb().transaction(async tx=>{
    await tx.execute(sql`select pg_advisory_xact_lock_shared(73001621)`);
    await lockFeaturePolicyInTransaction(tx,action.userId);
    const current=await assertAccount(tx,action,accountId);
    const items = owned.slice(start, start + 100);
    const games = await steamGames(tx, items);
    const rows = items.map(item => {
      const appId = String(item.appid);
      return {accountId, appId, gameId: games.get(appId)!, owned: true, observedAt: now,
        hasStats: item.has_community_visible_stats,
        ...(current.settings.importPlaytime !== false ? {
          minutesPlayed: item.playtime_forever, recentMinutes: item.playtime_2weeks,
          lastPlayedAt: item.rtime_last_played ? new Date(item.rtime_last_played * 1000) : null,
        } : {})};
    });
    // Collection is per game. Ownership, playtime and achievements are per AppID.
    if (current.settings.importOwned !== false) {
      const ids = [...new Set(games.values())];
      const seen = new Set((await tx.select({id:s.gameAccountState.gameId}).from(s.gameAccountState)
        .where(and(eq(s.gameAccountState.accountId,accountId),inArray(s.gameAccountState.gameId,ids)))
        .unionAll(tx.select({id:s.availability.mediaId}).from(s.availability).where(and(
          eq(s.availability.connectionId,current.id),eq(s.availability.sourceId,'steam-owned'),
          inArray(s.availability.mediaId,ids))))).map(row=>row.id));
      const fresh = rows.filter(({gameId}) => {
        if (seen.has(gameId)) return false;
        seen.add(gameId);
        return true;
      });
      added += await collectNewGames(tx, action.userId, accountId, fresh);
    }
    await tx.insert(s.gameAccountState).values(rows).onConflictDoUpdate({
      target: [s.gameAccountState.accountId,s.gameAccountState.appId],
      set: {gameId:sql`excluded.game_id`,owned:true,observedAt:now,hasStats:sql`excluded.has_stats`,
        ...(current.settings.importPlaytime !== false ? {minutesPlayed:sql`excluded.minutes_played`,
          recentMinutes:sql`excluded.recent_minutes`,lastPlayedAt:sql`excluded.last_played_at`} : {})},
      // The completion checkpoint establishes freshness. Never let a playtime
      // opt-out erase, or make us continually rewrite, the last known values.
      setWhere:sql`(game_account_state.game_id,game_account_state.owned,game_account_state.has_stats)
        is distinct from (excluded.game_id,true,excluded.has_stats)
        ${current.settings.importPlaytime !== false ? sql`or
          (game_account_state.minutes_played,game_account_state.recent_minutes,game_account_state.last_played_at)
          is distinct from (excluded.minutes_played,excluded.recent_minutes,excluded.last_played_at)` : sql``}`,
    });
    // Keep the exact AppID scan evidence, including unchanged games. Shared
    // identity rows only change on a new mapping/title. Preserve retry facts.
    const batch = rows.map(({appId,gameId},i) => ({appId,gameId,title:items[i].name}));
    await tx.execute(sql`with incoming as (
      select * from jsonb_to_recordset(${JSON.stringify(batch)}::jsonb) r("appId" text,"gameId" uuid,title text)
    ), written as (
      insert into provider_items(instance_id,media_id,external_id,kind,snapshot,last_seen_at)
      select ${instance.id}::uuid,"gameId","appId",'game',jsonb_build_object('title',title),${now} from incoming
      on conflict(instance_id,external_id) do update
        set media_id=excluded.media_id,last_seen_at=excluded.last_seen_at,
            snapshot=provider_items.snapshot || excluded.snapshot
        where provider_items.media_id is distinct from excluded.media_id
           or provider_items.snapshot->'title' is distinct from excluded.snapshot->'title'
      returning id,external_id
    )
    insert into availability(user_id,connection_id,provider_item_id,media_id,source_id,state,source,scan_id,verified_at)
    select ${action.userId}::uuid,${current.id}::uuid,coalesce(w.id,p.id),i."gameId",'steam-owned','available',
      '{"ownership":true,"installed":null,"authoritative":true}'::jsonb,${scanId}::uuid,${now}
    from incoming i left join written w on w.external_id=i."appId"
    left join provider_items p on p.instance_id=${instance.id}::uuid and p.external_id=i."appId"
    on conflict(user_id,connection_id,provider_item_id,source_id) do update
      set media_id=excluded.media_id,state=excluded.state,scan_id=excluded.scan_id,
          verified_at=excluded.verified_at,source=excluded.source`);
    // The complete census is immutable; advance only the small cursor in the
    // same fenced transaction as this chunk, preserving concurrent job intent.
    if(durable)await saveJobCheckpoint({task:'steam-ownership',scanId,next:Math.min(owned.length,start+100),added},tx);
  });
  await jobCheckpoint();
  }
  await getDb().transaction(async tx=>{
    await assertAccount(tx,action,accountId);
    await tx.update(s.availability).set({state:'unavailable',verifiedAt:now,scanId,source:{ownership:false,installed:null,authoritative:true}})
      .where(and(eq(s.availability.connectionId,connection.id),eq(s.availability.sourceId,'steam-owned'),sql`${s.availability.state}<>'unavailable' and ${s.availability.scanId} is distinct from ${scanId}::uuid`));
    await tx.update(s.gameAccountState).set({owned:false,observedAt:now}).where(and(eq(s.gameAccountState.accountId,accountId),eq(s.gameAccountState.owned,true),sql`${s.gameAccountState.observedAt}<${now}`,
      sql`${s.gameAccountState.appId} not in (select jsonb_array_elements_text(${JSON.stringify(owned.map(x=>String(x.appid)))}::jsonb))`));
    await tx.insert(s.syncCheckpoints).values({connectionId:connection.id,kind:'steam-user',completedAt:now}).onConflictDoUpdate({target:[s.syncCheckpoints.connectionId,s.syncCheckpoints.kind],set:{completedAt:now,updatedAt:now}});
  });
  // Ownership is usable before optional shared game metadata is fetched.
  const [igdb]=await getDb().select({id:s.providerInstances.id}).from(s.providerInstances).where(and(eq(s.providerInstances.provider,'igdb'),eq(s.providerInstances.enabled,true),sql`${s.providerInstances.credentials} is not null`)).limit(1);
  await enqueueAction({userId:action.userId,connectionId:connection.id,kind:'steam.appinfo',purpose:'scheduled',payload:{}});
  if(igdb)await enqueueAction({userId:action.userId,kind:'igdb.steam-metadata',purpose:'scheduled',payload:{instanceId:igdb.id}});
  return {checked:owned.length,added,refreshed:owned.length-added};
}

/** Enrich exact Steam identities already in the shared pool, independently of
 * each account's ownership import. One finite pass; failures retain old metadata. */
export async function syncSteamMetadata(action:OutboxAction){
  if(typeof action.payload.instanceId!=='string')throw new PermanentActionError('Choose an IGDB service.');
  const [instance]=await getDb().select().from(s.providerInstances).where(and(eq(s.providerInstances.id,action.payload.instanceId),eq(s.providerInstances.provider,'igdb'),eq(s.providerInstances.enabled,true),sql`${s.providerInstances.credentials} is not null`));
  if(!instance)throw new PermanentActionError('The IGDB service is unavailable.');
  const maxReviewExamples = 8;
  const schema=v.object({task:v.literal('steam-metadata'),ids:v.array(v.pipe(v.string(),v.regex(/^\d+$/))),next:v.pipe(v.number(),v.integer(),v.minValue(0)),refreshed:v.number(),deferred:v.number(),review:v.optional(v.number(),0),
    incomplete:v.optional(v.number(),0),catalogueIds:v.optional(v.array(v.string())),catalogueNext:v.optional(v.number(),0),catalogueRefreshed:v.optional(v.number(),0),catalogueDeferred:v.optional(v.number(),0),
    reviewExamples:v.optional(v.pipe(v.array(v.string()),v.maxLength(maxReviewExamples)),[])});
  const saved=await readJobCheckpoint();
  const resume=saved?v.parse(schema,saved):null;
  const rows=resume?[]:await getDb().select({id:s.gameExternalIds.externalId}).from(s.gameExternalIds)
    .where(and(eq(s.gameExternalIds.provider,'steam'),sql`not exists(select 1 from provider_items pi join provider_instances i on i.id=pi.instance_id where i.provider='steam' and pi.external_id=game_external_ids.external_id and (pi.snapshot->>'steamMetadataAttemptedAt')::timestamptz>now()-interval '1 day')`,sql`(not exists(select 1 from game_external_ids ge where ge.game_id=game_external_ids.game_id and ge.provider='igdb') or not exists(select 1 from work_features f where f.work_id=game_external_ids.game_id and f.provider='igdb') or exists(select 1 from games g where g.id=game_external_ids.game_id and g.catalogue_facts->>'groupingVersion' is distinct from '1'))`))
    .orderBy(s.gameExternalIds.externalId).limit(500);
  const ids=resume?.ids??rows.map(row=>row.id);
  let refreshed=resume?.refreshed??0,deferred=resume?.deferred??0,review=resume?.review??0;
  const reviewExamples=resume?.reviewExamples??[];
  for(let index=resume?.next??0;index<ids.length;index+=50){
    const batch=ids.slice(index,index+50);
    const {games:matches,conflicts}=await igdbSteamMatches(instance.id,batch).catch(cause => { throw tagDiagnosticStage(cause, 'provider-read'); });
    const requested = new Set(batch);
    const matched = new Set<string>();
    // Two new IGDB IDs can each look valid in isolation. Never allow either
    // claim through the single-item fallback, or refresh it later in this job.
    const disputed=new Set(conflicts.flatMap(conflict=>conflict.gameIds));
    if(disputed.size){
      for(const {appId,gameIds} of conflicts){
        review++;
        matched.add(appId);
        if(reviewExamples.length<maxReviewExamples)
          reviewExamples.push(`Steam ${appId} has competing IGDB matches (${gameIds.slice(0,4).join(', ')})`);
      }
      await getDb().execute(sql`update games g set catalogue_facts=g.catalogue_facts ||
        jsonb_build_object('metadataRetryAt',(now()+interval '1 day')::text)
        from game_external_ids e where e.game_id=g.id and e.provider='igdb'
          and e.external_id in (select jsonb_array_elements_text(${JSON.stringify([...disputed])}::jsonb))`);
    }
    const applicable = matches.filter(match=>!disputed.has(match.externalId)
      && (!match.parent || !disputed.has(match.parent.externalId))
      && match.identities.some(id=>id.provider==='steam' && requested.has(id.externalId)));
    const grouped = await importIgdbMatches(applicable).catch(cause => { throw tagDiagnosticStage(cause,'item-import'); });
    for(const match of applicable){
      let steamId: string | undefined;
      for (const identity of match.identities) {
        if (identity.provider !== 'steam' || !requested.has(identity.externalId)) continue;
        steamId ??= identity.externalId;
        matched.add(identity.externalId);
      }
      if (steamId === undefined) continue;
      try{
        if(!grouped)await importIgdbMetadata(match);
        refreshed++;
      }catch(cause){
        if(!(cause instanceof DomainError)||cause.code!=='identity_conflict')throw tagDiagnosticStage(cause,'item-import');
        review++;
        await getDb().execute(sql`update games g set catalogue_facts=g.catalogue_facts||jsonb_build_object('metadataRetryAt',(now()+interval '1 day')::text) from game_external_ids e where e.game_id=g.id and e.provider='igdb' and e.external_id=${match.externalId}`);
        if (reviewExamples.length < maxReviewExamples)
          reviewExamples.push(`${match.title.slice(0,80)} (Steam ${steamId}, IGDB ${match.externalId})`);
        void logDiagnostic('warn','job.item-skipped',{actionId:action.id,jobKind:action.kind,
          errorCode:'catalogue.identity-conflict',stage:'item-import',retryable:false});
      }
    }
    deferred += batch.filter(id => !matched.has(id)).length;
    // A successful empty match should not monopolize every bounded future pass.
    // Keep this shared metadata retry marker separate from personal ownership.
    await getDb().execute(sql`update provider_items pi set snapshot=pi.snapshot || jsonb_build_object('steamMetadataAttemptedAt',${new Date().toISOString()}::text)
      from provider_instances i where i.id=pi.instance_id and i.provider='steam' and pi.external_id in (${sql.join(batch.map(id=>sql`${id}`),sql`,`)})`);
    await jobCheckpoint({task:'steam-metadata',ids,next:Math.min(ids.length,index+50),refreshed,deferred,review,reviewExamples});
  }
  // A stale Steam review does not invalidate IGDB identity, gallery or enrichment.
  // Re-evaluate each component on resume. The checkpoint holds only the frozen IDs.
  // Reviews of a new game move by the day. Those of an older one are read again once a week.
  const candidates = sql`select e.external_id as id, g.id as game,
    (g.catalogue_facts->>'groupingVersion' is distinct from '1'
      or g.catalogue_facts->>'detailsVersion' is distinct from '2'
      or coalesce((g.catalogue_facts->>'detailsCheckedAt')::timestamptz,'epoch') <
        now() - case when jsonb_array_length(coalesce(g.catalogue_facts->'detailsIncomplete','[]'))>0
                    then interval '1 hour' else interval '7 days' end) as details,
    (coalesce((g.catalogue_facts->'enrichment'->>'checkedAt')::timestamptz,'epoch') <
      now() - case when jsonb_array_length(coalesce(g.catalogue_facts->'enrichment'->'incomplete','[]'))>0
                  then interval '1 hour' else interval '7 days' end) as enrich,
    (coalesce((g.catalogue_facts->'reviews'->>'checkedAt')::timestamptz,'epoch') < now()-case when g.release_date > now()-interval '90 days' then interval '1 day' else interval '7 days' end) as reviews,
    exists(select 1 from game_external_ids steam where steam.game_id=g.id and steam.provider='steam') as steam
    from game_external_ids e join games g on g.id=e.game_id
    where e.provider='igdb' and coalesce((g.catalogue_facts->>'metadataRetryAt')::timestamptz,now())<=now()`;
  type Target={id:string;game:string;details:boolean;enrich:boolean;reviews:boolean;steam:boolean};
  const selection=await getDb().execute<Target>(sql`select * from (${candidates}) due
    where (details or enrich or (reviews and steam))
    ${resume?.catalogueIds ? sql`and id in (select jsonb_array_elements_text(${JSON.stringify(resume.catalogueIds)}::jsonb))` : sql``}
    order by id limit 100`);
  const targets=new Map(selection.map(row=>[row.id,row]));
  const catalogueIds=resume?.catalogueIds??selection.map(row=>row.id);
  let catalogueRefreshed=resume?.catalogueRefreshed??0,catalogueDeferred=resume?.catalogueDeferred??0;
  const insights=await import('#lib/games/insights.server.js');
  let incomplete=Number(resume?.incomplete??0);
  for(let start=resume?.catalogueNext??0;start<catalogueIds.length;start+=5){
   const batch=catalogueIds.slice(start,start+5).filter(id=>targets.has(id));
   const details=batch.filter(id=>targets.get(id)?.details);
   const page=details.length>1 ? await igdbDetailsBatch(instance.id,details) : undefined;
   const matches=details.flatMap(id=>page?.get(id)??[]);
   const grouped=matches.length>0 && await importIgdbMatches(matches);
   const ready:string[]=[];
   for(const externalId of batch)try{
    if(targets.get(externalId)?.details){
      const cached=page?.get(externalId);
      if(!grouped||!cached)await importIgdbMetadata(cached??await igdbDetails(instance.id,externalId));
    }
    ready.push(externalId);
   }
   catch(error){
    if(!(error instanceof AppError&&error.status===404)&&!(error instanceof DomainError&&error.code==='identity_conflict'))throw error;
    catalogueDeferred++;
    if(error instanceof DomainError){review++;if(reviewExamples.length<maxReviewExamples)reviewExamples.push(`Game relationship or identity conflict (IGDB ${externalId})`);}
    await getDb().execute(sql`update games g set catalogue_facts=g.catalogue_facts||jsonb_build_object('metadataRetryAt',(now()+interval '1 day')::text) from game_external_ids e where e.game_id=g.id and e.provider='igdb' and e.external_id=${externalId}`);
   }
   incomplete+=await insights.refreshGameInsightsBatch(instance.id,ready,new AbortController().signal,cause=>{
    void logDiagnostic('warn','job.item-skipped',{
      actionId:action.id,jobKind:action.kind,provider:'steam',stage:'game-reviews',retryable:true,
      failure:classifyFailure(cause),errorCode:diagnosticErrorCode(cause),
      status:cause instanceof ProviderHttpError?cause.status:undefined,
    });
   });
   catalogueRefreshed+=ready.length;
   await jobCheckpoint({task:'steam-metadata',ids,next:ids.length,refreshed,deferred,review,reviewExamples,catalogueIds,incomplete,catalogueNext:Math.min(start+5,catalogueIds.length),catalogueRefreshed,catalogueDeferred});
  }
  return {checked:ids.length,refreshed,deferred,review,catalogueRefreshed,catalogueDeferred,incomplete,...(reviewExamples.length?{reviewExamples}:{})};
}

export async function syncSteamAchievements(action:OutboxAction) {
  if(!action.connectionId)throw new PermanentActionError('Choose a Steam account.');
  const {adapter,connection}=await getSteam(action.userId,action.connectionId);
  if(connection.settings.importAchievements===false)return {checked:0};
  const accountId=connection.syncAccountId;
  if(!accountId)throw new PermanentActionError('Reconnect Steam to establish account provenance.');
  await getDb().transaction(tx=>assertAccount(tx,action,accountId));
  // Metadata may list unowned regional/demo AppIDs for the same game. Use the
  // exact AppIDs from this account's complete ownership scan, not every alias.
  const checkpoint=await readJobCheckpoint();
  const resume=checkpoint?.task==='steam-achievements'&&Array.isArray(checkpoint.titles)?checkpoint:null;
  type AchievementTitle={gameId:string;externalId:string};
  const savedTitles:AchievementTitle[]=resume?(resume.titles as unknown[]).filter((value):value is AchievementTitle=>!!value&&typeof value==='object'&&typeof (value as AchievementTitle).gameId==='string'&&typeof (value as AchievementTitle).externalId==='string').slice(0,20):[];
  // Freeze this bounded pass's exact AppIDs. Selecting another oldest-first
  // batch on resume would extend the same job indefinitely.
  const titles:AchievementTitle[]=resume?savedTitles:await getDb().select({gameId:s.gameAccountState.gameId,externalId:s.providerItems.externalId}).from(s.gameAccountState)
    .innerJoin(s.availability,and(eq(s.availability.mediaId,s.gameAccountState.gameId),eq(s.availability.userId,action.userId),eq(s.availability.connectionId,connection.id),eq(s.availability.sourceId,'steam-owned'),eq(s.availability.state,'available')))
    .innerJoin(s.providerItems,and(eq(s.providerItems.id,s.availability.providerItemId),eq(s.providerItems.instanceId,connection.instanceId),eq(s.providerItems.kind,'game'),eq(s.providerItems.externalId,s.gameAccountState.appId)))
    .where(and(eq(s.gameAccountState.accountId,accountId),eq(s.gameAccountState.owned,true),eq(s.gameAccountState.hasStats,true)))
    .orderBy(sql`${s.gameAccountState.achievementsAttemptedAt} asc nulls first`,s.gameAccountState.gameId,s.gameAccountState.appId).limit(20);
  let checked=typeof resume?.checked==='number'?resume.checked:0,deferred=typeof resume?.deferred==='number'?resume.deferred:0;
  const start=typeof resume?.next==='number'?resume.next:0;
  await saveJobCheckpoint({task:'steam-achievements',titles,next:start,checked,deferred});
  for(let index=start;index<titles.length;index++){
    const title=titles[index];
    const [currentTitle]=await getDb().select({id:s.gameAccountState.gameId}).from(s.gameAccountState)
      .innerJoin(s.availability,and(eq(s.availability.mediaId,s.gameAccountState.gameId),eq(s.availability.connectionId,connection.id),eq(s.availability.sourceId,'steam-owned'),eq(s.availability.state,'available')))
      .innerJoin(s.providerItems,and(eq(s.providerItems.id,s.availability.providerItemId),eq(s.providerItems.externalId,title.externalId)))
      .where(and(eq(s.gameAccountState.accountId,accountId),eq(s.gameAccountState.gameId,title.gameId),eq(s.gameAccountState.appId,title.externalId),eq(s.gameAccountState.owned,true),eq(s.gameAccountState.hasStats,true))).limit(1);
    if(currentTitle){
    try {
      const existing=await getDb().select().from(s.gameAchievements).where(and(eq(s.gameAchievements.gameId,title.gameId),eq(s.gameAchievements.provider,'steam'),eq(s.gameAchievements.appId,title.externalId)));
      const schema=!existing.length||existing.some(a=>a.updatedAt.getTime()<Date.now()-7*86400000)?await adapter.achievementSchema(Number(title.externalId)):null;
      const progress=await adapter.achievements(connection.externalUserId!,Number(title.externalId));
      await getDb().transaction(async tx=>{
        const current=await assertAccount(tx,action,accountId);
        if(current.settings.importAchievements===false)return;
        const now=new Date();
        // Refresh successful schema evidence even when definitions are unchanged;
        // progress-only no-op guards must not make schema reads repeat forever.
        const schemaRows=new Map((schema??[]).map(definition=>[definition.name,{gameId:title.gameId,provider:'steam',appId:title.externalId,externalId:definition.name,name:definition.displayName,description:definition.description,hidden:definition.hidden===1,icon:definition.icon,lockedIcon:definition.icongray,updatedAt:now}]));
        const schemaValues=[...schemaRows.values()];
        for(let offset=0;offset<schemaValues.length;offset+=100)await tx.insert(s.gameAchievements).values(schemaValues.slice(offset,offset+100))
          .onConflictDoUpdate({target:[s.gameAchievements.gameId,s.gameAchievements.provider,s.gameAchievements.appId,s.gameAchievements.externalId],set:{name:sql`excluded.name`,description:sql`excluded.description`,hidden:sql`excluded.hidden`,icon:sql`excluded.icon`,lockedIcon:sql`excluded.locked_icon`,updatedAt:now}});
        const definitions=schema?await tx.select().from(s.gameAchievements).where(and(eq(s.gameAchievements.gameId,title.gameId),eq(s.gameAchievements.provider,'steam'),eq(s.gameAchievements.appId,title.externalId))):existing;
        const byId=new Map(definitions.map(definition=>[definition.externalId,definition.id]));
        const values=new Map<string,typeof s.gameAchievementProgress.$inferInsert>();
        for(const item of progress){const achievementId=byId.get(item.apiname);if(!achievementId)continue;
          values.set(achievementId,{accountId,achievementId,unlocked:item.achieved===1,unlockedAt:item.achieved===1&&item.unlocktime>0?new Date(item.unlocktime*1000):null,updatedAt:now});
        }
        const rows=[...values.values()];
        for(let offset=0;offset<rows.length;offset+=100)await tx.insert(s.gameAchievementProgress).values(rows.slice(offset,offset+100))
          .onConflictDoUpdate({target:[s.gameAchievementProgress.accountId,s.gameAchievementProgress.achievementId],set:{unlocked:sql`excluded.unlocked`,unlockedAt:sql`excluded.unlocked_at`,updatedAt:now},setWhere:sql`${s.gameAchievementProgress.unlocked} is distinct from excluded.unlocked or ${s.gameAchievementProgress.unlockedAt} is distinct from excluded.unlocked_at`});
        await tx.update(s.gameAccountState).set({achievementsAt:new Date(),achievementsAttemptedAt:new Date()}).where(and(eq(s.gameAccountState.accountId,accountId),eq(s.gameAccountState.gameId,title.gameId),eq(s.gameAccountState.appId,title.externalId)));
      });checked++;
    } catch(cause){
      if(cause instanceof PermanentActionError||cause instanceof ProviderQueueBusyError)throw cause;
      if(cause instanceof ProviderHttpError&&(cause.status===401||cause.status===403||cause.status===429||cause.status>=500))throw cause;
      await getDb().transaction(async tx=>{await assertAccount(tx,action,accountId);await tx.update(s.gameAccountState).set({achievementsAttemptedAt:new Date()}).where(and(eq(s.gameAccountState.accountId,accountId),eq(s.gameAccountState.gameId,title.gameId),eq(s.gameAccountState.appId,title.externalId)));});deferred++;
    }
    }
    // Keep control flow outside the provider failure catch: ordinary yielding
    // must never count as a deferred/private achievement response.
    await jobCheckpoint({task:'steam-achievements',titles,next:index+1,checked,deferred});
  }
  return {checked,refreshed:checked,deferred};
}

/** Public metadata is cached by App ID and never establishes ownership of the parent. */
export async function syncSteamAppInfo(action:OutboxAction,read=readSteamAppInfo){
 if(!action.connectionId)throw new PermanentActionError('Choose a Steam account.');
 const {connection}=await getSteam(action.userId,action.connectionId);
 await getDb().transaction(tx=>assertAccount(tx,action,connection.syncAccountId!));
 const saved=await readJobCheckpoint();
 const checkpoint=v.object({task:v.literal('steam-appinfo'),ids:v.array(v.string()),next:v.number(),linked:v.optional(v.number(),0),review:v.optional(v.number(),0)});
 const resume=saved?v.parse(checkpoint,saved):null;
 const rows=resume?[]:await getDb().execute<{id:string}>(sql`select distinct e.external_id as id from game_external_ids e
  left join steam_app_info a on a.app_id=e.external_id where e.provider='steam'
  and (a.app_id is null or a.observed_at<now()-case when a.name is null or (lower(a.type)='beta' and not exists(select 1 from steam_app_info parent where parent.app_id=a.parent_app_id and parent.name is not null)) then interval '1 day' else interval '7 days' end)
  order by e.external_id limit 500`);
 const ids=resume?.ids??Array.from(rows,row=>row.id);
 let linked=resume?.linked??0,review=resume?.review??0;
 for(let next=resume?.next??0;next<ids.length;next+=50){
  await getDb().transaction(tx=>assertAccount(tx,action,connection.syncAccountId!));
  const metadata=await read(ids.slice(next,next+50));
  const parentIds=[...new Set(metadata.flatMap(item=>item.type?.toLowerCase()==='beta'&&item.parentAppId?[item.parentAppId]:[]))];
  // A parent may already be in this response or the shared public cache.
  // Reusing its evidence does not refresh its age or establish ownership.
  const parents=new Map<string,SteamAppMetadata>(metadata.map(item=>[item.appId,item]));
  const uncached=parentIds.filter(id=>!parents.has(id));
  if(uncached.length){
   const cached=await getDb().select().from(s.steamAppInfo).where(and(inArray(s.steamAppInfo.appId,uncached),
    sql`${s.steamAppInfo.observedAt}>now()-case when ${s.steamAppInfo.name} is null then interval '1 day' else interval '7 days' end`));
   for(const item of cached)parents.set(item.appId,item);
  }
  const missingParents=parentIds.filter(id=>!parents.has(id));
  const fetchedParents=missingParents.length?await read(missingParents):[];
  for(const item of fetchedParents)parents.set(item.appId,item);
  await getDb().transaction(async tx=>{
   // Match graph->account locks used by ownership relationship writes.
   await tx.execute(sql`select pg_advisory_xact_lock(73001621)`);
   await assertAccount(tx,action,connection.syncAccountId!);
   const products = [...new Map([...metadata,...fetchedParents].map(item=>[item.appId,item])).values()];
   if(products.length)await tx.insert(s.steamAppInfo).values(products.map(({gallery,...item})=>item))
     .onConflictDoUpdate({target:s.steamAppInfo.appId,set:{
       name:sql`excluded.name`,type:sql`excluded.type`,parentAppId:sql`excluded.parent_app_id`,observedAt:new Date(),
     }});
   const artwork=products.flatMap(({appId,gallery},position)=>{
     if(!gallery?.length)return [];
     const {logo,backdrop}=gameArtwork(gallery);
     return [{appId,position,gallery,logo,backdrop}];
   });
   // A game can have multiple Steam aliases. Preserve the previous ordered
   // per-field last-write behaviour even when a later alias lacks a logo.
   if(artwork.length)await tx.execute(sql`with incoming as (
      select e.game_id id, a.* from jsonb_to_recordset(${JSON.stringify(artwork)}::jsonb)
        a("appId" text,position int,gallery jsonb,logo text,backdrop text)
      join game_external_ids e on e.provider='steam' and e.external_id=a."appId"
    ), merged as (
      select id,(array_agg(gallery order by position desc))[1] gallery,
        (array_agg(logo order by position desc) filter(where logo is not null))[1] logo,
        (array_agg(backdrop order by position desc) filter(where backdrop is not null))[1] backdrop
      from incoming group by id
    )
    update games g set catalogue_facts=g.catalogue_facts || jsonb_build_object(
      'steamGallery',m.gallery,'artwork',coalesce(g.catalogue_facts->'artwork','{}'::jsonb) ||
      jsonb_strip_nulls(jsonb_build_object('logo',m.logo))),
      backdrop_path=coalesce(m.backdrop,g.backdrop_path)
    from merged m where g.id=m.id and (g.catalogue_facts->'steamGallery' is distinct from m.gallery
      or m.logo is not null and g.catalogue_facts#>>'{artwork,logo}' is distinct from m.logo
      or m.backdrop is not null and g.backdrop_path is distinct from m.backdrop)`);
   const children=metadata.flatMap(item=>{
     if(item.type?.toLowerCase()!=='beta'||!item.parentAppId)return [];
     const parent=parents.get(item.parentAppId);
     return parent?.name&&parent.type?.toLowerCase()==='game'?[{child:item.appId,parent:parent.appId,name:parent.name}]:[];
   });
   if(children.length){
     const known=await tx.select().from(s.gameExternalIds).where(and(eq(s.gameExternalIds.provider,'steam'),
       inArray(s.gameExternalIds.externalId,children.map(row=>row.child))));
     const byApp=new Map(known.map(item=>[item.externalId,item.gameId]));
     const needed=new Map(children.filter(row=>byApp.has(row.child)).map(row=>[row.parent,row.name]));
     const roots=needed.size?await steamGames(tx,[...needed].map(([id,name])=>({appid:Number(id),name,
       playtime_forever:0,playtime_2weeks:0,rtime_last_played:0,has_community_visible_stats:false}))):new Map<string,string>();
     for(const row of children){
       const child=byApp.get(row.child);
       if(!child)continue;
       if(await linkGameVariant(tx,child,roots.get(row.parent)!,'playtest','steam'))linked++;
       else{review++;void logDiagnostic('warn','job.item-skipped',{actionId:action.id,jobKind:action.kind,errorCode:'catalogue.relationship-conflict',stage:'playtest-parent',retryable:false});}
     }
   }
   await saveJobCheckpoint({task:'steam-appinfo',ids,next:Math.min(ids.length,next+50),linked,review},tx);
  });
  await jobCheckpoint();
 }
 const [igdb]=await getDb().select({id:s.providerInstances.id}).from(s.providerInstances).where(and(eq(s.providerInstances.provider,'igdb'),eq(s.providerInstances.enabled,true),sql`${s.providerInstances.credentials} is not null`)).limit(1);
 if(igdb&&ids.length)await enqueueAction({userId:action.userId,kind:'igdb.steam-metadata',purpose:'scheduled',payload:{instanceId:igdb.id}});
 return {checked:ids.length,linked,review};
}

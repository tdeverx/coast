import { traktAllows } from '#lib/providers/trakt/access.js';
import { getConfig } from '#lib/server/config.js';
import { and,eq,sql,inArray } from 'drizzle-orm';
import * as v from 'valibot';
import { getDb, getSql } from '#lib/server/db/index.js';
import { providerConnections, collectionProjectionEntries as ledger, collectionProjectionPreviews as previews } from '#lib/server/db/schema.js';
import { getTrakt } from '#lib/providers/trakt/connection.server.js';
import { createTraktResolver } from '#lib/catalogue/trakt-identity.server.js';
import { exportTargets } from '#lib/sync/trakt-identity.server.js';
import { anthologyTmdb } from '#lib/catalogue/anthology.server.js';
import { ProviderActionError } from '#lib/providers/contracts.js';
import type { WatchTransaction } from '#lib/sync/watch-links.server.js';
import { assertJobLease } from '#lib/server/queue/execution.js';
import { PermanentActionError } from '#lib/server/queue/index.js';
import { enqueueInTransaction } from '#lib/sync/changes.server.js';
import { collectionCTE, collectionRead } from './query.server';
import { notify } from '#lib/server/notifications/index.js';
import type { TraktAdapter } from '#lib/providers/trakt/adapter.server.js';

export const projectionSchema=v.object({enabled:v.optional(v.boolean(),false),source:v.optional(v.picklist(['collected','personal','server']),'collected'),availableOnly:v.optional(v.boolean(),false),scope:v.optional(v.picklist(['dynamic','fixed']),'dynamic'),sourceIds:v.optional(v.pipe(v.array(v.pipe(v.string(),v.uuid())),v.maxLength(100)),[])});
export type ProjectionConfig=v.InferOutput<typeof projectionSchema>;
type Entry={workId:string;title:string;payload:Record<string,unknown>;snapshot:Record<string,unknown>};
type ProjectionPreviewEntry=Pick<Entry,'workId'|'title'>;
export type ProjectionPreview={id:string;version:string;configuration:ProjectionConfig;additions:ProjectionPreviewEntry[];removals:ProjectionPreviewEntry[];uncertain:ProjectionPreviewEntry[];conflicts:ProjectionPreviewEntry[];unresolved:string[];blocked:boolean};
export function projectionConfig(settings:Record<string,unknown>){return v.parse(projectionSchema,settings.collectionProjection??{});}
function canonical(value:unknown):unknown{
  if(Array.isArray(value)){const items=value.map(canonical);return items.every(item=>item&&typeof item==='object'&&'workId' in item)?items.sort((a,b)=>String((a as Entry).workId).localeCompare(String((b as Entry).workId))):items;}
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([key,item])=>[key,canonical(item)]));
  return value;
}
const same=(a:unknown,b:unknown)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
export type ProjectionContext={connection:typeof providerConnections.$inferSelect;adapter:TraktAdapter};
async function verifiedContext(userId:string,connectionId:string,provided?:ProjectionContext){
  const context=provided??await getTrakt(userId,connectionId, 'export', 'collection');
  const [current]=await getDb().select().from(providerConnections).where(and(eq(providerConnections.id,connectionId),eq(providerConnections.userId,userId),eq(providerConnections.status,'connected')));
  if(!current||current.accountGeneration!==context.connection.accountGeneration||current.syncAccountId!==context.connection.syncAccountId)throw new PermanentActionError('The connected account changed.');
  if(!traktAllows(current.settings, 'export', 'collection'))throw new PermanentActionError('Enable Export for Collection to manage your Trakt Collection.');
  const profile=await context.adapter.profile();
  if(profile.id!==context.connection.externalUserId||!context.connection.syncAccountId)throw new PermanentActionError('Reconnect Trakt to verify the current account.');
  return context;
}
/** Fully read remote membership; episode payloads address exact numbers within a show. */
export async function readProjectionRemote(adapter:TraktAdapter):Promise<Map<string,Entry>>{
  const resolveTrakt=createTraktResolver();
  const result=new Map<string,Entry>();
  for(let page=1;page<=10000;page++){
    const items=await adapter.read('collection',page);
    if(!items.length)break;
    await resolveTrakt.prepare(items);
    for(const record of items){const work=await resolveTrakt(record);if(!work||!record.movie)throw new Error('Trakt returned a collection movie that Coast could not match.');result.set(work.id,{workId:work.id,title:work.title,payload:{movies:[{ids:record.movie.ids}]},snapshot:{collectedAt:record.collected_at??null,metadata:record.metadata??null}});}
    if(page===10000)throw new Error('Trakt collection exceeds the page bound.');
  }
  for await (const page of adapter.collectionEpisodePages()) {
    if (!page.length) continue;
    const db = getSql();
    const requested = page.map(record => ({
      trakt: String(record.episode.ids.trakt),
      episode: record.episode.ids.tmdb ? String(record.episode.ids.tmdb) : null,
      show: record.show.ids.tmdb ? String(record.show.ids.tmdb) : null,
    }));
    const mappings = await db<{ external_id: string; media_id: string | null }[]>`
      select item.trakt as external_id,
        case when story.id is null then native.media_id else verified.media_id end as media_id
      from jsonb_to_recordset(${JSON.stringify(requested)}::text::jsonb) as item(trakt text,episode text,show text)
      left join external_ids native on (native.provider,native.media_kind,native.external_id)=('trakt','episode',item.trakt)
      left join external_ids story on (story.provider,story.media_kind,story.external_id)=(${anthologyTmdb},'season',item.show)
      left join external_ids tmdb on (tmdb.provider,tmdb.media_kind,tmdb.external_id)=('tmdb','episode',item.episode)
      left join episodes verified on verified.media_id=coalesce(tmdb.media_id,native.media_id) and verified.season_id=story.media_id
    `;
    const known = new Map(mappings.map(row => [row.external_id, row.media_id]));
    for (const record of page) {
      const {show,episode}=record;
      const workId=known.get(String(episode.ids.trakt))??(await resolveTrakt(record))?.id;
      if(!workId)throw new Error('Trakt returned a collection episode that Coast could not match.');
      result.set(workId,{workId,title:`${show.title} · ${episode.season}×${episode.number}`,
        payload:{shows:[{ids:show.ids,seasons:[{number:episode.season,episodes:[{number:episode.number}]}]}]},
        snapshot:{collectedAt:record.collected_at??null,metadata:record.metadata??null}});
    }
  }
  return result;
}
export async function desiredProjection(userId:string,configuration:ProjectionConfig,excludedSourceIds:string[]=[]){
  if(!configuration.enabled)return {entries:new Map<string,Entry>(),unresolved:[] as string[],blocked:false};
  const db=getDb();
  const selected=configuration.scope==='dynamic'?sql`true`:configuration.sourceIds.length?sql`c.id in (${sql.join(configuration.sourceIds.map(id=>sql`${id}::uuid`),sql`,`)})`:sql`false`;
  const omitted=excludedSourceIds.length?sql`c.id in (${sql.join(excludedSourceIds.map(id=>sql`${id}::uuid`),sql`,`)})`:sql`false`;
  const excluded=sql`(${omitted} or c.settings->>'collectionSourceExcluded'='true')`;
  const freshness=await db.execute(sql`select count(*) filter(where not coalesce(${excluded},false))::int as total,count(*) filter(where coalesce(${excluded},false))::int as excluded,count(*) filter(where not coalesce(${excluded},false) and (c.status<>'connected' or not i.enabled or p.scan_id is not null or p.completed_at is null or p.completed_at<now()-coalesce((i.settings->'schedule'->>'userIntervalMinutes')::int,10)*interval '2 minutes'))::int as uncertain
    from provider_connections c join provider_instances i on i.id=c.instance_id left join sync_checkpoints p on p.connection_id=c.id and p.kind='jellyfin-user'
    where c.user_id=${userId} and i.provider='jellyfin' and ${selected}`);
  const blocked=(configuration.source==='server'||configuration.availableOnly)&&((Number(freshness[0]?.total??0)===0&&Number(freshness[0]?.excluded??0)===0)||Number(freshness[0]?.uncertain??0)>0);
  const roots=configuration.source==='server'?sql`select distinct a.media_id as id from availability a join provider_connections c on c.id=a.connection_id join provider_instances i on i.id=c.instance_id where a.user_id=${userId} and a.state='available' and c.status='connected' and i.enabled and ${selected} and not coalesce(${excluded},false)`:
    sql`select c.id from collection c where exists(select 1 from jsonb_array_elements(c.reasons) r where r->>'origin' in ('direct','inherited') and (${configuration.source}='personal' or r->>'relationship'='collected'))`;
  const rows=await collectionRead(sql`${collectionCTE(userId,userId,'all','all','all',(await getConfig()).metadataSource)}, roots as (${roots}) select distinct a.id,a.title,a.kind,a.release_date,e.show_id,e.season_id,e.season_number,e.episode_number,
    exists(select 1 from external_ids x where x.media_id=e.season_id and x.provider=${anthologyTmdb}) as story
    from roots r join descendants d on d.root=r.id join assessments a on a.id=d.id left join episodes e on e.media_id=a.id
    where a.kind in ('movie','episode') and (a.id=r.id and (a.release_date is null or a.release_date::date<=current_date) or a.release_date::date<=current_date)
    and (${!configuration.availableOnly&&configuration.source!=='server'} or exists(select 1 from availability av join provider_connections c on c.id=av.connection_id join provider_instances i on i.id=c.instance_id where av.user_id=${userId} and av.media_id=a.id and av.state='available' and c.status='connected' and i.enabled and ${selected} and not coalesce(${excluded},false)))`);
  const entries=new Map<string,Entry>(),unresolved:string[]=[];
  const identities=await exportTargets(rows.map(row=>row.kind==='movie'
    ?{mediaId:String(row.id),kind:'movie' as const}:row.story
      ?{mediaId:String(row.season_id),kind:'season' as const}:{mediaId:String(row.show_id),kind:'show' as const}));
  for(const [index,row] of rows.entries()){
    const id=String(row.id),kind=row.kind as 'movie'|'episode';let payload:Record<string,unknown>;
    const ids = identities[index]?.ids;
    if(!ids || !Object.keys(ids).length){unresolved.push(String(row.title));continue;}
    if(kind==='movie') payload={movies:[{ids}]};
    else payload={shows:[{ids,seasons:[{number:row.story?1:row.season_number,episodes:[{number:row.episode_number}]}]}]};
    entries.set(id,{workId:id,title:String(row.title),payload,snapshot:{}});
  }
  return {entries,unresolved,blocked};
}
export async function previewProjection(userId:string,connectionId:string,input:unknown,provided?:ProjectionContext):Promise<ProjectionPreview>{
  const configuration=v.parse(projectionSchema,input),context=await verifiedContext(userId,connectionId,provided);
  if(configuration.scope==='fixed'&&configuration.sourceIds.length){const sources=await getDb().execute(sql`select c.id from provider_connections c join provider_instances i on i.id=c.instance_id where c.user_id=${userId} and i.provider='jellyfin' and c.id in (${sql.join(configuration.sourceIds.map(id=>sql`${id}::uuid`),sql`,`)})`);if(sources.length!==configuration.sourceIds.length)throw new Error('Choose your own linked media sources.');}
  const remote=await readProjectionRemote(context.adapter),desired=await desiredProjection(userId,configuration),previous=await getDb().select().from(ledger).where(eq(ledger.accountId,context.connection.syncAccountId!));
  const additions=[...desired.entries.values()].filter(e=>!remote.has(e.workId));
  const removals=[...remote.values()].filter(e=>!desired.entries.has(e.workId));
  const uncertain=previous.filter(old=>!old.suppressed&&old.attribution==='uncertain').map(old=>remote.get(old.workId)??desired.entries.get(old.workId)??{workId:old.workId,title:'Unconfirmed entry',payload:{},snapshot:{}});
  const conflicts=previous.filter(old=>!old.suppressed&&old.attribution==='coast-added'&&(!remote.has(old.workId)||!same(old.remote,remote.get(old.workId)!.snapshot)))
    .map(old=>remote.get(old.workId)??desired.entries.get(old.workId)??{workId:old.workId,title:'Removed entry',payload:{},snapshot:{}});
  const version=String(context.connection.settings.collectionProjectionVersion??context.connection.accountGeneration);
  const [saved]=await getDb().insert(previews).values({connectionId,accountId:context.connection.syncAccountId!,configurationVersion:version,configuration,snapshot:{additions,removals,uncertain,conflicts,remote:[...remote.values()],unresolved:desired.unresolved,blocked:desired.blocked}}).returning();
  const browserEntries=(entries:Entry[])=>entries.map(({workId,title})=>({workId,title}));
  return {id:saved.id,version,configuration,additions:browserEntries(additions),removals:browserEntries(removals),uncertain:browserEntries(uncertain),conflicts:browserEntries(conflicts),unresolved:desired.unresolved,blocked:desired.blocked};
}
export async function approveProjection(userId:string,connectionId:string,input:unknown,provided?:ProjectionContext){
  const data=v.parse(v.object({previewId:v.pipe(v.string(),v.uuid()),choice:v.picklist(['leave','remove-managed','replace-all','clear-all'])}),input),context=await verifiedContext(userId,connectionId,provided);
  const [preview]=await getDb().select().from(previews).where(and(eq(previews.id,data.previewId),eq(previews.connectionId,connectionId),eq(previews.accountId,context.connection.syncAccountId!)));
  const version=String(context.connection.settings.collectionProjectionVersion??context.connection.accountGeneration);
  if(!preview||preview.approved||preview.configurationVersion!==version||Date.now()-preview.createdAt.getTime()>3600000)throw new Error('This preview has expired. Preview again.');
  const configuration=v.parse(projectionSchema,preview.configuration),nextVersion=crypto.randomUUID();
  if(data.choice==='clear-all'&&configuration.enabled)throw new Error('Clear all is only available when disabling export.');
  if(preview.snapshot.blocked&&data.choice!=='leave')throw new Error('Complete source assessments are required before removing entries.');
  const remote=await readProjectionRemote(context.adapter);
  if(!same([...remote.values()],preview.snapshot.remote))throw new Error('The remote Collection changed. Preview again.');
  await getDb().transaction(async tx=>{
    const [current]=await tx.select().from(providerConnections).where(eq(providerConnections.id,connectionId)).for('update');
    if(!traktAllows(current.settings, 'export', 'collection'))throw new PermanentActionError('Enable Export for Collection to manage your Trakt Collection.');
    if(current.accountGeneration!==context.connection.accountGeneration||String(current.settings.collectionProjectionVersion??current.accountGeneration)!==version)throw new Error('The account or configuration changed. Preview again.');
    await tx.update(providerConnections).set({settings:{...current.settings,collectionProjection:configuration,collectionProjectionVersion:nextVersion}}).where(eq(providerConnections.id,connectionId));
    await tx.update(previews).set({approved:true}).where(eq(previews.id,preview.id));
    await enqueueInTransaction(tx,{userId,connectionId,kind:'trakt.collection-cleanup',payload:{previewId:preview.id,version:nextVersion,choice:data.choice},compactionKey:`collection-cleanup:${preview.id}`});
  });
  // Approved cleanup retains its own configuration even when export has been disabled.
  return {configuration,version:nextVersion};
}

const projectionBatchSize = 50;
type Movie = { ids: Record<string, unknown>; collected_at?: string };
type Episode = { number: number; collected_at?: string };
type Show = { ids: Record<string, unknown>; seasons: { number: number; episodes: Episode[] }[] };

/** Both directions address exact movie and episode leaves. Only additions receive a delivery stamp. */
function projectionPayload(batch: Entry[], collectedAt?: string) {
  const movies: Movie[] = [], shows = new Map<string, Show>();
  const stamp = collectedAt ? { collected_at: collectedAt } : {};
  for (const entry of batch) {
    const payload = entry.payload as {movies?: Movie[]; shows?: Show[]};
    for (const movie of payload.movies ?? []) movies.push({ ...movie, ...stamp });
    for (const incoming of payload.shows ?? []) {
      const key = JSON.stringify(canonical(incoming.ids));
      const show: Show = shows.get(key) ?? {ids: incoming.ids, seasons: []};
      for (const group of incoming.seasons) {
        let season = show.seasons.find(row => row.number === group.number);
        if (!season) {
          season = {number: group.number, episodes: []};
          show.seasons.push(season);
        }
        for (const episode of group.episodes) season.episodes.push({ ...episode, ...stamp });
      }
      shows.set(key, show);
    }
  }
  return { movies, shows: [...shows.values()] };
}
export async function executeProjection(userId:string,connectionId:string,cleanup?:Record<string,unknown>,provided?:ProjectionContext){
  const context=await verifiedContext(userId,connectionId,provided),accountId=context.connection.syncAccountId!;
  let remote=await readProjectionRemote(context.adapter);
  const config=projectionConfig(context.connection.settings),desired=await desiredProjection(userId,config),previous=await getDb().select().from(ledger).where(eq(ledger.accountId,accountId));
  const old=new Map(previous.map(e=>[e.workId,e]));

  // Remote scans can span many pages. Recheck the account, export grant and
  // projection version at each transaction boundary without holding a lock over HTTP.
  const guarded = <T>(work: (tx: WatchTransaction) => Promise<T>) => getDb().transaction(async tx => {
    const [current] = await tx.select({settings: providerConnections.settings}).from(providerConnections).where(and(
      eq(providerConnections.id, connectionId), eq(providerConnections.userId, userId),
      eq(providerConnections.status, 'connected'), eq(providerConnections.syncAccountId, accountId),
      eq(providerConnections.accountGeneration, context.connection.accountGeneration)
    )).for('share');
    if (!current || !traktAllows(current.settings, 'export', 'collection') ||
      current.settings.collectionProjectionVersion !== context.connection.settings.collectionProjectionVersion ||
      !same(projectionConfig(current.settings), config))
      throw new PermanentActionError('The connected account or Collection settings changed.');
    await assertJobLease(tx, true);
    return work(tx);
  });
  let approved:typeof previews.$inferSelect|undefined;
  if(cleanup){
    [approved]=await getDb().select().from(previews).where(and(eq(previews.id,String(cleanup.previewId)),eq(previews.connectionId,connectionId),eq(previews.accountId,accountId),eq(previews.approved,true)));
    if(!approved||context.connection.settings.collectionProjectionVersion!==cleanup.version)throw new PermanentActionError('The approved cleanup configuration changed.');
  }
  const removals=approved?(approved.snapshot.removals as Entry[]):[];
  const eligible:Entry[]=[];
  for(const entry of removals){
    const current=remote.get(entry.workId);if(!current)continue;
    const evidence=old.get(entry.workId),choice=cleanup?.choice;
    const permitted=choice==='replace-all'||choice==='clear-all'||choice==='remove-managed'&&evidence?.attribution==='coast-added'&&!evidence.conflict&&!evidence.suppressed&&same(evidence.remote,current.snapshot);
    if(!permitted)continue;
    if(desired.blocked||!same(current.snapshot,entry.snapshot)||config.enabled&&desired.entries.has(entry.workId))throw new PermanentActionError('Collection/source state changed. Preview removals again.');
    eligible.push(entry);
  }

  for (let offset = 0; offset < eligible.length; offset += projectionBatchSize) {
    const batch = eligible.slice(offset, offset + projectionBatchSize);
    if (batch.some(entry => !same(remote.get(entry.workId)?.snapshot, entry.snapshot)))
      throw new PermanentActionError('Collection/source state changed. Preview removals again.');
    await guarded(async () => {});
    await context.adapter.write('collection', projectionPayload(batch), true);
    remote = await readProjectionRemote(context.adapter);
    if (batch.some(entry => remote.has(entry.workId))) throw new Error('Trakt did not confirm Collection removal.');
    await guarded(tx => tx.update(ledger).set({desired:false}).where(and(eq(ledger.accountId,accountId),inArray(ledger.workId,batch.map(entry=>entry.workId)))));
  }
  if (!config.enabled) return;
  const candidates: Entry[] = [], existing: (typeof ledger.$inferInsert)[] = [], conflicts: string[] = [];
  let uncertain = false;
  for (const entry of desired.entries.values()) {
    const current = remote.get(entry.workId), evidence = old.get(entry.workId);
    if (evidence?.suppressed) continue;
    if (evidence?.attribution === 'uncertain') {
      uncertain = true;
      continue;
    }
    if (evidence?.attribution === 'coast-added' && (!current || !same(evidence.remote,current.snapshot))) {
      conflicts.push(entry.workId);
      continue;
    }
    if (!current) candidates.push(entry);
    else if (!evidence) existing.push({accountId, workId: entry.workId, attribution: 'pre-existing', remote: current.snapshot});
  }
  if (uncertain) await notify({userId,kind:'sync',title:'Trakt Collection needs review',body:'Delivery attribution is uncertain. Review this entry in Collection export settings before managing it.',sourceKey:`projection-uncertain:${accountId}`});
  if (conflicts.length) {
    for (let offset = 0; offset < conflicts.length; offset += 500) {
      await guarded(tx => tx.update(ledger).set({conflict:true}).where(and(eq(ledger.accountId,accountId),
        inArray(ledger.workId, conflicts.slice(offset,offset+500)),eq(ledger.attribution,'coast-added'),
        eq(ledger.suppressed,false),eq(ledger.conflict,false))));
    }
    await notify({userId,kind:'sync',title:'Trakt Collection changed remotely',body:'Review the changed entries in Collection export settings to choose the remote or Coast selection.',sourceKey:`projection-conflict:${accountId}`});
  }
  for (let offset = 0; offset < existing.length; offset += 500)
    await guarded(tx => tx.insert(ledger).values(existing.slice(offset,offset+500)).onConflictDoNothing());

  for (let offset = 0; offset < candidates.length; offset += projectionBatchSize) {
    // A previous confirmation may have observed an independent remote addition.
    const batch = candidates.slice(offset, offset + projectionBatchSize).filter(entry => !remote.has(entry.workId));
    if (!batch.length) continue;
    const collectedAt = new Date().toISOString();
    await guarded(async tx => {
      // A failed request or lost response leaves each leaf individually uncertain.
      const claimed = await tx.insert(ledger).values(batch.map(({workId}) => ({
        accountId, workId, attribution: 'uncertain' as const, remote: {collectedAt}, desired: true,
      }))).onConflictDoUpdate({
        target: [ledger.accountId, ledger.workId],
        set: {attribution:'uncertain', remote:{collectedAt}, desired:true, updatedAt:new Date()},
        setWhere: and(eq(ledger.attribution,'pre-existing'),eq(ledger.suppressed,false),eq(ledger.conflict,false)),
      }).returning({id: ledger.workId});
      if (claimed.length !== batch.length) throw new Error('Collection delivery evidence changed. Retry the projection.');
    });
    let rejected: ProviderActionError | undefined;
    try {
      await context.adapter.write('collection', projectionPayload(batch, collectedAt));
    } catch (cause) {
      if (!(cause instanceof ProviderActionError && cause.code === 'identity')) throw cause;
      // A partial rejection can still contain successful additions.
      rejected = cause;
    }
    remote = await readProjectionRemote(context.adapter);
    const confirmed = batch.flatMap(({workId}) => {
      const snapshot = remote.get(workId)?.snapshot;
      if (!snapshot) return [];
      const exact = Date.parse(String(snapshot.collectedAt)) === Date.parse(collectedAt);
      return [{workId, snapshot, attribution: exact ? 'coast-added' : 'uncertain'}];
    });
    if (confirmed.length) await guarded(async tx => {
      const saved = await tx.execute(sql`update collection_projection_entries e
        set attribution=c.attribution, remote=c.snapshot, updated_at=now()
        from jsonb_to_recordset(${JSON.stringify(confirmed)}::jsonb)
          as c("workId" uuid,snapshot jsonb,attribution text)
        where e.account_id=${accountId} and e.work_id=c."workId" and e.attribution='uncertain'
          and e.remote->>'collectedAt'=${collectedAt} and not e.suppressed and not e.conflict
        returning e.work_id`);
      if (saved.length !== confirmed.length) throw new Error('Collection delivery evidence changed. Review the affected entries.');
    });
    if (rejected) throw rejected;
    if (confirmed.length !== batch.length) throw new Error('Trakt did not confirm Collection delivery.');
  }
  if(!approved && [...remote.values()].some(e=>old.get(e.workId)?.attribution==='coast-added'&&!desired.entries.has(e.workId))&&!desired.blocked)await notify({userId,kind:'sync',title:'Trakt Collection cleanup available',body:'Preview obsolete Coast-added entries in Settings before removing them.',sourceKey:`projection-review:${accountId}`});
}
export async function isGeneratedProjection(connectionId:string,workId:string){
  const [entry]=await getDb().select({attribution:ledger.attribution}).from(ledger).innerJoin(providerConnections,eq(providerConnections.syncAccountId,ledger.accountId)).where(and(eq(providerConnections.id,connectionId),eq(ledger.workId,workId)));
  return entry&&entry.attribution!=='pre-existing';
}

/** Review is queued with the same account generation as every other provider action. */
export async function reviewProjection(userId:string,connectionId:string,input:unknown,provided?:ProjectionContext){
  const data=v.parse(v.object({previewId:v.pipe(v.string(),v.uuid()),workId:v.pipe(v.string(),v.uuid()),choice:v.picklist(['remote','coast'])}),input);
  const context=await verifiedContext(userId,connectionId,provided);
  const [preview]=await getDb().select().from(previews).where(and(eq(previews.id,data.previewId),eq(previews.connectionId,connectionId),eq(previews.accountId,context.connection.syncAccountId!)));
  const version=String(context.connection.settings.collectionProjectionVersion??context.connection.accountGeneration);
  if(!preview||preview.configurationVersion!==version||Date.now()-preview.createdAt.getTime()>3600000)throw new Error('Preview again before reviewing this entry.');
  const candidates=[...(preview.snapshot.conflicts as Entry[]),...(preview.snapshot.uncertain as Entry[])];
  if(!candidates.some(e=>e.workId===data.workId))throw new Error('This entry does not need review.');
  const snapshot=(preview.snapshot.remote as Entry[]).find(e=>e.workId===data.workId)?.snapshot??null;
  await getDb().transaction(async tx=>{
    const [current]=await tx.select().from(providerConnections).where(eq(providerConnections.id,connectionId)).for('update');
    if(!traktAllows(current.settings, 'export', 'collection'))throw new PermanentActionError('Enable Export for Collection to manage your Trakt Collection.');
    if(current.accountGeneration!==context.connection.accountGeneration||String(current.settings.collectionProjectionVersion??current.accountGeneration)!==version)throw new Error('The account or configuration changed. Preview again.');
    await enqueueInTransaction(tx,{userId,connectionId,kind:'trakt.collection-review',payload:{workId:data.workId,choice:data.choice,snapshot,version},compactionKey:`collection-review:${data.workId}`});
  });
  return {queued:true};
}
export async function executeProjectionReview(userId:string,connectionId:string,input:Record<string,unknown>,provided?:ProjectionContext){
  const data=v.parse(v.object({workId:v.pipe(v.string(),v.uuid()),choice:v.picklist(['remote','coast']),snapshot:v.nullable(v.record(v.string(),v.unknown())),version:v.string()}),input);
  const context=await verifiedContext(userId,connectionId,provided),accountId=context.connection.syncAccountId!;
  if(String(context.connection.settings.collectionProjectionVersion??context.connection.accountGeneration)!==data.version)throw new PermanentActionError('Collection settings changed. Review again.');
  const current=(await readProjectionRemote(context.adapter)).get(data.workId);
  if(!same(current?.snapshot??null,data.snapshot))throw new PermanentActionError('The remote entry changed. Review again.');
  if(data.choice==='remote')await getDb().update(ledger).set({suppressed:true,conflict:false,updatedAt:new Date()}).where(and(eq(ledger.accountId,accountId),eq(ledger.workId,data.workId)));
  else if(current)await getDb().update(ledger).set({attribution:'coast-added',remote:current.snapshot,suppressed:false,conflict:false,updatedAt:new Date()}).where(and(eq(ledger.accountId,accountId),eq(ledger.workId,data.workId)));
  else await getDb().delete(ledger).where(and(eq(ledger.accountId,accountId),eq(ledger.workId,data.workId)));
  await executeProjection(userId,connectionId,undefined,provided);
}

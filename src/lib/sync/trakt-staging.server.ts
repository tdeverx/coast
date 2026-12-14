import { and, asc, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm';
import { getDb, type Database } from '#lib/server/db/index.js';
import { traktImportStages as stages, traktImportRecords as records, syncValues, syncListValues, providerConnections,
  lists, syncCheckpoints, trackingEvents } from '#lib/server/db/schema.js';
import { JobYield, jobCheckpoint, jobCheckpointLimit, jobExecution } from '#lib/server/queue/execution.js';
import { PermanentActionError } from '#lib/server/queue/index.js';
import { stagedHistoryLimit, type TraktAdapter, type TraktRecord, type TraktActivityCategory } from '#lib/providers/trakt/adapter.server.js';
import { mapConcurrent } from '#lib/server/utils/async.js';
import { localCatalogueWorkers } from '#lib/server/utils/catalogue-workers.server.js';
import { traktWatchHash } from './watch-links.server';
import { catalogueSlices, compactTraktHistory, historyGroupKey, traktItemKey } from './trakt-history';
import { lockSyncUser, planSyncBatch, reconcileProviderValue, type ValueCategory } from './values.server';
import { reconcileProviderList } from './list-values.server';
import { applyFreshGroups, maxItems, maxObservations, type FreshCategory, type Observation } from './trakt-batch.server';
import type { TraktImportMatcher } from './trakt-import-match.server';
import { isAnthologyRoot } from '#lib/catalogue/anthology.server.js';
import { traktAllows, type TraktShowTrackingFeature } from '#lib/providers/trakt/access.js';
import { confirmListMembers, confirmSources, forgetReads, fullSourceScan, sourceScan, readReceipts, reusablePrefix, scheduledActivity } from './trakt-read.server';
import { removeWatchEntries } from './history-removal.server';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type Decision = 'agree'|'local'|'remote'|'conflict';
type Match = { item: Awaited<ReturnType<TraktImportMatcher>> };
export type StageCommit = {
  matched?: Match;
  stageId: string;
  ordinal: number;
  generation: string;
  commit: (tx: Tx, mediaId: string, decision: Decision, unmatched?: number) => Promise<void>;
  skipUnmatched: () => Promise<void>;
};
type Category = 'history'|'progress'|'ratings'|'watchlist'|'collection'|'lists'|TraktShowTrackingFeature;
const fullHistoryActivityPrefix = `history-through-empty-page:${stagedHistoryLimit}:`;
const changedHistoryActivityPrefix = `${fullHistoryActivityPrefix}recheck:`;

/** Stage and account effects share the worker lease and account generation. A
 * replaced worker rolls back its reconciliation instead of advancing a cursor. */
function stageLease(userId: string, connectionId: string) {
  const execution=jobExecution.getStore();
  if(!execution)throw new Error('A durable Trakt stage requires a queue execution.');
  return sql`
    select c.account_generation, c.settings, c.instance_id, c.sync_account_id
    from provider_connections c join outbox_actions a on a.connection_id=c.id
    join provider_instances i on i.id=c.instance_id join users u on u.id=c.user_id
    where a.id=${execution.id} and a.user_id=${userId} and c.user_id=${userId} and c.id=${connectionId}
      and a.state='running' and a.attempts=${execution.attempts}
      and a.account_generation=c.account_generation and c.status='connected' and i.enabled and not u.disabled
    for update of c,a
  `;
}

async function assertLease(tx: Tx, userId: string, connectionId: string) {
  const [row]=await tx.execute<{account_generation:string}>(stageLease(userId, connectionId));
  if(!row)throw new PermanentActionError('The Trakt account or import execution changed. Run the job for the current account.');
  return row.account_generation;
}

// Acknowledge, apply and remove under the same policy, user, connection
// and worker locks. Read permissions from the locked connection once.
async function lockImport(tx: Tx, userId: string, connectionId: string, personal = true, eligible: SQL = sql`true`) {
  if (personal) await lockSyncUser(tx,userId);
  const job = jobExecution.getStore()!;
  const allowed = job.userId && job.kind
    ? sql`coast_job_allowed(${job.userId}::uuid,${job.kind},${job.payload ?? {}}::jsonb)`
    : sql`true`;
  const [owner] = await tx.execute<{
    generation: string; settings: typeof providerConnections.$inferSelect.settings;
    instanceId: string; accountId: string | null; allowed: boolean; eligible: boolean;
  }>(sql`select account_generation as generation, settings, instance_id as "instanceId",
      sync_account_id as "accountId", ${allowed} as allowed, (${eligible}) as eligible
    from (${stageLease(userId,connectionId)}) lease`);
  if (!owner?.allowed) throw new JobYield();
  const {generation,settings,instanceId,accountId} = owner;
  return {generation,settings,instanceId,accountId,eligible:owner.eligible};
}

// The stored remote and agreed values are already an exact per-item fingerprint.
// Check live state too, so even unchanged Trakt data cannot mask a local edit.
async function acknowledgeConfirmedRecords(userId: string, connectionId: string, stage: typeof stages.$inferSelect,
  batch: readonly (typeof records.$inferSelect)[]) {
  const category = stage.category;
  if (category !== 'history' && category !== 'collection' && category !== 'ratings' && category !== 'watchlist' && category !== 'trackingStatus' && category !== 'rewatch') return new Set<number>();
  const history = category === 'history';
  const ratings = category === 'ratings';
  const rewatch = category === 'rewatch';
  const input = batch.flatMap(({ ordinal, record }) => {
    const kind = record.movie ? 'movie' : record.episode ? 'episode' : 'show';
    const leaf = record.movie ?? record.episode ?? record.show;
    if ((kind === 'show' && (history || category === 'collection')) ||
        ((category === 'trackingStatus' || rewatch) && kind !== 'show')) return [];
    if (rewatch && (!record.reset_at || !Number.isFinite(Date.parse(record.reset_at)))) return [];
    // An established Trakt-only play is reusable only while neither side
    // claims a TMDB identity and the parent and episode slot still agree.
    const fallback = history && kind === 'episode' && leaf?.ids.tmdb == null && record.show?.ids.tmdb == null &&
      Number.isSafeInteger(record.show?.ids.trakt) && record.show!.ids.trakt > 0;
    if (ratings && (!Number.isInteger(record.rating) || record.rating! < 1 || record.rating! > 10)) return [];
    if (!leaf || record.season || (record.movie ? record.episode || record.show : !record.show) ||
      !Number.isSafeInteger(leaf.ids.trakt) || leaf.ids.trakt <= 0 ||
      (!fallback && (!Number.isSafeInteger(leaf.ids.tmdb) || leaf.ids.tmdb! <= 0)) ||
      (!fallback && kind === 'episode' && (!Number.isSafeInteger(record.show?.ids.tmdb) || record.show!.ids.tmdb! <= 0)) ||
      (history && (!Number.isSafeInteger(record.id) || record.id! <= 0 ||
        !record.watched_at || !Number.isFinite(Date.parse(record.watched_at))))) return [];
    return [{ ordinal, kind, reset_at: rewatch ? record.reset_at : undefined, rating: ratings ? record.rating : undefined, reference: history ? String(record.id) : null, trakt_id: String(leaf.ids.trakt), tmdb_id: fallback ? null : String(leaf.ids.tmdb),
      parent_id: kind === 'episode' ? String(record.show!.ids.tmdb) : null, watched_at: record.watched_at,
      source_event_id: history ? `${connectionId}:history:${record.id}:${record.watched_at}` : null }];
  });
  if (!input.length) return new Set<number>();
  // A cold page with no existing decisions has nothing to acknowledge.
  // A miss only routes to the fenced write path, which rechecks live state.
  if (jobExecution.getStore()?.purpose==='bootstrap' && (history || category==='collection')) {
    const [prior] = await getDb().execute(sql`
      select 1 from external_ids x join sync_values v on v.media_id=x.media_id
        and v.connection_id=${connectionId} and v.category=${category}
      where x.provider='trakt' and (x.media_kind,x.external_id) in
        (values ${sql.join(input.map(i=>sql`(${i.kind},${i.trakt_id})`),sql`,`)}) limit 1`);
    if (!prior) return new Set<number>();
  }
  // Multiple values for one title must reconcile in the provider's order.
  if ((ratings || rewatch) && (new Set(input.map(row => row.kind + row.trakt_id)).size !== input.length ||
      new Set(input.map(row => row.kind + row.tmdb_id)).size !== input.length)) return new Set<number>();
  const flag = history ? sql`state.watched` : category === 'collection' ? sql`state.collected` :
    category === 'trackingStatus' ? sql`(state.paused or state.dropped)` : sql`state.watchlist`;
  return getDb().transaction(async tx => {
    const connection = await lockImport(tx,userId,connectionId);
    if (connection.generation !== stage.accountGeneration)
      throw new PermanentActionError('The Trakt account changed before import acknowledgement.');
    if (!traktAllows(connection.settings,'import',category)) throw new Error('This Trakt sync category is disabled.');
    if (!connection.accountId) return new Set<number>();
    const acknowledged = await tx.execute<{ordinal:number}>(sql`
      with input as (
        select * from jsonb_to_recordset(${JSON.stringify(input)}::text::jsonb)
          as item(ordinal integer,kind text,rating integer,reset_at text,reference text,trakt_id text,tmdb_id text,parent_id text,watched_at text,source_event_id text)
      ), confirmed as (
        select r.stage_id,r.ordinal,m.id as media_id from input i
        join trakt_import_records r on r.stage_id=${stage.id} and r.ordinal=i.ordinal and not r.applied
          and r.record->i.kind->'ids'->>'trakt'=i.trakt_id and (r.record->i.kind->'ids'->>'tmdb') is not distinct from i.tmdb_id
        join sync_accounts account on account.id=${connection.accountId}::uuid and account.user_id=${userId} and account.provider='trakt'
        join external_ids native on native.provider='trakt' and native.media_kind=i.kind and native.external_id=i.trakt_id
        join media m on m.id=native.media_id and m.kind=i.kind and not m.catalogue_excluded
        join works work on work.id=m.id and coast_category_enabled(${userId}::uuid,work.category)
        ${history ? sql`join watch_provider_links link on link.account_id=account.id and link.media_id=m.id
          and link.reference=i.reference and link.reference ~ '^[0-9]+$'
          and r.record->>'id'=i.reference and r.record->>'watched_at'=i.watched_at
        join tracking_events watch on watch.id=link.watch_id and watch.user_id=${userId} and watch.media_id=m.id
          and watch.action='watch' and watch.applied and watch.merged_into is null` : sql``}
        ${ratings ? sql`join ratings rating on rating.user_id=${userId} and rating.media_id=m.id
          and rating.value=i.rating / 2.0 and r.record->'rating'=to_jsonb(i.rating)`
          : rewatch ? sql`join rewatches rw on rw.user_id=${userId} and rw.media_id=m.id
            and rw.started_at=i.reset_at::timestamptz and r.record->>'reset_at'=i.reset_at`
          : sql`join tracking_state state on state.user_id=${userId} and state.media_id=m.id
            and ${flag}`}
        join sync_values value on value.connection_id=${connectionId} and value.account_id=account.id and value.media_id=m.id
          and value.category=${category} and value.remote=${ratings ? sql`jsonb_build_object('value',i.rating / 2.0)` : rewatch ? sql`jsonb_build_object('value',i.reset_at)` : sql`'{"value":true}'::jsonb`}
          and value.agreed=value.remote and not value.conflict
        where ${history ? sql`not exists(select 1 from removed_tracking_sources removed where removed.user_id=${userId}
          and removed.source='trakt' and removed.source_event_id=i.source_event_id)`
          : category === 'collection' ? sql`not exists(select 1 from collection_projection_entries p where p.account_id=account.id
            and p.work_id=m.id and p.attribution<>'pre-existing')` : sql`true`}
          and not exists(select 1 from trakt_catalogue_issues issue where issue.instance_id=${connection.instanceId}
            and issue.kind=i.kind and issue.external_id=i.trakt_id)
          and not exists(select 1 from sync_values pending join provider_connections owner on owner.id=pending.connection_id
            where owner.user_id=${userId} and pending.media_id=m.id and pending.category=${category} and pending.conflict)
          and not exists(select 1 from external_ids ambiguous where ambiguous.media_id=m.id and ambiguous.provider='tmdb'
            and ambiguous.media_kind=i.kind and ambiguous.external_id<>i.tmdb_id)
          and (case when i.tmdb_id is null then exists (
            select 1 from episodes e join media parent on parent.id=e.show_id and not parent.catalogue_excluded
            join media season on season.id=e.season_id and not season.catalogue_excluded
            join external_ids x on x.media_id=parent.id and x.provider='trakt' and x.media_kind='show'
            where i.kind='episode' and e.media_id=m.id and x.external_id=r.record->'show'->'ids'->>'trakt'
              and r.record->'show'->'ids'->>'tmdb' is null
              and e.season_number::text=r.record->'episode'->>'season' and e.episode_number::text=r.record->'episode'->>'number'
              and not exists(select 1 from external_ids t where t.media_id in (m.id,season.id,parent.id)
                and t.provider in ('tmdb','tmdb:anthology','trakt:anthology'))
              and exists(select 1 from metadata_snapshots s where s.media_id=parent.id and s.provider='trakt')
          ) else exists(select 1 from external_ids canonical where canonical.media_id=m.id and canonical.provider='tmdb'
            and canonical.media_kind=i.kind and canonical.external_id=i.tmdb_id)
          and (i.kind='movie' or (i.kind='show' and not ${isAnthologyRoot(sql`m.id`)}
            and not exists(select 1 from external_ids story where story.media_kind='season' and
              ((story.provider='tmdb:anthology' and story.external_id=i.tmdb_id)
              or (story.provider='trakt:anthology' and story.external_id=i.trakt_id)))) or exists(
            select 1 from episodes episode join media parent on parent.id=episode.show_id and not parent.catalogue_excluded
            where episode.media_id=m.id and r.record->'show'->'ids'->>'tmdb'=i.parent_id and (
              (exists(select 1 from external_ids source where source.media_id=episode.show_id and source.provider='tmdb'
                and source.media_kind='show' and source.external_id=i.parent_id)
              and not exists(select 1 from external_ids other where other.media_id=episode.show_id and other.provider='tmdb'
                and other.media_kind='show' and other.external_id<>i.parent_id)
              and not exists(select 1 from seasons story join external_ids source on source.media_id=story.media_id
                and source.provider='tmdb:anthology' where story.show_id=episode.show_id))
              or exists(select 1 from seasons story join media season on season.id=story.media_id and not season.catalogue_excluded
                join external_ids source on source.media_id=story.media_id and source.provider='tmdb:anthology'
                  and source.media_kind='season' and source.external_id=i.parent_id
                where story.media_id=episode.season_id and story.show_id=episode.show_id)
            ))) end)
      ) update trakt_import_records r set applied=true,observed_media_id=confirmed.media_id from confirmed
        where r.stage_id=confirmed.stage_id and r.ordinal=confirmed.ordinal returning r.ordinal`);
    return new Set(acknowledged.map(row => row.ordinal));
  });
}

type StagedRow = typeof records.$inferSelect;
type MatchedRow = StagedRow & Match;

type Stage = typeof stages.$inferSelect;
type BatchFeed = FreshCategory | 'lists';
type Feed = { stage: Stage; category: BatchFeed };

type DeltaCategory = 'ratings' | 'collection' | 'watchlist' | 'trackingStatus';

// Complete every feed the same way. Keep private rows until their source
// receipts have been recorded. A child list keeps its order for its parent.
async function finishStage(tx: Tx, options: Pick<StageOptions,'userId'|'connectionId'|'category'|'stageKey'|'retainRecords'>,
  stage: Stage, imported = stage.imported, verified = true, fullHistory = false) {
  // PostgreSQL evaluates the data-modifying CTEs against one snapshot,
  // so receipts see the applied observations even as cleanup consumes them.
  const cleanup: Parameters<Tx['with']> = verified && !options.stageKey ? readReceipts(tx,options,stage) : [];
  if (verified && options.category === 'history' && stage.observationStartedAt) {
    // The staged record is the original native identity. A later catalogue
    // correction must never make the same play point to a different title.
    const checkedAt = stage.observationStartedAt.toISOString();
    const renewBefore = new Date(stage.observationStartedAt.getTime() - 12 * 3600_000).toISOString();
    cleanup.push(tx.$with('play_proofs',{}).as(sql`
      with observed as (
        select l.account_id,l.reference,l.watch_id,
          case when r.copies=1 and r.applied and r.observed_media_id=e.media_id
            and e.source_event_id=c.id::text||':history:'||l.reference||':'||(r.record->>'watched_at')
            and (r.record ? 'movie')<>(r.record ? 'episode') and r.record ? m.kind
            and jsonb_typeof(r.record->m.kind->'ids'->'trakt')='number'
          then jsonb_build_object('eventHash',${traktWatchHash(sql`(r.record->>'watched_at')::timestamptz`)},
            'kind',m.kind,'checkedAt',${checkedAt}::text,
            'ids',(r.record->m.kind->'ids')-'slug') end as proof
        from (select *,count(*) over(partition by record->>'id') as copies
          from trakt_import_records where stage_id=${stage.id}) r
        join provider_connections c on c.id=${options.connectionId} and c.user_id=${options.userId}
          and c.account_generation=${stage.accountGeneration} and c.status='connected'
        join watch_provider_links l on l.account_id=c.sync_account_id and l.reference=r.record->>'id'
          and l.reference ~ '^[0-9]+$'
        join tracking_events e on e.id=l.watch_id and e.user_id=c.user_id and e.media_id=l.media_id
          and e.source='trakt' and e.action='watch' and e.applied and e.merged_into is null and e.occurred_at_known
        join media m on m.id=e.media_id and m.kind in ('movie','episode')
      )
      update watch_provider_links l set trakt_observation=o.proof from observed o
      where l.account_id=o.account_id and l.watch_id=o.watch_id and l.reference=o.reference
        and ((l.trakt_observation-'checkedAt') is distinct from (o.proof-'checkedAt')
          or l.trakt_observation->>'checkedAt' < ${renewBefore})`));
  }
  if (verified && !stage.review && fullHistory) {
    const values = {connectionId:options.connectionId,kind:'trakt-linked-history',
      scanId:stage.accountGeneration,cursor:stage.activity,completedAt:new Date()};
    cleanup.push(tx.$with('linked').as(tx.insert(syncCheckpoints).values(values).onConflictDoUpdate({
      target:[syncCheckpoints.connectionId,syncCheckpoints.kind],
      set:{scanId:values.scanId,cursor:values.cursor,completedAt:values.completedAt},
    })));
  }
  if (!options.retainRecords) cleanup.push(tx.$with('cleared',{}).as(sql`
    delete from trakt_import_records where stage_id=${stage.id}`));
  if (options.category === 'lists') cleanup.push(tx.$with('members',{}).as(sql`
    delete from trakt_import_stages where action_id=${stage.actionId} and category like 'list:%'`));
  const [done] = await tx.with(...cleanup).update(stages)
    .set({phase:'done',imported,updatedAt:new Date()})
    .where(and(eq(stages.id,stage.id),eq(stages.phase,stage.phase))).returning();
  if (!done) throw new JobYield();
  return done;
}

/** Apply bounded positive changes first. Missing values are eligible only
 * after the final observation. A rejected batch stays on the ordinary path. */
type Delta = { stage: Stage; category: DeltaCategory; changes: MatchedRow[] };

function isDeltaCategory(category: Category): category is DeltaCategory {
  return category === 'ratings' || category === 'collection' || category === 'watchlist' || category === 'trackingStatus';
}

// All accepted feeds share the lock order and policy snapshot. A feed that
// needs ordinary reconciliation keeps its unapplied records and cursor.
async function applyDeltas(userId: string, connectionId: string, deltas: Delta[], finalWindow: boolean) {
  // Unmatched observations cannot prove absence. Leave that whole feed
  // staged for the ordinary path without taking the same locks twice.
  const complete = deltas.filter(delta => delta.changes.every(row => row.item));
  if (!complete.length) return [];
  const status = complete.some(delta => delta.category === 'trackingStatus');
  return getDb().transaction(async tx => {
    const {generation, settings, eligible} = await lockImport(tx,userId,connectionId,true,
        sql`coast_category_enabled(${userId}::uuid,'screen')
          and not exists(select 1 from api_webhooks where user_id=${userId} and enabled)
          and not exists(select 1 from provider_connections c join provider_instances i on i.id=c.instance_id
            where c.user_id=${userId} and c.id<>${connectionId} and c.status='connected' and i.provider='trakt' and i.enabled)
          ${status ? sql`and not exists(select 1 from up_next where user_id=${userId})` : sql``}`);
    if (!eligible) return [];
    const updated: Stage[] = [];
    for (const delta of complete) {
      if (generation !== delta.stage.accountGeneration || !traktAllows(settings,'import',delta.category)) continue;
      const stage = await writeDelta(tx,userId,connectionId,delta,finalWindow);
      if (stage) updated.push(stage);
    }
    return updated;
  });
}

async function writeDelta(tx: Tx, userId: string, connectionId: string,
  { stage, category, changes }: Delta, finalWindow: boolean) {
  const scan = sourceScan(stage.activity)!;
  const rating = category === 'ratings';
  const status = category === 'trackingStatus';
  const action = category === 'collection' ? 'collect' : status ? 'drop' : category;
  const flag = category === 'collection' ? sql`collected` : status ? sql`dropped` : sql`watchlist`;
  const incoming: {id:string; ordinal:number; value:number|boolean; at?:string}[] = [];
  for (const {item,record,ordinal} of changes) {
    if (!item || (scan.movies && item.kind !== 'movie') || (scan.episodes && item.kind !== 'episode') ||
        (category === 'collection' && item.kind !== 'movie' && item.kind !== 'episode') ||
        (status && item.kind !== 'show') || (rating && (!Number.isInteger(record.rating) || record.rating! < 1 || record.rating! > 10))) return;
    const at = category === 'collection' ? record.collected_at : category === 'watchlist' ? record.listed_at : undefined;
    if (at && !Number.isFinite(Date.parse(at))) return;
    incoming.push({id:item.id, ordinal, value:rating ? record.rating! / 2 : true, at});
  }
  if (new Set(incoming.map(row => row.id)).size !== incoming.length) return;

  const scope = scan.movies ? sql`m.kind='movie'` : scan.episodes ? sql`m.kind='episode'`
    : sql`not ${isAnthologyRoot(sql`m.id`)}`;
  const edits = await tx.execute<{id:string; value:number|boolean|null; local:number|boolean|null; pending:boolean;
    remote:{value:number|boolean|null}|null; agreed:{value:number|boolean|null}|null; at:string|null}>(sql`
    with added as (select * from jsonb_to_recordset(${JSON.stringify(incoming)}::text::jsonb) a(id uuid,value jsonb,at text)),
    delta as (
      select id,value,at from added
      union all
      select v.media_id,${rating ? sql`null::jsonb` : sql`'false'::jsonb`},null::text from sync_values v
      join media m on m.id=v.media_id and ${scope}
      where ${finalWindow} and v.connection_id=${connectionId} and v.category=${category}
        and v.remote->'value' is distinct from ${rating ? sql`'null'::jsonb` : sql`'false'::jsonb`}
        and v.media_id not in (select id from added)
        and v.media_id not in (select observed_media_id from trakt_import_records where stage_id=${stage.id} and observed_media_id is not null)
    )
    select d.id,d.value,d.at,${rating ? sql`r.value` : sql`coalesce(r.${flag},false)`} as local,v.remote,v.agreed,
      (m.catalogue_excluded or exists(select 1 from sync_values b join provider_connections c on c.id=b.connection_id
        where c.user_id=${userId} and b.media_id=d.id and b.category=${category} and b.conflict)
      or exists(select 1 from outbox_actions a where a.user_id=${userId} and a.payload->>'mediaId'=d.id::text
        and a.state in ('pending','running','failed') and a.payload->>'category'=${category})
      or (v.id is null and exists(select 1 from tracking_events e where e.user_id=${userId}
        and e.media_id=d.id and ${status ? sql`e.action in ('pause','resume','drop','restore')` : sql`e.action=${action}`}))
      ${status ? sql`or coalesce(r.paused,false) or m.kind<>'show'` : sql``}
      ${category === 'collection' ? sql`or exists(select 1 from collection_projection_entries p join provider_connections c
        on c.sync_account_id=p.account_id where c.id=${connectionId} and p.work_id=d.id and p.attribution<>'pre-existing')` : sql``}
      or exists(select 1 from trakt_import_records t where t.stage_id=${stage.id} and t.observed_media_id=d.id)) as pending
    from delta d join media m on m.id=d.id
      left join ${rating ? sql`ratings` : sql`tracking_state`} r on r.user_id=${userId} and r.media_id=d.id
      left join sync_values v on v.connection_id=${connectionId} and v.category=${category} and v.media_id=d.id
    order by d.value is null or d.value='false'::jsonb, d.id
    limit ${maxItems + 1}`);
  // All positive values sort before removals. A successful removal writes
  // its empty remote value, so it drops out of the next bounded scan.
  if (edits.filter(row => row.value !== null && row.value !== false).length !== incoming.length) return;
  const { writes: ready, reconcile } = planSyncBatch(edits.slice(0,maxItems), edit => ({
    local: {value:edit.local}, remote: {value:edit.value}, blocked: edit.pending,
    previous: edit.remote ? {remote:edit.remote, agreed:edit.agreed, conflict:false} : undefined,
  }));
  // Keep absence cleanup behind unresolved edits. Commit the safe positives
  // once, leaving only the exceptional records for ordinary reconciliation.
  const deferred = new Set(reconcile.map(edit => edit.id));
  const receipts = incoming.filter(row => !deferred.has(row.id));
  if (deferred.size && !receipts.length) return;
  const more = !finalWindow || edits.length > maxItems || deferred.size > 0;
  const writes = ready.filter(row => !deferred.size || (row.value !== null && row.value !== false))
    .map(({id,value,at}) => ({id,value,at}));
  if (writes.length) {
    const apply = rating ? sql`
      removed as (delete from ratings r using delta d where r.user_id=${userId} and r.media_id=d.id and d.value is null),
      rated as (insert into ratings(user_id,media_id,value,source)
        select ${userId}::uuid,id,value,'trakt' from delta where value is not null
        on conflict(user_id,media_id) do update set value=excluded.value,source='trakt',updated_at=now())`
      : sql`events as (insert into tracking_events(user_id,media_id,action,source,value,occurred_at,occurred_at_known)
        select ${userId}::uuid,id,${status ? sql`case when value then 'drop' else 'restore' end` : sql`${action}::text`},
          'trakt',${status ? sql`null::boolean` : sql`value`},coalesce(at,now()),at is not null from delta),
      projected as (insert into tracking_state(user_id,media_id,${flag})
        select ${userId}::uuid,id,value from delta
        on conflict(user_id,media_id) do update set ${flag}=excluded.${flag},updated_at=now())`;
    await tx.execute(sql`
      with delta as (select * from jsonb_to_recordset(${JSON.stringify(writes)}::text::jsonb)
        d(id uuid,value ${rating ? sql`real` : sql`boolean`},at timestamptz)), ${apply}
      insert into sync_values(connection_id,media_id,category,remote,agreed,conflict)
        select ${connectionId}::uuid,id,${category},jsonb_build_object('value',value),jsonb_build_object('value',value),false from delta
        on conflict(connection_id,media_id,category) do update set remote=excluded.remote,agreed=excluded.agreed,updated_at=now()`);
  }
  if (receipts.length) {
    const marked = await tx.execute(sql`update trakt_import_records r set applied=true,observed_media_id=a.id
      from jsonb_to_recordset(${JSON.stringify(receipts)}::text::jsonb) a(id uuid,ordinal integer)
      where r.stage_id=${stage.id} and r.ordinal=a.ordinal and not r.applied returning r.ordinal`);
    if (marked.length !== receipts.length) throw new JobYield();
  }
  const imported = stage.imported + writes.filter(row => row.value !== null && row.value !== false).length;
  if (!more) return finishStage(tx,{userId,connectionId,category},stage,imported);
  const [done] = await tx.update(stages).set({updatedAt:new Date(),imported})
    .where(and(eq(stages.id,stage.id),eq(stages.phase,'applying'))).returning();
  if (!done) throw new JobYield();
  return done;
}

/** Public catalogue I/O always finishes before taking private locks. Each
 * accepted feed commits its projections, exact receipts and counters together. */
async function commitGroups(userId: string, connectionId: string, feeds: Map<string, Feed>, rows: MatchedRow[],
  preparingCatalogue = false) {
  const groups: Partial<Record<FreshCategory, Observation[]>> = {};
  const categories = new Set<BatchFeed>();
  const deferred = new Set<MatchedRow>();
  for (const row of rows) {
    const { category, stage } = feeds.get(row.stageId)!;
    categories.add(category);
    if (category === 'lists' || row.item === null) continue;
    // A later source can identify this standalone show as one season of an
    // anthology. Keep the provisional match durable, but let the ratings pass
    // resolve it against the completed catalogue before writing private state.
    if (preparingCatalogue && category === 'ratings' && row.item?.kind === 'show') {
      deferred.add(row);
      continue;
    }
    if (!row.item || ((category === 'history' || category === 'progress' || category === 'collection') &&
      row.item.kind !== 'movie' && row.item.kind !== 'episode')) return false;
    (groups[category] ??= []).push({ mediaId: row.item.id, record: row.record,
      generation: stage.accountGeneration, runtimeMinutes: row.item.runtimeMinutes });
  }

  return getDb().transaction(async tx => {
    const connection = await lockImport(tx,userId,connectionId,Object.keys(groups).length > 0);
    if ([...categories].some(category => !traktAllows(connection.settings, 'import', category)) ||
        rows.some(row => feeds.get(row.stageId)!.stage.accountGeneration !== connection.generation))
      throw new PermanentActionError('The Trakt account or import permissions changed before batch application.');

    const accepted = Object.keys(groups).length
      ? await applyFreshGroups(tx, userId, connectionId, groups, connection) : new Set<FreshCategory>();
    const receipts = rows.flatMap(row => {
      const { category } = feeds.get(row.stageId)!;
      const provisional = deferred.has(row);
      if (!provisional && category !== 'lists' && groups[category] && !accepted.has(category)) return [];
      return [{ stage_id: row.stageId, ordinal: row.ordinal, media_id: row.item?.id ?? null,
        provisional, imported: !provisional && category !== 'lists' && !!row.item, unmatched: row.item === null }];
    });
    if (!receipts.length) return false;
    const updated = await tx.execute<{ count: number }>(sql`
      with applied as (
        update trakt_import_records r set applied=not b.provisional, observed_media_id=b.media_id
        from jsonb_to_recordset(${JSON.stringify(receipts)}::text::jsonb)
          as b(stage_id uuid,ordinal integer,media_id uuid,provisional boolean,imported boolean,unmatched boolean)
        where r.stage_id=b.stage_id and r.ordinal=b.ordinal and not r.applied
        returning r.stage_id,b.imported,b.unmatched
      ), totals as (
        select stage_id,count(*)::int as n,count(*) filter(where imported)::int as imported,
          count(*) filter(where unmatched)::int as unmatched from applied group by stage_id
      )
      update trakt_import_stages s set imported=s.imported+t.imported, unmatched=s.unmatched+t.unmatched,updated_at=now()
      from totals t where s.id=t.stage_id and s.phase='applying' and s.action_id=${jobExecution.getStore()!.id}
        and s.account_generation=${connection.generation} returning t.n as count`);
    if (updated.reduce((n, row) => n + row.count, 0) !== receipts.length) throw new JobYield();
    // Anything rejected remains unapplied for the normal conflict-aware pass.
    return receipts.length === rows.length;
  });
}

/** Durable raw observations remain private to one job/account. History is
 * fetched completely before its bounded per-title application starts. */
type StageOptions = {
  userId:string; connectionId:string; category:Category; adapter:TraktAdapter;
  activityCategory?:TraktActivityCategory;
  openingStamp?:string;
  match?:TraktImportMatcher;
  existingListId?:string; stageKey?:string; readPage?:(page:number)=>Promise<TraktRecord[]>; skipCleanup?:boolean; retainRecords?:boolean;
  apply:(record:TraktRecord, commit:StageCommit)=>Promise<boolean|void>;
  missingValue?:(mediaId:string)=>Promise<{ value: string | null } | undefined>;
};

/** Reuse unchanged scheduled feeds without creating empty stages or queue checkpoints. */
export async function unchangedTraktFeeds(userId: string, connectionId: string,
  categories: readonly Category[], stamp: Awaited<ReturnType<TraktAdapter['activitySnapshot']>>, changed?: Set<Category>) {
  const execution = jobExecution.getStore();
  if (execution?.purpose !== 'scheduled') return [];
  const feeds = new Map<Category,string>();
  for (const category of categories) {
    const activity = stamp(category);
    if (!activity) break;
    feeds.set(category,category === 'history' ? fullHistoryActivityPrefix + activity : activity);
  }
  if (!feeds.size) return [];
  return reusablePrefix(userId, connectionId, stageLease(userId, connectionId), execution.id, feeds, changed);
}

export async function unchangedRewatches(userId: string, connectionId: string, adapter: TraktAdapter) {
  const execution = jobExecution.getStore();
  if (execution?.purpose !== 'scheduled') return false;
  // Resets have no category clock. Only a complete small response is
  // comparable. The common receipt check also rejects unfinished stages.
  const rows = await adapter.rewatchingShowsPage(1);
  if (rows.length > 100 || (rows.length && (await adapter.rewatchingShowsPage(2)).length)) return false;
  const feeds = new Map<Category,string>([['rewatch', JSON.stringify(rows)]]);
  const reusable = await reusablePrefix(userId, connectionId, stageLease(userId, connectionId), execution.id, feeds);
  return reusable.length === 1;
}

export async function stagedTraktCategory(options: StageOptions) {
  const stage = await runStage(options);
  return { stageId: stage.id, generation: stage.accountGeneration, imported: stage.imported,
    review: stage.review, unmatched: stage.unmatched };
}

type Opening = { category: Category; activity: string; startedAt?: Date; stageKey?: string };

// Starting several independent feeds needs only one transaction, one locked
// owner, and one invalidation. A member stage never consumes the watchlist hint.
async function openStages(userId: string, connectionId: string, openings: Opening[]) {
  const execution = jobExecution.getStore()!;
  const scheduled = execution.purpose === 'scheduled';
  return getDb().transaction(async tx => {
    const generation = await assertLease(tx,userId,connectionId);
    const categories = openings.flatMap(({category,stageKey}) => stageKey ? [] : [category]);
    const prior = categories.length ? await forgetReads(tx,userId,connectionId,categories,scheduled) : undefined;
    return tx.insert(stages).values(openings.map(({category,activity,startedAt,stageKey}) => {
      const saved = !stageKey && scheduled && prior?.(category);
      const cursor = saved ? scheduledActivity({userId,connectionId,category},saved,generation,activity,
        category === 'history' ? fullHistoryActivityPrefix : '') : activity;
      return {actionId: execution.id, connectionId, accountGeneration: generation, category: stageKey ?? category,
        activity: cursor, nextPage:sourceScan(cursor)?.episodes ? -1 : 1, observationStartedAt: startedAt, phase:'fetching' as const};
    })).returning();
  });
}

// The history cutoff precedes the provider observation, even in a group
// that can reuse discovery timestamps for the other categories.
async function openHistory(adapter: TraktAdapter): Promise<Opening> {
  const [clock] = await getDb().execute<{started_at: Date}>(sql`select clock_timestamp() as started_at`);
  return {category:'history', startedAt:clock.started_at,
    activity: fullHistoryActivityPrefix + await adapter.lastActivity('history')};
}

async function runStage(options: StageOptions | Omit<StageOptions, 'apply'>, known?: Map<string, Stage>) {
  const apply = 'apply' in options ? options.apply : undefined;
  const {userId,connectionId,category,adapter}=options;
  const execution=jobExecution.getStore()!;
  const db=getDb();
  const key=options.stageKey??category;
  // Old stages and checkpoints can have treated a short page as complete.
  const readActivity = category === 'history'
    ? async () => fullHistoryActivityPrefix + await adapter.lastActivity('history')
    : () => adapter.lastActivity(options.activityCategory??category);
  let existing = known
    ? known.get(key)
    : (await db.select().from(stages).where(and(eq(stages.actionId,execution.id),eq(stages.category,key))))[0];
  if (!existing) {
    // A poll taken before this stage can open it. Every closing check
    // still reads the provider, including after a retry or worker yield.
    const opening = category === 'history' ? await openHistory(adapter)
      : {category,activity:options.openingStamp || await readActivity(),stageKey:options.stageKey};
    [existing] = await openStages(userId,connectionId,[opening]);
  }
  let stage: Stage = existing;
  const reload=async()=>{
    const [current]=await db.select().from(stages).where(eq(stages.id,stage.id));
    if(!current)throw new JobYield();
    stage=current;
  };
  const beginCleanup = () => db.transaction(async tx => {
    await assertLease(tx,userId,connectionId);
    const [updated] = await tx.update(stages).set({phase:'cleaning',updatedAt:new Date()})
      .where(and(eq(stages.id,stage.id),eq(stages.phase,'applying'))).returning();
    if (!updated) throw new JobYield();
    return updated;
  });
  const opening = () => sourceScan(stage.activity)?.activity ?? stage.activity;
  const needsHistoryRevalidation = () => category === 'history' && !opening().startsWith(fullHistoryActivityPrefix);
  async function restart(activity:string){
    const restarts = needsHistoryRevalidation() ? 0 : stage.restarts + 1;
    const exhausted = restarts > 3;
    await db.transaction(async tx=>{
      await assertLease(tx,userId,connectionId);
      await tx.delete(records).where(eq(records.stageId,stage.id));
      if(category==='lists')await tx.delete(stages).where(and(eq(stages.actionId,execution.id),sql`${stages.category} like 'list:%'`));
      await tx.update(stages).set({phase:'fetching',nextPage:1,activity,restarts:exhausted?0:restarts,cleanedThrough:null,unmatched:0,
        observationStartedAt:category==='history'?sql`clock_timestamp()`:undefined,updatedAt:new Date()}).where(eq(stages.id,stage.id));
    });
    await reload();
    // Retain a fresh starting fence before backoff so a later stable retry can
    // converge instead of being permanently stuck at the restart bound.
    if(exhausted)throw new Error('Trakt changed repeatedly during the import. Retry when account activity has settled; incomplete coverage has not been published.');
    await jobCheckpoint();
  }
  if (needsHistoryRevalidation()) await restart(await readActivity());
  const scheduled = execution.purpose === 'scheduled';
  // A forced import must read every remote page. It can still share the
  // scheduled path's bounded fetches and exact local receipt checks.
  const repeat = scheduled || execution.purpose === 'manual';
  const missingMovieLinks = () => sql`
    select 1 from provider_connections c join watch_provider_links l on l.account_id=c.sync_account_id
      join media m on m.id=l.media_id and m.kind='movie'
    where c.id=${connectionId} and l.watch_id is not null and not exists(
      select 1 from trakt_import_records r where r.stage_id=${stage.id} and r.record->>'id'=l.reference)`;
  // After a successful write window, when its input did
  // not fill the SELECT, there cannot be another pending ordinal.
  let exhaustedPage = false;
  let verifyWideBatch = repeat && !options.stageKey && ['history','ratings','watchlist','collection'].includes(category);
  for(;;){
    const scan = sourceScan(stage.activity);
    const movies = scan?.movies;
    // Rewatch dates lack a category clock. They still have the same durable
    // cursor and commit boundaries as the other scheduled change scans.
    const scoped = scheduled && (!!scan || category === 'rewatch' || (options.activityCategory ?? category) === 'lists');
    // These stages already persist every page and applied ordinal. Batch
    // cooperative yields for small scoped reads, within the worker budget.
    const checkpoint = async () => {
      // Always honour the last checkpoint of a worker slice, even on a fast read.
      if (!scoped || execution.checkpoints + 1 >= jobCheckpointLimit || performance.now() - execution.started >= 10_000)
        await jobCheckpoint();
    };
    if (!apply && stage.phase !== 'fetching') return stage;
    if(stage.phase==='done'){
      if(options.retainRecords){const activity=await readActivity();if(activity!==opening()){await restart(activity);continue;}}
      return stage;
    }
    if(stage.phase==='fetching'){
      const page: TraktRecord[] = [];
      const started = performance.now();
      let complete = false, nextPage = stage.nextPage;
      const packReads = !apply || (repeat && (category === 'history' || category === 'ratings' ||
        (category === 'collection' && Math.abs(nextPage) > 1) || (options.stageKey && nextPage > 1)));
      // Pack only short, bounded bursts. The cursor and every page in the burst
      // commit together, so retrying a failed read cannot lose observations.
      // Keep large scheduled reads bounded by both elapsed time and records.
      const burst = scheduled && packReads ? 24 : 8;
      for (let i = 0; i < burst; i++) {
        if (Math.abs(nextPage) > 10000) throw new Error('Trakt import exceeded the supported page bound.');
        const episodes = category === 'collection' && nextPage < 0;
        const limit = category === 'history' ? stagedHistoryLimit : scan?.pageSize ?? 100;
        const chunk: TraktRecord[] = options.readPage ? await options.readPage(nextPage)
          : movies && (category === 'history' || category === 'ratings') ? await adapter.moviePage(category,nextPage)
          : episodes ? await adapter.collectionEpisodesPage(-nextPage, limit)
          : await adapter.read(category as Exclude<Category,'lists'|TraktShowTrackingFeature>, nextPage, limit);
        if (chunk.length > limit) throw new Error('Trakt returned an oversized import page; incomplete coverage has not been published.');
        if (movies && chunk.some(row => !row.movie || row.show || row.season || row.episode ||
            !Number.isSafeInteger(row.movie.ids.trakt) || row.movie.ids.trakt <= 0 ||
            (category === 'ratings' && (!Number.isInteger(row.rating) || row.rating! < 1 || row.rating! > 10)) ||
            (category === 'history' && (!Number.isSafeInteger(row.id) || row.id! <= 0 ||
              !row.watched_at || !Number.isFinite(Date.parse(row.watched_at)))))) {
          throw new Error('Invalid Trakt movie observation. Incomplete coverage has not been published.');
        }
        page.push(...chunk);
        // Trakt can clamp the requested limit. Require a terminal page
        // before inferring removals, including list headers and members.
        const end = !chunk.length;
        const switchToEpisodes = category === 'collection' && !movies && !episodes && end;
        complete = end && !switchToEpisodes;
        nextPage = switchToEpisodes ? -1 : episodes ? nextPage - 1 : nextPage + 1;
        if (complete || switchToEpisodes || !packReads ||
            (category !== 'collection' && (apply || scheduled) && chunk.length < limit) ||
            page.length >= (scoped ? 5000 : scheduled ? 2400 : 1000) || performance.now() - started >= 2000) break;
      }
      const activity = complete ? await readActivity() : opening();
      if ((movies || category !== 'history') && activity !== opening()) { await restart(activity); continue; }
      const titles = new Map();
      // Encode outside the transaction. The stage lease serializes the ordinal
      // allocation and append, including retries with a different batch size.
      const batch = page.length && JSON.stringify(page.map((record, offset) => ({
        offset, sort_key: category === 'history' || !apply || (scheduled && !options.stageKey) ? historyGroupKey(record) : '',
        record: category === 'history' ? compactTraktHistory(record, titles) : record,
      })));
      // Lock the owner and check the expected cursor in the append statement.
      // A worker that lost its lease or already advanced cannot append twice.
      const persist = async (tx: Tx | Database) => {
        const owner = tx.$with('owner', {}).as(sql`
          select s.id from (${stageLease(userId,connectionId)}) c
          join trakt_import_stages s on s.account_generation=c.account_generation
          where s.id=${stage.id} and s.next_page=${stage.nextPage} and s.phase='fetching'
          for update of s`);
        const append = batch ? tx.$with('appended', {}).as(sql`insert into trakt_import_records(stage_id,ordinal,sort_key,record)
            select owner.id, tail.next + item."offset", item.sort_key, item.record
            from owner cross join (select coalesce(max(ordinal)+1,0) as next from trakt_import_records where stage_id=${stage.id}) tail
            cross join jsonb_to_recordset(${batch}::text::jsonb) item("offset" integer,sort_key text,record jsonb)`) : null;
        const [updated] = await tx.with(owner,...(append ? [append] : [])).update(stages).set({
          nextPage, updatedAt: new Date(), phase: complete ? 'applying' : 'fetching',
          activity: activity !== opening()
            ? changedHistoryActivityPrefix + JSON.stringify([stage.activity, activity]) : stage.activity,
        }).where(sql`${stages.id}=(select id from owner)`).returning();
        if (!updated) throw new JobYield();
        return updated;
      };
      const listId = repeat && options.existingListId;
      stage = complete && (scan || listId) ? await db.transaction(async tx => {
        const updated = await persist(tx);
        if (scan) await confirmSources(tx,options,stage,scan);
        if (listId) await confirmListMembers(tx,options,stage,listId);
        return updated;
      }) : await persist(db);
      // A replaced play ID needs a full census. Escalate before applying its
      // replacement, while the saved local fingerprint is still valid.
      if (complete && movies && category === 'history' && (await db.execute(sql`${missingMovieLinks()} limit 1`)).length) {
        await restart(fullSourceScan(scan));
        continue;
      }
      await checkpoint();
      continue;
    }
    if (!apply) return stage;
    if(stage.phase==='applying'){
      // Keep each title’s dated plays together. Episodes can share catalogue
      // and projection writes without increasing the number of cold title lookups.
      // A repeated census usually has many exact receipts. Verify a wider
      // window together, without enlarging the catalogue or write batch.
      const writeLimit = scheduled && !options.stageKey ? maxItems
        : execution.purpose==='bootstrap' && (category==='history' || category==='collection') ? stagedHistoryLimit : 100;
      const window = verifyWideBatch ? 2000 : writeLimit;
      const page: StagedRow[] = exhaustedPage ? [] : await db.select().from(records).where(and(eq(records.stageId,stage.id),eq(records.applied,false)))
        .orderBy(asc(records.sortKey),asc(records.ordinal)).limit(options.match ? window : 20);
      exhaustedPage = false;
      // For a single changed record the ordinary reconciliation will verify
      // its live state anyway. Avoid a second batch transaction for one miss.
      const delta = scan && !options.stageKey && !stage.unmatched && !stage.review &&
        isDeltaCategory(category) ? category : undefined;
      const acknowledged = options.activityCategory === 'lists' || (delta && category === 'ratings') || (scan && page.length === 1) ? new Set<number>()
        : await acknowledgeConfirmedRecords(userId,connectionId,stage,page);
      // A large backfill needs matching, not repeated reads of the same pending rows.
      if (page.length - acknowledged.size > writeLimit) verifyWideBatch = false;
      const pending: StagedRow[] = [];
      const roots = new Set<string>();
      for (const row of page) {
        if (acknowledged.has(row.ordinal)) continue;
        const { movie, show } = row.record;
        roots.add(movie ? 'movie:' + movie.ids.trakt : show ? 'show:' + show.ids.trakt : 'other:' + row.ordinal);
        if (roots.size > 40 || pending.length >= writeLimit) break;
        pending.push(row);
      }
      const lastPage: boolean = page.length < (options.match ? window : 20) && pending.length + acknowledged.size === page.length;
      const matched = new Map<number, Match>();
      if (options.match && (pending.length || delta)) {
        const bulkCategory = options.activityCategory === 'lists' ? 'lists'
          : scheduled && category !== 'lists' && category !== 'rewatch' ? category
          : category === 'history' || category === 'collection' || category === 'ratings' ? category : null;
        const eligible = pending.filter(row => category !== 'rewatch' || row.record.reset_at);
        if (eligible.length > 1) await options.match.prepare?.(eligible.map(row => row.record));
        if (bulkCategory && (delta || bulkCategory === 'lists' || pending.length > 1 || (scheduled && !!scan))) {
          const rows: MatchedRow[] = [];
          for (const row of pending) {
            const item = await options.match(row.record);
            matched.set(row.ordinal, { item });
            rows.push({ ...row, item });
          }
          if (delta) {
            if (lastPage) {
              const activity = await readActivity();
              if (activity !== opening()) { await restart(activity); continue; }
            }
            const [updated] = await applyDeltas(userId,connectionId,[{stage,category:delta,changes:rows}],lastPage);
            if (updated) {
              if (updated.phase === 'done') return updated;
              stage = updated;
              await checkpoint();
              continue;
            }
          }
          const singleChange = scheduled && scan && category !== 'ratings'
            && (category !== 'history' || rows[0]?.item);
          if (rows.length && (rows.length > 1 || bulkCategory === 'lists' || singleChange)) {
            const batch = new Map<string, Feed>([[stage.id, { stage, category: bulkCategory }]]);
            if (await commitGroups(userId, connectionId, batch, rows)) pending.length = 0;
          }
        }
      }
      // A declined bulk write must still yield every 100 individual decisions.
      for (const [index, record] of pending.entries()) {
        if (scheduled && index > 0 && index % 100 === 0) await jobCheckpoint();
        const recordKey=and(eq(records.stageId,stage.id),eq(records.ordinal,record.ordinal));
        const committed=await apply(record.record,{matched:matched.get(record.ordinal),stageId:stage.id,ordinal:record.ordinal,generation:stage.accountGeneration,commit:async(tx,mediaId,decision,unmatched=0)=>{
          await assertLease(tx,userId,connectionId);
          const changed = await tx.execute(sql`
            with marked as (update trakt_import_records set applied=true,observed_media_id=${mediaId}
              where stage_id=${stage.id} and ordinal=${record.ordinal} and not applied returning stage_id)
            update trakt_import_stages s set imported=imported+${decision==='remote'?1:0},
              review=review+${decision==='conflict'?1:0}, unmatched=unmatched+${unmatched}, updated_at=now()
            from marked where s.id=marked.stage_id returning s.id`);
          if (!changed.length) throw new JobYield();
        },skipUnmatched:()=>db.transaction(async tx=>{
          await assertLease(tx,userId,connectionId);
          await tx.update(records).set({applied:true}).where(recordKey);
          await tx.update(stages).set({unmatched:sql`${stages.unmatched}+1`,updatedAt:new Date()}).where(eq(stages.id,stage.id));
        })});
        // Suppressed, unresolved and unsupported titles still have a durable
        // skip marker, so a retry cannot loop on the same record forever.
        if(!committed)await db.transaction(async tx=>{await assertLease(tx,userId,connectionId);await tx.update(records).set({applied:true}).where(recordKey);});
        if(performance.now()-execution.started>=10_000)await checkpoint();
      }
      if(!page.length){
        const activity=await readActivity();
        if(activity!==opening()){await restart(activity);continue;}
        // A movie-only read may import new plays, but never remove one.
        // A missing link or legacy watched flag requires a full census.
        if (movies && category === 'history') {
          const [gap] = await db.execute(sql`
            select 1 from provider_connections c join sync_values v on v.connection_id=c.id
              join media m on m.id=v.media_id and m.kind='movie'
            where c.id=${connectionId} and v.category='history' and v.remote->'value'='true'::jsonb
              and not exists(select 1 from trakt_import_records r where r.stage_id=${stage.id} and r.observed_media_id=v.media_id)
            union all
            ${missingMovieLinks()}
            limit 1`);
          if (gap) { await restart(fullSourceScan(scan)); continue; }
        }
        // An unrecognized positive observation does not establish absence.
        const done=options.skipCleanup || (category!=='lists' && stage.unmatched>0) ||
          (movies && category === 'history');
        if (done) {
          stage = await db.transaction(async tx => {
            await assertLease(tx,userId,connectionId);
            return finishStage(tx,options,stage);
          });
          await checkpoint();
          continue;
        }
        // A clean scheduled census can finish from applying. If the probe
        // finds any missing keys, persist cleaning and revalidate before writes.
        if (!scheduled || (category !== 'history' && category !== 'lists')) {
          stage = await beginCleanup();
          await checkpoint();
          continue;
        }
      } else {
        await reload();
        exhaustedPage = lastPage && pending.length === 0;
        await checkpoint();
        continue;
      }
    } else {
      // Recheck activity on every resumed cleanup window.
      const activity = await readActivity();
      if (activity !== opening()) { await restart(activity); continue; }
    }
    if(category==='history') {
      // A complete, stable census of exact play IDs proves absence. A title's
      // watched flag or an unidentified row does not identify a removed play.
      const [coverage] = await db.execute<{ complete: boolean }>(sql`select not exists (
        select 1 from trakt_import_records where stage_id=${stage.id}
          and (jsonb_typeof(record->'id') is distinct from 'number'
            or coalesce(record->>'id','') !~ '^[1-9][0-9]{0,15}$'
            or (length(record->>'id')=16 and record->>'id' > '9007199254740991'))) as complete`);
      const missing = coverage.complete ? await db.execute<{ mediaId: string; watchIds: string[]; legacy: boolean }>(sql`
        select * from (
        select l.media_id as "mediaId", array_agg(distinct l.watch_id) as "watchIds", false as legacy
        from watch_provider_links l join provider_connections c on c.sync_account_id=l.account_id
        where c.id=${connectionId} and c.account_generation=${stage.accountGeneration}
          and l.watch_id is not null and l.linked_at<=${stage.observationStartedAt?.toISOString() ?? null}::timestamptz
          and (${stage.cleanedThrough}::uuid is null or l.media_id>${stage.cleanedThrough}::uuid)
          and not exists (select 1 from trakt_import_records r where r.stage_id=${stage.id} and r.record->>'id'=l.reference)
        group by l.media_id
        union all
        select s.media_id, array[]::uuid[], true from sync_values s join provider_connections c on c.id=s.connection_id
        where s.connection_id=${connectionId} and c.account_generation=${stage.accountGeneration}
          and s.category='history' and s.remote->'value'='true'::jsonb
          and (${stage.cleanedThrough}::uuid is null or s.media_id>${stage.cleanedThrough}::uuid)
          and not exists(select 1 from watch_provider_links l where l.account_id=c.sync_account_id and l.media_id=s.media_id)
          and not exists(select 1 from trakt_import_records r where r.stage_id=${stage.id} and r.observed_media_id=s.media_id)
        ) missing order by "mediaId" limit ${maxItems}`) : [];
      if (stage.phase === 'applying' && missing.length) {
        stage = await beginCleanup();
        await checkpoint();
        continue;
      }
      for (let offset=0; offset<missing.length;) {
        const item=missing[offset++];
        if (item.legacy) {
          // Old flags establish title state only. An exact link is required to erase a play.
          await reconcileProviderValue(userId,connectionId,item.mediaId,'history',{value:false},{
            source:'trakt',accountGeneration:stage.accountGeneration,onReconciled:async(tx,decision)=>{
              await assertLease(tx,userId,connectionId);
              await tx.update(stages).set({cleanedThrough:item.mediaId,review:sql`${stages.review}+${decision==='conflict'?1:0}`,
                updatedAt:new Date()}).where(eq(stages.id,stage.id));
            },
          });
          if(performance.now()-execution.started>=10_000)await checkpoint();
          continue;
        }
        // Only exact occurrences may be grouped. Keep the UUID cursor in
        // order and stop at legacy flags, which require title reconciliation.
        const batch = [item];
        let observations = item.watchIds.length;
        while (offset < missing.length && !missing[offset].legacy &&
            observations + missing[offset].watchIds.length <= maxObservations) {
          observations += missing[offset].watchIds.length;
          batch.push(missing[offset++]);
        }
        await db.transaction(async tx=>{
          const connection = await lockImport(tx,userId,connectionId);
          if (connection.generation !== stage.accountGeneration || !connection.accountId) throw new JobYield();
          if(!traktAllows(connection.settings,'import','history')) throw new PermanentActionError('Trakt watch history import is off.');
          const batchIds = batch.map(row=>row.mediaId);
          const guards = await tx.execute<{id:string; allowed:boolean; conflict:boolean}>(sql`
            select w.id,coast_category_enabled(${userId}::uuid,w.category) as allowed,
              exists(select 1 from sync_values v join provider_connections c on c.id=v.connection_id
                where c.user_id=${userId} and v.media_id=w.id and v.category in ('history','progress') and v.conflict) as conflict
            from works w where w.id in (${sql.join(batchIds.map(id=>sql`${id}::uuid`),sql`,`)})`);
          if (guards.length !== batch.length) throw new JobYield();
          if (guards.some(row=>!row.allowed)) throw new PermanentActionError('Watch history import is disabled for this category.');
          const conflicts = new Set(guards.filter(row=>row.conflict).map(row=>row.id));
          // Recheck both IDs and the observation cutoff under the account lock.
          const entries = await tx.select().from(trackingEvents).where(and(eq(trackingEvents.userId,userId),
            eq(trackingEvents.action,'watch'),eq(trackingEvents.applied,true),isNull(trackingEvents.mergedInto),
            sql`(${trackingEvents.mediaId},${trackingEvents.id}) in (
              select l.media_id,l.watch_id from watch_provider_links l
              join jsonb_to_recordset(${JSON.stringify(batch.filter(row=>!conflicts.has(row.mediaId)))}::text::jsonb)
                b("mediaId" uuid,"watchIds" uuid[]) on b."mediaId"=l.media_id and l.watch_id=any(b."watchIds")
              where l.account_id=${connection.accountId} and l.linked_at<=${stage.observationStartedAt?.toISOString() ?? null}::timestamptz
                and not exists(select 1 from trakt_import_records r where r.stage_id=${stage.id} and r.record->>'id'=l.reference))`));
          const { removed } = await removeWatchEntries(tx,userId,entries,{ originConnectionId:connectionId });
          if (removed) {
            // A newer, unseen receipt invalidates the baseline for its title only.
            const affected = [...new Set(entries.map(entry=>entry.mediaId))];
            await tx.execute(sql`
              with census as (
                select id,jsonb_build_object('value',
                  exists(select 1 from trakt_import_records r where r.stage_id=${stage.id} and r.observed_media_id=b.id)
                  or exists(select 1 from watch_provider_links l join trakt_import_records r
                    on r.stage_id=${stage.id} and r.record->>'id'=l.reference
                    where l.account_id=${connection.accountId} and l.media_id=b.id)) as value
                from unnest(array[${sql.join(affected.map(id=>sql`${id}::uuid`),sql`,`)}]) b(id)
                where not exists(select 1 from watch_provider_links l where l.account_id=${connection.accountId} and l.media_id=b.id
                  and l.watch_id is not null and l.linked_at>${stage.observationStartedAt?.toISOString() ?? null}::timestamptz
                  and not exists(select 1 from trakt_import_records r where r.stage_id=${stage.id} and r.record->>'id'=l.reference))
              )
              insert into sync_values(connection_id,media_id,category,remote,agreed)
                select ${connectionId}::uuid,id,'history',value,value from census
                on conflict(connection_id,media_id,category) do update set remote=excluded.remote,agreed=excluded.agreed,updated_at=now()`);
          }
          const review = conflicts.size + (entries.length && !removed ? new Set(entries.map(row=>row.mediaId)).size : 0);
          await tx.update(stages).set({cleanedThrough:batchIds.at(-1),imported:sql`${stages.imported}+${removed}`,
            review:sql`${stages.review}+${review}`,updatedAt:new Date()})
            .where(eq(stages.id,stage.id));
        });
        if(performance.now()-execution.started>=10_000)await checkpoint();
      }
      if(!missing.length) stage = await db.transaction(async tx=>{
        await assertLease(tx,userId,connectionId);
        return finishStage(tx,options,stage,stage.imported,coverage.complete,true);
      });
      else await reload();
      await checkpoint();
      continue;
    }
    if(category==='lists'){
      const previous=await db.select().from(syncListValues).where(and(eq(syncListValues.connectionId,connectionId),
        sql`(${stage.cleanedThrough}::uuid is null or ${syncListValues.listId}>${stage.cleanedThrough}::uuid)`,
        sql`not exists(select 1 from trakt_import_records r where r.stage_id=${stage.id} and r.observed_media_id=${syncListValues.listId})`
      )).orderBy(asc(syncListValues.listId)).limit(20);
      if (stage.phase === 'applying' && previous.length) {
        stage = await beginCleanup();
        await checkpoint();
        continue;
      }
      for(const entry of previous){
        await reconcileProviderList(userId,connectionId,entry.listId,{name:String(entry.remote.name??'Deleted list'),description:String(entry.remote.description??''),items:[],deleted:true},false,{accountGeneration:stage.accountGeneration,onReconciled:async(tx,decision)=>{
          await assertLease(tx,userId,connectionId);
          await tx.update(stages).set({cleanedThrough:entry.listId,review:sql`${stages.review}+${decision==='conflict'?1:0}`,updatedAt:new Date()}).where(eq(stages.id,stage.id));
        }});
        if(performance.now()-execution.started>=10_000)await checkpoint();
      }
      if (!previous.length) stage = await db.transaction(async tx => {
        await assertLease(tx,userId,connectionId);
        return finishStage(tx,options,stage);
      });
      else await reload();
      await checkpoint();
      continue;
    }
    const previous=await db.select().from(syncValues).where(and(eq(syncValues.connectionId,connectionId),eq(syncValues.category,category),
      movies || scan?.episodes ? undefined : sql`not ${isAnthologyRoot(syncValues.mediaId)}`,
      movies || scan?.episodes ? sql`exists(select 1 from media m where m.id=${syncValues.mediaId} and m.kind=${movies?'movie':'episode'})` : undefined,
      category==='rewatch'?sql`${syncValues.remote}->>'value' is not null`:undefined,
      category==='trackingStatus'?sql`${syncValues.remote}->'value'='true'::jsonb`:undefined,
      sql`(${stage.cleanedThrough}::uuid is null or ${syncValues.mediaId}>${stage.cleanedThrough}::uuid)`,
      // Build the observed set once. A correlated anti-join can rescan
      // thousands of staged episodes for each candidate under stale statistics.
      sql`${syncValues.mediaId} not in (select r.observed_media_id from trakt_import_records r
        where r.stage_id=${stage.id} and r.observed_media_id is not null)`
    )).orderBy(asc(syncValues.mediaId)).limit(20);
    for(const entry of previous){
      if(category==='collection'){
        const {isGeneratedProjection}=await import('#lib/collection/projection.server.js');
        if(await isGeneratedProjection(connectionId,entry.mediaId)){
          await db.transaction(async tx=>{await assertLease(tx,userId,connectionId);await tx.update(stages).set({cleanedThrough:entry.mediaId,updatedAt:new Date()}).where(eq(stages.id,stage.id));});
          continue;
        }
      }
      const remote=options.missingValue?await options.missingValue(entry.mediaId)
        :category==='ratings'?{value:null}:category==='progress'?{positionSeconds:0,durationSeconds:Number(entry.remote.durationSeconds)||0}:{value:false};
      const advance = async (tx: Tx, decision: Decision) => {
        await assertLease(tx,userId,connectionId);
        await tx.update(stages).set({cleanedThrough:entry.mediaId,review:sql`${stages.review}+${decision==='conflict'?1:0}`,updatedAt:new Date()}).where(eq(stages.id,stage.id));
      };
      if (remote) await reconcileProviderValue(userId,connectionId,entry.mediaId,category as ValueCategory,remote,
        {source:'trakt',accountGeneration:stage.accountGeneration,onReconciled:advance});
      else await db.transaction(tx => advance(tx, 'local'));
      if(performance.now()-execution.started>=10_000)await checkpoint();
    }
    if (!previous.length) stage = await db.transaction(async tx=>{
      await assertLease(tx,userId,connectionId);
      return finishStage(tx,options,stage);
    });
    else await reload();
    await checkpoint();
  }
}

type RemoteList = Awaited<ReturnType<TraktAdapter['listsPage']>>[number];
const readHeaders = (adapter: TraktAdapter) => async (page: number): Promise<TraktRecord[]> =>
  (await adapter.listsPage(page)).map(remoteList => ({ metadata: { remoteList } }));

/** A worker may yield after any page or write. The durable, unapplied ordinals
 * are the plan. Never keep a second in-memory copy of the account history. */
export async function stageInitialImport(userId: string, connectionId: string, adapter: TraktAdapter,
  match: TraktImportMatcher, selected: readonly BatchFeed[], stamp?: (category: Category) => string | undefined) {
  const actionId = jobExecution.getStore()!.id;
  const db = getDb();
  const existing = await db.select().from(stages).where(eq(stages.actionId, actionId));
  const byKey = new Map(existing.map(stage => [stage.category, stage]));
  const feeds = new Map<string, Feed>();
  if (stamp && !existing.length) {
    const openings: Opening[] = selected.flatMap(category => {
      const activity = stamp(category);
      return activity && isDeltaCategory(category) ? [{category,activity}] : [];
    });
    if (openings.length && selected.includes('history')) openings.unshift(await openHistory(adapter));
    if (openings.length > 1) {
      for (const stage of await openStages(userId,connectionId,openings)) byKey.set(stage.category,stage);
    }
  }
  async function fetchStage(category: BatchFeed, listId?: string) {
    const key = listId ? 'list:' + listId : category;
    let stage = byKey.get(key);
    if (!stage || stage.phase === 'fetching' ||
        (category === 'history' && !stage.activity.startsWith(fullHistoryActivityPrefix))) {
      stage = await runStage({
        userId, connectionId, adapter, openingStamp: stamp?.(category), category: listId ? 'watchlist' : category,
        ...(listId ? { stageKey: key, activityCategory: 'lists' as const,
          readPage: (page: number) => adapter.listItemsPage(listId, page) }
          : category === 'lists' ? { readPage: readHeaders(adapter) }
          : category === 'trackingStatus' ? { readPage: (page: number) => adapter.droppedShowsPage(page) } : {}),
      }, byKey);
      byKey.set(key, stage);
    }
    if (stage.phase === 'applying' && (category !== 'lists' || listId))
      feeds.set(stage.id, { stage, category });
    return stage;
  }
  // A long account scan should expose its first watches before the list
  // and collection scans. Receipts also serve as the durable start marker.
  if (jobExecution.getStore()?.purpose === 'bootstrap' && selected.includes('history') && selected.some(key => key !== 'history' && key !== 'progress')) {
    const history = await fetchStage('history');
    if (history.nextPage > 5 && history.phase === 'applying' && !history.imported && !history.unmatched &&
        !selected.some(key => key !== 'history' && key !== 'progress' && byKey.has(key))) {
      if (selected.includes('progress')) await fetchStage('progress');
      const [prior] = await db.select({ ordinal: records.ordinal }).from(records)
        .where(and(eq(records.stageId, history.id), eq(records.applied, true))).limit(1);
      if (!prior) await matchWindows(userId, connectionId, feeds, match, true);
    }
  }
  for (const category of selected) {
    const stage = await fetchStage(category);
    if (category !== 'lists' || stage.phase !== 'applying') continue;
    // Respect playlist exclusions during collection too. Ordinary reconciliation
    // rechecks the mapping in case it changed while this job was yielded.
    const headers = await db.execute<{id: string}>(sql`
      select r.record#>>'{metadata,remoteList,ids,trakt}' as id
      from trakt_import_records r join provider_connections c on c.id=${connectionId}
      where r.stage_id=${stage.id} and not r.applied and not exists (
        select 1 from lists l where l.user_id=${userId} and l.playlist and (
          (l.source_connection_id=c.id and l.source_account_id=c.sync_account_id
            and l.external_id=r.record#>>'{metadata,remoteList,ids,trakt}')
          or c.settings->'exportedLists'->>l.id::text=r.record#>>'{metadata,remoteList,ids,trakt}')
      ) order by r.ordinal`);
    for (const { id } of headers) {
      if (!id || !/^[1-9]\d*$/.test(id)) throw new Error('Trakt returned a list without a valid identity.');
      await fetchStage('lists', id);
    }
  }
  if (jobExecution.getStore()?.purpose === 'scheduled') {
    // An old/invalid local receipt can require an ordinary full reconciliation.
    // Do not treat its contents as fresh merely because a clock advanced.
    for (const [id,feed] of feeds) if (!sourceScan(feed.stage.activity)) feeds.delete(id);
    if (feeds.size < 2) return;
  }
  // Only new scheduled stages may be completed here. Resumed stages
  // can contain provisional identities or a partially applied window.
  const grouped = jobExecution.getStore()?.purpose === 'scheduled' && !existing.length
    && feeds.size === selected.length && selected.every(isDeltaCategory);
  const result = await matchWindows(userId, connectionId, feeds, match, false, grouped ? adapter : undefined);
  if (result) return result;
  // List memberships are still staged. Re-resolve only provisional parent
  // identities that became anthology roots during a later catalogue window.
  if (selected.includes('lists')) await db.transaction(async tx => {
    await assertLease(tx,userId,connectionId);
    await tx.execute(sql`update trakt_import_records r set applied=false,observed_media_id=null
      from trakt_import_stages s where s.action_id=${actionId} and s.category like 'list:%'
      and s.id=r.stage_id and r.applied and r.record ? 'show' and not (r.record ? 'episode')
      and ${isAnthologyRoot(sql`r.observed_media_id`)}`);
  });
}

// Don't split one title at a window boundary unless it fills a window
// itself. An oversized run can still resume using its exact play ordinals.
function boundedWindow(page: StagedRow[], limit: number) {
  const counts = new Map<string, number>();
  let items = 0, start = 0, previous = '';
  for (const [index, row] of page.entries()) {
    const key = traktItemKey(row.record);
    if (key !== previous) {
      start = index;
      items++;
      previous = key;
    }
    const count = (counts.get(row.stageId) ?? 0) + 1;
    if (index >= limit || items > maxItems || count > maxItems) return page.slice(0, start || index);
    counts.set(row.stageId, count);
  }
  return page;
}

async function matchWindows(userId: string, connectionId: string, feeds: Map<string, Feed>,
  match: TraktImportMatcher, starter = false, grouped?: TraktAdapter) {
  if (!feeds.size) return;
  const stageIds = [...feeds.keys()];
  const capacity = starter || !match.fork ? 1 : await localCatalogueWorkers();
  const workers = [match];
  const limit = starter ? stagedHistoryLimit : maxObservations;
  for (;;) {
    const page = await getDb().select().from(records)
      .where(and(inArray(records.stageId, stageIds), eq(records.applied, false), isNull(records.observedMediaId)))
      .orderBy(records.sortKey, records.ordinal, records.stageId).limit(limit + 1);
    const pending = boundedWindow(page, limit);
    if (!pending.length && !grouped) return;
    const matched: MatchedRow[] = [];
    let offset = 0;
    while (offset < pending.length) {
      // A provider page isn't a catalogue boundary. Resolve both watch and
      // rating observations together while keeping the 40-parent bound.
      const sliceLimit = jobExecution.getStore()?.purpose === 'scheduled' ? limit : stagedHistoryLimit;
      const slices = catalogueSlices(pending, offset, capacity, sliceLimit);
      while (workers.length < slices.length) workers.push(match.fork!());
      await mapConcurrent(slices, capacity, async (slice, index) => {
        await workers[index].prepare?.(slice.map(row => row.record), slices.length);
      });
      for (const [index, slice] of slices.entries()) {
        for (const row of slice) matched.push({ ...row, item: await workers[index](row.record) });
        offset += slice.length;
      }
      // Stop between titles when the worker approaches its cooperative yield.
      if (performance.now() - jobExecution.getStore()!.started >= 8000) {
        if (offset < pending.length) {
          const next = traktItemKey(pending[offset].record);
          const split = matched.findIndex(row => traktItemKey(row.record) === next);
          if (split > 0) matched.length = split;
        }
        break;
      }
    }
    if (grouped) {
      if (matched.length === page.length && page.length <= limit) {
        // One fresh closing poll can fence all the feeds read before it.
        // An empty feed still has a delta when every member was removed.
        const closed = await grouped.activitySnapshot();
        const deltas: Delta[] = [];
        for (const [id,{stage,category}] of feeds) {
          if (!isDeltaCategory(category) || closed(category) !== sourceScan(stage.activity)?.activity) return;
          deltas.push({stage,category,changes:matched.filter(row => row.stageId === id)});
        }
        const updated = await applyDeltas(userId, connectionId, deltas, true);
        return updated.filter(stage => stage.phase === 'done');
      }
      grouped = undefined;
    }
    // A follow-up containing only edits in a single feed is cheaper to
    // reconcile with that feed's bulk delta (including missing values).
    if (jobExecution.getStore()?.purpose === 'scheduled' && new Set(matched.map(row=>row.stageId)).size < 2) return;
    if (!await commitGroups(userId, connectionId, feeds, matched, true)) return;
    await jobCheckpoint();
    if (starter || matched.length === page.length) return;
  }
}

/** Header census and every ordered member page are independently durable.
 * Personal list replacement remains one atomic conflict-aware reconciliation. */
export async function stagedTraktLists(userId:string,connectionId:string,adapter:TraktAdapter,match:TraktImportMatcher,openingStamp?:string){
  const db=getDb();
  const execution = jobExecution.getStore()!;
  // Persist the two addition counts with their writes. Child stages are
  // discarded at completion and a single job may span many worker slices.
  async function countAdditions(tx: Tx, created: number, added: number) {
    if (!created && !added) return;
    const rows = await tx.execute(sql`update outbox_actions set payload=payload||jsonb_build_object(
      '_listsAdded',coalesce((payload->>'_listsAdded')::int,0)+${created}::int,
      '_membershipsAdded',coalesce((payload->>'_membershipsAdded')::int,0)+${added}::int)
      where id=${execution.id} and state='running' and attempts=${execution.attempts} returning id`);
    if (!rows.length) throw new JobYield();
  }
  const result = await stagedTraktCategory({userId,connectionId,category:'lists',adapter,openingStamp,
    readPage:readHeaders(adapter),
    apply:async(record,header)=>{
      const remote=record.metadata?.remoteList as RemoteList;
      const [local]=await db.transaction(async tx=>{
        const connection = await lockImport(tx,userId,connectionId,false);
        if (connection.generation !== header.generation || !traktAllows(connection.settings,'import','lists'))
          throw new PermanentActionError('The Trakt account or list permissions changed during import.');
        const mapped=Object.entries((connection.settings.exportedLists as Record<string,string>)??{}).find(([,id])=>id===String(remote.ids.trakt))?.[0];
        let [local]=await tx.select().from(lists).where(and(eq(lists.userId,userId),mapped?eq(lists.id,mapped):and(eq(lists.sourceConnectionId,connectionId),eq(lists.sourceAccountId,connection.accountId!),eq(lists.externalId,String(remote.ids.trakt)))));
        const initial=typeof record.metadata?.initial==='boolean'?record.metadata.initial:!local;
        if (!local) {
          await countAdditions(tx,1,0);
          [local]=await tx.insert(lists).values({userId,name:remote.name,description:remote.description,source:'trakt',sourceAccountId:connection.accountId,sourceConnectionId:connectionId,externalId:String(remote.ids.trakt)}).returning();
        }
        await tx.update(records).set({record:{...record,metadata:{...record.metadata,initial}}}).where(and(eq(records.stageId,header.stageId),eq(records.ordinal,header.ordinal)));
        return [{...local,initial}];
      });
      if(local.playlist)return;
      const members=await stagedTraktCategory({userId,connectionId,category:'watchlist',activityCategory:'lists',match,stageKey:`list:${remote.ids.trakt}`,adapter,openingStamp,skipCleanup:true,retainRecords:true,
        existingListId:local.initial ? undefined : local.id,
        readPage:page=>adapter.listItemsPage(String(remote.ids.trakt),page),
        apply:async(record,member)=>{
          const item=await match(record);
          if(item === undefined)return;
          if(item)await db.transaction(tx=>member.commit(tx,item.id,'agree'));
          else await member.skipUnmatched();
          return true;
        }
      });
      const mapped=await db.select({id:records.observedMediaId}).from(records).where(and(eq(records.stageId,members.stageId),sql`${records.observedMediaId} is not null`)).orderBy(asc(records.ordinal));
      await reconcileProviderList(userId,connectionId,local.id,{name:remote.name,description:(remote.description??'').split('\n').filter(line=>!line.startsWith('Coast reference: ')).join('\n').trim(),items:mapped.map(row=>row.id!)},local.initial,
        {accountGeneration:header.generation,partial:members.unmatched>0,initialSnapshot:{name:remote.name,description:remote.description??''},
          onReconciled:async(tx,decision,added)=>{
            await header.commit(tx,local.id,decision,members.unmatched);
            await countAdditions(tx,0,added);
          }});
      return true;
    }
  });
  const [counts] = await db.execute<{listsAdded:number; membershipsAdded:number}>(sql`
    select coalesce((payload->>'_listsAdded')::int,0) as "listsAdded",
      coalesce((payload->>'_membershipsAdded')::int,0) as "membershipsAdded"
    from outbox_actions where id=${execution.id} and state='running' and attempts=${execution.attempts}`);
  if (!counts) throw new JobYield();
  return { ...result, listsAdded: counts.listsAdded, membershipsAdded: counts.membershipsAdded };
}

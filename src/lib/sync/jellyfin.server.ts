import { mapConcurrent } from '#lib/server/utils/async.js';
import { type VerifiedChild, childEvidence, unresolvedRoots, catalogueIssue, copiesTags, episodePlacement, preparePresentation, linkCataloguePage, lockJellyfinItem, loadPageAncestors, pageParentLookup, saveUnmappedIssues } from './jellyfin-catalogue.server';
import { getFeatureConfig, sharedProviderFeatures } from '#lib/server/features.js';
import { getConfig } from '#lib/server/config.js';
import {jellyfinItemKey} from '#lib/providers/jellyfin/paging.js';
import {saveJellyfinAddedDates} from '#lib/providers/jellyfin/added-date.server.js';
import { COMIC_VINE_BASE_URL } from '#lib/providers/comic-vine/adapter.server.js';
import { idlePacingUntil, tmdbReadConcurrency } from '#lib/server/security/request-priority.js';
import {importJellyfinReading} from './jellyfin-reading.server';
import { audiobooksOf } from './jellyfin-audiobooks.server';
import { persistMusic, persistMusicPage, observeMusicPageAccess } from '#lib/music/persistence.server.js';
import { applyImportedMusicCount } from '#lib/music/sync-count.server.js';
import { reconcileJellyfinBatch } from './jellyfin-finalization.server';
import { enqueueJellyfinIntents } from '#lib/sync/changes.server.js';
import {
  reconcileProviderValue,
  acknowledgeProviderValue,
  localSyncValue,
  sameValue,
} from '#lib/sync/values.server.js';
import { prepareMusicPlayback, importJellyfinPlayback, applyJellyfinPlaybackBatch, type JellyfinPlaybackObservation } from '#lib/sync/jellyfin-playback.server.js';
import { jellyfinScanProgressSchema, type JellyfinScanProgress } from './jellyfin-progress';
import { askMovedAgain, moved, recheckLinkedShows } from './jellyfin-moved.server';
import { READ_ALL_DAYS, readAllKind, readLibraryPage } from './jellyfin-known.server';
import { jobCheckpoint, jobExecution, assertJobLease, jobLeaseValidSql, JobYield, readJobCheckpoint, saveJobCheckpoint } from '#lib/server/queue/execution.js';
import { logDiagnostic } from '#lib/server/diagnostics/index.js';
import * as v from 'valibot';
import { and, eq, isNull, ne, or, sql, inArray, lte } from 'drizzle-orm';
import { APART } from '#lib/core/tracking/apart.js';
import { getDb, getSql, type Database } from '#lib/server/db/index.js';
import {
  availability,
  providerItems,
  syncCheckpoints,
  jellyfinCatalogueIssues, externalIds,
  providerConnections,
  trackingState,
  providerInstances,
  media,
  users,
  works, reconciliationIntents, syncValues,
} from '#lib/server/db/schema.js';
import { AppError } from '#lib/server/security/errors.js';
import { ProviderHttpError } from '#lib/server/security/provider-fetch.js';
import { PermanentActionError, tagDiagnosticStage } from '#lib/server/queue/index.js';
import { notifyMany } from '#lib/server/notifications/index.js';
import { getJellyfin } from '#lib/providers/jellyfin/connection.server.js';
import { ingestMetadata, refreshEpisodeMembership } from '#lib/catalogue/service.server.js';
import { linkWatch } from './watch-links.server';
import { createTmdbCatalogueMatcher, jellyfinCatalogueIdentity, tmdbShowIdentity, misplacedEpisodes } from '#lib/catalogue/tmdb-match.server.js';
import { linkedPlace, linkLibrarySeries, type Place } from '#lib/catalogue/show-links.server.js';
import type { AvailableItem } from '#lib/providers/contracts.js';
import {captureScreenAccessProof,pageCounted,observeScreenLibraryPage,publishScreenLibraryCensus,sameScreenAccessProof,tryReuseScreenAccess,type ScreenAccessProof} from '#lib/providers/jellyfin/access-proof.server.js';

export type JellyfinSyncContext=Awaited<ReturnType<typeof getJellyfin>>;
async function jellyfinContext(userId:string,connectionId:string,provided?:JellyfinSyncContext){
  if(!provided)return getJellyfin(userId,connectionId);
  const [current]=await getDb().select({connection:providerConnections,instance:providerInstances}).from(providerConnections)
    .innerJoin(providerInstances,eq(providerInstances.id,providerConnections.instanceId)).innerJoin(users,eq(users.id,providerConnections.userId))
    .where(and(eq(providerConnections.id,connectionId),eq(providerConnections.userId,userId),eq(providerConnections.status,'connected'),eq(users.disabled,false),eq(providerInstances.enabled,true)));
  if(!current||current.instance.provider!=='jellyfin'||current.connection.accountGeneration!==provided.connection.accountGeneration||current.instance.id!==provided.instance.id)
    throw new PermanentActionError('The connected account changed during this task.');
  return {...current,adapter:provided.adapter};
}

export async function libraryScanProgress(userId: string, connectionId: string, since?:Date, personal = false) {
  const db = getSql();
  const [job] = await db<{
    progress: unknown; state: string | null; created_at: Date | null; attempts: number;
    error: string | null; failure_code: string | null; cursor: string | null; checkpoint_at: Date | null;
  }[]>`select c.settings->${personal ? 'initialSync' : 'userSync'}::text as progress,job.state,job.created_at,job.attempts,job.last_error as error,
    job.payload->'_jobFailure'->>'code' as failure_code,checkpoint.cursor,checkpoint.updated_at as checkpoint_at
    from provider_connections c join provider_instances i on i.id=c.instance_id and i.provider='jellyfin' and i.enabled
    left join lateral (
      select state,created_at,attempts,last_error,payload from outbox_actions
      where user_id=c.user_id and connection_id=c.id and account_generation=c.account_generation
        and kind=${personal ? 'jellyfin.bootstrap' : 'jellyfin.sync'}
        and (${since ?? null}::timestamptz is null or created_at>=${since ?? null})
      order by created_at desc,id desc limit 1
    ) job on true
    left join sync_checkpoints checkpoint on checkpoint.connection_id=c.id and checkpoint.kind=${personal ? 'jellyfin-personal' : 'jellyfin-user'}
    where c.id=${connectionId} and c.user_id=${userId} and c.status='connected' and c.credentials is not null`;
  if (!job) throw new AppError(404,'Connect your account in Settings to continue.','not_found');
  if (!job.state || !job.created_at) return null;
  const parsed = v.safeParse(jellyfinScanProgressSchema, job.progress);
  const current = parsed.success && new Date(parsed.output.startedAt) >= job.created_at ? parsed.output : null;
  const checkpointCount = job.checkpoint_at && job.checkpoint_at >= job.created_at ? Number(job.cursor ?? 0) : 0;
  return {
    state: job.state,
    processed: current?.processed ?? (Number.isSafeInteger(checkpointCount) ? checkpointCount : 0),
    total: current?.total ?? null,
    phase: current?.phase ?? 'scanning',
    stageProcessed: current?.stageProcessed ?? current?.processed ?? 0,
    stageTotal: current?.stageTotal === undefined ? current?.total ?? null : current.stageTotal,
    error: job.error,
    authenticationFailed: job.failure_code==='provider.authentication',
    attempts: job.attempts,
  };
}

/** Resume at committed page boundaries; removal only occurs after a successful full traversal. */
export async function scanJellyfinLibrary(
  userId: string,
  connectionId: string,
  full = true,
  onStage?: (stage: string) => void,
  provided?: JellyfinSyncContext
) {
  return runJellyfinScan(userId, connectionId, 'library', { full, onStage, provided });
}

export async function syncJellyfinUser(
  userId: string,
  connectionId: string,
  onStage?: (stage: string) => void,
  provided?: JellyfinSyncContext
) {
  return runJellyfinScan(userId, connectionId, 'user', { onStage, provided });
}

export function seedNewJellyfinLibrary(userId: string, connectionId: string) {
  return runJellyfinScan(userId, connectionId, 'user', { seed: 'new-account' });
}

/** What a scan reads. One that was begun for other features starts over. */
const scannedFeatures = (config: { features?: { screen?: boolean }; experimentalMusic: boolean; experimentalBooks: boolean; experimentalComics: boolean }) =>
  [config.features?.screen !== false, config.experimentalMusic, config.experimentalBooks, config.experimentalComics].map(Number).join('');

/** Seed invited accounts and import personal state. The full availability scan runs separately. */
export async function bootstrapJellyfinUser(userId: string, connectionId: string,
  onStage?: (stage: string) => void, provided?: JellyfinSyncContext, createdAt?: string) {
  const db = getSql();
  const [status] = await db<{personal_ready:boolean;needs_seed:boolean;restricted:boolean;new_account:boolean}[]>`
    select exists (
      select 1 from sync_checkpoints p where p.connection_id=c.id and p.kind='jellyfin-personal'
        and p.scan_id is null and p.completed_at is not null
        and (o.requested_at is null or p.completed_at>=o.requested_at)
        and c.settings->'initialSync'->>'accountGeneration'=c.account_generation::text
    ) as personal_ready,
    (i.defaults is not null or u.access_defaults->>'libraryOnly'='true') and not exists (
      select 1 from sync_checkpoints seed where seed.connection_id=c.id and seed.kind='jellyfin-seed'
        and seed.cursor=c.account_generation::text and seed.completed_at is not null
    ) as needs_seed,
    coalesce(u.access_defaults->>'libraryOnly'='true',false) as restricted,
    exists (select 1 from sync_checkpoints created where created.connection_id=c.id
      and created.kind='jellyfin-created' and created.cursor=c.account_generation::text
      and created.completed_at=${createdAt ?? null}::timestamptz) as new_account
    from provider_connections c join users u on u.id=c.user_id and not u.disabled
    join provider_instances provider on provider.id=c.instance_id and provider.enabled and provider.provider='jellyfin'
    left join user_onboarding o on o.user_id=u.id and o.completed_at is null
    left join invite_claims claim on claim.user_id=u.id
    left join registration_invites i on i.id=claim.invite_id
    where c.id=${connectionId} and c.user_id=${userId} and c.status='connected'
      ${provided ? db`and c.account_generation=${provided.connection.accountGeneration}` : db``}`;
  if (status?.personal_ready && !status.needs_seed) return {checked: 0, count: 0, full: false};
  const context=await jellyfinContext(userId,connectionId,provided);
  if(status?.needs_seed){
    onStage?.('library-page');
    const seed = await runJellyfinScan(userId, connectionId, 'user', {
      onStage, provided: context, seed: status.new_account ? 'new-account' : 'standard',
    });
    if(status.personal_ready || (status.new_account && status.restricted))return seed;
  }
  onStage?.('cached-library-access');
  const features=await getFeatureConfig(userId);
  if(!status?.restricted&&features.features.screen)await tryReuseScreenAccess(context,status?.new_account?scannedFeatures(features):undefined);
  // A just-created account has no earlier activity. The scheduled user scan still picks up subsequent plays.
  if(status?.new_account)return {checked:0,count:0,full:false};
  return runJellyfinScan(userId, connectionId, 'personal', { onStage, provided: context });
}

/** Incremental hints are re-read with this account's native permissions. They never
 * advance a full census cursor or establish whole-library coverage. */
export async function syncJellyfinChanges(userId:string,connectionId:string,scope:'library'|'user',
  ids:{video:string[];music:string[];reading?:string[]},provided?:JellyfinSyncContext){
  if(ids.video.length+ids.music.length+(ids.reading?.length??0)>200)throw new Error('Too many incremental Jellyfin items.');
  return runJellyfinScan(userId, connectionId, scope, { provided, changes: ids });
}

async function runJellyfinScan(
  userId: string,
  connectionId: string,
  scope: 'library' | 'user' | 'personal',
  { full = true, onStage, provided, changes, seed = false }: {
    full?: boolean;
    onStage?: (stage: string) => void;
    provided?: JellyfinSyncContext;
    changes?: {video:string[];music:string[];reading?:string[]};
    seed?: false | 'standard' | 'new-account';
  },
) {
  onStage?.('connection');
  const { adapter, connection, instance } = await jellyfinContext(userId, connectionId,provided);
  onStage?.('identity');
  await adapter.identity(instance.serverIdentity || undefined);
  onStage?.('checkpoint-read');
  const db = getDb(),
    kind = scope === 'personal' ? 'jellyfin-personal' : scope === 'user' ? 'jellyfin-user' : full ? 'jellyfin-full' : 'jellyfin-recent';
  const userScope = scope !== 'library';
  const featureConfig = userScope ? await getFeatureConfig(userId) : await sharedProviderFeatures(await getConfig());
  const featureSignature = scannedFeatures(featureConfig);
  const signature = sql<string>`concat(${sql.join(['screen','music','book','comic'].map(key => userScope
    ? sql`coast_feature_enabled(${userId}::uuid,${key})::int` : sql`coast_shared_feature_enabled(${key})::int`), sql`,`)})`;
  const progressKey = scope === 'personal' ? 'initialSync' : 'userSync';
  const filters = ['IsPlayed', 'IsResumable', 'IsFavorite'] as const;
  const filterPhases = ['watched', 'resume', 'favourites'] as const;
  let filterIndex = 0;
  const saved = changes || seed ? [] : await db
    .select()
    .from(syncCheckpoints)
    .where(and(eq(syncCheckpoints.connectionId, connectionId), inArray(syncCheckpoints.kind, [kind, ...(scope === 'personal' ? [] : [readAllKind(scope)])])));
  const checkpoint = saved.find(row => row.kind === kind), readAll = saved.find(row => row.kind !== kind)?.completedAt;
  let scanId = checkpoint?.scanId ?? crypto.randomUUID();
  const accessContext={adapter,connection,instance};
  let inventoryProof=featureConfig.features.screen&&!changes&&!seed&&scope!=='personal'&&full?await captureScreenAccessProof(accessContext):null;
  let libraryIndex=0,libraryCompleted=0,libraryTotal:number|null=null;
  // Once a page of a library differs from its count, every page after it is counted anew too.
  let libraryAnew=false;
  let offset = 0;
  if (checkpoint?.scanId && checkpoint.cursor) {
    if (scope === 'personal') {
      const cursor = v.parse(v.object({filter: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(3)), offset: v.pipe(v.number(), v.integer(), v.minValue(0))}), JSON.parse(checkpoint.cursor));
      filterIndex = cursor.filter; offset = cursor.offset;
    } else if(checkpoint.cursor.startsWith('{')) {
      const cursor=v.parse(v.object({libraryIndex:v.pipe(v.number(),v.integer(),v.minValue(0)),offset:v.pipe(v.number(),v.integer(),v.minValue(0)),
        completed:v.pipe(v.number(),v.integer(),v.minValue(0)),total:v.nullable(v.pipe(v.number(),v.integer(),v.minValue(0))),anew:v.optional(v.boolean(),true),proof:v.unknown()}),JSON.parse(checkpoint.cursor));
      if(!inventoryProof||!sameScreenAccessProof(cursor.proof as ScreenAccessProof,inventoryProof)) {
        await db.update(syncCheckpoints).set({cursor:null,scanId:null,completedAt:null,updatedAt:new Date()}).where(and(eq(syncCheckpoints.connectionId,connectionId),eq(syncCheckpoints.kind,kind)));
        throw new Error('Jellyfin library permissions changed during the census.');
      }
      libraryIndex=cursor.libraryIndex;libraryCompleted=cursor.completed;libraryTotal=cursor.total;offset=cursor.offset;libraryAnew=offset>0&&cursor.anew;
    } else {
      offset = Number(checkpoint.cursor);
      // Finish a pre-existing global traversal; the next full pass establishes per-library provenance.
      inventoryProof=null;
    }
  }
  if (!Number.isSafeInteger(offset) || offset < 0) offset = 0;
  const previousScan = instance.settings.libraryScan as Record<string, unknown> | undefined;
  const completedAt =
    checkpoint?.completedAt?.getTime() ??
    Math.max(
      Date.parse(String(previousScan?.fullCompletedAt ?? '')) || 0,
      Date.parse(String(previousScan?.recentCompletedAt ?? '')) || 0
    );
  const since = !full && completedAt ? new Date(completedAt - 60000).toISOString() : undefined;
  const parsedProgress = v.safeParse(jellyfinScanProgressSchema, changes ? undefined : scope === 'library' ? previousScan : connection.settings[progressKey]);
  const scanProgress = parsedProgress.success ? parsedProgress.output : undefined;
  const resetId=scope==='user'&&typeof connection.settings.userSyncResetId==='string'?connection.settings.userSyncResetId:undefined;
  const retainedStart=scanProgress?.featureSignature!==featureSignature||scope==='user'&&scanProgress?.resetId!==resetId?undefined:scanProgress?.startedAt;
  const startedAt = checkpoint?.scanId===scanProgress?.scanId && retainedStart && Number.isFinite(Date.parse(retainedStart)) ? retainedStart : new Date().toISOString();
  // If progress no longer belongs to this checkpoint, restart rather than skip changed pages.
  if(startedAt!==retainedStart){offset=0;filterIndex=0;libraryIndex=0;libraryCompleted=0;libraryTotal=null;libraryAnew=false;if(checkpoint?.scanId)scanId=crypto.randomUUID();}
  const resume = checkpoint?.scanId === scanProgress?.scanId && startedAt === retainedStart &&
    (scope === 'library' || scanProgress?.accountGeneration === connection.accountGeneration) ? scanProgress : undefined;
  let phase: JellyfinScanProgress['phase'] = resume?.phase ?? (scope === 'personal' ? filterPhases[filterIndex] ?? 'reconciling' : 'scanning');
  // The durable cursor may commit just before the progress label. A finished
  // filter union must never resume as an unfiltered whole-library request.
  if (scope === 'personal' && filterIndex === filters.length && filterPhases.includes(phase as typeof filterPhases[number])) phase = 'reconciling';
  // Jellyfin says which items were saved since Coast last read them. Now and then all are read anyway.
  const wholeScan = full && !changes && !seed && scope !== 'personal';
  const everything = resume ? resume.everything === true : wholeScan && (!readAll || Date.now() - readAll.getTime() > READ_ALL_DAYS * 86_400_000);
  async function report(processed: number, total: number | null, nextPhase: JellyfinScanProgress['phase'] = 'scanning',
    details: Pick<JellyfinScanProgress, 'playbackCursor' | 'readingOffset' | 'musicOffset' | 'musicFilter' | 'musicPlaybackCursor' | 'traversalTotal' | 'stageProcessed' | 'stageTotal' | 'finalizationPhase' | 'finalizationCursor' | 'finalizationCategory'> = {}, store: Pick<Database,'update'> = db) {
    phase = nextPhase;
    const progress = { featureSignature, everything, processed, total, phase, startedAt, scanId, accountGeneration: connection.accountGeneration, resetId, ...details };
    if (scope === 'library')
      await store
        .update(providerInstances)
        .set({
          settings: sql`jsonb_set(${providerInstances.settings}, '{libraryScan}', coalesce(${providerInstances.settings}->'libraryScan', '{}'::jsonb) || ${progress}::jsonb, true)`,
        })
        .where(eq(providerInstances.id, instance.id));
    else
      await store
        .update(providerConnections)
        .set({
          settings: sql`jsonb_set(${providerConnections.settings}, ARRAY[${progressKey}]::text[], ${progress}::jsonb, true)`,
        })
        .where(
          and(eq(providerConnections.id, connectionId), eq(providerConnections.userId, userId), eq(providerConnections.accountGeneration, connection.accountGeneration))
        );
  }
  // Mark traversal before its first remote request. An interrupted first page
  // cannot leave earlier negative observations looking like current coverage.
  const screenCursor=(nextOffset:number)=>inventoryProof?JSON.stringify({libraryIndex,offset:nextOffset,completed:libraryCompleted,total:libraryTotal,anew:libraryAnew,proof:inventoryProof}):String(nextOffset);
  const initialCursor=scope === 'personal' ? JSON.stringify({filter:filterIndex,offset}) : screenCursor(offset);
  if(!changes&&!seed)await db.transaction(async tx=>{
    await ensureConnected(tx,true);
    await tx.insert(syncCheckpoints).values({connectionId,kind,cursor:initialCursor,scanId,updatedAt:new Date()})
      .onConflictDoUpdate({target:[syncCheckpoints.connectionId,syncCheckpoints.kind],set:{cursor:initialCursor,scanId,updatedAt:new Date()}});
  });
  if (phase === 'complete') phase = scope === 'personal' ? 'watched' : 'scanning';
  if(!changes&&!seed)await report(resume?.processed ?? offset, resume?.total ?? null, phase, {
    readingOffset:resume?.readingOffset, playbackCursor: resume?.playbackCursor, musicOffset: resume?.musicOffset, musicFilter: resume?.musicFilter,
    musicPlaybackCursor:resume?.musicPlaybackCursor, traversalTotal:resume?.traversalTotal,
    stageProcessed: resume?.stageProcessed, stageTotal: resume?.stageTotal,
    finalizationPhase:resume?.finalizationPhase,finalizationCursor:resume?.finalizationCursor,finalizationCategory:resume?.finalizationCategory,
  });
  const visited = new Map<string, string>();
  const hydratedItems = new Map<string, AvailableItem>();
  const hierarchyItems = new Map<string, AvailableItem | null>();
  const missingItems = new Map<string,string>();
  const orderConflicts = new Map<string,string>();
  const identityConflicts = new Map<string, VerifiedChild>();
  const evidenceHashes=new Map<string,string>();
  const verifiedAliases=new Map<string,string>();
  const unmappedIssues = new Map<string, typeof jellyfinCatalogueIssues.$inferInsert>();
  const listedItems = new Set<string>();
  // Per-member scans verify shared mappings in batches. Their cast, plots and artwork stay in the catalogue.
  const addedDate = sql<string | null>`${providerItems.snapshot}->>'addedAt'`;
  const knownColumns = {
    providerItem:{id:providerItems.id,externalId:providerItems.externalId,addedAt:addedDate,
      libraryVersion: sql<string | null>`${providerItems.snapshot}->>'libraryVersion'`,
      libraryHash: scope === 'library' ? sql<string | null>`case when exists (
        select 1 from metadata_snapshots m where m.media_id=${media.id} and m.instance_id=${providerItems.instanceId}
          and m.provider='jellyfin' and m.raw->>'externalId'=${providerItems.externalId}
      ) and exists (
        select 1 from external_ids e where e.media_id=${media.id} and e.provider=${'jellyfin:'+instance.id}
          and e.external_id=${providerItems.externalId} and e.media_kind=${media.kind}
      ) then ${providerItems.snapshot}->>'libraryHash' end` : sql<null>`null`,
      catalogueMatch:sql<string | null>`${providerItems.snapshot}->>'catalogueMatch'`,
      cataloguePlacement:sql<string | null>`${providerItems.snapshot}->>'cataloguePlacement'`},
    saved:{id:media.id,title:media.title,catalogueExcluded:media.catalogueExcluded},
    episodePlacement: sql<string | null>`case when ${media.kind}='episode' then ${episodePlacement(sql`${media.id}`)} end` };
  const sharedMappings = () => db.select(knownColumns).from(providerItems).innerJoin(media,eq(media.id,providerItems.mediaId));
  const knownItems = new Map<string,Awaited<ReturnType<typeof sharedMappings>>[number]>();
  // Cache misses as well as hits. A page is already an authenticated list of IDs.
  const lookedUp = new Set<string>();
  async function loadMappings(items: AvailableItem[]) {
    knownItems.clear();
    lookedUp.clear();
    pageItems = items;
    for (const item of items) lookedUp.add(item.id);
    if (!lookedUp.size) return;
    const mapped = await sharedMappings().where(and(eq(providerItems.instanceId, instance.id),
      inArray(providerItems.externalId, [...lookedUp])));
    for (const row of mapped) knownItems.set(row.providerItem.externalId, row);
    if (scope === 'library') await prepareMappings(items);
    else if (!changes && !seed) {
      const existing = items.filter(item=>knownItems.has(item.id) && (item.kind==='movie' || item.kind==='show'));
      await prepareMappings(existing,undefined,'existing');
    }
  }
  async function prepareMappings(items:AvailableItem[], evidence?: ReadonlyMap<string, VerifiedChild>,
    mode: 'library'|'member'|'existing' = scope==='library' ? 'library' : 'member') {
    const eligible = items.filter(item => !knownItems.get(item.id)?.providerItem.catalogueMatch &&
      (evidence?.has(item.id) || (item.kind!=='season' && /^\d+$/.test(item.metadata.externalIds?.tmdb??''))));
    if (eligible.length<2) return;
    const linked = await db.transaction(async tx=>{
      await ensureConnected(tx,true);
      return linkCataloguePage(tx,instance.id,eligible,mode, !changes && !seed ? listedItems : undefined, evidence);
    });
    if (!linked.length) return;
    const saved = await sharedMappings().where(and(eq(providerItems.instanceId, instance.id),
      inArray(providerItems.externalId,linked)));
    for (const row of saved) knownItems.set(row.providerItem.externalId,row);
  }
  const libraryTouches = new Map<string, {hash: string; version?: string}>();
  const pendingAvailability = new Map<string, typeof availability.$inferInsert>();
  const pendingAddedDates = new Map<string, string>();
  const availableTitles = new Map<string, string>();
  const expectedMembers = new Map<string, number>();
  const matchCatalogue = createTmdbCatalogueMatcher(undefined, { reuseDirectSeasons: userScope && !changes && !seed });
  async function ensureConnected(store: Pick<Database, 'select'> = db, lock = false) {
    const query = store
      .select({ settings: providerConnections.settings, signature,
        lease: lock ? sql<boolean>`true` : jobLeaseValidSql() })
      .from(providerConnections)
      .innerJoin(users, eq(users.id, providerConnections.userId))
      .innerJoin(providerInstances, eq(providerInstances.id, providerConnections.instanceId))
      .where(
        and(
          eq(providerConnections.id, connectionId),
          eq(providerConnections.userId, userId),
          eq(providerConnections.externalUserId, connection.externalUserId!),
          eq(providerConnections.accountGeneration, connection.accountGeneration),
          eq(providerConnections.status, 'connected'),
          eq(users.disabled, false),
          eq(providerInstances.enabled, true)
        )
      );
    // Protect account/generation changes without blocking the FK key-share lock
    // of a concurrent intent/outbox insert. FOR UPDATE formed a lock cycle with
    // finalization waiting on that writer's intent row.
    const [current] = await (lock ? query.for('no key update', {of: providerConnections}) : query);
    if (!current) throw new PermanentActionError('The connected account changed during this task.');
    if(current.signature!==featureSignature)throw new JobYield();
    if(scope==='user'&&!changes&&current.settings.userSyncResetId!==resetId)throw new JobYield();
    if (!current.lease) throw new JobYield();
    if (lock) await assertJobLease(store,true);
    return current;
  }
  let importPlayback = connection.settings.importPlayback !== false;
  async function readHierarchyItem(id: string) {
    const loaded = hydratedItems.get(id) ?? hierarchyItems.get(id);
    if (loaded !== undefined) return loaded;
    const item = await adapter.itemIfAvailable(connection.externalUserId!, id);
    hierarchyItems.set(id, item);
    return item;
  }
  type ParentLookup = ReturnType<typeof pageParentLookup>;
  async function prepareMemberMappings(items:AvailableItem[], lookup?:ParentLookup) {
    if (changes || seed || items.length < 2 || !lookup) return prepareMappings(items);
    const evidence = new Map<string, VerifiedChild>();
    const pending = items.filter(item => !knownItems.has(item.id) && hydratedItems.has(item.id) &&
      item.showId && (item.kind === 'season' || (item.kind === 'episode' && !item.metadata.externalIds?.tmdb)));
    if (pending.length) {
      // Resolve page parents once before starting independent metadata
      // reads. The writer verifies all ownership and placement again.
      const parents = new Map<string, VerifiedChild>();
      for (const source of new Set(pending.map(item => item.showId!))) {
        const parent = await lookup(source);
        if (parent) parents.set(source, parent);
      }
      // Bound each season group and its independent external-ID lookups.
      // Keep all evidence private to this authenticated page.
      const size = tmdbReadConcurrency * 4;
      for (let start=0; start<pending.length; start+=size) {
        const slots = await mapConcurrent(pending.slice(start,start+size), tmdbReadConcurrency, async item => {
          const parent = parents.get(item.showId!);
          if (!parent) return;
          if (item.kind === 'season') {
            if (Number.isSafeInteger(item.seasonNumber) && item.seasonNumber! >= 0) evidence.set(item.id,parent);
            return;
          }
          const alias=verifiedAliases.get(item.id);
          if(alias){
            evidence.set(item.id,{...parent,alias});
            return;
          }
          return await matchCatalogue.verifySlot(item, parent.tmdbId);
        });
        const checked=slots.filter(value=>value!==undefined);
        const confirmed=new Set(await matchCatalogue.confirmSlots(checked));
        for(const result of checked){
          const {item,slot,season}=result;
          const parent=parents.get(item.showId!)!;
          if(confirmed.has(result))evidence.set(item.id,{...parent,slot,season});
          // A completed identity check already rejected this slot. Repeating
          // it after a large page can evict and refetch both external IDs.
          else identityConflicts.set(item.id,parent);
        }
      }
    }
    await prepareMappings(items, evidence);
    // Group remaining direct claims only for stable off-page show mappings.
    // This negative evidence never creates a mapping or grants access.
    const claims = [];
    for (const item of items) {
      const claim = item.metadata.externalIds?.tmdb;
      if (item.kind!=='episode' || knownItems.has(item.id) || !item.showId || !claim ||
          !Number.isSafeInteger(item.seasonNumber) || !Number.isSafeInteger(item.episodeNumber) ||
          item.seasonNumber!<0 || item.episodeNumber!<0 || item.seasonNumber!>2147483647 || item.episodeNumber!>2147483647) continue;
      const parent = await lookup(item.showId);
      if (parent) claims.push({id:item.id,claim,parent:parent.showId,season:item.seasonNumber!,episode:item.episodeNumber!});
    }
    const rejected = new Set((await misplacedEpisodes(claims)).map(row=>row.id));
    for (const row of claims) if (rejected.has(row.id)) orderConflicts.set(row.id,row.parent);
  }
  // The other episodes of a season on the same page help to tell which show it is, and are then looked at again.
  let pageItems: AvailableItem[] = [];
  const looked = new Set<string>();
  async function discoverPart(item: AvailableItem, root: Place, reason: string, lookup?: ParentLookup) {
    if (item.kind !== 'episode' || root.seasonNumber < 1 || !['missing-tmdb-season', 'episode-order'].includes(reason)) return false;
    const key = `${root.showId}:${root.seasonNumber}`;
    if (looked.has(key)) return false;
    looked.add(key);
    const season = [item, ...pageItems.filter(other => other.id !== item.id && other.showId === item.showId && other.seasonNumber === item.seasonNumber)
      .map(other => hydratedItems.get(other.id) ?? other)];
    const library = season.flatMap(({ kind, episodeNumber, metadata }) => kind === 'episode' && episodeNumber
      ? [{ number: episodeNumber, imdb: metadata.externalIds?.imdb, tvdb: metadata.externalIds?.tvdb, aired: metadata.releaseDate }] : []);
    if (!await matchCatalogue.discover(root, library, season.find(({ kind }) => kind === 'season')?.metadata.title)) return false;
    for (const other of season) if (other.id !== item.id && missingItems.delete(other.id)) {
      unmappedIssues.delete(other.id); orderConflicts.delete(other.id); identityConflicts.delete(other.id);
      await importItem(other, new Set(), lookup);
    }
    return true;
  }
  const settled = (item: AvailableItem, known = knownItems.get(item.id)) => known && !known.saved.catalogueExcluded && known.providerItem.catalogueMatch === jellyfinCatalogueIdentity(item)
    && (item.kind !== 'episode' || (known.episodePlacement !== null && known.providerItem.cataloguePlacement === known.episodePlacement));
  const importItem = async (item: AvailableItem, ancestry = new Set<string>(), lookup?: ParentLookup): Promise<string | null> => {
    if (missingItems.has(item.id)) return null;
    if (visited.has(item.id)) return visited.get(item.id)!;
    if (ancestry.has(item.id)) throw new Error('Jellyfin returned a cyclic media hierarchy.');
    ancestry.add(item.id);
    const [known] = lookedUp.has(item.id)
      ? [knownItems.get(item.id)]
      : await sharedMappings()
        .where(and(eq(providerItems.instanceId, instance.id), eq(providerItems.externalId, item.id))).limit(1);
    if (userScope && !known) {
      const detail = hydratedItems.get(item.id) ?? await adapter.itemIfAvailable(connection.externalUserId!, item.id);
      if (!detail) return null;
      item = detail;
    }
    const identity = jellyfinCatalogueIdentity(item), verified = known && settled(item, known);
    let pageParent: Awaited<ReturnType<ParentLookup>>, rootId: string | undefined;
    const recordIssue = async (reason: string) => {
      missingItems.set(item.id,reason);
      const values = { ...catalogueIssue(instance.id, item, reason), showId: rootId ?? pageParent?.showId ?? null };
      const hash=evidenceHashes.get(item.id);
      const cacheable=hash&&['episode-identity','missing-tmdb-season','missing-tmdb-episode',
        'missing-tmdb-title','conflicting-ids'].includes(reason);
      const kept={resolutionHash:cacheable?hash:null,retryAt:cacheable?new Date(Date.now()+86400000):null};
      // An unmapped item has no existing access or catalogue state to invalidate.
      if (!known) {
        unmappedIssues.set(item.id,{...values,...kept});
        return null;
      }
      await db.transaction(async tx => {
        await ensureConnected(tx, true);
        await lockJellyfinItem(tx, instance.id, item.id, pageParent);
        await tx.insert(jellyfinCatalogueIssues).values({...values,...kept}).onConflictDoUpdate({
          target: [jellyfinCatalogueIssues.instanceId, jellyfinCatalogueIssues.externalId],
          set: {...values,...kept},
        });
        await tx.update(providerItems).set({ snapshot: sql`${providerItems.snapshot} - 'catalogueMatch' - 'screenAccess'` })
          .where(eq(providerItems.id, known.providerItem.id));
        await tx.update(availability).set({ state: 'unavailable', verifiedAt: new Date(), source: sql`${availability.source} || ${moved}` })
          .where(and(eq(availability.providerItemId, known.providerItem.id), eq(availability.state, 'available')));
        if (reason !== 'tmdb-unconfigured') {
          const [excluded] = await tx.update(media).set({ catalogueExcluded: true }).where(and(eq(media.id, known.saved.id),
            eq(media.catalogueExcluded, false),
            sql`not exists (select 1 from metadata_snapshots m where m.media_id=${known.saved.id}
              and m.provider='tmdb' and m.raw ? 'externalId')`,
            sql`not exists (select 1 from provider_items p where p.media_id=${known.saved.id} and p.snapshot ? 'catalogueMatch')`))
            .returning({ id: media.id, kind: media.kind });
          if (excluded?.kind === 'episode') await refreshEpisodeMembership(tx, excluded.id);
        }
      });
      return null;
    };
    let catalogueParent: Place | undefined, root: Place | undefined;
    if (!verified && (item.kind === 'episode' || item.kind === 'season')) {
      let sourceShowId = item.showId;
      let sourceSeason: AvailableItem | undefined;
      if (!sourceShowId && item.parentId) {
        const directParent = await readHierarchyItem(item.parentId);
        if (directParent?.kind === 'show') sourceShowId = directParent.id;
        if (directParent?.kind === 'season') {
          sourceSeason = directParent;
          sourceShowId = directParent.showId;
          if (!sourceShowId && directParent.parentId) {
            const grandparent = await readHierarchyItem(directParent.parentId);
            if (grandparent?.kind === 'show') sourceShowId = grandparent.id;
          }
        }
      }
      if (!sourceShowId || (!known && missingItems.has(sourceShowId))) return recordIssue('missing-show');
      pageParent = item.showId && lookup ? await lookup(item.showId) : undefined;
      const rejected=identityConflicts.get(item.id);
      if (!known && rejected && pageParent && rejected.source===pageParent.source &&
          rejected.showId===pageParent.showId && rejected.tmdbId===pageParent.tmdbId)
        return recordIssue('episode-identity');
      if (!known && pageParent && orderConflicts.get(item.id)===pageParent.showId) return recordIssue('episode-order');
      const [parent] = pageParent ? [{mediaId:pageParent.showId,tmdbId:pageParent.tmdbId}] : await db.select({
        mediaId: providerItems.mediaId,
        tmdbId: sql<string | null>`provider_items.snapshot->'externalIds'->>'tmdb'`,
      }).from(providerItems).innerJoin(media, eq(media.id, providerItems.mediaId))
        .where(and(eq(providerItems.instanceId, instance.id), eq(providerItems.externalId, sourceShowId),
          eq(providerItems.kind, 'show'), eq(media.catalogueExcluded, false), sql`${providerItems.snapshot} ? 'catalogueMatch'`))
        .limit(1);
      const parentItem = parent ? null : await readHierarchyItem(sourceShowId);
      const showId = parent?.mediaId ?? (parentItem?.kind === 'show' ? await importItem(parentItem, ancestry) : null);
      if (!showId) return recordIssue('missing-show');
      const tmdbId = pageParent?.tmdbId ?? await tmdbShowIdentity(showId, parent?.tmdbId ?? parentItem?.metadata.externalIds?.tmdb);
      if (!tmdbId) return recordIssue('missing-show');
      rootId = showId;
      if (item.seasonNumber === undefined) return recordIssue('missing-number');
      root = { showId, tmdbId, seasonNumber: item.seasonNumber };
      catalogueParent = await linkedPlace(showId, item.seasonNumber) ?? root;
      if (sourceSeason) await importItem(sourceSeason, ancestry);
    }
    let match = verified ? { saved: known.saved, tmdbTitle: undefined } : await matchCatalogue(item, catalogueParent);
    if ('reason' in match && root && catalogueParent === root && await discoverPart(item, root, match.reason, lookup)) {
      catalogueParent = await linkedPlace(root.showId, root.seasonNumber);
      match = await matchCatalogue(item, catalogueParent);
    }
    if ('reason' in match) return recordIssue(match.reason);
    const { saved } = match;
    const libraryHash = scope === 'library' && item.known ? known?.providerItem.libraryHash : preparePresentation(item,instance.id,scope==='library');
    if (verified && libraryHash && known.providerItem.libraryHash === libraryHash) {
      // Nothing about it is new, so nothing is written either: every write also tells all open pages to look again.
      if (!item.known) libraryTouches.set(known.providerItem.id, {hash: libraryHash, version: known.providerItem.libraryVersion === item.version ? undefined : item.version});
      if (item.expectedMembers !== undefined) expectedMembers.set(known.providerItem.id, item.expectedMembers);
      visited.set(item.id, saved.id);
      return saved.id;
    }
    const providerItem = verified && scope !== 'library' ? known.providerItem : await db.transaction(async tx => {
      await ensureConnected(tx, true);
      const placement = await lockJellyfinItem(tx, instance.id, item.id, pageParent,
        item.kind === 'episode' && !verified ? saved.id : undefined);
      const snapshot = { ...item.metadata, addedAt: item.addedAt, catalogueMatch: identity, libraryHash,
        libraryVersion: scope === 'library' ? item.version : undefined,
        cataloguePlacement: verified ? known.episodePlacement : placement };
      const [linked] = await tx.insert(providerItems).values({
        instanceId: instance.id, externalId: item.id, kind: item.kind, mediaId: saved.id, snapshot, lastSeenAt: new Date(),
      }).onConflictDoUpdate({
        target: [providerItems.instanceId, providerItems.externalId],
        set: { mediaId: saved.id, snapshot: sql`${snapshot}::jsonb ||
          case when ${!item.addedAt} and ${providerItems.snapshot} ? 'addedAt' then jsonb_build_object('addedAt',${providerItems.snapshot}->'addedAt') else '{}'::jsonb end ||
          case when ${item.access?.locationType==='FileSystem'&&(item.access?.sourceType==null||item.access.sourceType==='Library')} and ${providerItems.snapshot}->'screenAccess' is not null then jsonb_build_object('screenAccess',${providerItems.snapshot}->'screenAccess') else '{}'::jsonb end`,
          lastSeenAt: new Date() },
      }).returning({id:providerItems.id,addedAt:addedDate});
      await tx.update(availability).set({ state: 'unavailable', source: sql`${availability.source} || ${moved}` }).where(and(
        eq(availability.providerItemId, linked.id), ne(availability.mediaId, saved.id), eq(availability.state, 'available')));
      await tx.insert(externalIds).values({ mediaId: saved.id, provider: `jellyfin:${instance.id}`,
        externalId: item.id, mediaKind: item.kind }).onConflictDoUpdate({
        target: [externalIds.provider, externalIds.externalId, externalIds.mediaKind], set: { mediaId: saved.id },
      });
      // Store presentation data independently from TMDB identity and episode placement.
      if (scope === 'library' || !known)
        await ingestMetadata({ ...item.metadata, tasteFeatures: await copiesTags(tx, instance.id, saved.id, item), externalIds: undefined }, { mediaId: saved.id, instanceId: instance.id, identitiesLocked: true }, tx);
      if (match.tmdbTitle) {
        const values = catalogueIssue(instance.id, item, 'episode-title', match.tmdbTitle);
        await tx.insert(jellyfinCatalogueIssues).values(values).onConflictDoUpdate({
          target: [jellyfinCatalogueIssues.instanceId, jellyfinCatalogueIssues.externalId], set: values,
        });
      } else if (!verified) {
        await tx.delete(jellyfinCatalogueIssues).where(and(eq(jellyfinCatalogueIssues.instanceId, instance.id), eq(jellyfinCatalogueIssues.externalId, item.id)));
      }
      return linked;
    });
    visited.set(item.id, saved.id);
    if (scope === 'library' && item.expectedMembers !== undefined) expectedMembers.set(providerItem.id, item.expectedMembers);
    if (scope === 'library') return saved.id;
    if (known && item.addedAt && providerItem.addedAt !== item.addedAt) {
      pendingAddedDates.set(providerItem.id, item.addedAt);
    }
    const virtual = (item.kind === 'movie' || item.kind === 'episode') && item.access?.locationType === 'Virtual';
    if (!virtual) availableTitles.set(saved.id, saved.title);
    const sources = item.sources.length
      ? item.sources
      : [
          {
            id: 'default',
            name: 'Original',
            container: undefined,
            bitrate: undefined,
            durationSeconds: item.metadata.runtimeMinutes
              ? item.metadata.runtimeMinutes * 60
              : undefined,
            streams: [],
            raw: {} as Record<string, unknown>,
          },
        ];
    for (const source of sources) {
      const video = source.streams.find((s) => s.type === 'Video'),
        audio = source.streams.find((s) => s.type === 'Audio');
      const videoItem = item.kind === 'movie' || item.kind === 'episode';
      const playbackState = videoItem && (item.emptyPlaybackSources || Array.isArray(source.raw?.MediaStreams)) ?
        video ? 'ready' : 'pending' : undefined;
      const data = {
        userId,
        connectionId,
        providerItemId: providerItem.id,
        mediaId: saved.id,
        sourceId: source.id,
        edition: source.name,
        container: source.container,
        videoCodec: video?.codec,
        audioCodec: audio?.codec,
        bitrate: source.bitrate,
        width: video?.width,
        height: video?.height,
        durationSeconds: source.durationSeconds,
        source: { ...source.raw,
          coastArtworkAccess: instance.serverIdentity && item.access?.locationType === 'FileSystem' &&
            (item.access.sourceType == null || item.access.sourceType === 'Library')
            ? {generation:connection.accountGeneration, server:instance.serverIdentity} : null,
          ...(playbackState ? {coastPlaybackState:playbackState} : {}), ...(userScope ? {coastUserData:item.userData??null,coastMembershipCount:item.expectedMembers??null,coastReadStage:scope==='personal'?String(filterIndex):'user',coastListed:listedItems.has(item.id),coastVersion:item.version??null} : {}) },
        state: virtual ? 'unavailable' as const : 'available' as const,
        verifiedAt: new Date(),
        scanId,
      };
      pendingAvailability.set(`${providerItem.id}:${source.id}`, data);
    }

    return saved.id;
  };
  /** Shows on this page that are linked by the identity they still have. */
  const settledShows = (page:AvailableItem[]) => new Set(page.filter(item => item.kind === 'show' &&
    knownItems.get(item.id)?.providerItem.catalogueMatch === jellyfinCatalogueIdentity(item)).map(item=>item.id));
  /** A miss is kept for a day, for as long as the item, its place and TMDB's guide stay the same.
   * Changed items often come back unchanged where it matters, for every account in turn. */
  async function reuseMisses(unlinked:AvailableItem[], page:AvailableItem[]) {
    if (!unlinked.length) return;
    const found = [...await unresolvedRoots(instance.id,unlinked),
      ...await childEvidence(instance.id,unlinked,pageParentLookup(instance.id,page,undefined,settledShows(page)))];
    for (const row of found) {
      evidenceHashes.set(row.id,row.hash);
      if (row.reason && !('alias' in row && row.alias)) missingItems.set(row.id,row.reason);
    }
  }
  /** The same for those that were linked and lost their match. The first look took their access away for
   * everyone, so the next account has nothing left to do for them, and needn't ask TMDB again. */
  async function reuseLapses(page:AvailableItem[]) {
    const lapsed = page.filter(item => (item.kind === 'episode' || item.kind === 'season') && !missingItems.has(item.id) &&
      knownItems.has(item.id) && !knownItems.get(item.id)!.providerItem.catalogueMatch);
    if (!lapsed.length) return;
    for (const row of await childEvidence(instance.id,lapsed,pageParentLookup(instance.id,page,undefined,settledShows(page)),true)) {
      evidenceHashes.set(row.id,row.hash);
      if (row.reason && !row.alias) missingItems.set(row.id,row.reason);
    }
  }
  async function flushPage() {
    const ids = [...availableTitles.keys()];
    // Access is granted only for items returned by this user's authenticated page.
    // Keep editions distinct, and deduplicate repeated source IDs before the upsert.
    const previous = ids.length ? await db.select({id: availability.mediaId}).from(availability)
      .where(and(eq(availability.userId, userId), inArray(availability.mediaId, ids), eq(availability.state, 'available'))) : [];
    const previouslyAvailable = new Set(previous.map(row => row.id));
    const rows = [...pendingAvailability.values()];
    const virtualItems = [...new Set(rows.filter(row => row.state === 'unavailable').map(row => row.providerItemId))];
    await db.transaction(async tx => {
    await ensureConnected(tx, true);
    if (unmappedIssues.size) await saveUnmappedIssues(tx,instance.id,[...unmappedIssues.values()]);
    if (libraryTouches.size) await tx.execute(sql`
      update provider_items pi set last_seen_at=now(),
        snapshot=case when t.version is null then pi.snapshot else pi.snapshot || jsonb_build_object('libraryVersion',t.version) end
      from jsonb_to_recordset(${JSON.stringify([...libraryTouches].map(([id, touch]) => ({id, ...touch})))}::text::jsonb) t(id uuid,hash text,version text)
      where pi.id=t.id and pi.instance_id=${instance.id} and pi.snapshot->>'libraryHash'=t.hash`);
    await saveJellyfinAddedDates(tx, pendingAddedDates);
    if (virtualItems.length) await tx.update(availability).set({ state: 'unavailable', verifiedAt: new Date() })
      .where(and(eq(availability.userId, userId), eq(availability.connectionId, connectionId),
        inArray(availability.providerItemId, virtualItems), eq(availability.state, 'available')));
    for (let index = 0; index < rows.length; index += 500) {
      await tx.insert(availability).values(rows.slice(index, index + 500)).onConflictDoUpdate({
        target: [availability.userId, availability.connectionId, availability.providerItemId, availability.sourceId],
        set: {
          mediaId: sql`excluded.media_id`, edition: sql`excluded.edition`, container: sql`excluded.container`,
          videoCodec: sql`excluded.video_codec`, audioCodec: sql`excluded.audio_codec`, bitrate: sql`excluded.bitrate`,
          width: sql`excluded.width`, height: sql`excluded.height`, durationSeconds: sql`excluded.duration_seconds`,
          source: sql`excluded.source || case
            when excluded.media_id=${availability.mediaId}
              and (excluded.source->'MediaStreams') is not distinct from (${availability.source}->'MediaStreams')
            then jsonb_strip_nulls(jsonb_build_object(
              'coastPlaybackState', case when ${availability.source}->>'coastPlaybackState'='pending' then 'pending' end,
              'coastPlaybackProbedAt', ${availability.source}->'coastPlaybackProbedAt'
            ))
            else '{}'::jsonb end`,
          state: sql`excluded.state`, verifiedAt: sql`excluded.verified_at`, scanId: sql`excluded.scan_id`,
        },
      });
    }
    if (expectedMembers.size) await tx.execute(sql`
      update provider_items pi set last_seen_at=now(),snapshot=pi.snapshot || jsonb_build_object('expectedMembers',counts.total,'membershipEvidence',jsonb_build_object('connectionId',${connectionId}::text,'accountGeneration',${connection.accountGeneration}::text,'scope','user-visible','observedAt',${startedAt}::text))
      from (values ${sql.join([...expectedMembers].map(([id, count]) => sql`(${id}::uuid,${count}::integer)`), sql`,`)}) as counts(id,total)
      where pi.id=counts.id and pi.instance_id=${instance.id} and (pi.snapshot->'expectedMembers' is distinct from to_jsonb(counts.total)
        or pi.snapshot->'membershipEvidence'->>'connectionId' is distinct from ${connectionId}::text
        or pi.snapshot->'membershipEvidence'->>'accountGeneration' is distinct from ${connection.accountGeneration}::text)`);
    });
    const newlyAvailable = ids.filter(id => !previouslyAvailable.has(id));
    const savedTitles = newlyAvailable.length ? await db.select({id: trackingState.mediaId}).from(trackingState)
      .where(and(eq(trackingState.userId, userId), inArray(trackingState.mediaId, newlyAvailable), eq(trackingState.watchlist, true), sql`not exists (
        select 1 from media_requests request join provider_instances seerr on seerr.id = request.instance_id
        where request.user_id = ${userId} and request.media_id = ${trackingState.mediaId} and seerr.linked_media_instance_id = ${instance.id}
          and request.state in ('pending', 'approved', 'processing', 'available'))`)) : [];
    await notifyMany(savedTitles.map(({id}) => ({
      userId, kind: 'availability', title: `${availableTitles.get(id)} was added to your library`,
      body: 'Jellyfin added a title from your watchlist.', sourceKey: `available:${id}`,
      data: {actorId: userId, subjectId: id, workId: id, destination: `/media/${id}`},
    })));
    unmappedIssues.clear();
    libraryTouches.clear();
    pendingAvailability.clear(); pendingAddedDates.clear(); availableTitles.clear(); expectedMembers.clear();
  }
  // A targeted page has the same permissions, conflict handling and eligibility
  // rules as a full scan. Only the full census can infer absent items.
  async function applyPlaybackPage(observed: JellyfinPlaybackObservation[]) {
    const { handled, favouriteOnly } = await applyJellyfinPlaybackBatch(userId, connectionId, connection.accountGeneration, observed);
    for(const row of observed) {
      if (handled.has(row.id)) continue;
      if ((await ensureConnected()).settings.importPlayback === false) return false;
      if (favouriteOnly.has(row.id)) {
        await reconcileProviderValue(userId,connectionId,row.id,'favourite',{value:row.favourite},
          {source:'jellyfin',accountGeneration:connection.accountGeneration});
        continue;
      }
      await importJellyfinPlayback(userId,connectionId,row.id,{
        kind:row.kind,metadata:{},sources:row.duration===null?[]:[{durationSeconds:row.duration}],
        userData:{played:row.played,favourite:row.favourite??undefined,positionSeconds:row.position,playCount:row.playCount,lastPlayedAt:row.lastPlayedAt??undefined},
      },connection.accountGeneration);
    }
    return true;
  }
  async function importMusic(saved:{workId:string},item:{id:string;kind:'album'|'track';favourite?:boolean;playCount:number;positionSeconds:number;durationSeconds:number}) {
    if(userScope && saved.workId && importPlayback){
          if(item.favourite!==undefined)await reconcileProviderValue(userId,connectionId,saved.workId,'favourite',{value:item.favourite},{source:'jellyfin',accountGeneration:connection.accountGeneration});
          if(item.kind==='track'){
            const count=Math.max(0,Math.min(item.playCount??0,10000));
            await reconcileProviderValue(userId,connectionId,saved.workId,'history',{value:count>0,playCount:count},{source:'jellyfin',accountGeneration:connection.accountGeneration,apply:async tx=>{
              const [baseline]=await tx.select().from(syncValues).where(and(eq(syncValues.connectionId,connectionId),eq(syncValues.mediaId,saved.workId!),eq(syncValues.category,'history')));
              const local=await localSyncValue(tx,userId,saved.workId!,'history');
              const observed=Number(baseline?.remote.importedPlayCount??baseline?.remote.playCount??local.playCount??0);
              return applyImportedMusicCount(tx,userId,saved.workId!,connection.syncAccountId??connectionId,observed,count);
            }});
            await reconcileProviderValue(userId,connectionId,saved.workId,'progress',{positionSeconds:Math.round((item.positionSeconds??0)*1000)/1000,durationSeconds:Math.round(item.durationSeconds??0)},{source:'jellyfin',accountGeneration:connection.accountGeneration});
          }
        }
  }
  // Like screen copies, accessible recordings/releases contribute one account
  // observation: favourite OR, maximum reported count, furthest resume position.
  async function reconcileMusicObservations(ids?:string[],after?:string|null){
    const observed=v.parse(v.array(v.object({id:v.pipe(v.string(),v.uuid()),kind:v.picklist(['album','track']),favourite:v.nullable(v.boolean()),
      playCount:v.number(),positionSeconds:v.number(),durationSeconds:v.number()})),await db.execute(sql`
      select a.media_id as id,w.kind,bool_or((a.source->'coastMusicData'->>'favourite')::boolean) as favourite,
        max((a.source->'coastMusicData'->>'playCount')::integer) as "playCount",
        max((a.source->'coastMusicData'->>'positionSeconds')::double precision) as "positionSeconds",
        coalesce(max(a.duration_seconds),0) as "durationSeconds"
      from availability a join works w on w.id=a.media_id
      where a.connection_id=${connectionId} and a.state='available' and w.kind in ('album','track')
        and a.source->>'coastMusicGeneration'=${connection.accountGeneration}
        and jsonb_typeof(a.source->'coastMusicData')='object'
        ${ids?sql`and a.media_id in (${sql.join(ids.map(id=>sql`${id}::uuid`),sql`,`)})`:sql`and (a.scan_id=${scanId}::uuid or a.verified_at>${startedAt}::timestamptz)`}
        ${after?sql`and a.media_id>${after}::uuid`:sql``}
      group by a.media_id,w.kind order by a.media_id limit 100`));
    const handled = await prepareMusicPlayback(userId,connectionId,connection.accountGeneration,observed);
    for(const row of observed){
      if(handled.has(row.id))continue;
      if((await ensureConnected()).settings.importPlayback===false)break;
      await importMusic({workId:row.id},{...row,id:row.id,favourite:row.favourite??undefined});
    }
    return observed;
  }
  async function validateStagePage(stage:string,page:{items:{id:string}[];total:number},at:number,expected:number|null){
    let changed=at>0&&(expected===null||page.total!==expected);
    if(!changed&&userScope&&at>0&&page.items.length){
      const repeated=await db.execute(sql`select a.id from availability a join provider_items pi on pi.id=a.provider_item_id
        where a.connection_id=${connectionId} and a.scan_id=${scanId}::uuid
        and replace(lower(pi.external_id),'-','') in (${sql.join(page.items.map(item=>sql`${jellyfinItemKey(item.id)}`),sql`,`)})
        and (${stage}='reading' or a.source->>'coastReadStage'=${stage}) limit 1`);
      changed=repeated.length>0;
    }
    if(changed){
      await db.transaction(async tx=>{
        await ensureConnected(tx,true);
        await tx.update(syncCheckpoints).set({cursor:null,scanId:null,completedAt:null,updatedAt:new Date()}).where(and(eq(syncCheckpoints.connectionId,connectionId),eq(syncCheckpoints.kind,kind)));
      });
      throw new Error('Jellyfin library changed during pagination.');
    }
  }
  if(changes){
    const items=featureConfig.features.screen?await adapter.items(connection.externalUserId!,changes.video):[];
    await loadMappings(items);
    if(userScope)await prepareMappings(items.filter(item=>!knownItems.has(item.id)));
    for(const item of items)hydratedItems.set(item.id,item);
    await reuseMisses(items.filter(item=>!knownItems.has(item.id)),items);
    await reuseLapses(items);
    // Only count requested items, not their recursively checked ancestors.
    let review = 0, missingShow = 0;
    for (const item of items) if (!await importItem(item)) {
      review++;
      if (missingItems.get(item.id) === 'missing-show') missingShow++;
    }
    for (const [errorCode,count] of [['jellyfin.item-missing-show-identity',missingShow],['jellyfin.catalogue-unmatched',review-missingShow]] as const)
      if (count) void logDiagnostic('warn','job.item-skipped',{provider:'jellyfin',jobKind:'jellyfin.delta',
        actionId:jobExecution.getStore()?.id,stage:'item-import',errorCode,count});
    const touched=[...visited.values()];
    const changedWorks=new Set(touched);
    const currentSources=[...pendingAvailability.values()];
    await flushPage();
    if(!userScope)await askMovedAgain(instance.id,{ids:changes.video});
    if(userScope&&currentSources.length)await db.transaction(async tx=>{
      await ensureConnected(tx,true);
      await tx.execute(sql`update availability a set state='unavailable',verified_at=now()
        where a.connection_id=${connectionId} and a.provider_item_id in (${sql.join([...new Set(currentSources.map(row=>row.providerItemId))].map(id=>sql`${id}::uuid`),sql`,`)})
        and not exists(select 1 from (values ${sql.join(currentSources.map(row=>sql`(${row.providerItemId}::uuid,${row.sourceId}::text)`),sql`,`)}) as present(item_id,source_id)
          where present.item_id=a.provider_item_id and present.source_id=a.source_id)`);
    });
    importPlayback=(await ensureConnected()).settings.importPlayback!==false;
    if(userScope && featureConfig.features.screen && changes.video.length){
      // A complete IDs lookup can confirm loss only for its requested IDs, not other titles.
      const missing=changes.video.filter(id=>!hydratedItems.has(id));
      if(missing.length)await db.transaction(async tx=>{
        await ensureConnected(tx,true);
        await tx.execute(sql`update availability a set state='unavailable',verified_at=now()
          from provider_items pi where a.provider_item_id=pi.id and pi.instance_id=${instance.id}
          and pi.external_id in (${sql.join(missing.map(id=>sql`${id}`),sql`,`)}) and a.connection_id=${connectionId}`);
      });
      if(importPlayback && touched.length){
        const observed=await db.execute<JellyfinPlaybackObservation>(sql`
          select a.media_id as id,m.kind,bool_or((a.source->'coastUserData'->>'played')::boolean) as played,
            bool_or((a.source->'coastUserData'->>'favourite')::boolean) as favourite,
            coalesce((array_agg((a.source->'coastUserData'->>'positionSeconds')::double precision order by
              case when (a.source->'coastUserData'->>'positionSeconds')::double precision>0 then 1 else 0 end desc,
              a.source->'coastUserData'->>'lastPlayedAt' desc nulls last,a.verified_at desc,a.provider_item_id))[1],0) as position,
            max((a.source->'coastUserData'->>'playCount')::integer) as "playCount",
            max(a.source->'coastUserData'->>'lastPlayedAt') as "lastPlayedAt",max(a.duration_seconds) as duration
          from availability a join media m on m.id=a.media_id where a.connection_id=${connectionId} and a.state='available'
          and a.media_id in (${sql.join(touched.map(id=>sql`${id}::uuid`),sql`,`)})
          and jsonb_typeof(a.source->'coastUserData')='object' group by a.media_id,m.kind`) as JellyfinPlaybackObservation[];
        for (let offset=0;offset<observed.length;offset+=100)
          if (!await applyPlaybackPage(observed.slice(offset,offset+100))) break;
      }
    }
    if(changes.music.length && featureConfig.experimentalMusic){
      const previous=await db.select({id:providerItems.mediaId}).from(providerItems).where(and(eq(providerItems.instanceId,instance.id),
        sql`replace(lower(${providerItems.externalId}),'-','') in (${sql.join(changes.music.map(id=>sql`${jellyfinItemKey(id)}`),sql`,`)})`));
      const musicWorks=new Set(previous.map(row=>row.id));
      const remote=await adapter.musicItems(connection.externalUserId!,changes.music);
      const saved=userScope
        ? await observeMusicPageAccess(userId,connectionId,instance.id,connection.accountGeneration,remote,scanId)
        : await mapConcurrent(remote,4,item=>persistMusic(instance.id,item));
      for(const item of saved)if(item.workId){changedWorks.add(item.workId);musicWorks.add(item.workId);}
      if(userScope){
        const present=new Set(remote.map(item=>jellyfinItemKey(item.id)));
        const missing=changes.music.filter(id=>!present.has(jellyfinItemKey(id)));
        if(missing.length)await db.transaction(async tx=>{await ensureConnected(tx,true);
          await tx.execute(sql`update availability a set state='unavailable',verified_at=now() from provider_items pi
            where a.provider_item_id=pi.id and pi.instance_id=${instance.id} and replace(lower(pi.external_id),'-','') in (${sql.join(missing.map(id=>sql`${jellyfinItemKey(id)}`),sql`,`)}) and a.connection_id=${connectionId}`);
        });
        for(const id of musicWorks)changedWorks.add(id);
        if(importPlayback&&musicWorks.size){
          let after:string|null=null;
          for(;;){const observed=await reconcileMusicObservations([...musicWorks],after);after=observed.at(-1)?.id??after;if(observed.length<100)break;}
        }
      }
    }
    if(userScope)await db.transaction(async tx=>{
      const current=await ensureConnected(tx,true);
      if(current.settings.reconcileTracking===true && changedWorks.size){
        await tx.execute(sql`insert into reconciliation_intents(connection_id,work_id,category,value,account_generation)
          select c.id,t.media_id,'history','{"value":true}'::jsonb,c.account_generation
          from tracking_state t join media m on m.id=t.media_id and m.kind in ('movie','episode') and not m.catalogue_excluded
          join provider_connections c on c.id=${connectionId} and c.user_id=t.user_id
          join history_previews h on h.connection_id=c.id and h.account_id=c.sync_account_id
            and h.account_generation=c.account_generation and h.approved
          where t.user_id=${userId} and t.watched and t.media_id in
            (select jsonb_array_elements_text(${JSON.stringify([...changedWorks])}::jsonb)::uuid)
          on conflict do nothing`);
        const intents=await tx.select().from(reconciliationIntents).where(and(eq(reconciliationIntents.connectionId,connectionId),inArray(reconciliationIntents.workId,[...changedWorks]))).orderBy(reconciliationIntents.workId,reconciliationIntents.category).for('update');
        await enqueueJellyfinIntents(tx,userId,connectionId,intents);
      }
      await (await import('#lib/sync/changes.server.js')).enqueueCollectionProjectionInTransaction(tx,userId);
    });
    let deferred=0;
    const metadataState={};
    if(featureConfig.experimentalBooks||featureConfig.experimentalComics)for(const id of changes.reading??[]){
      let book;
      try{book=await adapter.readingItem(connection.externalUserId!,id);}
      catch(cause){
        if(!(cause instanceof ProviderHttpError)||![404,410].includes(cause.status))throw cause;
        // A missing individual file is an authoritative negative only for this
        // authenticated account. It cannot withdraw other users' sources.
        if(userScope)await db.transaction(async tx=>{
          await ensureConnected(tx,true);
          await tx.execute(sql`update availability a set state='unavailable',verified_at=now()
            from provider_items pi join reading_works r on r.id=pi.media_id
            where a.provider_item_id=pi.id and pi.instance_id=${instance.id} and a.connection_id=${connectionId}
              and replace(lower(pi.external_id),'-','')=${jellyfinItemKey(id)}`);
        });
        deferred++;
        continue;
      }
      await importJellyfinReading({adapter,connection,instance},[book],{access:userScope,scanId,metadataState});
    }
    return {checked:items.length+changes.music.length+(changes.reading?.length??0),count:touched.length,full:false,deferred,review};
  }
  // Publish positive reading access before unrelated playback reconciliation.
  // Keep its finite cursor in this job; the original multi-medium census/negative
  // publication still completes under the existing scan/reset/generation fence.
  async function publishSeed() {
    await db.transaction(async tx=>{
      await ensureConnected(tx,true);
      const values={connectionId,kind:'jellyfin-seed',cursor:connection.accountGeneration,completedAt:new Date()};
      await tx.insert(syncCheckpoints).values(values).onConflictDoUpdate({
        target:[syncCheckpoints.connectionId,syncCheckpoints.kind],set:{cursor:values.cursor,completedAt:values.completedAt},
      });
    });
    return {checked:count,count,full:false,deferred:0};
  }
  let count = 0,
    processed = resume?.processed ?? offset,
    total: number | null = resume?.total ?? null;
  if(!seed&&scope!=='personal'&&(featureConfig.experimentalBooks||featureConfig.experimentalComics)){
    onStage?.('reading-access');
    const saved=await readJobCheckpoint();
    const point=v.safeParse(v.object({task:v.literal('jellyfin-reading-access'),comicSetup:v.optional(v.boolean()),scanId:v.pipe(v.string(),v.uuid()),
      offset:v.pipe(v.number(),v.integer(),v.minValue(0)),total:v.nullable(v.pipe(v.number(),v.integer(),v.minValue(0))),done:v.boolean(),audiobooks:v.optional(v.boolean())}),saved);
    let access=point.success&&point.output.scanId===scanId?point.output:{task:'jellyfin-reading-access' as const,scanId,offset:0,total:null as number|null,done:false,audiobooks:false};
    const metadataState={comicSetup:access.comicSetup};
    await saveJobCheckpoint(access);
    while(!access.done){
      await ensureConnected();
      const page=await adapter.readingPage(connection.externalUserId!,access.offset);
      await validateStagePage('reading',{items:page.items.map(item=>({id:item.Id})),total:page.total},access.offset,access.total);
      const start=access.offset;
      await importJellyfinReading({adapter,connection,instance},page.items,{access:scope==='user',scanId,metadataState,
        // The reading offset still points at this pending file. A screen
        // checkpoint may yield, but never advances the reading cursor.
        beforeComicLookup: full && featureConfig.features.screen && jobExecution.getStore() ? async () => {
          if (phase !== 'scanning') return;
          const until = idlePacingUntil(COMIC_VINE_BASE_URL);
          if (!until) return;
          await scanScreenPages(until);
          onStage?.('reading-access');
          await ensureConnected();
        } : undefined,
        // A setup failure is not evidence of removal. Keep only the census
        // marker for this exact file, without granting or refreshing access.
        preserveComic:async id=>{
          if(scope!=='user')return;
          await db.transaction(async tx=>{
            await ensureConnected(tx,true);
            await tx.execute(sql`update availability a set scan_id=${scanId}::uuid
              from provider_items pi join reading_works r on r.id=pi.media_id
              where a.provider_item_id=pi.id and a.connection_id=${connectionId} and pi.instance_id=${instance.id}
                and r.kind='comic' and replace(lower(pi.external_id),'-','')=${id}`);
          });
        },
        deferMetadata:async(book)=>{
          // Retry only this observed file, independently of the multi-medium
          // census. A metadata outage is neither a Jellyfin disconnect nor
          // evidence that the file disappeared.
          await db.transaction(async tx=>{
            await ensureConnected(tx,true);
            await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`${userId}:${connectionId}`},0))`);
            if(scope==='user')await tx.execute(sql`update availability a set state='unknown',scan_id=${scanId}::uuid
              from provider_items pi join reading_works r on r.id=pi.media_id
              where a.provider_item_id=pi.id and a.connection_id=${connectionId} and pi.instance_id=${instance.id}
                and replace(lower(pi.external_id),'-','')=${book.Id}`);
            const key=`reading-metadata:${scope}:${book.Id}`;
            await tx.execute(sql`insert into outbox_actions(user_id,connection_id,account_generation,kind,payload,compaction_key)
              select ${userId}::uuid,${connectionId}::uuid,${connection.accountGeneration}::uuid,'jellyfin.delta',
                ${{scope:scope==='user'?'user':'library',video:[],music:[],reading:[book.Id],_jobPurpose:'live'}}::jsonb,${key}
              where not exists(select 1 from outbox_actions where connection_id=${connectionId}::uuid
                and account_generation=${connection.accountGeneration}::uuid and kind='jellyfin.delta'
                and compaction_key=${key} and state in ('pending','running','failed'))`);
          });
        },
        expectedResetId:scope==='user'?resetId??null:undefined,checkpoint:async count=>{
          access={...access,...metadataState,offset:start+count,total:page.total};
          await jobCheckpoint(access);
        }});
      access={...access,offset:page.nextOffset??start+page.items.length,total:page.total,done:page.nextOffset===null};
      await jobCheckpoint(access);
    }
    // A scan goes in many pieces. Its audiobooks belong to one of them.
    if (featureConfig.experimentalBooks && !access.audiobooks) {
      await audiobooksOf({ adapter, connection, instance }, { access: scope === 'user', fence: tx => tx ? ensureConnected(tx, true) : ensureConnected() });
      access = { ...access, audiobooks: true };
      await saveJobCheckpoint(access);
    }
  }
  onStage?.('reconcile');
  if(seed&&!featureConfig.features.screen){
    await adapter.accessIdentity(connection.externalUserId!);
    return publishSeed();
  }
  async function scanScreenPages(until?: number) {
    while (featureConfig.features.screen && (phase === 'scanning' || phase === 'watched' || phase === 'resume' || phase === 'favourites')) {
      // Never extend the initial window if another request takes the lane.
      if (until !== undefined && (Date.now() >= until || idlePacingUntil(COMIC_VINE_BASE_URL) !== until)) break;
      if(inventoryProof&&libraryIndex>=inventoryProof.libraryIds.length){processed=libraryCompleted;total=libraryCompleted;await report(processed,total,'reconciling');break;}
      onStage?.('library-page');
      const current = await ensureConnected();
      importPlayback = !!current && current.settings.importPlayback !== false;
      const page = scope === 'personal' && !importPlayback ? {items: [], total: 0, nextOffset: null} :
        scope !== 'personal' && !seed && !everything ? await readLibraryPage(adapter, connection.externalUserId!, scope, connectionId, instance.id, {offset, since, library: inventoryProof?.libraryIds[libraryIndex]}) :
        await adapter.library(connection.externalUserId!, offset, since, seed==='new-account' ? 'seed' : userScope ? 'user' : 'library', scope === 'personal' ? filters[filterIndex] : undefined,inventoryProof?.libraryIds[libraryIndex]);
      await ensureConnected();
      if(offset>0 && (inventoryProof?libraryTotal:total)!==null && page.total!==(inventoryProof?libraryTotal:total)){
        await db.update(syncCheckpoints).set({cursor:null,scanId:null,completedAt:null,updatedAt:new Date()}).where(and(eq(syncCheckpoints.connectionId,connectionId),eq(syncCheckpoints.kind,kind)));
        throw new Error('Jellyfin library changed during pagination.');
      }
      if(userScope && offset>0 && page.items.length){
        const repeated=await db.select({id:availability.id}).from(availability).innerJoin(providerItems,eq(providerItems.id,availability.providerItemId))
          .where(and(eq(availability.connectionId,connectionId),eq(availability.scanId,scanId),inArray(providerItems.externalId,page.items.map(item=>item.id)),
            sql`${availability.source}->>'coastListed'='true'`,sql`${availability.source}->>'coastReadStage'=${scope==='personal'?String(filterIndex):'user'}`)).limit(1);
        if(repeated.length){
          await db.update(syncCheckpoints).set({cursor:null,scanId:null,completedAt:null,updatedAt:new Date()}).where(and(eq(syncCheckpoints.connectionId,connectionId),eq(syncCheckpoints.kind,kind)));
          throw new Error('Jellyfin library changed during pagination.');
        }
      }
      listedItems.clear();
      for(const item of page.items)listedItems.add(item.id);
      visited.clear();
      hydratedItems.clear();
      hierarchyItems.clear();
      missingItems.clear();
      orderConflicts.clear();
      identityConflicts.clear();
      evidenceHashes.clear();
      verifiedAliases.clear();
      let details: AvailableItem[] = [];
      let knownParents: Awaited<ReturnType<typeof loadPageAncestors>> | undefined;
      if (featureConfig.features.screen && page.items.length) {
        await loadMappings(page.items);
        if (scope === 'library') {
          // Filed as they are, but their place is to be looked at again, which takes all there is to them.
          const again = page.items.filter(item => item.known && !(settled(item) && knownItems.get(item.id)?.providerItem.libraryHash)).map(item => item.id);
          const whole = new Map((await adapter.listed(connection.externalUserId!, again, scope)).map(item => [item.id, item]));
          page.items = page.items.map(item => whole.get(item.id) ?? item);
        }
        let missing = page.items.filter(item => !knownItems.has(item.id));
        // A verified miss on this viewer's page needs no second Jellyfin
        // detail read. A cache hit here can only withhold an unmapped item.
        if (userScope && !changes && !seed && missing.length && page.items.length>1) {
          const sources=[...new Set(missing.flatMap(item=>item.showId?[item.showId]:[]))];
          if(sources.length){
            knownParents=await loadPageAncestors(instance.id,sources);
            const parents=pageParentLookup(instance.id,page.items,knownParents,settledShows(page.items));
            for(const row of await childEvidence(instance.id,missing,parents)){
              if(row.reason&&!row.alias)missingItems.set(row.id,row.reason);
            }
            missing=missing.filter(item=>!missingItems.has(item.id));
          }
        }
        if (userScope && missing.length) {
          details = await adapter.items(connection.externalUserId!, [...new Set(missing.map(item=>item.id))]);
          for (const item of details) hydratedItems.set(item.id,item);
          for (const item of missing) if(!hydratedItems.has(item.id))missingItems.set(item.id,'unavailable');
          // An explicit show ID already determines the hierarchy lookup.
          // Hydrate a season as an intermediary only when that ID is absent.
          const ancestorIds = [...new Set(details.map(item => item.showId || item.parentId).filter((id):id is string=>!!id))];
          if (ancestorIds.length) {
            const additional=ancestorIds.filter(id=>!knownParents?.has(id));
            const existing=knownParents??new Map<string,VerifiedChild|undefined>();
            if(additional.length)for(const [id,value] of await loadPageAncestors(instance.id,additional))existing.set(id,value);
            knownParents = existing;
            const unknown = ancestorIds.filter(id=>!existing.has(id)&&!hydratedItems.has(id));
            if(unknown.length)for(const item of await adapter.items(connection.externalUserId!,unknown))hydratedItems.set(item.id,item);
          }
          if (!changes && !seed) {
            // Only expand roots belonging to this authenticated page. A
            // hierarchy-only show still needs the ordinary member access check.
            const roots = new Map(details.map(item => [item.id, item]));
            for (const item of details) {
              const parent = item.showId && hydratedItems.get(item.showId);
              if (parent && parent.kind === 'show' && !knownItems.has(parent.id)) roots.set(parent.id,parent);
            }
            for(const row of await unresolvedRoots(instance.id,[...roots.values()])){
              evidenceHashes.set(row.id,row.hash);
              if(row.reason){
                missingItems.set(row.id,row.reason);
                roots.delete(row.id);
              }
            }
            await matchCatalogue.prepareRoots([...roots.values()]);
            // Group only direct parents obtained by this viewer for an
            // unlinked child. Do not count them as listed. Their own access
            // still flows through importItem and the same page transaction.
            const parents = [...roots.values()].filter(root => root.kind === 'show' &&
              !listedItems.has(root.id) && !missingItems.has(root.id));
            if (parents.length > 1) {
              await prepareMappings(parents);
              for (const parent of parents) if (knownItems.has(parent.id)) {
                lookedUp.add(parent.id);
                await importItem(parent);
              }
            }
          }
        }
      }
      total = page.total;
      if(!seed)await report(offset, page.total, scope === 'personal' ? filterPhases[filterIndex] : 'scanning');
      onStage?.('item-import');
      const items = page.items.map(item => hydratedItems.get(item.id) ?? item);
      const lookup = seed || items.length < 2 ? undefined : pageParentLookup(instance.id, items, knownParents);
      const unresolved=userScope?details:items.filter(item=>!knownItems.has(item.id));
      if(!changes&&!seed&&unresolved.length&&lookup){
        const parents=pageParentLookup(instance.id,items,knownParents,settledShows(items));
        for(const row of await childEvidence(instance.id,unresolved,parents)){
          evidenceHashes.set(row.id,row.hash);
          if(row.alias&&userScope)verifiedAliases.set(row.id,row.alias);
          else if(row.reason)missingItems.set(row.id,row.reason);
        }
        details=details.filter(item=>!missingItems.has(item.id));
      }
      if (!changes && !seed) await reuseLapses(items);
      if (details.length) await prepareMemberMappings(details.filter(item=>!missingItems.has(item.id)), lookup);
      // Cold member pages can begin with an episode. Its first hierarchy
      // lookup imports the series guide after prepareMappings has already run.
      // Group only fresh, authenticated siblings of that newly hydrated show.
      const siblings = new Map<string, AvailableItem[]>();
      if (userScope && !seed) for (const child of items) {
        const source = child.showId;
        if ((child.kind !== 'episode' && child.kind !== 'season') || !source || knownItems.has(child.id) ||
          !hydratedItems.has(child.id) || hydratedItems.get(source)?.kind !== 'show') continue;
        const group = siblings.get(source) ?? [];
        group.push(child);
        siblings.set(source, group);
      }
      // Keep the first and last update of every page. Coalesce rapid UI
      // updates between them without changing any durable scan checkpoints.
      let lastProgress = performance.now();
      for (const [index, item] of items.entries()) {
        await importItem(item, undefined, lookup);
        const source = item.kind === 'show' ? item.id : item.showId;
        if (source && siblings.has(source) && visited.has(source)) {
          const group = siblings.get(source)!;
          siblings.delete(source);
          // The normal writer checks generation and lease under lock, then
          // verifies parent, placement, aliases and ownership again in SQL.
          const remaining = group.filter(child => !visited.has(child.id) && !missingItems.has(child.id));
          await prepareMemberMappings(remaining, pageParentLookup(instance.id, remaining));
        }
        count++;
        if (!seed && (index===page.items.length-1 || ((index+1)%25===0 && performance.now()-lastProgress>=500))) {
          await report(offset + index + 1, page.total, scope === 'personal' ? filterPhases[filterIndex] : 'scanning');
          lastProgress = performance.now();
        }
      }
      await flushPage();
      if(seed)return publishSeed();
      const counted=inventoryProof&&!everything&&!libraryAnew&&await pageCounted(accessContext,inventoryProof,inventoryProof.libraryIds[libraryIndex],page.items.filter(item=>visited.has(item.id)),page.total,offset);
      if(inventoryProof) {
        if(!counted)try {await observeScreenLibraryPage(accessContext,inventoryProof,inventoryProof.libraryIds[libraryIndex],scanId,page.items.filter(item => visited.has(item.id)),offset);}
        catch(error) {
          await db.update(syncCheckpoints).set({cursor:null,scanId:null,completedAt:null,updatedAt:new Date()}).where(and(eq(syncCheckpoints.connectionId,connectionId),eq(syncCheckpoints.kind,kind)));
          throw error;
        }
        libraryTotal=page.total;libraryAnew=!counted;
      }
      const nextFilter = scope === 'personal' && page.nextOffset === null ? filterIndex + 1 : filterIndex;
      const nextOffset = scope === 'personal' && page.nextOffset === null ? 0 : page.nextOffset ?? offset + page.items.length;
      if(inventoryProof&&page.nextOffset===null) {
        if(!counted)try {await publishScreenLibraryCensus(accessContext,inventoryProof,inventoryProof.libraryIds[libraryIndex],scanId,page.total);}
        catch(error) {
          await db.update(syncCheckpoints).set({cursor:null,scanId:null,completedAt:null,updatedAt:new Date()}).where(and(eq(syncCheckpoints.connectionId,connectionId),eq(syncCheckpoints.kind,kind)));
          throw error;
        }
        libraryCompleted+=page.total;libraryIndex++;libraryTotal=null;libraryAnew=false;
      }
      const cursor = scope === 'personal' ? JSON.stringify({filter: nextFilter, offset: nextOffset}) : screenCursor(inventoryProof&&page.nextOffset===null?0:nextOffset);
      onStage?.('checkpoint-write');
      await db
        .insert(syncCheckpoints)
        .values({
          connectionId,
          kind,
          cursor,
          scanId,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [syncCheckpoints.connectionId, syncCheckpoints.kind],
          set: {
            cursor,
            scanId,
            updatedAt: new Date(),
          },
        });
      if (scope === 'personal' && nextFilter < filters.length && page.nextOffset === null) {
        filterIndex = nextFilter; offset = 0;
        await report(0, null, filterPhases[filterIndex]);
        await jobCheckpoint();
        continue;
      }
      if (page.nextOffset === null) {
        if(inventoryProof&&libraryIndex<inventoryProof.libraryIds.length){offset=0;total=null;await report(0,null,'scanning');await jobCheckpoint();continue;}
        processed = inventoryProof?libraryCompleted:offset + page.items.length;
        if(inventoryProof)total=libraryCompleted;
        await report(processed, total, 'reconciling');
        await jobCheckpoint();
        break;
      }
      offset = page.nextOffset;
      await jobCheckpoint();
    }
  }
  const seeded = await scanScreenPages();
  if (seeded) return seeded;
  // Jellyfin may group two series under one listing. A cold episode lookup
  // can reveal its other parent, but a cached episode skips that lookup.
  // Recheck just those unlisted sources with this viewer before inferring
  // absence. A direct response never supplies folder census evidence.
  if(scope==='user'&&inventoryProof&&phase==='reconciling'&&!resume?.playbackCursor){
    const parents=await db.execute<{id:string;work:string}>(sql`
      select distinct pi.external_id as id,pi.media_id as work
      from availability a join provider_items pi on pi.id=a.provider_item_id and pi.media_id=a.media_id
      where a.user_id=${userId} and a.connection_id=${connectionId} and pi.instance_id=${instance.id}
        and pi.kind='show' and pi.snapshot ? 'catalogueMatch' and a.source->>'coastListed'='false'
        and a.scan_id is distinct from ${scanId}::uuid and a.verified_at<=${startedAt}::timestamptz
        and exists(select 1 from availability listed where listed.connection_id=a.connection_id and listed.user_id=a.user_id
          and listed.media_id=a.media_id and listed.provider_item_id<>pi.id and listed.scan_id=${scanId}::uuid
          and listed.state='available' and listed.source->>'coastListed'='true')`);
    for(let start=0;start<parents.length;start+=100){
      await ensureConnected();
      const expected=new Map(parents.slice(start,start+100).map(row=>[row.id,row.work]));
      const items=await adapter.items(connection.externalUserId!,[...expected.keys()]);
      listedItems.clear();visited.clear();
      await loadMappings(items);
      for(const item of items){
        const known=knownItems.get(item.id);
        if(item.kind==='show'&&known&&!known.saved.catalogueExcluded&&known.saved.id===expected.get(item.id)
          &&known.providerItem.catalogueMatch===jellyfinCatalogueIdentity(item)
          &&item.access?.locationType==='FileSystem'&&(item.access.sourceType==null||item.access.sourceType==='Library'))
          await importItem(item);
      }
      if(pendingAvailability.size)await flushPage();
    }
  }
  // Multiple accessible editions may disagree. Apply one account-level observation
  // per canonical title after a complete traversal; persisted access snapshots also
  // survive checkpoints/retries without retaining the entire catalogue in memory.
  if(userScope && featureConfig.features.screen && phase === 'reconciling' && (await ensureConnected()).settings.importPlayback!==false) {
    let after: string | null = resume?.phase === 'reconciling' ? resume.playbackCursor ?? null : null;
    const [size] = await db.execute<{total: number}>(sql`select count(distinct media_id)::integer as total from availability
      where user_id=${userId} and connection_id=${connectionId} and scan_id=${scanId} and state='available'
      and jsonb_typeof(source->'coastUserData')='object'`);
    let reconciled = resume?.phase === 'reconciling' ? resume.stageProcessed ?? 0 : 0;
    await report(processed, total, 'reconciling', {playbackCursor: after, stageProcessed: reconciled, stageTotal: size.total});
    // Use the existing playback batch maximum for a full ordered scan.
    const playbackWindow = 200;
    let windows = 0;
    const inScan = sql`a.user_id=${userId} and a.connection_id=${connectionId} and a.scan_id=${scanId} and a.state='available'
        and jsonb_typeof(a.source->'coastUserData')='object'`;
    observationPages: for (;;) {
    // The titles of a page come first. Grouping everything still to come would sort the whole library for every page.
    const observed: JellyfinPlaybackObservation[]=await db.execute<JellyfinPlaybackObservation>(sql`
      with page as materialized (
        select distinct a.media_id from availability a join media m on m.id=a.media_id
        where ${inScan} ${after === null ? sql`` : sql`and a.media_id > ${after}::uuid`}
        order by a.media_id limit ${playbackWindow}
      )
      select a.media_id as id,m.kind,bool_or((a.source->'coastUserData'->>'played')::boolean) as played,
        bool_or((a.source->'coastUserData'->>'favourite')::boolean) as favourite,
        coalesce((array_agg((a.source->'coastUserData'->>'positionSeconds')::double precision order by
          case when (a.source->'coastUserData'->>'positionSeconds')::double precision>0 then 1 else 0 end desc,
          a.source->'coastUserData'->>'lastPlayedAt' desc nulls last,a.verified_at desc,a.provider_item_id))[1],0) as position,
        max((a.source->'coastUserData'->>'playCount')::integer) as "playCount",
        max(a.source->'coastUserData'->>'lastPlayedAt') as "lastPlayedAt",max(a.duration_seconds) as duration
      from page join availability a on a.media_id=page.media_id join media m on m.id=a.media_id
      where ${inScan}
      group by a.media_id,m.kind order by a.media_id`) as JellyfinPlaybackObservation[];
    if ((await ensureConnected()).settings.importPlayback === false) break observationPages;
    if (!await applyPlaybackPage(observed)) break observationPages;
    reconciled += observed.length;
    after = observed.at(-1)?.id ?? after;
    await report(processed, total, 'reconciling', {playbackCursor: after, stageProcessed: reconciled, stageTotal: size.total});
    // These are quick and ask nobody else, so a piece of work has room for more than one.
    if (observed.length && (++windows % 4 === 0 || performance.now() - (jobExecution.getStore()?.started ?? 0) > 8000)) await jobCheckpoint();
    if (observed.length < playbackWindow) break;
    }
  }
  // Metadata and per-user access remain separate for music, within the same service task.
  if(!featureConfig.features.screen&&['scanning','watched','resume','favourites'].includes(phase))await report(processed,total,'reconciling');
  if (phase === 'reconciling') await report(processed, total, 'music-albums', {musicOffset: 0, stageProcessed: 0, stageTotal: null});
  for(const musicKind of featureConfig.experimentalMusic?['album','track'] as const:[]){
    const musicPhase = musicKind === 'album' ? 'music-albums' : 'music-tracks';
    if (phase === 'music-reconciling' || phase === 'reading' || phase === 'finalizing' || phase === 'music-tracks' && musicKind === 'album') continue;
    let musicOffset = resume?.phase === musicPhase ? resume.musicOffset ?? 0 : 0;
    const musicFilters = scope === 'personal' ? musicKind === 'album' ? ['IsFavorite'] as const : filters : [undefined];
    let musicFilter = resume?.phase === musicPhase ? resume.musicFilter ?? 0 : 0;
    let traversalTotal=resume?.phase===musicPhase?resume.traversalTotal??null:null;
    await report(processed, total, musicPhase, {musicOffset, musicFilter, traversalTotal, stageProcessed: musicOffset, stageTotal: traversalTotal});
    for(;;){
      importPlayback=(await ensureConnected()).settings.importPlayback!==false;
      if (scope === 'personal' && !importPlayback || musicFilter >= musicFilters.length) break;
      const page=await adapter.musicLibrary(connection.externalUserId!,{kind:musicKind,offset:musicOffset,limit:100,filter:musicFilters[musicFilter]}, {scope:userScope?'user':'library',since:scope==='library'?since:undefined});
      await ensureConnected();
      const readStage=`${musicKind}:${musicFilter}`;
      await validateStagePage(readStage,page,musicOffset,traversalTotal);
      traversalTotal=page.total;
      const musicItems = userScope ? await observeMusicPageAccess(userId, connectionId, instance.id, connection.accountGeneration, page.items, scanId, ids=>adapter.musicItems(connection.externalUserId!,ids),readStage,scope==='user'?resetId??null:undefined) : page.items;
      if(!userScope)await persistMusicPage(instance.id,musicItems,everything);
      musicOffset = page.nextOffset ?? musicOffset + page.items.length;
      await report(processed, total, musicPhase, {musicOffset, musicFilter, traversalTotal, stageProcessed: musicOffset, stageTotal: page.total});
      if(page.nextOffset===null){
        musicFilter++; musicOffset=0;traversalTotal=null;
        await report(processed, total, musicPhase, {musicOffset, musicFilter, traversalTotal, stageProcessed: 0, stageTotal: null});
        if (musicFilter >= musicFilters.length) break;
      }
      await jobCheckpoint();
    }
    await report(processed, total, musicKind === 'album' ? 'music-tracks' : 'music-reconciling', {musicOffset: 0, stageProcessed: 0, stageTotal: null});
    await jobCheckpoint();
  }
  if(phase==='music-reconciling'){
    let after=resume?.phase==='music-reconciling'?resume.musicPlaybackCursor??null:null;
    if(userScope&&featureConfig.experimentalMusic&&(await ensureConnected()).settings.importPlayback!==false){
      for(;;){
        const observed=await reconcileMusicObservations(undefined,after);
        after=observed.at(-1)?.id??after;
        await report(processed,total,'music-reconciling',{musicPlaybackCursor:after});
        if(observed.length)await jobCheckpoint();
        if(observed.length<100)break;
      }
    }
    await report(processed,total,'reading',{readingOffset:0,traversalTotal:null});
  }
  // Reading positives were already checked by the independently retained prepass.
  let finalizationPhase=resume?.finalizationPhase??'screen',finalizationCursor=resume?.finalizationCursor??null,finalizationCategory=resume?.finalizationCategory??null;
  let finalizationProcessed=resume?.phase==='finalizing'?resume.stageProcessed??0:0;
  await report(processed, total, 'finalizing', {stageProcessed:finalizationProcessed,stageTotal:null,finalizationPhase,finalizationCursor,finalizationCategory});
  // Counts are scoped to the authenticated source account, never server-wide.
  // Restrict recomputation to parents touched by this metadata pass or its children.
  if (scope === 'library') await db.execute(sql`update provider_items parent set snapshot=parent.snapshot || jsonb_build_object('membershipComplete',
    (parent.snapshot->>'expectedMembers')::integer=(select count(distinct child.media_id) from provider_items child
      join show_episodes e on e.media_id=child.media_id where child.instance_id=parent.instance_id
      and (parent.kind='show' and e.show_id=parent.media_id or parent.kind='season' and e.season_id=parent.media_id)))
    where parent.instance_id=${instance.id} and parent.kind in ('show','season')
      and parent.snapshot->'membershipEvidence'->>'connectionId'=${connectionId}
      and parent.snapshot->'membershipEvidence'->>'accountGeneration'=${connection.accountGeneration}
      and parent.snapshot->>'expectedMembers' is not null
      and (parent.last_seen_at>=${startedAt}::timestamptz or exists(select 1 from provider_items child join show_episodes e on e.media_id=child.media_id
        where child.instance_id=parent.instance_id and child.last_seen_at>=${startedAt}::timestamptz
        and (parent.kind='show' and e.show_id=parent.media_id or parent.kind='season' and e.season_id=parent.media_id)))`);
  if(scope === 'user' && featureConfig.features.screen && (await ensureConnected()).settings.reconcileTracking===true){
    while(finalizationPhase!=='done'){
      await db.transaction(async tx=>{
        const current=await ensureConnected(tx,true);
        if(current.settings.reconcileTracking!==true){finalizationPhase='done';finalizationCursor=null;finalizationCategory=null;}
        else {
          const cursor=await reconcileJellyfinBatch(tx,userId,connectionId,scanId,{phase:finalizationPhase,workId:finalizationCursor,category:finalizationCategory,processed:finalizationProcessed});
          finalizationPhase=cursor.phase;finalizationCursor=cursor.workId;finalizationCategory=cursor.category;finalizationProcessed=cursor.processed;
        }
        await report(processed,total,'finalizing',{stageProcessed:finalizationProcessed,stageTotal:null,finalizationPhase,finalizationCursor,finalizationCategory},tx);
      });
      await jobCheckpoint();
    }
  }
  onStage?.('reconcile');
  await ensureConnected();
  await db.transaction(async (tx) => {
    await ensureConnected(tx, true);
    if (scope === 'user')
      await tx
        .update(availability)
        .set({ state: 'unavailable', verifiedAt: new Date() })
        .where(
          and(
            eq(availability.userId, userId),
            eq(availability.connectionId, connectionId),
            sql`exists(select 1 from works w where w.id=${availability.mediaId} and ((w.category='screen' and ${featureConfig.features.screen}) or (w.category='music' and ${featureConfig.features.music}) or (w.category='book' and ${featureConfig.features.book}) or (w.category='comic' and ${featureConfig.features.comic})))`,
            lte(availability.verifiedAt,new Date(startedAt)),
            or(ne(availability.scanId, scanId), isNull(availability.scanId))
          )
        );
    await tx
      .insert(syncCheckpoints)
      .values([kind, ...(everything && scope !== 'personal' ? [readAllKind(scope)] : [])].map(kind => ({ connectionId, kind, completedAt: new Date(startedAt) })))
      .onConflictDoUpdate({ target: [syncCheckpoints.connectionId, syncCheckpoints.kind], set: { cursor: null, scanId: null, completedAt: new Date(startedAt), updatedAt: new Date() } });
    if(userScope){const {enqueueCollectionProjectionInTransaction}=await import('#lib/sync/changes.server.js');await enqueueCollectionProjectionInTransaction(tx,userId);}
  });
  if (scope === 'library' && full) await linkLibrarySeries(instance.id);
  if (scope === 'library') { await recheckLinkedShows(startedAt); await askMovedAgain(instance.id, { since: startedAt }); }
  onStage?.('complete');
  await report(processed, total, 'complete');
  if (scope === 'library') {
    const completion = {
      connectionId,
      externalUserId: connection.externalUserId,
      [full ? 'fullCompletedAt' : 'recentCompletedAt']: startedAt,
    };
    await db
      .update(providerInstances)
      .set({
        settings: sql`jsonb_set(${providerInstances.settings}, '{libraryScan}', coalesce(${providerInstances.settings}->'libraryScan', '{}'::jsonb) || ${completion}::jsonb, true)`,
      })
      .where(eq(providerInstances.id, instance.id));
  }
  return { count, full, checked: processed, deferred:0 };
}

export async function executeJellyfinUserState(
  userId: string,
  connectionId: string,
  input: Record<string, unknown>,
  provided?: JellyfinSyncContext
) {
  if(input.historyBatch){
    const {fillJellyfinHistory}=await import('./jellyfin-history.server');
    return fillJellyfinHistory(await jellyfinContext(userId,connectionId,provided),input);
  }
  const data = v.parse(
    v.object({
      mediaId: v.pipe(v.string(), v.uuid()),
      field: v.picklist(['watched', 'favourite', 'progress']),
      value: v.union([v.boolean(), v.pipe(v.number(), v.minValue(0))]),
      durationSeconds: v.optional(v.number()),
      playCount: v.optional(v.pipe(v.number(),v.integer(),v.minValue(0),v.maxValue(2147483647))),
      watchEventId: v.optional(v.pipe(v.string(),v.uuid())),
      intentVersion: v.optional(v.pipe(v.string(),v.uuid())),
      backfill: v.optional(v.boolean(),false),
    }),
    input
  );
  const { adapter, connection,instance } = await jellyfinContext(userId, connectionId,provided);
  if((data.backfill && connection.settings.reconcileTracking!==true) ||
     data.field==='watched' && connection.settings.reconcileTracking===false)return;
  // A fill job may add missing data but can never propagate an unwatch.
  // Explicit removals have their own permission and delivery job.
  if(data.backfill&&data.field==='watched'&&!data.value)return;
  const category = data.field === 'watched' ? 'history' : data.field;
  const [work]=await getDb().select({kind:works.kind,category:works.category}).from(works).where(eq(works.id,data.mediaId));
  const intentFilter=data.intentVersion?and(eq(reconciliationIntents.connectionId,connectionId),eq(reconciliationIntents.workId,data.mediaId),
    eq(reconciliationIntents.category,category),eq(reconciliationIntents.version,data.intentVersion)):undefined;
  if(!work||data.field!=='favourite'&&!['movie','episode','track'].includes(work.kind)){
    if(intentFilter)await getDb().delete(reconciliationIntents).where(intentFilter);
    return;
  }
  if(data.field==='watched'&&data.value===true&&work.category==='screen'&&connection.settings.reconcileTracking===true){
    const [approval]=await getDb().execute<{id:string}>(sql`select id from history_previews where connection_id=${connectionId}
      and account_id=${connection.syncAccountId} and account_generation=${connection.accountGeneration} and approved`);
    if(approval){
      if(!data.intentVersion)return;
      const {fillJellyfinHistory}=await import('./jellyfin-history.server');
      return fillJellyfinHistory({adapter,connection,instance},{previewId:approval.id,
        historyBatch:[{workId:data.mediaId,version:data.intentVersion}]});
    }
  }
  await adapter.identity(instance.serverIdentity||undefined).catch(cause => { throw tagDiagnosticStage(cause, 'identity'); });
  const items = await getDb()
    .selectDistinct({ id: providerItems.externalId })
    .from(availability)
    .innerJoin(providerItems, eq(providerItems.id, availability.providerItemId))
    .where(
      and(
        eq(availability.userId, userId),
        eq(availability.connectionId, connectionId),
        eq(availability.mediaId, data.mediaId),
        eq(availability.state, 'available')
      )
    );
  let desired:Record<string,unknown> =
    category === 'progress'
      ? { positionSeconds: Math.round(Number(data.value)*1000)/1000, durationSeconds: Math.round(data.durationSeconds ?? 0) }
      : { value: Boolean(data.value) };
  const current = await getDb().transaction((tx) =>
    localSyncValue(tx, userId, data.mediaId, category)
  );
  if(category==='history'&&'playCount' in current)desired={...desired,playCount:data.playCount??(data.value?current.playCount:0)};
  if (!sameValue(current, desired)) return;
  if(!items.length)return; // Durable intent remains; a future successful user sync can deliver it.
  const sendingWatch = work.category === 'screen' && data.field === 'watched' && data.value === true;
  const itemUserData = work.kind === 'book' || work.kind === 'comic' || work.kind === 'collection';
  let deliveredWatch = false;
  for (const item of items) {
    const observation = work.category === 'music'
      ? await adapter.musicObservation(connection.externalUserId!, item.id).catch(cause => { throw tagDiagnosticStage(cause, 'provider-read'); })
      : null;
    const music = observation?.item;
    const remote = music ? { played: !!music.playCount, favourite: music.favourite, positionSeconds: music.positionSeconds ?? 0 }
      : await (itemUserData
        ? adapter.itemUserData(connection.externalUserId!, item.id)
        : adapter.item(connection.externalUserId!, item.id).then(item => item.userData))
        .catch(cause => { throw tagDiagnosticStage(cause, 'provider-read'); });
    if (sendingWatch && !remote?.played) {
      // A read before delivery can still show unplayed. Let the write establish the new baseline.
      const latest = await getDb().transaction(tx => localSyncValue(tx, userId, data.mediaId, category));
      if (!sameValue(latest, desired)) return;
    } else if (remote) {
      const remoteEmpty=data.field==='watched'?!remote.played:data.field==='favourite'?!remote.favourite:!remote.positionSeconds;
      if(remoteEmpty){
        // Empty/default fields can be filled without interpreting an empty server as an import.
        await getDb().insert(syncValues).values({connectionId,mediaId:data.mediaId,category,remote:category==='progress'?{positionSeconds:0,durationSeconds:Math.round(data.durationSeconds??0)}:{value:false,...(music&&category==='history'?{playCount:0}:{})},agreed:desired})
          .onConflictDoUpdate({target:[syncValues.connectionId,syncValues.mediaId,syncValues.category],set:{conflict:false,agreed:desired}});
      }
      const decision = await reconcileProviderValue(
        userId,
        connectionId,
        data.mediaId,
        category,
        category === 'progress'
          ? {
              positionSeconds: Math.round(remote.positionSeconds * 1000) / 1000,
              durationSeconds: Math.round(data.durationSeconds ?? 0),
            }
          : { value: data.field === 'watched' ? remote.played : (remote.favourite ?? false),...(music&&category==='history'?{playCount:music.playCount??0}:{}) },
        { source: 'jellyfin',importRemote:connection.settings.importPlayback!==false }
      ).catch(cause => { throw tagDiagnosticStage(cause, 'reconcile'); });
      if (decision === 'conflict' || decision === 'remote') return;
    }
    try {
      if (data.field === 'progress') {
        // Reconciliation uses millisecond precision; a retry after the remote
        // write committed must acknowledge that position without writing again.
        if (!remote || Math.round(remote.positionSeconds * 1000) !== Math.round(Number(data.value) * 1000))
          await adapter.setProgress(connection.externalUserId!, item.id, Number(data.value));
      } else if (observation && data.field === 'watched') {
        const count = Number(desired.playCount);
        if (observation.playCount !== count || observation.played !== (count > 0))
          await adapter.setListeningSummary(connection.externalUserId!, item.id, count);
      } else if (music && data.field === 'favourite') {
        if (music.favourite !== Boolean(data.value))
          await adapter.setMusicFavourite(connection.externalUserId!, item.id, Boolean(data.value));
      } else if ((data.field === 'watched' ? remote?.played : remote?.favourite) !== Boolean(data.value)) {
        if (data.field === 'watched' && data.value === false) {
          // Jellyfin's Mark Unplayed endpoint can also erase the play count and date.
          if (!remote || !('playCount' in remote) || typeof remote.playCount !== 'number') continue;
          const date = 'lastPlayedAt' in remote && typeof remote.lastPlayedAt === 'string' ? remote.lastPlayedAt : null;
          await adapter.setViewingSummary(connection.externalUserId!, item.id,
            { watched:false, playCount:remote.playCount, positionSeconds:0, lastWatchedAt:date });
        } else {
          await adapter.setUserState(connection.externalUserId!, item.id, data.field, Boolean(data.value));
          deliveredWatch ||= data.field === 'watched' && Boolean(data.value);
        }
      }
    } catch (cause) { throw tagDiagnosticStage(cause, 'provider-write'); }
  }
  const watchId = data.watchEventId;
  if(deliveredWatch && watchId)await getDb().transaction(tx=>linkWatch(tx,userId,connectionId,
    connection.accountGeneration,data.mediaId,`delivery:${watchId}`,watchId));
  await acknowledgeProviderValue(userId, connectionId, data.mediaId, category, desired, connection.accountGeneration);
  if(intentFilter)await getDb().delete(reconciliationIntents).where(intentFilter);
}

export async function executeJellyfinScrobble(
  userId: string,
  connectionId: string,
  input: Record<string, unknown>
) {
  const data = v.parse(
    v.object({
      sessionId: v.pipe(v.string(), v.uuid()),
      event: v.picklist(['start', 'progress', 'stop']),
      positionSeconds: v.pipe(v.number(), v.minValue(0)),
      paused: v.optional(v.boolean()),
      cleanupOnly: v.optional(v.boolean()),
    }),
    input
  );
  const { playbackSessions, trackingEvents } = await import('#lib/server/db/schema.js');
  const [session] = await getDb()
    .select()
    .from(playbackSessions)
    .where(
      and(
        eq(playbackSessions.id, data.sessionId),
        eq(playbackSessions.userId, userId),
        eq(playbackSessions.connectionId, connectionId)
      )
    );
  if (!session) return;
  const [item] = await getDb()
    .select()
    .from(providerItems)
    .where(eq(providerItems.id, session.providerItemId));
  if (!item) return;
  const { adapter, connection } = await getJellyfin(userId, connectionId);
  if(session.accountGeneration!==connection.accountGeneration || session.shareId)return;
  // What plays in someone's own mix is only told once it is over, and only if they asked for that. Every other stop of it, wherever it comes from, just ends the stream.
  const quiet = session.mix && !(await getDb().select({ id: trackingEvents.id }).from(trackingEvents).where(and(eq(trackingEvents.userId, userId), eq(trackingEvents.source, APART),
    eq(trackingEvents.sourceEventId, `playback:${session.viewingId ?? session.id}`), eq(trackingEvents.value, true))).limit(1)).length;
  if (data.cleanupOnly || quiet) {
    if (session.delivery === 'hls' && session.providerSessionId)
      await adapter.stopEncoding(session.providerDeviceId ?? userId, session.providerSessionId);
    return;
  }
  await adapter.scrobble(data.event, {
    itemId: item.externalId,
    sourceId: session.sourceId,
    playSessionId: session.providerSessionId || undefined,
    positionSeconds: data.positionSeconds,
    paused: data.paused,
    method: session.delivery === 'direct' ? 'DirectPlay' : 'Transcode',
  });
  if (session.mediaType === 'video' && data.event !== 'start' && session.durationSeconds && data.positionSeconds / session.durationSeconds >= 0.9) {
    const viewing = session.viewingId ?? session.id;
    await getDb().transaction(async tx => {
      const [watch] = await tx.select({ id:trackingEvents.id }).from(trackingEvents).where(and(eq(trackingEvents.userId,userId),
        eq(trackingEvents.source,'playback'),eq(trackingEvents.sourceEventId,`playback:${viewing}`)));
      if (watch) await linkWatch(tx,userId,connectionId,connection.accountGeneration,session.mediaId,`playback:${viewing}`,watch.id);
    });
  }
}

import { and, eq, inArray, isNotNull, or, sql } from 'drizzle-orm';
import { anthologyTmdb, isAnthologyRoot } from '#lib/catalogue/anthology.server.js';
import type { Database } from '#lib/server/db/index.js';
import { outboxActions, providerConnections, socialLiveState } from '#lib/server/db/schema.js';
import { traktJobFeatures, traktJobKinds, traktPreferences, trackingFeatures, type TraktDirection, type TraktFeature } from './access';
import {AppError} from '#lib/server/security/errors.js';

/** Match the same complete, explicitly writable grant as traktAccess before admitting native changes. */
export const traktFeatureAllowed = (direction: TraktDirection, feature?: TraktFeature) =>
  sql<boolean>`coast_trakt_sync_allowed(${providerConnections.settings},${direction},${feature ?? null})`;

/** A missing grant retains import for existing accounts. Any malformed explicit grant fails closed. */
export const traktImportAllowed = traktFeatureAllowed('import');
export const traktExportAllowed = traktFeatureAllowed('export');

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

/** Linking is explicit one-off consent, independent of the recurring schedule. */
export async function enqueueInitialTraktImports(tx:Tx,connection:typeof providerConnections.$inferSelect){
 const [current]=await tx.select().from(providerConnections).where(and(eq(providerConnections.id,connection.id),eq(providerConnections.userId,connection.userId),
  eq(providerConnections.accountGeneration,connection.accountGeneration),eq(providerConnections.status,'connected'))).for('update');
 if(!current)throw new AppError(409,'The connected account changed. Reconnect Trakt before importing.');
 connection=current;
 const sync=traktPreferences(connection.settings),jobs:Record<string,string>={};
 const tracking = trackingFeatures.some(feature => sync.import[feature]);
 const includeLists = tracking && sync.import.lists;
 const kinds = tracking ? ['trakt.import'] : sync.import.lists ? ['trakt.lists-import'] : [];
 for(const kind of kinds){
  const [policy]=await tx.execute<{allowed:boolean}>(sql`select coast_job_allowed(${connection.userId}::uuid,${kind},'{}'::jsonb) as allowed`);
  if(!policy.allowed)throw new AppError(403,'This import is disabled by Coast feature settings.','feature_disabled');
  const [existing]=await tx.select({id:outboxActions.id}).from(outboxActions).where(and(
   eq(outboxActions.userId,connection.userId),eq(outboxActions.connectionId,connection.id),eq(outboxActions.accountGeneration,connection.accountGeneration),eq(outboxActions.kind,kind),
   sql`${outboxActions.payload}->>'initialImport'='true'`,
   sql`coalesce(${outboxActions.payload}->>'includeLists','false')=${String(includeLists)}`,inArray(outboxActions.state,['pending','running','failed']))).limit(1);
  if(existing){
   jobs[kind]=existing.id;
   await tx.execute(sql`update outbox_actions set payload=(payload-'_jobFailure')||'{"_manual":true,"_jobPurpose":"bootstrap"}'::jsonb,
    state=case when state='failed' then 'pending' else state end,next_attempt_at=now(),last_error=null,updated_at=now() where id=${existing.id}::uuid`);
  }else{
   const [job]=await tx.insert(outboxActions).values({userId:connection.userId,connectionId:connection.id,accountGeneration:connection.accountGeneration,kind,
    payload:{initialImport:true,includeLists,_manual:true,_jobPurpose:'bootstrap'},compactionKey:kind,createdAt:sql`clock_timestamp()`}).returning({id:outboxActions.id});
   jobs[kind]=job.id;
  }
 }
 await tx.update(providerConnections).set({settings:sql`${providerConnections.settings} || ${{initialTraktImport:{accountGeneration:connection.accountGeneration,jobs,completedAt:kinds.length?null:new Date().toISOString()}}}::jsonb`})
  .where(and(eq(providerConnections.id,connection.id),eq(providerConnections.accountGeneration,connection.accountGeneration)));
 return jobs;
}

/** Withdraw old work with the preference change, so re-enabling cannot replay it. */
export async function cancelDisabledTraktJobs(tx: Tx, connection: typeof providerConnections.$inferSelect, previous?: Record<string, unknown>) {
  const sync = traktPreferences(connection.settings);
  const before = previous && traktPreferences(previous);
  if (!sync.import.live) {
    await tx.update(socialLiveState).set({ workId: null, remoteId: null, expiresAt: null })
      .where(and(eq(socialLiveState.connectionId, connection.id), eq(socialLiveState.accountGeneration, connection.accountGeneration),
        isNotNull(socialLiveState.workId)));
  }
  const selected = (direction: TraktDirection, feature: TraktFeature) => {
    const selected: Partial<Record<TraktFeature, boolean>> = sync[direction];
    return selected[feature] === true;
  };
  const changed = (direction: TraktDirection, feature: TraktFeature) => {
    const old: Partial<Record<TraktFeature, boolean>> | undefined = before?.[direction];
    return !!old && (old[feature] === true) !== selected(direction, feature);
  };
  const kinds = (['import','export'] as const).flatMap(direction => traktJobKinds[direction].filter(kind => {
    if (kind === 'trakt.export') return false;
    if (kind === 'trakt.live' && before && before.import.history !== sync.import.history) return true;
    const features = traktJobFeatures(kind);
    // A combined import can keep running with any selected category, unless
    // the selection changed midway through that snapshot.
    return !features.some(feature => selected(direction, feature)) || features.some(feature => changed(direction, feature));
  }));
  const categories = trackingFeatures.filter(feature => !selected('export', feature) || changed('export', feature));
  const cancelCombined = changed('import', 'lists');
  if (!kinds.length && !categories.length && !cancelCombined) return;
  await tx.update(outboxActions).set({
    state: 'cancelled', lastError: 'Cancelled after Trakt connection permissions changed.', updatedAt: new Date(), lockedAt: null,
  }).where(and(eq(outboxActions.connectionId, connection.id), eq(outboxActions.accountGeneration, connection.accountGeneration),
    or(kinds.length ? inArray(outboxActions.kind, kinds) : undefined,
      cancelCombined ? and(eq(outboxActions.kind, 'trakt.import'), sql`${outboxActions.payload}->>'includeLists'='true'`) : undefined,
      categories.length ? and(eq(outboxActions.kind, 'trakt.export'), inArray(sql<string>`${outboxActions.payload}->>'category'`, categories)) : undefined),
    inArray(outboxActions.state, ['pending', 'running', 'failed'])));
}

// A connection ID is reused across Trakt logins. Bind the backfill to an
// independent source identity at consent time, even if export is enabled
// later in Settings. Multiple possible sources need explicit review.
export async function historyBackfillSource(db: Pick<Tx,'execute'>, userId: string, destination: string) {
  const accounts = await db.execute<{id:string; same_service:boolean}>(sql`
    select src.id,src.instance_id=dest.instance_id and src.server_identity=dest.server_identity
      and src.external_user_id<>dest.external_user_id as same_service
    from sync_accounts dest join sync_accounts src on src.user_id=dest.user_id and src.provider=dest.provider
    where dest.id=${destination} and dest.user_id=${userId} and dest.provider='trakt' and src.id<>dest.id limit 2`);
  if (accounts.length > 1 || (accounts.length && !accounts[0].same_service))
    throw new AppError(409,'History backfill requires a single verified source on this Trakt connection.');
  return accounts[0]?.id ?? null;
}

/** Seed existing native state once, in the same transaction as explicit export consent. */
export async function enqueueExistingTraktShowTracking(
  tx: Tx, connection: typeof providerConnections.$inferSelect, previous?: Record<string, unknown>,previewId?:string
) {
  const before = traktPreferences(previous ?? {}).export;
  const selected = traktPreferences(connection.settings).export;
  const { userId, id: connectionId, accountGeneration } = connection;
  if (selected.history && previewId) {
    // Pre-preview backfills cannot run under the new approval. Retire only the
    // superseded jobs. Delivery checkpoints still guard against duplicate plays.
    await tx.update(outboxActions).set({
      state: 'cancelled', lockedAt: null, updatedAt: new Date(), lastError: 'Superseded by a new Trakt history preview.',
    }).where(and(eq(outboxActions.connectionId, connectionId), eq(outboxActions.accountGeneration, accountGeneration),
      eq(outboxActions.kind, 'trakt.export'), eq(outboxActions.compactionKey, 'trakt-history-backfill'),
      sql`${outboxActions.payload}->>'previewId' is distinct from ${previewId}`,
      inArray(outboxActions.state, ['pending', 'running', 'failed'])));
  }
  if (selected.history && (previewId || !before.history) && await canSeedHistory(tx, connectionId, accountGeneration)) {
    if (!connection.syncAccountId) throw new AppError(409,'Verify the Trakt account before enabling history export.');
    const sourceAccountId = previewId?null:await historyBackfillSource(tx,userId,connection.syncAccountId);
    await tx.insert(outboxActions).values({ userId, connectionId, accountGeneration, kind:'trakt.export',
      payload:{category:'history', backfill:true, previewId,sourceAccountId, destinationAccountId:connection.syncAccountId, before:new Date().toISOString(), _jobPurpose:'scheduled'},
      compactionKey:'trakt-history-backfill' });
  }
  const seedStatus = selected.trackingStatus && !before.trackingStatus;
  const seedRewatch = selected.rewatch && !before.rewatch;
  if (!seedStatus && !seedRewatch) return;
  await tx.execute(sql`
      insert into outbox_actions (user_id, connection_id, account_generation, kind, payload, compaction_key)
      select ${userId}::uuid, ${connectionId}::uuid, ${accountGeneration}::uuid, 'trakt.export',
        jsonb_strip_nulls(jsonb_build_object('mediaId', edit.media_id, 'category', edit.category, 'occurredAt', edit.date)),
        'trakt:' || edit.category || ':' || edit.media_id
      from (
        select media_id, 'trackingStatus' as category, null::timestamptz as date
        from tracking_state where ${seedStatus} and user_id=${userId} and (paused or dropped)
        union all
        select media_id, 'rewatch', started_at from rewatches where ${seedRewatch} and user_id=${userId}
      ) edit join media on media.id=edit.media_id
      where not ${isAnthologyRoot(sql`edit.media_id`)}
        and exists (select 1 from external_ids identity where identity.media_id=edit.media_id and
          ((media.kind='show' and identity.media_kind='show' and identity.provider in ('trakt','tmdb','tvdb','imdb'))
            or (media.kind='season' and identity.media_kind='season' and identity.provider=${anthologyTmdb})))
        and not exists (select 1 from sync_values review where review.connection_id=${connectionId}
          and review.media_id=edit.media_id and review.category=edit.category and review.conflict)
    `);
}

async function canSeedHistory(tx: Tx, connectionId: string, accountGeneration: string) {
  const [pending] = await tx.select({ id: outboxActions.id }).from(outboxActions).where(and(
    eq(outboxActions.connectionId, connectionId), eq(outboxActions.accountGeneration, accountGeneration),
    eq(outboxActions.compactionKey,'trakt-history-backfill'),
    inArray(outboxActions.state,['pending','running','failed']))).limit(1);
  return !pending;
}

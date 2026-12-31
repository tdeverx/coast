import { requireFeature, requireFeatureInTransaction, getFeatureConfig } from '#lib/server/features.js';
import { AppError } from '#lib/server/security/errors.js';
import { context, classifyFailure, diagnosticErrorCode, logDiagnostic } from '#lib/server/diagnostics/index.js';
import { correlationId } from '#lib/diagnostics.js';
import { conflictPreference } from '#lib/sync/preference.server.js';
import * as v from 'valibot';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { getDb, type Database } from '#lib/server/db/index.js';
import {
  providerInstances,
  providerConnections,
  mediaRequests,
  media,
  externalIds,
  outboxActions,
  syncValues,
  providerJobSnapshots,
  availability,
  seasons,
} from '#lib/server/db/schema.js';
import { enqueueAction, PermanentActionError, type OutboxAction } from '#lib/server/queue/index.js';
import {
  SeerrAdapter,
  canRequest,
  groupDestination,
  requestClaimsQuality,
  seerrSeasonCoverage,
  seerrAllows,
  SeerrPermission,
  requestSchema,
  type SeerrRequest,
} from '#lib/providers/seerr/adapter.server.js';
import { ProviderActionError, requestDeliveryMessages, requestDestinationLock, type DiscoverKind } from '#lib/providers/contracts.js';
import { notifyMany } from '#lib/server/notifications/index.js';
import { track, trackInTransaction } from '#lib/core/tracking/service.server.js';
import { getInstance, instanceFetchConfig } from '#lib/providers/instances.server.js';
import { connectionFor } from '#lib/providers/connections.server.js';
import { getSeerr, assertSeerrAccount, ownSeerr } from '#lib/providers/seerr/connection.server.js';
import { ProviderHttpError } from '#lib/server/security/provider-fetch.js';
import { anthologySeason, anthologyTmdb, isAnthologyRoot } from '#lib/catalogue/anthology.server.js';
import { heldSeasons, linkedSeasons } from '#lib/catalogue/show-links.server.js';
import { jobExecution, jobCheckpoint, readJobCheckpoint, saveJobCheckpoint } from '#lib/server/queue/execution.js';
import { readerOf } from './reader.server';
import { createRequestPlaybackCheck, requestPlaybackCandidates } from './playback-readiness.server';

const uuid = v.pipe(v.string(), v.uuid());
/** Still in the way of asking again. What admins were told may be removed isn't: whether it is still there, Seerr knows. */
const stands = sql`(${mediaRequests.state} in ('pending','approved','processing') or ${mediaRequests.state} = 'available' and ${mediaRequests.removeToldAt} is null)`;
const requestTimestamp = v.pipe(v.string(), v.isoTimestamp(), v.check(value => Number.isFinite(Date.parse(value))));
type RequestState = typeof mediaRequests.$inferSelect.state;

function seerrRequestState(remote: SeerrRequest): RequestState {
  const mediaStatus = remote.is4k ? remote.media?.status4k : remote.media?.status;
  if (remote.status === 3) return 'declined';
  if (remote.status === 4) return 'failed';
  if (remote.status === 5 || mediaStatus === 5) return 'available';
  if (remote.status === 2) return mediaStatus === 3 || mediaStatus === 4 ? 'processing' : 'approved';
  return 'pending';
}

const requestNoticeTitles: Record<RequestState, string> = {
  pending: 'Request pending approval', approved: 'Your request was accepted', processing: 'Your request is in progress',
  available: 'Your requested title is ready to watch', declined: 'Your request was declined',
  failed: 'Your request could not be completed', cancelled: 'Your request was cancelled',
};

/** How long something can be taken back before Seerr hears of it. A little longer than the interface offers it. */
export const undoSeconds = 10;

type RequestOption = ReturnType<typeof groupDestination>[number] & {
  instanceId: string;
  connectionId: string;
  permissions: number;
  externalUserId: number;
  seasons: Awaited<ReturnType<SeerrAdapter['details']>>['seasons'];
  existing: Awaited<ReturnType<SeerrAdapter['details']>>['mediaInfo'];
  variants: { standard: RequestVariant | null; fourK: RequestVariant | null };
};

type RequestVariant = import('#lib/media/requests.js').RequestVariant;

type RequestCache = {
  version: 3;
  at: number;
  linkedInstanceId: string;
  linkedUserId: string;
  options: RequestOption[];
};

export async function requestIdentity(mediaId: string) {
  const [source] = await getDb().select({
    externalId: externalIds.externalId, kind: externalIds.mediaKind, season: seasons.seasonNumber,
    provider: externalIds.provider,
  }).from(externalIds).leftJoin(seasons, eq(seasons.mediaId, externalIds.mediaId))
    .where(and(eq(externalIds.mediaId, mediaId), sql`(
      (${externalIds.provider}='tmdb' and ${externalIds.mediaKind} in ('movie','show') and not ${isAnthologyRoot(mediaId)})
      or (${externalIds.provider}=${anthologyTmdb} and ${externalIds.mediaKind}='season')
    )`));
  if (!source || (source.provider === anthologyTmdb && (source.season ?? 0) <= 0)) return;
  return {
    id: Number(source.externalId), kind: (source.kind === 'movie' ? 'movie' : 'show') as DiscoverKind,
    season: source.provider === anthologyTmdb ? source.season : null,
  };
}

/** Classic Coast lets a managed profile ask for more of what is in its library. The new interface also for what its home allows, and there the owner answers first. */
async function managedRequestVisible(userId: string, mediaId: string, wide: boolean, db: Pick<Database,'select'> = getDb()) {
  const rule = wide ? sql`coast_home_may_see` : sql`coast_managed_work_visible`;
  const [row] = await db.select({ visible:sql<boolean>`${rule}(${userId}::uuid,${mediaId}::uuid)` }).from(media).where(eq(media.id,mediaId));
  return row?.visible === true;
}
/** Who gets to answer what the managed profiles of a home ask for: its owner, and nobody else. */
export const homeOwnerOf = (db: Pick<Database,'execute'>, memberId: string) => db.execute<{ id: string; name: string }>(sql`
  select p.owner_id as id,coalesce(nullif(m.settings#>>'{profile,displayName}',''),m.username) as name from home_profiles p join users m on m.id=p.member_id join users o on o.id=p.owner_id and not o.disabled where p.member_id=${memberId}::uuid`).then(rows => Array.from(rows)[0]);
/** Tells the owner of a home that one of its profiles wants something. Only the newest note about it stays. */
export async function askHomeOwner(db: Pick<Database,'execute'|'select'>, request: Pick<RequestRow,'id'|'userId'|'mediaId'>, again = false) {
  const owner = await homeOwnerOf(db,request.userId);
  if (!owner) return;
  const [title] = await db.select({title:media.title}).from(media).where(eq(media.id,request.mediaId)), sourceKey = `home-request:${request.id}`;
  await db.execute(sql`delete from notifications where user_id=${owner.id}::uuid and source_key=${sourceKey}`);
  await notifyMany([{userId:owner.id,kind:'home-request',title:`${owner.name} ${again ? 'still wants' : 'wants'} ${title?.title ?? 'a title'}`,body:title?.title,sourceKey,
    data:{actorId:request.userId,subjectId:request.id,workId:request.mediaId,destination:`/requests?answer=${request.id}`}}],db);
}

/** A season that TMDB keeps as a show of its own is asked for there. Under the root it is one more season. */
async function withLinked(userId: string, mediaId: string, options: RequestOption[], signal?: AbortSignal) {
  const linked = options.length ? await linkedSeasons(mediaId) : [];
  for (const partId of new Set(linked.map(one => one.partId))) {
    const theirs = await requestOptions(userId, partId, signal), mine = linked.filter(one => one.partId === partId);
    for (const option of options) {
      const part = theirs.find(one => one.instanceId === option.instanceId && one.id === option.id);
      if (!part) continue;
      const under = <T,>(rows: readonly T[], number: (row: T) => number, put: (row: T, number: number) => T) => rows.flatMap(row =>
        mine.filter(one => one.partSeason === number(row)).map(one => put(row, one.number)));
      option.seasons = [...option.seasons, ...under(part.seasons, one => one.seasonNumber, (one, seasonNumber) => ({ ...one, seasonNumber }))
        .filter(one => !option.seasons.some(known => known.seasonNumber === one.seasonNumber))];
      const variants = { ...option.variants };
      for (const quality of ['standard', 'fourK'] as const) {
        const variant = variants[quality], other = part.variants[quality];
        if (!variant || !other) continue;
        const more = under(other.seasons, one => one.number, (one, number) => ({ ...one, number })).filter(one => !variant.seasons.some(known => known.number === one.number));
        const seasons = [...variant.seasons, ...more];
        variants[quality] = { ...variant, seasons, requestable: variant.requestable || other.requestable && more.some(one => !one.available && !one.blockedReason && (!one.requested || one.joins)),
          available: seasons.every(one => one.available), requested: variant.requested || more.some(one => one.requested) };
      }
      option.variants = variants;
    }
  }
  return options;
}

/** Loaded when first needed: automations read requests, so the two can't import each other at the top. */
const automationEngine = () => import('#lib/server/automations/engine.server.js');
export async function requestOptions(userId: string, mediaId: string, signal?: AbortSignal) {
  signal?.throwIfAborted();
  const config=await getFeatureConfig(userId);
  signal?.throwIfAborted();
  if (!config.features.requests||!config.features.screen) return [];
  if (config.homeOwnerId && !await managedRequestVisible(userId,mediaId,config.features.newInterface)) return [];
  const mapping = await requestIdentity(mediaId);
  signal?.throwIfAborted();
  if (!mapping) return [];
  const queues = await (await automationEngine()).gated();
  const held = mapping.kind === 'show' ? await heldSeasons(userId, mediaId) : [];
  const instances = await getDb()
    .select()
    .from(providerInstances)
    .where(and(eq(providerInstances.provider, 'seerr'), eq(providerInstances.enabled, true)));
  const options: RequestOption[] = [];
  for (const instance of instances)
    try {
      signal?.throwIfAborted();
      const { adapter, account, connection, linkedJellyfinUserId, homeQuotaRemaining } = await getSeerr(
          userId,
          instance.id, undefined, signal
        ),
        kind = mapping.kind;
      const [servers, details, local, remainingQuota] = await Promise.all([
        adapter.servers(kind),
        adapter.details(kind, mapping.id),
        getDb()
          .select()
          .from(mediaRequests)
          .where(
            and(
              eq(mediaRequests.mediaId, mediaId),
              eq(mediaRequests.instanceId, instance.id),
              stands
            )
          ),
        homeQuotaRemaining?.(kind),
      ]);
      details.seasons = details.seasons.filter(season => season.seasonNumber > 0);
      if (mapping.season !== null) {
        const localSeason = mapping.season;
        const translate = <T extends { seasonNumber: number }>(rows: readonly T[]) =>
          rows.filter(row => row.seasonNumber === 1).map(row => ({ ...row, seasonNumber: localSeason }));
        details.seasons = translate(details.seasons);
        if (details.mediaInfo) {
          if (details.mediaInfo.seasons) details.mediaInfo.seasons = translate(details.mediaInfo.seasons);
          for (const request of details.mediaInfo.requests ?? []) request.seasons = translate(request.seasons);
        }
      }
      signal?.throwIfAborted();
      const destinations = groupDestination(
        instance.id,
        instance.name,
        servers,
        account.permissions,
        kind
      );
      const verified: RequestOption[] = [];
      for (const destination of destinations) {
        const variant = (is4k: boolean, serverId: number | undefined) => {
          if (serverId === undefined || (is4k && !destination.can4k)) return null;
          const requested = (details.mediaInfo?.requests || []).filter(r => requestClaimsQuality(r,is4k));
          // What someone else's request still waits for here takes nothing: whichever gets to Seerr first counts there, and the other joins it.
          const pending = local.filter((r) => r.is4k === is4k && r.serverId === serverId && (r.userId === userId || r.externalId));
          const seasons = details.seasons
            .filter((s) => s.episodeCount > 0)
            .map((s) => {
              const remote = requested.filter((r) =>
                r.seasons.some(
                  (season) => season.seasonNumber === s.seasonNumber
                )
              );
              const localScope = pending.filter((r) => r.seasons.includes(s.seasonNumber));
              const stored = details.mediaInfo?.seasons.find(n => n.seasonNumber === s.seasonNumber);
              const coverage = seerrSeasonCoverage(is4k ? stored?.status4k : stored?.status);
              const here = held.some(one => one.number === s.seasonNumber && (!is4k || one.sharp));
              const asked = remote.length > 0 || localScope.length > 0;
              const mine = remote.some((r) => r.requestedBy?.id === account.id) || localScope.some((r) => r.userId === userId);
              return {
                number: s.seasonNumber,
                requested: asked,
                mine,
                available: coverage === 'Available' || here,
                ...(asked && !mine && !here && coverage !== 'Available' && coverage !== 'Blocked' ? {joins:true} : {}),
                ...(coverage && coverage !== 'Available' && !here ? {blockedReason:coverage}:{}),
              };
            });
          const here = (is4k ? details.mediaInfo?.status4k : details.mediaInfo?.status) === 5;
          const requestable =
            kind === 'show'
              ? seasons.some((s) => !s.requested && !s.available && !s.blockedReason)
              : !requested.length && !pending.length && !here;
          const joins = kind === 'show' ? seasons.some((s) => s.joins)
            : !requestable && !here && !requested.some((r) => r.requestedBy?.id === account.id) && !pending.some((r) => r.userId === userId);
          return { serverId, requestable:joins || requestable && (remainingQuota !== 0 || queues), seasons, ...(queues ? {queues} : {}), ...(joins && kind !== 'show' ? {joins} : {}),
            quotaRemaining:Number.isFinite(remainingQuota) ? remainingQuota : undefined,
            available: kind === 'show' ? !!seasons.length && seasons.every(season => season.available)
              : here,
            requested: requested.length > 0 || pending.length > 0,
          };
        };
        const standard = variant(false, destination.standardServerId),
          fourK = variant(true, destination.fourKServerId);
        if (!standard && !fourK) continue;
        verified.push({
          ...destination,
          instanceId: instance.id,
          connectionId: connection.id,
          permissions: account.permissions,
          externalUserId: account.id,
          seasons: details.seasons,
          existing: details.mediaInfo,
          variants: { standard, fourK },
        });
      }
      options.push(...verified);
      const [saved] = await getDb()
        .select()
        .from(providerConnections)
        .where(eq(providerConnections.id, connection.id));
      const cache = Object.fromEntries(
        Object.entries(
          (saved.settings.requestOptionsCache as Record<string, RequestCache>) || {}
        )
          .filter(([id, entry]) => id !== mediaId && Date.now() - entry.at < 30 * 60000)
          .slice(-19)
      );
      cache[mediaId] = {
        version: 3,
        at: Date.now(),
        linkedInstanceId: instance.linkedMediaInstanceId!,
        linkedUserId: linkedJellyfinUserId,
        options: verified,
      };
      signal?.throwIfAborted();
      await getDb()
        .update(providerConnections)
        .set({
          settings: sql`${providerConnections.settings} || ${{ requestOptionsCache: cache }}::jsonb`,
        })
        .where(eq(providerConnections.id, connection.id));
    } catch (error) {
      signal?.throwIfAborted();
      // A recently verified dialog can still create durable work during an outage. Dispatch always rechecks it.
      const status = (error as { status?: number }).status;
      const invalid = v.isValiError(error);
      if (invalid || !(error instanceof ProviderActionError) && (status === undefined || status === 429 || status >= 500))
        void logDiagnostic('warn', 'application.failed', {
          operation: 'requests', stage: 'request-options', provider: 'seerr', status,
          failure: classifyFailure(error), errorCode: invalid ? 'provider.invalid-data' : diagnosticErrorCode(error),
        });
      if (
        config.homeOwnerId || error instanceof ProviderActionError ||
        invalid ||
        (status !== undefined && status !== 429 && status < 500)
      )
        continue;
      try {
        await instanceFetchConfig(instance);
        const [connection] = await getDb()
          .select()
          .from(providerConnections)
          .where(
            and(
              eq(providerConnections.userId, userId),
              eq(providerConnections.instanceId, instance.id),
              eq(providerConnections.status, 'connected')
            )
          );
        const cached = (
          connection?.settings.requestOptionsCache as Record<string, RequestCache> | undefined
        )?.[mediaId];
        if (
          cached?.version !== 3 ||
          Date.now() - cached.at > 30 * 60000 ||
          cached.linkedInstanceId !== instance.linkedMediaInstanceId
        )
          continue;
        await getInstance(cached.linkedInstanceId, 'jellyfin');
        const [linked] = await getDb()
          .select()
          .from(providerConnections)
          .where(
            and(
              eq(providerConnections.userId, userId),
              eq(providerConnections.instanceId, cached.linkedInstanceId),
              eq(providerConnections.status, 'connected'),
              eq(providerConnections.externalUserId, cached.linkedUserId)
            )
          );
        signal?.throwIfAborted();
        if (linked) options.push(...cached.options);
      } catch {
        signal?.throwIfAborted();
        /* Revoked policy or a missing verified account cannot use cached capabilities. */
      }
    }
  signal?.throwIfAborted();
  return mapping.kind === 'show' ? withLinked(userId, mediaId, options, signal) : options;
}

export async function requestMedia(userId: string, input: unknown): Promise<typeof mediaRequests.$inferSelect & { /** What was asked for along with it, for the seasons that are shows of their own. */ also?: string[] }> {
  const config = await requireFeature(userId,'requests');
  await requireFeature(userId,'screen');
  const data = v.parse(
    v.object({
      mediaId: uuid,
      instanceId: uuid,
      is4k: v.optional(v.boolean(), false),
      seasons: v.optional(v.array(v.pipe(v.number(), v.integer(), v.minValue(1))), []),
      addToWatchlist: v.optional(v.boolean(), true),
      // It leaves a little later, so whoever asked can still take it back or change it before anyone sees it.
      undo: v.optional(v.boolean(), false),
      // Admins hear of it once everyone who asked for it has watched it.
      removeWatched: v.optional(v.boolean(), false),
    }),
    input
  );
  // The owner of a home answers what its managed profiles ask for in the new interface, before anyone else hears of it.
  const asksOwner = !!config.homeOwnerId && config.features.newInterface;
  if (config.homeOwnerId && !await managedRequestVisible(userId,data.mediaId,asksOwner))
    throw new AppError(404,'This title is unavailable in your library.');
  const requested = [...new Set(data.seasons)].sort((a, b) => a - b);
  const linked = requested.length ? (await linkedSeasons(data.mediaId)).filter(one => requested.includes(one.number)) : [];
  if (linked.length) {
    const own = requested.filter(number => !linked.some(one => one.number === number)), made = [];
    if (own.length) made.push(await requestMedia(userId, { ...data, seasons: own }));
    for (const [mediaId, seasons] of Map.groupBy(linked, one => one.partId))
      made.push(await requestMedia(userId, { ...data, mediaId, seasons: seasons.map(one => one.partSeason), addToWatchlist: false }));
    if (!own.length && data.addToWatchlist && !config.homeOwnerId) await track(userId, { mediaId: data.mediaId, action: 'watchlist', value: true });
    return { ...made[0]!, also: made.slice(1).map(({ id }) => id) };
  }
  const matchesSelection = (row: {seasons:number[]}) => row.seasons.length === requested.length &&
    requested.every(season => row.seasons.includes(season));
  const duplicate = async () => {
    const existing = await getDb()
      .select()
      .from(mediaRequests)
      .where(
        and(
          eq(mediaRequests.userId, userId),
          eq(mediaRequests.mediaId, data.mediaId),
          eq(mediaRequests.instanceId, data.instanceId),
          eq(mediaRequests.is4k, data.is4k),
          stands
        )
      );
    return existing.find(matchesSelection);
  };
  const prior = await duplicate();
  if (prior) return prior;
  const options = await requestOptions(userId, data.mediaId),
    destination = options.find((x) => x.instanceId === data.instanceId);
  if (!destination || (data.is4k && !destination.can4k)) {
    const existing = await duplicate();
    if (existing) return existing;
    throw new Error('This destination is not available for your account.');
  }
  const { connection } = await connectionFor(userId, destination.connectionId, 'seerr'),
    serverId = data.is4k ? destination.fourKServerId : destination.standardServerId;
  if (serverId === undefined) throw new Error('This quality variant is not configured.');
  const item = await requestIdentity(data.mediaId);
  if (!item) throw new Error('Choose an individual season to request this anthology.');
  if (
    item.kind === 'show' &&
    (!requested.length ||
      requested.some(
        (n) => !destination.seasons.some((s) => s.seasonNumber === n && s.episodeCount > 0)
      ))
  )
    throw new Error('Choose at least one valid season.');
  const queues = await (await automationEngine()).gated();
  let made: { request: string; person: string; title: string; quota: number | null; units: number } | undefined;
  const asked = await getDb().transaction(async (tx) => {
    await requireFeatureInTransaction(tx,userId,'requests');
    await requireFeatureInTransaction(tx,userId,'screen');
    if (config.homeOwnerId && !await managedRequestVisible(userId,data.mediaId,asksOwner,tx))
      throw new AppError(404,'This title is unavailable in your library.');
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId},0))`);
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${requestDestinationLock(data.mediaId,data.instanceId,serverId,data.is4k)},0))`
    );
    const existing = await tx
      .select()
      .from(mediaRequests)
      .where(
        and(
          eq(mediaRequests.mediaId, data.mediaId),
          eq(mediaRequests.instanceId, data.instanceId),
          eq(mediaRequests.serverId, serverId),
          eq(mediaRequests.is4k, data.is4k),
          stands
        )
      );
    const remote = (destination.existing?.requests || []).filter(r => requestClaimsQuality(r,data.is4k));
    const own = existing.filter((r) => r.userId === userId), ownRemote = remote.filter((r) => r.requestedBy?.id === destination.externalUserId);
    // Others have these in Seerr. Whoever wants them too joins that request once this one gets there, which takes none of their quota.
    const others = [...existing.filter((r) => r.userId !== userId && r.externalId), ...remote.filter((r) => !ownRemote.includes(r))];
    const claimed = new Set([...others.flatMap((r) => 'userId' in r ? r.seasons : r.seasons.map((s) => s.seasonNumber))]);
    const taken = new Set([
      ...own.flatMap((r) => r.seasons),
      ...ownRemote.flatMap((r) => r.seasons.map((s) => s.seasonNumber)),
      ...(destination.existing?.seasons || [])
        .filter((s) => { const coverage = seerrSeasonCoverage(data.is4k ? s.status4k : s.status);
          return coverage && (coverage === 'Available' || coverage === 'Blocked' || !claimed.has(s.seasonNumber)); })
        .map((s) => s.seasonNumber),
      ...((data.is4k ? destination.variants.fourK : destination.variants.standard)?.seasons ?? []).filter((s) => s.available).map((s) => s.number),
    ]);
    const remaining = requested.filter((n) => !taken.has(n));
    const units = item.kind === 'show' ? remaining.filter((n) => !claimed.has(n)).length : others.length ? 0 : 1;
    const quota = (data.is4k ? destination.variants.fourK : destination.variants.standard)?.quotaRemaining;
    if (!queues && quota !== undefined && units > quota)
      throw new AppError(403,requestDeliveryMessages['request-quota']);
    if (
      !own.length &&
      ((item.kind === 'movie' &&
        (ownRemote.length ||
          (data.is4k ? destination.existing?.status4k : destination.existing?.status) === 5)) ||
        (item.kind === 'show' && !remaining.length))
    )
      throw new AppError(409,'This version or season selection is already available or requested.');
    if (own.length && (item.kind === 'movie' || !remaining.length)) {
      const mine = own.find(matchesSelection);
      if (mine) return mine;
      throw new AppError(409,'This version or season selection has already been requested.');
    }
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${`${userId}:${connection.id}`},0))`
    );
    const [request] = await tx
      .insert(mediaRequests)
      .values({
        userId,
        mediaId: data.mediaId,
        instanceId: data.instanceId,
        is4k: data.is4k,
        seasons: remaining,
        serverId,
        removeWatched: data.removeWatched,
        state: 'pending',
        homeWaits: asksOwner,
      })
      .returning();
    if (asksOwner) { await askHomeOwner(tx,request); return request; }
    // With an automation for requests on, the request waits here first. What lets it go queues the same job. One that only joins others' takes nothing, so it never waits.
    if (queues && units) await tx.execute(sql`insert into request_holds(request_id,automation_id,why,turn) values(${request.id},'coast','new',clock_timestamp())`);
    else await tx.insert(outboxActions).values({
      correlationId: correlationId(context.getStore()),
      userId,
      connectionId: connection.id,
      kind: 'seerr.request',
      payload: { requestId: request.id },
      ...(data.undo ? { nextAttemptAt: sql`clock_timestamp() + make_interval(secs => ${undoSeconds})` } : {}),
      createdAt: sql`clock_timestamp()`,
    });
    if (units) made = { request: request.id, person: userId, title: data.mediaId, quota: quota ?? null, units };
    if (data.addToWatchlist && !config.homeOwnerId)
      await trackInTransaction(tx, userId, {
        mediaId: data.mediaId,
        action: 'watchlist',
        value: true,
      });
    return request;
  });
  // Automations hear of it once it is kept, so the answer already says whether it went on or waits. What fails here
  // never fails the request: the timed round picks it up.
  if (made) await automationEngine().then(engine => engine.requested(made!)).catch(() => {});
  return asked;
}

const seerrCheckpointSchema=v.object({task:v.literal('seerr-sync'),scanId:uuid,
  phase:v.picklist(['scanning','missing','conflicts','complete']),offset:v.pipe(v.number(),v.integer(),v.minValue(0),v.maxValue(100100)),
  next:v.pipe(v.number(),v.integer(),v.minValue(0),v.maxValue(100)),after:v.nullable(uuid)});
type SeerrCheckpoint=v.InferOutput<typeof seerrCheckpointSchema>;
const seerrPageSchema=v.object({task:v.literal('seerr-sync-page'),scanId:uuid,offset:v.number(),
  /** Of this person's own requests there are no more after it. The ones they joined come along with it. */
  last:v.optional(v.boolean()),results:v.pipe(v.array(requestSchema),v.maxLength(200))});

/** A bounded page snapshot survives slow metadata work. The scan marker is
 * separate from visible status timestamps and never proves remote deletion. */
export async function refreshRequests(userId:string,instanceId:string,expected?:{connectionId:string;accountGeneration:string}) {
  const {adapter,connection,account,scope}=await getSeerr(userId,instanceId,expected);
  type Tx=Parameters<Parameters<Database['transaction']>[0]>[0];
  const db=getDb(),execution=jobExecution.getStore();
  const guarded=<T>(work:(tx:Tx)=>Promise<T>)=>db.transaction(async tx=>{await assertSeerrAccount(tx,scope);return work(tx);});
  await guarded(async()=>{});
  const saved=await readJobCheckpoint();
  let point:SeerrCheckpoint=saved?v.parse(seerrCheckpointSchema,saved):{task:'seerr-sync',scanId:crypto.randomUUID(),phase:'scanning',offset:0,next:0,after:null};
  const retain=async(tx:Tx,next:SeerrCheckpoint)=>{await saveJobCheckpoint(next,tx);point=next;};
  const expired=()=>!!execution&&performance.now()-execution.started>=10_000;
  const checkPlayback = createRequestPlaybackCheck(scope);
  const {importTmdb}=await import('#lib/catalogue/service.server.js');
  while(point.phase==='scanning'){
    if(point.offset>100000)throw new Error('Seerr request sync exceeded the supported page bound.');
    const [stored]=execution?await db.select().from(providerJobSnapshots).where(eq(providerJobSnapshots.actionId,execution.id)):[];
    if(!stored&&point.next>0){
      // A partial-page cursor is meaningful only with its original page. Older
      // installations may have expired it; restart a complete census instead
      // of slicing a newly fetched, potentially reordered response.
      await guarded(tx=>retain(tx,{task:'seerr-sync',scanId:crypto.randomUUID(),phase:'scanning',offset:0,next:0,after:null}));
      continue;
    }
    if(stored&&(stored.connectionId!==connection.id||stored.accountGeneration!==connection.accountGeneration))
      throw new PermanentActionError('The request scan account changed.');
    let page: v.InferOutput<typeof seerrPageSchema>;
    if(stored){
      page=v.parse(seerrPageSchema,stored.data);
      if(page.scanId!==point.scanId||page.offset!==point.offset)throw new PermanentActionError('The request scan page changed.');
    }else{
      await guarded(async()=>{});
      const remote=await adapter.requests(point.offset,false,account);
      const last=remote.results.length<100,shared=last?await joinedRequests(userId,instanceId,new Set(remote.results.map(one=>String(one.id)))):[];
      page=v.parse(seerrPageSchema,{task:'seerr-sync-page',scanId:point.scanId,offset:point.offset,last,results:[...remote.results,...shared]});
      if(execution)await guarded(async tx=>{
        await tx.insert(providerJobSnapshots).values({actionId:execution.id,connectionId:connection.id,accountGeneration:connection.accountGeneration,data:page});
        await retain(tx,point);
      });
    }
    if(point.next>page.results.length)throw new PermanentActionError('The request scan cursor is invalid.');
    const remaining=page.results.slice(point.next);
    // The commit reads all current requests under the account lock. Only
    // metadata resolution and playback probes need a preliminary lookup.
    const externalIds=remaining.filter(remote=>remote.media?.tmdbId||seerrRequestState(remote)==='available')
      .map(remote=>String(remote.id));
    const known=externalIds.length?await db.select().from(mediaRequests).where(and(eq(mediaRequests.userId,userId),eq(mediaRequests.instanceId,instanceId),inArray(mediaRequests.externalId,externalIds))):[];
    const knownById=new Map(known.map(request=>[request.externalId,request]));
    const candidates = await requestPlaybackCandidates(scope, remaining.flatMap(remote => {
      const request = knownById.get(String(remote.id));
      return request && seerrRequestState(remote) === 'available' ? [{
        requestId: remote.id, mediaId: request.mediaId, is4k: request.is4k, seasons: request.seasons,
        previousId: request.state === 'available' ? request.playbackVerifiedSourceId : null,
      }] : [];
    }));
    const sourceVersions = new Map([...candidates.values()].flatMap(rows => rows.map(row => [row.id, row] as const)));
    type Prepared={remote:SeerrRequest;workId?:string;seasonNumbers:number[];state:RequestState;sourceId:string|null;pendingIds:string[];probedIds:string[]};
    let pending:Prepared[]=[];
    async function commit(next:number,complete:boolean){
      await guarded(async tx=>{
        const ids=pending.map(({remote})=>String(remote.id));
        // Resolve the page again under the account fence: an interactive/direct
        // observation may have committed while metadata was being fetched.
        const current=ids.length?await tx.select().from(mediaRequests).where(and(eq(mediaRequests.userId,userId),eq(mediaRequests.instanceId,instanceId),inArray(mediaRequests.externalId,ids))):[];
        const byId=new Map(current.map(request=>[request.externalId,request]));
        const checkedIds = [...new Set(pending.flatMap(row => row.sourceId ? [row.sourceId, ...row.probedIds] : row.probedIds))];
        const checked = checkedIds.length ? await tx.select({
          id: availability.id, mediaId: availability.mediaId, verifiedAt: sql<string>`${availability.verifiedAt}::text`,
        }).from(availability).where(and(
          eq(availability.userId,userId),eq(availability.connectionId,scope.linkedConnectionId),eq(availability.state,'available'),
          inArray(availability.id,checkedIds))) : [];
        // The linked account lock also fences Jellyfin sync. Evidence from
        // before a newer catalogue observation cannot change the request.
        const present = new Set(checked.filter(row => {
          const observed = sourceVersions.get(row.id);
          return observed?.mediaId === row.mediaId && observed.verifiedAt === row.verifiedAt;
        }).map(row => row.id));
        const readyIds = new Set<string>(), pendingSourceIds = new Set<string>(), probedSourceIds = new Set<string>();
        const updates: {id:string; state:RequestState; sourceId:string|null; createdAt?:Date; changed:boolean}[]=[];
        const insertions:typeof mediaRequests.$inferInsert[]=[],notices:{id:string;mediaId:string;remoteId:number;state:RequestState}[]=[];
        for(const entry of pending){
          const {remote,workId}=entry;
          const local=byId.get(String(remote.id));
          const sourceId=entry.sourceId && local?.mediaId===workId && present.has(entry.sourceId) ? entry.sourceId : null;
          if (sourceId) readyIds.add(sourceId);
          if (local?.mediaId===workId) {
            for (const id of entry.pendingIds) if (present.has(id)) pendingSourceIds.add(id);
            for (const id of entry.probedIds) if (present.has(id)) probedSourceIds.add(id);
          }
          const state=entry.state==='available' && !sourceId ? 'processing' : entry.state;
          const remoteCreatedAt = v.is(requestTimestamp, remote.createdAt) ? new Date(remote.createdAt) : undefined;
          if(local){
            // Repair old import timestamps while retaining an earlier Coast submission time.
            const createdAt = !local.joined && remoteCreatedAt && remoteCreatedAt < local.createdAt ? remoteCreatedAt : undefined;
            const statusChanged = local.state !== state || local.playbackVerifiedSourceId !== sourceId;
            updates.push({id:local.id,state,sourceId,createdAt,changed:statusChanged});
            if (local.state!==state) notices.push({id:local.id,mediaId:local.mediaId,remoteId:remote.id,state});
          // One they had joined and left meanwhile is not theirs.
          }else if(workId&&(!remote.requestedBy||remote.requestedBy.id===account.id))insertions.push({userId,instanceId,mediaId:workId,externalId:String(remote.id),serverId:remote.serverId,is4k:remote.is4k,seasons:entry.seasonNumbers,state,createdAt:remoteCreatedAt,observedScanId:point.scanId});
        }
        for (const [state, ids] of [['pending',[...pendingSourceIds].filter(id=>!readyIds.has(id))],['ready',[...readyIds]]] as const) {
          if (ids.length) await tx.update(availability).set({source:sql`${availability.source} || jsonb_build_object('coastPlaybackState', ${state}::text)`})
            .where(and(eq(availability.userId,userId),eq(availability.connectionId,scope.linkedConnectionId),inArray(availability.id,ids),
              sql`(${availability.source}->>'coastPlaybackState') is distinct from ${state}`));
        }
        if (probedSourceIds.size) await tx.update(availability)
          .set({source:sql`${availability.source} || jsonb_build_object('coastPlaybackProbedAt', ${new Date().toISOString()}::text)`})
          .where(and(eq(availability.userId,userId),eq(availability.connectionId,scope.linkedConnectionId),inArray(availability.id,[...probedSourceIds])));
        if (updates.length) await tx.execute(sql`
          update media_requests r set state=u.state, playback_verified_source_id=u."sourceId",
            answered_at=case when r.answered_at is null and r.state='pending' and u.state<>'pending' then now() else r.answered_at end,
            observed_scan_id=${point.scanId}::uuid, created_at=least(r.created_at,u."createdAt"),
            updated_at=case when u.changed then now() else r.updated_at end
          from jsonb_to_recordset(${JSON.stringify(updates)}::jsonb)
            as u(id uuid,state text,"sourceId" uuid,"createdAt" timestamptz,changed boolean)
          where r.id=u.id and r.user_id=${userId} and r.instance_id=${instanceId}`);
        if(insertions.length)await tx.insert(mediaRequests).values(insertions);
        // Notification persistence and the cursor are one commit: a resumed page
        // must never skip a status change whose notification was not stored.
        const titles=new Map(notices.length?(await tx.select({id:media.id,title:media.title}).from(media)
          .where(inArray(media.id,[...new Set(notices.map(notice=>notice.mediaId))]))).map(row=>[row.id,row.title]):[]);
        await notifyMany(notices.map(notice=>({userId,kind:'request',title:requestNoticeTitles[notice.state],
          body:[titles.get(notice.mediaId),notice.state==='processing'?'Coast will notify you when it is ready to watch.':undefined].filter(Boolean).join(' · ')||undefined,
          sourceKey:`seerr:${instanceId}:${notice.remoteId}:${notice.state==='available'?'playable':notice.state}`,data:{actorId:userId,subjectId:notice.id,workId:notice.mediaId,destination:`/media/${notice.mediaId}`}})),tx);
        await retain(tx,complete?{...point,phase:page.last??page.results.length<100?'missing':'scanning',offset:point.offset+100,next:0,after:null}:{...point,next});
        if(complete&&execution)await tx.delete(providerJobSnapshots).where(eq(providerJobSnapshots.actionId,execution.id));
      });
      pending=[];
    }
    const resolved = new Map<string,{id:string;season?:number}>();
    // A request for a title already matched by another integration needs no
    // new metadata download. Require a TMDB snapshot, not just a claimed ID.
    const incoming=[...new Set(remaining.flatMap(remote=>!knownById.has(String(remote.id)) && remote.media?.tmdbId
      ? [String(remote.media.tmdbId)] : []))];
    if (incoming.length) {
      const roots=await db.execute<{id:string;kind:string;external:string;season:number|null}>(sql`
        select distinct coalesce(s.media_id,m.id) as id,m.kind,e.external_id as external,s.season_number as season
        from external_ids e join media m on m.id=e.media_id and m.kind=e.media_kind
        join metadata_snapshots snapshot on snapshot.media_id=m.id and snapshot.provider='tmdb'
          and snapshot.raw->>'externalId'=e.external_id
        left join external_ids alias on m.kind='show' and alias.provider=${anthologyTmdb}
          and alias.media_kind='season' and alias.external_id=e.external_id
        left join seasons s on s.media_id=alias.media_id
        where e.provider='tmdb' and m.kind in ('movie','show') and not m.catalogue_excluded
          and e.external_id in (${sql.join(incoming.map(id=>sql`${id}`),sql`,`)})`);
      for(const root of roots) resolved.set(root.kind+':'+root.external,{id:root.id,season:root.season??undefined});
    }
    for(let index=point.next;index<page.results.length;index++){
      const remote=page.results[index];
      const known=knownById.get(String(remote.id));
      let workId=known?.mediaId;
      let seasonNumbers=remote.seasons.map(season=>season.seasonNumber);
      if(!workId&&remote.media?.tmdbId){
        const kind=remote.type==='tv'||remote.media.mediaType==='tv'?'show':'movie';
        const id=String(remote.media.tmdbId), key=kind+':'+id;
        let match=resolved.get(key);
        if (!match) {
          const saved=await importTmdb(kind,id);
          const story=kind==='show'?await anthologySeason(id):undefined;
          match={id:story?.mediaId??saved.id,season:story?.seasonNumber};
          resolved.set(key,match);
        }
        workId=match.id;
        if(match.season!==undefined)seasonNumbers=seasonNumbers.includes(1)?[match.season]:[];
      }
      const state=seerrRequestState(remote);
      const proof=state==='available' ? await checkPlayback(candidates.get(remote.id) ?? [],known?.is4k ?? remote.is4k,known?.state==='available'?known.playbackVerifiedSourceId:undefined)
        : {sourceId:null,pendingIds:[],probedIds:[]};
      pending.push({remote,workId,seasonNumbers,state,...proof});
      if(expired()&&index+1<page.results.length){await commit(index+1,false);await jobCheckpoint();}
    }
    await commit(page.results.length,true);
    await jobCheckpoint();
  }
  while(point.phase==='missing'){
    const previous=await db.select().from(mediaRequests).where(and(eq(mediaRequests.userId,userId),eq(mediaRequests.instanceId,instanceId),
      sql`${mediaRequests.externalId} is not null`,eq(mediaRequests.joined,false),sql`${mediaRequests.state}<>'cancelled'`,sql`${mediaRequests.observedScanId} is distinct from ${point.scanId}::uuid`,
      point.after?sql`${mediaRequests.id}>${point.after}::uuid`:undefined)).orderBy(asc(mediaRequests.id)).limit(100);
    if(!previous.length){await guarded(tx=>retain(tx,{...point,phase:'conflicts',after:null}));await jobCheckpoint();continue;}
    for(const request of previous){
      await guarded(async()=>{});
      let removed=false;
      try{await adapter.requestDetails(Number(request.externalId));}
      catch(error){if(!(error instanceof ProviderHttpError)||error.status!==404)throw error;removed=true;}
      await guarded(async tx=>{
        if(removed)await tx.update(mediaRequests).set({state:'cancelled',playbackVerifiedSourceId:null,updatedAt:new Date()}).where(and(eq(mediaRequests.id,request.id),eq(mediaRequests.externalId,request.externalId!),sql`${mediaRequests.observedScanId} is not distinct from ${request.observedScanId}::uuid`));
        await retain(tx,{...point,after:request.id});
      });
      if(expired())await jobCheckpoint();
    }
    await jobCheckpoint();
  }
  while(point.phase==='conflicts'){
    const pending=await db.select().from(syncValues).where(and(eq(syncValues.connectionId,connection.id),eq(syncValues.conflict,true),sql`${syncValues.category} like 'request:%'`,
      point.after?sql`${syncValues.id}>${point.after}::uuid`:undefined)).orderBy(asc(syncValues.id)).limit(100);
    if(!pending.length){
      await guarded(async tx=>{
        await tx.update(providerConnections).set({settings:sql`jsonb_set(${providerConnections.settings},'{requestsVerifiedAt}',${JSON.stringify(new Date().toISOString())}::jsonb,true)`}).where(eq(providerConnections.id,connection.id));
        await retain(tx,{...point,phase:'complete',after:null});
      });
      break;
    }
    const ids=pending.map(entry=>entry.category.slice('request:'.length)).filter(id=>v.safeParse(uuid,id).success);
    // Manual review only refreshes observed evidence. Keep the bounded
    // page and its cursor together under the same linked-account fence.
    // Automatic decisions still resolve each request and its effects separately.
    const reviewed=await guarded(async tx=>{
      if(await conflictPreference(tx,userId,connection.id)!=='manual')return false;
      if(ids.length)await tx.execute(sql`
        update sync_values v set remote=jsonb_build_object('value',r.state),updated_at=now()
        from media_requests r
        where v.connection_id=${connection.id} and v.conflict
          and v.id=any(${'{' + pending.map(entry=>entry.id).join(',') + '}'}::uuid[])
          and r.user_id=${userId} and r.instance_id=${instanceId}
          and r.id=any(${'{' + ids.join(',') + '}'}::uuid[])
          and v.media_id=r.media_id and v.category='request:'||r.id::text
          and v.remote is distinct from jsonb_build_object('value',r.state)`);
      await retain(tx,{...point,after:pending.at(-1)!.id});
      return true;
    });
    if(reviewed){await jobCheckpoint();continue;}
    const requests=ids.length?await db.select().from(mediaRequests).where(and(eq(mediaRequests.userId,userId),eq(mediaRequests.instanceId,instanceId),inArray(mediaRequests.id,ids))):[];
    const byId=new Map(requests.map(request=>[request.id,request]));
    for(const entry of pending){
      const request=byId.get(entry.category.slice('request:'.length));
      await guarded(async tx=>{
        if(request){
          const remote={value:request.state};
          await tx.update(syncValues).set({remote,updatedAt:new Date()}).where(and(eq(syncValues.id,entry.id),sql`${syncValues.remote} is distinct from ${remote}::jsonb`));
          const preference=await conflictPreference(tx,userId,connection.id);
          if(preference!=='manual'){
            const {resolveConflict}=await import('#lib/sync/conflicts.server.js');
            await resolveConflict(userId,entry.id,preference==='remote'?'accepted':'ignored',tx);
          }
        }
        await retain(tx,{...point,after:entry.id});
      });
      if(expired())await jobCheckpoint();
    }
    await jobCheckpoint();
  }
}

const manageInput = v.object({
  action: v.picklist(['cancel', 'approve', 'decline', 'change', 'take-back', 'again']),
  /** Said with a no. */
  reason: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(200))),
  /** Other seasons than were asked for, with a change or a yes. A movie has none, and a show without any is refused where it is known to be one. */
  seasons: v.optional(v.pipe(v.array(v.pipe(v.number(), v.integer(), v.minValue(1))), v.maxLength(200))),
  is4k: v.optional(v.boolean()),
  /** It leaves a little later, so it can be taken back. */
  undo: v.optional(v.boolean(), false),
});
export const parseManageInput = (raw: unknown) => v.parse(manageInput, raw);
type ManageMore = Partial<Omit<v.InferOutput<typeof manageInput>, 'action'>>;
type Actor = import('#lib/server/auth/index.js').SessionUser | null;
type RequestRow = typeof mediaRequests.$inferSelect;
const answered = (userId: string, reason?: string) => ({ answeredBy: userId, answeredAt: new Date(), declineReason: reason || null });
const same = (one: readonly number[], other: readonly number[]) => one.length === other.length && one.every(season => other.includes(season));

/** What a request may become: seasons that are free or were in it already, in a quality its server has. */
async function changedScope(userId: string, request: RequestRow, more: ManageMore) {
  const is4k = more.is4k ?? request.is4k, seasons = [...new Set(more.seasons ?? request.seasons)].sort((a, b) => a - b);
  const sharper = is4k !== request.is4k;
  if (!sharper && same(seasons, request.seasons)) return;
  const destination = (await requestOptions(userId, request.mediaId)).find(option => option.instanceId === request.instanceId);
  const variant = destination?.variants[is4k ? 'fourK' : 'standard'];
  if (!destination || !variant) throw new AppError(409, 'This quality is not available for your account.');
  const own = sharper ? [] : Array.from(request.seasons), series = request.seasons.length > 0;
  const free = new Set([...own, ...variant.seasons.filter(season => !season.requested && !season.available && !season.blockedReason).map(season => season.number)]);
  if (series ? !seasons.length || seasons.some(season => !free.has(season)) : variant.requested || variant.available)
    throw new AppError(409, 'This version or season selection is already available or requested.');
  const extra = series ? seasons.filter(season => !own.includes(season)).length - own.filter(season => !seasons.includes(season)).length : sharper ? 1 : 0;
  if (!variant.queues && variant.quotaRemaining !== undefined && request.userId === userId && extra > variant.quotaRemaining)
    throw new AppError(403, requestDeliveryMessages['request-quota']);
  return { seasons, is4k, serverId: variant.serverId };
}

export async function manageRequest(
  userId: string,
  requestId: string,
  action: v.InferOutput<typeof manageInput>['action'],
  actor: Actor = null,
  more: ManageMore = {}
) {
  if (action !== 'cancel' && action !== 'take-back') {
    await requireFeature(userId,'requests');
    await requireFeature(userId,'screen');
  }
  const [request] = await getDb()
    .select()
    .from(mediaRequests)
    .where(eq(mediaRequests.id, requestId));
  if (!request) throw new Error('Request not found.');
  // An answer that has not left yet is taken back by whoever gave it. The request is as it was.
  if (action === 'take-back') {
    const back = await getDb().update(outboxActions).set({ state: 'cancelled', updatedAt: new Date() }).where(and(
      eq(outboxActions.userId, userId), eq(outboxActions.kind, 'seerr.manage'), eq(outboxActions.state, 'pending'),
      sql`${outboxActions.payload}->>'requestId' = ${requestId}`)).returning({ id: outboxActions.id });
    if (!back.length) throw new AppError(409, 'This answer was already passed on.');
    return;
  }
  if (action === 'again') return askAgain(userId, request);
  if(action!=='cancel'&&request.state!=='pending')throw new AppError(409,action==='change'?'This request was answered already.':'Only pending requests can be approved or declined.');
  if (action === 'change' && request.userId !== userId) throw new AppError(403, 'Only whoever asked can change a request.');
  // The yes was for what it was then.
  if (action === 'change' && !request.homeWaits && (await getFeatureConfig(userId)).homeOwnerId) throw new AppError(409, 'This request was answered already.');
  const owns = request.homeWaits && action !== 'cancel' && action !== 'change' && (await homeOwnerOf(getDb(), request.userId))?.id === userId;
  if (request.joined && (action === 'change' || more.seasons)) throw new AppError(409, 'Someone else asked for this, so its seasons can’t be changed here.');
  const scope = action === 'change' || action === 'approve' && more.seasons ? await changedScope(userId, request, action === 'change' ? more : { seasons: more.seasons }) : undefined;
  if (action === 'change' && !scope) return;
  if (request.homeWaits && action !== 'change') return answerHome(userId, request, action, owns, more.reason, scope?.seasons);
  if (!request.externalId) {
    if (action === 'change') return changeUnsent(userId, request.id, scope!);
    // One that waits its turn here has no job yet, so it is answered where it waits.
    if (actor?.id === userId && await (await import('#lib/server/automations/view.server.js')).answerHeld(actor, request, action, { reason: more.reason, seasons: scope?.seasons })) return;
    if (request.userId !== userId || action !== 'cancel')
      throw new Error('This request cannot be changed.');
    await getDb().transaction(async (tx) => {
      const cancelled = await tx
        .update(outboxActions)
        .set({ state: 'cancelled', updatedAt: new Date() })
        .where(
          and(
            eq(outboxActions.userId, userId),
            eq(outboxActions.kind, 'seerr.request'),
            sql`${outboxActions.state} in ('pending','failed')`,
            sql`${outboxActions.payload}->>'requestId' = ${requestId}`
          )
        )
        .returning();
      if (!cancelled.length)
        throw new Error(
          'This request is being sent. Wait for its status to update before cancelling.'
        );
      await tx
        .update(mediaRequests)
        .set({ state: 'cancelled', updatedAt: new Date() })
        .where(eq(mediaRequests.id, requestId));
    });
    return;
  }
  const connection = await ownSeerr(userId, request.instanceId);
  if (!connection) throw new AppError(403,'Connect your Seerr account on this server before changing requests.','seerr_connection_required');
  const manager = seerrAllows(
    Number(connection.settings.seerrPermissions) || 0,
    SeerrPermission.MANAGE_REQUESTS
  );
  if (
    action === 'cancel'
      ? !manager && (request.userId !== userId || request.state !== 'pending')
      : action !== 'change' && !manager
  )
    throw new AppError(403,action==='cancel'?'Cancel your own pending request or use an account with Seerr Manage Requests permission.':'Your connected Seerr account needs Manage Requests permission.','seerr_manage_requests_required');
  // Whoever joined someone's request only leaves it. In Seerr nothing changes.
  if (request.joined && action === 'cancel') {
    await getDb().update(mediaRequests).set({ state: 'cancelled', updatedAt: new Date() }).where(and(eq(mediaRequests.id, requestId), eq(mediaRequests.joined, true)));
    return;
  }
  await enqueueAction({
    userId,
    connectionId: connection.id,
    kind: 'seerr.manage',
    payload: { requestId, action, expectedState: request.state, ...(action === 'decline' && more.reason ? { reason: more.reason } : {}), ...(scope ?? {}) },
    // A second change before the first one left takes its place.
    ...(action === 'change' ? { compactionKey: `request-change:${requestId}` } : {}),
    ...(more.undo && action !== 'cancel' ? { waits: undoSeconds } : {}),
  });
}

/** One that got its yes and then failed on its way is sent again. It is the same request, so it takes no quota and needs no second yes. */
async function askAgain(userId: string, request: RequestRow) {
  if (request.userId !== userId) throw new AppError(403, 'Only whoever asked can ask again.');
  if (request.state !== 'failed' || !request.externalId) throw new AppError(409, 'Only a request that failed can be sent again.');
  const [connection] = await getDb().select({ id: providerConnections.id }).from(providerConnections).where(and(
    eq(providerConnections.userId, userId), eq(providerConnections.instanceId, request.instanceId), eq(providerConnections.status, 'connected')));
  if (!connection) throw new AppError(403, 'Connect your Seerr account on this server before changing requests.', 'seerr_connection_required');
  await enqueueAction({ userId, connectionId: connection.id, kind: 'seerr.manage', payload: { requestId: request.id, action: 'again' }, compactionKey: `request-again:${request.id}` });
  // On its way from here on. Should it not get there, the next scan says so.
  await getDb().update(mediaRequests).set({ state: 'approved', updatedAt: new Date() }).where(and(eq(mediaRequests.id, request.id), eq(mediaRequests.state, 'failed')));
}

/** What a managed profile asked for goes nowhere until the owner of its home says yes. From there on it is a request like any other. */
async function answerHome(userId: string, request: RequestRow, action: 'cancel' | 'approve' | 'decline', owns: boolean, reason?: string, seasons?: number[]) {
  const own = action === 'cancel' && request.userId === userId;
  if (!own && !owns) throw new AppError(403, 'Only the owner of this home can answer this request.');
  if (action === 'approve') {
    // Before the yes, and again where it is written: the limits may have changed since it was asked.
    if (!await managedRequestVisible(request.userId, request.mediaId, true)) throw new AppError(409, 'This title is outside what this profile is allowed to see.');
  }
  const queues = await (await automationEngine()).gated();
  const done = await getDb().transaction(async tx => {
    const [row] = await tx.update(mediaRequests).set({ homeWaits: false, updatedAt: new Date(),
      ...(action === 'approve' ? { homeYesBy: userId, ...(seasons ? { seasons } : {}) } : own ? { state: 'cancelled' as const } : { state: 'declined' as const, ...answered(userId, reason) }) })
      .where(and(eq(mediaRequests.id, request.id), eq(mediaRequests.homeWaits, true), eq(mediaRequests.state, 'pending'))).returning();
    if (!row) throw new AppError(409, 'This request was answered already.');
    await tx.execute(sql`delete from notifications where source_key=${`home-request:${row.id}`}`);
    if (action === 'approve') await sendOn(tx, row, queues);
    else if (!own) await tellAnswer(tx, row, 'declined', reason);
    return row;
  });
  if (action === 'approve' && queues) await automationEngine().then(engine => engine.requested({ request: done.id, person: done.userId, title: done.mediaId, quota: null, units: Math.max(1, done.seasons.length) })).catch(() => {});
}

/** A request Seerr has not heard of yet simply becomes another one, as long as it is not on its way there. */
async function changeUnsent(userId: string, requestId: string, scope: NonNullable<Awaited<ReturnType<typeof changedScope>>>) {
  await getDb().transaction(async tx => {
    const [job] = await tx.select({ state: outboxActions.state }).from(outboxActions).where(and(eq(outboxActions.userId, userId), eq(outboxActions.kind, 'seerr.request'),
      sql`${outboxActions.state} in ('pending','running','failed')`, sql`${outboxActions.payload}->>'requestId' = ${requestId}`)).for('update');
    const [held] = await tx.execute(sql`select 1 from request_holds where request_id=${requestId} and released_at is null for update`);
    const [waits] = await tx.execute(sql`select 1 from media_requests where id=${requestId} and home_waits for update`);
    if (job ? job.state === 'running' : !held && !waits) throw new AppError(409, 'This request is being sent. Try again in a moment.');
    const changed = await tx.update(mediaRequests).set({ ...scope, updatedAt: new Date() })
      .where(and(eq(mediaRequests.id, requestId), eq(mediaRequests.state, 'pending'), sql`${mediaRequests.externalId} is null`)).returning({ id: mediaRequests.id });
    if (!changed.length) throw new AppError(409, 'This request was answered already.');
  });
}

/** Delivery resolves an existing queued identity; it must never link a replacement
 * while its worker holds that connection's account lane. */
function queuedSeerrAccount(action: OutboxAction) {
  if (!action.connectionId || !action.accountGeneration)
    throw new PermanentActionError('The queued request account is unavailable.');
  return { connectionId: action.connectionId, accountGeneration: action.accountGeneration };
}

/** Authenticated account resolution is injectable for disposable provider fixtures. */
export async function executeSeerrRequest(action: OutboxAction, resolveAccount: typeof getSeerr = getSeerr) {
  const config = await requireFeature(action.userId,'requests');
  await requireFeature(action.userId,'screen');
  const requestId = v.parse(uuid, action.payload.requestId);
  const [request] = await getDb().select().from(mediaRequests)
    .where(and(eq(mediaRequests.id,requestId),eq(mediaRequests.userId,action.userId)));
  if (!request || request.externalId || request.state === 'cancelled') return;
  if (request.homeWaits) throw new PermanentActionError('The owner of this home has not said yes.');
  const mapping = await requestIdentity(request.mediaId);
  if (!mapping) throw new PermanentActionError('Choose an individual season to request this anthology.');
  if (config.homeOwnerId && !await managedRequestVisible(action.userId,request.mediaId,config.features.newInterface || !!request.homeYesBy))
    throw new PermanentActionError('This title is unavailable in your library.');
  const { adapter, account, scope, homeQuotaRemaining } = await resolveAccount(action.userId,request.instanceId,queuedSeerrAccount(action));
  if (config.homeOwnerId && (!homeQuotaRemaining || !canRequest(account.permissions,mapping.kind,request.is4k)))
    throw new PermanentActionError('This version is outside your household request permissions.');
  const scoped = {kind:mapping.kind,tmdbId:mapping.id,is4k:request.is4k,seasons:mapping.season===null?Array.from(request.seasons):[1],serverId:request.serverId ?? undefined};
  const delivery = await adapter.create(scoped,
    homeQuotaRemaining ? async units => {
      if (units > await homeQuotaRemaining(mapping.kind,request.is4k))
        throw new ProviderActionError(requestDeliveryMessages['request-quota'],'request-quota');
    } : undefined).catch(async cause => {
      // A request that waited its turn and still finds no quota goes back to waiting. It is not lost and not failed.
      if (cause instanceof ProviderActionError && cause.code === 'request-quota' && await (await automationEngine()).refused(request.id)) return undefined;
      // Others asked for all of it already.
      if (cause instanceof ProviderActionError && cause.code === 'request-covered') return {covered:cause};
      throw cause;
    });
  if (!delivery) return;
  const made = 'request' in delivery ? delivery : undefined, rest = scoped.seasons.filter(season => !made?.seasons.includes(season));
  // What others have there is wanted by this person too: it is followed and answered with theirs, and asked for only once.
  const joins = !made || rest.length ? await adapter.claims({...scoped,seasons:rest},account.id) : [];
  if ('covered' in delivery && !joins.length) throw delivery.covered;
  await getDb().transaction(async tx => {
    await assertSeerrAccount(tx,scope);
    const here = (seasons: number[]) => mapping.season===null ? seasons : [mapping.season];
    const parts = [...(made ? [{...made,joined:false}] : []),...joins.map(one => ({...one,joined:true}))];
    for (const [index,part] of parts.entries()) {
      const externalId=String(part.request.id), state=seerrRequestState(part.request);
      // Someone who joined it before for other seasons has one entry for it. What they left, or was declined, doesn't come back with it.
      const before = part.joined ? (await tx.delete(mediaRequests).where(and(eq(mediaRequests.userId,request.userId),eq(mediaRequests.instanceId,request.instanceId),
        eq(mediaRequests.externalId,externalId),eq(mediaRequests.joined,true),sql`${mediaRequests.id}<>${request.id}`)).returning({seasons:mediaRequests.seasons,removeWatched:mediaRequests.removeWatched,state:mediaRequests.state}))
        .filter(one => one.state!=='cancelled' && one.state!=='declined') : [];
      const seasons = [...new Set([...before.flatMap(one => Array.from(one.seasons)),...here(part.seasons)])].sort((a,b) => a-b);
      const next = {externalId,seasons,joined:part.joined,removeWatched:request.removeWatched||before.some(one => one.removeWatched),state:state==='available' ? 'processing' as const : state,updatedAt:new Date()};
      if (!index) await tx.update(mediaRequests).set(next).where(eq(mediaRequests.id,request.id));
      else await tx.insert(mediaRequests).values({userId:request.userId,mediaId:request.mediaId,instanceId:request.instanceId,serverId:request.serverId,is4k:request.is4k,createdAt:request.createdAt,homeYesBy:request.homeYesBy,...next});
      // An owner who answers requests in Seerr as well said yes already, so it isn't asked of them a second time.
      if (request.homeYesBy && !part.joined && state==='pending' && !index) await tx.execute(sql`insert into outbox_actions(user_id,connection_id,kind,payload,created_at)
        select c.user_id,c.id,'seerr.manage',jsonb_build_object('requestId',${request.id}::text,'action','approve','expectedState','pending'),clock_timestamp() from provider_connections c
        where c.user_id=${request.homeYesBy}::uuid and c.instance_id=${request.instanceId}::uuid and c.status='connected'
          and (coalesce((c.settings->>'seerrPermissions')::int,0) & ${SeerrPermission.ADMIN | SeerrPermission.MANAGE_REQUESTS})<>0
          and coast_feature_enabled(c.user_id,'requests') order by c.created_at limit 1`);
    }
  });
}

export async function executeSeerrManagement(action: OutboxAction, resolveAccount: typeof getSeerr = getSeerr) {
  const data = v.parse(v.object({requestId:uuid,action:v.picklist(['cancel','approve','decline','change','again']),
    resolved:v.optional(v.boolean(),false),expectedState:v.optional(v.string()),reason:v.optional(v.string()),
    seasons:v.optional(v.array(v.number())),is4k:v.optional(v.boolean()),serverId:v.optional(v.number())}),action.payload);
  if(data.action!=='cancel'){
    await requireFeature(action.userId,'requests');
    await requireFeature(action.userId,'screen');
  }
  const [request] = await getDb().select().from(mediaRequests).where(eq(mediaRequests.id,data.requestId));
  if (!request?.externalId) return;
  const { adapter, account, connection, scope, homeQuotaRemaining } = await resolveAccount(action.userId,request.instanceId,queuedSeerrAccount(action));
  if (data.action==='change') return changeSent(action.userId,request,data,{adapter,scope,homeQuotaRemaining});
  if (data.action==='again') return againSent(action.userId,request,{account,scope});
  const desired = data.action==='cancel'?'cancelled':data.action==='approve'?'approved':'declined';
  if (!data.resolved) {
    let remoteState: typeof mediaRequests.$inferSelect.state;
    try {
      const remote = await adapter.requestDetails(Number(request.externalId));
      const stage=seerrRequestState(remote);
      remoteState = stage==='available' && !request.playbackVerifiedSourceId ? 'processing' : stage;
    } catch (error) {
      if ((error as {status?:number}).status!==404) throw error;
      remoteState='cancelled';
    }
    if (remoteState!==(data.expectedState ?? request.state) && remoteState!==desired) {
      const handled = await getDb().transaction(async tx => {
        await assertSeerrAccount(tx,scope);
        const preference = await conflictPreference(tx,action.userId,connection.id);
        if (preference==='local') return false;
        if (preference==='remote') {
          await tx.update(mediaRequests).set({state:remoteState,playbackVerifiedSourceId:remoteState==='available'?request.playbackVerifiedSourceId:null,updatedAt:new Date()}).where(eq(mediaRequests.id,request.id));
          await tx.update(syncValues).set({conflict:false,agreed:{value:remoteState},remote:{value:remoteState},updatedAt:new Date()})
            .where(and(eq(syncValues.connectionId,connection.id),eq(syncValues.category,`request:${request.id}`)));
        } else {
          const values={remote:{value:remoteState},agreed:{value:desired},conflict:true,updatedAt:new Date()};
          await tx.insert(syncValues).values({connectionId:connection.id,mediaId:request.mediaId,category:`request:${request.id}`,...values})
            .onConflictDoUpdate({target:[syncValues.connectionId,syncValues.mediaId,syncValues.category],set:values});
        }
        return true;
      });
      if (handled) return;
    }
  }
  await getDb().transaction(tx => assertSeerrAccount(tx,scope));
  // Other seasons first, so the yes is for what whoever answers saw.
  const picked = data.action==='approve' && data.seasons?.length ? await changeSeasons(adapter,request,data.seasons) : undefined;
  await adapter.manage(Number(request.externalId),data.action);
  await getDb().transaction(async tx => {
    await assertSeerrAccount(tx,scope);
    await tx.update(syncValues).set({conflict:false,agreed:{value:desired},remote:{value:desired},updatedAt:new Date()})
      .where(and(eq(syncValues.connectionId,connection.id),eq(syncValues.category,`request:${request.id}`)));
    await tx.update(mediaRequests).set({state:desired,playbackVerifiedSourceId:null,updatedAt:new Date(),...(picked ? {seasons:picked} : {}),
      ...(data.action==='cancel' ? {} : answered(action.userId,data.action==='decline' ? data.reason : undefined))}).where(eq(mediaRequests.id,request.id));
    if (desired!=='cancelled' && request.userId!==action.userId)
      await tellAnswer(tx,request,desired,data.action==='decline' ? data.reason : undefined);
    // The same answer is for everyone who wants it. When its own person takes it back, the others ask for it themselves.
    const others = await tx.select().from(mediaRequests).where(and(eq(mediaRequests.instanceId,request.instanceId),eq(mediaRequests.externalId,request.externalId!),
      sql`${mediaRequests.id}<>${request.id}`,sql`${mediaRequests.state} in ('pending','approved','processing')`));
    for (const other of others) {
      if (desired==='cancelled' && action.userId===request.userId) { await askInstead(tx,other.id); continue; }
      const kept = picked && other.seasons.length ? other.seasons.filter(season => picked.includes(season)) : Array.from(other.seasons);
      const state = picked && other.seasons.length && !kept.length ? 'declined' : desired;
      await tx.update(mediaRequests).set({state,updatedAt:new Date(),...(kept.length ? {seasons:kept} : {}),
        ...(state==='cancelled' ? {} : answered(action.userId,state==='declined' ? data.reason : undefined))}).where(eq(mediaRequests.id,other.id));
      if (state!=='cancelled' && other.userId!==action.userId) await tellAnswer(tx,other,state,state==='declined' ? data.reason : undefined);
    }
  });
}

/** Seerr lets only managers send a failed request again, so it goes with the server's own key, for someone who may still ask for it. Everyone who wants it is on its way again with it. */
async function againSent(userId: string, request: RequestRow, {account,scope}: Pick<Awaited<ReturnType<typeof getSeerr>>,'account'|'scope'>) {
  if (request.userId!==userId) return;
  const config = await getFeatureConfig(userId), mapping = await requestIdentity(request.mediaId);
  if (config.homeOwnerId && !await managedRequestVisible(userId,request.mediaId,config.features.newInterface || !!request.homeYesBy))
    throw new PermanentActionError('This title is unavailable in your library.');
  if (!mapping || !canRequest(account.permissions,mapping.kind,request.is4k)) throw new PermanentActionError('You do not have permission to request this version.');
  await getDb().transaction(tx => assertSeerrAccount(tx,scope));
  const reader = await readerOf(request.instanceId), id = Number(request.externalId);
  const remote = await reader.requestDetails(id).catch((cause: unknown) => { if (cause instanceof ProviderHttpError && cause.status===404) return undefined; throw cause; });
  const now = remote ? seerrRequestState(remote) : 'cancelled';
  if (now==='failed') await reader.retry(id);
  const state = now==='failed' ? 'approved' : now==='available' ? 'processing' : now;
  await getDb().transaction(async tx => {
    await assertSeerrAccount(tx,scope);
    const all = await tx.update(mediaRequests).set({state,updatedAt:new Date()}).where(and(eq(mediaRequests.instanceId,request.instanceId),eq(mediaRequests.externalId,request.externalId!),
      sql`(${mediaRequests.id}=${request.id} or ${mediaRequests.state}='failed')`)).returning({userId:mediaRequests.userId});
    // Should it fail once more, that is news again.
    for (const one of all) await tx.execute(sql`delete from notifications where user_id=${one.userId} and source_key=${`seerr:${request.instanceId}:${request.externalId}:failed`}`);
  });
}

/** A joined request whose own is gone becomes one of its own: it goes to Seerr like any other, or waits for its automations first. */
async function askInstead(tx: Pick<Database,'execute'|'update'|'insert'>, id: string) {
  const [mine] = await tx.update(mediaRequests).set({externalId:null,joined:false,state:'pending',observedScanId:null,answeredAt:null,answeredBy:null,updatedAt:new Date()})
    .where(and(eq(mediaRequests.id,id),eq(mediaRequests.joined,true),sql`${mediaRequests.state} in ('pending','approved','processing')`)).returning();
  if (mine) await sendOn(tx,mine,await (await automationEngine()).gated());
}
/** On its way to Seerr, or to the automations for requests first. */
async function sendOn(tx: Pick<Database,'execute'>, { id, userId, instanceId }: Pick<RequestRow,'id'|'userId'|'instanceId'>, queues: boolean) {
  if (queues) await tx.execute(sql`insert into request_holds(request_id,automation_id,why,turn) values(${id},'coast','new',clock_timestamp())
    on conflict (request_id) do update set automation_id='coast', why='new', retry_at=now(), released_at=null`);
  else await tx.execute(sql`insert into outbox_actions(user_id,connection_id,kind,payload,created_at)
    select ${userId}::uuid,id,'seerr.request',jsonb_build_object('requestId',${id}::text),clock_timestamp() from provider_connections
    where user_id=${userId} and instance_id=${instanceId} and status='connected' order by created_at limit 1`);
}

/** How the requests of others that this person joined stand now. Seerr shows them only to whoever may see all, so the server looks itself: a hundred at a time, any of them, so that with more than that each has its turn. */
async function joinedRequests(userId: string, instanceId: string, own: ReadonlySet<string>) {
  const all = (await getDb().select().from(mediaRequests).where(and(eq(mediaRequests.userId,userId),eq(mediaRequests.instanceId,instanceId),eq(mediaRequests.joined,true),
    sql`${mediaRequests.externalId} is not null`,sql`${mediaRequests.state} in ('pending','approved','processing')`)).orderBy(sql`random()`).limit(100)).filter(row => !own.has(row.externalId!));
  if (!all.length) return [];
  const reader = await readerOf(instanceId), found: SeerrRequest[] = [];
  for (const row of all) {
    const remote = await reader.requestDetails(Number(row.externalId)).catch((cause: unknown) => { if (cause instanceof ProviderHttpError && cause.status===404) return undefined; throw cause; });
    const numbers = remote?.seasons.map(season => season.seasonNumber) ?? [], anthology = row.seasons.length ? (await requestIdentity(row.mediaId))?.season ?? null : null;
    // It was taken back, or no longer has all this person wants of it.
    if (!remote || (anthology===null ? row.seasons : [1]).some(season => row.seasons.length && !numbers.includes(season))) await getDb().transaction(tx => askInstead(tx,row.id));
    else found.push(remote);
  }
  return found;
}

/** Whoever asked hears the answer, with what was said along with a no. The key is the one a later scan would use, so it is said once. */
export async function tellAnswer(db: Pick<Database,'select'|'execute'>, request: Pick<RequestRow,'id'|'userId'|'mediaId'|'instanceId'|'externalId'>, state: 'approved'|'declined', reason?: string) {
  const [title] = await db.select({title:media.title}).from(media).where(eq(media.id,request.mediaId));
  await notifyMany([{userId:request.userId,kind:'request',title:requestNoticeTitles[state],body:[title?.title,reason].filter(Boolean).join(' · ')||undefined,
    sourceKey:`seerr:${request.instanceId}:${request.externalId ?? request.id}:${state}`,
    data:{actorId:request.userId,subjectId:request.id,workId:request.mediaId,destination:`/media/${request.mediaId}`}}],db);
}

/** Seerr numbers the season of a title that is one season of an anthology as its first. */
async function changeSeasons(adapter: SeerrAdapter, request: RequestRow, seasons: number[]) {
  const mapping = await requestIdentity(request.mediaId);
  if (mapping?.kind!=='show' || mapping.season!==null) return Array.from(request.seasons);
  return adapter.change(Number(request.externalId),seasons);
}

/** A change by whoever asked. Seerr can only change the seasons, so for another quality it gets a new request, and then the old one goes. */
async function changeSent(userId: string, request: RequestRow, data: {seasons?:number[];is4k?:boolean;serverId?:number},
  {adapter,scope,homeQuotaRemaining}: Pick<Awaited<ReturnType<typeof getSeerr>>,'adapter'|'scope'|'homeQuotaRemaining'>) {
  if (request.userId!==userId || !data.seasons) return;
  const is4k = data.is4k ?? request.is4k, old = Number(request.externalId);
  const state = seerrRequestState(await adapter.requestDetails(old));
  await getDb().transaction(tx => assertSeerrAccount(tx,scope));
  let next: Partial<typeof mediaRequests.$inferInsert> = {};
  // Someone answered in the meantime. That stands, and the next scan tells it.
  if (state!=='pending') return;
  if (is4k===request.is4k) next = {seasons:await changeSeasons(adapter,request,data.seasons)};
  else {
    const mapping = await requestIdentity(request.mediaId);
    if (!mapping) return;
    const made = await adapter.create({kind:mapping.kind,tmdbId:mapping.id,is4k,serverId:data.serverId,seasons:mapping.season===null ? data.seasons : [1]},
      homeQuotaRemaining ? async units => {
        if (units > await homeQuotaRemaining(mapping.kind,is4k)) throw new ProviderActionError(requestDeliveryMessages['request-quota'],'request-quota');
      } : undefined);
    await adapter.manage(old,'cancel');
    const now = seerrRequestState(made.request);
    next = {externalId:String(made.request.id),is4k,serverId:data.serverId ?? null,seasons:mapping.season===null ? made.seasons : Array.from(request.seasons),state:now==='available' ? 'processing' : now};
  }
  await getDb().transaction(async tx => {
    await assertSeerrAccount(tx,scope);
    await tx.update(mediaRequests).set({...next,updatedAt:new Date()}).where(eq(mediaRequests.id,request.id));
  });
}

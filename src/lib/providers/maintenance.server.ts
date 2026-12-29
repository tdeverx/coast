import { sharedProviderFeatures } from '#lib/server/features.js';
import { traktJobAllowed, traktJobDirection, type TraktDirection } from './trakt/access';
import { pruneUnusedAvatars, stopAvatarSweep } from '#lib/core/profile/avatar-storage.server.js';
import { expireMemberships } from '#lib/server/auth/account-management.server.js';
import { maintainAnalytics } from '#lib/analytics/maintenance.server.js';
import { pruneTransientRecords } from '#lib/server/storage/retention.server.js';
import {expireSharedViewers} from '#lib/sharing/leases.server.js';
import { serviceTasks, maintenanceKinds } from './tasks';
import { jobIdentityScope } from './job-policy';
import { eligibleTaskAccounts, recurringTask, taskDue, taskSchedulingEnabled } from './task-timing';
import { providerSchedule, providerScheduleSchema } from '#lib/providers/schedule.js';
import * as v from 'valibot';
import { and, eq, sql, inArray } from 'drizzle-orm';
import { getDb } from '#lib/server/db/index.js';
import {
  users,
  providerInstances,
  providerConnections,
  outboxActions,
  syncCheckpoints,
} from '#lib/server/db/schema.js';
import { getConfig } from '#lib/server/config.js';
import { correlationId } from '#lib/diagnostics.js';
import { context, logDiagnostic, classifyFailure, diagnosticErrorCode } from '#lib/server/diagnostics/index.js';
import { runtimeEvidence } from '#lib/server/diagnostics/runtime.js';
import { requireProviderAdmin, getInstance } from '#lib/providers/instances.server.js';

export async function updateProviderSchedule(adminId: string, instanceId: string, input: unknown) {
  await requireProviderAdmin(adminId);
  const instance = await getInstance(instanceId);
  if (!['jellyfin', 'seerr', 'trakt', 'tmdb', 'steam','igdb'].includes(instance.provider))
    throw new Error('This integration has no scheduled jobs.');
  const patch = v.parse(v.partial(providerScheduleSchema), input);
  if (!Object.keys(patch).length) throw new Error('Choose a schedule setting to update.');
  return getDb().transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(providerInstances)
      .where(eq(providerInstances.id, instanceId))
      .for('update');
    if (!current) throw new Error('Integration not found.');
    const schedule = v.parse(providerScheduleSchema, {
      ...providerSchedule(current.provider, current.settings.schedule),
      ...patch,
    });
    if (patch.libraryConnectionId) {
      const [source] = await tx
        .select({ id: providerConnections.id })
        .from(providerConnections)
        .innerJoin(users, eq(users.id, providerConnections.userId))
        .where(
          and(
            eq(providerConnections.id, patch.libraryConnectionId),
            eq(providerConnections.instanceId, instanceId),
            eq(providerConnections.status, 'connected'),
            eq(users.disabled, false)
          )
        );
      if (current.provider !== 'jellyfin' || !source)
        throw new Error('Choose a connected account for this Jellyfin service.');
    }
    if(patch.streamsConnectionId){
      const [source]=await tx.select({id:providerConnections.id}).from(providerConnections).innerJoin(users,eq(users.id,providerConnections.userId)).where(and(eq(providerConnections.id,patch.streamsConnectionId),eq(providerConnections.instanceId,instanceId),eq(providerConnections.status,'connected'),eq(users.disabled,false),eq(users.role,'admin')));
      if(current.provider!=='jellyfin'||!source)throw new Error('Choose a connected administrator account for server streams.');
    }
    await tx
      .update(providerInstances)
      .set({
        settings: sql`jsonb_set(${providerInstances.settings},'{schedule}',${schedule}::jsonb,true)`,
      })
      .where(eq(providerInstances.id, instanceId));
    return schedule;
  });
}

export async function runProviderJob(
  adminId: string,
  instanceId: string,
  task: 'all' | 'library' | 'users' | 'tracking' | 'lists' | 'live' | 'streams' | 'catalogue' | 'metadata' = 'all',
  kind?: string
) {
  await requireProviderAdmin(adminId);
  const instance = await getInstance(instanceId);
  if (!['jellyfin', 'seerr', 'trakt', 'tmdb', 'steam','igdb'].includes(instance.provider))
    throw new Error('This integration has no scheduled jobs.');
  if (
    task !== 'all' &&
    !serviceTasks(instance.provider).some(entry=>entry.scope===task)
  )
    throw new Error('This task is unavailable for the selected service.');
  if (kind && !serviceTasks(instance.provider).some(entry => entry.scope === task && entry.kinds.includes(kind))) throw new Error('This job is unavailable for the selected service.');
  const result=await scheduleProviderMaintenance({ instanceId, force: true, task, adminId, kind });
  const kinds=serviceTasks(instance.provider).filter(entry=>task==='all'||entry.scope===task).flatMap(entry=>entry.kinds).filter(value=>!kind||value===kind);
  const [failures]=await getDb().execute<{count:number;active:number}>(sql`select count(*) filter(where a.state='failed')::int as count,count(*) filter(where a.state in ('pending','running'))::int as active from outbox_actions a
    left join provider_connections c on c.id=a.connection_id
    where a.state in ('pending','running','failed') and a.kind in (${sql.join(kinds.map(value=>sql`${value}`),sql`,`)})
      and coalesce(c.instance_id::text,a.payload->>'instanceId')=${instanceId}
      and (a.account_generation is null or a.account_generation=c.account_generation)`);
  const needsAttention=failures?.count??0;
  return {...result,active:Math.max(0,(failures?.active??0)-result.queued),needsAttention};
}

let maintenanceTimer: ReturnType<typeof setInterval> | undefined;

export function stopProviderMaintenance() {
  if (maintenanceTimer) {
    clearInterval(maintenanceTimer);
    maintenanceTimer = undefined;
  }
  void stopAvatarSweep();
  void import('#lib/media/artwork-copies.server.js').then(({ stopArtworkRound }) => stopArtworkRound()).catch(() => {});
  void import('#lib/worlds/round.server.js').then(({ stopWorldRound }) => stopWorldRound()).catch(() => {});
  process.off('SIGTERM',stopProviderMaintenance);
  process.off('SIGINT',stopProviderMaintenance);
}

/** Idempotent maintenance scheduling; durable work remains in the PostgreSQL outbox. */
/** One integration schedule covers every connected account. Queue lanes keep credentials and retries isolated. */
export async function scheduleProviderMaintenance(
  options: {
    instanceId?: string;
    kind?: string;
    adminId?: string;
    force?: boolean;
    task?: 'all' | 'library' | 'users' | 'tracking' | 'lists' | 'live' | 'streams' | 'catalogue' | 'metadata';
  } = {}
) {
  const installation = await getConfig();
  if(installation.developerMode&&!options.force)return {queued:0,active:0,connections:0,busy:false};
  const config = await sharedProviderFeatures(installation);
  const waits = options.force ? undefined : await (await import('#lib/server/automations/tasks.server.js')).taskGate(undefined, installation.automationsPaused !== '');
  return getDb().transaction(async (tx) => {
    // Prevent overlapping timer/manual runs across processes without waiting or duplicating work.
    const [lock] = await tx.execute<{ acquired: boolean }>(
      sql`select pg_try_advisory_xact_lock(hashtextextended('provider-maintenance',0)) as acquired`
    );
    if (!lock.acquired) return { queued: 0, active: 0, connections: 0, busy: true };
    if(options.force&&options.instanceId){
      const instance=await getInstance(options.instanceId);
      const kinds=serviceTasks(instance.provider).filter(task=>!options.task||options.task==='all'||task.scope===options.task).flatMap(task=>task.kinds).filter(kind=>!options.kind||kind===options.kind);
      if (kinds.length) await tx.execute(sql`update outbox_actions a set payload=a.payload||jsonb_build_object(
        '_manual',true,'_jobPurpose',case when a.payload->>'_jobPurpose' in ('playback','bootstrap','interactive') then a.payload->>'_jobPurpose' else 'manual' end)
        || case when a.kind='jellyfin.library' and a.payload->>'full'='false' then
          case when a.state='pending' then '{"full":true}'::jsonb else '{"_followupFull":true}'::jsonb end
          else '{}'::jsonb end
        where a.state in ('pending','running') and a.kind in (${sql.join(kinds.map(kind=>sql`${kind}`),sql`,`)})
        and (a.account_generation is null or a.account_generation=(select account_generation from provider_connections where id=a.connection_id))
        and coalesce((select instance_id::text from provider_connections where id=a.connection_id),a.payload->>'instanceId')=${options.instanceId}`);
    }
    if(!options.instanceId)await tx.execute(sql`
      insert into outbox_actions(user_id,kind,payload,compaction_key)
      select c.user_id,'social.checkin-complete',jsonb_build_object('checkinId',c.id),'checkin-complete:'||c.id
      from social_checkins c join users u on u.id=c.user_id
      where coast_feature_enabled(c.user_id,'presence') and c.state='active' and c.expires_at<=now() and not u.disabled
      and not exists(select 1 from outbox_actions a where a.user_id=c.user_id and a.compaction_key='checkin-complete:'||c.id and a.state in ('pending','running','failed'))
    `);
    // Queued jobs from the combined scanner cannot safely run under the split task model.
    await tx
      .update(outboxActions)
      .set({
        state: 'cancelled',
        lastError: 'Replaced by separate library and user tasks.',
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(outboxActions.kind, 'jellyfin.scan'),
          inArray(outboxActions.state, ['pending', 'failed'])
        )
      );
    const [tmdb] = await tx.select({ id: providerInstances.id }).from(providerInstances).where(and(eq(providerInstances.provider, 'tmdb'), eq(providerInstances.enabled, true), sql`${providerInstances.credentials} is not null`)).limit(1);
    const taste=options.instanceId?{queued:0,active:0}:await (await import('#lib/social/taste-cache.server.js')).scheduleTasteRefresh(tx);
    const metadata = await (await import('#lib/catalogue/maintenance.server.js')).scheduleMetadataRefresh(tx, options);
    const gameMetadata=await (await import('#lib/games/maintenance.server.js')).scheduleGameMetadata(tx,options);
    metadata.queued+=gameMetadata.queued;metadata.active+=gameMetadata.active;
    const airtimes = await (await import('#lib/catalogue/air-schedule.server.js')).scheduleTraktAirSchedule(tx,config,options);
    const recommendations=await (await import('#lib/recommendations/providers.server.js')).scheduleRecommendationRefresh(tx,options);
    metadata.queued+=recommendations.queued+taste.queued+airtimes.queued;
    metadata.active+=recommendations.active+taste.active+airtimes.active;
    const rows = await tx
      .select({ connection: providerConnections, instance: providerInstances, role:users.role })
      .from(providerConnections)
      .innerJoin(providerInstances, eq(providerInstances.id, providerConnections.instanceId))
      .innerJoin(users, eq(users.id, providerConnections.userId))
      .where(
        and(
          eq(providerConnections.status, 'connected'),
          eq(providerInstances.enabled, true),
          eq(users.disabled, false),
          options.instanceId ? eq(providerInstances.id, options.instanceId) : undefined,
          inArray(providerInstances.provider, ['jellyfin', 'trakt', 'seerr', 'steam'])
        )
      )
      .orderBy(providerConnections.createdAt, providerConnections.id);
    const eligible = rows.filter(
      ({ instance }) => taskSchedulingEnabled(instance.provider, instance.enabled,
        { id: 'instance', title: '', description: '', kinds: [] },
        providerSchedule(instance.provider, instance.settings.schedule), config, options.force)
    );
    if (!eligible.length) return { ...metadata, connections: 0, busy: false };
    const ids = eligible.map((row) => row.connection.id);
    const [jobs, checkpoints] = await Promise.all([
      tx.execute<{connectionId:string;kind:string;active:boolean;last:Date|null;allowed:boolean}>(sql`
        select c.id as "connectionId", requested.kind, coast_job_allowed(c.user_id,requested.kind,'{}'::jsonb) as allowed,
          exists(select 1 from outbox_actions a where a.connection_id=c.id and a.kind=requested.kind
            and a.state in ('pending','running','failed')
            and (a.account_generation is null or a.account_generation=c.account_generation)) as active,
          greatest(
            (select a.updated_at from outbox_actions a where a.connection_id=c.id and a.kind=requested.kind
              and a.state='succeeded' and a.account_generation=c.account_generation order by a.updated_at desc nulls last limit 1),
            (select a.updated_at from outbox_actions a where a.connection_id=c.id and a.kind=requested.kind
              and a.state='succeeded' and a.account_generation is null order by a.account_generation,a.updated_at desc nulls last limit 1)
          ) as last
        from provider_connections c cross join unnest(array[${sql.join(maintenanceKinds.map(kind=>sql`${kind}`),sql`,`)}]::text[]) as requested(kind)
        where c.id in (${sql.join(ids.map(id=>sql`${id}::uuid`),sql`,`)})
      `),
      tx.select({connectionId:syncCheckpoints.connectionId,kind:syncCheckpoints.kind,completedAt:syncCheckpoints.completedAt})
        .from(syncCheckpoints).where(and(inArray(syncCheckpoints.connectionId, ids),sql`${syncCheckpoints.completedAt} is not null`)),
    ]);
    const jobsByKey = new Map(jobs.map((job) => [`${job.connectionId}:${job.kind}`, job]));
    const checkpointByKey = new Map(
      checkpoints.map((point) => [
        `${point.connectionId}:${point.kind}`,
        point.completedAt?.getTime() ?? 0,
      ])
    );
    let queued = metadata.queued,
      active = metadata.active;
    const now = Date.now();
    const presence = await tx.execute<{ id: string; live: boolean }>(sql`
      select c.id,exists(select 1 from social_live_state s where s.connection_id=c.id and s.account_generation=c.account_generation and s.expires_at>now())
        or exists(select 1 from playback_sessions p where p.user_id=c.user_id and p.state='active' and p.updated_at>now()-interval '2 minutes')
        or exists(select 1 from social_checkins s where s.user_id=c.user_id and s.state='active' and s.expires_at>now()) as live
      from provider_connections c where c.id in (${sql.join(ids.map(id=>sql`${id}`),sql`,`)})
    `);
    const presenceById = new Map(presence.map(account=>[account.id,account.live]));
    const requests = new Map<string, { connection: (typeof eligible)[number]['connection']; kind: string; direction?: TraktDirection; payload: Record<string, unknown>; last: number }[]>();
    for (const instance of new Map(eligible.map(row => [row.instance.id, row.instance])).values()) {
      const schedule = providerSchedule(instance.provider, instance.settings.schedule);
      const linked = eligible.filter(row => row.instance.id === instance.id).map(row => ({
        ...row.connection, role: row.role, live: presenceById.get(row.connection.id) ?? false,
        userCompleted: checkpointByKey.get(`${row.connection.id}:jellyfin-user`) ? new Date(checkpointByKey.get(`${row.connection.id}:jellyfin-user`)!) : null,
      }));
      const source=instance.settings.companion as import('./jellyfin/companion').CompanionState|undefined;
      const validSource=linked.some(c=>c.id===source?.connectionId&&c.accountGeneration===source?.generation&&c.role==='admin');
      const effectiveSettings=validSource?instance.settings:{...instance.settings,companion:undefined};
      const tasks = serviceTasks(instance.provider);
      // Queue ownership before app-info so its follow-up can reuse the pending
      // job. Keep independent manual app-info requests and the UI order intact.
      if (instance.provider === 'steam') tasks.sort((a,b) =>
        Number(b.kinds[0] === 'steam.sync') - Number(a.kinds[0] === 'steam.sync'));
      for (const task of tasks) {
        const kind = task.kinds[0];
        if (!kind || !task.scope || (!recurringTask(kind) && options.kind !== kind) || (options.kind && options.kind !== kind)
          || (options.task && options.task !== 'all' && options.task !== task.scope)
          || !taskSchedulingEnabled(instance.provider, instance.enabled, task, schedule, config, options.force)) continue;
        // Metadata/recommendation schedulers above own their record/seed-specific evidence.
        if (kind.endsWith('.recommendations')||kind==='trakt.air-schedule') continue;
        const accounts = eligibleTaskAccounts(kind, linked, schedule, instance.settings, !!tmdb, instance.provider);
        const shared = jobIdentityScope(kind) === 'instance';
        const sharedJobs = jobs.filter(job => job.kind === kind && linked.some(account => account.id === job.connectionId));
        for (const account of accounts) {
          const job = jobsByKey.get(`${account.id}:${kind}`);
          if(job?.allowed===false)continue;
          const evidence = shared ? {
            blocked: sharedJobs.some(entry => entry.active),
            completed: new Date(Math.max(0, ...sharedJobs.map(entry => new Date(entry.last ?? 0).getTime()))),
          } : { blocked: job?.active, completed: job?.last };
          const due = taskDue(task, schedule, effectiveSettings, account, evidence, now, options.force);
          if (evidence.blocked) { active++; continue; }
          if (due.at == null || due.at > now) continue;
          // An automation may let a task wait while people watch. It decides when, never how.
          if (waits?.(kind, due.at, now)) continue;
          const key = `${instance.id}:${kind}`;
          const candidates = requests.get(key) ?? [];
          candidates.push({ connection: account, kind, direction: instance.provider==='trakt'?traktJobDirection(kind):undefined, payload: due.full === undefined ? {} : { full: due.full }, last: due.completed });
          requests.set(key, candidates);
        }
      }
    }
    for (const candidates of requests.values()) {
      candidates.sort((a, b) => a.last - b.last || a.connection.createdAt.getTime() - b.connection.createdAt.getTime());
      // A timer rotates through due accounts; an explicit run requests every eligible account.
      const selected = options.force && jobIdentityScope(candidates[0].kind) === 'account' ? candidates : candidates.slice(0, 1);
      for (const { connection, kind, direction, payload } of selected) {
        const scope = jobIdentityScope(kind);
        const [existing] = await tx.select({ id: outboxActions.id }).from(outboxActions)
          .innerJoin(providerConnections, eq(providerConnections.id, outboxActions.connectionId))
          .where(and(eq(outboxActions.kind, kind),
            scope === 'instance' ? eq(providerConnections.instanceId, connection.instanceId) : eq(outboxActions.connectionId, connection.id),
            sql`(${outboxActions.accountGeneration} is null or ${outboxActions.accountGeneration}=${providerConnections.accountGeneration})`,
            inArray(outboxActions.state, ['pending', 'running', 'failed']))).limit(1);
        if (existing) continue;
        if (direction) {
          const [current] = await tx.select({settings:providerConnections.settings}).from(providerConnections)
            .where(and(eq(providerConnections.id,connection.id),eq(providerConnections.accountGeneration,connection.accountGeneration))).for('share');
          if (!current || !traktJobAllowed(current.settings, kind, payload)) continue;
        }
        await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`${connection.userId}:${connection.id}`},0))`);
        const purpose = options.force ? 'manual' : kind.endsWith('.live') || ['jellyfin.streams','jellyfin.updates'].includes(kind) ? 'live' : 'scheduled';
        await tx.insert(outboxActions).values({ userId: connection.userId, connectionId: connection.id, accountGeneration: connection.accountGeneration,
          kind, payload: { ...payload, _manual: !!options.force, _jobPurpose: purpose }, compactionKey: kind,
          correlationId: correlationId(context.getStore()), createdAt: sql`clock_timestamp()` });
        queued++;
      }
    }
    return { queued, active, connections: eligible.length, busy: false };
  });
}

let retentionDue = 0;
let maintenancePass: Promise<void> | null = null;
let sharedCleanup: Promise<void> | null = null;
let avatarCleanup: Promise<void> | null = null;
let avatarRetentionDue = 0;
function runAvatarCleanup() {
  if (avatarCleanup || Date.now() < avatarRetentionDue) return;
  avatarCleanup = Promise.resolve().then(() => pruneUnusedAvatars()).then(result => {
    avatarRetentionDue = Date.now() + (result.more ? 60_000 : 3600_000);
    if (result.removed) void logDiagnostic('info', 'job.complete', {stage:'avatar-cleanup',count:result.removed});
  }, cause => {
    avatarRetentionDue = Date.now() + 60_000;
    void logDiagnostic('warn', 'job.failed', {stage:'avatar-cleanup',failure:classifyFailure(cause),errorCode:diagnosticErrorCode(cause)});
  }).finally(() => {avatarCleanup=null;});
}
/** Coast's own copies of artwork: the covers people picked, and ahead of time those of the library. Its sources may be slow or away, so nothing waits for it. */
let copying: Promise<void> | null = null;
function runArtworkCopies() {
  copying ??= import('#lib/media/artwork-copies.server.js').then(({ artworkRound }) => artworkRound()).then(count => {
    if (count) void logDiagnostic('info', 'job.complete', {stage:'artwork-copies',count});
  }).catch(cause => {
    if (classifyFailure(cause) !== 'aborted') void logDiagnostic('warn', 'job.failed', {stage:'artwork-copies',failure:classifyFailure(cause),errorCode:diagnosticErrorCode(cause)});
  }).finally(() => { copying = null; });
}
/** Coast's own copy of the worlds. It takes its time, so as not to ask too much of a small service. */
let charting: Promise<void> | null = null;
function runWorlds() {
  charting ??= import('#lib/worlds/round.server.js').then(({ worldRound }) => worldRound()).then(count => {
    if (count) void logDiagnostic('info', 'job.complete', {stage:'watch-order',count});
  }).catch(cause => {
    if (classifyFailure(cause) !== 'aborted') void logDiagnostic('warn', 'job.failed', {stage:'watch-order',failure:classifyFailure(cause),errorCode:diagnosticErrorCode(cause)});
  }).finally(() => { charting = null; });
}
/** News of the server for the webhooks an admin set up. Someone else's server may be slow, so nothing waits for it. */
let telling: Promise<void> | null = null;
function runWebhooks() {
  telling ??= import('#lib/server/webhooks/round.server.js').then(({ webhookRound }) => webhookRound()).then(count => {
    if (count) void logDiagnostic('info', 'job.complete', {operation:'webhooks',stage:'server-webhooks',count});
  }).catch(cause => {
    if (classifyFailure(cause) !== 'aborted') void logDiagnostic('warn', 'job.failed', {operation:'webhooks',stage:'server-webhooks',failure:classifyFailure(cause),errorCode:diagnosticErrorCode(cause)});
  }).finally(() => { telling = null; });
}
/** The emails people chose. The mail server is someone else's too. */
let mailing: Promise<void> | null = null;
function runEmails() {
  mailing ??= import('#lib/server/emails/round.server.js').then(({ emailRound }) => emailRound()).then(count => {
    if (count) void logDiagnostic('info', 'job.complete', {operation:'mail',stage:'emails',count});
  }).catch(cause => {
    if (classifyFailure(cause) !== 'aborted') void logDiagnostic('warn', 'job.failed', {operation:'mail',stage:'emails',failure:classifyFailure(cause),errorCode:diagnosticErrorCode(cause)});
  }).finally(() => { mailing = null; });
}
/** What was said and done in Seerr about problems people reported here. */
let following: Promise<void> | null = null;
function runReports() {
  following ??= import('#lib/reports/seerr.server.js').then(({ followIssues }) => followIssues()).then(count => {
    if (count) void logDiagnostic('info', 'job.complete', {operation:'reports',stage:'reports',count});
  }).catch(cause => {
    if (classifyFailure(cause) !== 'aborted') void logDiagnostic('warn', 'job.failed', {operation:'reports',stage:'reports',failure:classifyFailure(cause),errorCode:diagnosticErrorCode(cause)});
  }).finally(() => { following = null; });
}
async function maintenanceTick() {
  if (!sharedCleanup) sharedCleanup = Promise.resolve().then(()=>expireSharedViewers()).then(()=>{},cause=>{
    void logDiagnostic('warn','job.failed',{operation:'sharing',stage:'share-cleanup',failure:classifyFailure(cause),errorCode:diagnosticErrorCode(cause)});
  }).finally(()=>{sharedCleanup=null;});
  await maintainAnalytics().catch(cause => {
    void logDiagnostic('warn','job.failed',{stage:'analytics-maintenance',failure:classifyFailure(cause),errorCode:diagnosticErrorCode(cause)});
  });
  if((await getConfig()).developerMode)return;
  runAvatarCleanup();
  runArtworkCopies();
  runWorlds();
  runWebhooks();
  runEmails();
  runReports();
  await expireMemberships();
  await (await import('#lib/server/notifications/rounds.server.js')).noticeRounds().catch(cause => {
    void logDiagnostic('warn','job.failed',{stage:'notice-rounds',failure:classifyFailure(cause),errorCode:diagnosticErrorCode(cause)});
  });
  await scheduleProviderMaintenance();
  await (await import('./seerr/follows.server')).askAhead().catch(cause => {
    void logDiagnostic('warn','job.failed',{stage:'requests-ahead',failure:classifyFailure(cause),errorCode:diagnosticErrorCode(cause)});
  });
  await (await import('#lib/server/automations/engine.server.js')).round();
  if (Date.now() < retentionDue) return;
  const result = await pruneTransientRecords();
  if (!result.busy) {
    retentionDue = Date.now() + (result.more ? 60_000 : 3600_000);
    if (result.removed || result.expired) logDiagnostic('info', 'job.complete', { stage: 'retention', count: result.removed, expired: result.expired });
  }
}

function runMaintenance() {
  return maintenancePass ??= runtimeEvidence.track('maintenance', maintenanceTick).catch(() => {
    // Runtime evidence owns scheduling failures, including the original error code.
  }).finally(()=>{maintenancePass=null;});
}
export function startProviderMaintenance() {
  if (maintenanceTimer) return;
  maintenanceTimer = setInterval(() => {
    void runMaintenance();
  }, 60000);
  maintenanceTimer.unref();
  process.once('SIGTERM', stopProviderMaintenance);
  process.once('SIGINT', stopProviderMaintenance);
  void runMaintenance();
}

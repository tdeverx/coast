import { createHash } from 'node:crypto';
import { diagnosticStore } from '../diagnostics';
import * as v from 'valibot';
import { and, desc, eq, isNull,sql, type SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { getDb, getSql, type Database } from '../db';
import { notifications, type UserSettings } from '../db/schema';
import { getConfig, type CoastConfig } from '../config';
import { requireAdmin, requireUser, type SessionUser } from '../auth';
import { AppError } from '../security/errors';
import { nearLiveSql } from '#lib/social/near-live.server.js';
import { heard } from '#lib/notifications/calm.js';

export interface NotificationInput {
  userId: string;
  kind: string;
  title: string;
  body?: string;
  level?: 'silent' | 'normal' | 'persistent';
  locked?: boolean;
  sourceKey?: string;
  data?: import('../../social/model').NotificationData;
}
export type NotificationDatabase = ReturnType<typeof getSql> | Pick<Database, 'execute'>;
const notificationBatchSize = 100;
const notificationDialect = new PgDialect();
// Delivery policy needs these preferences, never profile artwork or other settings.
const notificationSettings = sql`jsonb_build_object(
  'notificationLevel', settings -> 'notificationLevel',
  'notices', settings -> 'notices',
  'social', jsonb_build_object('notifications', settings -> 'social' -> 'notifications'))`;
async function notificationQuery<T extends Record<string, unknown>>(database: NotificationDatabase, query: SQL): Promise<T[]> {
  if ('execute' in database) return Array.from(await database.execute<T>(query)) as T[];
  const compiled = notificationDialect.sqlToQuery(query);
  return Array.from(await database.unsafe(compiled.sql, compiled.params)) as T[];
}

function notificationValues(input: NotificationInput, settings: UserSettings, config: CoastConfig) {
  const socialNotifications: Partial<Record<string, boolean>> | undefined = settings.social?.notifications;
  if (!input.locked && input.data && socialNotifications?.[input.kind] === false) return null;
  const how = input.locked ? 'say' : heard(settings, input.kind, input.data?.actorId);
  if (how === 'off') return null;
  const preference = config.allowNotificationSilencing && settings.notificationLevel !== 'silent'
    ? settings.notificationLevel : undefined;
  const level = input.locked || input.level === 'persistent' || (preference ?? input.level ?? config.notificationLevel) === 'persistent'
    ? 'persistent' : 'normal';
  return sql`(${input.userId}::uuid, ${input.kind}, ${input.title.slice(0, 160)}, ${input.body?.slice(0, 2000) || null},
    ${level}, ${input.locked || false}, ${input.sourceKey || null}, ${input.data ?? null}::jsonb, ${how === 'keep'}::boolean)`;
}

/** Share preference decisions and bounded writes across single notices and broadcasts. */
async function writeNotifications(inputs: NotificationInput[], settings: Map<string, UserSettings>, config: CoastConfig, database: NotificationDatabase) {
  const ids: string[] = [], values: SQL[] = [], keys = new Set<string>();
  const flush = async () => {
    if (!values.length) return;
    const rows = await notificationQuery<{id: string}>(database, sql`INSERT INTO notifications (user_id, kind, title, body, level, locked, source_key, data, toast_hidden_at)
      SELECT proposed.user_id, proposed.kind, proposed.title, proposed.body, proposed.level, proposed.locked, proposed.source_key, proposed.data, CASE WHEN proposed.kept THEN now() END
      FROM (VALUES ${sql.join(values, sql`, `)}) AS proposed(user_id,kind,title,body,level,locked,source_key,data,kept)
      WHERE coast_notification_visible(proposed.user_id::uuid,proposed.kind,proposed.data,proposed.source_key)
      ON CONFLICT (user_id, source_key) DO UPDATE SET title = EXCLUDED.title, body = EXCLUDED.body, level = EXCLUDED.level, locked = EXCLUDED.locked, data = EXCLUDED.data,
        toast_hidden_at = CASE WHEN EXCLUDED.level = 'persistent' AND notifications.level <> 'persistent' THEN EXCLUDED.toast_hidden_at ELSE notifications.toast_hidden_at END,
        read_at = CASE WHEN EXCLUDED.level = 'persistent' AND notifications.level <> 'persistent' THEN NULL ELSE notifications.read_at END,
        dismissed_at = CASE WHEN EXCLUDED.level = 'persistent' AND notifications.level <> 'persistent' THEN NULL ELSE notifications.dismissed_at END
      RETURNING id`);
    ids.push(...rows.map(row => row.id)); values.length = 0; keys.clear();
  };
  for (const input of inputs) {
    const user = settings.get(input.userId);
    if (!user) continue;
    const value = notificationValues(input, user, config);
    if (!value) continue;
    const key = input.sourceKey ? JSON.stringify([input.userId, input.sourceKey]) : null;
    // Repeated keys preserve sequential upserts instead of failing a multi-row INSERT.
    if (key && keys.has(key)) await flush();
    values.push(value); if (key) keys.add(key);
    if (values.length === notificationBatchSize) await flush();
  }
  await flush();
  return ids;
}

export async function notifyMany(inputs: NotificationInput[], database: NotificationDatabase = getSql()) {
  if (!inputs.length) return [];
  const config = await getConfig(database), ids: string[] = [];
  for (let offset = 0; offset < inputs.length; offset += notificationBatchSize) {
    const batch = inputs.slice(offset, offset + notificationBatchSize);
    const users = await notificationQuery<{id: string; settings: UserSettings | null}>(database,
      sql`SELECT id, ${notificationSettings} AS settings FROM users WHERE id IN (${sql.join([...new Set(batch.map(input => input.userId))].map(id => sql`${id}::uuid`), sql`, `)})`);
    ids.push(...await writeNotifications(batch, new Map(users.map(user => [user.id, user.settings || {}])), config, database));
  }
  return ids;
}

export async function notify(input: NotificationInput, database: NotificationDatabase = getSql()) {
  return (await notifyMany([input], database))[0];
}

export async function notifyAdministrators(input:Omit<NotificationInput,'userId'>,database=getSql()) {
  const admins=await database<{id:string}[]>`select id from users where role='admin' and not disabled and coalesce(membership_expires_at>now(),true)`;
  return notifyMany(admins.map(({id})=>({...input,userId:id})),database);
}

// One bounded retry window per viewer and error text, sized to the client's
// 200 pending deliveries. Older IDs can suppress replay but never own resolution.
const feedbackReceiptLimit = 200;

/** Only failures enter the inbox. The latest accepted occurrence owns resolution. */
export async function recordFeedbackNotifications(actor:SessionUser|null,input:unknown){
  const user=requireUser(actor),uuid=v.pipe(v.string(),v.uuid());
  const {viewerId,notices}=v.parse(v.strictObject({viewerId:uuid,notices:v.pipe(v.array(v.strictObject({
    id:uuid,text:v.pipe(v.string(),v.trim(),v.minLength(1),v.maxLength(2000)),
    kind:v.picklist(['info','error']),pending:v.boolean(),resolved:v.optional(v.literal(true)),
  })),v.minLength(1),v.maxLength(20))}),input);
  if(viewerId!==user.id)throw new AppError(409,'The notification account has changed.');
  return getDb().transaction(async tx=>{
    const failures = notices.filter(notice=>notice.kind==='error' && !notice.pending).map(notice=>{
      const sourceKey = 'feedback:error:'+createHash('sha256').update(notice.text).digest('hex');
      return {...notice,sourceKey,receipt:sourceKey+':'+notice.id};
    });
    // Serialize only this viewer's feedback batches, including a retry that
    // starts while another batch is releasing a dismissed row's source key.
    if (failures.length) await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${'feedback:'+user.id},0))`);
    const reports = failures.filter(notice=>!notice.resolved);
    const latest = new Map<string,typeof reports[number]>();
    const receipts = new Map<string,Set<string>>();
    if (reports.length) {
      for (const {sourceKey} of reports) receipts.set(sourceKey,new Set());
      const keys = [...receipts.keys(),...reports.map(notice=>notice.receipt)];
      const rows = await tx.execute<{source_key:string; occurrence:string|null; previous:string[]|null; dismissed:boolean}>(sql`
        select source_key, data#>>'{feedback,occurrence}' as occurrence,
          data#>'{feedback,previous}' as previous, dismissed_at is not null as dismissed
        from notifications where user_id=${user.id} and kind='action-feedback'
        and source_key in (${sql.join(keys.map(key=>sql`${key}`),sql`, `)}) order by source_key for update`);
      const retired = new Set<string>();
      for (const row of rows) {
        const seen = receipts.get(row.source_key);
        if (!seen) { retired.add(row.source_key); continue; }
        for (const id of row.previous ?? []) seen.add(id);
        if (row.occurrence) seen.add(row.occurrence);
      }
      for (const notice of reports) {
        const seen = receipts.get(notice.sourceKey)!;
        if (retired.has(notice.receipt) || seen.has(notice.id)) continue;
        seen.add(notice.id);
        latest.set(notice.sourceKey,notice);
      }
      // A new failure after dismissal gets a fresh inbox row. Move the retry
      // window with it, leaving only the dismissed occurrence's own receipt.
      const release = rows.filter(row=>row.dismissed && latest.has(row.source_key)).map(row=>row.source_key);
      if (release.length) await tx.execute(sql`update notifications
        set source_key=source_key||':'||coalesce(data#>>'{feedback,occurrence}',id::text),
          data=data #- '{feedback,previous}'
        where user_id=${user.id} and kind='action-feedback' and dismissed_at is not null
        and source_key in (${sql.join(release.map(key=>sql`${key}`),sql`, `)})`);
    }
    const ids=await notifyMany([...latest.values()].map(notice=>({
      userId:user.id,kind:'action-feedback',sourceKey:notice.sourceKey,
      title:notice.text.slice(0,160),...(notice.text.length>160?{body:notice.text}:{}),
      data:{feedback:{kind:notice.kind,pending:false,occurrence:notice.id,
        previous:[...receipts.get(notice.sourceKey)!].slice(-feedbackReceiptLimit,-1)}},
    })),tx);
    if(ids.length)await tx.update(notifications).set({toastHiddenAt:sql`coalesce(${notifications.toastHiddenAt},now())`})
      .where(and(eq(notifications.userId,user.id),sql`${notifications.id} in (${sql.join(ids.map(id=>sql`${id}::uuid`),sql`, `)})`));
    for(const notice of failures.filter(notice=>notice.resolved)){
      // Keep the window addressable until a new occurrence releases this key.
      await tx.execute(sql`update notifications set dismissed_at=now(),read_at=coalesce(read_at,now())
        where user_id=${user.id} and kind='action-feedback' and dismissed_at is null
        and source_key=${notice.sourceKey} and data#>>'{feedback,occurrence}'=${notice.id}`);
    }
    return {recorded:failures.map(notice=>notice.id)};
  });
}

export async function resolveNotification(userId: string, sourceKey: string, database = getSql()) {
  await database`DELETE FROM notifications WHERE user_id = ${userId} AND source_key = ${sourceKey}`;
}
/** The same problem came back after it was solved: show its note as new again,
 * to the person it is about and to the admins who have it. */
export async function resurfaceNotification(database: NotificationDatabase, userId: string, sourceKey: string, unless?: SQL) {
  await notificationQuery(database, sql`UPDATE notifications SET read_at = NULL, dismissed_at = NULL, toast_hidden_at = NULL, created_at = NOW()
    WHERE user_id IN (SELECT id FROM users WHERE id = ${userId}::uuid OR role = 'admin') AND source_key = ${sourceKey} ${unless ? sql`AND NOT (${unless})` : sql``}`);
}
/** The job a failure note is about. A note shared by one cause names its latest job in its data. */
export const notificationJobSql = (notice: string) => `case
  when ${notice}.source_key~'^(outbox|job-attention):[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' then split_part(${notice}.source_key,':',2)::uuid
  when ${notice}.source_key~'^(outbox|job-attention):cause:' and ${notice}.data->>'subjectId'~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' then (${notice}.data->>'subjectId')::uuid end`;
/** Whether a note about one cause still has another job of that cause that failed, beside the one it names. */
export const causeOpenSql = (notice: string, job: string) => `(${notice}.source_key~'^(outbox|job-attention):cause:' and exists(select 1 from outbox_actions other
  where other.id<>${job}.id and other.state='failed' and other.user_id=${job}.user_id and other.connection_id is not distinct from ${job}.connection_id
    and (split_part(${notice}.source_key,':',4)='account' or other.kind=${job}.kind) and other.payload->'_jobFailure'->>'code'=split_part(${notice}.source_key,':',5)))`;
export async function inbox(actor: SessionUser | null, limit = 50, filters:{kind?:string;unread?:boolean;toasts?:boolean;omitContext?:boolean}={}) {
  const user = requireUser(actor);
  // Each lifetime gets a place in the fetch window so a backlog of either cannot block the other.
  const rows = await getDb()
    .select({
      id: notifications.id,
      kind: notifications.kind,
      data: filters.omitContext ? sql<null>`null` : notifications.data,
      title: notifications.title,
      body: notifications.body,
      level: notifications.level,
      locked: notifications.locked,
      readAt: notifications.readAt,
      toastHiddenAt: notifications.toastHiddenAt,
      createdAt: notifications.createdAt,
    })
    .from(notifications)
    .where(and(eq(notifications.userId, user.id),user.access?.libraryOnly?sql`${notifications.kind} in ('membership-expiry','action-feedback','sign-in','request')`:undefined,sql`${notifications.kind}<>'friend-request'`, isNull(notifications.dismissedAt),sql`coast_notification_visible(${user.id}::uuid,${notifications.kind},${notifications.data},${notifications.sourceKey})`,
      sql`(${notifications.kind}<>'friend-near' or ${sql.raw(nearLiveSql('notifications'))})`,
      user.role!=='admin'?sql`(${notifications.sourceKey} is null or ${notifications.sourceKey} not like 'job-attention:%'
        and ${notifications.sourceKey} not like 'admin-attention:%')`:undefined,
      sql`not exists(select 1 from outbox_actions job where ${notifications.kind}='external-action'
        and job.id=${sql.raw(notificationJobSql('notifications'))}
        and (job.user_id=${notifications.userId} or ${user.role==='admin'} and ${notifications.sourceKey} like 'job-attention:%')
        and job.state in ('cancelled','succeeded') and not ${sql.raw(causeOpenSql('notifications','job'))})`,
      filters.kind&&filters.kind!=='all'?eq(notifications.kind,filters.kind):undefined,filters.unread||filters.toasts?isNull(notifications.readAt):undefined,filters.toasts?isNull(notifications.toastHiddenAt):undefined))
    .orderBy(...(filters.toasts
      ? [sql`row_number() over (
          partition by (${notifications.locked} or ${notifications.level} = 'persistent')
          order by ${notifications.createdAt}, ${notifications.id}
        )`, sql`${notifications.locked} desc`, sql`${notifications.createdAt} asc`, sql`${notifications.id} asc`]
      : [desc(notifications.createdAt), desc(notifications.id)]))
    .limit(Math.max(1, Math.min(200, limit)));
  return rows;
}
/** Toast suppression lasts exactly as long as its notification; it never marks the inbox read. */
export async function hideNotificationToasts(actor: SessionUser | null, input: unknown, database?: NotificationDatabase) {
  const user = requireUser(actor);
  const { ids, includePersistent } = v.parse(v.strictObject({ids: v.pipe(v.array(v.pipe(v.string(),v.uuid())), v.minLength(1), v.maxLength(200)),includePersistent:v.optional(v.boolean(),false)}), input);
  const rows = await notificationQuery<{id: string}>(database ?? getSql(), sql`WITH owned AS MATERIALIZED (
      SELECT id FROM notifications WHERE user_id = ${user.id}::uuid
        AND (not ${user.access?.libraryOnly===true} or kind in ('membership-expiry','action-feedback','sign-in','request'))
        AND id IN (${sql.join([...new Set(ids)].map(id => sql`${id}::uuid`), sql`, `)})
    ), hidden AS (
      UPDATE notifications n SET toast_hidden_at = NOW() FROM owned
      WHERE n.id = owned.id AND n.user_id = ${user.id}::uuid AND n.toast_hidden_at IS NULL
        AND (${includePersistent} OR n.level <> 'persistent' AND NOT n.locked)
      RETURNING n.id
    ) SELECT id FROM owned`);
  return {ids: rows.map(row => row.id)};
}

export async function markNotification(
  actor: SessionUser | null,
  id: string,
  action: 'read' | 'dismiss'
) {
  const user = requireUser(actor);
  const rows =
    action === 'dismiss'
      ? await getSql()`UPDATE notifications SET dismissed_at = NOW(), read_at = COALESCE(read_at, NOW()) WHERE id = ${id} AND user_id = ${user.id} RETURNING id`
      : await getSql()`UPDATE notifications SET read_at = NOW() WHERE id = ${id} AND user_id = ${user.id} RETURNING id`;
  if (!rows.length) throw new AppError(404, 'Notification not found.');
}

export async function broadcast(actor: SessionUser | null, input: unknown) {
  const admin = requireAdmin(actor, 'server');
  const said = v.parse(
    v.object({
      title: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(160)),
      body: v.pipe(v.string(), v.maxLength(2000)),
      level: v.picklist(['silent', 'normal', 'persistent']),
      locked: v.boolean(),
      // For whoever gets these by email, with titles from the library under it.
      email: v.optional(v.boolean(), false),
      picks: v.optional(v.pipe(v.array(v.pipe(v.string(), v.uuid())), v.maxLength(9)), []),
    }),
    input
  );
  const { email, picks, ...message } = said;
  const database = getSql(), config = await getConfig(database);
  let cursor: string | null = null, delivered = 0;
  while (true) {
    const users: {id: string; settings: UserSettings | null}[] = await notificationQuery(database,
      sql`SELECT id, ${notificationSettings} AS settings FROM users WHERE disabled = FALSE ${cursor ? sql`AND id > ${cursor}::uuid` : sql``}
        ORDER BY id LIMIT ${notificationBatchSize}`);
    if (!users.length) break;
    const inputs = users.map(user => ({...message, userId: user.id, kind: 'administrator', sourceKey: `broadcast:${crypto.randomUUID()}`}));
    delivered += (await writeNotifications(inputs, new Map(users.map(user => [user.id, user.settings || {}])), config, database)).length;
    cursor = users[users.length - 1].id;
    if (users.length < notificationBatchSize) break;
  }
  // Someone who closed the note, or hears nothing of these, may still want the email.
  const mailed = email ? await (await import('../emails/round.server.js')).mailNotice(admin.id, { title: message.title, body: message.body, picks }, `broadcast:${crypto.randomUUID()}`) : 0;
  return { delivered, mailed };
}
/** How many get what an admin writes by email. Nothing when this server sends none. */
export async function broadcastEmails(actor: SessionUser | null) {
  const admin = requireAdmin(actor, 'server');
  return { mailed: (await (await import('../emails/round.server.js')).wantsNotices(admin.id)) ?? null };
}

export async function listDiagnostics(actor: SessionUser | null, limit = 100) {
  requireAdmin(actor, 'server', 'view');
  return diagnosticStore.recent(Math.max(1, Math.min(500, limit)));
}
export async function systemHealth(actor: SessionUser | null) {
  requireAdmin(actor, 'server', 'view');
  const started = Date.now();
  await getSql()`SELECT 1`;
  const latencyMs = Date.now() - started;
  const actions =
    await getSql()<{state: string; count: number}[]>`SELECT state, count(*)::int AS count FROM outbox_actions GROUP BY state`;
  const connections =
    await getSql()`SELECT status, count(*)::int AS count FROM provider_connections GROUP BY status`;
  return {
    database: { status: 'healthy', latencyMs },
    actions: [...actions],
    connections,
    uptimeSeconds: Math.floor(process.uptime()),
    telemetry: false,
  };
}

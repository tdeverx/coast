// What the Automations tab reads and what it can ask for besides saving: every automation as it stands, what it did,
// the requests that wait, and how everyone stands. Only read when someone opens the tab.
import * as v from 'valibot';
import { tasks, type Automation, type TaskId } from '#lib/automations/ready.js';
import { flat, type Step } from '#lib/automations/steps.js';
import { getConfig } from '../config';
import { eq } from 'drizzle-orm';
import { getDb, getSql } from '../db';
import { mediaRequests } from '../db/schema';
import { AppError } from '../security/errors';
import { requireAdmin, requireUser, type SessionUser } from '../auth';
import { isAway, quotaOf, setQuota } from '#lib/providers/seerr/quotas.server.js';
import { answer, release } from './engine.server';
import { automations, standing } from './store.server';
import { kindsOf, runTask, shown, taskIds, timings, waits } from './tasks.server';

type Level = 'good' | 'reduced' | 'low';
const uuid = v.pipe(v.string(), v.uuid());
/** Everything on the tab. An admin who may only look gets the same, and the server refuses what they may not change. */
export async function automationsView(actor: SessionUser | null) {
  const admin = requireAdmin(actor, 'automations', 'view'), db = getSql(), config = await getConfig();
  const [all, when, rows, held, asked, people, due] = await Promise.all([
    automations(db), timings(db),
    db<{ id: string; steps: Step[]; locked: boolean }[]>`select id, steps, locked from automations where about = 'tasks'`,
    db<{ id: string; why: string; retryAt: Date; turn: Date; title: string; titleId: string; art: string | null; person: string; name: string; avatar: string | null }[]>`
      select h.request_id as id, h.why, h.retry_at as "retryAt", h.turn, m.title, m.id as "titleId", m.backdrop_path as art, u.id as person,
        coalesce(nullif(u.settings#>>'{profile,displayName}', ''), u.username) as name, u.settings#>>'{profile,avatar}' as avatar
      from request_holds h join media_requests r on r.id = h.request_id join media m on m.id = r.media_id join users u on u.id = r.user_id
      where h.released_at is null and r.state = 'pending' order by h.turn, h.request_id limit 100`,
    db<{ id: string; automationId: string; title: string; line: string; ends: Date | null; step: string | null; person: string | null; cleared: boolean; yes: boolean }[]>`
      select id, automation_id as "automationId", title, line, coalesce((about->>'until')::timestamptz, wake_at) as ends, at_step as step, coalesce(about->'answered'->>at_step, '') = 'accept' as yes, about->>'person' as person, coalesce(about->>'cleared', 'false') = 'true' as cleared
      from automation_runs where state = 'asking' order by created_at limit 100`,
    db<{ id: string; name: string; avatar: string | null; level: Level | null; worked: Level | null; byHand: Level | null; watched: number | null; of: number | null }[]>`
      select u.id, coalesce(nullif(u.settings#>>'{profile,displayName}', ''), u.username) as name, u.settings#>>'{profile,avatar}' as avatar,
        s.level, s.worked, s.by_hand as "byHand", s.watched, s."of" from users u left join account_standing s on s.user_id = u.id
      where u.role = 'user' and not u.disabled and (s.user_id is not null or exists (select 1 from media_requests r where r.user_id = u.id)) order by lower(u.username) limit 200`,
    db<{ kind: string; next: Date | null }[]>`select a.kind, min(a.next_attempt_at) as next from outbox_actions a where a.state = 'pending' group by a.kind`,
  ]);
  const own = [...all.map((one) => ({ ...one, ...standing(one), waits: false, missing: false, next: undefined as string | undefined })),
    ...tasks.map(({ id }) => {
      const timing = when[id], one = shown(id, timing, rows.find((row) => row.id === id));
      const extra = timing.why ? [timing.why] : [];
      return { ...one, ...standing(one, extra), waits: waits(id), missing: timing.missing, next: due.filter(({ kind }) => kindsOf(id).includes(kind)).map(({ next }) => next?.toISOString()).sort()[0] };
    })];
  return {
    you: { owner: !!admin.owner }, may: { change: !!admin.owner || !admin.areas || admin.areas.automations === 'change' },
    paused: config.developerMode ? 'owner' as const : config.automationsPaused, developer: config.developerMode,
    all: own, held: held.map((one, at) => ({ ...one, first: held.findIndex(({ person }) => person === one.person) === at })),
    // Only what an admin answers. What a member is asked is theirs to answer.
    asked: asked.filter((one) => {
      const auto = all.find(({ id }) => id === one.automationId), step = auto && flat(auto.steps).find(({ id }) => id === one.step);
      return !!auto && !!step && (step.block === 'admin' || step.block === 'remove' || (auto.how === 'ask' && !one.cleared));
    }),
    standing: people,
  };
}
/** What one of them did, newest first. A task's runs are the jobs Coast ran for it, beside what its automation added. */
export async function automationRuns(actor: SessionUser | null, id: string) {
  requireAdmin(actor, 'automations', 'view');
  const db = getSql(), kinds = taskIds.has(id) ? kindsOf(id as TaskId) : [];
  const [own, jobs] = await Promise.all([
    db<{ id: string; title: string; line: string; state: string; ways: string[]; when: Date }[]>`select id, title, line, state, ways, created_at as "when" from automation_runs where automation_id = ${id} order by created_at desc limit 30`,
    kinds.length ? db<{ id: string; state: string; when: Date; error: string | null; manual: boolean }[]>`select id, state, updated_at as "when", last_error as error, coalesce(payload->>'_manual', 'false') = 'true' as manual
      from outbox_actions where kind = any(${kinds}::text[]) and state in ('succeeded', 'failed') order by updated_at desc limit 15` : [],
  ]);
  const ran = jobs.map((job) => ({ id: job.id, title: job.state === 'failed' ? 'Failed' : job.manual ? 'Run by hand' : 'Ran', line: job.error ?? '', state: job.state === 'failed' ? 'failed' : 'done', ways: [] as string[], when: job.when }));
  return [...own, ...ran].sort((a, b) => +b.when - +a.when).slice(0, 30);
}
/** Does it once now, whatever its timing. Only a task of Coast's own can be run by hand. */
export async function runNow(actor: SessionUser | null, id: string) {
  const admin = requireAdmin(actor, 'automations');
  if (!taskIds.has(id)) throw new AppError(400, 'Only one of Coast’s own tasks can be run by hand.');
  const task = tasks.find((one) => one.id === id)!;
  if (task.locked && !admin.owner) throw new AppError(403, 'Only the owner runs a locked task by hand.', 'coast_owner_required');
  return runTask(admin, id);
}
/** A held request: send it now, decline it, or let it go before the one its owner asked for just before it. It is never removed. */
export async function settleHeld(actor: SessionUser | null, request: string, raw: unknown) {
  const admin = requireAdmin(actor, 'automations'), { action } = v.parse(v.strictObject({ action: v.picklist(['send', 'decline', 'sooner']) }), raw), db = getSql();
  const [held] = await db<{ person: string; turn: Date }[]>`select r.user_id as person, h.turn from request_holds h join media_requests r on r.id = h.request_id where h.request_id = ${v.parse(uuid, request)} and h.released_at is null`;
  if (!held) throw new AppError(404, 'This request no longer waits.');
  const done = (line: string) => db`update automation_runs set state = 'done', at_step = null, wake_at = null, line = ${line}, updated_at = now() where about->>'request' = ${request} and state in ('waiting', 'asking')`;
  if (action === 'send') { await release(db, request, 'by-hand'); await done(`Sent by ${admin.username}`); }
  else if (action === 'decline') {
    await db.begin(async (tx) => {
      await tx`update media_requests set state = 'declined', updated_at = now() where id = ${request} and external_id is null and state = 'pending'`;
      await tx`update request_holds set released_at = now() where request_id = ${request} and released_at is null`;
    });
    await done(`Declined by ${admin.username}`);
  } else {
    const [before] = await db<{ id: string; turn: Date }[]>`select h.request_id as id, h.turn from request_holds h join media_requests r on r.id = h.request_id
      where r.user_id = ${held.person} and h.released_at is null and (h.turn, h.request_id) < (${held.turn}, ${request}::uuid) order by h.turn desc, h.request_id desc limit 1`;
    if (before) await db.begin(async (tx) => {
      await tx`update request_holds set turn = ${before.turn} where request_id = ${request}`;
      await tx`update request_holds set turn = ${held.turn} where request_id = ${before.id}`;
    });
  }
  return { ok: true };
}
/** An answer to a request that still waits here, from where requests are answered: its own person takes it back, an admin who gets to
 * requests sends it on or says no. `false` when it does not wait, which leaves it to the way it always went. It is never removed. */
export async function answerHeld(actor: SessionUser | null, request: { id: string; userId: string }, action: 'cancel' | 'approve' | 'decline' | 'change',
  /** What is said with a no, and other seasons with a yes. */
  more: { reason?: string; seasons?: number[] } = {}) {
  if (action === 'change') return false;
  const db = getSql(), [held] = await db`select 1 from request_holds where request_id = ${request.id} and released_at is null`;
  if (!held) return false;
  const own = action === 'cancel' && actor?.id === request.userId, by = own ? actor : requireAdmin(actor, 'requests');
  if (action === 'approve') {
    if (more.seasons) await db`update media_requests set seasons = ${`{${more.seasons.join(',')}}`}::integer[], updated_at = now() where id = ${request.id} and external_id is null and state = 'pending'`;
    await release(db, request.id, 'by-hand');
  } else await db.begin(async (tx) => {
    await tx`update media_requests set state = ${action === 'cancel' ? 'cancelled' : 'declined'}, updated_at = now(),
      answered_by = ${own ? null : by.id}, answered_at = ${own ? null : new Date()}, decline_reason = ${action === 'decline' && more.reason || null} where id = ${request.id} and external_id is null and state = 'pending'`;
    await tx`update request_holds set released_at = now() where request_id = ${request.id} and released_at is null`;
  });
  await db`update automation_runs set state = 'done', at_step = null, wake_at = null, line = ${`${action === 'approve' ? 'Sent' : action === 'cancel' ? 'Taken back' : 'Declined'} by ${by.username}`}, updated_at = now()
    where about->>'request' = ${request.id} and state in ('waiting', 'asking')`;
  if (action === 'decline' && by.id !== request.userId) {
    const [{ tellAnswer }, [row]] = await Promise.all([import('#lib/providers/seerr/requests.server.js'), getDb().select().from(mediaRequests).where(eq(mediaRequests.id, request.id))]);
    if (row) await tellAnswer(getDb(), row, 'declined', more.reason);
  }
  return true;
}
/** How someone stands, set by hand, or with nothing left to what was worked out. */
export async function setStanding(actor: SessionUser | null, userId: string, raw: unknown) {
  requireAdmin(actor, 'automations');
  const { level } = v.parse(v.strictObject({ level: v.nullable(v.picklist(['good', 'reduced', 'low'])) }), raw);
  await getSql()`insert into account_standing(user_id, by_hand) values(${v.parse(uuid, userId)}, ${level}) on conflict (user_id) do update set by_hand = excluded.by_hand`;
  return { ok: true };
}
/** How you stand yourself, and which of your requests wait and why. */
export async function ownStanding(actor: SessionUser | null) {
  const user = requireUser(actor), db = getSql();
  const [[row], held] = await Promise.all([
    db<{ level: Level; watched: number; of: number }[]>`select coalesce(by_hand, level) as level, watched, "of" from account_standing where user_id = ${user.id}`,
    db<{ id: string; why: string; title: string; titleId: string }[]>`select h.request_id as id, h.why, m.title, m.id as "titleId" from request_holds h join media_requests r on r.id = h.request_id
      join media m on m.id = r.media_id where r.user_id = ${user.id} and h.released_at is null and r.state = 'pending' order by h.turn limit 50`,
  ]);
  return { level: row?.level ?? 'good', watched: row?.watched ?? 0, of: row?.of ?? 0, held };
}
/** What someone may ask for in Seerr, for the admin who opens them. */
export async function personQuota(actor: SessionUser | null, userId: string) {
  requireAdmin(actor, 'automations', 'view');
  return quotaOf(getSql(), v.parse(uuid, userId)).catch(answered);
}
/** Sets it by hand, which goes before every automation, or gives it back to them as it was at first. */
export async function setPersonQuota(actor: SessionUser | null, userId: string, raw: unknown) {
  requireAdmin(actor, 'automations');
  const many = v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(1000)), id = v.parse(uuid, userId);
  const { to } = v.parse(v.strictObject({ to: v.nullable(v.strictObject({ movie: v.optional(many), tv: v.optional(many) })) }), raw);
  await setQuota(getSql(), id, to).catch(answered);
  return { ok: true };
}
/** Your own, with how much of it is left. */
export const ownQuota = (actor: SessionUser | null) => quotaOf(getSql(), requireUser(actor).id).catch(answered);
const answered = (cause: unknown): never => { throw isAway(cause) ? new AppError(502, 'Seerr did not answer.') : cause; };
/** An answer to something an automation asked. */
export const answerAsk = (actor: SessionUser | null, id: string, raw: unknown) => answer(requireUser(actor), v.parse(uuid, id), v.parse(v.strictObject({ way: v.pipe(v.string(), v.maxLength(40)) }), raw).way);
export type AutomationsView = Awaited<ReturnType<typeof automationsView>>;
export type { Automation };

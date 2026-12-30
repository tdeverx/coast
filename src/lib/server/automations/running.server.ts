// What Coast is at by itself right now: since when, how far, what failed, and what comes next. Everything that does work of its own is
// asked for it: the queue, the tasks beside the queue, the backup, and the automations. Nothing here is kept, it is only read.
import { tasks, type TaskId } from '#lib/automations/ready.js';
import { jobOutcome } from '#lib/ui/queue.js';
import { nextBackup, type BackupPolicy, type BackupStatus } from '#lib/backups/model.js';
import { getConfig } from '../config';
import { getSql } from '../db';
import { requireAdmin, type SessionUser } from '../auth';
import { jobsNow } from '../queue';
import { nextStart } from './engine.server';
import { roundsBroken, roundsGoing, roundsNext } from './rounds.server';
import { automations, paused } from './store.server';
import { kindsOf, timings } from './tasks.server';

type Named = { id: string; name: string; icon: string };
export type Going = Named & { since: string; /** How far, in what it counts. */ done?: number; of?: number; /** The same in words, as far as it says. */ line?: string; /** For how many accounts at once. */ accounts?: number; /** Somebody started it. */ hand: boolean };
export type Broken = Named & { at: string; line: string };
export type Next = Named & { at: string };
export type RunningView = { now: string; /** Nothing starts by itself. */ developer: boolean; going: Going[]; failed: Broken[]; next: Next[]; /** Automations that wait for a time or an answer. */ waiting: number };

const nameOf = (id: TaskId): Named => { const { name, icon } = tasks.find((one) => one.id === id)!; return { id, name, icon }; };
/** What goes all the time isn't what comes next. */
const often = 10 * 60_000, most = 5, day = 86_400_000;

export async function runningView(actor: SessionUser | null): Promise<RunningView> {
  requireAdmin(actor, 'automations', 'view');
  const db = getSql(), now = new Date(), byKind = new Map(tasks.flatMap(({ id }) => kindsOf(id).map((kind) => [kind, id] as const)));
  const [config, jobs, all, runs, [backup], when] = await Promise.all([
    getConfig(), jobsNow([...byKind.keys()]), automations(db),
    db<{ automationId: string; state: string; at: Date; title: string; line: string; waiting: number }[]>`select distinct on (automation_id) automation_id as "automationId", state, updated_at as at, title, line,
      (count(*) filter (where state in ('waiting', 'asking')) over (partition by automation_id))::int as waiting
      from automation_runs where state in ('going', 'waiting', 'asking') or created_at > ${new Date(now.getTime() - day)} order by automation_id, (state = 'going') desc, created_at desc`,
    db<{ value: BackupStatus }[]>`select value from system_settings where key = 'backup-job'`, timings(db),
  ]);

  const going = new Map<string, Going>(), failed = new Map<string, Broken>();
  for (const job of jobs) {
    const id = byKind.get(job.kind)!, at = new Date(job.updatedAt).toISOString();
    if (job.broken) { if (!failed.has(id)) failed.set(id, { ...nameOf(id), at, line: job.lastError ?? '' }); continue; }
    const since = (job.since ?? new Date(job.updatedAt)).toISOString(), before = going.get(id), { processed, total, stageProcessed, stageTotal } = job.progress ?? {};
    if (before) { before.accounts = (before.accounts ?? 1) + 1; if (since < before.since) before.since = since; delete before.done; delete before.of; delete before.line; continue; }
    going.set(id, { ...nameOf(id), since, done: stageProcessed ?? processed, of: (stageTotal === undefined ? total : stageTotal) ?? undefined, line: jobOutcome({ ...job, state: 'running' }) ?? undefined, hand: job.purpose === 'manual' });
  }
  for (const { id, since, done, of, hand } of roundsGoing()) going.set(id, { ...nameOf(id), since: new Date(since).toISOString(), done, of, hand });
  for (const { id, at } of roundsBroken()) failed.set(id, { ...nameOf(id), at: new Date(at).toISOString(), line: 'It tries again by itself.' });
  if (backup?.value.state === 'running' && backup.value.attemptedAt) going.set('backup', { ...nameOf('backup'), since: backup.value.attemptedAt, hand: false });
  if (backup?.value.state === 'failed' && backup.value.attemptedAt) failed.set('backup', { ...nameOf('backup'), at: backup.value.attemptedAt, line: backup.value.error ?? '' });
  for (const run of runs) {
    const auto = all.find(({ id }) => id === run.automationId);
    if (!auto) continue;
    const { id, name, icon } = auto, at = new Date(run.at).toISOString();
    if (run.state === 'going') going.set(id, { id, name, icon, since: at, line: run.title || undefined, hand: false });
    else if (run.state === 'failed') failed.set(id, { id, name, icon, at, line: run.line });
  }

  return {
    now: now.toISOString(), developer: config.developerMode, waiting: runs.reduce((sum, run) => sum + run.waiting, 0),
    going: [...going.values()].sort((a, b) => a.since.localeCompare(b.since)), failed: [...failed.values()].sort((a, b) => b.at.localeCompare(a.at)),
    next: config.developerMode ? [] : await comes(now, new Set(going.keys()), byKind, when, all),
  };
}

/** What starts next by the clock, each once and the soonest first. */
async function comes(now: Date, busy: Set<string>, byKind: Map<string, TaskId>, when: Awaited<ReturnType<typeof timings>>, all: Awaited<ReturnType<typeof automations>>): Promise<Next[]> {
  const [{ jobTimings }, { tasteJob }] = await Promise.all([import('#lib/providers/job-timing.server.js'), import('#lib/social/taste-cache.server.js')]);
  const [jobs, taste, rounds] = await Promise.all([jobTimings(), tasteJob(), roundsNext()]), found = new Map<string, Next>();
  const add = (one: Named, at: Date) => { const before = found.get(one.id); if (!busy.has(one.id) && (!before || at.toISOString() < before.at)) found.set(one.id, { ...one, at: at.toISOString() }); };
  for (const { kind, nextAt } of [...jobs, taste.timing]) {
    const id = byKind.get(kind);
    if (id && nextAt && when[id].on && (when[id].minutes ?? 0) * 60_000 >= often) add(nameOf(id), new Date(nextAt));
  }
  for (const { id, at, minutes } of rounds) if (minutes * 60_000 >= often) add(nameOf(id), new Date(at));
  if (when.backup.on && !when.backup.missing) {
    const [policy] = await getSql()<{ value: BackupPolicy }[]>`select value from system_settings where key = 'backup-policy'`;
    if (policy) add(nameOf('backup'), nextBackup(policy.value, now));
  }
  for (const auto of all) {
    const at = auto.on && !await paused(auto) ? nextStart(auto.steps[0], now) : undefined;
    // One of your own that goes every few minutes is left out like a task that does.
    if (at && !(auto.steps[0].block === 'every' && nextStart(auto.steps[0], at)!.getTime() - at.getTime() < often)) add({ id: auto.id, name: auto.name, icon: auto.icon }, at);
  }
  return [...found.values()].sort((a, b) => a.at.localeCompare(b.at)).slice(0, most);
}

// The jobs Coast has for itself, as Backstage says them: what failed, what waits and for what, and what can be done about all of one kind at once.
import type { TaskControlAction, TaskControlCommand, TaskControlSpec, TaskControlState } from '#lib/providers/task-control.js';
import { displayLabel } from '#lib/ui/labels.js';
import type { QueueAction } from '#lib/ui/queue.js';
import { lately, many, time } from '../../when';
import { comes } from './runs';

/** One stands for all of its kind, at one service, that are as far as it is. `taskCount` says how many. */
export type Job = QueueAction;
const waits: Record<string, string> = {
  'service-cooldown': 'The service asked Coast to wait', 'retry-backoff': 'It tries again by itself', 'feature-transition': 'Until a changed setting is worked through',
  paused: 'Nothing starts by itself in developer mode', 'connection-attention': 'The account has to be connected again', 'account-order': 'After an earlier job of the same account',
  'provider-capacity': 'After the scan that goes on now', slowed: 'An automation holds it back', yielded: 'It goes on in a moment', 'worker-capacity': 'For its turn',
};
export const countOf = ({ taskCount = 1 }: Job) => taskCount;
export const nameOf = ({ kind }: Job) => displayLabel(kind);
/** The server's name, and whose it is while it is only the one. */
export const whereOf = (job: Job) => { const [where, who] = (job.connectionLabel ?? '').split(' · '); return [where, countOf(job) === 1 ? who : many(countOf(job), 'job')].filter(Boolean).join(', '); };
/** Why it failed the last time. Only of what is not done with it. */
export const wrongOf = ({ lastError, attempts, state }: Job) => (state === 'failed' || (state === 'pending' && attempts) ? lastError?.replace(/\.$/, '') || undefined : undefined);
/** What it waits for. */
export function waitOf({ state, attempts, waitingReason, blockingAction }: Job): string | undefined {
  if (state !== 'pending') return undefined;
  if (waitingReason === 'account-order' && blockingAction) return `After “${displayLabel(blockingAction.kind)}”${blockingAction.state === 'failed' ? ', which failed' : ''}`;
  // Without a first try there is nothing to try again: it was put down for later.
  if (waitingReason === 'retry-backoff' && !attempts) return 'Until its time comes';
  return waits[waitingReason ?? ''] ?? waits['worker-capacity'];
}
/** When it failed, or when it goes on. */
export function whenOf({ state, updatedAt, nextAttemptAt }: Job, now = new Date()): string | undefined {
  if (state === 'failed') { if (!updatedAt) return undefined; const day = lately(updatedAt, now); return day === 'today' ? time(updatedAt) : day[0]!.toUpperCase() + day.slice(1); }
  return state === 'pending' && nextAttemptAt && +new Date(nextAttemptAt) > +now ? comes(new Date(nextAttemptAt).toISOString(), now.toISOString()) : undefined;
}
/** What failed or keeps failing first, then what waits, then what goes on. */
export function lotsOf(jobs: Job[]) {
  const broken = (job: Job) => job.state === 'failed' || (job.attentionCount ?? 0) > 0, some = jobs.filter((job) => countOf(job) > 0 && ['failed', 'pending', 'running'].includes(job.state));
  return [
    { id: 'failed', title: 'Needs a look', jobs: some.filter(broken) },
    { id: 'waiting', title: 'Waiting', jobs: some.filter((job) => !broken(job) && job.state === 'pending') },
    { id: 'going', title: 'Going on', jobs: some.filter((job) => !broken(job) && job.state === 'running') },
  ].filter(({ jobs }) => jobs.length);
}
/** What can be done about them. One that waits to be tried again can be tried at once, all of them can only go to the front. */
export const mayOf = (job: Job): TaskControlAction[] => (job.state === 'failed' ? ['retry', 'cancel'] : job.state !== 'pending' ? [] : [...(countOf(job) === 1 && job.attempts > 0 ? ['retry' as const] : []), 'promote', 'cancel']);
export const wordOf = (action: TaskControlAction, count: number) => (action === 'retry' ? (count > 1 ? `Try all ${count} again` : 'Try it again now') : action === 'promote' ? (count > 1 ? 'Move them to the front' : 'Move it to the front') : count > 1 ? `Cancel all ${count}` : 'Cancel it');

export type Done = { updated: number; skipped: number };
/** What became of it, in one line under what it was. */
export const doneOf = (action: TaskControlAction, { updated, skipped }: Done) => ({
  title: updated ? `${many(updated, 'job')} ${{ retry: updated === 1 ? 'is tried again' : 'are tried again', promote: 'moved to the front', cancel: 'cancelled' }[action]}` : 'Nothing changed',
  line: skipped ? `${many(skipped, 'job')} stayed as ${skipped === 1 ? 'it was' : 'they were'}` : updated ? undefined : action === 'retry' ? 'The same job is waiting or going already' : 'They were done already',
});
type Send = (path: string, body: object) => Promise<TaskControlCommand>;
/** Does it to all of them. The server takes them a hundred at a time, and what broke off goes on where it was when this is called again, so nothing is done twice. */
export function everyOne(spec: TaskControlSpec & { /** Those that wait and those that failed are two rows, and each is asked about by itself. */ state?: TaskControlState }, send: Send, made: () => string): () => Promise<Done> {
  const done: Done = { updated: 0, skipped: 0 };
  let id = made(), now: TaskControlCommand | undefined, over = false;
  return async () => {
    while (!over) {
      now ??= await send(`queue/tasks/${spec.action}`, { kind: spec.kind, instanceId: spec.instanceId, state: spec.state, commandId: id });
      while (now.status === 'incomplete') { now = await send(`queue/task-commands/${now.id}/resume`, { revision: now.revision }); if (now.error) throw new Error(now.error); }
      done.updated += now.updated; done.skipped += now.skipped;
      // What could not be changed is offered again and again, so without any that could, it is over.
      over = !now.hasMore || !now.updated;
      now = undefined; id = made();
    }
    return done;
  };
}

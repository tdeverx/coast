import { AsyncLocalStorage } from 'node:async_hooks';
import { getSql, type Database } from '../db';
import { outboxActions } from '../db/schema';
import { and, eq, sql } from 'drizzle-orm';
import { purposePriority, readJobPurpose, type JobPurpose } from '#lib/providers/job-policy.js';
import { updateJobRequestPriority } from '../security/request-priority';

type Execution = { userId?: string; kind?: string; payload?: Record<string,unknown>; id: string; attempts: number; purpose: JobPurpose; started: number; checkpoints: number };
export const jobCheckpointLimit = 5;
export const jobExecution = new AsyncLocalStorage<Execution>();
/** Control flow, never a provider failure or a retry attempt. */
export class JobYield extends Error {
  constructor() { super('Job yielded at a committed checkpoint.'); this.name = 'JobYield'; }
}

function leaseConditions(execution: Execution) {
  const policy = execution.userId && execution.kind
    ? sql`coast_job_allowed(${execution.userId}::uuid,${execution.kind},${execution.payload ?? {}}::jsonb)`
    : undefined;
  return and(
    eq(outboxActions.id,execution.id), eq(outboxActions.state,'running'),
    eq(outboxActions.attempts,execution.attempts), policy)!;
}

/** Include a live read check in the caller's statement. Locked writers must
 * still take the account row first and then call assertJobLease separately. */
export function jobLeaseValidSql() {
  const execution = jobExecution.getStore();
  return execution
    ? sql<boolean>`exists(select 1 from ${outboxActions} where ${leaseConditions(execution)})`
    : sql<boolean>`true`;
}

/** Fence writes in their committing transaction, after the existing connection
 * or account lock so reconnect/reset retains the same lock order. */
export async function assertJobLease(store:Pick<Database,'select'>|Pick<ReturnType<typeof getSql>,'unsafe'>, lock=false) {
  const execution=jobExecution.getStore();
  if(!execution)return;
  if('unsafe' in store){
    if(execution.userId&&execution.kind){
      const [policy]=await store.unsafe('select coast_job_allowed($1::uuid,$2,$3::jsonb) as allowed',
        [execution.userId,execution.kind,JSON.stringify(execution.payload??{})]);
      if(!policy.allowed)throw new JobYield();
    }
    const [lease]=await store.unsafe(`select id from outbox_actions where id=$1::uuid and state='running' and attempts=$2${lock?' for update':''}`,
      [execution.id,execution.attempts]);
    if(!lease)throw new JobYield();
    return;
  }
  const query = store.select({id:outboxActions.id}).from(outboxActions).where(leaseConditions(execution));
  const [lease]=await (lock?query.for('update'):query);
  if(!lease)throw new JobYield();
}

/** Call only after a replay-safe page/stage has been committed. Direct callers
 * finish normally; queue workers release their lane after a bounded chunk. */
export async function jobCheckpoint(data?: Record<string, unknown>) {
  const execution = jobExecution.getStore();
  if (!execution) return;
  const query = getSql();
  const lease = query`where id=${execution.id} and state='running' and attempts=${execution.attempts}
      and (not ${Boolean(execution.userId && execution.kind)}::boolean
        or coast_job_allowed(${execution.userId ?? null}::uuid,${execution.kind ?? null}::text,payload))`;
  const [row] = data
    ? await query`update outbox_actions set payload=jsonb_set(payload,'{_checkpoint}',${data}::jsonb,true),updated_at=now()
        ${lease} returning payload`
    : await query`select payload from outbox_actions ${lease}`;
  if (!row) throw new JobYield();
  execution.purpose = readJobPurpose(row.payload, execution.purpose);
  updateJobRequestPriority(execution.id, purposePriority(execution.purpose));
  execution.checkpoints++;
  if (execution.checkpoints >= jobCheckpointLimit || performance.now() - execution.started >= 10_000) throw new JobYield();
}

/** Persist task-owned cursors without overwriting concurrently promoted intent. */
export async function saveJobCheckpoint(data: Record<string, unknown>, store?: Pick<Database,'execute'>) {
  const execution = jobExecution.getStore();
  if (!execution) return;
  if (store) {
    await store.execute(sql`update outbox_actions set payload=jsonb_set(payload,'{_checkpoint}',${data}::jsonb,true),updated_at=now()
      where id=${execution.id} and state='running' and attempts=${execution.attempts}`);
    return;
  }
  await getSql()`update outbox_actions set payload=jsonb_set(payload,'{_checkpoint}',${data}::jsonb,true),updated_at=now()
    where id=${execution.id} and state='running' and attempts=${execution.attempts}`;
}

export async function readJobCheckpoint(): Promise<Record<string, unknown> | null> {
  const execution = jobExecution.getStore();
  if (!execution) return null;
  const [row] = await getSql()`select payload->'_checkpoint' as checkpoint from outbox_actions
    where id=${execution.id} and state='running' and attempts=${execution.attempts}`;
  return row?.checkpoint ?? null;
}

const pendingChecks = new WeakMap<Execution, Promise<void>>();

/** Sibling reads admitted together can share a policy query. Stop accepting
 * siblings before issuing SQL so a later dispatch never reuses an old decision. */
export async function assertJobFeaturePolicy(groupReads = false) {
  const execution = jobExecution.getStore();
  if (!execution?.userId || !execution.kind) return;
  const { userId, kind, payload } = execution;
  const check = async () => {
    const [policy] = await getSql()`select coast_job_allowed(${userId}::uuid,${kind},${payload ?? {}}::jsonb) as allowed`;
    if (!policy.allowed) throw new JobYield();
  };
  if (!groupReads) return check();
  const pending = pendingChecks.get(execution);
  if (pending) return pending;
  const next = new Promise<void>(resolve => setImmediate(resolve)).then(() => {
    pendingChecks.delete(execution);
    return check();
  });
  pendingChecks.set(execution, next);
  return next;
}

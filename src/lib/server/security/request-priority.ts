import { AsyncLocalStorage } from 'node:async_hooks';
import { AppError } from './errors';

/** Import bootstrap, interactive delivery, live observations, background maintenance. */
export type RequestPriority = 0 | 1 | 2 | 3;
type CooldownError = (remainingMs: number) => Error;
type Pacing = 'completion' | 'start' | 'dispatch';
export type DispatchGate = <T>(signal: AbortSignal, send: () => Promise<T>) => Promise<T>;
type Entry = { interval: number; pacing: Pacing; concurrency: number; priority: RequestPriority; jobId?: string; resource?: string; enqueued: number; deadline: number; cooldownError?: CooldownError; defer: (error: Error) => void; run: () => Promise<void>; signal?: AbortSignal; cancel: () => void };
type Lane = { busy: boolean; active: Set<Entry>; entries: Entry[]; next: number; starts?: number[]; cooldownUntil?: number; urgent: number; timer?: ReturnType<typeof setTimeout> };
type State = { context: AsyncLocalStorage<RequestPriority>; lanes: Map<string,Lane>; cleanup?: ReturnType<typeof setTimeout> };
export const providerRequestLimits = { perOrigin: 128, overall: 512, urgentPerOrigin: 8, urgentOverall: 32, waitMs: 60_000 } as const;
export class ProviderQueueBusyError extends AppError {
  constructor() { super(503, 'Coast is busy contacting connected services. Try again shortly.', 'provider_queue_busy'); this.name = 'ProviderQueueBusyError'; }
}
export class ProviderQueueTimeoutError extends ProviderQueueBusyError {
  constructor() { super(); this.message = 'Coast waited too long to contact the service. Try again shortly.'; this.code = 'provider_queue_timeout'; this.name = 'ProviderQueueTimeoutError'; }
}
const key = Symbol.for('coast.provider-request-lanes.parallel');
const shared = globalThis as typeof globalThis & { [key]?: State };
const state: State = shared[key] ??= { context: new AsyncLocalStorage<RequestPriority>(), lanes: new Map() };
export const requestPriority = state.context;
export const providerJob = new AsyncLocalStorage<string>();
export const providerResource = new AsyncLocalStorage<string>();
const resourcePriorities = new Map<string, RequestPriority>();
const jobPriorities = new Map<string, RequestPriority>();
const jobWait = new Map<string, number>();
export function registerJobRequestPriority(id: string, priority: RequestPriority) { jobPriorities.set(id, priority); }
export function updateJobRequestPriority(id: string, priority: RequestPriority) {
  const current=jobPriorities.get(id);
  if(current!==undefined && priority<current){
    jobPriorities.set(id,priority);
    for(const lane of state.lanes.values())if(lane.entries.some(entry=>entry.jobId===id))drainLane(lane);
  }
}
export function releaseJobRequestPriority(id: string) {
  const wait = jobWait.get(id) ?? 0;
  jobPriorities.delete(id); jobWait.delete(id);
  return wait;
}
export function currentRequestPriority(): RequestPriority {
  const job=providerJob.getStore(), resource=providerResource.getStore();
  return Math.min(requestPriority.getStore()??1,job?jobPriorities.get(job)??3:3,resource?resourcePriorities.get(resource)??3:3) as RequestPriority;
}
export function registerResourcePriority(key: string) { resourcePriorities.set(key,currentRequestPriority()); }
export function promoteResourcePriority(key: string) {
  const current=resourcePriorities.get(key),priority=currentRequestPriority();
  if(current!==undefined && priority<current){
    resourcePriorities.set(key,priority);
    for(const lane of state.lanes.values())if(lane.entries.some(entry=>entry.resource===key))drainLane(lane);
  }
}
export function releaseResourcePriority(key: string) { resourcePriorities.delete(key); }

/** Scheduling hint only. A busy queue or Retry-After is not an ordinary
 * completion gap. Admission and dispatch always go through the lane. */
export function idlePacingUntil(origin: string): number {
  const lane = state.lanes.get(origin);
  const now = Date.now();
  return lane && !lane.active.size && !lane.entries.length && (lane.cooldownUntil ?? 0) <= now && lane.next > now
    ? lane.next : 0;
}

/** Active operations and waiting entries both own one admission slot.
 * Background/live work leaves eight slots per origin and 32 global
 * slots for bootstrap/interactive callers. Promotion never creates a new slot. */
export function providerRequestMetrics() {
  let outstanding = 0, waiting = 0;
  for (const lane of state.lanes.values()) {
    waiting += lane.entries.length;
    outstanding += lane.entries.length + lane.active.size;
  }
  return { providerOutstanding: outstanding, providerWaiting: waiting, providerOrigins: state.lanes.size };
}
function cleanupLanes() {
  if (state.cleanup) clearTimeout(state.cleanup);
  state.cleanup = undefined;
  let next = Infinity;
  const now = Date.now();
  for (const [origin,lane] of state.lanes) {
    if (lane.busy || lane.active.size || lane.entries.length) continue;
    const expires = Math.max(lane.next, (lane.starts?.at(-1) ?? 0) + 1000);
    if (expires <= now) state.lanes.delete(origin);
    else next = Math.min(next,expires);
  }
  if (next !== Infinity) {
    state.cleanup = setTimeout(cleanupLanes, Math.min(2_147_483_647, Math.max(1,next-now)));
    state.cleanup.unref();
  }
}
function entryPriority(entry: Entry, readsOnly: boolean) {
  const priority = Math.min(entry.priority,
    entry.jobId ? jobPriorities.get(entry.jobId) ?? 3 : 3,
    entry.resource ? resourcePriorities.get(entry.resource) ?? 3 : 3);
  // Bootstrap also runs at priority 0. Leave the next TMDB read slot to
  // direct interactive callers, subject to the ordinary fairness bound.
  return readsOnly && !entry.jobId && priority <= 1 ? priority - 2 : priority;
}

// Count starts at fetch, after DNS and permission checks. Store timestamps
// across idle gaps so a new burst cannot reset the rolling second.
export const tmdbReadsPerSecond = 40;
export const tmdbReadConcurrency = 8;
async function dispatchRead<T>(lane: Lane, signal: AbortSignal, send: () => Promise<T>, cooldownError?: CooldownError) {
  const starts = lane.starts ??= [];
  for (;;) {
    signal.throwIfAborted();
    const now = Date.now();
    if (cooldownError && lane.cooldownUntil && lane.cooldownUntil > now)
      throw cooldownError(lane.cooldownUntil - now);
    while (starts.length && starts[0] <= now - 1000) starts.shift();
    if (starts.length < tmdbReadsPerSecond) {
      // Initiate the actual request in this turn. Rounding up avoids letting
      // a boundary request go early on a millisecond-resolution clock.
      const response = send();
      starts.push(Date.now() + 1);
      if (starts.length === tmdbReadsPerSecond)
        lane.next = Math.max(lane.next, starts[0] + 1000);
      return response;
    }
    const allowed = starts[0] + 1000;
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => { signal.removeEventListener('abort', cancel); resolve(); }, allowed - now);
      const cancel = () => { clearTimeout(timer); reject(signal.reason); };
      signal.addEventListener('abort', cancel, {once:true});
    });
  }
}

/** Priority is reconsidered at each free slot. Default entries run exclusively;
 * explicitly bounded start-paced reads can overlap without overlapping writes. */
function drainLane(lane: Lane) {
  if (lane.busy) return;
  if (lane.timer) clearTimeout(lane.timer);
  lane.timer = undefined;
  lane.busy = true;
  try {
    while (lane.entries.length) {
      const oldest = lane.entries.reduce((a,b) => a.enqueued <= b.enqueued ? a : b);
      const readsOnly = lane.entries.every(entry => entry.pacing === 'dispatch');
      const selected = lane.urgent >= 8 || Date.now()-oldest.enqueued >= 30_000 ? oldest
        : lane.entries.reduce((a,b) => entryPriority(a,readsOnly) <= entryPriority(b,readsOnly) ? a : b);
      // The selected exclusive entry is a barrier until prior reads drain.
      // Do not skip it merely because a later read would fit a free slot.
      const capacity = Math.min(selected.concurrency, ...[...lane.active].map(entry => entry.concurrency));
      if (lane.active.size >= capacity) break;
      if (lane.next > Date.now()) {
        lane.timer = setTimeout(() => { lane.timer=undefined; drainLane(lane); },
          Math.min(2_147_483_647, lane.next-Date.now()));
        break;
      }
      lane.entries.splice(lane.entries.indexOf(selected),1);
      lane.urgent = selected === oldest ? 0 : lane.urgent+1;
      if (selected.jobId) jobWait.set(selected.jobId,(jobWait.get(selected.jobId)??0)+Math.max(0,Date.now()-selected.enqueued));
      lane.active.add(selected);
      void selected.run();
      // run() enters the operation synchronously. Start the gap after dispatch
      // so timer cleanup and context restoration cannot consume part of it.
      if (selected.pacing !== 'completion' && selected.interval > 0)
        lane.next=Math.max(lane.next,Date.now()+selected.interval);
    }
  } finally { lane.busy=false; cleanupLanes(); }
}

export function queueProviderRequest<T>(origin: string, interval: number, operation: (gate?: DispatchGate) => Promise<T>, signal?: AbortSignal, waitMs: number = providerRequestLimits.waitMs, pacing: Pacing = 'completion', concurrency = 1, cooldownError?: CooldownError): Promise<T> {
  if (signal?.aborted) return Promise.reject(signal.reason);
  if (!Number.isSafeInteger(concurrency) || concurrency < 1 || concurrency > (pacing === 'dispatch' ? tmdbReadConcurrency : 4))
    return Promise.reject(new Error('Invalid provider read concurrency.'));
  const lane: Lane = state.lanes.get(origin) ?? {busy:false,active:new Set(),entries:[],next:0,urgent:0};
  const enqueued=Date.now(), deadline=enqueued+Math.min(2_147_483_647,Math.max(1,waitMs));
  if(cooldownError && (lane.cooldownUntil??0)>deadline)
    return Promise.reject(cooldownError(lane.cooldownUntil!-enqueued));
  const urgent = currentRequestPriority() <= 1;
  if (lane.entries.length + lane.active.size >= providerRequestLimits.perOrigin - (urgent ? 0 : providerRequestLimits.urgentPerOrigin)
    || providerRequestMetrics().providerOutstanding >= providerRequestLimits.overall - (urgent ? 0 : providerRequestLimits.urgentOverall))
    return Promise.reject(new ProviderQueueBusyError());
  state.lanes.set(origin,lane);
  const resume=AsyncLocalStorage.snapshot();
  return new Promise<T>((resolve,reject) => {
    let expired = false;
    let timer: ReturnType<typeof setTimeout>;
    const remove = (error: unknown) => {
      const index=lane.entries.indexOf(entry);
      if(index<0)return;
      lane.entries.splice(index,1);
      clearTimeout(timer);
      signal?.removeEventListener('abort',cancel);
      reject(error);
      drainLane(lane);
    };
    const cancel = () => remove(expired
      ? cooldownError && (lane.cooldownUntil??0)>Date.now() ? cooldownError(lane.cooldownUntil!-Date.now()) : new ProviderQueueTimeoutError()
      : signal?.reason ?? new Error('Request cancelled.'));
    const entry:Entry = {interval,pacing,concurrency:pacing==='completion'?1:concurrency,priority:state.context.getStore()??1,jobId:providerJob.getStore(),resource:providerResource.getStore(),enqueued,deadline,cooldownError,defer:remove,signal,cancel,run:async()=>{
      clearTimeout(timer);
      signal?.removeEventListener('abort',cancel);
      let result: T | undefined, failure: unknown, failed = false;
      try {
        if(signal?.aborted)throw signal.reason;
        const gate: DispatchGate | undefined = pacing === 'dispatch'
          ? (signal, send) => dispatchRead(lane, signal, send, cooldownError) : undefined;
        result=await resume(operation,gate);
      } catch(error) { failed=true; failure=error; }
      finally {
        lane.active.delete(entry);
        if(pacing==='completion')lane.next=Math.max(lane.next,Date.now()+interval);
      }
      if(failed)reject(failure);else resolve(result as T);
      drainLane(lane);
    }};
    lane.entries.push(entry);
    timer = setTimeout(() => { expired = true; cancel(); }, Math.min(2_147_483_647, Math.max(1, waitMs)));
    timer.unref();
    signal?.addEventListener('abort',cancel,{once:true});
    drainLane(lane);
  });
}

export function deferProviderRequests(origin:string,delay:number){
 const lane=state.lanes.get(origin);
 if(!lane)return;
 const until=Date.now()+Math.max(0,delay);
 lane.next=Math.max(lane.next,until);
 lane.cooldownUntil=Math.max(lane.cooldownUntil??0,until);
 // A known upstream delay beyond admission's deadline should release the
 // worker now, retaining Retry-After instead of becoming a local timeout.
 for(const entry of [...lane.entries])if(entry.cooldownError && lane.cooldownUntil>entry.deadline)
   entry.defer(entry.cooldownError(lane.cooldownUntil-Date.now()));
}
export function retryAfterSeconds(value:string|null):number|null{
 if(!value)return null;
 const seconds=/^\d+$/.test(value)?Number(value):(Date.parse(value)-Date.now())/1000;
 return Number.isFinite(seconds)?Math.max(0,Math.ceil(seconds)):null;
}

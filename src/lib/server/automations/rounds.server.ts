// The tasks Coast does itself, beside the queue: copying artwork, reading worlds, emails, webhooks, access that
// runs out, followed shows, reported problems, regular notes, statistics and clean-up.
// Each has its timing here, goes once at a time and says while it goes since when and how far it is. Nothing waits for one that is slow,
// and one that fails leaves the others. When a task last came to its end is kept, so a restart doesn't make a weekly one go again.
import type { TaskId, Timing } from '#lib/automations/ready.js';
import { getConfig } from '../config';
import { getSql } from '../db';
import { classifyFailure, diagnosticErrorCode, logDiagnostic } from '../diagnostics';

type Sql = ReturnType<typeof getSql>;
/** Says how far it is, and of how many when that is known. */
export type Far = (done: number, of?: number) => void;
/** What came of it: how much it did, and whether there is more right away. */
type Came = { count: number; more?: boolean };
type Round = {
  /** How often it goes as Coast comes. Without one it looks every minute whether there is something for it. */
  minutes?: number;
  /** Coast can't do without it, so it is never off. */
  needed?: true;
  /** Goes no sooner than this after Coast started. */
  after?: number;
  /** What it is called in the log. */
  stage: string; operation?: string;
  does: (far: Far) => Promise<Came>;
  /** What goes on each minute, also when the rest of it is off or not due. */
  always?: () => Promise<unknown>;
  /** Why there is nothing it could do, in a sentence. */
  lacks?: () => Promise<string | undefined>;
  /** What it did, in a few words. */
  did: (count: number) => string;
};
const minute = 60_000, hour = 60 * minute;
const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;
const endBusy = async () => (await import('#lib/social/status.server.js')).endBusy();
const rounds = {
  // Worlds that were turned off halfway go on as soon as they are back. The covers people picked are kept in any case: they are the only copy there is.
  copies: { minutes: 360, after: 2 * minute, stage: 'artwork-copies', does: async (far) => ({ count: await (await import('#lib/media/artwork-copies.server.js')).artworkRound(true, far) }),
    always: async () => (await import('#lib/media/artwork-copies.server.js')).artworkRound(), did: (n) => `${many(n, 'picture', 'pictures')} copied` },
  worlds: { minutes: 60, stage: 'watch-order', does: async (far) => { const count = await (await import('#lib/worlds/round.server.js')).worldRound(undefined, far); return { count, more: !(await getConfig()).worlds }; },
    lacks: async () => ((await getConfig()).worlds ? undefined : 'Worlds are turned off.'), did: (n) => `${many(n, 'world or title', 'worlds and titles')} read` },
  letters: { stage: 'emails', operation: 'mail', does: async () => ({ count: await (await import('../emails/round.server')).emailRound() }),
    lacks: async () => ((await (await import('../mail/index.server')).mailReady()) ? undefined : 'Coast has no mail server yet.'), did: (n) => `${many(n, 'email', 'emails')} sent` },
  // What arrives is marked in any case, so that a webhook never hears of what is old.
  hooks: { stage: 'server-webhooks', operation: 'webhooks', does: async () => ({ count: await (await import('../webhooks/round.server')).webhookRound() }),
    always: async () => (await import('../webhooks/round.server')).markArrivals(), did: (n) => `${many(n, 'message', 'messages')} sent` },
  access: { needed: true, stage: 'memberships', does: async () => ({ count: await (await import('../auth/account-management.server')).expireMemberships() }), did: (n) => `${many(n, 'membership', 'memberships')} ran out` },
  // Each of these looks often and asks a service seldom: the next season of a show once a day, what was said about a problem every few minutes.
  follows: { stage: 'requests-ahead', does: async () => ({ count: await (await import('#lib/providers/seerr/follows.server.js')).askAhead() }), did: (n) => `${many(n, 'season', 'seasons')} asked for` },
  reports: { stage: 'reports', operation: 'reports', does: async () => ({ count: await (await import('#lib/reports/seerr.server.js')).followIssues() }), did: (n) => `${many(n, 'problem', 'problems')} read again` },
  // Busy ends to the minute, whether or not anyone wants the notes.
  notices: { stage: 'notice-rounds', does: async () => { await endBusy(); return { count: await (await import('../notifications/rounds.server')).noticeRounds() }; }, always: endBusy, did: (n) => `${many(n, 'note', 'notes')} sent` },
  // What is left goes on in a minute. Only then is the room of it given back.
  tidy: { minutes: 60, needed: true, stage: 'retention', does: async () => {
    const [{ pruneTransientRecords }, { pruneUnusedAvatars }, { winBackSpace }] = await Promise.all([import('../storage/retention.server'), import('#lib/core/profile/avatar-storage.server.js'), import('../storage/space.server')]);
    const [records, pictures] = await Promise.allSettled([pruneTransientRecords(), pruneUnusedAvatars()]);
    for (const one of [records, pictures]) if (one.status === 'rejected') throw one.reason;
    const kept = (records as PromiseFulfilledResult<Awaited<ReturnType<typeof pruneTransientRecords>>>).value, avatars = (pictures as PromiseFulfilledResult<Awaited<ReturnType<typeof pruneUnusedAvatars>>>).value;
    const more = kept.busy || kept.more || avatars.more;
    if (!more) await winBackSpace();
    return { count: kept.removed + avatars.removed, more };
  }, did: (n) => `${many(n, 'thing', 'things')} cleared away` },
  // A little at a time, so while something is left it goes on in a minute.
  stats: { minutes: 1, needed: true, stage: 'analytics-maintenance', does: async () => { const left = await (await import('#lib/analytics/maintenance.server.js')).maintainAnalytics(); return { count: 0, more: left > 0 }; }, did: () => 'Counted' },
} satisfies Partial<Record<TaskId, Round>> as Record<'copies' | 'worlds' | 'letters' | 'hooks' | 'access' | 'follows' | 'reports' | 'notices' | 'tidy' | 'stats', Round>;
export type RoundId = keyof typeof rounds;
export const isRound = (id: string): id is RoundId => Object.hasOwn(rounds, id);
export const roundIds = Object.keys(rounds) as RoundId[];

const timingKey = 'automation-rounds', endedKey = 'automation-rounds-ended';
type Kept = Partial<Record<RoundId, { on?: boolean; minutes?: number }>>;
type Ended = Partial<Record<RoundId, string>>;
async function read(db: Sql): Promise<{ kept: Kept; ended: Ended }> {
  const rows = await db<{ key: string; value: object }[]>`select key, value from system_settings where key in (${timingKey}, ${endedKey})`;
  const of = (key: string) => rows.find((row) => row.key === key)?.value ?? {};
  return { kept: of(timingKey), ended: of(endedKey) };
}
/** Added to what is there in one step, so that two at once don't undo each other. */
const put = (db: Sql, key: string, value: object) => db`insert into system_settings(key, value) values(${key}, ${JSON.stringify(value)}::text::jsonb)
  on conflict (key) do update set value = system_settings.value || excluded.value, updated_at = now()`;
const timingOf = (id: RoundId, kept: Kept) => ({ on: rounds[id].needed || kept[id]?.on !== false, minutes: rounds[id].minutes && (kept[id]?.minutes ?? rounds[id].minutes) });

/** When each of them goes, with why there is nothing it could do. */
export async function roundTimings(db: Sql = getSql()): Promise<Record<RoundId, Timing & { lacks?: string }>> {
  const { kept } = await read(db);
  return Object.fromEntries(await Promise.all(roundIds.map(async (id) => [id, { ...timingOf(id, kept), lacks: await rounds[id].lacks?.() }]))) as Record<RoundId, Timing & { lacks?: string }>;
}
/** Whether it is on, for what it looks after that goes along with something else. */
export const roundOn = async (id: RoundId, db: Sql = getSql()) => timingOf(id, (await read(db)).kept).on;
export const usualRound = (id: RoundId): Timing => ({ on: true, minutes: rounds[id].minutes });
export const saveRound = async (id: RoundId, on: boolean, minutes?: number, db: Sql = getSql()) => { await put(db, timingKey, { [id]: { on: rounds[id].needed || on, ...(rounds[id].minutes && minutes ? { minutes } : {}) } }); };

type Going = { since: number; hand: boolean; done?: number; of?: number };
/** What goes right now, in this process. */
const going = new Map<RoundId, Going & { ends: Promise<void> }>();
/** What failed the last time it went, until it works again. */
const broke = new Map<RoundId, { at: number; again: number }>();
/** When something ended, for what is too often to be kept, and that there is more to do right away. */
const last = new Map<RoundId, { at: number; more: boolean }>();
const started = Date.now();
export const roundsGoing = (): ({ id: RoundId } & Going)[] => [...going].map(([id, { since, hand, done, of }]) => ({ id, since, hand, done, of }));
export const roundsBroken = () => [...broke].map(([id, { at }]) => ({ id, at }));

/** When it is due, or nothing when it goes by what there is for it. */
function dueAt(id: RoundId, kept: Kept, ended: Ended): number | undefined {
  const { minutes, after = 0 } = rounds[id], every = timingOf(id, kept).minutes;
  if (!minutes || !every) return undefined;
  const before = Math.max(last.get(id)?.at ?? 0, Date.parse(ended[id] ?? '') || 0);
  // The round comes by once a minute and never to the second, so a minute is every round.
  const due = !before || last.get(id)?.more ? 0 : before + every * minute - minute / 2;
  return Math.max(due, started + after, broke.get(id)?.again ?? 0);
}
/** When each of them goes next, for those that go every so often. */
export async function roundsNext(db: Sql = getSql()): Promise<{ id: RoundId; at: number; minutes: number }[]> {
  const { kept, ended } = await read(db), found = [];
  for (const id of roundIds) {
    const at = dueAt(id, kept, ended), { on, minutes } = timingOf(id, kept);
    if (at !== undefined && minutes && on && !going.has(id) && !await rounds[id].lacks?.()) found.push({ id, at: Math.max(at, Date.now()), minutes });
  }
  return found;
}

const only = 50;
/** Puts down what it did, and forgets what is long ago. */
async function note(db: Sql, id: RoundId, key: string, state: 'done' | 'failed', title: string, line: string) {
  await db`insert into automation_runs(automation_id, key, state, title, line) values(${id}, ${`${id}:${key}`}, ${state}, ${title}, ${line}) on conflict (key) do nothing`;
  await db`delete from automation_runs where automation_id = ${id} and state in ('done', 'failed') and id not in (select id from automation_runs where automation_id = ${id} order by created_at desc limit ${only})`;
}
/** Lets it go, unless it is at it already. It settles when it ended, and never fails. */
function go(id: RoundId, hand = false): Promise<void> {
  const now = going.get(id);
  if (now) return now.ends;
  const { stage, operation, does, did, minutes } = rounds[id], since = Date.now(), db = getSql();
  const one = { since, hand } as Going & { ends: Promise<void> };
  const log = (level: 'info' | 'warn', event: 'job.complete' | 'job.failed', more: object) => void logDiagnostic(level, event, { ...(operation && { operation }), stage, ...more } as Parameters<typeof logDiagnostic>[2]);
  one.ends = Promise.resolve().then(() => does((done, of) => { one.done = done; one.of = of; })).then(async ({ count, more }) => {
    broke.delete(id);
    last.set(id, { at: Date.now(), more: !!more });
    if (count) log('info', 'job.complete', { count });
    // Every minute is too often to put down, and a restart loses no more than that.
    if (minutes && !more && timingOf(id, (await read(db)).kept).minutes !== 1) await put(db, endedKey, { [id]: new Date().toISOString() });
    if (count || hand) await note(db, id, `ran:${since}`, 'done', hand ? 'Run by hand' : 'Ran', count ? did(count) : minutes === 1 ? '' : 'Nothing new');
  }).catch(async (cause) => {
    const failure = classifyFailure(cause);
    if (failure === 'aborted') return;
    const wait = (cause as { retryAfterSeconds?: number | null })?.retryAfterSeconds;
    broke.set(id, { at: Date.now(), again: Date.now() + (wait ? wait * 1000 : minutes && minutes > 1 ? 10 * minute : 0) });
    log('warn', 'job.failed', { failure, errorCode: diagnosticErrorCode(cause) });
    // One that fails every minute is said once an hour.
    await note(db, id, `failed:${Math.floor(since / hour)}`, 'failed', 'Failed', '').catch(() => {});
  }).finally(() => { going.delete(id); });
  going.set(id, one);
  return one.ends;
}
const others = new Map<RoundId, Promise<unknown>>();
/** What goes on in any case. It isn't shown, because nobody asked for it to. */
function aside(id: RoundId) {
  const { always, stage } = rounds[id];
  if (!always || others.has(id) || going.has(id)) return;
  others.set(id, Promise.resolve().then(always).catch((cause) => { if (classifyFailure(cause) !== 'aborted') void logDiagnostic('warn', 'job.failed', { stage, failure: classifyFailure(cause), errorCode: diagnosticErrorCode(cause) }); }).finally(() => { others.delete(id); }));
}
/** Once a minute: lets those of these go that are due. `waits` holds one back while people watch. Settles once they all ended. */
export async function round(ids: RoundId[], waits?: (kind: string, due: number | undefined, now: number) => boolean, db: Sql = getSql()): Promise<void> {
  const { kept, ended } = await read(db), now = Date.now(), all: Promise<void>[] = [];
  for (const id of ids) {
    const due = dueAt(id, kept, ended);
    if (going.has(id)) continue;
    if (!timingOf(id, kept).on || (due !== undefined && due > now) || await rounds[id].lacks?.() || waits?.(kindOf(id), due || undefined, now)) aside(id);
    else all.push(go(id));
  }
  await Promise.all(all);
}
/** What the scheduler calls it, beside the kinds of job on the queue. */
export const kindOf = (id: RoundId) => `round.${id}`;
/** Lets it go now, whatever its timing. Says whether it wasn't at it already. */
export function runRound(id: RoundId): boolean {
  if (going.has(id)) return false;
  void go(id, true);
  return true;
}
/** It is due again, like after something it looks after was turned on. */
export async function roundSoon(id: RoundId, db: Sql = getSql()) {
  last.delete(id); broke.delete(id);
  await db`update system_settings set value = value - ${id}::text where key = ${endedKey}`;
}

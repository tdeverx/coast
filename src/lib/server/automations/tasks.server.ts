// Coast's own tasks as automations. When a task runs is still kept where it always was, with the service it belongs to, and the
// scheduler still reads it there: an automation shows that timing and writes it back, so the update itself changes no timing.
// What an automation adds is waiting until it's quiet, which the scheduler asks about here before it starts a task that is due.
import { blockOf } from '#lib/automations/blocks.js';
import { minutesOf, taskOf, tasks, type Automation, type TaskId, type Timing } from '#lib/automations/ready.js';
import { flat, type Step } from '#lib/automations/steps.js';
import { providerSchedule, type ProviderSchedule } from '#lib/providers/schedule.js';
import { zoneHere } from '#lib/zones.js';
import { getSql } from '../db';
import { AppError } from '../security/errors';
import type { SessionUser } from '../auth';
import { setSpeed, standsStill, stopped, type Speed } from './pace.server';
import { isRound, kindOf, roundTimings, runRound, saveRound, usualRound, type RoundId } from './rounds.server';

type Sql = ReturnType<typeof getSql>;
type Field = keyof ProviderSchedule;
type Scope = 'all' | 'library' | 'users' | 'tracking' | 'lists' | 'metadata' | 'live' | 'streams' | 'catalogue';
/** The tasks that belong to a service. The others are the backup, how well titles match, and what Coast does beside the queue. */
type Served = Exclude<TaskId, 'backup' | 'taste' | RoundId>;
/** Where each task's timing is kept, which jobs it stands for, and how it is started by hand. `gate` says the scheduler can hold it back. */
const kept: Record<Served, { providers: string[]; minutes: Field[]; on: Field; kinds: string[]; /** Goes with it, but is never held back or slowed down along. */ also?: string[]; gate: boolean; runs: { provider: string; task: Scope; kind?: string }[] }> = {
  library: { providers: ['jellyfin'], minutes: ['intervalMinutes'], on: 'libraryEnabled', kinds: ['jellyfin.library'], gate: true, runs: [{ provider: 'jellyfin', task: 'library' }] },
  history: { providers: ['jellyfin'], minutes: ['userIntervalMinutes'], on: 'userSyncEnabled', kinds: ['jellyfin.sync'], also: ['jellyfin.bootstrap'], gate: true, runs: [{ provider: 'jellyfin', task: 'users' }] },
  requests: { providers: ['seerr'], minutes: ['intervalMinutes'], on: 'enabled', kinds: ['seerr.sync'], gate: true, runs: [{ provider: 'seerr', task: 'all' }] },
  trakt: { providers: ['trakt'], minutes: ['intervalMinutes', 'listsIntervalMinutes'], on: 'enabled', kinds: ['trakt.import', 'trakt.lists-import', 'trakt.collection-project'], gate: true,
    runs: [{ provider: 'trakt', task: 'tracking', kind: 'trakt.import' }, { provider: 'trakt', task: 'lists' }] },
  picks: { providers: ['tmdb', 'trakt', 'igdb'], minutes: ['recommendationsIntervalMinutes'], on: 'recommendationsEnabled', kinds: ['tmdb.recommendations', 'trakt.recommendations', 'igdb.recommendations'], gate: false,
    runs: [{ provider: 'tmdb', task: 'metadata', kind: 'tmdb.recommendations' }, { provider: 'trakt', task: 'tracking', kind: 'trakt.recommendations' }, { provider: 'igdb', task: 'metadata', kind: 'igdb.recommendations' }] },
  details: { providers: ['tmdb'], minutes: ['intervalMinutes'], on: 'enabled', kinds: ['tmdb.refresh'], gate: false, runs: [{ provider: 'tmdb', task: 'metadata', kind: 'tmdb.refresh' }] },
  steam: { providers: ['steam'], minutes: ['intervalMinutes'], on: 'enabled', kinds: ['steam.sync', 'steam.appinfo'], gate: true, runs: [{ provider: 'steam', task: 'tracking' }] },
  // Its own switch, so that turning it off leaves the suggestions for games.
  games: { providers: ['igdb'], minutes: ['intervalMinutes'], on: 'libraryEnabled', kinds: ['igdb.steam-metadata', 'igdb.game-credits'], gate: true,
    runs: [{ provider: 'igdb', task: 'metadata', kind: 'igdb.steam-metadata' }, { provider: 'igdb', task: 'metadata', kind: 'igdb.game-credits' }] },
  // The finer ones. Each had a switch and an interval of its own with its service, and keeps them here.
  achievements: { providers: ['steam'], minutes: ['userIntervalMinutes'], on: 'userSyncEnabled', kinds: ['steam.achievements'], gate: true, runs: [{ provider: 'steam', task: 'users' }] },
  live: { providers: ['jellyfin', 'trakt', 'steam'], minutes: ['liveIdleMinutes'], on: 'liveEnabled', kinds: ['jellyfin.live', 'trakt.live', 'steam.live'], also: ['social.checkin-complete'], gate: false,
    runs: [{ provider: 'jellyfin', task: 'live' }, { provider: 'trakt', task: 'live' }, { provider: 'steam', task: 'live' }] },
  streams: { providers: ['jellyfin'], minutes: ['streamsIntervalMinutes'], on: 'streamsEnabled', kinds: ['jellyfin.streams'], gate: false, runs: [{ provider: 'jellyfin', task: 'streams', kind: 'jellyfin.streams' }] },
  updates: { providers: ['jellyfin'], minutes: ['updatesIntervalMinutes'], on: 'updatesEnabled', kinds: ['jellyfin.updates'], also: ['jellyfin.delta'], gate: false, runs: [{ provider: 'jellyfin', task: 'streams', kind: 'jellyfin.updates' }] },
  catalogue: { providers: ['jellyfin', 'trakt'], minutes: ['catalogueIntervalMinutes'], on: 'catalogueEnabled', kinds: ['catalogue.user-scan', 'trakt.air-schedule'], gate: true,
    runs: [{ provider: 'jellyfin', task: 'catalogue' }, { provider: 'trakt', task: 'catalogue' }, { provider: 'trakt', task: 'metadata', kind: 'trakt.air-schedule' }] },
};
const tasteKind = 'taste.refresh';
const isServed = (id: TaskId): id is Served => id in kept;
/** The ones the scheduler can hold back until it's quiet: what goes every so often and that nobody waits for. */
const holds = (id: TaskId) => (isServed(id) ? kept[id].gate : id === 'taste' || id === 'copies' || id === 'worlds');
const isTask = (id: string): id is TaskId => tasks.some((task) => task.id === id);
export const taskIds: ReadonlySet<string> = new Set(tasks.map(({ id }) => id));
type Instance = { id: string; provider: string; enabled: boolean; settings: { schedule?: unknown } };
const instances = (db: Sql) => db<Instance[]>`select id, provider, enabled, settings from provider_instances order by created_at, id`;
type Backup = { enabled: boolean; time: string; timeZone: string; keep: number; recipient: string };
const backupNow = async (db: Sql) => (await db<{ value: Backup }[]>`select value from system_settings where key = 'backup-policy'`)[0]?.value;

type Stands = Timing & { missing: boolean; /** Why there is nothing it could run for. */ why?: string };
/** When every task runs today. `missing` says there is nothing it could run for, like no service that is connected. */
export async function timings(db: Sql = getSql()): Promise<Record<TaskId, Stands>> {
  const { tasteTiming } = await import('#lib/social/taste-cache.server.js');
  const [all, backup, taste, rounds] = await Promise.all([instances(db), backupNow(db), tasteTiming(db), roundTimings(db)]);
  const of = (id: Served): Stands => {
    const { providers, minutes, on } = kept[id], mine = all.filter(({ provider }) => providers.includes(provider)), first = mine[0];
    const schedule = providerSchedule(first?.provider ?? providers[0], first?.settings.schedule);
    return { on: !!first && mine.some((one) => { const now = providerSchedule(one.provider, one.settings.schedule); return one.enabled && now.enabled && now[on] !== false; }), minutes: Number(schedule[minutes[0]]), ...(id === 'library' && { full: schedule.fullIntervalHours }), missing: !first, why: first ? undefined : 'No service is connected that this runs for.' };
  };
  return {
    ...(Object.fromEntries((Object.keys(kept) as Served[]).map((id) => [id, of(id)])) as Record<Served, Stands>),
    ...(Object.fromEntries((Object.keys(rounds) as RoundId[]).map((id) => { const { lacks, ...timing } = rounds[id]; return [id, { ...timing, missing: !!lacks, why: lacks }]; })) as Record<RoundId, Stands>),
    taste: { ...taste, missing: !!taste.lacks, why: taste.lacks },
    backup: { on: !!backup?.enabled, at: backup?.time ?? '03:30', zone: backup?.timeZone ?? zoneHere(), missing: process.env.COAST_BUNDLED_POSTGRES !== '1', why: process.env.COAST_BUNDLED_POSTGRES !== '1' ? 'Backups need the database that comes with Coast.' : undefined },
  };
}

/** A task's timing as Coast comes: what its service starts with. */
export const usualTiming = (id: TaskId): Timing => (id === 'backup' ? { on: true, at: '03:30', zone: zoneHere() } : isRound(id) ? usualRound(id) : !isServed(id) ? { on: true, minutes: 60 }
  : { on: true, minutes: Number(providerSchedule(kept[id].providers[0], undefined)[kept[id].minutes[0]]), ...(id === 'library' && { full: providerSchedule(kept[id].providers[0], undefined).fullIntervalHours }) });
/** What may stand in a task: how often or at what time, then for some of them waiting until it's quiet, then the task itself. */
export function taskShape(id: TaskId, steps: Step[]): { start: Step; quiet?: Step } {
  const [start, ...rest] = steps, job = rest.at(-1), quiet = rest.length === 2 ? rest[0] : undefined, task = tasks.find((one) => one.id === id)!;
  const fits = start && job && rest.length <= 2 && flat(steps).length === steps.length && start.block === ('starts' in task ? task.starts : id === 'backup' ? 'nightly' : id === 'library' ? 'scan' : 'every')
    && job.block === 'job' && job.set.which === task.which && (!quiet || quiet.block === 'until-quiet');
  if (!fits) throw new AppError(400, `${task.name} ${'starts' in task ? 'goes by itself as soon as there is something for it' : 'can be timed, and can wait until it’s quiet'}. Make an automation of your own for anything else.`);
  if (quiet && !holds(id)) throw new AppError(400, `Coast can’t hold ${task.name} back until it’s quiet yet.`);
  return { start, quiet };
}
/** Writes a task's timing back to where the scheduler reads it. A task Coast can't do without goes back to its usual timing instead of off. */
export async function saveTiming(actor: SessionUser, id: TaskId, on: boolean, steps: Step[]) {
  const { start } = taskShape(id, steps), task = tasks.find((one) => one.id === id)!, db = getSql();
  if (id === 'backup') {
    const now = await backupNow(db);
    const { configureBackups } = await import('#lib/backups/service.server.js');
    await configureBackups(actor, { enabled: on, time: `${start.set.at}`, timeZone: `${start.set.zone}`, keep: now?.keep ?? 7, recipient: now?.recipient ?? '' });
    return;
  }
  if (isRound(id)) return saveRound(id, on, 'starts' in task ? undefined : minutesOf(`${start.set.often}`));
  if (!isServed(id)) { await (await import('#lib/social/taste-cache.server.js')).updateTasteSchedule({ enabled: on, intervalMinutes: minutesOf(`${start.set.often}`) }); return; }
  const { providers, minutes, on: field } = kept[id], needed = 'needed' in task;
  const { updateProviderSchedule } = await import('#lib/providers/maintenance.server.js');
  for (const one of (await instances(db)).filter(({ provider }) => providers.includes(provider))) {
    const usual = providerSchedule(one.provider, undefined), every = on || !needed ? minutesOf(`${start.set.often}`) : undefined;
    const patch: Partial<Record<Field, unknown>> = Object.fromEntries(minutes.map((name) => [name, every ?? usual[name]]));
    if (id === 'library') patch.fullIntervalHours = on || !needed ? Number(start.set.full) : usual.fullIntervalHours;
    // On also turns the service's own timing on, which everything of that service waits for.
    if (on || needed) { patch.enabled = true; patch[field] = true; } else patch[field] = false;
    await updateProviderSchedule(actor.id, one.id, patch);
  }
}

/** Starts a task now, whatever its timing, for every service it belongs to. Says how many jobs were put on the queue. */
export async function runTask(actor: SessionUser, which: string, speed: Speed = 'full') {
  const task = tasks.find((one) => one.which === which || one.id === which);
  if (!task) throw new AppError(404, 'Coast has no task by that name.');
  if (task.id === 'backup') { await (await import('#lib/backups/service.server.js')).queueBackup(actor); return { queued: 1 }; }
  const id: TaskId = task.id;
  if (isRound(id)) return { queued: Number(runRound(id)) };
  if (!isServed(id)) {
    const { queued } = await (await import('#lib/social/taste-cache.server.js')).runTasteRefresh();
    await setSpeed([tasteKind], speed);
    return { queued };
  }
  const { runProviderJob } = await import('#lib/providers/maintenance.server.js');
  let queued = 0;
  for (const one of await instances(getSql())) for (const run of kept[id].runs.filter(({ provider }) => provider === one.provider && one.enabled))
    queued += (await runProviderJob(actor.id, one.id, run.task, run.kind)).queued;
  await setSpeed(kept[id].kinds, speed);
  return { queued };
}

/** People watching right now, as the scheduler already counts someone as live. */
export const watching = async (db: Pick<Sql, 'unsafe'> = getSql()) =>
  Number((await db.unsafe(`select count(*)::int as many from playback_sessions where state = 'active' and updated_at > now() - interval '2 minutes'`))[0]?.many ?? 0);

type Quiet = { streams: number; latest: number; id: TaskId };
let gates: Map<string, Quiet> | undefined;
const since = new Map<string, number>();
/** Forgets which tasks wait for quiet, after an automation was saved. */
export const freshGates = () => { gates = undefined; };
/** The tasks that wait until it's quiet, by the kind of job. Read once and kept until an automation is saved. */
async function quietTasks(db: Sql, paused: boolean): Promise<Map<string, Quiet>> {
  if (paused) return new Map();
  if (gates) return gates;
  const rows = await db<{ id: string; steps: Step[] }[]>`select id, steps from automations where about = 'tasks'`;
  const found = new Map<string, Quiet>();
  for (const { id, steps } of rows) {
    const quiet = steps.find(({ block }) => block === 'until-quiet');
    if (quiet && isTask(id) && holds(id)) for (const kind of kindsOf(id)) found.set(kind, { id, streams: +quiet.set.streams, latest: +quiet.set.latest * 3600_000 });
  }
  return (gates = found);
}
/** For the scheduler: says whether a task that is due waits, because people are watching and it hasn't waited its longest yet.
 * Nothing is asked of the database unless a task waits for quiet at all. Puts down how long each waited once it goes. */
export async function taskGate(db: Sql = getSql(), paused = false) {
  // An automation stopped all tasks. Nothing that nobody waits for begins until that is over.
  if (!paused && await stopped(db)) return (kind: string) => standsStill(kind);
  const quiet = await quietTasks(db, paused);
  if (!quiet.size) return undefined;
  const many = await watching(db);
  return (kind: string, due: number | undefined, now: number): boolean => {
    const gate = quiet.get(kind);
    if (!gate) return false;
    // One that is due by what there is for it, and not by a time, waits from when it first could have gone.
    const holds = many > gate.streams && now - (due ?? since.get(kind) ?? now) < gate.latest;
    if (holds && !since.has(kind)) since.set(kind, now);
    if (!holds && since.has(kind)) {
      const minutes = Math.round((now - since.get(kind)!) / 60_000);
      since.delete(kind);
      void db`insert into automation_runs(automation_id, key, state, title, line) values(${gate.id}, ${`${gate.id}:waited:${now}`}, 'done',
        ${`Waited ${minutes === 1 ? 'a minute' : `${minutes} minutes`}`}, ${many > gate.streams ? 'People were still watching, and it had waited its longest' : 'People were watching'}) on conflict do nothing`.catch(() => {});
    }
    return holds;
  };
}
/** Whether a task waits right now. */
export const waits = (id: string) => isTask(id) && kindsOf(id).some((kind) => since.has(kind));
export const kindsOf = (id: TaskId): string[] => (id === 'backup' ? [] : isRound(id) ? [kindOf(id)] : isServed(id) ? [...kept[id].kinds, ...(kept[id].also ?? [])] : [tasteKind]);
/** A task as it stands: its timing from the service, and what was added to it. */
export function shown(id: TaskId, timing: Timing, row?: { steps: Step[]; locked: boolean }): Automation {
  const usual = taskOf(id, timing);
  if (!row) return usual;
  const quiet = row.steps.find(({ block }) => block === 'until-quiet'), [start, job] = usual.steps;
  return { ...usual, locked: row.locked, steps: quiet && blockOf(quiet.block) ? [start, quiet, job] : usual.steps };
}

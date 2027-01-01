// The automations there are and what they are set to. What came with Coast is in the code and has a row only once it was changed;
// what someone made has a row from the start. Read once and kept until one is saved, so nothing that runs them asks the database for them.
import * as v from 'valibot';
import { blockOf, blocks, type Value } from '#lib/automations/blocks.js';
import { cannot, runs } from '#lib/automations/hooked.js';
import { filled, named, ready, taskOf, tasks, type Automation, type How, type TaskId } from '#lib/automations/ready.js';
import { flat, lacks, type Step } from '#lib/automations/steps.js';
import { isZone } from '#lib/zones.js';
import { changeConfig } from '#lib/application/configuration.server.js';
import { getConfig } from '../config';
import { getSql } from '../db';
import { AppError } from '../security/errors';
import { requireAdmin, type SessionUser } from '../auth';
import { freshGates, saveTiming, shown, taskIds, taskShape, timings, usualTiming } from './tasks.server';

type Sql = ReturnType<typeof getSql>;
type Row = { id: string; name: string; icon: string; about: string | null; on: boolean; how: How; locked: boolean; steps: Step[]; skips: Automation['skips']; madeBy: string | null };
let rows: Row[] | undefined;
const read = async (db: Sql) => (rows ??= await db<Row[]>`select id, name, icon, about, "on", how, locked, steps, skips, made_by as "madeBy" from automations order by created_at, id`);
/** Forgets what was read, after a save. */
export const fresh = () => { rows = undefined; freshGates(); };

const first = () => ready();
const laid = (usual: Automation, row?: Row): Automation => (row ? { ...usual, on: row.on, how: row.how, locked: row.locked, steps: filled(row.steps, usual.steps), skips: row.skips } : usual);
const own = (row: Row): Automation => ({ id: row.id, name: row.name, icon: row.icon, on: row.on, how: row.how, locked: row.locked, skips: row.skips, steps: filled(row.steps) });
/** Everything but Coast's own tasks, as it is set now. This is what runs. */
export async function automations(db: Sql = getSql()): Promise<Automation[]> {
  const all = await read(db), usual = first();
  return [...usual.map((one) => laid(one, all.find(({ id }) => id === one.id))), ...all.filter(({ id }) => id.startsWith('own-')).map(own)];
}
export const automation = async (id: string, db: Sql = getSql()) => (await automations(db)).find((one) => one.id === id);
/** Whether it stands still: everything while the owner paused, what is not locked while an admin did, and all of it in developer mode, like every sync. */
export async function paused(one: Pick<Automation, 'locked'>, db?: Sql) {
  const config = await getConfig(db);
  return config.developerMode || config.automationsPaused === 'owner' || (config.automationsPaused === 'admin' && !one.locked);
}

const value = v.union([v.string(), v.boolean(), v.array(v.string())]);
const step: v.GenericSchema<Step> = v.object({
  id: v.pipe(v.string(), v.regex(/^[a-z0-9][a-z0-9.-]{0,60}$/)), block: v.string(), set: v.record(v.string(), value),
  plain: v.optional(v.record(v.string(), v.pipe(v.string(), v.maxLength(60)))),
  ways: v.optional(v.array(v.object({ id: v.string(), label: v.string(), steps: v.lazy(() => v.array(step)) }))),
}) as v.GenericSchema<Step>;
const skips = v.object({ people: v.pipe(v.array(v.pipe(v.string(), v.uuid())), v.maxLength(200)), titles: v.pipe(v.array(v.pipe(v.string(), v.uuid())), v.maxLength(500)) });
const change = v.partial(v.strictObject({
  name: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(60)), icon: v.pipe(v.string(), v.regex(/^[A-Za-z]{1,30}$/)),
  on: v.boolean(), how: v.picklist(['try', 'ask', 'does']), locked: v.boolean(), steps: v.pipe(v.array(step), v.maxLength(40)), skips,
}));
/** Steps as Coast keeps them: every block exists, every option is one of its own and set to something it can be, and no name twice. */
export function checked(steps: Step[], task = false): Step[] {
  const all = flat(steps);
  if (all.length > 40) throw new AppError(400, 'An automation has 40 steps at most.');
  if (new Set(all.map(({ id }) => id)).size !== all.length) throw new AppError(400, 'Two steps have the same name.');
  for (const one of all) {
    const block = blocks.find(({ id }) => id === one.block);
    if (!block) throw new AppError(400, 'Coast does not know one of these blocks.');
    const options = block.options ?? [];
    if (Object.keys(one.set).some((id) => !options.some((option) => option.id === id)) || options.some((option) => !fits(option, one.set[option.id])))
      throw new AppError(400, `“${block.label}” is set to something it can’t be.`);
    if ((one.ways ?? []).map(({ id }) => id).join() !== (block.ways ?? []).map(({ value }) => value).join()) throw new AppError(400, `“${block.label}” leads somewhere it can’t.`);
  }
  if (steps.length && blockOf(steps[0].block).as !== 'When') throw new AppError(400, 'An automation starts with what sets it off.');
  if (!task && steps.length && blockOf(steps[0].block).task) throw new AppError(400, `“${blockOf(steps[0].block).label}” only starts one of Coast’s own tasks.`);
  if (all.slice(1).some(({ block }) => blockOf(block).as === 'When')) throw new AppError(400, 'Only the first step can be what sets it off.');
  return steps;
}
function fits(option: NonNullable<ReturnType<typeof blockOf>['options']>[number], now: Value | undefined): boolean {
  if (option.kind === 'switch') return typeof now === 'boolean';
  if (option.kind === 'several') return Array.isArray(now) && now.every((one) => option.options.some(({ value }) => value === one));
  if (typeof now !== 'string') return false;
  if (option.kind === 'number') return /^\d{1,5}$/.test(now) && +now >= (option.min ?? 0) && +now <= (option.max ?? 99999);
  if (option.kind === 'time') return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(now);
  if (option.kind === 'zone') return now.length <= 80 && isZone(now);
  if (option.kind !== 'choice') return now.length <= 200;
  // A timing from before automations may be minutes that are none of the choices.
  if (option.from && /^[\w.:-]{1,80}$/.test(now)) return true;
  return option.options.some(({ value }) => value === now) || (option.id === 'often' && /^[1-9]\d{0,4}-minutes$/.test(now));
}

/** Who may change it: an admin who gets to Automations, and for a locked one only the owner. */
function mayChange(actor: SessionUser | null, one: Pick<Automation, 'locked'>) {
  const admin = requireAdmin(actor, 'automations');
  if (one.locked && !admin.owner) throw new AppError(403, 'Only the owner changes a locked automation.', 'coast_owner_required');
  return admin;
}
/** Saves what was changed about one. A task's timing goes back to the service it belongs to. */
export async function saveAutomation(actor: SessionUser | null, id: string, raw: unknown) {
  const input = v.parse(change, raw), db = getSql();
  const task = taskIds.has(id) ? (id as TaskId) : undefined, all = await read(db), row = all.find((one) => one.id === id);
  const now = task ? shown(task, (await timings(db))[task], row) : await automation(id, db);
  if (!now) throw new AppError(404, 'Coast has no automation by that name.');
  const admin = mayChange(actor, now);
  if (input.locked !== undefined && input.locked !== now.locked && !admin.owner) throw new AppError(403, 'Only the owner locks an automation.', 'coast_owner_required');
  if ((input.name !== undefined || input.icon !== undefined) && now.ready) throw new AppError(400, 'What came with Coast keeps its name.');
  const next: Automation = { ...now, ...input, steps: input.steps ? checked(filled(input.steps, now.steps), !!task) : now.steps };
  if (input.steps) await (await import('./names.server')).mayName(admin, next.steps, now.steps, db);
  if (task) {
    if (input.how && input.how !== 'does') throw new AppError(400, 'A task of Coast’s own runs or doesn’t.');
    taskShape(task, next.steps);
    if (input.on !== undefined || input.steps) await saveTiming(admin, task, next.on, next.steps);
  } else if (next.on && lacks(next.steps)) throw new AppError(400, lacks(next.steps)!);
  await db`insert into automations(id, name, icon, about, "on", how, locked, steps, skips, made_by)
    values(${id}, ${next.name}, ${next.icon}, ${next.about ?? null}, ${next.on}, ${next.how}, ${next.locked}, ${JSON.stringify(next.steps)}::jsonb, ${JSON.stringify(next.skips)}::jsonb, ${row?.madeBy ?? null})
    on conflict (id) do update set name = excluded.name, icon = excluded.icon, "on" = excluded."on", how = excluded.how, locked = excluded.locked,
      steps = excluded.steps, skips = excluded.skips, updated_at = now()`;
  fresh();
  return { ok: true };
}
/** One of your own, from nothing or from something to start with. It starts off, in "Try out". */
export async function makeAutomation(actor: SessionUser | null, raw: unknown) {
  const admin = requireAdmin(actor, 'automations');
  const input = v.parse(v.strictObject({ name: v.optional(change.entries.name, 'New automation'), icon: v.optional(change.entries.icon, 'sparkle'), steps: v.optional(v.pipe(v.array(step), v.maxLength(40)), []) }), raw);
  const db = getSql(), id = `own-${crypto.randomUUID()}`, steps = named(checked(filled(input.steps)));
  await (await import('./names.server')).mayName(admin, steps, [], db);
  if ((await read(db)).filter((one) => one.id.startsWith('own-')).length >= 100) throw new AppError(409, 'There are 100 automations of your own already.');
  await db`insert into automations(id, name, icon, "on", how, locked, steps, made_by) values(${id}, ${input.name}, ${input.icon}, false, 'try', false, ${JSON.stringify(steps)}::jsonb, ${admin.id})`;
  fresh();
  return { id };
}
/** Takes one of your own away, with what it did. What came with Coast stays. */
export async function dropAutomation(actor: SessionUser | null, id: string) {
  const db = getSql(), now = await automation(id, db);
  if (!now || now.ready) throw new AppError(now ? 400 : 404, now ? 'What came with Coast can be turned off, not deleted.' : 'Coast has no automation by that name.');
  mayChange(actor, now);
  await db.begin(async (tx) => {
    await tx`delete from automation_runs where automation_id = ${id}`;
    await tx`delete from automations where id = ${id}`;
  });
  fresh();
  return { ok: true };
}
/** As it came with Coast. Whether it is on stays, and so does who may change it. */
export async function resetAutomation(actor: SessionUser | null, id: string) {
  const db = getSql(), usual = first().find((one) => one.id === id), task = taskIds.has(id);
  const now = task ? (await read(db)).find((one) => one.id === id) : await automation(id, db);
  if (!usual && !task) throw new AppError(404, 'Only what came with Coast can be put back.');
  const admin = mayChange(actor, { locked: now?.locked ?? tasks.find((one) => one.id === id)?.locked ?? false });
  if (task) {
    // A task goes back to the timing its service starts with and no longer waits for quiet. Whether it runs, and its lock, stay.
    // The zone is where the server stands, so it isn't a setting to put back.
    const { on, zone } = (await timings(db))[id as TaskId], usual = taskOf(id as TaskId, { ...usualTiming(id as TaskId), zone });
    await saveTiming(admin, id as TaskId, on, usual.steps);
    await db`update automations set steps = ${JSON.stringify(usual.steps)}::jsonb, updated_at = now() where id = ${id}`;
  } else await db`update automations set steps = ${JSON.stringify(usual!.steps)}::jsonb, how = ${usual!.how}, skips = ${JSON.stringify(usual!.skips)}::jsonb, updated_at = now() where id = ${id}`;
  fresh();
  return { ok: true };
}
/** Pauses them all, or lets them go again. An admin's pause leaves the locked ones going, and an admin can't undo the owner's. */
export async function pauseAutomations(actor: SessionUser | null, raw: unknown) {
  const admin = requireAdmin(actor, 'automations'), { on } = v.parse(v.strictObject({ on: v.boolean() }), raw);
  const { automationsPaused: now } = await getConfig();
  if (now === 'owner' && !admin.owner) throw new AppError(403, 'The owner paused everything. Only the owner lets it go again.', 'coast_owner_required');
  await changeConfig(admin, () => ({ automationsPaused: on ? (admin.owner ? 'owner' : 'admin') : '' }));
  fresh();
  return { ok: true };
}

/** How it is, for the tab: whether Coast can run it, and what of it Coast can't do yet. */
export const standing = (one: Automation, extra: string[] = []) => ({ runs: runs(one.steps), cannot: [...cannot(one.steps), ...extra], lacks: lacks(one.steps) });

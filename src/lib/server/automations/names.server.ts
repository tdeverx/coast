// What an automation can name: a list, a world, another automation, a friend or a group. Whoever sets one up chooses from what they
// may see themselves, and only what they may do by hand. What someone else chose before them stays as it is.
import { blockOf, type Names, type Source } from '#lib/automations/blocks.js';
import { tasks, type Automation } from '#lib/automations/ready.js';
import { flat, type Step } from '#lib/automations/steps.js';
import { levelOf, reaches, type AdminArea } from '#lib/auth/admin-areas.js';
import type { SessionUser } from '../auth';
import { getConfig } from '../config';
import { getSql } from '../db';
import { AppError } from '../security/errors';
import { automations } from './store.server';
import { shown, timings } from './tasks.server';

type Sql = ReturnType<typeof getSql>;
/** Every automation there is, Coast's own tasks too. */
export async function everyAutomation(db: Sql = getSql()): Promise<Automation[]> {
  const [all, when, rows] = await Promise.all([automations(db), timings(db), db<{ id: string; steps: Step[]; locked: boolean }[]>`select id, steps, locked from automations where about = 'tasks'`]);
  return [...all, ...tasks.map(({ id }) => shown(id, when[id], rows.find((row) => row.id === id)))];
}
/** What is chosen in these steps, by what it names. */
const named = (steps: Step[]) => flat(steps).flatMap((step) => (blockOf(step.block).options ?? []).flatMap((option) => {
  const value = `${step.set[option.id]}`;
  return option.kind === 'choice' && option.from && !option.options.some((one) => one.value === value) ? [{ from: option.from, value }] : [];
}));
const byName = <T extends { value: string; label: string }>(all: Iterable<T>) => Array.from(all, ({ value, label }) => ({ value, label }));
/** What this admin can choose from. */
export async function namesFor(admin: SessionUser, all: Pick<Automation, 'id' | 'name' | 'steps'>[], db: Sql = getSql()): Promise<Names> {
  const { adminAreas } = await getConfig(), sees = (area: AdminArea) => reaches(levelOf(admin, adminAreas, area), 'view');
  const [lists, worlds, friends, groups] = await Promise.all([
    db<{ value: string; label: string }[]>`select id as value, name as label from lists where user_id = ${admin.id} order by lower(name), id`,
    sees('services') ? db<{ value: string; label: string }[]>`select id as value, name as label from universes order by lower(name), id` : [],
    // What goes to a friend goes from the owner, so they are the owner's friends and the owner's to choose.
    admin.owner ? db<{ value: string; label: string }[]>`select u.id as value, coalesce(nullif(u.settings#>>'{profile,displayName}', ''), u.username) as label from friendships f join users u on u.id = case when f.user_a = ${admin.id} then f.user_b else f.user_a end
      where f.state = 'accepted' and ${admin.id}::uuid in (f.user_a, f.user_b) and not u.disabled order by lower(u.username)` : [],
    sees('people') ? db<{ value: string; label: string }[]>`select id as value, name as label from invite_presets order by lower(name), id` : [],
  ]);
  const names: Names = { lists: byName(lists), worlds: byName(worlds), friends: byName(friends), groups: byName(groups), automations: all.map(({ id, name }) => ({ value: id, label: name })) };
  const other: Record<Source, string> = { lists: 'Someone else’s list', worlds: 'A world', friends: 'A friend', groups: 'A group', automations: 'An automation that is gone' };
  // What is set already can be read, whoever chose it.
  for (const { from, value } of all.flatMap(({ steps }) => named(steps))) if (value !== 'none' && !names[from].some((one) => one.value === value)) names[from].push({ value, label: other[from] });
  return names;
}
/** What these reach for outside of Automations. Setting one up takes the same as doing it by hand. */
const area: Record<string, AdminArea> = { cap: 'server', setting: 'server', world: 'services', hook: 'services', 'access-to': 'people', suspend: 'people', move: 'people', email: 'people', invite: 'people', 'look-up': 'titles', 'ask-for': 'requests', change: 'requests' };
/** These ask the owner’s friends, in the owner’s name. */
const hosted = new Set(['who-is-in', 'plan', 'open-party']);
/** Whether this admin may save these steps. Only what is new since the last save counts. */
export async function mayName(admin: SessionUser, steps: Step[], before: Step[], db: Sql = getSql()) {
  const { adminAreas } = await getConfig(), old = new Map(flat(before).map((step) => [step.id, JSON.stringify([step.block, step.set])])), fresh = flat(steps).filter((step) => old.get(step.id) !== JSON.stringify([step.block, step.set]));
  for (const { block } of fresh) if (area[block] && levelOf(admin, adminAreas, area[block]) !== 'change') throw new AppError(403, `“${blockOf(block).label}” needs more access than you have.`);
  for (const { block } of fresh) if (hosted.has(block) && !admin.owner) throw new AppError(403, `“${blockOf(block).label}” goes out in the owner’s name, so only the owner sets it up.`, 'coast_owner_required');
  const had = new Set(named(before).map(({ value }) => value)), asked = named(fresh.map((step) => ({ ...step, ways: undefined }))).filter(({ value }) => !had.has(value));
  if (!asked.length) return;
  const names = await namesFor(admin, (asked.some(({ from }) => from === 'automations') ? await everyAutomation(db) : []).map((one) => ({ ...one, steps: [] })), db);
  for (const { from, value } of asked) if (!names[from].some((one) => one.value === value)) throw new AppError(400, 'What you chose isn’t there any more.');
}

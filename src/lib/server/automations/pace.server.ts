// How fast Coast's own tasks go. The queue works in pieces of ten seconds at most, so a task that goes slowly takes a rest after each
// piece, three times as long as the piece took, and only one of them is at it at a time. "Slow all tasks down" is kept in the database
// until its time is up or everyone who watched is gone. "Run a task" marks the jobs it started, and those go slowly by themselves.
import { maintenanceKinds } from '#lib/providers/tasks.js';
import { getSql } from '../db';
import { observationKinds } from '../queue/dependencies';
import { watching } from './tasks.server';

type Sql = ReturnType<typeof getSql>;
export type Speed = 'full' | 'slow-while-busy' | 'always-slow';
type All = { to: 'slow' | 'a-stop'; until: string; by: string; /** Somebody watched since it began, so it is over once nobody does. */ busy: boolean };
type Job = { kind: string; payload: Record<string, unknown>; purpose?: string };
const key = 'automation-pace', fresh = 10_000, least = 5000, most = 60_000;

/** What only reads, so that nothing of anyone's stands behind it in the queue while it rests. A first import isn't held up. */
const own = maintenanceKinds.filter((kind) => kind === 'taste.refresh' || observationKinds.includes(kind) && kind !== 'jellyfin.bootstrap');
const kindsSql = `(${own.map((kind) => `'${kind}'`).join(',')})`;

/** Whether "A stop" is for this one. Emails, webhooks and whatever else is quick or waited for goes on. */
export const standsStill = (kind: string) => own.includes(kind) || kind === 'round.copies' || kind === 'round.worlds';

let known: { at: number; all?: All } | undefined, crowd: { at: number; many: number } | undefined;
/** When the next slow piece may begin, and the one that is at it. */
let rests = 0, at: string | undefined;
export const forgetPace = () => { known = crowd = at = undefined; rests = 0; };

async function slowed(db: Sql, now: number): Promise<All | undefined> {
  if (!known || now - known.at > fresh) known = { at: now, all: (await db<{ value: All }[]>`select value from system_settings where key = ${key}`)[0]?.value };
  return known.all && Date.parse(known.all.until) > now ? known.all : undefined;
}
async function busy(db: Sql, now: number) {
  if (!crowd || now - crowd.at > fresh) crowd = { at: now, many: await watching(db) };
  return crowd.many > 0;
}
/** Whether all tasks stand still right now. What people start by hand goes on. */
export const stopped = async (db: Sql = getSql(), now = Date.now()) => (await slowed(db, now))?.to === 'a-stop';

/** Which jobs can't be taken right now, as a condition on one, or nothing when all can. */
export async function heldSql(action: string, db: Sql = getSql(), now = Date.now()): Promise<string | undefined> {
  const all = await slowed(db, now), resting = at !== undefined || rests > now, held: string[] = [];
  if (all && (all.to === 'a-stop' || resting)) held.push(`(${action}.kind in ${kindsSql} and coalesce(${action}.payload->>'_jobPurpose', '') = 'scheduled')`);
  if (resting) held.push(`coalesce(${action}.payload->>'_pace', '') in (${await busy(db, now) ? `'slow-while-busy', ` : ''}'always-slow')`);
  return held.length ? `(${held.join(' or ')})` : undefined;
}
/** A job was taken. When it is a slow one, others like it wait until what this gives back is called and the rest after it is over. */
export async function paced(job: Job & { id: string }, db: Sql = getSql(), began = Date.now()): Promise<(() => void) | undefined> {
  const pace = job.payload._pace, all = await slowed(db, began);
  const slow = pace === 'always-slow' || pace === 'slow-while-busy' && await busy(db, began) || !!all && own.includes(job.kind) && job.payload._jobPurpose === 'scheduled';
  if (!slow) return undefined;
  at = job.id;
  return () => {
    const now = Date.now();
    if (at === job.id) at = undefined;
    rests = now + Math.min(most, Math.max(least, (now - began) * 3));
  };
}

/** Lets the jobs of these kinds go at a speed: the ones that wait or are at it now. */
export async function setSpeed(kinds: string[], speed: Speed, db: Sql = getSql()) {
  if (speed === 'full') await db`update outbox_actions set payload = payload - '_pace' where kind = any(${kinds}) and state in ('pending', 'running') and payload ? '_pace'`;
  else await db`update outbox_actions set payload = payload || ${{ _pace: speed }}::jsonb where kind = any(${kinds.filter((kind) => own.includes(kind))}) and state in ('pending', 'running')`;
}
/** Slows all tasks down from now on, or stops them. A later one takes the place of the one before. */
export async function slowAll(to: All['to'], hours: number, by: string, db: Sql = getSql(), now = new Date()) {
  const all: All = { to, by, until: new Date(now.getTime() + hours * 3600_000).toISOString(), busy: (await watching(db)) > 0 };
  await db`insert into system_settings(key, value) values(${key}, ${JSON.stringify(all)}::text::jsonb) on conflict (key) do update set value = excluded.value, updated_at = now()`;
  known = undefined;
}
/** Once a minute: ends it when its time is up, when nobody watches any more, or when the automation that did it is off. */
export async function lookAtPace(on: (automation: string) => boolean, db: Sql = getSql(), now = new Date()) {
  known = undefined;
  const [row] = await db<{ value: All }[]>`select value from system_settings where key = ${key}`;
  if (!row) return;
  const many = await watching(db);
  if (Date.parse(row.value.until) <= now.getTime() || row.value.busy && !many || !on(row.value.by)) await db`delete from system_settings where key = ${key}`;
  else if (many && !row.value.busy) await db`update system_settings set value = value || '{"busy": true}'::jsonb where key = ${key}`;
}

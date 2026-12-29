// Who hears of a report: everyone who has the problem, and whoever answers. Each of them has one note about it, and it says the newest.
import { sql, type SQL } from 'drizzle-orm';
import { levelOf } from '#lib/auth/admin-areas.js';
import type { SessionUser } from '#lib/server/auth/index.js';
import { getConfig } from '#lib/server/config.js';
import type { Database } from '#lib/server/db/index.js';
import { notifyMany } from '#lib/server/notifications/index.js';

export type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
/** The rows of a query by the names they are given in it. */
export const list = async <Row>(db: Pick<Tx, 'execute'>, query: SQL): Promise<Row[]> => Array.from(await db.execute(query)) as Row[];
export type Keeper = { id: string; name: string; owner: boolean };
export const nameSql = sql`coalesce(nullif(u.settings#>>'{profile,displayName}', ''), u.username)`;

/** Whoever may answer reports, whoever runs the server first. They are the same as for requests. */
export async function keepers(db: Pick<Tx, 'execute'>): Promise<Keeper[]> {
  const admins = await list<Keeper & { role: string }>(db, sql`select u.id, u.role, u.owner, ${nameSql} as name from users u
    where u.role = 'admin' and not u.disabled and coalesce(u.membership_expires_at > now(), true) order by u.owner desc, u.created_at, u.id`);
  const { adminAreas } = await getConfig(db);
  return Array.from(admins).filter((admin) => levelOf(admin as unknown as SessionUser, adminAreas, 'requests') === 'change');
}

const mineKey = (id: string) => `report:${id}`, keeperKey = (id: string) => `report-told:${id}`;
type News = {
  id: string;
  workId: string;
  title: string;
  /** Instead of the title, for whoever doesn't get to see who said it. */
  shy?: string;
  body: string;
  /** Whoever did it doesn't need to hear of it. */
  by?: string | null;
};

/** For everyone who has it. */
export async function tellPeople(tx: Tx, { id, workId, title, shy, body, by }: News) {
  const people = await list<{ id: string; sees: boolean }>(tx, sql`select user_id as id, ${by ?? null}::uuid is null or coalesce(social_visible(${by ?? null}::uuid, user_id, 'details'), false) as sees from title_report_people where report_id = ${id} and user_id is distinct from ${by ?? null}::uuid`);
  if (!people.length) return;
  await tx.execute(sql`delete from notifications where source_key = ${mineKey(id)} and user_id is distinct from ${by ?? null}::uuid`);
  await notifyMany(Array.from(people, (person) => ({
    userId: person.id, kind: 'report', title: person.sees ? title : shy ?? title, body, sourceKey: mineKey(id), data: { actorId: by ?? undefined, subjectId: id, workId, destination: `/reports?one=${id}` },
  })), tx);
}

/** For whoever answers, unless they have it themselves and hear of it that way. */
export async function tellKeepers(tx: Tx, { id, workId, title, body, by }: News) {
  const have = await list<{ id: string }>(tx, sql`select user_id as id from title_report_people where report_id = ${id}`);
  const all = (await keepers(tx)).filter((keeper) => keeper.id !== by && !have.some((person) => person.id === keeper.id));
  if (!all.length) return;
  await tx.execute(sql`delete from notifications where source_key = ${keeperKey(id)} and user_id is distinct from ${by ?? null}::uuid`);
  await notifyMany(all.map((keeper) => ({
    userId: keeper.id, kind: 'report-told', title, body, sourceKey: keeperKey(id), data: { actorId: by ?? undefined, subjectId: id, workId, destination: `/reports?answer=${id}` },
  })), tx);
}

/** It was taken back, so nobody needs to hear of it any more. */
export const untell = (tx: Tx, id: string) => tx.execute(sql`delete from notifications where source_key in (${mineKey(id)}, ${keeperKey(id)})`);

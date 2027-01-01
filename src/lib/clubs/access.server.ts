import { sql, type SQL } from 'drizzle-orm';
import type { Database } from '#lib/server/db/index.js';
import { requireFeatureInTransaction } from '#lib/server/features.js';
import { AppError } from '#lib/server/security/errors.js';

export type Store = Pick<Database, 'execute'>;
/** What came back, as the shape it was asked for in. */
export const rowsOf = async <T>(db: Store, query: SQL) => Array.from(await db.execute(query)) as T[];
type Seat = { id: string; name: string; owns: boolean; runs: boolean };

/** Who someone is to everyone else in the club. Being in it is what lets the others see their picture. */
export const speaker = (viewer: string) => sql`jsonb_build_object(
  'id', u.id, 'username', u.username, 'avatar', u.settings->'profile'->>'avatar', 'mine', u.id = ${viewer})`;

/**
 * The one door into a club. Whoever isn't in it gets the same answer as for one there is none of.
 * `runs`: only for who may change what it is on and who is in it. `owns`: only for who looks after it.
 */
export async function requireClub(db: Store, viewer: string, id: string, needs?: 'runs' | 'owns'): Promise<Seat> {
  const [seat] = await rowsOf<Seat>(db, sql`
    select c.id, c.name, own.owns, own.owns or c.shared as runs
    from clubs c cross join lateral (select coast_club_owner(c.id) = ${viewer}::uuid as owns) own
    where c.id = ${id} and coast_in_club(${viewer}::uuid, c.id)`);
  if (!seat) throw new AppError(404, 'This club is gone, or you are not in it.');
  if (needs && !seat[needs]) throw new AppError(403, needs === 'owns' ? 'Only who looks after the club can do that.' : 'Only who runs the club can do that.');
  return seat;
}

/** Everything that changes a club goes one after the other, so nobody is let into one that is full or already gone. */
export async function lockClub(db: Store, viewer: string, id: string, needs?: 'runs' | 'owns') {
  await requireFeatureInTransaction(db, viewer, 'social');
  await db.execute(sql`select id from clubs where id = ${id} for update`);
  return requireClub(db, viewer, id, needs);
}

/** Someone who is in it, and can take part. */
export const members = (club: SQL) => sql`select m.user_id, m.joined_at, m.shares from club_members m
  where m.club_id = ${club} and coast_in_club(m.user_id, m.club_id)`;

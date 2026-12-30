import { sql } from 'drizzle-orm';

/** The audiobooks an account may hear, for a query that has its own columns. A managed profile hears only what its owner has too. */
export const heardBy = (userId: string) => sql`select x.audiobook_id from audiobook_access x join provider_connections c on c.id=x.connection_id and c.user_id=x.user_id join provider_instances i on i.id=c.instance_id
  where x.user_id=${userId}::uuid and c.status='connected' and i.enabled
    and (not exists(select 1 from home_profiles h join users m on m.id=h.member_id and m.password_hash is null where h.member_id=x.user_id) or coast_home_hears(x.user_id,x.audiobook_id))`;

/** Those someone is in the middle of that are no book Coast knows, with when they were last heard. */
export const heardAlone = (userId: string) => sql`select b.id,p.updated_at from audiobooks b join audiobook_progress p on p.audiobook_id=b.id and p.user_id=${userId}::uuid
  where b.work_id is null and p.seconds>0 and p.finished_at is null and b.id in (${heardBy(userId)})`;

/** The books those recordings belong to. An unlinked recording has its own card. */
export const booksHeardBy = (userId: string) => sql`select b.work_id from audiobooks b where b.work_id is not null and b.id in (${heardBy(userId)})`;

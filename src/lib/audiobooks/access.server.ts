import { sql } from 'drizzle-orm';

/** The audiobooks an account may hear, for a query that has its own columns. */
export const heardBy = (userId: string) => sql`select x.audiobook_id from audiobook_access x join provider_connections c on c.id=x.connection_id and c.user_id=x.user_id join provider_instances i on i.id=c.instance_id
  where x.user_id=${userId}::uuid and c.status='connected' and i.enabled`;

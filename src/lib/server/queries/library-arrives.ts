import { getSql } from '#lib/server/db/index.js';

/** What an empty first page can say about someone's library: Coast is reading it for the first time, or an admin of a server with a Jellyfin has not signed in to it with an account of their own. */
export type Arrives = 'coming' | 'connect';

/** Only asked while there is nothing of someone's library to show. A Jellyfin that has not answered for a day is no longer about to. */
export async function libraryArrives(user: { id: string; role: string }): Promise<Arrives | undefined> {
  const [row] = await getSql()<{ has: boolean; own: boolean; read: boolean; there: boolean }[]>`with own as (
      select c.id, c.created_at from provider_connections c join provider_instances i on i.id=c.instance_id
      where c.user_id=${user.id} and c.status='connected' and i.provider='jellyfin' and i.enabled)
    select exists(select 1 from availability where user_id=${user.id}) as has,
      exists(select 1 from own) as own,
      exists(select 1 from own join sync_checkpoints s on s.connection_id=own.id and s.kind='jellyfin-user' where s.completed_at is not null)
        or not exists(select 1 from own where created_at>now()-interval '1 day') as read,
      exists(select 1 from provider_instances where provider='jellyfin' and enabled) as there`;
  if (!row || row.has) return undefined;
  return row.own ? (row.read ? undefined : 'coming') : row.there && user.role === 'admin' ? 'connect' : undefined;
}

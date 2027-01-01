// A file that turns out to belong to another title is nobody's until each account has said it may play it there. That is asked right away,
// for those files only. Before, it waited for the next whole history scan, which can be a day.
import { sql } from 'drizzle-orm';
import { providerSchedule } from '#lib/providers/schedule.js';
import { getDb, type Database } from '#lib/server/db/index.js';
import { logDiagnostic } from '#lib/server/diagnostics/index.js';

/** Beside the access that was taken away because its file moved. Reading the file again for that account replaces it. */
export const moved = sql`'{"coastMoved":true}'::jsonb`;
/** by hand: files one job looks at, the most it may */
const EACH = 200;

type Account = { id: string; userId: string; generation: string };
async function queue(store: Pick<Database, 'execute'>, account: Account, scope: 'library' | 'user', ids: string[]) {
  for (let at = 0; at < ids.length; at += EACH) {
    const video = ids.slice(at, at + EACH), key = `moved:${scope}:${new Bun.CryptoHasher('sha256').update(video.join()).digest('hex').slice(0, 32)}`;
    await store.execute(sql`insert into outbox_actions(user_id,connection_id,account_generation,kind,payload,compaction_key)
      select ${account.userId}::uuid,${account.id}::uuid,${account.generation}::uuid,'jellyfin.delta',${{ scope, video, music: [], reading: [], _jobPurpose: 'live' }}::jsonb,${key}
      where not exists(select 1 from outbox_actions where connection_id=${account.id}::uuid and kind='jellyfin.delta' and compaction_key=${key} and state='pending')`);
  }
}

/** Every account asks again for the files that moved: those of this page, or all since a scan began. */
export async function askMovedAgain(instanceId: string, of: { ids: string[] } | { since: string }) {
  if ('ids' in of && !of.ids.length) return;
  const db = getDb();
  const rows = await db.execute<Account & { ids: string[] }>(sql`
    select c.id,c.user_id as "userId",c.account_generation as generation,array_agg(distinct pi.external_id) as ids
    from provider_items pi join availability a on a.provider_item_id=pi.id and a.state='unavailable' and a.source ? 'coastMoved'
    join provider_connections c on c.id=a.connection_id and c.status='connected' join users u on u.id=c.user_id and not u.disabled
    where pi.instance_id=${instanceId}::uuid and pi.snapshot ? 'catalogueMatch'
      and ${'ids' in of ? sql`pi.external_id in (${sql.join(of.ids.map(id => sql`${id}`), sql`,`)})` : sql`pi.last_seen_at>=${of.since}::timestamptz`}
      and not exists(select 1 from outbox_actions o where o.connection_id=c.id and o.state='pending' and o.account_generation=c.account_generation
        and (o.kind='jellyfin.sync' and o.payload->'_checkpoint' is null or o.kind='jellyfin.delta' and o.payload->>'scope'='user' and o.payload->'_checkpoint' is null and o.payload->'video' ? pi.external_id))
    group by c.id`) as (Account & { ids: string[] })[];
  for (const row of rows) await queue(db, row, 'user', row.ids);
  if (rows.length) void logDiagnostic('info', 'job.complete', { provider: 'jellyfin', operation: 'library', stage: 'item-import', count: rows.reduce((sum, row) => sum + row.ids.length, 0) });
}

/** A scan that linked two shows, or parted them, passed their files before it knew. The library looks at those once more, and not with its next whole scan. */
export async function recheckLinkedShows(since: string) {
  const db = getDb();
  const rows = await db.execute<{ instance: string; schedule: unknown; ids: string[]; scanned: string | null }>(sql`
    with looked as (
      select i.instance_id,i.external_id from jellyfin_catalogue_issues i join show_links l on l.root_id=i.show_id and l.season_number=i.season_number
        where l.state='linked' and l.updated_at>=${since}::timestamptz and l.updated_at>i.updated_at
      union
      select p.instance_id,p.external_id from show_links l join lateral (
          select media_id from seasons where show_id=l.part_id and season_number=l.part_season
          union all select media_id from episodes where show_id=l.part_id and season_number=l.part_season) m on true
        join provider_items p on p.media_id=m.media_id and not p.snapshot ? 'catalogueMatch'
        where l.state='removed' and l.updated_at>=${since}::timestamptz and not exists(select 1 from jellyfin_catalogue_issues i where i.instance_id=p.instance_id and i.external_id=p.external_id and i.updated_at>l.updated_at)
    )
    select n.id as instance,n.settings->'schedule' as schedule,n.settings->'libraryScan'->>'connectionId' as scanned,array_agg(k.external_id) as ids
    from looked k join provider_instances n on n.id=k.instance_id and n.enabled and n.provider='jellyfin' group by n.id`);
  for (const row of rows) {
    const schedule = providerSchedule('jellyfin', row.schedule), by = schedule.libraryConnectionId ?? row.scanned;
    if (!schedule.libraryEnabled || !by) continue;
    const [account] = await db.execute(sql`select c.id,c.user_id as "userId",c.account_generation as generation from provider_connections c join users u on u.id=c.user_id and not u.disabled
      where c.id=${by}::uuid and c.instance_id=${row.instance}::uuid and c.status='connected'`) as Account[];
    if (account) await queue(db, account, 'library', row.ids);
  }
}
